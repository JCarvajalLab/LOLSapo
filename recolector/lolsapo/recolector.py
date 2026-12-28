"""Orquesta una ejecución: consulta a Riot, actualiza los registros y genera lol.json."""

import hashlib
import json
import logging
import re
import time
from datetime import UTC, datetime
from pathlib import Path

from . import ddragon as datos_ddragon
from .campeones import calcular_estadisticas_campeones
from .config import Amigo
from .destacados import calcular_destacados, construir_detalles_destacados
from .modos import MapaModos
from .ranking import calcular_ranking
from .recap import calcular_recap_anual
from .records import calcular_records
from .registro import (
    agregar_partidas,
    anonimizar_participantes,
    anonimizar_partidas,
    calcular_estadisticas,
    escribir_json_atomico,
    ids_nuevos,
    leer_registro,
    registro_vacio,
    resumir_actividad_diaria,
    ultimas_partidas,
    winrate,
)
from .riot_api import ClienteRiot, ErrorAutenticacion, ErrorRiot, NoEncontrado
from .sinergia import calcular_sinergia
from .validacion import (
    DIVISIONES,
    TIERS,
    DatoInvalido,
    resumir_partida,
    validar_cuenta,
    validar_ids_partidas,
    validar_invocador,
    validar_ligas,
    validar_maestria,
    validar_partida_activa,
)
from .validacion_tft import es_partida_tft

VERSION_SALIDA = 1
# Carga de una sola vez hacia atrás: las partidas de los últimos 90 días que no estén en el
# registro (que empezó con las últimas 20 de cada uno). Se hace de a poco en cada ejecución y,
# al terminar, se marca en el registro para no repetirla.
DIAS_RELLENO = 90
LOTE_RELLENO = 15  # partidas antiguas por amigo y por ejecución
MAX_PAGINAS_RELLENO = 5  # hasta 500 ids en 90 días por amigo
PARTIDAS_VISIBLES = 10
MENSAJE_ERROR = "No se pudieron actualizar los datos de este jugador."

log = logging.getLogger(__name__)


class SecretoEnSalida(Exception):
    """La API key o un PUUID apareció en el JSON de salida: no se escribe nada."""


def _resolver_puuid(cliente: ClienteRiot, amigo: Amigo) -> str:
    return validar_cuenta(cliente.cuenta_por_riot_id(amigo.nombre, amigo.tag))["puuid"]


def _curva_oro(timeline: dict | None) -> list[int] | None:
    """Extrae la diferencia de oro minuto a minuto (Azul - Rojo) del timeline de match-v5."""
    if not isinstance(timeline, dict):
        return None
    frames = timeline.get("info", {}).get("frames", [])
    if not isinstance(frames, list) or not frames:
        return None
    curva = []
    for f in frames:
        if not isinstance(f, dict):
            continue
        pf = f.get("participantFrames", {})
        if not isinstance(pf, dict):
            continue
        g100 = sum(
            pf.get(str(i), {}).get("totalGold", 0)
            for i in range(1, 6)
            if isinstance(pf.get(str(i)), dict)
        )
        g200 = sum(
            pf.get(str(i), {}).get("totalGold", 0)
            for i in range(6, 11)
            if isinstance(pf.get(str(i)), dict)
        )
        curva.append(g100 - g200)
    return curva if len(curva) > 1 else None


def _resumir_nuevas(
    cliente: ClienteRiot,
    puuid: str,
    ids: list[str],
    slug_por_puuid: dict,
    *,
    tolerante: bool = False,
) -> list[dict]:
    """Descarga y resume las partidas `ids`.

    Con `tolerante` (carga hacia atrás), una partida que Riot ya no tiene (404) solo se omite.
    Los errores pasajeros (429, 5xx, red) se propagan siempre: la carga queda pospuesta para la
    próxima ejecución en vez de darse por terminada.
    """
    resumenes = []
    for id_partida in ids:
        try:
            resumen = resumir_partida(cliente.partida(id_partida), puuid, id_partida)
        except DatoInvalido as error:
            # Se omite; como no queda guardada, se reintenta en la próxima ejecución.
            log.warning("Partida %s omitida: %s", id_partida, error)
            continue
        except NoEncontrado:
            if not tolerante:
                raise
            log.warning("Partida antigua %s omitida (Riot ya no la tiene)", id_partida)
            continue
        try:
            resumen["curva_oro"] = _curva_oro(cliente.timeline(id_partida))
        except (ErrorRiot, DatoInvalido, Exception) as error:
            log.debug("No se pudo obtener timeline de %s: %s", id_partida, error)
            resumen["curva_oro"] = None
        resumen["participantes"] = anonimizar_participantes(
            resumen["participantes"], slug_por_puuid
        )
        resumenes.append(resumen)
    return resumenes


def _rellenar(
    cliente: ClienteRiot,
    puuid: str,
    registro: dict,
    ya_pedidas: set[str],
    slug_por_puuid: dict,
    ahora_ms: int,
) -> tuple[list[dict], bool]:
    """Un lote de partidas de los últimos 30 días que faltan. Devuelve (resúmenes, terminó)."""
    desde_s = (ahora_ms // 1000) - DIAS_RELLENO * 24 * 60 * 60
    ids: list[str] = []
    for pagina in range(MAX_PAGINAS_RELLENO):
        lote = validar_ids_partidas(
            cliente.ids_partidas(puuid, 100, inicio=pagina * 100, desde_s=desde_s)
        )
        ids += lote
        if len(lote) < 100:
            break
    faltan = [i for i in ids_nuevos(ids, registro) if i not in ya_pedidas]
    lote = faltan[:LOTE_RELLENO]
    resumenes = _resumir_nuevas(cliente, puuid, lote, slug_por_puuid, tolerante=True)
    if lote and not resumenes:
        # Ninguna del lote se pudo guardar: se da por terminada para no reintentar siempre.
        log.warning("Carga de 30 días terminada sin poder guardar %d partidas", len(lote))
        return [], True
    return resumenes, len(faltan) <= LOTE_RELLENO


def _consultar(
    cliente: ClienteRiot,
    puuid: str,
    registro: dict,
    cantidad: int,
    slug_por_puuid: dict,
    ahora_ms: int = 0,
) -> dict:
    perfil = validar_invocador(cliente.invocador(puuid))
    rangos = validar_ligas(cliente.ligas(puuid))

    activa = cliente.partida_activa(puuid)
    if es_partida_tft(activa):
        activa = None  # las partidas de TFT se muestran en tft.json
    jugando = validar_partida_activa(activa, puuid) if activa is not None else None

    ids = validar_ids_partidas(cliente.ids_partidas(puuid, cantidad))
    nuevas = ids_nuevos(ids, registro)
    resumenes = _resumir_nuevas(cliente, puuid, nuevas, slug_por_puuid)
    relleno_completo = bool(registro.get("relleno_90_dias"))
    if not relleno_completo and ahora_ms:
        # La carga hacia atrás nunca debe tumbar la actualización normal del amigo.
        try:
            antiguas, relleno_completo = _rellenar(
                cliente, puuid, registro, set(nuevas), slug_por_puuid, ahora_ms
            )
            resumenes += antiguas
        except ErrorAutenticacion:
            raise
        except (ErrorRiot, DatoInvalido) as error:
            log.warning("Carga de 90 días pospuesta (%s)", type(error).__name__)
    return {
        "perfil": perfil,
        "rangos": rangos,
        "jugando": jugando,
        "resumenes": resumenes,
        "relleno_completo": relleno_completo,
    }


def _resolver_puuids(cliente: ClienteRiot, amigos: list[Amigo]) -> dict[str, str | None]:
    """PUUID de cada amigo por slug (solo en memoria: no se guarda en ningún archivo).

    Si un Riot ID no se puede resolver, ese amigo queda en None y se marca con error.
    """
    puuids: dict[str, str | None] = {}
    for amigo in amigos:
        try:
            puuids[amigo.slug] = _resolver_puuid(cliente, amigo)
        except ErrorAutenticacion:
            raise
        except (ErrorRiot, DatoInvalido) as error:
            log.error("%s: no se pudo obtener su PUUID (%s)", amigo.riot_id, error)
            puuids[amigo.slug] = None
    return puuids


def procesar_amigo(
    cliente: ClienteRiot,
    amigo: Amigo,
    puuid: str | None,
    slug_por_puuid: dict,
    mapa: MapaModos,
    dir_registro: Path,
    cantidad: int,
    ahora_ms: int,
) -> tuple[dict, dict | None]:
    """Actualiza el registro de un amigo. Devuelve (entrada para lol.json, partida activa).

    El registro se guarda sin PUUID: los participantes de cada partida quedan marcados con el
    slug del amigo o como desconocidos.

    Si algo falla con este amigo, se marca con estado "error" y se muestran sus últimos datos
    conocidos, sin romper al resto. Solo un error de autenticación detiene toda la ejecución.
    """
    ruta_registro = Path(dir_registro) / f"{amigo.slug}.json"
    try:
        registro = leer_registro(ruta_registro, amigo.riot_id, ahora_ms)
    except ValueError as error:
        # Registro dañado: no se toca (para no perder historial) y se marca solo a este amigo.
        log.error("%s: %s", amigo.riot_id, error)
        vacio = registro_vacio(amigo.riot_id, ahora_ms)
        return _entrada(amigo, mapa, vacio, None, MENSAJE_ERROR, ahora_ms), None
    anonimizar_partidas(registro, slug_por_puuid)
    mensaje_error, jugando = None, None

    try:
        if puuid is None:
            raise ErrorRiot("no se conoce su PUUID")
        datos = _consultar(cliente, puuid, registro, cantidad, slug_por_puuid, ahora_ms)
        registro["perfil"] = datos["perfil"]
        registro["rangos"] = datos["rangos"]
        jugando = datos["jugando"]
        if jugando is not None and ahora_ms:
            registro["ultima_actividad"] = ahora_ms
            modo_vivo = mapa.obtener(jugando.get("queue_id"))
            campeon_id_vivo = next(
                (
                    j.get("campeon_id")
                    for j in jugando.get("participantes", [])
                    if j.get("puuid") == puuid
                ),
                None,
            )
            registro["ultima_en_vivo"] = {
                "modo": modo_vivo.nombre,
                "campeon_id": campeon_id_vivo,
                "fecha": ahora_ms,
            }
            id_vivo = jugando.get("id")
            if id_vivo is not None and not isinstance(id_vivo, bool):
                en_vivo_reg = registro.get("partidas_en_vivo")
                if not isinstance(en_vivo_reg, dict):
                    en_vivo_reg = {}
                clave_vivo = str(id_vivo)
                previo = en_vivo_reg.get(clave_vivo)
                inicio_vivo = jugando.get("inicio")
                fecha_vivo = (
                    previo["fecha"]
                    if isinstance(previo, dict) and isinstance(previo.get("fecha"), int)
                    else (
                        inicio_vivo
                        if isinstance(inicio_vivo, int)
                        and not isinstance(inicio_vivo, bool)
                        and inicio_vivo > 0
                        else ahora_ms
                    )
                )
                dur_prev = (
                    previo.get("duracion", 0)
                    if isinstance(previo, dict) and isinstance(previo.get("duracion"), int)
                    else 0
                )
                dur_actual = jugando.get("duracion")
                dur_ok = (
                    dur_actual
                    if isinstance(dur_actual, int)
                    and not isinstance(dur_actual, bool)
                    and dur_actual >= 0
                    else 0
                )
                en_vivo_reg[clave_vivo] = {
                    "fecha": fecha_vivo,
                    "queue_id": jugando.get("queue_id"),
                    "duracion": max(dur_prev, dur_ok),
                }
                corte_vivo = ahora_ms - 180 * 24 * 3600 * 1000
                registro["partidas_en_vivo"] = {
                    k: v
                    for k, v in en_vivo_reg.items()
                    if isinstance(v, dict)
                    and isinstance(v.get("fecha"), int)
                    and not isinstance(v.get("fecha"), bool)
                    and v["fecha"] >= corte_vivo
                }
        nuevas = agregar_partidas(registro, datos["resumenes"])
        if datos["relleno_completo"]:
            registro["relleno_90_dias"] = True
            registro["relleno_30_dias"] = True
        log.info("%s: %d partidas nuevas", amigo.riot_id, nuevas)
    except ErrorAutenticacion:
        raise
    except (ErrorRiot, DatoInvalido, TypeError, KeyError, AttributeError) as error:
        # TypeError/KeyError/AttributeError: respuesta de Riot con una forma no prevista.
        mensaje_error = MENSAJE_ERROR
        log.error("%s: %s (%s)", amigo.riot_id, error, type(error).__name__)

    # Barrera: el registro se publica en la rama de datos, así que nunca debe llevar PUUID.
    texto = json.dumps(registro, ensure_ascii=False)
    if '"puuid"' in texto or any(p in texto for p in (*slug_por_puuid, puuid) if p):
        raise SecretoEnSalida(f"Un PUUID apareció en el registro de {amigo.riot_id}; no se guardó.")
    escribir_json_atomico(ruta_registro, registro)
    return _entrada(amigo, mapa, registro, jugando, mensaje_error, ahora_ms), jugando


def _entrada(
    amigo: Amigo,
    mapa: MapaModos,
    registro: dict,
    jugando: dict | None,
    mensaje_error: str | None,
    ahora_ms: int | None = None,
) -> dict:
    """Arma la entrada de un amigo para lol.json a partir de su registro."""
    if jugando is not None:
        modo = mapa.obtener(jugando["queue_id"])
        jugando = {
            "partida_id": jugando["id"],
            "campeon_id": jugando["campeon_id"],
            "queue_id": jugando["queue_id"],
            "inicio": jugando["inicio"],
            "duracion": jugando["duracion"],
            "modo": modo.nombre,
            "categoria": modo.categoria,
        }

    partidas = []
    for partida in ultimas_partidas(registro, PARTIDAS_VISIBLES):
        modo = mapa.obtener(partida.get("queue_id"))
        partidas.append({**partida, "modo": modo.nombre, "categoria": modo.categoria})

    ultima_partida = max(
        (p["fecha"] for p in registro["partidas"].values() if isinstance(p.get("fecha"), int)),
        default=0,
    )
    ultima_act = (
        registro.get("ultima_actividad")
        if isinstance(registro.get("ultima_actividad"), int)
        and not isinstance(registro.get("ultima_actividad"), bool)
        else 0
    )
    ultima_conexion = max(ultima_partida, ultima_act) or None
    ultima_en_vivo = registro.get("ultima_en_vivo")
    if (
        not isinstance(ultima_en_vivo, dict)
        or not isinstance(ultima_en_vivo.get("fecha"), int)
        or isinstance(ultima_en_vivo.get("fecha"), bool)
        or ultima_en_vivo["fecha"] <= ultima_partida
    ):
        ultima_en_vivo = None

    return {
        "riot_id": amigo.riot_id,
        "nombre": amigo.nombre,
        "tag": amigo.tag,
        "slug": amigo.slug,
        "estado": "error" if mensaje_error else "ok",
        "error": mensaje_error,
        "seguimiento_desde": registro["seguimiento_desde"],
        "perfil": registro["perfil"],
        "rangos": registro["rangos"] or {"solo": None, "flex": None},
        "jugando": jugando,
        "ultima_conexion": ultima_conexion,
        "ultima_en_vivo": ultima_en_vivo,
        "estadisticas": calcular_estadisticas(registro["partidas"].values(), mapa),
        "actividad": resumir_actividad_diaria(
            registro["partidas"].values(),
            limite_dias=120,
            ahora_ms=ahora_ms,
            partidas_en_vivo=registro.get("partidas_en_vivo"),
        ),
        "partidas": partidas,
    }


def _publicar_participantes(participantes: list[dict], slug_por_puuid: dict) -> list[dict]:
    """Quita los PUUID y marca con el slug a los jugadores que son del grupo."""
    return [
        {
            "campeon_id": p["campeon_id"],
            "equipo": p["equipo"],
            "nombre": p["nombre"],
            "amigo": slug_por_puuid.get(p["puuid"]) if p["puuid"] else None,
        }
        for p in participantes
    ]


_PATRON_HUELLA = re.compile(r"[0-9a-f]{32}")
_PATRON_HUELLA_CAMPEON = re.compile(r"[0-9a-f]{32}:[0-9]{1,6}")


def _huella(puuid: str) -> str:
    """Identificador irreversible de un PUUID para el caché (que se publica en la rama de datos)."""
    return hashlib.sha256(puuid.encode()).hexdigest()[:32]


def _entero_valido(valor) -> bool:
    return isinstance(valor, int) and not isinstance(valor, bool) and valor >= 0


# Partidas en vivo previas conocidas para conservar historial de modos no indexados por Riot
# (por ejemplo ARAM Caos).
PARTIDAS_PREVIAS_INICIALES = [
    {
        "id": 1635529319,
        "inicio": 1793911344793,
        "equipos": {
            "100": [
                "447a21824189e0e776524913decde27c",
                "f078f2e18743b835a1493d43cfc1b21e",
                "7dea765d990b2cc001b9a7b513251da6",
                "646bfc01bf5c3dcf4183f3bcb4225976",
                "b96bc873c53056597849160c22bbd696",
            ],
            "200": [
                "bdf1489ce5e08c9b47337a79d7adda87",
                "90385420f7efbd4386d363b0e66fc2ea",  # InuPark #LAS
                "19a479b88ca314e434666a11506a990b",  # Big Gato#LAS
                "507344023a928626b980b97cca21f63e",
                "65417fa4c5b47f4ca7ba7cba3d1790ba",
            ],
        },
    },
    {
        "id": 1635527047,
        "inicio": 1793910275199,
        "equipos": {
            "100": [
                "90385420f7efbd4386d363b0e66fc2ea",  # InuPark #LAS
                "19a479b88ca314e434666a11506a990b",  # Big Gato#LAS
                "aea3afa30eaa7a25957004cc92eef2a0",  # Donger Dash#LAS
                "646bfc01bf5c3dcf4183f3bcb4225976",  # Mitjans#LAS
                "47c106c65275f5bd250f828c7ce30b95",  # Arthas1405#LAS
            ],
            "200": [
                "2235185536a3db01944b96830ced3c07",  # Caitlyn
                "35415f86774956ffe51793612f221f31",  # Mr Boombastic#Lee
                "9b9ce95bcdb59a5ac2bbd4506780c0c0",  # Domael#Sad
                "b96bc873c53056597849160c22bbd696",  # DrakTubi#LAS
            ],
        },
    },
]


def _rango_guardado_valido(rango) -> bool:
    """Un rango leído del caché tiene que tener la misma forma que uno recién validado."""
    if rango is None:
        return True
    return (
        isinstance(rango, dict)
        and rango.get("tier") in TIERS
        and rango.get("division") in (*DIVISIONES, None)
        and all(_entero_valido(rango.get(c)) for c in ("lp", "victorias", "derrotas"))
        and isinstance(rango.get("racha", False), bool)
    )


def _maestria_guardada_valida(maestria) -> bool:
    return isinstance(maestria, dict) and all(
        _entero_valido(maestria.get(c)) for c in ("nivel", "puntos")
    )


def _leer_cache_en_vivo(ruta: Path) -> dict:
    """Caché local de rango y maestría por partida en vivo: {"<gameId>": {...}}.

    Se valida todo lo que se lee: una entrada con forma inesperada se descarta (y se vuelve
    a pedir a Riot) en vez de pasar a lol.json o detener la ejecución.
    """
    try:
        datos = json.loads(Path(ruta).read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return {}
    if not isinstance(datos, dict):
        return {}
    cache = {}

    for clave, valor in datos.items():
        if not (
            isinstance(valor, dict)
            and isinstance(valor.get("rangos"), dict)
            and isinstance(valor.get("maestrias"), dict)
        ):
            continue
        # Las claves tienen que ser huellas (nunca PUUID crudos de cachés antiguos).
        entrada = {
            "rangos": {
                huella: rango
                for huella, rango in valor["rangos"].items()
                if _PATRON_HUELLA.fullmatch(huella) and _rango_guardado_valido(rango)
            },
            "maestrias": {
                c: m
                for c, m in valor["maestrias"].items()
                if _PATRON_HUELLA_CAMPEON.fullmatch(c) and _maestria_guardada_valida(m)
            },
        }
        if "premades" in valor and isinstance(valor["premades"], dict):
            entrada["premades"] = {}
            for huella, dato in valor["premades"].items():
                if not _PATRON_HUELLA.fullmatch(huella):
                    continue
                if isinstance(dato, int) and dato > 0:
                    entrada["premades"][huella] = {"grupo": dato, "partidas": 2}
                elif (
                    isinstance(dato, dict)
                    and isinstance(dato.get("grupo"), int)
                    and dato["grupo"] > 0
                ):
                    entrada["premades"][huella] = {
                        "grupo": dato["grupo"],
                        "partidas": int(dato.get("partidas") or 2),
                    }
        cache[clave] = entrada
    return cache


def _leer_recientes_en_vivo(ruta: Path) -> list[dict]:
    """Historial reciente de partidas en vivo para detectar compañeros en modos no indexados."""
    try:
        datos = json.loads(Path(ruta).read_text(encoding="utf-8"))
    except (OSError, ValueError):
        datos = []
    if not isinstance(datos, list):
        datos = []

    recientes: list[dict] = []
    for item in datos:
        if (
            isinstance(item, dict)
            and isinstance(item.get("id"), int)
            and isinstance(item.get("equipos"), dict)
        ):
            eq_map: dict[str, list[str]] = {}
            for eq_k, eq_v in item["equipos"].items():
                if isinstance(eq_v, list):
                    eq_map[str(eq_k)] = [
                        h for h in eq_v if isinstance(h, str) and _PATRON_HUELLA.fullmatch(h)
                    ]
            recientes.append(
                {
                    "id": item["id"],
                    "inicio": int(item.get("inicio") or 0),
                    "equipos": eq_map,
                }
            )

    ids_existentes = {r.get("id") for r in recientes}
    recientes.extend(p for p in PARTIDAS_PREVIAS_INICIALES if p["id"] not in ids_existentes)
    return recientes


def _actualizar_recientes_en_vivo(recientes: list[dict], activas: list[dict]) -> list[dict]:
    """Agrega las partidas activas al historial de partidas en vivo observadas (máximo 20)."""
    mapa_recientes = {r["id"]: r for r in recientes if isinstance(r.get("id"), int)}
    for activa in activas:
        equipos_huellas: dict[str, list[str]] = {}
        for p in activa.get("participantes", []):
            puuid = p.get("puuid")
            if puuid:
                eq = str(p.get("equipo", 100))
                equipos_huellas.setdefault(eq, []).append(_huella(puuid))
        mapa_recientes[activa["id"]] = {
            "id": activa["id"],
            "inicio": activa.get("inicio") or 0,
            "equipos": equipos_huellas,
        }
    return sorted(mapa_recientes.values(), key=lambda r: r.get("inicio", 0), reverse=True)[:20]


def _detectar_premades(
    cliente: ClienteRiot,
    participantes: list[dict],
    slug_por_puuid: dict,
    guardado_premades: dict[str, dict] | None = None,
    activa_id: int | None = None,
    recientes: list[dict] | None = None,
) -> tuple[dict[str, dict], dict[str, dict]]:
    """Detecta grupos premade en la partida activa.

    Evalúa a todos los jugadores del mismo equipo (amigos y desconocidos).
    Combina las partidas recientes devueltas por Match-v5 y el historial de partidas en vivo
    observadas localmente (crucial para modos que Riot no indexa en Match-v5, como ARAM Caos).
    Devuelve (premades_por_puuid, premades_por_huella) donde cada valor es un dict:
    {"grupo": int, "partidas": int} (indicando cuántas partidas recientes compartieron).
    """
    if guardado_premades:
        por_puuid: dict[str, dict] = {}
        for p in participantes:
            puuid = p.get("puuid")
            if puuid and _huella(puuid) in guardado_premades:
                dato = guardado_premades[_huella(puuid)]
                por_puuid[puuid] = dict(dato)
        return por_puuid, dict(guardado_premades)

    premades_puuid: dict[str, dict] = {}
    premades_huella: dict[str, dict] = {}
    siguiente_grupo = 1

    equipos: dict[int, list[dict]] = {}
    for p in participantes:
        eq = p.get("equipo", 100)
        equipos.setdefault(eq, []).append(p)

    for jugadores in equipos.values():
        con_puuid = [p for p in jugadores if p.get("puuid")]
        if len(con_puuid) < 2:
            continue

        ids_por_puuid: dict[str, set[str]] = {}
        for p in con_puuid:
            puuid = p["puuid"]
            try:
                lista_ids = cliente.ids_partidas(puuid, 3)
                ids_por_puuid[puuid] = set(lista_ids) if isinstance(lista_ids, list) else set()
            except (ErrorRiot, DatoInvalido, Exception) as error:
                log.debug("No se pudieron obtener partidas recientes de %s: %s", puuid, error)
                ids_por_puuid[puuid] = set()

        # Grupos de jugadores conectados: mapa de puuid -> {puuid: set(ids_compartidos)}
        conexiones: dict[str, dict[str, int]] = {p["puuid"]: {} for p in con_puuid}
        for i, p1 in enumerate(con_puuid):
            puuid1 = p1["puuid"]
            huella1 = _huella(puuid1)
            ids1 = ids_por_puuid.get(puuid1, set())
            for p2 in con_puuid[i + 1 :]:
                puuid2 = p2["puuid"]
                huella2 = _huella(puuid2)
                ids2 = ids_por_puuid.get(puuid2, set())
                coincidentes_ids = set(ids1 & ids2)

                # Historial de partidas en vivo observadas (para ARAM Caos y partidas muy recientes)
                if recientes:
                    for r in recientes:
                        if activa_id is not None and r.get("id") == activa_id:
                            continue
                        for miembros in (r.get("equipos") or {}).values():
                            if huella1 in miembros and huella2 in miembros:
                                id_reciente = f"LA2_{r['id']}"
                                if not any(str(r["id"]) in m_id for m_id in coincidentes_ids):
                                    coincidentes_ids.add(id_reciente)
                                break

                coincidentes = len(coincidentes_ids)
                if coincidentes > 0:
                    conexiones[puuid1][puuid2] = coincidentes
                    conexiones[puuid2][puuid1] = coincidentes

        # Componentes conexas
        visitados = set()
        grupos: list[list[str]] = []
        for p in con_puuid:
            puuid = p["puuid"]
            if puuid not in visitados and conexiones[puuid]:
                componente = []
                cola = [puuid]
                visitados.add(puuid)
                while cola:
                    actual = cola.pop(0)
                    componente.append(actual)
                    for vecino in conexiones[actual]:
                        if vecino not in visitados:
                            visitados.add(vecino)
                            cola.append(vecino)
                if len(componente) >= 2:
                    grupos.append(componente)

        for g in grupos:
            # Calcular el máximo de partidas compartidas dentro de este grupo
            max_partidas = 1
            for i, puuid1 in enumerate(g):
                for puuid2 in g[i + 1 :]:
                    if puuid2 in conexiones[puuid1]:
                        max_partidas = max(max_partidas, conexiones[puuid1][puuid2])

            for puuid in g:
                info_grupo = {"grupo": siguiente_grupo, "partidas": max_partidas}
                premades_puuid[puuid] = info_grupo
                premades_huella[_huella(puuid)] = info_grupo
            siguiente_grupo += 1

    return premades_puuid, premades_huella


def _datos_en_vivo(
    cliente: ClienteRiot,
    activas: list[dict],
    rangos_amigos: dict,
    slug_por_puuid: dict,
    cache: dict,
    recientes: list[dict] | None = None,
) -> tuple[dict, dict, dict, dict]:
    """Rango, maestría y premades de cada jugador de las partidas en vivo.

    Ninguno de ellos cambia durante una partida, así que se guardan por gameId y en las
    pasadas siguientes no se vuelven a pedir. Devuelve (rangos por PUUID, maestrías por
    (PUUID, campeón), premades por PUUID, caché nuevo solo con las partidas que siguen en curso).

    - Rango: Solo/Dúo, o Flex si no tiene. Los de los amigos ya se consultaron.
    - Maestría: con el campeón que está jugando; si nunca lo jugó, nivel y puntos en 0.
    - Premades: detección de grupos de 2 o más jugadores en el mismo equipo.
    - Si una llamada falla, ese dato queda en None y no se guarda en el caché (se reintenta).
    - Los jugadores en modo streamer no traen PUUID: quedan sin rango ni maestría.
    """
    rangos = dict(rangos_amigos)
    maestrias: dict[tuple[str, int], dict | None] = {}
    premades: dict[str, dict] = {}
    cache_nuevo: dict[str, dict] = {}

    for activa in activas:
        guardado = cache.get(str(activa["id"])) or {
            "rangos": {},
            "maestrias": {},
            "premades": {},
        }
        prem_p, prem_h = _detectar_premades(
            cliente,
            activa["participantes"],
            slug_por_puuid,
            guardado.get("premades"),
            activa_id=activa["id"],
            recientes=recientes,
        )
        premades.update(prem_p)
        guardado["premades"] = prem_h

        for jugador in activa["participantes"]:
            puuid, campeon = jugador["puuid"], jugador["campeon_id"]
            if not puuid:
                continue

            huella = _huella(puuid)
            if puuid not in rangos:
                if huella in guardado["rangos"]:
                    rangos[puuid] = guardado["rangos"][huella]
                else:
                    try:
                        ligas = validar_ligas(cliente.ligas(puuid))
                        rangos[puuid] = guardado["rangos"][huella] = ligas["solo"] or ligas["flex"]
                    except ErrorAutenticacion:
                        raise
                    except (ErrorRiot, DatoInvalido) as error:
                        log.warning("Rango de un jugador en vivo no disponible: %s", error)
                        rangos[puuid] = None

            clave = f"{huella}:{campeon}"
            if clave in guardado["maestrias"]:
                maestrias[(puuid, campeon)] = guardado["maestrias"][clave]
            else:
                try:
                    datos = cliente.maestria(puuid, campeon)
                    maestria = (
                        validar_maestria(datos) if datos is not None else {"nivel": 0, "puntos": 0}
                    )
                    maestrias[(puuid, campeon)] = guardado["maestrias"][clave] = maestria
                except ErrorAutenticacion:
                    raise
                except (ErrorRiot, DatoInvalido) as error:
                    log.warning("Maestría de un jugador en vivo no disponible: %s", error)
                    maestrias[(puuid, campeon)] = None
        cache_nuevo[str(activa["id"])] = guardado
    return rangos, maestrias, premades, cache_nuevo


def _partidas_en_vivo(
    activas: list[dict],
    mapa: MapaModos,
    slug_por_puuid: dict,
    rangos: dict,
    maestrias: dict | None = None,
    premades: dict | None = None,
) -> list[dict]:
    """Una entrada por partida en curso, aunque haya varios amigos en ella."""
    por_id: dict[int, dict] = {}
    for activa in activas:
        if activa["id"] in por_id:
            continue
        modo = mapa.obtener(activa["queue_id"])
        jugadores = [
            {
                **publico,
                "hechizos": original["hechizos"],
                "runas": original["runas"],
                "rango": _rango_en_vivo(rangos.get(original["puuid"])),
                "maestria": (maestrias or {}).get((original["puuid"], original["campeon_id"])),
                "premade": (
                    premades.get(original["puuid"])["grupo"]
                    if (premades or {}).get(original["puuid"])
                    else None
                ),
                "premade_partidas": (
                    premades.get(original["puuid"])["partidas"]
                    if (premades or {}).get(original["puuid"])
                    else None
                ),
            }
            for publico, original in zip(
                _publicar_participantes(activa["participantes"], slug_por_puuid),
                activa["participantes"],
                strict=True,
            )
        ]
        equipos = sorted({j["equipo"] for j in jugadores})
        por_id[activa["id"]] = {
            "id": activa["id"],
            "queue_id": activa["queue_id"],
            "modo": modo.nombre,
            "categoria": modo.categoria,
            "inicio": activa["inicio"],
            "duracion": activa["duracion"],
            "amigos": sorted({j["amigo"] for j in jugadores if j["amigo"]}),
            "equipos": [
                {
                    "equipo": e,
                    "jugadores": [j for j in jugadores if j["equipo"] == e],
                    "bloqueos": [b["campeon_id"] for b in activa["bloqueos"] if b["equipo"] == e],
                }
                for e in equipos
            ],
        }
    return list(por_id.values())


def _rango_en_vivo(rango: dict | None) -> dict | None:
    """Rango para la partida en vivo: tier, división, LP, winrate de la temporada y racha."""
    if not rango:
        return None
    return {
        "tier": rango["tier"],
        "division": rango["division"],
        "lp": rango["lp"],
        "victorias": rango["victorias"],
        "derrotas": rango["derrotas"],
        "winrate": winrate(rango["victorias"], rango["derrotas"]),
        # Rangos guardados antes de agregar la racha no traen el campo.
        "racha": rango.get("racha", False),
    }


def _partidas_registradas(dir_registro: Path, amigo: Amigo, ahora_ms: int) -> list[dict]:
    """Partidas del registro (ya guardado en esta ejecución). Si no se puede leer, ninguna."""
    try:
        registro = leer_registro(Path(dir_registro) / f"{amigo.slug}.json", amigo.riot_id, ahora_ms)
    except (OSError, ValueError):
        return []
    return list(registro["partidas"].values())


def _registrar_elementos_partida(usados: dict[str, set[int]], partida: dict) -> None:
    if partida.get("campeon_id") is not None:
        usados["campeones"].add(partida["campeon_id"])
    usados["campeones"].update(
        p["campeon_id"] for p in partida.get("participantes", []) if p.get("campeon_id")
    )
    for eq in (partida.get("equipos") or {}).values():
        usados["campeones"].update(b for b in eq.get("baneos", []) if b)
    usados["hechizos"].update(h for h in partida.get("hechizos", []) if h)
    usados["items"].update(i for i in partida.get("items", []) if i)
    runas = partida.get("runas") or {}
    usados["runas"].update(r for r in runas.values() if isinstance(r, int))
    usados["runas"].update(r for r in runas.get("primarias", []) if isinstance(r, int))
    usados["runas"].update(r for r in runas.get("secundarias", []) if isinstance(r, int))
    for p in partida.get("participantes", []):
        usados["hechizos"].update(h for h in p.get("hechizos", []) if h)
        usados["items"].update(i for i in p.get("items", []) if i)
        p_runas = p.get("runas") or {}
        usados["runas"].update(r for r in p_runas.values() if isinstance(r, int))
        usados["runas"].update(r for r in p_runas.get("primarias", []) if isinstance(r, int))
        usados["runas"].update(r for r in p_runas.get("secundarias", []) if isinstance(r, int))


def _elementos_usados(
    entradas: list[dict],
    en_vivo: list[dict],
    destacados: dict | None = None,
    campeones: dict | None = None,
    records: dict | None = None,
    detalles_destacados: dict | None = None,
) -> dict[str, set[int]]:
    usados: dict[str, set[int]] = {
        "campeones": set(),
        "hechizos": set(),
        "items": set(),
        "runas": set(),
    }
    for entrada in entradas:
        if entrada["jugando"] and entrada["jugando"]["campeon_id"] is not None:
            usados["campeones"].add(entrada["jugando"]["campeon_id"])
        for partida in entrada["partidas"]:
            _registrar_elementos_partida(usados, partida)
    for partida in ((detalles_destacados or {}).get("partidas") or {}).values():
        _registrar_elementos_partida(usados, partida)
    for clave in (
        "mejor_jugador_hoy",
        "peor_jugador_hoy",
        "mejor_jugador_semana",
        "peor_jugador_semana",
        "mejor_jugador_mes",
        "peor_jugador_mes",
    ):
        destacada = (destacados or {}).get(clave)
        if destacada:
            usados["campeones"].add(destacada["campeon_id"])
    # Los campeones de los rankings de las tarjetas (ventana al hacer clic).
    for grupo in ("tops", "tops_global"):
        for entradas in ((destacados or {}).get(grupo) or {}).values():
            for entrada in entradas:
                if "campeon_id" in entrada:
                    usados["campeones"].add(entrada["campeon_id"])
    if campeones:
        for bloque in ("global", "por_amigo"):
            datos_bloque = campeones.get(bloque) or {}
            if bloque == "global":
                periodos = list(datos_bloque.values())
            else:
                periodos = [p for am in datos_bloque.values() for p in am.values()]
            for p in periodos:
                for c in p.get("campeones", []):
                    if "campeon_id" in c:
                        usados["campeones"].add(c["campeon_id"])
    if records:
        for bloque in ("global", "por_amigo"):
            datos_bloque = records.get(bloque) or {}
            if bloque == "global":
                periodos = list(datos_bloque.values())
            else:
                periodos = [p for am in datos_bloque.values() for p in am.values()]
            for p in periodos:
                for cat in p.values():
                    if isinstance(cat, dict):
                        for rec in cat.values():
                            if isinstance(rec, dict) and rec.get("campeon_id"):
                                usados["campeones"].add(rec["campeon_id"])
    for partida in en_vivo:
        for equipo in partida["equipos"]:
            usados["campeones"].update(equipo["bloqueos"])
            for jugador in equipo["jugadores"]:
                usados["campeones"].add(jugador["campeon_id"])
                usados["hechizos"].update(h for h in jugador["hechizos"] if h)
                usados["runas"].update(r for r in jugador["runas"].values() if r)
    return usados


def ejecutar(
    cliente: ClienteRiot,
    api_key: str,
    amigos: list[Amigo],
    mapa: MapaModos,
    dir_datos: Path,
    ruta_salida: Path,
    cantidad: int = 20,
    ahora: datetime | None = None,
    ddragon: dict | None = None,
) -> dict:
    ahora = ahora or datetime.now(UTC)
    ahora_ms = int(ahora.timestamp() * 1000)
    inicio = time.monotonic()

    puuids = _resolver_puuids(cliente, amigos)
    slug_por_puuid = {puuid: slug for slug, puuid in puuids.items() if puuid}
    resultados = [
        procesar_amigo(
            cliente,
            amigo,
            puuids[amigo.slug],
            slug_por_puuid,
            mapa,
            Path(dir_datos) / "registro",
            cantidad,
            ahora_ms,
        )
        for amigo in amigos
    ]
    entradas = [entrada for entrada, _ in resultados]
    activas = [activa for _, activa in resultados if activa]
    # Los destacados usan el registro completo (lol.json solo lleva las últimas 10 partidas).
    # Si un registro trae algo raro, se omiten los destacados y el resto de lol.json sigue.
    registradas = {
        amigo.slug: _partidas_registradas(Path(dir_datos) / "registro", amigo, ahora_ms)
        for amigo in amigos
    }
    # Si un cálculo falla por algo raro en un registro, el otro y el resto de lol.json siguen.
    try:
        destacados = calcular_destacados(registradas, mapa, ahora_ms)
    except (TypeError, KeyError, AttributeError, ValueError) as error:
        log.error("No se pudieron calcular los destacados (%s)", type(error).__name__)
        destacados = None
    try:
        sinergia = {
            "ultimos_30_dias": calcular_sinergia(
                registradas, mapa, ahora_ms - DIAS_RELLENO * 24 * 60 * 60 * 1000
            ),
            "todo": calcular_sinergia(registradas, mapa),
        }
    except (TypeError, KeyError, AttributeError, ValueError) as error:
        log.error("No se pudo calcular la sinergia (%s)", type(error).__name__)
        sinergia = None
    try:
        estadisticas_campeones = calcular_estadisticas_campeones(registradas, mapa, ahora_ms)
    except (TypeError, KeyError, AttributeError, ValueError) as error:
        log.error(
            "No se pudieron calcular las estadísticas de campeones (%s)", type(error).__name__
        )
        estadisticas_campeones = None
    try:
        nombres_amigos = {a.slug: (a.nombre or a.slug) for a in amigos}
        datos_records = calcular_records(registradas, nombres_amigos, mapa, ahora_ms)
    except (TypeError, KeyError, AttributeError, ValueError) as error:
        log.error("No se pudieron calcular los récords (%s)", type(error).__name__)
        datos_records = None
    rangos_amigos = {
        puuids[entrada["slug"]]: (entrada["rangos"]["solo"] or entrada["rangos"]["flex"])
        for entrada in entradas
        if puuids.get(entrada["slug"])
    }
    ruta_cache = Path(dir_datos) / "en_vivo_cache.json"
    ruta_recientes = Path(dir_datos) / "recientes_en_vivo.json"
    recientes_previos = _leer_recientes_en_vivo(ruta_recientes)
    recientes_actualizados = _actualizar_recientes_en_vivo(recientes_previos, activas)
    escribir_json_atomico(ruta_recientes, recientes_actualizados)

    rangos, maestrias, premades, cache_en_vivo = _datos_en_vivo(
        cliente,
        activas,
        rangos_amigos,
        slug_por_puuid,
        _leer_cache_en_vivo(ruta_cache),
        recientes=recientes_actualizados,
    )
    escribir_json_atomico(ruta_cache, cache_en_vivo)
    en_vivo = _partidas_en_vivo(activas, mapa, slug_por_puuid, rangos, maestrias, premades)

    detalles_destacados = construir_detalles_destacados(destacados, registradas, mapa)
    try:
        datos_recap = calcular_recap_anual(
            registradas,
            ahora_ms,
            campeones=estadisticas_campeones,
            sinergia=sinergia,
        )
    except (TypeError, KeyError, AttributeError, ValueError) as error:
        log.error("No se pudo calcular el recap anual (%s)", type(error).__name__)
        datos_recap = None

    salida = {
        "version": VERSION_SALIDA,
        "actualizado": ahora.isoformat(timespec="seconds").replace("+00:00", "Z"),
        "ddragon": datos_ddragon.para_salida(
            ddragon,
            _elementos_usados(
                entradas,
                en_vivo,
                destacados,
                estadisticas_campeones,
                datos_records,
                detalles_destacados,
            ),
        ),
        "en_vivo": en_vivo,
        "destacados": destacados,
        "sinergia": sinergia,
        "campeones": estadisticas_campeones,
        "records": datos_records,
        "recap": datos_recap,
        "amigos": entradas,
        "ranking": calcular_ranking(entradas),
    }

    puuids = set(slug_por_puuid) | {
        j["puuid"] for activa in activas for j in activa["participantes"] if j["puuid"]
    }
    _asegurar_sin_secretos(salida, api_key, puuids)
    _asegurar_sin_secretos(detalles_destacados, api_key, puuids)

    escribir_json_atomico(ruta_salida, salida)
    escribir_json_atomico(
        Path(ruta_salida).with_name("detalles_destacados.json"), detalles_destacados
    )
    log.info("lol.json generado en %.1f s: %s", time.monotonic() - inicio, ruta_salida)
    return salida


def _asegurar_sin_secretos(datos: dict, api_key: str, puuids: set[str]) -> None:
    """Última barrera: ninguna key ni PUUID debe terminar en un archivo que lee la web."""
    texto = json.dumps(datos, ensure_ascii=False)
    if (api_key and api_key in texto) or "RGAPI-" in texto.upper():
        raise SecretoEnSalida("La API key apareció en los datos de salida; no se escribió nada.")
    if any(puuid in texto for puuid in puuids):
        raise SecretoEnSalida("Un PUUID apareció en los datos de salida; no se escribió nada.")
