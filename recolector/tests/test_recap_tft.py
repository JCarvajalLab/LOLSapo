"""Tests del resumen anual de TFT (`recap_tft`) y destacados anuales de TFT."""

from datetime import UTC, datetime

from lolsapo.destacados_tft import calcular_destacados_anual_tft, calcular_destacados_tft
from lolsapo.modos import MapaModos, Modo
from lolsapo.recap_tft import calcular_recap_tft


def _ms(anio: int, mes: int, dia: int, hora: int = 15) -> int:
    return int(datetime(anio, mes, dia, hora, tzinfo=UTC).timestamp() * 1000)


def _partida(
    pid: str,
    puesto: int,
    fecha: int,
    *,
    duracion: int = 1800,
    danio: int = 100,
    eliminados: int = 1,
    nivel: int = 8,
    unidades: list[dict] | None = None,
    rasgos: list[dict] | None = None,
    queue_id: int = 1100,
) -> dict:
    return {
        "id": pid,
        "queue_id": queue_id,
        "puesto": puesto,
        "fecha": fecha,
        "duracion": duracion,
        "danio": danio,
        "eliminados": eliminados,
        "nivel": nivel,
        "ronda": 30,
        "set": 19,
        "unidades": unidades if unidades is not None else [{"id": "TFT19_Ahri", "estrellas": 2}],
        "rasgos": (
            rasgos
            if rasgos is not None
            else [
                {"id": "TFT19_Mage", "estilo": 2},
                {"id": "TFT19_Inactivo", "estilo": 0},
            ]
        ),
    }


def _mapa() -> MapaModos:
    return MapaModos(
        {
            1100: Modo(1100, "Clasificatoria", "ranked"),
            1090: Modo(1090, "Normal", "normal"),
        }
    )


def test_calcular_recap_tft_soporta_list_y_dict_y_filtra_rasgo_activo():
    partidas_a = [
        _partida("p1", 1, _ms(2026, 3, 10), duracion=2000, danio=145, eliminados=3, nivel=9),
        _partida(
            "p2",
            2,
            _ms(2026, 3, 10, 18),
            duracion=1600,
            danio=120,
            eliminados=2,
            nivel=8,
            unidades=[{"id": "TFT19_Ahri"}, {"id": "TFT19_Ahri"}, {"id": "TFT19_Lux"}],
            rasgos=[
                {"id": "TFT19_Mage", "estilo": 3},
                {"id": "TFT19_Inactivo", "estilo": 0},
            ],
        ),
        _partida(
            "p3",
            6,
            _ms(2026, 3, 11),
            duracion=1800,
            danio=60,
            eliminados=0,
            nivel=7,
            unidades=[{"id": "TFT19_Lux"}],
            rasgos=[
                {"id": "TFT19_Inactivo", "estilo": 0},
                {"id": "TFT19_Bruiser", "estilo": 1},
            ],
        ),
    ]
    partidas_b = {"b1": _partida("b1", 4, _ms(2026, 5, 1), duracion=1800, danio=90, eliminados=1)}
    registradas = {"ana": partidas_a, "beto": partidas_b, "vacio": []}

    recap = calcular_recap_tft(registradas, _ms(2026, 12, 24))

    assert recap["anio_actual"] == 2026
    assert recap["anios"] == [2026]

    ana = recap["por_anio"]["2026"]["ana"]
    assert ana["partidas"] == 3
    assert ana["primeros"] == 1
    assert ana["top4"] == 2
    assert ana["top4_pct"] == 66.7
    assert ana["primeros_pct"] == 33.3
    assert ana["promedio"] == 3.0
    assert ana["horas_jugadas"] == 1.5
    assert ana["mejor_racha_top4"] == 2
    assert ana["mejor_dia"]["fecha"] == "2026-03-10"
    assert ana["mejor_dia"]["top4"] == 2
    assert ana["peor_dia"]["fecha"] == "2026-03-11"
    assert ana["peor_dia"]["abajo"] == 1
    assert ana["record_danio"]["danio"] == 145
    assert ana["record_danio"]["puesto"] == 1
    assert ana["eliminados_total"] == 5
    assert ana["nivel_promedio"] == 8.0
    assert ana["puestos"] == {"1": 1, "2": 1, "3": 0, "4": 0, "5": 0, "6": 1, "7": 0, "8": 0}
    assert ana["unidad_favorita"]["id"] == "TFT19_Ahri"
    assert ana["unidad_favorita"]["partidas"] == 2  # única por partida
    assert [u["id"] for u in ana["unidades_top"]] == ["TFT19_Ahri", "TFT19_Lux"]
    assert ana["rasgo_favorito"]["id"] == "TFT19_Mage"  # ignora TFT19_Inactivo (estilo 0)
    assert ana["composicion_favorita"]["rasgo_id"] == "TFT19_Mage"
    assert ana["composicion_favorita"]["partidas"] == 2
    assert ana["composicion_favorita"]["carry_id"] is None  # ninguna unidad con >=2 items
    assert ana["carries_top"] == []

    beto = recap["por_anio"]["2026"]["beto"]
    assert beto["partidas"] == 1
    assert beto["top4"] == 1

    vacio = recap["por_anio"]["2026"]["vacio"]
    assert vacio["partidas"] == 0
    assert vacio["promedio"] is None
    assert vacio["puestos"] == {str(i): 0 for i in range(1, 9)}
    assert vacio["unidad_favorita"] is None
    assert vacio["unidades_top"] == []
    assert vacio["rasgo_favorito"] is None
    assert vacio["composicion_favorita"] is None
    assert vacio["carries_top"] == []


def test_calcular_recap_tft_composicion_favorita_y_carries():
    reg = {
        "ana": [
            _partida(
                "p1",
                1,
                _ms(2026, 6, 1),
                unidades=[
                    {"id": "TFT16_Cassiopeia", "estrellas": 2, "items": ["i1", "i2", "i3"]},
                    {"id": "TFT16_Tank", "estrellas": 3, "items": ["i1"]},
                ],
                rasgos=[
                    {"id": "TFT16_Unico", "estilo": 4, "unidades": 9, "unico": True},
                    {"id": "TFT16_Defender", "estilo": 2, "unidades": 4, "unico": False},
                    {"id": "TFT16_Mage", "estilo": 1, "unidades": 2, "unico": False},
                ],
            ),
            _partida(
                "p2",
                5,
                _ms(2026, 6, 2),
                unidades=[{"id": "TFT16_Cassiopeia", "estrellas": 2, "items": ["i1", "i2"]}],
                rasgos=[{"id": "TFT16_Defender", "estilo": 2, "unidades": 4, "unico": False}],
            ),
        ]
    }
    ana = calcular_recap_tft(reg, _ms(2026, 12, 24))["por_anio"]["2026"]["ana"]
    cf = ana["composicion_favorita"]
    assert cf["rasgo_id"] == "TFT16_Defender"  # ignora unico=True
    assert cf["carry_id"] == "TFT16_Cassiopeia"  # ignora Tank con 1 item
    assert cf["partidas"] == 2
    assert cf["top4_pct"] == 50.0
    assert cf["promedio"] == 3.0
    assert ana["carries_top"][0]["id"] == "TFT16_Cassiopeia"
    assert ana["carries_top"][0]["partidas"] == 2


def test_calcular_recap_tft_corte_20_diciembre():
    reg = {"ana": [_partida("p1", 1, _ms(2026, 5, 1)), _partida("p2", 2, _ms(2027, 2, 1))]}

    antes = calcular_recap_tft(reg, _ms(2027, 12, 19))
    assert antes["anio_actual"] == 2026
    assert antes["anios"] == [2026]

    despues = calcular_recap_tft(reg, _ms(2027, 12, 20))
    assert despues["anio_actual"] == 2027
    assert despues["anios"] == [2027, 2026]


def test_calcular_destacados_anual_tft_6_premios_y_minimo_con_fallback():
    mapa = _mapa()
    ahora = _ms(2026, 12, 24)

    # Caso con mínimo >= 5 partidas para ana y beto; caro solo tiene 1 (no entra si hay con >=5)
    reg = {
        "ana": [
            _partida(f"a{i}", 8 if i < 2 else 5, _ms(2026, 4, i + 1), danio=100, eliminados=1)
            for i in range(5)
        ],
        "beto": [
            _partida(
                f"b{i}",
                1 if i < 2 else 4,
                _ms(2026, 4, i + 1),
                danio=180 if i == 0 else 90,
                eliminados=2,
            )
            for i in range(6)
        ],
        "caro": [_partida("c1", 1, _ms(2026, 4, 1), danio=50, eliminados=1)],
    }

    anual = calcular_destacados_anual_tft(reg, mapa, ahora)
    assert anual["anios"] == [2026]
    datos = anual["por_anio"]["2026"]
    assert datos["mejor_promedio"]["amigos"] == ["beto"]  # prom 3.0 con 6p vs caro 1.0 con 1p
    assert datos["mas_primeros"]["amigos"] == ["beto"]
    assert datos["mas_primeros"]["primeros"] == 2
    assert datos["mejor_top4_pct"]["amigos"] == ["beto"]
    assert datos["mejor_top4_pct"]["top4_pct"] == 100.0
    assert datos["record_danio"]["amigos"] == ["beto"]
    assert datos["record_danio"]["danio"] == 180
    assert datos["mas_octavos"]["amigos"] == ["ana"]
    assert datos["mas_octavos"]["octavos"] == 2
    assert datos["peor_promedio"]["amigos"] == ["ana"]
    assert datos["peor_promedio"]["promedio"] == 6.2

    # Fallback cuando nadie llega a 5 partidas
    reg_corto = {"ana": [_partida("x1", 2, _ms(2026, 4, 1), danio=80, eliminados=1)]}
    anual_corto = calcular_destacados_anual_tft(reg_corto, mapa, ahora)
    assert anual_corto["por_anio"]["2026"]["mejor_promedio"]["amigos"] == ["ana"]

    # Integrado en calcular_destacados_tft
    dest = calcular_destacados_tft(reg, mapa, ahora)
    assert "anual" in dest
    assert dest["anual"]["por_anio"]["2026"]["mas_octavos"]["octavos"] == 2
