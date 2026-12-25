"""Tests para rivalidad cara a cara en lobbies compartidos de TFT."""

from lolsapo.rivalidad_tft import calcular_rivalidad_tft


def test_calcular_rivalidad_tft_vacio_o_sin_lobbies_compartidos():
    assert calcular_rivalidad_tft({}) == {"lobbies_compartidos": 0, "duelos": []}
    registradas = {
        "ana": [{"id": "LA2_1", "puesto": 1, "fecha": 100}],
        "beto": [{"id": "LA2_2", "puesto": 4, "fecha": 200}],
    }
    assert calcular_rivalidad_tft(registradas) == {"lobbies_compartidos": 0, "duelos": []}


def test_calcular_rivalidad_tft_duelos_empates_y_lobby_de_tres():
    registradas = {
        "ana": [
            {"id": "LA2_1", "puesto": 1, "fecha": 100},
            {"id": "LA2_2", "puesto": 5, "fecha": 200},
            {"id": "LA2_3", "puesto": 2, "fecha": 300},
            {"id": "LA2_SOLA", "puesto": 8, "fecha": 400},
        ],
        "beto": [
            {"id": "LA2_1", "puesto": 3, "fecha": 100},
            {"id": "LA2_2", "puesto": 5, "fecha": 200},
            {"id": "LA2_3", "puesto": 6, "fecha": 300},
        ],
        "caco": [
            {"id": "LA2_3", "puesto": 4, "fecha": 300},
            {"id": "LA2_BAD", "puesto": 9, "fecha": 500},
            {"id": "LA2_BOOL", "puesto": True, "fecha": 600},
        ],
    }

    res = calcular_rivalidad_tft(registradas)
    assert res["lobbies_compartidos"] == 3
    assert len(res["duelos"]) == 3

    # Primero va ana vs beto (3 lobbies), luego ana vs caco y beto vs caco (1 lobby cada uno).
    ab = res["duelos"][0]
    assert ab == {
        "a": "ana",
        "b": "beto",
        "partidas": 3,
        "victorias_a": 2,
        "victorias_b": 0,
        "empates": 1,
        "promedio_a": 2.7,
        "promedio_b": 4.7,
        "top4_juntos": 1,
        "ultima_fecha": 300,
    }

    ac = res["duelos"][1]
    assert ac["a"] == "ana" and ac["b"] == "caco"
    assert ac["victorias_a"] == 1 and ac["victorias_b"] == 0 and ac["top4_juntos"] == 1

    bc = res["duelos"][2]
    assert bc["a"] == "beto" and bc["b"] == "caco"
    assert bc["victorias_a"] == 0 and bc["victorias_b"] == 1 and bc["top4_juntos"] == 0
