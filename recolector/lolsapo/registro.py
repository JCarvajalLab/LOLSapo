"""Registro acumulado de partidas por amigo y cálculo de estadísticas.

Riot solo da victorias/derrotas oficiales para rankeds, así que LOLSapo guarda un resumen de
cada partida que ve (de cualquier modo) y calcula sus propias estadísticas a partir de ahí.
Cada amigo tiene su archivo en datos/registro/<slug>.json.
"""

import json
import logging
import os
import tempfile
from collections.abc import Iterable
from datetime import UTC, datetime
from pathlib import Path
from zoneinfo import ZoneInfo

from .modos import CATEGORIAS, MapaModos

# v2: cada partida guarda además ítems, hechizos, runas, CS y participantes.
# v3: sin PUUID. El registro se publica en la rama de datos (repo público), así que los
#     participantes se guardan como {"amigo": slug | None} y el PUUID del amigo se pide en
#     cada ejecución.
VERSION_REGISTRO = 3
ZONA_CHILE = ZoneInfo("America/Santiago")

log = logging.getLogger(__name__)


def registro_vacio(riot_id: str, ahora_ms: int) -> dict:
    return {
        "version": VERSION_REGISTRO,
        "riot_id": riot_id,
        "seguimiento_desde": ahora_ms,
        "perfil": None,
        "rangos": None,
        "partidas": {},
    }


def leer_registro(ruta: Path, riot_id: str, ahora_ms: int) -> dict:
    """Lee el registro de un amigo. Si no existe, devuelve uno vacío.

    Si el archivo está dañado no se sobrescribe: se lanza el error para no perder historial.
    """
    try:
        registro = json.loads(Path(ruta).read_text(encoding="utf-8"))
    except FileNotFoundError:
        return registro_vacio(riot_id, ahora_ms)
    if (
        not isinstance(registro, dict)
        or registro.get("version") not in (1, 2, VERSION_REGISTRO)
        or not isinstance(registro.get("partidas"), dict)
    ):
        raise ValueError(f"Registro con formato inesperado: {ruta}")
    # v1 -> v2: las partidas viejas siguen contando en las estadísticas; las que aún aparezcan
    # entre las recientes se vuelven a descargar una vez para completar su detalle.
    # v2 -> v3: se borra el PUUID del amigo; el de los participantes lo quita
    # `anonimizar_partidas` (necesita saber quiénes son los amigos).
    registro.pop("puuid", None)
    registro["version"] = VERSION_REGISTRO
    return registro


def anonimizar_participantes(participantes: list[dict], slug_por_puuid: dict) -> list[dict]:
    """Reemplaza el PUUID de cada participante por el slug del amigo (o None si no es del grupo).

    Es idempotente: los participantes que ya no traen PUUID quedan igual.
    """
    resultado = []
    for p in participantes:
        if "puuid" in p:
            p = {k: v for k, v in p.items() if k != "puuid"} | {
                "amigo": slug_por_puuid.get(p["puuid"]) if p["puuid"] else None
            }
        resultado.append(p)
    return resultado


def anonimizar_partidas(registro: dict, slug_por_puuid: dict) -> None:
    """Quita los PUUID que queden en las partidas guardadas (registros v2)."""
    for partida in registro["partidas"].values():
        if "participantes" in partida:
            partida["participantes"] = anonimizar_participantes(
                partida["participantes"], slug_por_puuid
            )


def completa(partida: dict) -> bool:
    """True si la partida ya tiene el detalle de la versión actual del registro.

    Las que no lo tienen se vuelven a descargar una vez si siguen entre las recientes (por
    ejemplo, las guardadas antes de agregar el daño o el desglose de participantes).
    """
    if not (isinstance(partida, dict) and "participantes" in partida and "danio" in partida):
        return False
    # En TFT las partidas traen "puesto" o "unidades"; sus participantes llevan
    # el tablero de los 8 jugadores ("unidades") en la versión actual del registro.
    if "puesto" in partida or "unidades" in partida:
        parts = partida.get("participantes")
        if isinstance(parts, list) and parts:
            p0 = parts[0]
            if isinstance(p0, dict) and "unidades" not in p0:
                return False
        return True
    parts = partida.get("participantes")
    if isinstance(parts, list) and parts:
        p0 = parts[0]
        if isinstance(p0, dict) and "items" not in p0 and "asesinatos" not in p0:
            return False
    if "curva_oro" not in partida:
        return False
    return True


def escribir_json_atomico(ruta: Path, datos) -> None:
    """Escribe a un archivo temporal y luego lo renombra, para no dejar archivos a medias."""
    ruta = Path(ruta)
    ruta.parent.mkdir(parents=True, exist_ok=True)
    descriptor, temporal = tempfile.mkstemp(dir=ruta.parent, prefix=f".{ruta.name}.", suffix=".tmp")
    try:
        with os.fdopen(descriptor, "w", encoding="utf-8", newline="\n") as archivo:
            json.dump(datos, archivo, ensure_ascii=False, indent=2, sort_keys=True)
            archivo.write("\n")
        os.replace(temporal, ruta)
    except BaseException:
        Path(temporal).unlink(missing_ok=True)
        raise


def ids_nuevos(ids: Iterable[str], registro: dict) -> list[str]:
    """Ids que faltan en el registro o les falta detalle (el resto no se vuelve a descargar)."""
    guardadas = registro["partidas"]
    return [i for i in ids if i not in guardadas or not completa(guardadas[i])]


def agregar_partidas(registro: dict, resumenes: Iterable[dict]) -> int:
    """Agrega partidas nuevas o completa las que no tenían detalle. Devuelve cuántas cambió."""
    agregadas = 0
    for resumen in resumenes:
        existente = registro["partidas"].get(resumen["id"])
        if existente is None or not completa(existente):
            registro["partidas"][resumen["id"]] = resumen
            agregadas += 1
    return agregadas


def ultimas_partidas(registro: dict, cantidad: int = 10) -> list[dict]:
    partidas = sorted(registro["partidas"].values(), key=lambda p: p["fecha"], reverse=True)
    return partidas[:cantidad]


def winrate(victorias: int, derrotas: int) -> float | None:
    jugadas = victorias + derrotas
    return round(victorias * 100 / jugadas, 1) if jugadas else None


def _contador() -> dict:
    return {"partidas": 0, "victorias": 0, "derrotas": 0, "remakes": 0, "winrate": None}


def _sumar(contador: dict, resultado: str) -> None:
    contador["partidas"] += 1
    clave = {"victoria": "victorias", "derrota": "derrotas", "remake": "remakes"}[resultado]
    contador[clave] += 1


def calcular_estadisticas(partidas: Iterable[dict], mapa: MapaModos) -> dict:
    """Victorias, derrotas y winrate en total, por categoría y por modo.

    Los remakes se cuentan aparte y no afectan el winrate.
    """
    total = _contador()
    por_categoria = {categoria: _contador() for categoria in CATEGORIAS}
    por_modo: dict[str, dict] = {}

    for partida in partidas:
        modo = mapa.obtener(partida.get("queue_id"))
        if not mapa.conocido(modo.queue_id):
            # Todos los modos desconocidos se agrupan en una sola fila "Modo especial".
            modo = mapa.obtener(None)
        clave_modo = str(modo.queue_id)
        if clave_modo not in por_modo:
            por_modo[clave_modo] = {
                "queue_id": modo.queue_id,
                "nombre": modo.nombre,
                "categoria": modo.categoria,
                **_contador(),
            }
        for contador in (total, por_categoria[modo.categoria], por_modo[clave_modo]):
            _sumar(contador, partida["resultado"])

    for contador in (total, *por_categoria.values(), *por_modo.values()):
        contador["winrate"] = winrate(contador["victorias"], contador["derrotas"])

    return {
        "total": total,
        "por_categoria": por_categoria,
        "por_modo": sorted(por_modo.values(), key=lambda m: (-m["partidas"], m["nombre"])),
    }


def resumir_actividad_diaria(
    partidas: Iterable[dict],
    limite_dias: int = 120,
    ahora_ms: int | None = None,
    partidas_en_vivo: dict | None = None,
) -> dict[str, dict]:
    """Resume la actividad diaria (partidas, victorias, derrotas, remakes, duración)

    agrupada por fecha YYYY-MM-DD en la zona horaria de Chile.
    Incluye partidas vistas en vivo no indexadas (ej. ARAM Caos) sin duplicar las ya indexadas.
    Si se especifica `limite_dias` y `ahora_ms`, solo incluye partidas dentro de esa ventana.
    """
    corte_ms = (ahora_ms - limite_dias * 24 * 3600 * 1000) if ahora_ms and limite_dias else None
    actividad: dict[str, dict] = {}
    ids_indexados: set[str] = set()

    def _dia(fecha_ms: int) -> dict:
        dt = datetime.fromtimestamp(fecha_ms / 1000, tz=UTC).astimezone(ZONA_CHILE)
        clave_fecha = dt.strftime("%Y-%m-%d")
        if clave_fecha not in actividad:
            actividad[clave_fecha] = {
                "partidas": 0,
                "victorias": 0,
                "derrotas": 0,
                "remakes": 0,
                "duracion": 0,
            }
        return actividad[clave_fecha]

    for p in partidas:
        pid = p.get("id")
        if isinstance(pid, str) and pid:
            ids_indexados.add(pid)
            if "_" in pid:
                ids_indexados.add(pid.rsplit("_", 1)[-1])

        fecha_ms = p.get("fecha")
        if not isinstance(fecha_ms, int) or (corte_ms is not None and fecha_ms < corte_ms):
            continue

        dia = _dia(fecha_ms)
        res = p.get("resultado")
        dia["partidas"] += 1
        if res == "victoria":
            dia["victorias"] += 1
        elif res == "derrota":
            dia["derrotas"] += 1
        elif res == "remake":
            dia["remakes"] += 1

        dur = p.get("duracion")
        if isinstance(dur, (int, float)) and dur > 0:
            dia["duracion"] += int(dur)

    if isinstance(partidas_en_vivo, dict):
        for game_id, info in partidas_en_vivo.items():
            if not isinstance(info, dict) or str(game_id) in ids_indexados:
                continue
            fecha_ms = info.get("fecha")
            if (
                not isinstance(fecha_ms, int)
                or isinstance(fecha_ms, bool)
                or (corte_ms is not None and fecha_ms < corte_ms)
            ):
                continue
            dia = _dia(fecha_ms)
            dia["partidas"] += 1
            dia["sin_resultado"] = dia.get("sin_resultado", 0) + 1
            dur = info.get("duracion")
            if isinstance(dur, (int, float)) and not isinstance(dur, bool) and dur > 0:
                dia["duracion"] += int(dur)

    return dict(sorted(actividad.items()))
