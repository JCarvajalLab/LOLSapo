"""Destacados de hoy y de la semana (datos inventados, sin red).

AHORA es el jueves 1 de octubre de 2026 a las 17:00 de Chile: "hoy" empezó a las 12:00 (hace
5 h) y la semana el lunes 28 de septiembre a la 01:00 (hace 88 h).
"""

import json
from datetime import UTC, datetime

import pytest
import responses
from conftest import KEY_FALSA
from test_recolector import AHORA, GATO, JOHN, P_GATO, P_JOHN, simular_amigo, simular_partida

from lolsapo.destacados import (
    calcular_destacados,
    construir_detalles_destacados,
    inicio_de_la_semana,
    inicio_del_dia,
    kda,
    mes_a_mostrar,
)
from lolsapo.recolector import _elementos_usados, ejecutar

AHORA_MS = int(AHORA.timestamp() * 1000)
HORA = 60 * 60 * 1000


def p(id_p, horas_atras, resultado="victoria", k=5, d=5, a=5, queue_id=420, campeon_id=103):
    return {
        "id": id_p,
        "fecha": AHORA_MS - horas_atras * HORA,
        "queue_id": queue_id,
        "campeon": "Ahri",
        "campeon_id": campeon_id,
        "resultado": resultado,
        "asesinatos": k,
        "muertes": d,
        "asistencias": a,
    }


def en_equipo(datos):
    """Marca todas las partidas de cada amigo como jugadas con "compa" (otro amigo del grupo)."""
    for slug, partidas in datos.items():
        grupal(partidas, slug, "compa")
    return {**datos, "compa": datos.get("compa", [])}


def serie(prefijo, resultados, **kwargs):
    """Partidas de una hora en una hora, la primera de la lista es la más antigua."""
    total = len(resultados)
    return [p(f"{prefijo}{i}", total - i, r, **kwargs) for i, r in enumerate(resultados)]


def test_kda_sin_muertes_divide_por_uno():
    assert kda(14, 0, 15) == 29.0
    assert kda(1, 12, 3) == 0.33


def test_solo_cuentan_normal_y_ranked_en_equipo_de_esta_semana(mapa):
    partidas = [
        p("ok-solo", 1, queue_id=420),
        p("ok-flex", 2, queue_id=440),
        p("ok-normal", 3, queue_id=400),
        p("aram", 4, queue_id=450),
        p("aram-caos", 5, queue_id=2400),
        p("arena", 6, queue_id=1750),
        p("remake", 7, resultado="remake"),
        p("semana-pasada", 89),  # domingo antes de la 01:00 del lunes
    ]
    datos = en_equipo({"a": partidas})
    datos["a"].append(p("en-solitario", 8))
    destacados = calcular_destacados(datos, mapa, AHORA_MS)
    assert destacados["semana_desde"] == inicio_de_la_semana(AHORA_MS)
    assert destacados["mas_partidas"] == {"amigos": ["a"], "partidas": 3}


def test_winrate_exige_2_partidas(mapa):
    datos = en_equipo(
        {
            "una": [p("u1", 1, "victoria")],
            "dos": [p("d1", 2, "victoria"), p("d2", 1, "derrota")],
        }
    )
    assert calcular_destacados(datos, mapa, AHORA_MS)["mejor_winrate"]["amigos"] == ["dos"]


def test_winrate_con_el_mismo_porcentaje_gana_quien_jugo_mas(mapa):
    datos = en_equipo({"dos": serie("d", ["victoria"] * 2), "diez": serie("x", ["victoria"] * 10)})
    assert calcular_destacados(datos, mapa, AHORA_MS)["mejor_winrate"]["amigos"] == ["diez"]


def test_winrate_compartido_muestra_a_todos(mapa):
    # Ana y Beto jugaron juntos las mismas 4 partidas: mismo % y mismas partidas.
    juntos = [juego(f"g{i}", i, r, "ana", "beto") for i, r in enumerate("vvdv", 1)]
    for partida in juntos:
        partida["resultado"] = "victoria" if partida["resultado"] == "v" else "derrota"
    datos = {"ana": juntos, "beto": [dict(x) for x in juntos], "carla": []}
    winrate = calcular_destacados(datos, mapa, AHORA_MS)["mejor_winrate"]
    assert winrate == {
        "amigos": ["ana", "beto"],
        "winrate": 75.0,
        "victorias": 3,
        "derrotas": 1,
        "partidas": 4,
    }


def test_inicio_del_dia_es_a_las_12_de_chile():
    # AHORA es 2026-10-01 20:00 UTC = 17:00 en Chile (UTC-3): el día empezó a las 12:00 de hoy.
    doce_hoy = datetime(2026, 10, 1, 15, 0, tzinfo=UTC)
    assert inicio_del_dia(AHORA_MS) == int(doce_hoy.timestamp() * 1000)
    # A las 2:00 de Chile todavía es "ayer": el día empezó a las 12:00 del día anterior.
    dos_am = int(datetime(2026, 10, 2, 5, 0, tzinfo=UTC).timestamp() * 1000)
    assert inicio_del_dia(dos_am) == int(doce_hoy.timestamp() * 1000)
    # Justo a las 12:00 empieza un día nuevo.
    doce_manana = int(datetime(2026, 10, 2, 15, 0, tzinfo=UTC).timestamp() * 1000)
    assert inicio_del_dia(doce_manana) == doce_manana


def test_inicio_del_dia_respeta_el_horario_de_invierno():
    # En julio Chile está en UTC-4: las 12:00 son las 16:00 UTC.
    julio = int(datetime(2026, 7, 15, 20, 0, tzinfo=UTC).timestamp() * 1000)
    doce = int(datetime(2026, 7, 15, 16, 0, tzinfo=UTC).timestamp() * 1000)
    assert inicio_del_dia(julio) == doce


def ms(*fecha):
    return int(datetime(*fecha, tzinfo=UTC).timestamp() * 1000)


def test_inicio_de_la_semana_es_el_lunes_a_la_01_de_chile():
    lunes = ms(2026, 9, 28, 4, 0)  # lunes 28 de septiembre, 01:00 en Chile (UTC-3)
    assert inicio_de_la_semana(AHORA_MS) == lunes  # jueves
    # El domingo en la noche y el lunes a las 00:30 todavía son la semana anterior.
    assert inicio_de_la_semana(ms(2026, 10, 5, 3, 30)) == lunes
    # Justo el lunes a la 01:00 empieza la semana nueva.
    assert inicio_de_la_semana(ms(2026, 10, 5, 4, 0)) == ms(2026, 10, 5, 4, 0)


def test_inicio_de_la_semana_respeta_el_horario_de_invierno():
    # Miércoles 15 de julio (UTC-4): la semana empezó el lunes 13 a la 01:00 = 05:00 UTC.
    assert inicio_de_la_semana(ms(2026, 7, 15, 20, 0)) == ms(2026, 7, 13, 5, 0)


def hoy_en_grupo(id_p, horas_atras, k, d, a, resultado="victoria", con=("ana", "otro"), **kw):
    """La actuación de un amigo en una partida que jugaron juntos los amigos de `con`."""
    partida = p(id_p, horas_atras, resultado, k=k, d=d, a=a, **kw)
    return grupal([partida], *con)[0]


def test_mejor_y_peor_jugador_de_una_partida_de_hoy(mapa):
    # 2 amigos, 1 partida: el de mejor KDA es el mejor y el otro, el peor.
    datos = {
        "ana": [hoy_en_grupo("g1", 2, 10, 2, 8)],
        "otro": [hoy_en_grupo("g1", 2, 2, 7, 4, campeon_id=157)],
    }
    destacados = calcular_destacados(datos, mapa, AHORA_MS)
    assert destacados["mejor_jugador_hoy"]["amigos"] == ["ana"]
    assert destacados["mejor_jugador_hoy"]["kda"] == 9.0
    peor = destacados["peor_jugador_hoy"]
    assert peor["amigos"] == ["otro"]
    assert (peor["asesinatos"], peor["muertes"], peor["asistencias"]) == (2, 7, 4)
    assert peor["campeon_id"] == 157
    assert peor["modo"] == "Clasificatoria Solo/Dúo"


def test_jugador_de_hoy_compara_todas_las_actuaciones_del_dia(mapa):
    datos = {
        "ana": [hoy_en_grupo("g1", 5, 5, 5, 5), hoy_en_grupo("g2", 2, 14, 0, 15)],
        "otro": [hoy_en_grupo("g1", 5, 1, 12, 3), hoy_en_grupo("g2", 2, 4, 4, 4)],
    }
    destacados = calcular_destacados(datos, mapa, AHORA_MS)
    mejor, peor = destacados["mejor_jugador_hoy"], destacados["peor_jugador_hoy"]
    assert (mejor["amigos"], mejor["partida_id"], mejor["kda"]) == (["ana"], "g2", 29.0)
    assert (peor["amigos"], peor["partida_id"], peor["kda"]) == (["otro"], "g1", 0.33)
    assert mejor["danio"] is None  # partida guardada sin daño


def test_jugador_de_hoy_ignora_solitario_ayer_y_aram(mapa):
    datos = {
        # Solo: no cuenta. ARAM: no cuenta. 12 h antes de las 17:00 son las 5:00: es "ayer".
        "ana": [
            p("solo", 1, k=30, d=0, a=30),
            hoy_en_grupo("aram", 2, 30, 0, 30, queue_id=450),
            hoy_en_grupo("ayer", 12, 30, 0, 30),
        ],
        "otro": [],  # sigue en la lista: las partidas con él sí son "en grupo"
    }
    destacados = calcular_destacados(datos, mapa, AHORA_MS)
    assert destacados["mejor_jugador_hoy"] is None
    assert destacados["peor_jugador_hoy"] is None
    assert destacados["hoy_desde"] == inicio_del_dia(AHORA_MS)


def test_mejor_jugador_desempata_por_mas_asesinatos_y_asistencias(mapa):
    datos = {
        "a": [hoy_en_grupo("g1", 2, 4, 0, 4, con=("a", "b"))],
        "b": [hoy_en_grupo("g1", 2, 2, 1, 6, con=("a", "b"))],
    }
    # KDA 8 en las dos: gana la de más asesinatos + asistencias (8 vs 8) y luego menos muertes.
    assert calcular_destacados(datos, mapa, AHORA_MS)["mejor_jugador_hoy"]["amigos"] == ["a"]


def test_mejor_winrate_con_sus_totales(mapa):
    datos = en_equipo({"bueno": serie("b", ["victoria"] * 5), "malo": serie("m", ["derrota"] * 5)})
    destacados = calcular_destacados(datos, mapa, AHORA_MS)
    assert "peor_kda" not in destacados
    assert destacados["mejor_winrate"] == {
        "amigos": ["bueno"],
        "winrate": 100.0,
        "victorias": 5,
        "derrotas": 0,
        "partidas": 5,
    }


def grupal(partidas, *amigos, rival=()):
    """Marca las partidas como jugadas con `amigos` en el mismo equipo (y `rival` enfrente)."""
    for partida in partidas:
        partida["equipo"] = 100
        partida["participantes"] = (
            [{"amigo": a, "equipo": 100} for a in amigos]
            + [{"amigo": r, "equipo": 200} for r in rival]
            + [{"amigo": None, "equipo": 100}]
        )
    return partidas


def juego(id_p, horas_atras, resultado, *amigos, rival=()):
    """Una partida en la que jugaron `amigos` en el mismo equipo (y `rival` enfrente)."""
    return grupal([p(id_p, horas_atras, resultado)], *amigos, rival=rival)[0]


def rachas(partidas, mapa, amigos=("nic", "iskrat", "john", "gato", "gral")):
    """Reparte las partidas en el registro de su primer amigo (el resto no las tiene)."""
    datos = {a: [] for a in amigos}
    for partida in partidas:
        primero = next(x["amigo"] for x in partida["participantes"] if x["amigo"] in datos)
        datos[primero].append(partida)
    destacados = calcular_destacados(datos, mapa, AHORA_MS)
    return destacados["racha_victorias_grupo"], destacados["racha_derrotas_grupo"]


def test_racha_de_derrotas_del_ejemplo_de_deo(mapa):
    # 4 derrotas de Nicø, ISkrat y Johnadis; luego ISkrat y Johnadis ganan sin Nicø.
    trio = ("nic", "iskrat", "john")
    partidas = [
        juego("d1", 10, "derrota", *trio),
        juego("d2", 9, "derrota", *trio),
        juego("d3", 8, "derrota", *trio),
        juego("d4", 7, "derrota", *trio),
        juego("v1", 6, "victoria", "iskrat", "john"),
        juego("d5", 5, "derrota", *trio),
    ]
    _, derrotas = rachas(partidas, mapa)
    assert derrotas["racha"] == 4
    assert derrotas["amigos"] == ["iskrat", "john", "nic"]
    assert derrotas["partidas"] == {"nic": 4, "iskrat": 4, "john": 4}


def test_quien_se_suma_en_la_ultima_partida_aparece_con_1(mapa):
    partidas = [
        juego("v1", 3, "victoria", "nic", "iskrat"),
        juego("v2", 2, "victoria", "nic", "iskrat"),
        juego("v3", 1, "victoria", "nic", "iskrat", "gato"),
    ]
    victorias, _ = rachas(partidas, mapa)
    assert victorias["racha"] == 3
    assert victorias["amigos"] == ["iskrat", "nic", "gato"]  # primero los que jugaron más
    assert victorias["partidas"] == {"nic": 3, "iskrat": 3, "gato": 1}
    assert victorias["desde"] < victorias["hasta"]


def test_partidas_en_solitario_no_cuentan_ni_cortan(mapa):
    partidas = [
        juego("v1", 4, "victoria", "nic", "iskrat"),
        juego("solo", 3, "derrota", "nic"),  # Nicø solo: no es partida en grupo
        juego("v2", 2, "victoria", "nic", "iskrat"),
    ]
    victorias, derrotas = rachas(partidas, mapa)
    assert victorias["racha"] == 2
    assert derrotas is None


def test_racha_en_solitario_queda_sin_datos(mapa):
    # El caso de Big Gato: 2 victorias seguidas, pero sin nadie del grupo.
    partidas = [juego("v1", 2, "victoria", "gato"), juego("v2", 1, "victoria", "gato")]
    assert rachas(partidas, mapa) == (None, None)


def test_otro_grupo_sin_nadie_en_comun_corta_la_racha(mapa):
    partidas = [
        juego("v1", 2, "victoria", "nic", "iskrat"),
        juego("v2", 1, "victoria", "john", "gato"),
    ]
    assert rachas(partidas, mapa) == (None, None)


def test_un_amigo_en_el_equipo_rival_no_hace_partida_en_grupo(mapa):
    partidas = [juego(f"v{i}", i, "victoria", "nic", rival=("iskrat",)) for i in (1, 2)]
    assert rachas(partidas, mapa) == (None, None)


def test_la_misma_partida_en_varios_registros_cuenta_una_vez(mapa):
    partidas = [
        juego("v1", 2, "victoria", "nic", "john"),
        juego("v2", 1, "victoria", "nic", "john"),
    ]
    datos = {"nic": partidas, "john": [dict(x) for x in partidas]}
    victorias = calcular_destacados(datos, mapa, AHORA_MS)["racha_victorias_grupo"]
    assert victorias["racha"] == 2
    assert victorias["partidas"] == {"nic": 2, "john": 2}


def test_amigos_que_ya_no_estan_en_la_lista_no_cuentan(mapa):
    # Con un ex amigo, el equipo queda con un solo amigo actual: no es partida en grupo.
    partidas = [juego(f"v{i}", i, "victoria", "nic", "ex-amigo") for i in (1, 2)]
    assert rachas(partidas, mapa) == (None, None)


def test_con_empate_de_largo_gana_la_racha_mas_reciente(mapa):
    partidas = [
        juego("a1", 6, "victoria", "nic", "iskrat"),
        juego("a2", 5, "victoria", "nic", "iskrat"),
        juego("x", 4, "derrota", "nic", "iskrat"),
        juego("b1", 2, "victoria", "john", "gato"),
        juego("b2", 1, "victoria", "john", "gato"),
    ]
    victorias, _ = rachas(partidas, mapa)
    assert victorias["amigos"] == ["gato", "john"]


def test_racha_de_una_partida_no_cuenta(mapa):
    partidas = [
        juego("v1", 3, "victoria", "nic", "iskrat"),
        juego("d1", 2, "derrota", "nic", "iskrat"),
        juego("v2", 1, "victoria", "nic", "iskrat"),
    ]
    assert rachas(partidas, mapa) == (None, None)


def test_mas_partidas_y_winrate_solo_cuentan_partidas_en_equipo(mapa):
    datos = en_equipo({"a": serie("x", ["derrota"] * 3 + ["victoria"] * 7)})
    datos["a"] += [p("solo1", 20), p("solo2", 21)]  # en solitario: no cuentan
    destacados = calcular_destacados(datos, mapa, AHORA_MS)
    assert destacados["mas_partidas"]["partidas"] == 10
    assert destacados["mejor_winrate"]["partidas"] == 10
    assert destacados["mejor_winrate"]["winrate"] == 70.0
    for vieja in ("ultimas_partidas", "mejor_partida", "peor_partida", "racha_victorias", "dias"):
        assert vieja not in destacados


def test_rachas_solo_con_partidas_de_esta_semana(mapa):
    partidas = [
        juego("sp1", 95, "victoria", "nic", "iskrat"),  # semana pasada
        juego("sp2", 94, "victoria", "nic", "iskrat"),  # semana pasada
        juego("v1", 2, "victoria", "nic", "iskrat"),
        juego("d1", 1, "derrota", "nic", "iskrat"),
    ]
    assert rachas(partidas, mapa) == (None, None)


def test_sin_partidas_todo_vacio(mapa):
    destacados = calcular_destacados({"a": [], "b": [p("aram", 1, queue_id=450)]}, mapa, AHORA_MS)
    for clave in (
        "mas_partidas",
        "mejor_winrate",
        "mejor_jugador_hoy",
        "peor_jugador_hoy",
        "balance_hoy",
        "mejor_jugador_semana",
        "racha_victorias_grupo",
        "racha_derrotas_grupo",
        "peor_jugador_semana",
    ):
        assert destacados[clave] is None


@pytest.mark.parametrize(
    "rotura",
    [{"asesinatos": "muchos"}, {"muertes": None}, {"campeon_id": -1}, {"id": 5}, {"campeon": None}],
)
def test_partidas_incompletas_se_omiten_sin_romper_el_resto(mapa, rotura):
    rota = p("rota", 1) | rotura
    datos = en_equipo({"a": [rota, p("bien", 2)]})
    destacados = calcular_destacados(datos, mapa, AHORA_MS)
    assert destacados["mas_partidas"]["partidas"] == 1


def test_un_registro_con_algo_que_no_es_una_partida_no_rompe(mapa):
    datos = en_equipo({"a": [p("bien", 1)]})
    datos["a"] = ["texto", None, *datos["a"]]
    destacados = calcular_destacados(datos, mapa, AHORA_MS)
    assert destacados["mas_partidas"]["partidas"] == 1


@pytest.mark.parametrize("dato_roto", [{"fecha": None}, {}])
def test_partidas_sin_fecha_se_ignoran(mapa, dato_roto):
    partida = p("x", 1) | dato_roto
    if "fecha" not in dato_roto:
        partida.pop("fecha")
    destacados = calcular_destacados({"a": [partida]}, mapa, AHORA_MS)
    assert destacados["mas_partidas"] is None


@responses.activate
def test_registro_danado_no_impide_generar_lol_json(cliente, mapa, tmp_path, caplog):
    simular_amigo("Johnadis", P_JOHN, [])
    ejecutar(cliente, KEY_FALSA, [JOHN], mapa, tmp_path, tmp_path / "lol.json", ahora=AHORA)
    ruta = tmp_path / "registro" / "johnadis-las.json"
    registro = json.loads(ruta.read_text(encoding="utf-8"))
    # Partida con el KDA dañado (texto en vez de número): solo afecta a los destacados.
    registro["partidas"]["LA2_X"] = {
        **p("LA2_X", 1),
        "asesinatos": "muchos",
        "participantes": [],
        "danio": None,
    }
    ruta.write_text(json.dumps(registro), encoding="utf-8")
    salida = ejecutar(
        cliente, KEY_FALSA, [JOHN], mapa, tmp_path, tmp_path / "lol.json", ahora=AHORA
    )
    # La partida dañada se omite y los destacados se generan igual (sin esa partida).
    assert salida["destacados"] is not None
    assert salida["destacados"]["mas_partidas"] is None
    assert salida["amigos"][0]["slug"] == "johnadis-las"
    assert "No se pudieron calcular los destacados" not in caplog.text


@responses.activate
def test_lol_json_incluye_destacados_sin_puuid(cliente, mapa, tmp_path):
    ids = [f"LA2_{i}" for i in range(3, 0, -1)]
    simular_amigo("Johnadis", P_JOHN, ids)
    simular_amigo("Big Gato", P_GATO, ids)
    for i, id_p in enumerate(ids):
        # Johnadis (5/2/7) y Big Gato (0/2/7) en el mismo equipo, hoy.
        simular_partida(id_p, P_JOHN, companeros=(P_GATO,), fin=AHORA_MS - (i + 1) * HORA)
    salida = ejecutar(
        cliente, KEY_FALSA, [JOHN, GATO], mapa, tmp_path, tmp_path / "lol.json", ahora=AHORA
    )
    destacados = salida["destacados"]
    assert destacados["mas_partidas"]["partidas"] == 3
    assert destacados["racha_victorias_grupo"]["racha"] == 3
    assert destacados["mejor_jugador_hoy"]["amigos"] == ["johnadis-las"]
    assert destacados["peor_jugador_hoy"]["amigos"] == ["big-gato-las"]
    assert destacados["peor_jugador_hoy"]["danio"] == 21_345
    # Los campeones del mejor y peor jugador quedan disponibles para su imagen.
    usados = _elementos_usados([], [], destacados)["campeones"]
    assert {
        destacados[clave]["campeon_id"]
        for clave in (
            "mejor_jugador_hoy",
            "peor_jugador_hoy",
            "mejor_jugador_semana",
            "peor_jugador_semana",
        )
    } <= usados
    texto = (tmp_path / "lol.json").read_text(encoding="utf-8")
    assert P_JOHN not in texto and P_GATO not in texto
    assert json.loads(texto)["destacados"] == destacados


def test_balance_del_grupo_hoy_cuenta_cada_partida_una_vez(mapa):
    juntos = ("ana", "otro")
    datos = {
        # g1 y g2 las jugaron los dos (aparecen en ambos registros): cuentan una vez cada una.
        "ana": [
            hoy_en_grupo("g1", 3, 5, 5, 5, "victoria", con=juntos),
            hoy_en_grupo("g2", 2, 5, 5, 5, "derrota", con=juntos),
            hoy_en_grupo("g3", 1, 5, 5, 5, "victoria", con=juntos),
            p("solo", 1),  # en solitario: no cuenta
            hoy_en_grupo("ayer", 12, 5, 5, 5, "derrota", con=juntos),  # antes de las 12:00
        ],
        "otro": [
            hoy_en_grupo("g1", 3, 5, 5, 5, "victoria", con=juntos),
            hoy_en_grupo("g2", 2, 5, 5, 5, "derrota", con=juntos),
        ],
    }
    balance = calcular_destacados(datos, mapa, AHORA_MS)["balance_hoy"]
    assert balance == {
        "partidas": 3,
        "victorias": 2,
        "derrotas": 1,
        "winrate": 66.7,
        "amigos": ["ana", "otro"],
        "jugadas": {"ana": 3, "otro": 3},
    }


def test_balance_dice_cuantas_jugo_quien_se_sumo_despues(mapa):
    datos = {
        "ana": [
            hoy_en_grupo("g1", 3, 5, 5, 5, con=("ana", "beto")),
            hoy_en_grupo("g2", 2, 5, 5, 5, con=("ana", "beto")),
            hoy_en_grupo("g3", 1, 5, 5, 5, "derrota", con=("ana", "beto", "carla")),
        ],
        "beto": [],
        "carla": [],
    }
    balance = calcular_destacados(datos, mapa, AHORA_MS)["balance_hoy"]
    assert balance["partidas"] == 3
    assert balance["amigos"] == ["ana", "beto", "carla"]
    assert balance["jugadas"] == {"ana": 3, "beto": 3, "carla": 1}


def test_balance_sin_partidas_en_grupo_hoy_es_none(mapa):
    datos = {"ana": [p("solo", 1)], "otro": []}
    assert calcular_destacados(datos, mapa, AHORA_MS)["balance_hoy"] is None


def test_jugador_de_la_semana_incluye_dias_anteriores_y_el_de_hoy_no(mapa):
    datos = {
        # Ayer (30 h atrás): la mejor actuación de la semana, pero no de hoy.
        "ana": [hoy_en_grupo("ayer", 30, 20, 0, 20), hoy_en_grupo("g1", 2, 5, 5, 5)],
        "otro": [hoy_en_grupo("g1", 2, 1, 9, 1)],
    }
    destacados = calcular_destacados(datos, mapa, AHORA_MS)
    assert destacados["mejor_jugador_semana"]["partida_id"] == "ayer"
    assert destacados["mejor_jugador_hoy"]["partida_id"] == "g1"
    assert destacados["peor_jugador_semana"]["amigos"] == ["otro"]
    assert destacados["peor_jugador_hoy"]["amigos"] == ["otro"]


def test_jugador_de_la_semana_solo_con_partidas_en_grupo(mapa):
    datos = {"ana": [p("solo", 30, k=30, d=0, a=30)], "otro": []}
    destacados = calcular_destacados(datos, mapa, AHORA_MS)
    assert destacados["mejor_jugador_semana"] is None
    assert destacados["peor_jugador_semana"] is None


def test_inicio_de_la_semana_que_cruza_el_cambio_de_horario():
    # Chile pasa a UTC-4 el domingo 5 de abril de 2026: el lunes 6 a la 01:00 son las 05:00 UTC.
    assert inicio_de_la_semana(ms(2026, 4, 8, 18, 0)) == ms(2026, 4, 6, 5, 0)


def test_lunes_temprano_hoy_incluye_el_domingo_pero_la_semana_no(mapa):
    # Lunes 5 de octubre a las 10:00 de Chile: "hoy" empezó el domingo a las 12:00 y la semana
    # nueva el lunes a la 01:00. Una partida en grupo del domingo a las 15:00 es de hoy, no de
    # esta semana.
    lunes_10 = ms(2026, 10, 5, 13, 0)
    domingo_15 = ms(2026, 10, 4, 18, 0)

    def partida(amigo, k, d, a):
        return grupal([{**p("dom", 0, k=k, d=d, a=a), "fecha": domingo_15}], "ana", "beto")[0]

    datos = {"ana": [partida("ana", 8, 2, 6)], "beto": [partida("beto", 2, 6, 3)]}
    destacados = calcular_destacados(datos, mapa, lunes_10)
    assert destacados["mejor_jugador_hoy"]["amigos"] == ["ana"]
    assert destacados["balance_hoy"]["partidas"] == 1
    for clave in ("mas_partidas", "mejor_jugador_semana", "peor_jugador_semana"):
        assert destacados[clave] is None


# --- Bloque "mes" -----------------------------------------------------------------------------


def test_mes_en_curso_desde_el_dia_1_a_la_01():
    mes = mes_a_mostrar(ms(2026, 10, 15, 15, 0))  # 15 de octubre
    assert (mes["anio"], mes["mes"], mes["nombre"], mes["cerrado"]) == (2026, 10, "octubre", False)
    assert mes["desde"] == ms(2026, 10, 1, 4, 0)  # 1 de octubre, 01:00 en Chile (UTC-3)
    assert mes["hasta"] == ms(2026, 11, 1, 4, 0)


def test_los_dias_1_a_3_se_muestra_el_mes_anterior_cerrado():
    mes = mes_a_mostrar(ms(2026, 11, 3, 23, 0))  # 3 de noviembre, 20:00 en Chile
    assert (mes["nombre"], mes["cerrado"]) == ("octubre", True)
    # Desde el día 4 a la 01:00, el mes en curso.
    mes = mes_a_mostrar(ms(2026, 11, 4, 4, 0))
    assert (mes["nombre"], mes["cerrado"]) == ("noviembre", False)


def test_el_dia_1_antes_de_la_01_sigue_siendo_el_mes_anterior():
    mes = mes_a_mostrar(ms(2026, 11, 1, 3, 30))  # 1 de noviembre, 00:30 en Chile
    assert (mes["nombre"], mes["cerrado"]) == ("octubre", False)


def test_octubre_de_2026_no_muestra_septiembre():
    mes = mes_a_mostrar(ms(2026, 10, 2, 15, 0))  # 2 de octubre
    assert (mes["nombre"], mes["cerrado"]) == ("octubre", False)


def test_enero_muestra_diciembre_del_anio_anterior():
    mes = mes_a_mostrar(ms(2027, 1, 2, 15, 0))
    assert (mes["anio"], mes["nombre"], mes["cerrado"]) == (2026, "diciembre", True)
    assert mes["hasta"] == ms(2027, 1, 1, 4, 0)


def test_bloque_del_mes_con_mejor_peor_y_balance(mapa):
    datos = {
        "ana": [
            hoy_en_grupo("g1", 10, 12, 1, 8),  # 1 de octubre a las 7:00: del mes, no de hoy
            hoy_en_grupo("g2", 2, 3, 6, 2, "derrota"),
        ],
        "otro": [hoy_en_grupo("g1", 10, 2, 9, 1), hoy_en_grupo("g2", 2, 5, 5, 5, "derrota")],
        # Del 30 de septiembre: no cuenta (el mes empieza el 1 de octubre a la 01:00).
        "beto": [hoy_en_grupo("sep", 30, 40, 0, 40, con=("beto", "ana"))],
    }
    destacados = calcular_destacados(datos, mapa, AHORA_MS)
    assert destacados["mes"]["nombre"] == "octubre"
    assert destacados["mejor_jugador_hoy"]["partida_id"] == "g2"
    assert destacados["mejor_jugador_mes"]["partida_id"] == "g1"
    assert destacados["mejor_jugador_mes"]["amigos"] == ["ana"]
    assert destacados["peor_jugador_mes"]["amigos"] == ["otro"]
    assert destacados["balance_mes"]["partidas"] == 2
    assert destacados["balance_mes"]["victorias"] == 1


def test_bloque_del_mes_cerrado_no_mezcla_el_mes_nuevo(mapa):
    tres_nov = ms(2026, 11, 3, 23, 0)
    octubre = ms(2026, 10, 20, 23, 0)
    noviembre = ms(2026, 11, 2, 23, 0)

    def en(fecha, id_p, k):
        return grupal([{**p(id_p, 0, k=k, d=1, a=1), "fecha": fecha}], "ana", "beto")[0]

    datos = {"ana": [en(octubre, "oct", 3), en(noviembre, "nov", 20)], "beto": []}
    destacados = calcular_destacados(datos, mapa, tres_nov)
    assert destacados["mes"]["cerrado"] is True
    assert destacados["mejor_jugador_mes"]["partida_id"] == "oct"
    assert destacados["balance_mes"]["partidas"] == 1


# --- Rankings de las tarjetas (tops) ------------------------------------------------------------


def test_top_de_mejor_y_peor_jugador_una_entrada_por_amigo(mapa):
    trio = ("ana", "beto", "carla")
    datos = {
        "ana": [
            hoy_en_grupo("g1", 3, 10, 2, 8, con=trio),
            hoy_en_grupo("g2", 2, 1, 8, 1, con=trio),
        ],
        "beto": [
            hoy_en_grupo("g1", 3, 4, 4, 4, con=trio),
            hoy_en_grupo("g2", 2, 6, 1, 6, con=trio),
        ],
        "carla": [hoy_en_grupo("g1", 3, 2, 6, 3, con=trio)],
    }
    tops = calcular_destacados(datos, mapa, AHORA_MS)["tops"]
    mejores = tops["mejor_jugador_hoy"]
    # La mejor partida de cada uno: beto 12/1 (12), ana 18/2 (9), carla 5/6 (0,83).
    assert [(e["amigos"][0], e["kda"]) for e in mejores] == [
        ("beto", 12.0),
        ("ana", 9.0),
        ("carla", 0.83),
    ]
    assert mejores[0] == calcular_destacados(datos, mapa, AHORA_MS)["mejor_jugador_hoy"]
    peores = tops["peor_jugador_hoy"]
    assert [e["amigos"][0] for e in peores] == ["ana", "carla", "beto"]


def test_top_de_records_y_partidas(mapa):
    juntos = ("ana", "beto")
    datos = {
        "ana": [
            hoy_en_grupo(f"a{i}", i, 5, 5, 5, r, con=juntos)
            for i, r in enumerate(["victoria", "victoria", "derrota", "victoria"], 1)
        ],
        "beto": [hoy_en_grupo("b1", 1, 5, 5, 5, "victoria", con=juntos)],
    }
    tops = calcular_destacados(datos, mapa, AHORA_MS)["tops"]
    assert [(f["amigos"][0], f["partidas"]) for f in tops["mas_partidas"]] == [
        ("ana", 4),
        ("beto", 1),
    ]
    # Mejor winrate: beto tiene 1 partida (mínimo 2): no aparece.
    assert [(f["amigos"][0], f["winrate"]) for f in tops["mejor_winrate"]] == [("ana", 75.0)]
    assert tops["balance_hoy"][0] == {
        "amigos": ["ana"],
        "partidas": 4,
        "victorias": 3,
        "derrotas": 1,
        "winrate": 75.0,
    }


def test_tops_vacios_sin_partidas_y_como_maximo_5(mapa):
    vacio = calcular_destacados({"a": []}, mapa, AHORA_MS)["tops"]
    assert all(lista == [] for lista in vacio.values())
    seis = [f"a{i}" for i in range(6)]
    datos = {s: [hoy_en_grupo("g1", 1, 5, 5, 5, con=tuple(seis))] for s in seis}
    assert len(calcular_destacados(datos, mapa, AHORA_MS)["tops"]["mejor_jugador_hoy"]) == 5


def test_peor_jugador_con_empate_desempata_por_menos_danio(mapa):
    # El caso real: tres 0/3/0 en la misma partida. Gana (como peor) el de menos daño.
    trio = ("big", "gral", "isk")

    def actuacion(danio):
        return {**hoy_en_grupo("g1", 1, 0, 3, 0, "derrota", con=trio), "danio": danio}

    datos = {"big": [actuacion(4059)], "gral": [actuacion(3618)], "isk": [actuacion(9175)]}
    destacados = calcular_destacados(datos, mapa, AHORA_MS)
    assert destacados["peor_jugador_hoy"]["amigos"] == ["gral"]
    assert [e["amigos"][0] for e in destacados["tops"]["peor_jugador_hoy"]] == [
        "gral",
        "big",
        "isk",
    ]


def test_mejor_jugador_con_empate_desempata_por_mas_danio(mapa):
    juntos = ("ana", "beto")
    datos = {
        "ana": [{**hoy_en_grupo("g1", 1, 5, 1, 5, con=juntos), "danio": 20_000}],
        "beto": [{**hoy_en_grupo("g1", 1, 5, 1, 5, con=juntos), "danio": 30_000}],
    }
    assert calcular_destacados(datos, mapa, AHORA_MS)["mejor_jugador_hoy"]["amigos"] == ["beto"]


def test_sin_danio_no_gana_el_desempate(mapa):
    juntos = ("ana", "beto")
    datos = {
        "ana": [{**hoy_en_grupo("g1", 1, 0, 3, 0, "derrota", con=juntos), "danio": None}],
        "beto": [{**hoy_en_grupo("g1", 1, 0, 3, 0, "derrota", con=juntos), "danio": 5000}],
    }
    assert calcular_destacados(datos, mapa, AHORA_MS)["peor_jugador_hoy"]["amigos"] == ["beto"]


def test_top_global_puede_repetir_al_mismo_amigo(mapa):
    juntos = ("ana", "beto")
    datos = {
        "ana": [hoy_en_grupo(f"a{i}", i, 0, 5 + i, 0, "derrota", con=juntos) for i in range(1, 5)],
        "beto": [hoy_en_grupo("b1", 1, 10, 1, 10, con=juntos)],
    }
    destacados = calcular_destacados(datos, mapa, AHORA_MS)
    globales = destacados["tops_global"]["peor_jugador_hoy"]
    assert [e["amigos"][0] for e in globales] == ["ana", "ana", "ana", "ana", "beto"]
    # Más muertes primero con el mismo KDA (0).
    assert [e["muertes"] for e in globales[:4]] == [9, 8, 7, 6]
    # Por jugador, en cambio, una entrada por amigo.
    assert [e["amigos"][0] for e in destacados["tops"]["peor_jugador_hoy"]] == ["ana", "beto"]
    assert globales[0] == destacados["peor_jugador_hoy"]
    assert set(destacados["tops_global"]) == {
        f"{t}_jugador_{p}" for t in ("mejor", "peor") for p in ("hoy", "semana", "mes")
    }


def test_anual_calcula_top20_global_top10_por_jugador_y_habilita_2026_en_2027(mapa):
    juntos = ("ana", "beto")
    ahora_2026 = ms(2026, 11, 29, 17, 0)
    partidas_ana = [
        {
            **hoy_en_grupo(f"p{i}", i, 10 + i, 1, 5, con=juntos),
            "fecha": ms(2026, 10, 5 + i % 20, 15, i),
        }
        for i in range(25)
    ]
    # Partida en solitario no debe contar
    solo_ana = {
        **hoy_en_grupo("solo", 1, 99, 0, 99, con=("ana",)),
        "fecha": ms(2026, 10, 10, 20, 0),
    }
    datos = {
        "ana": [*partidas_ana, solo_ana],
        "beto": [
            {
                **hoy_en_grupo("b1", 1, 1, 8, 1, "derrota", con=juntos),
                "fecha": ms(2026, 10, 5, 15, 0),
            }
        ],
    }

    destacados_2026 = calcular_destacados(datos, mapa, ahora_2026)
    anual_2026 = destacados_2026["anual"]
    assert anual_2026["anio_actual"] == 2026
    assert list(anual_2026["anios"]) == ["2026"]
    b2026 = anual_2026["anios"]["2026"]
    assert b2026["cerrado"] is False
    assert b2026["mejor_jugador_anio"]["asesinatos"] == 34  # 10 + 24 (la solo de 99 no entra)
    assert b2026["peor_jugador_anio"]["amigos"] == ["beto"]
    assert len(b2026["tops_global"]["mejor_jugador_anio"]) == 20
    assert len(b2026["tops_por_jugador"]["mejor_jugador_anio"]["ana"]) == 10
    assert len(b2026["tops_por_jugador"]["peor_jugador_anio"]["ana"]) == 10

    # El 1 de enero de 2027 en Chile (05:00 UTC = 02:00 CLST) se habilita 2026 cerrado junto a 2027
    ahora_2027 = ms(2027, 1, 1, 5, 0)
    anual_2027 = calcular_destacados(datos, mapa, ahora_2027)["anual"]
    assert anual_2027["anio_actual"] == 2027
    assert list(anual_2027["anios"]) == ["2027", "2026"]
    assert anual_2027["anios"]["2026"]["cerrado"] is True
    assert anual_2027["anios"]["2027"]["cerrado"] is False
    assert anual_2027["anios"]["2027"]["mejor_jugador_anio"] is None


def test_anual_campeon_maldito_modo_pve_y_ladron_kills(mapa):
    ahora_2026 = ms(2026, 11, 29, 17, 0)
    juntos = ("ana", "beto", "carlos")

    def m(id_p, cid, champ, res, k, d, a, kp, danio, cs=180, dur=1800):
        return {
            **hoy_en_grupo(id_p, 1, k, d, a, res, con=juntos),
            "fecha": ms(2026, 10, 10, 15, 0),
            "campeon_id": cid,
            "campeon": champ,
            "participacion": kp,
            "danio": danio,
            "cs": cs,
            "duracion": dur,
        }

    # Yasuo (157): 5 partidas en grupo con 1V-4D (20% WR) -> campeón maldito
    # Lux (99): 5 partidas en grupo con 4V-1D (80% WR)
    # Teemo (17): solo 2 partidas 0V-2D -> no cumple mínimo de 5 (ni respaldo)
    datos = {
        "ana": [
            m("a1", 157, "Yasuo", "derrota", 4, 6, 3, 25, 10_000, cs=240, dur=1800),
            m("a2", 157, "Yasuo", "derrota", 3, 5, 2, 20, 8_000, cs=220, dur=1800),
            m("a3", 157, "Yasuo", "derrota", 5, 7, 1, 30, 9_000, cs=230, dur=1800),
            m("a4", 99, "Lux", "victoria", 6, 2, 10, 22, 15_000, cs=210, dur=1800),
            m("a5", 99, "Lux", "victoria", 2, 3, 8, 28, 12_000, cs=200, dur=1800),
            m("a6", 17, "Teemo", "derrota", 0, 8, 0, None, 4_000),  # sin kp no rompe pve
        ],
        "beto": [
            m("b1", 157, "Yasuo", "derrota", 8, 4, 2, 65, 10_000, cs=150, dur=1800),
            m("b2", 157, "Yasuo", "victoria", 7, 2, 3, 60, 11_000, cs=160, dur=1800),
            m("b3", 99, "Lux", "victoria", 5, 1, 9, 70, 9_000, cs=140, dur=1800),
            m("b4", 99, "Lux", "victoria", 4, 2, 8, 62, 10_000, cs=150, dur=1800),
            m("b5", 99, "Lux", "derrota", 6, 4, 4, 58, 10_000, cs=155, dur=1800),
        ],
        # Carlos tiene < 10 kills en total (solo 5 kills en 5 partidas): queda fuera de KS
        "carlos": [
            m(f"c{i}", 17, "Teemo", "victoria", 1, 1, 10, 50, 5_000)
            if i == 0
            else m(f"c{i}", 99, "Lux", "victoria", 1, 1, 10, 50, 5_000)
            for i in range(5)
        ],
    }

    b2026 = calcular_destacados(datos, mapa, ahora_2026)["anual"]["anios"]["2026"]

    # Campeón maldito: Yasuo 20% WR (1V-4D)
    assert b2026["campeon_maldito_anio"]["campeon"] == "Yasuo"
    assert b2026["campeon_maldito_anio"]["winrate"] == 20.0
    assert b2026["campeon_maldito_anio"]["victorias"] == 1
    assert b2026["campeon_maldito_anio"]["derrotas"] == 4
    assert [c["campeon"] for c in b2026["ranking_campeones_malditos"]] == ["Yasuo", "Lux"]
    detalle_yasuo = b2026["campeon_maldito_anio"]["partidas_detalle"]
    assert len(detalle_yasuo) == 5
    # Ordenado de peor a mejor KDA (0.86 en a3 hasta 5.0 en b2) e incluye duración
    assert [p["kda"] for p in detalle_yasuo] == sorted(p["kda"] for p in detalle_yasuo)
    assert detalle_yasuo[0]["partida_id"] == "a3"
    assert detalle_yasuo[0]["duracion"] == 1800

    # Modo PvE: ana tiene 25.0% KP promedio vs carlos 50% vs beto 63%
    assert b2026["modo_pve_anio"]["amigos"] == ["ana"]
    assert b2026["modo_pve_anio"]["kp_promedio"] == 25.0
    assert b2026["modo_pve_anio"]["partidas"] == 5  # a6 tenía kp=None
    assert [r["amigos"][0] for r in b2026["ranking_modo_pve"]] == ["ana", "carlos", "beto"]

    # Ladrón de kills: beto (50.000 / 30 kills = 1667) gana a ana (58.000 / 20 kills = 2900)
    assert b2026["ladron_kills_anio"]["amigos"] == ["beto"]
    assert b2026["ladron_kills_anio"]["danio_por_kill"] == 1667
    assert b2026["ladron_kills_anio"]["campeones_ks"][0]["campeon"] == "Lux"
    assert b2026["ladron_kills_anio"]["campeones_ks"][0]["danio_por_kill"] == 1933
    assert [r["amigos"][0] for r in b2026["ranking_ladron_kills"]] == ["beto", "ana"]
    assert b2026["ranking_ladron_kills"][1]["campeones_ks"][0]["campeon"] == "Yasuo"


def test_anual_campeon_maldito_usa_respaldo_de_3_partidas_si_ninguno_llega_a_5(mapa):
    ahora_2026 = ms(2026, 11, 29, 17, 0)
    juntos = ("ana", "beto")
    datos = {
        "ana": [
            {
                **hoy_en_grupo(f"y{i}", i, 2, 6, 1, "derrota", con=juntos),
                "fecha": ms(2026, 10, 10 + i, 15, 0),
                "campeon_id": 157,
                "campeon": "Yasuo",
            }
            for i in range(3)
        ],
        "beto": [
            {
                **hoy_en_grupo(f"l{i}", i, 4, 2, 5, "victoria", con=juntos),
                "fecha": ms(2026, 10, 10 + i, 15, 0),
                "campeon_id": 99,
                "campeon": "Lux",
            }
            for i in range(3)
        ],
    }

    b2026 = calcular_destacados(datos, mapa, ahora_2026)["anual"]["anios"]["2026"]
    assert b2026["campeon_maldito_anio"]["campeon"] == "Yasuo"
    assert b2026["campeon_maldito_anio"]["partidas"] == 3
    # Con <5 partidas por jugador no hay ganador de PvE ni KS
    assert b2026["modo_pve_anio"] is None
    assert b2026["ladron_kills_anio"] is None


def test_campeones_ks_prioriza_minimo_5_partidas_y_respaldo_3(mapa):
    ahora_2026 = ms(2026, 11, 29, 17, 0)
    juntos = ("ana", "beto")

    def p(id_p, cid, champ, kills, danio):
        return {
            **hoy_en_grupo(id_p, 1, kills, 2, 4, "victoria", con=juntos),
            "fecha": ms(2026, 10, 10, 15, 0),
            "campeon_id": cid,
            "campeon": champ,
            "danio": danio,
        }

    # Ana tiene 5 partidas de Shaco (3.000 daño/kill) y 3 de Lux (1.000 daño/kill):
    # al existir un campeón con >= 5 partidas, no debe mezclarse con el de 3.
    # Beto solo tiene un campeón con 3 partidas (y 2 de otro): usa respaldo >= 3.
    datos = {
        "ana": [
            *[p(f"s{i}", 35, "Shaco", 2, 6_000) for i in range(5)],
            *[p(f"l{i}", 99, "Lux", 4, 4_000) for i in range(3)],
        ],
        "beto": [
            *[p(f"bl{i}", 99, "Lux", 4, 8_000) for i in range(3)],
            *[p(f"bs{i}", 35, "Shaco", 5, 5_000) for i in range(2)],
        ],
    }

    ranking = calcular_destacados(datos, mapa, ahora_2026)["anual"]["anios"]["2026"][
        "ranking_ladron_kills"
    ]
    por_slug = {r["amigos"][0]: r["campeones_ks"] for r in ranking}

    assert [c["campeon"] for c in por_slug["ana"]] == ["Shaco"]
    assert por_slug["ana"][0]["partidas"] == 5
    assert por_slug["ana"][0]["danio_por_kill"] == 3000

    assert [c["campeon"] for c in por_slug["beto"]] == ["Lux"]
    assert por_slug["beto"][0]["partidas"] == 3
    assert por_slug["beto"][0]["danio_por_kill"] == 2000


def test_campeon_menos_ks_se_incluye_cuando_supera_top_5(mapa):
    ahora_2026 = ms(2026, 11, 29, 17, 0)
    juntos = ("ana", "beto")

    def p(id_p, cid, champ, kills, danio):
        return {
            **hoy_en_grupo(id_p, 1, kills, 2, 4, "victoria", con=juntos),
            "fecha": ms(2026, 10, 10, 15, 0),
            "campeon_id": cid,
            "campeon": champ,
            "danio": danio,
        }

    # Ana juega 6 campeones con >=5 partidas y distinto daño/kill (1000..6000)
    champs = [
        (1, "ChampA", 1_000),
        (2, "ChampB", 2_000),
        (3, "ChampC", 3_000),
        (4, "ChampD", 4_000),
        (5, "ChampE", 5_000),
        (6, "ChampF", 6_000),
    ]
    datos = {
        "ana": [
            p(f"a-{cid}-{i}", cid, nombre, 1, dpk) for cid, nombre, dpk in champs for i in range(5)
        ],
        "beto": [p(f"b-{i}", 1, "ChampA", 2, 4_000) for i in range(5)],
    }

    ranking = calcular_destacados(datos, mapa, ahora_2026)["anual"]["anios"]["2026"][
        "ranking_ladron_kills"
    ]
    por_slug = {r["amigos"][0]: r for r in ranking}

    assert len(por_slug["ana"]["campeones_ks"]) == 5
    assert por_slug["ana"]["campeon_menos_ks"]["campeon"] == "ChampF"
    assert por_slug["ana"]["campeon_menos_ks"]["puesto"] == 6
    assert por_slug["ana"]["campeon_menos_ks"]["danio_por_kill"] == 6000
    assert por_slug["beto"]["campeon_menos_ks"] is None


def test_construir_detalles_destacados_incluye_partidas_con_modo(mapa):
    juntos = ("ana", "beto")
    base_hoy = hoy_en_grupo("p-hoy", 1, 12, 1, 8, "victoria", con=juntos)
    partida_hoy = {
        **base_hoy,
        "queue_id": 400,
        "participantes": [
            {
                **base_hoy["participantes"][0],
                "items": [3089, 3157],
                "hechizos": [4, 14],
                "runas": {"primarias": [8112], "secundarias": [8210]},
            },
            *base_hoy["participantes"][1:],
        ],
    }
    base_anual = hoy_en_grupo("p-antigua", 1, 0, 12, 1, "derrota", con=juntos)
    partida_anual = {
        **base_anual,
        "fecha": ms(2026, 4, 15, 20, 0),
        "queue_id": 420,
        "participantes": [
            {
                **base_anual["participantes"][0],
                "campeon_id": 266,
                "items": [6631],
                "hechizos": [4, 12],
                "runas": {"primarias": [8010], "secundarias": []},
            },
            *base_anual["participantes"][1:],
        ],
    }
    registros = {
        "ana": [partida_hoy, partida_anual],
        "beto": [
            hoy_en_grupo("p-hoy", 1, 4, 3, 10, "victoria", con=juntos),
            {
                **hoy_en_grupo("p-antigua", 1, 5, 4, 5, "derrota", con=juntos),
                "fecha": ms(2026, 4, 15, 20, 0),
            },
        ],
    }

    destacados = calcular_destacados(registros, mapa, AHORA_MS)
    indice = construir_detalles_destacados(destacados, registros, mapa)

    assert indice["version"] == 1
    assert "ana:p-hoy" in indice["partidas"]
    assert "ana:p-antigua" in indice["partidas"]
    assert indice["partidas"]["ana:p-antigua"]["modo"] == "Clasificatoria Solo/Dúo"
    assert indice["partidas"]["ana:p-antigua"]["categoria"] == "ranked"
    assert len(indice["partidas"]["ana:p-antigua"]["participantes"]) == 3

    usados = _elementos_usados([], [], destacados, None, None, indice)
    assert 6631 in usados["items"]
    assert 266 in usados["campeones"]
    assert 8010 in usados["runas"]
