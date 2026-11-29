"""Prueba de punta a punta con la API simulada: de las respuestas de Riot a lol.json."""

import json
from datetime import UTC, datetime, timedelta

import pytest
import responses
from conftest import (
    KEY_FALSA,
    cuenta,
    invocador,
    liga,
    nuevo_cliente,
    partida,
    partida_activa,
    puuid_de,
)

from lolsapo.__main__ import main
from lolsapo.config import Amigo
from lolsapo.recolector import SecretoEnSalida, ejecutar
from lolsapo.riot_api import URL_PLATAFORMA, URL_REGION, ErrorAutenticacion

AHORA = datetime(2026, 10, 1, 20, 0, tzinfo=UTC)
JOHN = Amigo("Johnadis", "LAS")
GATO = Amigo("Big Gato", "LAS")
P_JOHN = puuid_de("Johnadis")
P_GATO = puuid_de("Big Gato")


def simular_amigo(nombre, puuid, ids, *, jugando=None, ligas=(), tag="LAS"):
    from urllib.parse import quote

    responses.get(
        f"{URL_REGION}/riot/account/v1/accounts/by-riot-id/{quote(nombre, safe='')}/{tag}",
        json=cuenta(nombre, tag),
    )
    responses.get(
        f"{URL_PLATAFORMA}/lol/summoner/v4/summoners/by-puuid/{puuid}", json=invocador(puuid)
    )
    responses.get(f"{URL_PLATAFORMA}/lol/league/v4/entries/by-puuid/{puuid}", json=list(ligas))
    responses.get(
        f"{URL_PLATAFORMA}/lol/spectator/v5/active-games/by-summoner/{puuid}",
        json=jugando,
        status=200 if jugando else 404,
    )
    responses.get(f"{URL_REGION}/lol/match/v5/matches/by-puuid/{puuid}/ids", json=list(ids))


def simular_partida(id_partida, puuid, **kwargs):
    responses.get(
        f"{URL_REGION}/lol/match/v5/matches/{id_partida}", json=partida(id_partida, puuid, **kwargs)
    )
    responses.get(
        f"{URL_REGION}/lol/match/v5/matches/{id_partida}/timeline",
        json={
            "info": {
                "frames": [
                    {"participantFrames": {str(i): {"totalGold": 500} for i in range(1, 11)}}
                ]
            }
        },
    )


def llamadas_a(fragmento: str) -> int:
    return sum(
        fragmento in llamada.request.url and not llamada.request.url.endswith("/timeline")
        for llamada in responses.calls
    )


@responses.activate
def test_genera_lol_json_completo(cliente, mapa, tmp_path):
    simular_amigo(
        "Johnadis",
        P_JOHN,
        ["LA2_3", "LA2_2", "LA2_1"],
        jugando=partida_activa(P_JOHN, 450),
        ligas=[liga()],
    )
    simular_partida("LA2_3", P_JOHN, queue_id=420, win=True, fin=3_000)
    simular_partida("LA2_2", P_JOHN, queue_id=450, win=False, fin=2_000)
    simular_partida("LA2_1", P_JOHN, queue_id=2400, win=True, fin=1_000)

    salida_ruta = tmp_path / "salida" / "lol.json"
    ejecutar(cliente, KEY_FALSA, [JOHN], mapa, tmp_path / "datos", salida_ruta, ahora=AHORA)

    salida = json.loads(salida_ruta.read_text(encoding="utf-8"))
    assert salida["version"] == 1
    assert salida["actualizado"] == "2026-10-01T20:00:00Z"
    john = salida["amigos"][0]
    assert john["estado"] == "ok"
    assert john["perfil"] == {"icono": 29, "nivel": 150}
    assert john["rangos"]["solo"]["tier"] == "GOLD"
    assert john["jugando"]["modo"] == "ARAM"
    assert [p["id"] for p in john["partidas"]] == ["LA2_3", "LA2_2", "LA2_1"]
    assert john["partidas"][2]["modo"] == "ARAM Caos"
    assert john["estadisticas"]["total"]["victorias"] == 2
    assert john["estadisticas"]["por_categoria"]["aram"]["partidas"] == 2
    assert salida["ranking"][0]["slug"] == "johnadis-las"
    # El PUUID queda guardado en el registro local, no se publica en lol.json.
    registro = json.loads(
        (tmp_path / "datos" / "registro" / "johnadis-las.json").read_text("utf-8")
    )
    assert "puuid" not in registro
    assert P_JOHN not in json.dumps(registro)
    assert P_JOHN not in salida_ruta.read_text(encoding="utf-8")


@responses.activate
def test_incluye_data_dragon_solo_con_lo_usado(cliente, mapa, tmp_path):
    simular_amigo("Johnadis", P_JOHN, ["LA2_1"], jugando=partida_activa(P_JOHN, 450, 62))
    simular_partida("LA2_1", P_JOHN)
    ddragon = {
        "version": "16.19.1",
        "campeones": {str(i): {"id": f"C{i}", "nombre": f"C{i}"} for i in (1, 2, 62, 86, 103)},
        "hechizos": {
            "4": {"id": "SummonerFlash", "nombre": "Destello"},
            "3": {"id": "X", "nombre": "X"},
        },
        "items": {"3031": {"nombre": "Filo"}, "1001": {"nombre": "Botas"}},
        "runas": {"8112": {"nombre": "Electrocutar", "icono": "perk-images/a.png"}},
    }
    salida = ejecutar(
        cliente,
        KEY_FALSA,
        [JOHN],
        mapa,
        tmp_path,
        tmp_path / "lol.json",
        ahora=AHORA,
        ddragon=ddragon,
    )
    assert salida["ddragon"]["version"] == "16.19.1"
    assert set(salida["ddragon"]["campeones"]) == {"1", "2", "62", "86", "103"}  # catálogo completo
    assert set(salida["ddragon"]["hechizos"]) == {"4"}
    assert set(salida["ddragon"]["items"]) == {"3031"}
    assert set(salida["ddragon"]["runas"]) == {"8112"}


@responses.activate
def test_dos_amigos_en_la_misma_partida_en_vivo(cliente, mapa, tmp_path):
    en_vivo = partida_activa(P_JOHN, 450, 103, id_partida=99, companeros=(P_GATO,))
    simular_amigo("Johnadis", P_JOHN, [], jugando=en_vivo, ligas=[liga(tier="GOLD", rank="I")])
    simular_amigo("Big Gato", P_GATO, [], jugando=en_vivo)
    rival = "rival1".ljust(78, "r")
    en_racha = liga("RANKED_FLEX_SR", "SILVER", "III", 12, wins=3, losses=1)
    en_racha["hotStreak"] = True
    responses.get(f"{URL_PLATAFORMA}/lol/league/v4/entries/by-puuid/{rival}", json=[en_racha])
    maestrias = f"{URL_PLATAFORMA}/lol/champion-mastery/v4/champion-masteries/by-puuid"
    responses.get(
        f"{maestrias}/{P_JOHN}/by-champion/103",
        json={"championLevel": 7, "championPoints": 150000},
    )
    responses.get(f"{maestrias}/{P_GATO}/by-champion/86", status=404)  # nunca lo jugó
    responses.get(f"{maestrias}/{rival}/by-champion/62", status=503)  # falla: sin maestría

    salida = ejecutar(
        cliente, KEY_FALSA, [JOHN, GATO], mapa, tmp_path, tmp_path / "lol.json", ahora=AHORA
    )

    assert len(salida["en_vivo"]) == 1  # una sola partida, aunque haya dos amigos
    partida_vivo = salida["en_vivo"][0]
    assert partida_vivo["id"] == 99
    assert partida_vivo["modo"] == "ARAM"
    assert partida_vivo["amigos"] == ["big-gato-las", "johnadis-las"]
    azul, rojo = partida_vivo["equipos"]
    assert azul["equipo"] == 100
    assert [j["amigo"] for j in azul["jugadores"]] == ["johnadis-las", "big-gato-las"]
    streamer = rojo["jugadores"][1]
    assert streamer["nombre"] is None and streamer["amigo"] is None and streamer["rango"] is None
    # Rangos: el del amigo sale de sus datos; el del rival (solo Flex) se consulta una vez.
    assert azul["jugadores"][0]["rango"] == {
        "tier": "GOLD",
        "division": "I",
        "lp": 45,
        "victorias": 30,
        "derrotas": 25,
        "winrate": 54.5,
        "racha": False,
    }
    assert azul["jugadores"][1]["rango"] is None  # Big Gato sin rankeds
    assert rojo["jugadores"][0]["rango"]["tier"] == "SILVER"
    assert rojo["jugadores"][0]["rango"]["winrate"] == 75.0
    assert rojo["jugadores"][0]["rango"]["racha"] is True
    assert llamadas_a(f"/entries/by-puuid/{rival}") == 1
    # Maestría: con datos, nunca jugado (0) y no disponible (None). Streamer: sin llamada.
    assert azul["jugadores"][0]["maestria"] == {"nivel": 7, "puntos": 150000}
    assert azul["jugadores"][1]["maestria"] == {"nivel": 0, "puntos": 0}
    assert rojo["jugadores"][0]["maestria"] is None
    assert streamer["maestria"] is None
    assert azul["jugadores"][0]["hechizos"] == [4, 14]
    assert azul["jugadores"][0]["runas"] == {"principal": 8112, "secundaria": 8000}
    assert azul["bloqueos"] == [157] and rojo["bloqueos"] == [238]
    assert all("puuid" not in j for e in partida_vivo["equipos"] for j in e["jugadores"])
    assert [a["jugando"]["partida_id"] for a in salida["amigos"]] == [99, 99]


@responses.activate
def test_rango_y_maestria_en_vivo_se_piden_una_vez_por_partida(cliente, mapa, tmp_path):
    en_vivo = partida_activa(P_JOHN, 450, 103, id_partida=77)
    simular_amigo("Johnadis", P_JOHN, [], jugando=en_vivo)
    rival = "rival1".ljust(78, "r")
    url_rango = f"{URL_PLATAFORMA}/lol/league/v4/entries/by-puuid/{rival}"
    maestrias = f"{URL_PLATAFORMA}/lol/champion-mastery/v4/champion-masteries/by-puuid"
    responses.get(url_rango, json=[liga()])
    responses.get(
        f"{maestrias}/{P_JOHN}/by-champion/103", json={"championLevel": 5, "championPoints": 9}
    )
    # La maestría del rival falla la primera vez: no se guarda y se reintenta.
    responses.get(f"{maestrias}/{rival}/by-champion/62", status=503)

    def correr():
        return ejecutar(
            cliente, KEY_FALSA, [JOHN], mapa, tmp_path, tmp_path / "lol.json", ahora=AHORA
        )

    correr()
    assert llamadas_a("/entries/by-puuid/") == 2  # Johnadis (amigo) + rival
    responses.calls.reset()
    responses.replace(
        responses.GET,
        f"{maestrias}/{rival}/by-champion/62",
        json={"championLevel": 3, "championPoints": 1},
    )

    salida = correr()

    assert llamadas_a(url_rango) == 0  # rango del rival desde el caché
    assert llamadas_a(f"{maestrias}/{P_JOHN}/") == 0  # maestría guardada
    assert llamadas_a(f"{maestrias}/{rival}/") == 1  # la que falló se reintenta
    rojo = salida["en_vivo"][0]["equipos"][1]
    assert rojo["jugadores"][0]["maestria"] == {"nivel": 3, "puntos": 1}
    texto_cache = (tmp_path / "en_vivo_cache.json").read_text(encoding="utf-8")
    cache = json.loads(texto_cache)
    assert list(cache) == ["77"]
    # El caché se publica en la rama de datos: guarda huellas, nunca PUUID.
    assert P_JOHN not in texto_cache and rival not in texto_cache

    # La partida terminó: el caché queda vacío.
    responses.replace(
        responses.GET,
        f"{URL_PLATAFORMA}/lol/spectator/v5/active-games/by-summoner/{P_JOHN}",
        status=404,
    )
    correr()
    assert json.loads((tmp_path / "en_vivo_cache.json").read_text(encoding="utf-8")) == {}


@responses.activate
def test_partida_en_vivo_detecta_premades_enemigas(cliente, mapa, tmp_path):
    en_vivo = partida_activa(P_JOHN, 450, 103, id_partida=88)
    r1 = "rival1".ljust(78, "r")
    r2 = "rival2".ljust(78, "r")
    en_vivo["participants"].append(
        {
            "puuid": r2,
            "championId": 81,
            "teamId": 200,
            "riotId": "Rival2#LAS",
            "spell1Id": 4,
            "spell2Id": 14,
            "perks": {"perkIds": [8000], "perkStyle": 8000, "perkSubStyle": 8100},
        }
    )
    simular_amigo("Johnadis", P_JOHN, [], jugando=en_vivo)
    # Los rivales 1 y 2 comparten el ID de partida "LA2_COMPARTIDA" en sus últimas partidas
    responses.get(
        f"{URL_REGION}/lol/match/v5/matches/by-puuid/{r1}/ids",
        json=["LA2_COMPARTIDA", "LA2_11"],
    )
    responses.get(
        f"{URL_REGION}/lol/match/v5/matches/by-puuid/{r2}/ids",
        json=["LA2_COMPARTIDA", "LA2_22"],
    )

    salida = ejecutar(
        cliente, KEY_FALSA, [JOHN], mapa, tmp_path, tmp_path / "lol.json", ahora=AHORA
    )
    rojo = salida["en_vivo"][0]["equipos"][1]
    # R1 (índice 0) y R2 (índice 2) tienen asignado el mismo identificador de grupo premade
    assert rojo["jugadores"][0]["premade"] is not None
    assert rojo["jugadores"][0]["premade"] == rojo["jugadores"][2]["premade"]
    assert rojo["jugadores"][0]["premade_partidas"] == 1


@responses.activate
def test_partida_en_vivo_detecta_premade_mixta_amigo_y_externo(cliente, mapa, tmp_path):
    en_vivo = partida_activa(P_JOHN, 450, 103, id_partida=90)
    # Aliado externo en el equipo azul (100) junto a Johnadis
    externo = "externo1".ljust(78, "e")
    en_vivo["participants"].append(
        {
            "puuid": externo,
            "championId": 222,
            "teamId": 100,
            "riotId": "InuPark#LAS",
            "spell1Id": 4,
            "spell2Id": 7,
            "perks": {"perkIds": [8000], "perkStyle": 8000, "perkSubStyle": 8100},
        }
    )
    simular_amigo("Johnadis", P_JOHN, ["LA2_10", "LA2_9", "LA2_8"], jugando=en_vivo)
    simular_partida("LA2_10", P_JOHN)
    simular_partida("LA2_9", P_JOHN)
    simular_partida("LA2_8", P_JOHN)
    # Johnadis y el externo comparten 2 partidas de las últimas 3
    responses.get(
        f"{URL_REGION}/lol/match/v5/matches/by-puuid/{externo}/ids",
        json=["LA2_10", "LA2_9", "LA2_99"],
    )

    salida = ejecutar(
        cliente, KEY_FALSA, [JOHN], mapa, tmp_path, tmp_path / "lol.json", ahora=AHORA
    )
    azul = salida["en_vivo"][0]["equipos"][0]
    p_john = next(j for j in azul["jugadores"] if j["amigo"] == "johnadis-las")
    p_ext = next(j for j in azul["jugadores"] if j["nombre"] == "InuPark#LAS")

    assert p_john["premade"] is not None
    assert p_john["premade"] == p_ext["premade"]
    assert p_john["premade_partidas"] == 2
    assert p_ext["premade_partidas"] == 2


@responses.activate
def test_partida_en_vivo_premade_por_recientes_sin_match_v5(cliente, mapa, tmp_path):
    from lolsapo.recolector import _huella

    # Simular una partida activa (id=101) donde Johnadis y un externo juegan juntos
    en_vivo = partida_activa(P_JOHN, 2400, 103, id_partida=101)  # queue 2400 (ARAM Caos)
    externo = "externo_caos".ljust(78, "c")
    en_vivo["participants"].append(
        {
            "puuid": externo,
            "championId": 222,
            "teamId": 100,
            "riotId": "InuPark#LAS",
            "spell1Id": 4,
            "spell2Id": 7,
            "perks": {"perkIds": [8000], "perkStyle": 8000, "perkSubStyle": 8100},
        }
    )
    simular_amigo("Johnadis", P_JOHN, ["LA2_10"], jugando=en_vivo)
    simular_partida("LA2_10", P_JOHN)

    # Match-v5 no devuelve ninguna partida compartida (típico de ARAM Caos)
    responses.get(
        f"{URL_REGION}/lol/match/v5/matches/by-puuid/{externo}/ids",
        json=["LA2_88", "LA2_77"],
    )

    # En recientes_en_vivo.json dejamos una partida previa (id=100) donde ambos fueron equipo 100
    ruta_recientes = tmp_path / "recientes_en_vivo.json"
    ruta_recientes.write_text(
        json.dumps(
            [
                {
                    "id": 100,
                    "inicio": 1000,
                    "equipos": {
                        "100": [_huella(P_JOHN), _huella(externo)],
                        "200": ["a" * 32],
                    },
                }
            ]
        ),
        encoding="utf-8",
    )

    salida = ejecutar(
        cliente, KEY_FALSA, [JOHN], mapa, tmp_path, tmp_path / "lol.json", ahora=AHORA
    )
    azul = salida["en_vivo"][0]["equipos"][0]
    p_john = next(j for j in azul["jugadores"] if j["amigo"] == "johnadis-las")
    p_ext = next(j for j in azul["jugadores"] if j["nombre"] == "InuPark#LAS")

    assert p_john["premade"] is not None
    assert p_john["premade"] == p_ext["premade"]
    assert p_john["premade_partidas"] == 1
    assert p_ext["premade_partidas"] == 1

    # Verificar que recientes_en_vivo.json conserva ambas partidas
    recientes_actualizados = json.loads(ruta_recientes.read_text(encoding="utf-8"))
    ids_recientes = [r["id"] for r in recientes_actualizados]
    assert 101 in ids_recientes
    assert 100 in ids_recientes


@responses.activate
def test_partida_en_vivo_rivales_en_partida_previa_no_son_premade(cliente, mapa, tmp_path):
    from lolsapo.recolector import _huella

    en_vivo = partida_activa(P_JOHN, 450, 103, id_partida=102)
    externo = "rival_previo".ljust(78, "r")
    en_vivo["participants"].append(
        {
            "puuid": externo,
            "championId": 222,
            "teamId": 100,
            "riotId": "ExRival#LAS",
            "spell1Id": 4,
            "spell2Id": 7,
            "perks": {"perkIds": [8000], "perkStyle": 8000, "perkSubStyle": 8100},
        }
    )
    simular_amigo("Johnadis", P_JOHN, ["LA2_10"], jugando=en_vivo)
    simular_partida("LA2_10", P_JOHN)
    responses.get(
        f"{URL_REGION}/lol/match/v5/matches/by-puuid/{externo}/ids",
        json=["LA2_88"],
    )

    # En la partida previa estaban en equipos DISTINTOS (Johnadis en 100, ExRival en 200)
    ruta_recientes = tmp_path / "recientes_en_vivo.json"
    ruta_recientes.write_text(
        json.dumps(
            [
                {
                    "id": 99,
                    "inicio": 900,
                    "equipos": {
                        "100": [_huella(P_JOHN)],
                        "200": [_huella(externo)],
                    },
                }
            ]
        ),
        encoding="utf-8",
    )

    salida = ejecutar(
        cliente, KEY_FALSA, [JOHN], mapa, tmp_path, tmp_path / "lol.json", ahora=AHORA
    )
    azul = salida["en_vivo"][0]["equipos"][0]
    p_john = next(j for j in azul["jugadores"] if j["amigo"] == "johnadis-las")
    p_ext = next(j for j in azul["jugadores"] if j["nombre"] == "ExRival#LAS")

    # Al haber sido rivales en la partida previa, no son premade
    assert p_john["premade"] is None
    assert p_ext["premade"] is None


def test_cache_en_vivo_con_contenido_danado_se_descarta(tmp_path):
    from lolsapo.recolector import _leer_cache_en_vivo

    ruta = tmp_path / "en_vivo_cache.json"
    bueno = {"tier": "GOLD", "division": "I", "lp": 5, "victorias": 1, "derrotas": 2}
    ruta.write_text(
        json.dumps(
            {
                "1": {
                    "rangos": {
                        "ok": bueno,
                        "sin_rango": None,
                        "sin_lp": {"tier": "GOLD", "division": "I"},
                        "lista": ["GOLD"],
                        "tier_raro": {**bueno, "tier": "<b>x</b>"},
                    },
                    "maestrias": {
                        "ok:1": {"nivel": 7, "puntos": 10},
                        "html:1": "<b>hola</b>",
                        "neg:1": {"nivel": -1, "puntos": 0},
                    },
                },
                "2": "no es objeto",
            }
        ),
        encoding="utf-8",
    )
    assert _leer_cache_en_vivo(ruta) == {"1": {"rangos": {}, "maestrias": {}}}  # claves no-huella
    h = "a" * 32
    ruta.write_text(
        json.dumps(
            {
                "1": {
                    "rangos": {h: bueno, "b" * 32: None, "c" * 32: ["GOLD"], "x" * 78: bueno},
                    "maestrias": {f"{h}:1": {"nivel": 7, "puntos": 10}, f"{h}:2": "<b>hola</b>"},
                }
            }
        ),
        encoding="utf-8",
    )
    assert _leer_cache_en_vivo(ruta) == {
        "1": {
            "rangos": {h: bueno, "b" * 32: None},
            "maestrias": {f"{h}:1": {"nivel": 7, "puntos": 10}},
        }
    }
    assert _leer_cache_en_vivo(tmp_path) == {}  # es un directorio: OSError -> vacío


@responses.activate
def test_partidas_marcan_a_los_amigos_y_no_publican_puuid(cliente, mapa, tmp_path):
    simular_amigo("Johnadis", P_JOHN, ["LA2_1"])
    simular_amigo("Big Gato", P_GATO, [])
    simular_partida("LA2_1", P_JOHN, companeros=(P_GATO,))

    salida = ejecutar(
        cliente, KEY_FALSA, [JOHN, GATO], mapa, tmp_path, tmp_path / "lol.json", ahora=AHORA
    )

    participantes = salida["amigos"][0]["partidas"][0]["participantes"]
    assert [p["amigo"] for p in participantes] == ["johnadis-las", None, "big-gato-las", None, None]
    assert all("puuid" not in p for p in participantes)
    texto = (tmp_path / "lol.json").read_text(encoding="utf-8")
    for puuid in (P_JOHN, P_GATO, "aliado".ljust(78, "a"), "rival1".ljust(78, "r")):
        assert puuid not in texto
    # El registro tampoco guarda PUUID: se publica en la rama de datos del repo público.
    registro = (tmp_path / "registro" / "johnadis-las.json").read_text(encoding="utf-8")
    for puuid in (P_JOHN, P_GATO, "aliado".ljust(78, "a"), "rival1".ljust(78, "r")):
        assert puuid not in registro
    assert '"amigo": "big-gato-las"' in registro


@responses.activate
def test_segunda_ejecucion_solo_descarga_partidas_nuevas(cliente, mapa, tmp_path, dormir):
    simular_amigo("Johnadis", P_JOHN, ["LA2_2", "LA2_1"])
    simular_partida("LA2_2", P_JOHN, fin=2_000)
    simular_partida("LA2_1", P_JOHN, fin=1_000)
    ejecutar(cliente, KEY_FALSA, [JOHN], mapa, tmp_path, tmp_path / "lol.json", ahora=AHORA)
    assert llamadas_a("/matches/LA2_") == 2

    responses.calls.reset()
    responses.replace(
        responses.GET,
        f"{URL_REGION}/lol/match/v5/matches/by-puuid/{P_JOHN}/ids",
        json=["LA2_3", "LA2_2", "LA2_1"],
    )
    simular_partida("LA2_3", P_JOHN, fin=3_000)
    salida = ejecutar(
        nuevo_cliente(dormir), KEY_FALSA, [JOHN], mapa, tmp_path, tmp_path / "lol.json", ahora=AHORA
    )

    assert llamadas_a("/matches/LA2_") == 1  # solo LA2_3
    assert llamadas_a("/by-riot-id/") == 1  # el PUUID se pide en cada ejecución (no se guarda)
    assert salida["amigos"][0]["estadisticas"]["total"]["partidas"] == 3


@responses.activate
def test_un_amigo_con_error_no_rompe_a_los_demas(cliente, mapa, tmp_path):
    simular_amigo("Johnadis", P_JOHN, [])
    responses.get(f"{URL_REGION}/riot/account/v1/accounts/by-riot-id/Big%20Gato/LAS", status=404)

    salida = ejecutar(
        cliente, KEY_FALSA, [JOHN, GATO], mapa, tmp_path, tmp_path / "lol.json", ahora=AHORA
    )

    estados = {a["riot_id"]: a["estado"] for a in salida["amigos"]}
    assert estados == {"Johnadis#LAS": "ok", "Big Gato#LAS": "error"}
    gato = salida["amigos"][1]
    assert gato["error"] and gato["perfil"] is None and gato["partidas"] == []
    assert gato["estadisticas"]["total"]["partidas"] == 0


@responses.activate
def test_con_error_se_muestran_los_ultimos_datos_conocidos(cliente, mapa, tmp_path):
    simular_amigo("Johnadis", P_JOHN, ["LA2_1"])
    simular_partida("LA2_1", P_JOHN)
    ejecutar(cliente, KEY_FALSA, [JOHN], mapa, tmp_path, tmp_path / "lol.json", ahora=AHORA)

    responses.replace(
        responses.GET, f"{URL_PLATAFORMA}/lol/summoner/v4/summoners/by-puuid/{P_JOHN}", status=503
    )
    salida = ejecutar(
        cliente, KEY_FALSA, [JOHN], mapa, tmp_path, tmp_path / "lol.json", ahora=AHORA
    )

    john = salida["amigos"][0]
    assert john["estado"] == "error"
    assert john["perfil"] == {"icono": 29, "nivel": 150}
    assert len(john["partidas"]) == 1


@responses.activate
def test_un_puuid_en_el_registro_bloquea_su_escritura(cliente, mapa, tmp_path, monkeypatch):
    simular_amigo("Johnadis", P_JOHN, ["LA2_1"])
    simular_partida("LA2_1", P_JOHN)
    # Simula un error futuro: alguien olvida anonimizar a los participantes.
    monkeypatch.setattr("lolsapo.recolector.anonimizar_participantes", lambda p, _: p)
    with pytest.raises(SecretoEnSalida, match="registro"):
        ejecutar(cliente, KEY_FALSA, [JOHN], mapa, tmp_path, tmp_path / "lol.json", ahora=AHORA)
    assert not (tmp_path / "registro" / "johnadis-las.json").exists()


@responses.activate
def test_registro_v2_con_puuid_se_migra_sin_puuid(cliente, mapa, tmp_path):
    ruta = tmp_path / "registro" / "johnadis-las.json"
    ruta.parent.mkdir(parents=True)
    partida_v2 = {
        "id": "LA2_1",
        "fecha": 1,
        "queue_id": 420,
        "resultado": "victoria",
        "campeon": "Ahri",
        "campeon_id": 103,
        "danio": 15_000,
        "participantes": [
            {
                "puuid": P_JOHN,
                "campeon_id": 103,
                "equipo": 100,
                "nombre": "Yo#LAS",
                "items": [0] * 7,
            },
            {
                "puuid": P_GATO,
                "campeon_id": 86,
                "equipo": 100,
                "nombre": "Gato#LAS",
                "items": [0] * 7,
            },
            {"puuid": None, "campeon_id": 1, "equipo": 200, "nombre": None, "items": [0] * 7},
        ],
        "curva_oro": [0, 100],
    }
    ruta.write_text(
        json.dumps(
            {
                "version": 2,
                "riot_id": "Johnadis#LAS",
                "puuid": P_JOHN,
                "seguimiento_desde": 0,
                "perfil": None,
                "rangos": None,
                "partidas": {"LA2_1": partida_v2},
            }
        ),
        encoding="utf-8",
    )
    simular_amigo("Johnadis", P_JOHN, ["LA2_1"])
    simular_amigo("Big Gato", P_GATO, [])

    salida = ejecutar(
        cliente, KEY_FALSA, [JOHN, GATO], mapa, tmp_path, tmp_path / "lol.json", ahora=AHORA
    )

    guardado = ruta.read_text(encoding="utf-8")
    assert P_JOHN not in guardado and P_GATO not in guardado
    registro = json.loads(guardado)
    assert registro["version"] == 3 and "puuid" not in registro
    assert [p["amigo"] for p in registro["partidas"]["LA2_1"]["participantes"]] == [
        "johnadis-las",
        "big-gato-las",
        None,
    ]
    assert llamadas_a("/matches/LA2_") == 0  # la partida ya estaba completa
    assert salida["amigos"][0]["partidas"][0]["participantes"][1]["amigo"] == "big-gato-las"


@responses.activate
def test_partida_con_datos_invalidos_se_omite(cliente, mapa, tmp_path):
    simular_amigo("Johnadis", P_JOHN, ["LA2_2", "LA2_1"])
    simular_partida("LA2_2", P_JOHN)
    rota = partida("LA2_1", P_JOHN, campeon="<img onerror=x>")
    responses.get(f"{URL_REGION}/lol/match/v5/matches/LA2_1", json=rota)

    salida = ejecutar(
        cliente, KEY_FALSA, [JOHN], mapa, tmp_path, tmp_path / "lol.json", ahora=AHORA
    )

    assert [p["id"] for p in salida["amigos"][0]["partidas"]] == ["LA2_2"]


@responses.activate
def test_key_rechazada_detiene_todo_sin_escribir_salida(cliente, mapa, tmp_path):
    responses.get(f"{URL_REGION}/riot/account/v1/accounts/by-riot-id/Johnadis/LAS", status=401)
    with pytest.raises(ErrorAutenticacion):
        ejecutar(cliente, KEY_FALSA, [JOHN], mapa, tmp_path, tmp_path / "lol.json", ahora=AHORA)
    assert not (tmp_path / "lol.json").exists()


@responses.activate
def test_la_key_nunca_llega_a_la_salida(cliente, mapa, tmp_path):
    simular_amigo("Johnadis", P_JOHN, ["LA2_1"])
    simular_partida("LA2_1", P_JOHN)
    ejecutar(
        cliente, KEY_FALSA, [JOHN], mapa, tmp_path / "datos", tmp_path / "lol.json", ahora=AHORA
    )

    for archivo in tmp_path.rglob("*.json"):
        assert KEY_FALSA not in archivo.read_text(encoding="utf-8"), archivo


@responses.activate
def test_si_la_key_aparece_en_los_datos_no_se_escribe_nada(cliente, mapa, tmp_path, monkeypatch):
    simular_amigo("Johnadis", P_JOHN, [])
    monkeypatch.setattr("lolsapo.recolector.calcular_ranking", lambda _: [{"x": KEY_FALSA}])
    with pytest.raises(SecretoEnSalida):
        ejecutar(cliente, KEY_FALSA, [JOHN], mapa, tmp_path, tmp_path / "lol.json", ahora=AHORA)
    assert not (tmp_path / "lol.json").exists()


@responses.activate
def test_ids_invalidos_marcan_error_solo_a_ese_amigo(cliente, mapa, tmp_path):
    simular_amigo("Johnadis", P_JOHN, ["LA2_1", None])
    simular_amigo("Big Gato", P_GATO, [])
    salida = ejecutar(
        cliente, KEY_FALSA, [JOHN, GATO], mapa, tmp_path, tmp_path / "lol.json", ahora=AHORA
    )
    assert [a["estado"] for a in salida["amigos"]] == ["error", "ok"]
    assert llamadas_a("/matches/LA2_") == 0


@responses.activate
def test_respuesta_con_forma_inesperada_no_rompe_la_ejecucion(cliente, mapa, tmp_path):
    simular_amigo("Johnadis", P_JOHN, [])
    responses.replace(
        responses.GET,
        f"{URL_PLATAFORMA}/lol/summoner/v4/summoners/by-puuid/{P_JOHN}",
        json=["no", "es", "un", "objeto"],
    )
    salida = ejecutar(
        cliente, KEY_FALSA, [JOHN], mapa, tmp_path, tmp_path / "lol.json", ahora=AHORA
    )
    assert salida["amigos"][0]["estado"] == "error"


@responses.activate
def test_registro_danado_marca_error_y_no_se_pisa(cliente, mapa, tmp_path):
    ruta = tmp_path / "registro" / "johnadis-las.json"
    ruta.parent.mkdir(parents=True)
    ruta.write_text("{roto", encoding="utf-8")
    simular_amigo("Big Gato", P_GATO, [])

    salida = ejecutar(
        cliente, KEY_FALSA, [JOHN, GATO], mapa, tmp_path, tmp_path / "lol.json", ahora=AHORA
    )

    assert [a["estado"] for a in salida["amigos"]] == ["error", "ok"]
    assert ruta.read_text(encoding="utf-8") == "{roto"
    assert llamadas_a(f"/summoners/by-puuid/{P_JOHN}") == 0


@responses.activate
def test_cualquier_key_de_riot_en_la_salida_bloquea_la_escritura(
    cliente, mapa, tmp_path, monkeypatch
):
    otra_key = "rgapi-" + "-".join(["1" * 8, "2" * 4, "3" * 4, "4" * 4, "5" * 12])
    simular_amigo("Johnadis", P_JOHN, [])
    monkeypatch.setattr("lolsapo.recolector.calcular_ranking", lambda _: [{"x": otra_key}])
    with pytest.raises(SecretoEnSalida):
        ejecutar(cliente, KEY_FALSA, [JOHN], mapa, tmp_path, tmp_path / "lol.json", ahora=AHORA)
    assert not (tmp_path / "lol.json").exists()


@responses.activate
def test_un_puuid_en_la_salida_bloquea_la_escritura(cliente, mapa, tmp_path, monkeypatch):
    simular_amigo("Johnadis", P_JOHN, [])
    monkeypatch.setattr("lolsapo.recolector.calcular_ranking", lambda _: [{"x": P_JOHN}])
    with pytest.raises(SecretoEnSalida, match="PUUID"):
        ejecutar(cliente, KEY_FALSA, [JOHN], mapa, tmp_path, tmp_path / "lol.json", ahora=AHORA)
    assert not (tmp_path / "lol.json").exists()


def test_main_sin_key_termina_con_error_de_configuracion(monkeypatch, tmp_path, caplog):
    monkeypatch.setenv("RIOT_API_KEY", "")
    monkeypatch.setattr("lolsapo.__main__.RUTA_ENV", tmp_path / "no-existe.env")
    assert main(["--datos", str(tmp_path), "--salida", str(tmp_path / "lol.json")]) == 1
    assert "Falta RIOT_API_KEY" in caplog.text


@pytest.mark.parametrize("minutos", ["0", "1", "61", "x"])
def test_main_rechaza_cada_fuera_de_rango(minutos):
    with pytest.raises(SystemExit):
        main(["--cada", minutos])


def test_main_cada_repite_hasta_ctrl_c(monkeypatch):
    llamadas = []
    monkeypatch.setattr("lolsapo.__main__._una_vez", lambda args, log: llamadas.append(1) or 0)
    esperas = []

    def dormir(segundos):
        esperas.append(segundos)
        if len(esperas) == 3:
            raise KeyboardInterrupt

    assert main(["--cada", "3"], dormir=dormir) == 0
    assert len(llamadas) == 3
    assert esperas == [180, 180, 180]


def test_main_cada_se_detiene_si_la_key_es_rechazada(monkeypatch):
    monkeypatch.setattr("lolsapo.__main__._una_vez", lambda args, log: 2)
    esperas = []
    assert main(["--cada", "3"], dormir=esperas.append) == 2
    assert esperas == []


def test_main_rechaza_cantidad_fuera_de_rango():
    with pytest.raises(SystemExit):
        main(["--cantidad", "500"])


@responses.activate
def test_ultima_conexion_guarda_actividad_en_vivo_de_aram_caos(cliente, mapa, tmp_path):
    # Simula que Johnadis está jugando ARAM Caos (queue 2400) sin partidas nuevas en Match-v5
    en_vivo = partida_activa(P_JOHN, 2400, 103, id_partida=202)
    # Quitar rivales sin mock para evitar reintentos HTTP de 503/ConnectionError
    en_vivo["participants"] = [p for p in en_vivo["participants"] if p.get("puuid") == P_JOHN]
    simular_amigo("Johnadis", P_JOHN, [], jugando=en_vivo)
    responses.get(
        f"{URL_PLATAFORMA}/lol/champion-mastery/v4/champion-masteries/by-puuid/{P_JOHN}/by-champion/103",
        json={"championLevel": 5, "championPoints": 1000},
    )

    salida_en_vivo = ejecutar(
        cliente, KEY_FALSA, [JOHN], mapa, tmp_path, tmp_path / "lol.json", ahora=AHORA
    )
    ahora_ms = int(AHORA.timestamp() * 1000)
    assert salida_en_vivo["amigos"][0]["ultima_conexion"] == ahora_ms

    # Al terminar el ARAM Caos (sin historial en Match-v5), conserva esa última conexión
    responses.reset()
    simular_amigo("Johnadis", P_JOHN, [], jugando=None)
    despues = AHORA + timedelta(minutes=20)
    salida_despues = ejecutar(
        cliente, KEY_FALSA, [JOHN], mapa, tmp_path, tmp_path / "lol.json", ahora=despues
    )
    assert salida_despues["amigos"][0]["jugando"] is None
    assert salida_despues["amigos"][0]["ultima_conexion"] == ahora_ms
