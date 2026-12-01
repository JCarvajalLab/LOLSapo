"""Destacados del grupo (LoL), calculados desde el registro de cada amigo.

Solo cuentan Normal y Ranked (Solo/Dúo y Flex): ARAM, ARAM Caos y los modos especiales
quedan fuera. Los remakes tampoco cuentan. Todo usa partidas "en grupo": 2 o más del grupo en
el mismo equipo.

Bloque "hoy" (desde las 12:00 de Chile; se reinicia cada día a esa hora):
- Mejor y peor jugador de la partida: cada amigo en cada partida es una actuación, y gana la de
  KDA más alto o más bajo (por partida, sin sumar).
- Balance del grupo: victorias y derrotas de las partidas en grupo (cada partida cuenta una vez).

Bloque "semana" (de lunes a domingo; se reinicia el lunes a la 01:00 de Chile):
- Más partidas: quien jugó más partidas en grupo.
- Mejor winrate: desde 2 partidas; gana el % más alto y, con el mismo %, quien jugó más.
- Mejor y peor jugador de la semana: como los de hoy, con las partidas de la semana.
- Rachas en equipo: las partidas en grupo de la semana, en orden. La racha sigue mientras se
  repite el resultado y cada partida comparte al menos un amigo con la anterior; trae a todos
  los que participaron y cuántas partidas de la racha jugó cada uno. Se arman desde las
  partidas (que dicen qué amigos estaban en el equipo), no desde el registro de cada uno: así
  una partida registrada por un amigo cuenta para todos los que la jugaron.

Bloque "mes" (del día 1 a la 01:00 de Chile al día 1 del mes siguiente; se actualiza durante
todo el mes): mejor y peor jugador y balance del grupo, con las partidas en grupo del mes. Los
días 1, 2 y 3 se muestra el mes anterior, ya cerrado, para que no quede vacío. Se cuenta desde
octubre de 2026.

Además, `tops` trae el ranking del grupo de cada tarjeta (menos las rachas), con una entrada
por amigo: su mejor o peor partida, su récord o sus partidas en el período.

Con empate exacto (después de los desempates) aparecen todos los amigos que lo ganan: lo normal,
porque el grupo suele jugar junto.
"""

from collections.abc import Iterable
from datetime import UTC, datetime, timedelta
from zoneinfo import ZoneInfo

from .modos import MapaModos
from .registro import winrate

CATEGORIAS = ("ranked", "normal")
MINIMO_EN_GRUPO = 2  # amigos en el mismo equipo para que una partida sea "en grupo"
MINIMO_PARTIDAS = 2  # para el winrate: así no gana alguien con 1 sola partida
ZONA = ZoneInfo("America/Santiago")
# El "día" del grupo empieza a las 12:00 de Chile (antes de esa hora nadie juega en grupo).
HORA_INICIO_DIA = 12
# La semana va de lunes a domingo y empieza el lunes a la 01:00 de Chile.
HORA_INICIO_SEMANA = 1


def _a_las(fecha: datetime, hora: int) -> datetime:
    return fecha.replace(hour=hora, minute=0, second=0, microsecond=0)


def _ms(fecha: datetime) -> int:
    return int(fecha.timestamp() * 1000)


def _en_chile(ahora_ms: int) -> datetime:
    return datetime.fromtimestamp(ahora_ms / 1000, tz=UTC).astimezone(ZONA)


def inicio_del_dia(ahora_ms: int) -> int:
    """Última vez que fueron las 12:00 en Chile (en ms). A las 2:00 sigue siendo "ayer"."""
    ahora = _en_chile(ahora_ms)
    inicio = _a_las(ahora, HORA_INICIO_DIA)
    if inicio > ahora:
        inicio = _a_las(ahora - timedelta(days=1), HORA_INICIO_DIA)
    return _ms(inicio)


def inicio_de_la_semana(ahora_ms: int) -> int:
    """Último lunes a la 01:00 de Chile (en ms). El lunes a las 00:30 sigue siendo la anterior."""
    ahora = _en_chile(ahora_ms)
    inicio = _a_las(ahora - timedelta(days=ahora.weekday()), HORA_INICIO_SEMANA)
    if inicio > ahora:
        inicio = _a_las(inicio - timedelta(days=7), HORA_INICIO_SEMANA)
    return _ms(inicio)


# El mes empieza el día 1 a la 01:00 de Chile (como la semana: lo jugado pasada la medianoche
# del último día cuenta para el mes que termina). Los primeros días se muestra el anterior.
HORA_INICIO_MES = 1
DIAS_MES_ANTERIOR = 3
PRIMER_MES = (2026, 10)  # antes de octubre de 2026 no hay registro completo
PRIMER_ANIO = 2026
TOP_ANUAL_GLOBAL = 20
TOP_ANUAL_JUGADOR = 10
MINIMO_CAMPEON_MALDITO = 5
MINIMO_CAMPEON_MALDITO_RESPALDO = 3
TOP_CAMPEONES_MALDITOS = 10
MINIMO_ANUAL_PREMIO = 5
MINIMO_KILLS_KS = 10
MESES = (
    "enero",
    "febrero",
    "marzo",
    "abril",
    "mayo",
    "junio",
    "julio",
    "agosto",
    "septiembre",
    "octubre",
    "noviembre",
    "diciembre",
)


def _inicio_mes(anio: int, mes: int) -> datetime:
    return datetime(anio, mes, 1, HORA_INICIO_MES, tzinfo=ZONA)


def _mes_siguiente(anio: int, mes: int) -> tuple[int, int]:
    return (anio + 1, 1) if mes == 12 else (anio, mes + 1)


def mes_a_mostrar(ahora_ms: int) -> dict:
    """El mes del bloque "mes": {"anio", "mes", "nombre", "desde", "hasta", "cerrado"}.

    El mes en curso (con `hasta` = inicio del siguiente) o, los días 1 a 3, el anterior cerrado.
    Nunca antes de PRIMER_MES.
    """
    ahora = _en_chile(ahora_ms)
    anio, mes = ahora.year, ahora.month
    if ahora < _inicio_mes(anio, mes):  # día 1 antes de la 01:00: sigue el mes anterior
        anio, mes = (anio - 1, 12) if mes == 1 else (anio, mes - 1)
    cerrado = False
    if ahora < _inicio_mes(anio, mes) + timedelta(days=DIAS_MES_ANTERIOR):
        anterior = (anio - 1, 12) if mes == 1 else (anio, mes - 1)
        if anterior >= PRIMER_MES:
            anio, mes, cerrado = *anterior, True
    if (anio, mes) < PRIMER_MES:
        anio, mes = PRIMER_MES
    return {
        "anio": anio,
        "mes": mes,
        "nombre": MESES[mes - 1],
        "desde": _ms(_inicio_mes(anio, mes)),
        "hasta": _ms(_inicio_mes(*_mes_siguiente(anio, mes))),
        "cerrado": cerrado,
    }


RACHA_MINIMA = 2


def kda(asesinatos: int, muertes: int, asistencias: int) -> float:
    """(asesinatos + asistencias) / muertes, con muertes mínimo 1 (sin muertes = "perfecto")."""
    return round((asesinatos + asistencias) / max(muertes, 1), 2)


def _entero(valor) -> bool:
    return isinstance(valor, int) and not isinstance(valor, bool) and valor >= 0


def _completa(partida) -> bool:
    """Una partida del registro con todo lo que usan los destacados (si no, se omite)."""
    return (
        isinstance(partida, dict)
        and isinstance(partida.get("id"), str)
        and isinstance(partida.get("campeon"), str)
        and all(
            _entero(partida.get(c)) for c in ("asesinatos", "muertes", "asistencias", "campeon_id")
        )
    )


def partidas_validas(partidas: Iterable[dict], mapa: MapaModos, desde_ms: int) -> list[dict]:
    validas = [
        p
        for p in partidas
        if _completa(p)
        and isinstance(p.get("fecha"), int)
        and p["fecha"] >= desde_ms
        and p.get("resultado") in ("victoria", "derrota")
        and mapa.obtener(p.get("queue_id")).categoria in CATEGORIAS
    ]
    return sorted(validas, key=lambda p: p["fecha"])


def companeros(partida: dict) -> set[str]:
    """Amigos (slugs) que jugaron en el mismo equipo que el dueño de la partida, incluido él."""
    equipo = partida.get("equipo")
    return {
        p["amigo"]
        for p in partida.get("participantes") or []
        if isinstance(p, dict) and isinstance(p.get("amigo"), str) and p.get("equipo") == equipo
    }


def en_grupo(partida: dict) -> bool:
    """True si 2 o más del grupo jugaron la partida en el mismo equipo."""
    return len(companeros(partida)) >= MINIMO_EN_GRUPO


def partidas_en_grupo(validas: dict[str, list[dict]]) -> list[tuple[dict, set[str]]]:
    """Partidas en grupo de todos, sin repetir, en orden: (partida, amigos del equipo).

    Una partida aparece en el registro de quien la jugó, pero sus participantes dicen quiénes
    más estaban en el equipo (y el resultado es el mismo para todos ellos). Solo cuentan los
    amigos que siguen en la lista.
    """
    unicas: dict[str, tuple[dict, set[str]]] = {}
    for partidas in validas.values():
        for partida in partidas:
            equipo = companeros(partida) & validas.keys()
            if partida["id"] not in unicas and len(equipo) >= MINIMO_EN_GRUPO:
                unicas[partida["id"]] = (partida, equipo)
    return sorted(unicas.values(), key=lambda u: (u[0]["fecha"], u[0]["id"]))


def _racha_en_equipo(en_grupo_ordenadas: list[tuple[dict, set[str]]], resultado: str):
    """La racha más larga de `resultado` jugando en grupo.

    La racha sigue mientras el resultado se repite y cada partida comparte al menos un amigo
    con la anterior (si se suma alguien, la racha continúa). Se corta con el resultado
    contrario o si la partida siguiente la juega otro grupo sin nadie en común.
    Con empate de largo, gana la más reciente.
    """
    mejor: list[tuple[dict, set[str]]] = []
    actual: list[tuple[dict, set[str]]] = []
    for partida, equipo in en_grupo_ordenadas:
        sigue = (
            actual
            and partida["resultado"] == actual[-1][0]["resultado"]
            and (equipo & actual[-1][1])
        )
        actual = [*actual, (partida, equipo)] if sigue else [(partida, equipo)]
        if actual[0][0]["resultado"] == resultado and len(actual) >= len(mejor):
            mejor = actual
    if len(mejor) < RACHA_MINIMA:
        return None
    partidas_por_amigo: dict[str, int] = {}
    for _, equipo in mejor:
        for slug in equipo:
            partidas_por_amigo[slug] = partidas_por_amigo.get(slug, 0) + 1
    return {
        "racha": len(mejor),
        # Primero quienes jugaron más partidas de la racha.
        "amigos": sorted(partidas_por_amigo, key=lambda s: (-partidas_por_amigo[s], s)),
        "partidas": partidas_por_amigo,
        "desde": mejor[0][0]["fecha"],
        "hasta": mejor[-1][0]["fecha"],
    }


def _resumen(partidas: list[dict]) -> dict:
    victorias = sum(p["resultado"] == "victoria" for p in partidas)
    totales = {c: sum(p[c] for p in partidas) for c in ("asesinatos", "muertes", "asistencias")}
    return {
        "partidas": len(partidas),
        "victorias": victorias,
        "derrotas": len(partidas) - victorias,
        "winrate": winrate(victorias, len(partidas) - victorias),
        **totales,
        "kda": kda(totales["asesinatos"], totales["muertes"], totales["asistencias"]),
    }


def _ganadores(resumenes: dict[str, dict], clave, minimo: int = 1) -> list[str]:
    """Slugs con la mejor `clave` entre los que tienen al menos `minimo` partidas."""
    candidatos = {s: r for s, r in resumenes.items() if r["partidas"] >= minimo}
    if not candidatos:
        return []
    mejor = max(clave(r) for r in candidatos.values())
    return sorted(s for s, r in candidatos.items() if clave(r) == mejor)


def _destacado(ganadores: list[str], resumenes: dict, campos: tuple[str, ...]) -> dict | None:
    if not ganadores:
        return None
    # Con empate exacto los valores son iguales: se toman del primero.
    datos = resumenes[ganadores[0]]
    return {"amigos": ganadores, **{c: datos[c] for c in campos}}


def _rango_anio(anio: int) -> tuple[int, int]:
    """Inicio (1 de enero 01:00 de Chile) y fin (1 de enero 01:00 del año siguiente) en ms."""
    inicio = datetime(anio, 1, 1, HORA_INICIO_MES, tzinfo=ZONA)
    fin = datetime(anio + 1, 1, 1, HORA_INICIO_MES, tzinfo=ZONA)
    return _ms(inicio), _ms(fin)


def _calcular_campeones_malditos(actuaciones: dict[str, list[dict]], mapa: MapaModos) -> list[dict]:
    """Campeones con peor winrate del grupo en el año (mínimo 5 partidas, o 3 de respaldo)."""
    acumulados: dict[int, dict] = {}
    for slug, ps in actuaciones.items():
        for p in ps:
            cid = p.get("campeon_id")
            if not isinstance(cid, int) or isinstance(cid, bool) or cid <= 0:
                continue
            item = acumulados.setdefault(
                cid,
                {
                    "campeon_id": cid,
                    "campeon": str(p.get("campeon") or "Desconocido"),
                    "partidas": 0,
                    "victorias": 0,
                    "derrotas": 0,
                    "asesinatos": 0,
                    "muertes": 0,
                    "asistencias": 0,
                    "por_amigo": {},
                    "detalle": [],
                },
            )
            item["partidas"] += 1
            if p.get("resultado") == "victoria":
                item["victorias"] += 1
            else:
                item["derrotas"] += 1
            item["asesinatos"] += int(p.get("asesinatos") or 0)
            item["muertes"] += int(p.get("muertes") or 0)
            item["asistencias"] += int(p.get("asistencias") or 0)
            item["por_amigo"][slug] = item["por_amigo"].get(slug, 0) + 1
            item["detalle"].append((slug, p))

    candidatos = [s for s in acumulados.values() if s["partidas"] >= MINIMO_CAMPEON_MALDITO]
    if not candidatos:
        candidatos = [
            s for s in acumulados.values() if s["partidas"] >= MINIMO_CAMPEON_MALDITO_RESPALDO
        ]

    salida = []
    for s in candidatos:
        amigos_ord = sorted(s["por_amigo"], key=lambda sm: (-s["por_amigo"][sm], sm))
        partidas_ord = sorted(
            s["detalle"], key=lambda par: _orden_partida(par[0], par[1], mejor=False)
        )
        partidas_detalle = [
            {**_entrada_partida(slug, p, mapa), "duracion": _duracion(p)}
            for slug, p in partidas_ord[:50]
        ]
        salida.append(
            {
                "campeon_id": s["campeon_id"],
                "campeon": s["campeon"],
                "partidas": s["partidas"],
                "victorias": s["victorias"],
                "derrotas": s["derrotas"],
                "winrate": winrate(s["victorias"], s["derrotas"]),
                "kda": kda(s["asesinatos"], s["muertes"], s["asistencias"]),
                "amigos": amigos_ord,
                "partidas_detalle": partidas_detalle,
            }
        )

    salida.sort(
        key=lambda c: (c["winrate"], -c["derrotas"], -c["partidas"], c["kda"], c["campeon"])
    )
    return salida[:TOP_CAMPEONES_MALDITOS]


def _calcular_modo_pve(actuaciones: dict[str, list[dict]]) -> list[dict]:
    """Ranking anual de menor participación en asesinatos (KP%) con mínimo 5 partidas."""
    salida = []
    for slug, ps in actuaciones.items():
        con_kp = [
            p
            for p in ps
            if isinstance(p.get("participacion"), (int, float))
            and not isinstance(p.get("participacion"), bool)
        ]
        if len(con_kp) < MINIMO_ANUAL_PREMIO:
            continue
        n = len(con_kp)
        kp_prom = round(sum(float(p["participacion"]) for p in con_kp) / n, 1)
        total_cs = sum(int(p.get("cs") or 0) for p in con_kp)
        total_dur = sum(int(p.get("duracion") or 0) for p in con_kp)
        cs_min = round(total_cs / (total_dur / 60), 1) if total_dur > 0 else 0.0
        salida.append(
            {
                "amigos": [slug],
                "partidas": n,
                "kp_promedio": kp_prom,
                "cs_min": cs_min,
            }
        )

    salida.sort(key=lambda e: (e["kp_promedio"], -e["cs_min"], -e["partidas"], e["amigos"][0]))
    return salida


def _resumen_campeones_ks(con_danio: list[dict]) -> tuple[list[dict], dict | None]:
    """Top 5 campeones más KS del jugador y, si tiene >5, el último (mayor daño/kill)."""
    por_campeon: dict[int, dict] = {}
    for p in con_danio:
        cid = p.get("campeon_id")
        if not isinstance(cid, int) or isinstance(cid, bool) or cid <= 0:
            continue
        item = por_campeon.setdefault(
            cid,
            {
                "campeon_id": cid,
                "campeon": str(p.get("campeon") or "Desconocido"),
                "partidas": 0,
                "asesinatos": 0,
                "danio_total": 0,
            },
        )
        item["partidas"] += 1
        item["asesinatos"] += int(p.get("asesinatos") or 0)
        item["danio_total"] += _danio(p) or 0

    candidatos = [s for s in por_campeon.values() if s["partidas"] >= 5 and s["asesinatos"] >= 5]
    if not candidatos:
        candidatos = [
            s for s in por_campeon.values() if s["partidas"] >= 3 and s["asesinatos"] >= 3
        ]
    if not candidatos:
        candidatos = [
            s for s in por_campeon.values() if s["partidas"] >= 2 and s["asesinatos"] >= 2
        ]

    salida = [
        {
            "campeon_id": s["campeon_id"],
            "campeon": s["campeon"],
            "partidas": s["partidas"],
            "asesinatos": s["asesinatos"],
            "danio_por_kill": round(s["danio_total"] / s["asesinatos"]),
            "danio_promedio": round(s["danio_total"] / s["partidas"]),
        }
        for s in candidatos
    ]
    salida.sort(key=lambda c: (c["danio_por_kill"], -c["partidas"], -c["asesinatos"], c["campeon"]))
    menos_ks = {**salida[-1], "puesto": len(salida)} if len(salida) > 5 else None
    return salida[:5], menos_ks


def _campeones_ks_jugador(con_danio: list[dict]) -> list[dict]:
    """Top 5 campeones con los que el jugador promedia menor daño por kill (mín. 5 partidas)."""
    return _resumen_campeones_ks(con_danio)[0]


def _calcular_ladron_kills(actuaciones: dict[str, list[dict]]) -> list[dict]:
    """Ranking anual de menor daño promedio por asesinato (mínimo 5 partidas y 10 kills)."""
    salida = []
    for slug, ps in actuaciones.items():
        con_danio = [p for p in ps if _danio(p) is not None]
        if len(con_danio) < MINIMO_ANUAL_PREMIO:
            continue
        total_kills = sum(int(p.get("asesinatos") or 0) for p in con_danio)
        if total_kills < MINIMO_KILLS_KS:
            continue
        n = len(con_danio)
        total_danio = sum(_danio(p) for p in con_danio)
        danio_por_kill = round(total_danio / total_kills)
        danio_promedio = round(total_danio / n)

        top5_ks, menos_ks = _resumen_campeones_ks(con_danio)

        salida.append(
            {
                "amigos": [slug],
                "partidas": n,
                "asesinatos": total_kills,
                "danio_total": total_danio,
                "danio_por_kill": danio_por_kill,
                "danio_promedio": danio_promedio,
                "campeones_ks": top5_ks,
                "campeon_menos_ks": menos_ks,
            }
        )

    salida.sort(
        key=lambda e: (e["danio_por_kill"], -e["asesinatos"], e["danio_promedio"], e["amigos"][0])
    )
    return salida


def _calcular_anual(
    partidas_por_amigo: dict[str, Iterable[dict]], mapa: MapaModos, ahora_ms: int
) -> dict:
    """Destacados anuales (solo partidas en grupo Normal/Ranked) desde PRIMER_ANIO hasta hoy."""
    anio_actual = max(_en_chile(ahora_ms).year, PRIMER_ANIO)
    primer_inicio, _ = _rango_anio(PRIMER_ANIO)
    validas = {s: partidas_validas(p, mapa, primer_inicio) for s, p in partidas_por_amigo.items()}
    en_grupo = {
        s: [p for p in partidas if _en_grupo_actual(p, validas)] for s, partidas in validas.items()
    }

    anios: dict[str, dict] = {}
    for anio in range(anio_actual, PRIMER_ANIO - 1, -1):
        desde_ms, hasta_ms = _rango_anio(anio)
        actuaciones = {
            s: [p for p in ps if desde_ms <= p["fecha"] < hasta_ms] for s, ps in en_grupo.items()
        }
        ranking_malditos = _calcular_campeones_malditos(actuaciones, mapa)
        ranking_pve = _calcular_modo_pve(actuaciones)
        ranking_ks = _calcular_ladron_kills(actuaciones)

        anios[str(anio)] = {
            "anio": anio,
            "desde": desde_ms,
            "hasta": hasta_ms,
            "cerrado": ahora_ms >= hasta_ms,
            "mejor_jugador_anio": _partida_destacada(actuaciones, mapa, mejor=True),
            "peor_jugador_anio": _partida_destacada(actuaciones, mapa, mejor=False),
            "campeon_maldito_anio": ranking_malditos[0] if ranking_malditos else None,
            "ranking_campeones_malditos": ranking_malditos,
            "modo_pve_anio": ranking_pve[0] if ranking_pve else None,
            "ranking_modo_pve": ranking_pve,
            "ladron_kills_anio": ranking_ks[0] if ranking_ks else None,
            "ranking_ladron_kills": ranking_ks,
            "tops_global": {
                "mejor_jugador_anio": [
                    _entrada_partida(s, p, mapa)
                    for s, p in _partidas_ordenadas(actuaciones, mejor=True)[:TOP_ANUAL_GLOBAL]
                ],
                "peor_jugador_anio": [
                    _entrada_partida(s, p, mapa)
                    for s, p in _partidas_ordenadas(actuaciones, mejor=False)[:TOP_ANUAL_GLOBAL]
                ],
            },
            "tops_por_jugador": {
                "mejor_jugador_anio": {
                    s: [
                        _entrada_partida(s, p, mapa)
                        for p in sorted(ps, key=lambda x: _orden_partida(s, x, mejor=True))[
                            :TOP_ANUAL_JUGADOR
                        ]
                    ]
                    for s, ps in actuaciones.items()
                    if ps
                },
                "peor_jugador_anio": {
                    s: [
                        _entrada_partida(s, p, mapa)
                        for p in sorted(ps, key=lambda x: _orden_partida(s, x, mejor=False))[
                            :TOP_ANUAL_JUGADOR
                        ]
                    ]
                    for s, ps in actuaciones.items()
                    if ps
                },
            },
        }
    return {"anio_actual": anio_actual, "anios": anios}


def calcular_destacados(
    partidas_por_amigo: dict[str, Iterable[dict]], mapa: MapaModos, ahora_ms: int
) -> dict:
    hoy_desde = inicio_del_dia(ahora_ms)
    semana_desde = inicio_de_la_semana(ahora_ms)
    mes = mes_a_mostrar(ahora_ms)
    # Los períodos se superponen distinto según el día: se leen todos desde el más antiguo.
    desde = min(hoy_desde, semana_desde, mes["desde"])
    validas = {s: partidas_validas(p, mapa, desde) for s, p in partidas_por_amigo.items()}
    # Actuaciones en grupo: la partida de cada amigo, si la jugó con otro del grupo.
    en_grupo = {
        s: [p for p in partidas if _en_grupo_actual(p, validas)] for s, partidas in validas.items()
    }
    semana = {s: [p for p in ps if p["fecha"] >= semana_desde] for s, ps in en_grupo.items()}
    hoy = {s: [p for p in ps if p["fecha"] >= hoy_desde] for s, ps in en_grupo.items()}
    resumenes = {s: _resumen(p) for s, p in semana.items() if p}
    en_grupo_ordenadas = partidas_en_grupo(validas)
    en_grupo_semana = [(p, e) for p, e in en_grupo_ordenadas if p["fecha"] >= semana_desde]
    en_el_mes = lambda f: mes["desde"] <= f < mes["hasta"]  # noqa: E731
    del_mes = {s: [p for p in ps if en_el_mes(p["fecha"])] for s, ps in en_grupo.items()}
    en_grupo_mes = [(p, e) for p, e in en_grupo_ordenadas if en_el_mes(p["fecha"])]

    return {
        "hoy_desde": hoy_desde,
        "semana_desde": semana_desde,
        # Bloque "hoy"
        "mejor_jugador_hoy": _partida_destacada(hoy, mapa, mejor=True),
        "peor_jugador_hoy": _partida_destacada(hoy, mapa, mejor=False),
        "balance_hoy": _balance(en_grupo_ordenadas, hoy_desde),
        # Bloque "semana"
        "mas_partidas": _destacado(
            _ganadores(resumenes, lambda r: r["partidas"]), resumenes, ("partidas",)
        ),
        "mejor_winrate": _destacado(
            _ganadores(resumenes, lambda r: (r["winrate"], r["partidas"]), MINIMO_PARTIDAS),
            resumenes,
            ("winrate", "victorias", "derrotas", "partidas"),
        ),
        "mejor_jugador_semana": _partida_destacada(semana, mapa, mejor=True),
        "racha_victorias_grupo": _racha_en_equipo(en_grupo_semana, "victoria"),
        "racha_derrotas_grupo": _racha_en_equipo(en_grupo_semana, "derrota"),
        "peor_jugador_semana": _partida_destacada(semana, mapa, mejor=False),
        # Bloque "mes"
        "mes": mes,
        "mejor_jugador_mes": _partida_destacada(del_mes, mapa, mejor=True),
        "peor_jugador_mes": _partida_destacada(del_mes, mapa, mejor=False),
        "balance_mes": _balance(en_grupo_mes, mes["desde"]),
        # Ranking del grupo de cada tarjeta (se ve al hacer clic en ella)
        "tops": {
            "mejor_jugador_hoy": _top_partidas(hoy, mapa, mejor=True),
            "peor_jugador_hoy": _top_partidas(hoy, mapa, mejor=False),
            "balance_hoy": _top_records(hoy, por_winrate=False),
            "mas_partidas": _top_records(semana, por_winrate=False),
            "mejor_winrate": _top_records(semana, minimo=MINIMO_PARTIDAS),
            "mejor_jugador_semana": _top_partidas(semana, mapa, mejor=True),
            "peor_jugador_semana": _top_partidas(semana, mapa, mejor=False),
            "mejor_jugador_mes": _top_partidas(del_mes, mapa, mejor=True),
            "peor_jugador_mes": _top_partidas(del_mes, mapa, mejor=False),
            "balance_mes": _top_records(del_mes, por_winrate=False),
        },
        # Las 5 mejores/peores partidas del período, aunque se repita un amigo (pestaña "Global").
        "tops_global": {
            "mejor_jugador_hoy": _top_global(hoy, mapa, mejor=True),
            "peor_jugador_hoy": _top_global(hoy, mapa, mejor=False),
            "mejor_jugador_semana": _top_global(semana, mapa, mejor=True),
            "peor_jugador_semana": _top_global(semana, mapa, mejor=False),
            "mejor_jugador_mes": _top_global(del_mes, mapa, mejor=True),
            "peor_jugador_mes": _top_global(del_mes, mapa, mejor=False),
        },
        "anual": _calcular_anual(partidas_por_amigo, mapa, ahora_ms),
    }


TOP = 5


def _top_partidas(actuaciones: dict[str, list[dict]], mapa: MapaModos, *, mejor: bool) -> list:
    """La mejor (o peor) partida de cada amigo en el período, ordenadas como la tarjeta."""
    primeras: dict[str, dict] = {}
    for slug, partida in _partidas_ordenadas(actuaciones, mejor=mejor):
        primeras.setdefault(slug, partida)
    return [_entrada_partida(slug, partida, mapa) for slug, partida in primeras.items()][:TOP]


def _top_global(actuaciones: dict[str, list[dict]], mapa: MapaModos, *, mejor: bool) -> list:
    """Las mejores (o peores) partidas del período, aunque varias sean del mismo amigo."""
    ordenadas = _partidas_ordenadas(actuaciones, mejor=mejor)[:TOP]
    return [_entrada_partida(slug, partida, mapa) for slug, partida in ordenadas]


def _top_records(
    actuaciones: dict[str, list[dict]], *, minimo: int = 1, por_winrate: bool = True
) -> list:
    """El récord de cada amigo en el período (partidas, V, D, winrate).

    Ordenado por winrate y luego partidas, o por partidas y luego winrate.
    """
    filas = []
    for slug, partidas in actuaciones.items():
        if len(partidas) < minimo:
            continue
        r = _resumen(partidas)
        filas.append(
            {
                "amigos": [slug],
                "partidas": r["partidas"],
                "victorias": r["victorias"],
                "derrotas": r["derrotas"],
                "winrate": r["winrate"],
            }
        )

    def orden(f: dict):
        w = f["winrate"] if f["winrate"] is not None else -1
        principal = (-w, -f["partidas"]) if por_winrate else (-f["partidas"], -w)
        return (*principal, f["amigos"][0])

    return sorted(filas, key=orden)[:TOP]


def _balance(en_grupo_ordenadas: list[tuple[dict, set[str]]], desde_ms: int) -> dict | None:
    """Victorias y derrotas del grupo en sus partidas en grupo desde `desde_ms`.

    Cada partida cuenta una vez, aunque la hayan jugado varios amigos.
    """
    partidas = [(p, equipo) for p, equipo in en_grupo_ordenadas if p["fecha"] >= desde_ms]
    if not partidas:
        return None
    victorias = sum(p["resultado"] == "victoria" for p, _ in partidas)
    derrotas = sum(p["resultado"] == "derrota" for p, _ in partidas)
    jugadas: dict[str, int] = {}
    for _, equipo in partidas:
        for slug in equipo:
            jugadas[slug] = jugadas.get(slug, 0) + 1
    return {
        "partidas": len(partidas),
        "victorias": victorias,
        "derrotas": derrotas,
        "winrate": winrate(victorias, derrotas),
        # Primero quienes jugaron más; `jugadas` dice cuántas partidas jugó cada uno.
        "amigos": sorted(jugadas, key=lambda s: (-jugadas[s], s)),
        "jugadas": jugadas,
    }


def _en_grupo_actual(partida: dict, validas: dict) -> bool:
    """En grupo contando solo a los amigos que siguen en la lista."""
    return len(companeros(partida) & validas.keys()) >= MINIMO_EN_GRUPO


def _danio(partida: dict) -> int | None:
    danio = partida.get("danio")
    return danio if isinstance(danio, int) and not isinstance(danio, bool) else None


def _duracion(partida: dict) -> int | None:
    dur = partida.get("duracion")
    return dur if isinstance(dur, int) and not isinstance(dur, bool) and dur > 0 else None


def _orden_partida(slug: str, p: dict, *, mejor: bool) -> tuple:
    """Orden para elegir la mejor (o peor) actuación: la primera es la que gana.

    Mejor: KDA más alto, más asesinatos + asistencias, menos muertes, más daño, la más reciente.
    Peor:  KDA más bajo, más muertes, menos daño, la más reciente.
    Sin daño guardado, cuenta como si no desempatara (va después de las que sí lo tienen).
    Al final, el nombre, para que el orden sea siempre el mismo.
    """
    valor = kda(p["asesinatos"], p["muertes"], p["asistencias"])
    danio = _danio(p)
    if mejor:
        return (
            -valor,
            -(p["asesinatos"] + p["asistencias"]),
            p["muertes"],
            -(danio if danio is not None else -1),
            -p["fecha"],
            slug,
        )
    return (
        valor,
        -p["muertes"],
        danio if danio is not None else float("inf"),
        -p["fecha"],
        slug,
    )


def _entrada_partida(slug: str, partida: dict, mapa: MapaModos) -> dict:
    return {
        "amigos": [slug],
        "partida_id": partida["id"],
        "campeon_id": partida["campeon_id"],
        "campeon": partida["campeon"],
        "asesinatos": partida["asesinatos"],
        "muertes": partida["muertes"],
        "asistencias": partida["asistencias"],
        "kda": kda(partida["asesinatos"], partida["muertes"], partida["asistencias"]),
        "resultado": partida["resultado"],
        "modo": mapa.obtener(partida.get("queue_id")).nombre,
        "fecha": partida["fecha"],
        # Solo las partidas guardadas desde que se agregó el daño lo traen.
        "danio": _danio(partida),
    }


def _partidas_ordenadas(
    actuaciones: dict[str, list[dict]], *, mejor: bool
) -> list[tuple[str, dict]]:
    candidatas = [(s, p) for s, partidas in actuaciones.items() for p in partidas]
    return sorted(candidatas, key=lambda c: _orden_partida(*c, mejor=mejor))


def _partida_destacada(
    validas: dict[str, list[dict]], mapa: MapaModos, *, mejor: bool
) -> dict | None:
    """La partida individual con mejor o peor KDA del grupo (gane o pierda)."""
    ordenadas = _partidas_ordenadas(validas, mejor=mejor)
    return _entrada_partida(*ordenadas[0], mapa) if ordenadas else None


def _recolectar_pares_destacados(nodo: object, pares: set[tuple[str, str]]) -> None:
    if isinstance(nodo, dict):
        pid = nodo.get("partida_id")
        amigos = nodo.get("amigos")
        if (
            isinstance(pid, str)
            and pid
            and isinstance(amigos, list)
            and amigos
            and isinstance(amigos[0], str)
            and amigos[0]
        ):
            pares.add((amigos[0], pid))
        for valor in nodo.values():
            _recolectar_pares_destacados(valor, pares)
    elif isinstance(nodo, list):
        for item in nodo:
            _recolectar_pares_destacados(item, pares)


def construir_detalles_destacados(
    destacados: dict | None,
    partidas_por_amigo: dict[str, Iterable[dict]],
    mapa: MapaModos,
) -> dict:
    """Índice bajo demanda de partidas completas referenciadas en `destacados`."""
    if not destacados:
        return {"version": 1, "partidas": {}}

    pares: set[tuple[str, str]] = set()
    _recolectar_pares_destacados(destacados, pares)
    if not pares:
        return {"version": 1, "partidas": {}}

    indice_registros: dict[str, dict[str, dict]] = {}
    for slug, partidas in partidas_por_amigo.items():
        mapa_partidas = {}
        for p in partidas:
            if isinstance(p, dict) and isinstance(p.get("id"), str):
                mapa_partidas[p["id"]] = p
        indice_registros[slug] = mapa_partidas

    detalles: dict[str, dict] = {}
    for slug, pid in sorted(pares):
        partida = indice_registros.get(slug, {}).get(pid)
        if not partida:
            continue
        modo = mapa.obtener(partida.get("queue_id"))
        detalles[f"{slug}:{pid}"] = {
            **partida,
            "modo": modo.nombre,
            "categoria": modo.categoria,
        }

    return {"version": 1, "partidas": detalles}
