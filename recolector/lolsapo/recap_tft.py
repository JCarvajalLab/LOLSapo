"""Resumen anual de TFT por jugador ("Mi 2026 en TFT") desde el registro acumulado.

No hace llamadas extra a Riot; reutiliza el registro de TFT de cada amigo (`registro_tft/`).
"""

from collections import defaultdict
from datetime import UTC, datetime

from .destacados_tft import _completa_tft
from .recap import ZONA, _anio_edicion_actual


def _anio_de(fecha_ms: int) -> int:
    return datetime.fromtimestamp(fecha_ms / 1000, tz=UTC).astimezone(ZONA).year


def _dia_de(fecha_ms: int) -> str:
    return datetime.fromtimestamp(fecha_ms / 1000, tz=UTC).astimezone(ZONA).strftime("%Y-%m-%d")


def _mejor_dia_tft(partidas: list[dict]) -> dict | None:
    por_dia: dict[str, list[int]] = defaultdict(list)
    for p in partidas:
        por_dia[_dia_de(p["fecha"])].append(p["puesto"])
    if not por_dia:
        return None
    dia, puestos = max(
        por_dia.items(),
        key=lambda item: (
            sum(1 for x in item[1] if x <= 4) - sum(1 for x in item[1] if x > 4),
            sum(1 for x in item[1] if x == 1),
            -sum(item[1]) / len(item[1]),
            item[0],
        ),
    )
    total = len(puestos)
    top4 = sum(1 for x in puestos if x <= 4)
    primeros = sum(1 for x in puestos if x == 1)
    return {
        "fecha": dia,
        "partidas": total,
        "top4": top4,
        "primeros": primeros,
        "promedio": round(sum(puestos) / total, 2),
    }


def _peor_dia_tft(partidas: list[dict]) -> dict | None:
    por_dia: dict[str, list[int]] = defaultdict(list)
    for p in partidas:
        por_dia[_dia_de(p["fecha"])].append(p["puesto"])
    if not por_dia:
        return None
    dia, puestos = max(
        por_dia.items(),
        key=lambda item: (
            sum(1 for x in item[1] if x > 4) - sum(1 for x in item[1] if x <= 4),
            sum(1 for x in item[1] if x > 4),
            sum(item[1]) / len(item[1]),
            item[0],
        ),
    )
    total = len(puestos)
    top4 = sum(1 for x in puestos if x <= 4)
    abajo = total - top4
    return {
        "fecha": dia,
        "partidas": total,
        "top4": top4,
        "abajo": abajo,
        "promedio": round(sum(puestos) / total, 2),
    }


def _mejor_racha_top4(partidas: list[dict]) -> int:
    mejor = actual = 0
    for p in sorted(partidas, key=lambda x: x.get("fecha", 0)):
        if p["puesto"] <= 4:
            actual += 1
            if actual > mejor:
                mejor = actual
        else:
            actual = 0
    return mejor


def _elemento_favorito(partidas: list[dict], campo: str, solo_activos: bool = False) -> dict | None:
    conteo: dict[str, list[int]] = defaultdict(list)
    for p in partidas:
        vistos: set[str] = set()
        for item in p.get(campo) or []:
            if not isinstance(item, dict):
                continue
            item_id = item.get("id")
            if not isinstance(item_id, str) or not item_id or item_id in vistos:
                continue
            if solo_activos and (item.get("estilo") or 0) <= 0:
                continue
            vistos.add(item_id)
            conteo[item_id].append(p["puesto"])
    if not conteo:
        return None
    item_id, puestos = max(
        conteo.items(),
        key=lambda kv: (len(kv[1]), -sum(kv[1]) / len(kv[1]), kv[0]),
    )
    total = len(puestos)
    top4 = sum(1 for x in puestos if x <= 4)
    return {
        "id": item_id,
        "partidas": total,
        "top4": top4,
        "top4_pct": round(top4 * 100 / total, 1),
        "promedio": round(sum(puestos) / total, 2),
    }


def _unidades_top(partidas: list[dict], limite: int = 5) -> list[dict]:
    conteo: dict[str, list[int]] = defaultdict(list)
    for p in partidas:
        vistos: set[str] = set()
        for item in p.get("unidades") or []:
            if not isinstance(item, dict):
                continue
            item_id = item.get("id")
            if not isinstance(item_id, str) or not item_id or item_id in vistos:
                continue
            vistos.add(item_id)
            conteo[item_id].append(p["puesto"])
    ordenadas = sorted(
        conteo.items(),
        key=lambda kv: (-len(kv[1]), sum(kv[1]) / len(kv[1]), kv[0]),
    )[:limite]
    resultado = []
    for item_id, puestos in ordenadas:
        total = len(puestos)
        top4 = sum(1 for x in puestos if x <= 4)
        resultado.append(
            {
                "id": item_id,
                "partidas": total,
                "top4": top4,
                "top4_pct": round(top4 * 100 / total, 1),
                "promedio": round(sum(puestos) / total, 2),
            }
        )
    return resultado


def _carry_de_partida(partida: dict) -> str | None:
    """Unidad con >= 2 ítems que más probablemente fue el carry de la partida."""
    candidatas = [
        u
        for u in (partida.get("unidades") or [])
        if isinstance(u, dict)
        and isinstance(u.get("id"), str)
        and u.get("id")
        and len(u.get("items") or []) >= 2
    ]
    if not candidatas:
        return None
    candidatas.sort(
        key=lambda u: (
            -len(u.get("items") or []),
            -(u.get("estrellas") or 0),
            -(u.get("rareza") or 0),
            u["id"],
        )
    )
    return candidatas[0]["id"]


def _composicion_favorita(partidas: list[dict]) -> dict | None:
    """Rasgo principal activo más repetido del año junto a su carry más frecuente."""
    comps: dict[str, list[tuple[int, str | None]]] = defaultdict(list)
    for p in partidas:
        activos = [
            r
            for r in (p.get("rasgos") or [])
            if isinstance(r, dict)
            and isinstance(r.get("id"), str)
            and r.get("id")
            and (r.get("estilo") or 0) > 0
            and not r.get("unico")
        ]
        if not activos:
            continue
        activos.sort(key=lambda r: (-(r.get("unidades") or 0), -(r.get("estilo") or 0), r["id"]))
        comps[activos[0]["id"]].append((p["puesto"], _carry_de_partida(p)))
    if not comps:
        return None
    rasgo_id, registros = max(
        comps.items(),
        key=lambda kv: (len(kv[1]), -sum(x[0] for x in kv[1]) / len(kv[1]), kv[0]),
    )
    puestos = [x[0] for x in registros]
    total = len(puestos)
    top4 = sum(1 for x in puestos if x <= 4)
    carries: dict[str, int] = defaultdict(int)
    for _, cid in registros:
        if cid:
            carries[cid] += 1
    carry_id = max(carries.items(), key=lambda kv: (kv[1], kv[0]))[0] if carries else None
    return {
        "rasgo_id": rasgo_id,
        "carry_id": carry_id,
        "partidas": total,
        "top4": top4,
        "top4_pct": round(top4 * 100 / total, 1),
        "promedio": round(sum(puestos) / total, 2),
    }


def _carries_top(partidas: list[dict], limite: int = 5) -> list[dict]:
    """Carries (>= 2 ítems) más jugados en el año."""
    conteo: dict[str, list[int]] = defaultdict(list)
    for p in partidas:
        cid = _carry_de_partida(p)
        if cid:
            conteo[cid].append(p["puesto"])
    ordenadas = sorted(
        conteo.items(),
        key=lambda kv: (-len(kv[1]), sum(kv[1]) / len(kv[1]), kv[0]),
    )[:limite]
    resultado = []
    for cid, puestos in ordenadas:
        total = len(puestos)
        top4 = sum(1 for x in puestos if x <= 4)
        resultado.append(
            {
                "id": cid,
                "partidas": total,
                "top4": top4,
                "top4_pct": round(top4 * 100 / total, 1),
                "promedio": round(sum(puestos) / total, 2),
            }
        )
    return resultado


def _resumir_anio_tft(partidas: list[dict]) -> dict:
    validas = [p for p in partidas if _completa_tft(p)]
    total = len(validas)
    if total == 0:
        return {
            "partidas": 0,
            "primeros": 0,
            "top4": 0,
            "top4_pct": None,
            "primeros_pct": None,
            "promedio": None,
            "puestos": {str(i): 0 for i in range(1, 9)},
            "horas_jugadas": 0.0,
            "mejor_dia": None,
            "peor_dia": None,
            "mejor_racha_top4": 0,
            "record_danio": None,
            "eliminados_total": 0,
            "nivel_promedio": None,
            "unidad_favorita": None,
            "unidades_top": [],
            "rasgo_favorito": None,
            "composicion_favorita": None,
            "carries_top": [],
        }

    puestos = [p["puesto"] for p in validas]
    dist_puestos = {str(i): sum(1 for x in puestos if x == i) for i in range(1, 9)}
    primeros = dist_puestos["1"]
    top4 = sum(1 for x in puestos if x <= 4)
    unidades_top = _unidades_top(validas, limite=5)
    duraciones = [
        p.get("duracion", 0)
        for p in validas
        if isinstance(p.get("duracion"), (int, float)) and not isinstance(p.get("duracion"), bool)
    ]
    horas = round(sum(duraciones) / 3600, 1)

    con_danio = [
        p
        for p in validas
        if isinstance(p.get("danio"), int)
        and not isinstance(p.get("danio"), bool)
        and p["danio"] > 0
    ]
    max_danio = max(con_danio, key=lambda p: (p["danio"], -p["puesto"], p["fecha"]), default=None)
    record_danio = (
        {
            "danio": max_danio["danio"],
            "puesto": max_danio["puesto"],
            "fecha": max_danio["fecha"],
        }
        if max_danio
        else None
    )

    eliminados_total = sum(
        p["eliminados"]
        for p in validas
        if isinstance(p.get("eliminados"), int) and not isinstance(p.get("eliminados"), bool)
    )
    niveles = [
        p["nivel"]
        for p in validas
        if isinstance(p.get("nivel"), int)
        and not isinstance(p.get("nivel"), bool)
        and p["nivel"] > 0
    ]
    nivel_promedio = round(sum(niveles) / len(niveles), 1) if niveles else None

    return {
        "partidas": total,
        "primeros": primeros,
        "top4": top4,
        "top4_pct": round(top4 * 100 / total, 1),
        "primeros_pct": round(primeros * 100 / total, 1),
        "promedio": round(sum(puestos) / total, 2),
        "puestos": dist_puestos,
        "horas_jugadas": horas,
        "mejor_dia": _mejor_dia_tft(validas),
        "peor_dia": _peor_dia_tft(validas),
        "mejor_racha_top4": _mejor_racha_top4(validas),
        "record_danio": record_danio,
        "eliminados_total": eliminados_total,
        "nivel_promedio": nivel_promedio,
        "unidad_favorita": unidades_top[0] if unidades_top else None,
        "unidades_top": unidades_top,
        "rasgo_favorito": _elemento_favorito(validas, "rasgos", solo_activos=True),
        "composicion_favorita": _composicion_favorita(validas),
        "carries_top": _carries_top(validas, limite=5),
    }


def calcular_recap_tft(
    registradas: dict[str, dict[str, dict] | list[dict]],
    ahora_ms: int,
) -> dict:
    """Calcula el recap anual de TFT por jugador según la edición vigente (corte 20 dic)."""
    anio_actual = _anio_edicion_actual(ahora_ms)
    anios_encontrados: set[int] = {anio_actual}
    por_anio_slug: dict[int, dict[str, list[dict]]] = defaultdict(lambda: defaultdict(list))

    for slug, partidas_amigo in registradas.items():
        lista = partidas_amigo.values() if isinstance(partidas_amigo, dict) else partidas_amigo
        for p in lista:
            if not _completa_tft(p):
                continue
            anio = _anio_de(p["fecha"])
            anios_encontrados.add(anio)
            por_anio_slug[anio][slug].append(p)

    anios = sorted((a for a in anios_encontrados if 2026 <= a <= anio_actual), reverse=True)
    por_anio = {
        str(anio): {
            slug: _resumir_anio_tft(por_anio_slug[anio].get(slug, [])) for slug in registradas
        }
        for anio in anios
    }

    return {
        "anio_actual": anio_actual,
        "anios": anios,
        "por_anio": por_anio,
    }
