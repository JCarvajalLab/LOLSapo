"""Tests unitarios del bloque recap anual por jugador."""

from datetime import UTC, datetime

from lolsapo.recap import calcular_recap_anual

AHORA_MS = int(datetime(2026, 12, 23, 18, 0, tzinfo=UTC).timestamp() * 1000)


def _partida(
    pid,
    fecha_ms,
    resultado="victoria",
    duracion=1800,
    asesinatos=8,
    muertes=3,
    asistencias=9,
    danio=25000,
    pentas=0,
):
    return {
        "id": pid,
        "fecha": fecha_ms,
        "resultado": resultado,
        "duracion": duracion,
        "asesinatos": asesinatos,
        "muertes": muertes,
        "asistencias": asistencias,
        "danio": danio,
        "cs": 180,
        "vision": 24,
        "doblekills": 1,
        "triplekills": 0,
        "quadrakills": 0,
        "pentakills": pentas,
        "campeon_id": 911,
        "campeon": "Hwei",
    }


def test_calcular_recap_anual_agrega_metricas_reales():
    dia1 = int(datetime(2026, 7, 30, 18, 0, tzinfo=UTC).timestamp() * 1000)
    dia2 = int(datetime(2026, 8, 1, 18, 0, tzinfo=UTC).timestamp() * 1000)
    registradas = {
        "johnadis-las": {
            "m1": _partida("m1", dia1, "victoria", duracion=1800, danio=30000, pentas=1),
            "m2": _partida("m2", dia1 + 3600000, "victoria", duracion=1800, danio=20000),
            "m3": _partida("m3", dia2, "derrota", duracion=3600, danio=45000),
            "m4": _partida("m4", dia2 + 3600000, "remake", duracion=180, danio=500),
        }
    }
    campeones = {
        "por_amigo": {
            "johnadis-las": {
                "anio_2026": {
                    "campeones": [
                        {
                            "campeon_id": 911,
                            "campeon": "Hwei",
                            "partidas": 20,
                            "victorias": 12,
                            "winrate": 60.0,
                            "kda": 3.5,
                        },
                        {
                            "campeon_id": 26,
                            "campeon": "Zilean",
                            "partidas": 12,
                            "victorias": 10,
                            "winrate": 83.3,
                            "kda": 4.2,
                        },
                    ],
                    "por_linea": {"MIDDLE": [{"partidas": 18}], "UTILITY": [{"partidas": 14}]},
                }
            }
        }
    }
    sinergia = {
        "todo": {
            "johnadis-las": [
                {"amigo": "iskrat-las", "partidas": 10, "victorias": 7, "winrate": 70.0}
            ]
        }
    }

    recap = calcular_recap_anual(registradas, AHORA_MS, campeones, sinergia)
    assert recap["anio_actual"] == 2026
    datos = recap["por_anio"]["2026"]["johnadis-las"]
    assert datos["partidas"] == 3
    assert datos["victorias"] == 2
    assert datos["derrotas"] == 1
    assert datos["winrate"] == 66.7
    assert datos["horas_jugadas"] == 2.0
    assert datos["mejor_dia"]["fecha"] == "2026-07-30"
    assert datos["mejor_dia"]["victorias"] == 2
    assert datos["peor_dia"]["fecha"] == "2026-08-01"
    assert datos["peor_dia"]["derrotas"] == 1
    assert datos["mejor_racha"] == 2
    assert datos["multikills"]["pentas"] == 1
    assert datos["record_danio"]["danio"] == 45000
    assert datos["campeon_estrella"]["campeon"] == "Hwei"
    assert datos["mejor_campeon_wr"]["campeon"] == "Zilean"
    assert datos["rol_principal"]["linea"] == "MIDDLE"
    assert datos["mejor_duo"]["slug"] == "iskrat-las"


def test_corte_anual_recap_se_libera_el_20_de_diciembre():
    dia_2026 = int(datetime(2026, 7, 30, 18, 0, tzinfo=UTC).timestamp() * 1000)
    dia_2027 = int(datetime(2027, 6, 15, 18, 0, tzinfo=UTC).timestamp() * 1000)
    registradas = {
        "johnadis-las": {
            "m1": _partida("m1", dia_2026, "victoria"),
            "m2": _partida("m2", dia_2027, "victoria"),
        }
    }

    antes_corte = int(datetime(2027, 12, 19, 18, 0, tzinfo=UTC).timestamp() * 1000)
    recap_antes = calcular_recap_anual(registradas, antes_corte)
    assert recap_antes["anio_actual"] == 2026
    assert recap_antes["anios"] == [2026]

    desde_corte = int(datetime(2027, 12, 20, 18, 0, tzinfo=UTC).timestamp() * 1000)
    recap_desde = calcular_recap_anual(registradas, desde_corte)
    assert recap_desde["anio_actual"] == 2027
    assert recap_desde["anios"] == [2027, 2026]


def test_calcular_recap_anual_acepta_listas_como_en_recolector():
    dia_2026 = int(datetime(2026, 7, 30, 18, 0, tzinfo=UTC).timestamp() * 1000)
    registradas = {"johnadis-las": [_partida("m1", dia_2026, "victoria")]}
    recap = calcular_recap_anual(registradas, AHORA_MS)
    assert recap["por_anio"]["2026"]["johnadis-las"]["partidas"] == 1
