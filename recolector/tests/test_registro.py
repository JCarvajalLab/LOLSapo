import json

import pytest

from lolsapo.registro import (
    agregar_partidas,
    calcular_estadisticas,
    escribir_json_atomico,
    ids_nuevos,
    leer_registro,
    registro_vacio,
    resumir_actividad_diaria,
    ultimas_partidas,
    winrate,
)


def resumen(id_partida: str, resultado="victoria", queue_id=420, fecha=1) -> dict:
    return {
        "id": id_partida,
        "resultado": resultado,
        "queue_id": queue_id,
        "fecha": fecha,
        "danio": 1000,
        "participantes": [],
        "curva_oro": [0, 100],
    }


def test_partidas_sin_detalle_se_completan_una_vez():
    registro = registro_vacio("A#LAS", 0)
    vieja = {"id": "LA2_1", "resultado": "victoria", "queue_id": 420, "fecha": 1}
    registro["partidas"]["LA2_1"] = vieja
    assert ids_nuevos(["LA2_1"], registro) == ["LA2_1"]
    assert agregar_partidas(registro, [resumen("LA2_1")]) == 1
    assert ids_nuevos(["LA2_1"], registro) == []


def test_partidas_sin_danio_se_completan_una_vez():
    registro = registro_vacio("A#LAS", 0)
    sin_danio = {k: v for k, v in resumen("LA2_1").items() if k != "danio"}
    registro["partidas"]["LA2_1"] = sin_danio
    assert ids_nuevos(["LA2_1"], registro) == ["LA2_1"]
    assert agregar_partidas(registro, [resumen("LA2_1")]) == 1
    assert ids_nuevos(["LA2_1"], registro) == []
    # Las partidas con daño vacío (Riot no lo mandó) no se vuelven a pedir.
    registro["partidas"]["LA2_2"] = {**resumen("LA2_2"), "danio": None}
    assert ids_nuevos(["LA2_2"], registro) == []


def test_partidas_sin_curva_oro_se_completan_una_vez():
    registro = registro_vacio("A#LAS", 0)
    sin_curva = {k: v for k, v in resumen("LA2_1").items() if k != "curva_oro"}
    registro["partidas"]["LA2_1"] = sin_curva
    assert ids_nuevos(["LA2_1"], registro) == ["LA2_1"]
    assert agregar_partidas(registro, [resumen("LA2_1")]) == 1
    assert ids_nuevos(["LA2_1"], registro) == []
    # Las partidas con curva_oro None (no disponible en la API) no se vuelven a pedir.
    registro["partidas"]["LA2_2"] = {**resumen("LA2_2"), "curva_oro": None}
    assert ids_nuevos(["LA2_2"], registro) == []


def test_registro_v1_se_migra_a_la_version_actual_sin_puuid(tmp_path):
    ruta = tmp_path / "a-las.json"
    v1 = {**registro_vacio("A#LAS", 0), "version": 1, "puuid": "x" * 78}
    ruta.write_text(json.dumps(v1), encoding="utf-8")
    registro = leer_registro(ruta, "A#LAS", 0)
    assert registro["version"] == 3
    assert "puuid" not in registro


def test_anonimizar_participantes_es_idempotente():
    from lolsapo.registro import anonimizar_participantes

    participantes = [
        {"puuid": "a" * 78, "campeon_id": 1, "equipo": 100, "nombre": "A"},
        {"puuid": None, "campeon_id": 2, "equipo": 200, "nombre": None},
        {"campeon_id": 3, "equipo": 200, "nombre": "C", "amigo": "c-las"},
    ]
    una_vez = anonimizar_participantes(participantes, {"a" * 78: "a-las"})
    assert una_vez == [
        {"campeon_id": 1, "equipo": 100, "nombre": "A", "amigo": "a-las"},
        {"campeon_id": 2, "equipo": 200, "nombre": None, "amigo": None},
        {"campeon_id": 3, "equipo": 200, "nombre": "C", "amigo": "c-las"},
    ]
    assert anonimizar_participantes(una_vez, {}) == una_vez


def test_ids_nuevos_omite_los_ya_guardados():
    registro = registro_vacio("A#LAS", 0)
    agregar_partidas(registro, [resumen("LA2_1"), resumen("LA2_2")])
    assert ids_nuevos(["LA2_3", "LA2_2", "LA2_1", "LA2_0"], registro) == ["LA2_3", "LA2_0"]


def test_agregar_no_duplica():
    registro = registro_vacio("A#LAS", 0)
    assert agregar_partidas(registro, [resumen("LA2_1"), resumen("LA2_1")]) == 1
    assert agregar_partidas(registro, [resumen("LA2_1"), resumen("LA2_2")]) == 1
    assert len(registro["partidas"]) == 2


def test_ultimas_partidas_ordenadas_por_fecha():
    registro = registro_vacio("A#LAS", 0)
    agregar_partidas(registro, [resumen(f"LA2_{i}", fecha=i) for i in range(15)])
    ultimas = ultimas_partidas(registro, 10)
    assert [p["fecha"] for p in ultimas] == list(range(14, 4, -1))


@pytest.mark.parametrize(
    ("victorias", "derrotas", "esperado"), [(0, 0, None), (1, 0, 100.0), (2, 1, 66.7), (1, 3, 25.0)]
)
def test_winrate(victorias, derrotas, esperado):
    assert winrate(victorias, derrotas) == esperado


def test_estadisticas_por_modo_y_categoria(mapa):
    partidas = [
        resumen("1", "victoria", 420),
        resumen("2", "derrota", 420),
        resumen("3", "victoria", 450),
        resumen("4", "victoria", 2400),
        resumen("5", "derrota", 400),
        resumen("6", "remake", 420),
        resumen("7", "victoria", 99999),  # modo desconocido
        resumen("8", "derrota", 88888),  # otro modo desconocido
    ]
    stats = calcular_estadisticas(partidas, mapa)

    assert stats["total"] == {
        "partidas": 8,
        "victorias": 4,
        "derrotas": 3,
        "remakes": 1,
        "winrate": 57.1,
    }
    assert stats["por_categoria"]["ranked"]["victorias"] == 1
    assert stats["por_categoria"]["ranked"]["remakes"] == 1
    assert stats["por_categoria"]["aram"] == {
        "partidas": 2,
        "victorias": 2,
        "derrotas": 0,
        "remakes": 0,
        "winrate": 100.0,
    }
    assert stats["por_categoria"]["normal"]["winrate"] == 0.0

    por_nombre = {m["nombre"]: m for m in stats["por_modo"]}
    assert por_nombre["Clasificatoria Solo/Dúo"]["partidas"] == 3
    assert por_nombre["ARAM Caos"]["categoria"] == "aram"
    # Los dos modos desconocidos se agrupan en una sola fila.
    assert por_nombre["Modo especial"]["partidas"] == 2
    assert stats["por_modo"][0]["nombre"] == "Clasificatoria Solo/Dúo"  # el más jugado primero


def test_estadisticas_sin_partidas(mapa):
    stats = calcular_estadisticas([], mapa)
    assert stats["total"]["partidas"] == 0
    assert stats["total"]["winrate"] is None
    assert stats["por_modo"] == []


def test_registro_ida_y_vuelta(tmp_path):
    ruta = tmp_path / "registro" / "a-las.json"
    registro = leer_registro(ruta, "A#LAS", 123)
    assert registro == registro_vacio("A#LAS", 123)
    agregar_partidas(registro, [resumen("LA2_1")])
    escribir_json_atomico(ruta, registro)
    assert leer_registro(ruta, "A#LAS", 999) == registro
    assert list(ruta.parent.iterdir()) == [ruta]  # no quedan temporales


@pytest.mark.parametrize("contenido", ["{roto", '{"version": 99, "partidas": {}}', "[]"])
def test_registro_danado_no_se_pisa(tmp_path, contenido):
    ruta = tmp_path / "a-las.json"
    ruta.write_text(contenido, encoding="utf-8")
    with pytest.raises(ValueError):
        leer_registro(ruta, "A#LAS", 0)
    assert ruta.read_text(encoding="utf-8") == contenido


def test_escritura_atomica_conserva_unicode(tmp_path):
    ruta = tmp_path / "x.json"
    escribir_json_atomico(ruta, {"nombre": "Nicø"})
    assert "Nicø" in ruta.read_text(encoding="utf-8")
    assert json.loads(ruta.read_text(encoding="utf-8")) == {"nombre": "Nicø"}


def test_resumir_actividad_diaria_agrupa_por_fecha_y_suma_metricas():
    # 2026-10-09 18:00 UTC = 2026-10-09 15:00 en Chile (-03)
    ms_dia1_1 = 1791568800000
    ms_dia1_2 = ms_dia1_1 + 3600 * 1000
    ms_dia1_3 = ms_dia1_1 + 7200 * 1000

    # 2026-10-10 18:00 UTC = 2026-10-10 15:00 en Chile (-03)
    ms_dia2 = ms_dia1_1 + 24 * 3600 * 1000

    partidas = [
        {"fecha": ms_dia1_1, "resultado": "victoria", "duracion": 1500},
        {"fecha": ms_dia1_2, "resultado": "derrota", "duracion": 1800},
        {"fecha": ms_dia1_3, "resultado": "victoria", "duracion": 1200},
        {"fecha": ms_dia2, "resultado": "remake", "duracion": 300},
    ]

    res = resumir_actividad_diaria(partidas)
    assert "2026-10-09" in res
    assert "2026-10-10" in res

    dia1 = res["2026-10-09"]
    assert dia1["partidas"] == 3
    assert dia1["victorias"] == 2
    assert dia1["derrotas"] == 1
    assert dia1["remakes"] == 0
    assert dia1["duracion"] == 4500

    dia2 = res["2026-10-10"]
    assert dia2["partidas"] == 1
    assert dia2["victorias"] == 0
    assert dia2["derrotas"] == 0
    assert dia2["remakes"] == 1
    assert dia2["duracion"] == 300


def test_resumir_actividad_diaria_filtra_por_limite_de_dias():
    ahora_ms = 1791568800000  # Día T
    ms_vieja = ahora_ms - 130 * 24 * 3600 * 1000  # Hace 130 días (> límite de 120)
    ms_reciente = ahora_ms - 10 * 24 * 3600 * 1000  # Hace 10 días

    partidas = [
        {"fecha": ms_vieja, "resultado": "victoria", "duracion": 1000},
        {"fecha": ms_reciente, "resultado": "derrota", "duracion": 1200},
    ]

    res = resumir_actividad_diaria(partidas, limite_dias=120, ahora_ms=ahora_ms)
    assert len(res) == 1


def test_resumir_actividad_diaria_vacio():
    assert resumir_actividad_diaria([]) == {}
    assert resumir_actividad_diaria([{"fecha": None, "resultado": "victoria"}]) == {}


def test_resumir_actividad_diaria_incluye_partidas_en_vivo_sin_duplicar():
    # 2026-12-28 14:00 America/Santiago (UTC-3)
    base_ms = 1798477200000
    partidas = [
        {"id": "LA2_999", "fecha": base_ms, "resultado": "victoria", "duracion": 1500},
    ]
    partidas_en_vivo = {
        "999": {"fecha": base_ms, "queue_id": 450, "duracion": 1200},  # duplicada -> omitir
        "1001": {"fecha": base_ms + 3600_000, "queue_id": 2400, "duracion": 1100},
        "1002": {"fecha": base_ms + 7200_000, "queue_id": 2400, "duracion": 1300},
        "1003": {"fecha": base_ms + 10800_000, "queue_id": 2400, "duracion": 1200},
    }

    res = resumir_actividad_diaria(partidas, partidas_en_vivo=partidas_en_vivo)
    dia = res["2026-12-28"]
    assert dia["partidas"] == 4
    assert dia["victorias"] == 1
    assert dia["derrotas"] == 0
    assert dia["sin_resultado"] == 3
    assert dia["duracion"] == 5100
