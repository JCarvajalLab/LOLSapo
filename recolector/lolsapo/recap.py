"""Resumen anual por jugador ("Mi 2026") calculado desde el registro acumulado.

No hace llamadas extra a Riot; reutiliza el registro de cada amigo y, si existen, los
bloques ya calculados de `campeones` y `sinergia`.
"""

from collections import defaultdict
from datetime import UTC, datetime
from zoneinfo import ZoneInfo

ZONA = ZoneInfo("America/Santiago")
MINIMO_PARTIDAS_MEJOR_WR = 10
MINIMO_PARTIDAS_DUO = 5


def _anio_de(fecha_ms: int) -> int:
    return datetime.fromtimestamp(fecha_ms / 1000, tz=UTC).astimezone(ZONA).year


def _dia_de(fecha_ms: int) -> str:
    return datetime.fromtimestamp(fecha_ms / 1000, tz=UTC).astimezone(ZONA).strftime("%Y-%m-%d")


def _mejor_dia(partidas: list[dict]) -> dict | None:
    por_dia: dict[str, list[int]] = defaultdict(lambda: [0, 0])
    for p in partidas:
        res = p.get("resultado")
        if res not in ("victoria", "derrota"):
            continue
        dia = _dia_de(p["fecha"])
        por_dia[dia][0 if res == "victoria" else 1] += 1
    if not por_dia:
        return None
    dia, (v, d) = max(
        por_dia.items(),
        key=lambda item: (
            item[1][0] - item[1][1],
            item[1][0],
            item[1][0] / max(1, item[1][0] + item[1][1]),
            item[0],
        ),
    )
    total = v + d
    return {
        "fecha": dia,
        "victorias": v,
        "derrotas": d,
        "winrate": round(v * 100 / total, 1) if total else 0.0,
    }


def _peor_dia(partidas: list[dict]) -> dict | None:
    por_dia: dict[str, list[int]] = defaultdict(lambda: [0, 0])
    for p in partidas:
        res = p.get("resultado")
        if res not in ("victoria", "derrota"):
            continue
        dia = _dia_de(p["fecha"])
        por_dia[dia][0 if res == "victoria" else 1] += 1
    if not por_dia:
        return None
    dia, (v, d) = max(
        por_dia.items(),
        key=lambda item: (
            item[1][1] - item[1][0],
            item[1][1],
            -(item[1][0] / max(1, item[1][0] + item[1][1])),
            item[0],
        ),
    )
    total = v + d
    return {
        "fecha": dia,
        "victorias": v,
        "derrotas": d,
        "winrate": round(v * 100 / total, 1) if total else 0.0,
    }


def _mejor_racha(partidas: list[dict]) -> int:
    mejor = actual = 0
    for p in sorted(partidas, key=lambda x: x.get("fecha", 0)):
        res = p.get("resultado")
        if res == "victoria":
            actual += 1
            if actual > mejor:
                mejor = actual
        elif res == "derrota":
            actual = 0
    return mejor


def _destacados_campeon(
    bloque_campeones: dict | None,
) -> tuple[dict | None, dict | None, dict | None]:
    if not isinstance(bloque_campeones, dict):
        return None, None, None
    lista = bloque_campeones.get("campeones") or []
    mas_jugado = max(
        lista,
        key=lambda c: (c.get("partidas", 0), c.get("winrate") or 0, c.get("kda") or 0),
        default=None,
    )
    con_min = [c for c in lista if (c.get("partidas") or 0) >= MINIMO_PARTIDAS_MEJOR_WR]
    mejor_wr = max(
        con_min,
        key=lambda c: (c.get("winrate") or 0, c.get("partidas", 0), c.get("kda") or 0),
        default=None,
    )
    estrella = (
        {
            "campeon_id": mas_jugado.get("campeon_id"),
            "campeon": mas_jugado.get("campeon"),
            "partidas": mas_jugado.get("partidas", 0),
            "victorias": mas_jugado.get("victorias", 0),
            "winrate": mas_jugado.get("winrate"),
            "kda": mas_jugado.get("kda"),
        }
        if mas_jugado
        else None
    )
    mejor = (
        {
            "campeon_id": mejor_wr.get("campeon_id"),
            "campeon": mejor_wr.get("campeon"),
            "partidas": mejor_wr.get("partidas", 0),
            "victorias": mejor_wr.get("victorias", 0),
            "winrate": mejor_wr.get("winrate"),
            "kda": mejor_wr.get("kda"),
        }
        if mejor_wr
        else None
    )

    por_linea = bloque_campeones.get("por_linea") or {}
    conteo_lineas = []
    total_lineas = 0
    for linea, lista_linea in por_linea.items():
        if linea == "UNKNOWN" or not isinstance(lista_linea, list):
            continue
        cant = sum(c.get("partidas", 0) for c in lista_linea)
        if cant > 0:
            total_lineas += cant
            conteo_lineas.append((linea, cant))
    rol = None
    if conteo_lineas and total_lineas > 0:
        linea_top, cant_top = max(conteo_lineas, key=lambda x: (x[1], x[0]))
        rol = {
            "linea": linea_top,
            "partidas": cant_top,
            "porcentaje": round(cant_top * 100 / total_lineas, 1),
        }
    return estrella, mejor, rol


def _mejor_duo(sinergia_todo: dict | None, slug: str) -> dict | None:
    if not isinstance(sinergia_todo, dict):
        return None
    lista = sinergia_todo.get(slug) or []
    candidatos = [c for c in lista if (c.get("partidas") or 0) >= MINIMO_PARTIDAS_DUO]
    if not candidatos:
        candidatos = [c for c in lista if (c.get("partidas") or 0) >= 2]
    if not candidatos:
        return None
    top = max(
        candidatos,
        key=lambda c: (c.get("winrate") or 0, c.get("partidas", 0), c.get("victorias", 0)),
    )
    return {
        "slug": top.get("amigo") or top.get("slug"),
        "partidas": top.get("partidas", 0),
        "victorias": top.get("victorias", 0),
        "winrate": top.get("winrate"),
    }


def _resumir_anio(
    partidas: list[dict],
    bloque_campeones: dict | None,
    sinergia_todo: dict | None,
    slug: str,
) -> dict:
    validas = [p for p in partidas if p.get("resultado") in ("victoria", "derrota")]
    total = len(validas)
    victorias = sum(1 for p in validas if p.get("resultado") == "victoria")
    derrotas = total - victorias
    winrate = round(victorias * 100 / total, 1) if total else None

    segundos = sum(p.get("duracion") or 0 for p in partidas if isinstance(p.get("duracion"), int))
    horas = round(segundos / 3600, 1)

    asesinatos = sum(p.get("asesinatos") or 0 for p in validas)
    muertes = sum(p.get("muertes") or 0 for p in validas)
    asistencias = sum(p.get("asistencias") or 0 for p in validas)
    kda_ratio = round((asesinatos + asistencias) / max(1, muertes), 2) if total else None
    promedio_kda = (
        {
            "asesinatos": round(asesinatos / total, 1),
            "muertes": round(muertes / total, 1),
            "asistencias": round(asistencias / total, 1),
        }
        if total
        else None
    )

    multikills = {
        "pentas": sum(p.get("pentakills") or 0 for p in validas),
        "quadras": sum(p.get("quadrakills") or 0 for p in validas),
        "triples": sum(p.get("triplekills") or 0 for p in validas),
        "dobles": sum(p.get("doblekills") or 0 for p in validas),
    }

    con_danio = [p for p in validas if isinstance(p.get("danio"), int)]
    max_danio = max(con_danio, key=lambda p: p.get("danio") or 0, default=None)
    record_danio = (
        {
            "danio": max_danio.get("danio", 0),
            "campeon_id": max_danio.get("campeon_id"),
            "campeon": max_danio.get("campeon"),
        }
        if max_danio and (max_danio.get("danio") or 0) > 0
        else None
    )
    danio_promedio = (
        round(sum(p.get("danio") or 0 for p in con_danio) / len(con_danio)) if con_danio else None
    )
    cs_promedio = round(sum(p.get("cs") or 0 for p in validas) / total, 1) if total else None
    vision_promedio = (
        round(sum(p.get("vision") or 0 for p in validas) / total, 1) if total else None
    )

    estrella, mejor_wr, rol = _destacados_campeon(bloque_campeones)
    return {
        "partidas": total,
        "victorias": victorias,
        "derrotas": derrotas,
        "winrate": winrate,
        "horas_jugadas": horas,
        "kda_ratio": kda_ratio,
        "promedio_kda": promedio_kda,
        "mejor_dia": _mejor_dia(validas),
        "peor_dia": _peor_dia(validas),
        "mejor_racha": _mejor_racha(validas),
        "multikills": multikills,
        "record_danio": record_danio,
        "danio_promedio": danio_promedio,
        "cs_promedio": cs_promedio,
        "vision_promedio": vision_promedio,
        "campeon_estrella": estrella,
        "mejor_campeon_wr": mejor_wr,
        "rol_principal": rol,
        "mejor_duo": _mejor_duo(sinergia_todo, slug),
    }


def _anio_edicion_actual(ahora_ms: int) -> int:
    """Devuelve la edición anual vigente (cada año nuevo se libera el 20 de diciembre)."""
    hoy = datetime.fromtimestamp(ahora_ms / 1000, tz=UTC).astimezone(ZONA)
    if hoy.month == 12 and hoy.day >= 20:
        return max(2026, hoy.year)
    return max(2026, hoy.year - 1)


def calcular_recap_anual(
    registradas: dict[str, dict[str, dict]],
    ahora_ms: int,
    campeones: dict | None = None,
    sinergia: dict | None = None,
) -> dict:
    """Calcula el recap anual por jugador según la edición vigente (corte 20 de diciembre)."""
    anio_actual = _anio_edicion_actual(ahora_ms)
    por_amigo_camp = (campeones or {}).get("por_amigo") or {}
    sinergia_todo = (sinergia or {}).get("todo")

    anios_encontrados: set[int] = {anio_actual}
    por_anio_slug: dict[int, dict[str, list[dict]]] = defaultdict(lambda: defaultdict(list))
    for slug, partidas_amigo in registradas.items():
        lista = partidas_amigo.values() if isinstance(partidas_amigo, dict) else partidas_amigo
        for p in lista:
            fecha = p.get("fecha")
            if isinstance(fecha, int) and not isinstance(fecha, bool) and fecha > 0:
                anio = _anio_de(fecha)
                anios_encontrados.add(anio)
                por_anio_slug[anio][slug].append(p)

    anios = sorted((a for a in anios_encontrados if 2026 <= a <= anio_actual), reverse=True)
    por_anio = {}
    for anio in anios:
        clave_camp = f"anio_{anio}"
        por_anio[str(anio)] = {
            slug: _resumir_anio(
                por_anio_slug[anio].get(slug, []),
                (por_amigo_camp.get(slug) or {}).get(clave_camp),
                sinergia_todo,
                slug,
            )
            for slug in registradas
        }

    return {
        "anio_actual": anio_actual,
        "anios": anios,
        "por_anio": por_anio,
    }
