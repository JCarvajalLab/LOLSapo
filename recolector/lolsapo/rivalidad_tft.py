"""Cálculo de rivalidad cara a cara en lobbies compartidos de TFT.

Agrupa partidas registradas por ``id`` para detectar cuándo coincidieron dos o más
amigos del grupo en el mismo lobby y resumir quién quedó más arriba.
"""


def _es_puesto_valido(valor) -> bool:
    return isinstance(valor, int) and not isinstance(valor, bool) and 1 <= valor <= 8


def calcular_rivalidad_tft(registradas: dict[str, list[dict]]) -> dict:
    """Calcula estadísticas cara a cara entre amigos que compartieron lobby de TFT."""
    por_partida: dict[str, dict] = {}

    for slug, partidas in (registradas or {}).items():
        if not isinstance(slug, str) or not slug or not isinstance(partidas, list):
            continue
        for partida in partidas:
            if not isinstance(partida, dict):
                continue
            id_partida = partida.get("id")
            puesto = partida.get("puesto")
            if not isinstance(id_partida, str) or not id_partida or not _es_puesto_valido(puesto):
                continue
            fecha = partida.get("fecha")
            fecha_ok = fecha if isinstance(fecha, int) and not isinstance(fecha, bool) else 0
            entrada = por_partida.setdefault(id_partida, {"fecha": fecha_ok, "jugadores": {}})
            if fecha_ok > entrada["fecha"]:
                entrada["fecha"] = fecha_ok
            entrada["jugadores"][slug] = puesto

    compartidas = [datos for datos in por_partida.values() if len(datos["jugadores"]) >= 2]
    acumulados: dict[tuple[str, str], dict] = {}

    for datos in compartidas:
        jugadores = datos["jugadores"]
        fecha = datos["fecha"]
        slugs = sorted(jugadores.keys())
        for i, slug_a in enumerate(slugs):
            for slug_b in slugs[i + 1 :]:
                pa = jugadores[slug_a]
                pb = jugadores[slug_b]
                par = acumulados.setdefault(
                    (slug_a, slug_b),
                    {
                        "a": slug_a,
                        "b": slug_b,
                        "partidas": 0,
                        "victorias_a": 0,
                        "victorias_b": 0,
                        "empates": 0,
                        "suma_a": 0,
                        "suma_b": 0,
                        "top4_juntos": 0,
                        "ultima_fecha": 0,
                    },
                )
                par["partidas"] += 1
                par["suma_a"] += pa
                par["suma_b"] += pb
                if pa < pb:
                    par["victorias_a"] += 1
                elif pb < pa:
                    par["victorias_b"] += 1
                else:
                    par["empates"] += 1
                if pa <= 4 and pb <= 4:
                    par["top4_juntos"] += 1
                if fecha > par["ultima_fecha"]:
                    par["ultima_fecha"] = fecha

    duelos = [
        {
            "a": d["a"],
            "b": d["b"],
            "partidas": d["partidas"],
            "victorias_a": d["victorias_a"],
            "victorias_b": d["victorias_b"],
            "empates": d["empates"],
            "promedio_a": round(d["suma_a"] / d["partidas"], 1),
            "promedio_b": round(d["suma_b"] / d["partidas"], 1),
            "top4_juntos": d["top4_juntos"],
            "ultima_fecha": d["ultima_fecha"] or None,
        }
        for d in acumulados.values()
    ]
    duelos.sort(
        key=lambda d: (-d["partidas"], -abs(d["victorias_a"] - d["victorias_b"]), d["a"], d["b"])
    )

    return {
        "lobbies_compartidos": len(compartidas),
        "duelos": duelos,
    }
