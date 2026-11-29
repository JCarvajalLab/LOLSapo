import json

import pytest
import requests
import responses

from lolsapo import ddragon
from lolsapo.validacion import DatoInvalido

URL_VERSIONES = f"{ddragon.URL_DDRAGON}/api/versions.json"


def url_datos(version: str, archivo: str) -> str:
    return f"{ddragon.URL_DDRAGON}/cdn/{version}/data/es_MX/{archivo}"


CAMPEONES = {
    "data": {
        "Ahri": {"id": "Ahri", "key": "103", "name": "Ahri"},
        "MonkeyKing": {"id": "MonkeyKing", "key": "62", "name": "Wukong"},
        "KSante": {"id": "KSante", "key": "897", "name": "K'Sante"},
    }
}
HECHIZOS = {"data": {"SummonerFlash": {"id": "SummonerFlash", "key": "4", "name": "Destello"}}}
ITEMS = {"data": {"3031": {"name": "Filo del Infinito"}, "3006": {"name": "Grebas"}}}
RUNAS = [
    {
        "id": 8100,
        "key": "Domination",
        "icon": "perk-images/Styles/7200_Domination.png",
        "name": "Dominación",
        "slots": [
            {
                "runes": [
                    {
                        "id": 8112,
                        "icon": "perk-images/Styles/Domination/Electrocute/Electrocute.png",
                        "name": "Electrocutar",
                    }
                ]
            }
        ],
    }
]


def simular_ddragon(version="16.19.1", *, meraki_ok=True):
    responses.get(URL_VERSIONES, json=[version, "16.18.1"])
    responses.get(url_datos(version, "champion.json"), json=CAMPEONES)
    responses.get(url_datos(version, "summoner.json"), json=HECHIZOS)
    responses.get(url_datos(version, "item.json"), json=ITEMS)
    responses.get(url_datos(version, "runesReforged.json"), json=RUNAS)
    if meraki_ok:
        responses.get(
            ddragon.URL_ROLES_MERAKI,
            json={
                "data": {
                    "103": {"MIDDLE": {"playRate": 85.0}, "UTILITY": {"playRate": 2.0}},
                    "62": {"JUNGLE": {"playRate": 50.0}, "TOP": {"playRate": 20.0}},
                }
            },
        )
        responses.get(
            ddragon.URL_CAMPEONES_MERAKI,
            json={
                "Ahri": {"id": 103, "positions": ["MIDDLE"]},
                "KSante": {"id": 897, "positions": ["TOP", "SUPPORT"]},
            },
        )
    else:
        responses.get(ddragon.URL_ROLES_MERAKI, status=503)
        responses.get(ddragon.URL_CAMPEONES_MERAKI, status=503)


def test_validar_campeones_usa_la_key_numerica():
    assert ddragon.validar_campeones(CAMPEONES) == {
        "103": {"id": "Ahri", "nombre": "Ahri"},
        "62": {"id": "MonkeyKing", "nombre": "Wukong"},
        "897": {"id": "KSante", "nombre": "K'Sante"},
    }


@pytest.mark.parametrize(
    "campeon",
    [
        {"id": "../x", "key": "1", "name": "X"},
        {"id": "Ahri", "key": "abc", "name": "X"},
        {"id": "Ahri", "key": "-1", "name": "X"},
        {"id": "Ahri", "key": "103", "name": ""},
    ],
)
def test_validar_campeones_invalidos(campeon):
    with pytest.raises(DatoInvalido):
        ddragon.validar_campeones({"data": {"X": campeon}})


def test_validar_hechizos_items_y_runas():
    assert ddragon.validar_hechizos(HECHIZOS) == {
        "4": {"id": "SummonerFlash", "nombre": "Destello"}
    }
    assert ddragon.validar_items(ITEMS)["3031"] == {"nombre": "Filo del Infinito"}
    runas = ddragon.validar_runas(RUNAS)
    assert runas["8100"]["nombre"] == "Dominación"
    assert runas["8112"]["icono"].endswith("Electrocute.png")


@pytest.mark.parametrize("slots", ["texto", ["fila"], [{"runes": "x"}]])
def test_runas_con_slots_raros_son_dato_invalido(slots):
    estilo = {**RUNAS[0], "slots": slots}
    with pytest.raises(DatoInvalido):
        ddragon.validar_runas([estilo])


def test_items_sin_nombre_se_omiten():
    items = {"data": {"3031": {"name": "Filo del Infinito"}, "9999": {"name": ""}}}
    assert ddragon.validar_items(items) == {"3031": {"nombre": "Filo del Infinito"}}


@pytest.mark.parametrize(
    "icono",
    [
        "../../etc/passwd.png",
        "perk-images/../x.png",
        "https://malicioso.example/x.png",
        "perk-images/x.svg",
    ],
)
def test_iconos_de_runa_invalidos(icono):
    with pytest.raises(DatoInvalido):
        ddragon.validar_runas([{"id": 1, "icon": icono, "name": "X", "slots": []}])


@responses.activate
def test_obtener_descarga_y_guarda_cache(tmp_path):
    simular_ddragon()
    cache = tmp_path / "ddragon.json"

    datos = ddragon.obtener(cache)

    assert datos["version"] == "16.19.1"
    assert datos["campeones"]["62"]["nombre"] == "Wukong"
    assert datos["campeones"]["62"]["posiciones"] == ["JUNGLE", "TOP"]
    assert datos["campeones"]["103"]["posiciones"] == ["MIDDLE", "UTILITY"]
    assert datos["campeones"]["897"]["posiciones"] == ["TOP", "UTILITY"]
    assert datos["hechizos"]["4"]["id"] == "SummonerFlash"
    assert json.loads(cache.read_text(encoding="utf-8")) == datos
    # Data Dragon es público: nunca se envía la key de Riot.
    assert all("X-Riot-Token" not in c.request.headers for c in responses.calls)


@responses.activate
def test_obtener_reutiliza_el_cache_si_la_version_no_cambio(tmp_path):
    simular_ddragon()
    cache = tmp_path / "ddragon.json"
    ddragon.obtener(cache)
    responses.calls.reset()

    assert ddragon.obtener(cache)["version"] == "16.19.1"
    assert len(responses.calls) == 1  # solo versions.json


@responses.activate
def test_si_data_dragon_falla_usa_el_cache_anterior(tmp_path):
    simular_ddragon("16.18.1")
    cache = tmp_path / "ddragon.json"
    ddragon.obtener(cache)
    responses.reset()
    responses.get(URL_VERSIONES, body=requests.ConnectionError("sin red"))

    assert ddragon.obtener(cache)["version"] == "16.18.1"


def test_cache_de_formato_anterior_se_ignora(tmp_path):
    cache = tmp_path / "ddragon.json"
    cache.write_text(json.dumps({"version": "16.19.1", "campeones": {}}), encoding="utf-8")
    assert ddragon._leer_cache(cache) is None


@pytest.mark.parametrize("versiones", [[], ["<script>"], "16.19.1", [None]])
@responses.activate
def test_versiones_invalidas_sin_cache_devuelve_none(tmp_path, versiones):
    responses.get(URL_VERSIONES, json=versiones)
    assert ddragon.obtener(tmp_path / "ddragon.json") is None


def test_para_salida_incluye_catalogo_de_campeones_y_solo_usados_del_resto():
    datos = {
        "version": "16.19.1",
        "campeones": ddragon.validar_campeones(CAMPEONES),
        "hechizos": ddragon.validar_hechizos(HECHIZOS),
        "items": ddragon.validar_items(ITEMS),
        "runas": ddragon.validar_runas(RUNAS),
    }
    salida = ddragon.para_salida(
        datos, {"campeones": {62, 99999}, "items": {3031}, "runas": {8112}, "hechizos": set()}
    )
    assert salida == {
        "version": "16.19.1",
        "campeones": {
            "62": {"id": "MonkeyKing", "nombre": "Wukong"},
            "103": {"id": "Ahri", "nombre": "Ahri"},
            "897": {"id": "KSante", "nombre": "K'Sante"},
        },
        "hechizos": {},
        "items": {"3031": {"nombre": "Filo del Infinito"}},
        "runas": {
            "8112": {
                "nombre": "Electrocutar",
                "icono": "perk-images/Styles/Domination/Electrocute/Electrocute.png",
            }
        },
    }
    assert ddragon.para_salida(None, {}) is None


@responses.activate
def test_si_meraki_falla_no_rompe_ddragon_y_preserva_previas(tmp_path):
    simular_ddragon("16.18.1", meraki_ok=True)
    cache = tmp_path / "ddragon.json"
    datos1 = ddragon.obtener(cache)
    assert datos1["campeones"]["62"]["posiciones"] == ["JUNGLE", "TOP"]

    responses.reset()
    simular_ddragon("16.19.1", meraki_ok=False)
    datos2 = ddragon.obtener(cache)
    assert datos2["version"] == "16.19.1"
    assert datos2["campeones"]["62"]["posiciones"] == ["JUNGLE", "TOP"]
    assert datos2["campeones"]["897"]["posiciones"] == ["TOP", "UTILITY"]


def test_validar_items_con_descripcion_oro_y_receta():
    datos = {
        "data": {
            "3156": {
                "name": "Fauces de Malmortius",
                "description": "<stats>+60 AD</stats>",
                "gold": {"total": 3100},
                "from": ["3155", "3134"],
            }
        }
    }
    resultado = ddragon.validar_items(datos)
    assert resultado["3156"] == {
        "nombre": "Fauces de Malmortius",
        "descripcion": "<stats>+60 AD</stats>",
        "oro": 3100,
        "receta": [3155, 3134],
    }


def test_validar_runas_con_descripcion():
    runas = [
        {
            "id": 8100,
            "icon": "perk-images/Styles/7200_Domination.png",
            "name": "Dominación",
            "shortDesc": "Daño explosivo y acceso a objetivos",
            "slots": [],
        }
    ]
    resultado = ddragon.validar_runas(runas)
    assert resultado["8100"]["descripcion"] == "Daño explosivo y acceso a objetivos"


def test_para_salida_expande_componentes_de_receta():
    datos = {
        "version": "16.19.1",
        "campeones": {},
        "hechizos": {},
        "items": {
            "3156": {
                "nombre": "Fauces de Malmortius",
                "receta": [3155, 3134],
            },
            "3155": {"nombre": "Sorbechuzos"},
            "3134": {"nombre": "Daga dentada"},
            "9999": {"nombre": "No usado"},
        },
        "runas": {},
    }
    salida = ddragon.para_salida(
        datos, {"campeones": set(), "items": {3156}, "runas": set(), "hechizos": set()}
    )
    assert "3156" in salida["items"]
    assert "3155" in salida["items"]
    assert "3134" in salida["items"]
    assert "9999" not in salida["items"]
