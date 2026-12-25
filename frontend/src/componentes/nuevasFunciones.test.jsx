import { describe, expect, it, vi } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { SeccionConexion } from "./SeccionConexion.jsx";
import { ModalRecapJugador } from "./ModalRecapJugador.jsx";
import { ModalRotacao } from "./ModalRotacao.jsx";
import { SeccionDestacadosAnual } from "./SeccionDestacadosAnual.jsx";
import { validarDatos } from "../logica/datos.js";
import { AHORA, crearDatos, ddragon } from "../test/fixtures/lol.js";

function crearAmigo(campos = {}) {
  return {
    slug: "sapito-las",
    riot_id: "Sapito#LAS",
    nombre: "Sapito",
    perfil: { icono: 7, nivel: 100 },
    jugando: null,
    ultima_conexion: null,
    partidas: [],
    ...campos,
  };
}

describe("SeccionConexion", () => {
  it("muestra presencia unificada LoL/TFT, cronómetro incremental, grupo y tramos de inactividad", () => {
    vi.useFakeTimers();
    vi.setSystemTime(AHORA);
    try {
      const amigos = [
        crearAmigo({
          slug: "sapito-las",
          riot_id: "Sapito#LAS",
          nombre: "Sapito",
          jugando: null,
          ultima_conexion: AHORA - 2 * 3600 * 1000,
          partidas: [{ id: "LA2_1", resultado: "victoria", modo: "ARAM", campeon_id: 32 }],
        }),
        crearAmigo({
          slug: "rana-las",
          riot_id: "Rana#LAS",
          nombre: "Rana",
          jugando: {
            partida_id: 1001,
            modo: "ARAM Caos",
            campeon_id: 103,
            inicio: AHORA - (30 * 60 + 5) * 1000,
          },
          ultima_conexion: AHORA,
        }),
        crearAmigo({
          slug: "renacuajo-las",
          riot_id: "Renacuajo#LAS",
          nombre: "Renacuajo",
          jugando: null,
          ultima_conexion: AHORA - 3 * 24 * 3600 * 1000,
          partidas: [{ id: "LA2_2", resultado: "derrota", modo: "Ranked", campeon_id: 32 }],
        }),
        crearAmigo({
          slug: "toad-las",
          riot_id: "Toad#LAS",
          nombre: "Toad",
          jugando: null,
          ultima_conexion: AHORA - 10 * 24 * 3600 * 1000,
        }),
        crearAmigo({
          slug: "dino-las",
          riot_id: "Dino#LAS",
          nombre: "Dino",
          jugando: null,
          ultima_conexion: AHORA - 35 * 24 * 3600 * 1000,
          ultima_en_vivo: { modo: "ARAM Caos", campeon_id: 103, fecha: AHORA - 35 * 24 * 3600 * 1000 },
          partidas: [{ id: "LA2_0", fecha: AHORA - 40 * 24 * 3600 * 1000, resultado: "victoria", modo: "Normal" }],
        }),
      ];

      const amigosTft = [
        {
          slug: "toad-las",
          jugando: {
            partida_id: 2002,
            modo: "Clasificatoria",
            inicio: AHORA - 12 * 60 * 1000,
          },
          partidas: [],
        },
      ];

      render(
        <SeccionConexion
          amigos={amigos}
          amigosTft={amigosTft}
          enVivo={[{ id: 1001, amigos: ["rana-las", "otro-las"] }]}
          actualizadoLolMs={AHORA}
          actualizadoTftMs={AHORA}
          ddragon={ddragon}
          ahora={AHORA}
        />,
      );

      expect(screen.getByText("(2/5 en línea)")).toBeInTheDocument();
      expect(screen.getByText("Ahri · ARAM Caos")).toBeInTheDocument();
      expect(screen.getByText("30:05")).toBeInTheDocument();
      expect(screen.getByText("En grupo (2)")).toBeInTheDocument();
      expect(screen.getByText("TFT")).toBeInTheDocument();
      expect(screen.getByText("12:00")).toBeInTheDocument();

      expect(screen.getByText("Inactivo")).toHaveAttribute("data-estado-conexion", "inactivo");
      expect(screen.getByText("Victoria")).toBeInTheDocument();
      expect(screen.getByText("Sin conexión")).toHaveAttribute(
        "data-estado-conexion",
        "sin-conexion",
      );
      expect(screen.getByText("Derrota")).toBeInTheDocument();
      expect(screen.getByText(/Muerto \(Dead\)/)).toHaveAttribute(
        "data-estado-conexion",
        "muerto",
      );
      expect(screen.getByText("Ahri")).toBeInTheDocument();
      expect(screen.getAllByText(/· ARAM Caos/)).toHaveLength(2);
    } finally {
      vi.useRealTimers();
    }
  });
});

describe("ModalRecapJugador", () => {
  it("muestra el resumen anual estilo Mi 2026 y permite ir a las últimas partidas", async () => {
    const user = userEvent.setup();
    const onCerrar = vi.fn();
    const onVerPartidas = vi.fn();
    const amigo = crearAmigo({
      slug: "johnadis-las",
      riot_id: "Johnadis#LAS",
      nombre: "Johnadis",
      rangos: { solo: { tier: "PLATINUM", division: "II", lp: 85 } },
    });
    const datos = crearDatos({
      amigos: [amigo],
      ranking: [{ posicion: 1, slug: "johnadis-las", riot_id: "Johnadis#LAS" }],
      recap: {
        anio_actual: 2026,
        anios: [2026],
        por_anio: {
          2026: {
            "johnadis-las": {
              partidas: 461,
              victorias: 234,
              derrotas: 214,
              winrate: 52.2,
              horas_jugadas: 215.4,
              kda_ratio: 2.94,
              promedio_kda: { asesinatos: 7.4, muertes: 5.3, asistencias: 8.2 },
              mejor_dia: { fecha: "2026-07-30", victorias: 6, derrotas: 1, winrate: 85.7 },
              peor_dia: { fecha: "2026-08-01", victorias: 0, derrotas: 4, winrate: 0 },
              mejor_racha: 7,
              multikills: { pentas: 1, quadras: 2, triples: 5, dobles: 20 },
              record_danio: { danio: 78400, campeon_id: 103, campeon: "Ahri" },
              danio_promedio: 21340,
              cs_promedio: 156.4,
              vision_promedio: 22.1,
              campeon_estrella: {
                campeon_id: 103,
                campeon: "Ahri",
                partidas: 75,
                victorias: 42,
                winrate: 56.0,
                kda: 3.21,
              },
              mejor_campeon_wr: {
                campeon_id: 32,
                campeon: "Amumu",
                partidas: 26,
                victorias: 20,
                winrate: 76.9,
                kda: 4.1,
              },
              rol_principal: { linea: "MIDDLE", partidas: 180, porcentaje: 42.1 },
              mejor_duo: null,
            },
          },
        },
      },
    });

    render(
      <ModalRecapJugador
        amigo={amigo}
        datos={datos}
        ddragon={ddragon}
        onCerrar={onCerrar}
        onVerPartidas={onVerPartidas}
      />,
    );

    expect(screen.getByText("MI 2026")).toBeInTheDocument();
    expect(screen.getByText("#1")).toBeInTheDocument();
    expect(screen.getByText("Platino II · 85 LP")).toBeInTheDocument();
    expect(screen.getByText(/461 · 52% victorias/)).toBeInTheDocument();
    expect(screen.getByText("7.4 / 5.3 / 8.2")).toBeInTheDocument();
    expect(screen.getByText("215,4 horas")).toBeInTheDocument();
    expect(screen.getByText(/0V - 4D/)).toBeInTheDocument();
    expect(screen.getByText("7 victorias seguidas")).toBeInTheDocument();
    expect(screen.getByText("Ahri")).toBeInTheDocument();
    expect(screen.getByText(/Amumu/)).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /Ver últimas partidas/ }));
    expect(onVerPartidas).toHaveBeenCalledWith("johnadis-las");
  });
});

describe("ModalRotacao", () => {
  it("sortea los 5 integrantes fijos sin checkboxes ni ronda y oculta la ruleta cuando no está girando", async () => {
    const user = userEvent.setup();
    const matchMediaOriginal = window.matchMedia;
    window.matchMedia = vi.fn().mockReturnValue({ matches: true });
    try {
      const amigos = [
        crearAmigo({ slug: "a1", riot_id: "Uno#LAS", nombre: "Uno" }),
        crearAmigo({ slug: "a2", riot_id: "Dos#LAS", nombre: "Dos" }),
        crearAmigo({ slug: "a3", riot_id: "Tres#LAS", nombre: "Tres" }),
        crearAmigo({ slug: "a4", riot_id: "Cuatro#LAS", nombre: "Cuatro" }),
        crearAmigo({ slug: "a5", riot_id: "Cinco#LAS", nombre: "Cinco" }),
      ];
      const ddConRoles = {
        ...ddragon,
        campeones: {
          32: { id: "Amumu", nombre: "Amumu", posiciones: ["JUNGLE"] },
          103: { id: "Ahri", nombre: "Ahri", posiciones: ["MIDDLE"] },
        },
      };
      const campeonesStats = {
        por_amigo: {
          a1: {
            todo: {
              por_linea: {
                JUNGLE: [
                  {
                    campeon_id: 32,
                    campeon: "Amumu",
                    partidas: 4,
                    victorias: 0,
                    derrotas: 4,
                    winrate: 0,
                    kda: 1.45,
                    promedio_kda: { asesinatos: 2.3, muertes: 6.5, asistencias: 7.1 },
                  },
                ],
              },
              campeones: [
                {
                  campeon_id: 32,
                  campeon: "Amumu",
                  partidas: 4,
                  victorias: 0,
                  derrotas: 4,
                  winrate: 0,
                  kda: 1.45,
                  promedio_kda: { asesinatos: 2.3, muertes: 6.5, asistencias: 7.1 },
                },
              ],
            },
          },
        },
      };

      render(
        <ModalRotacao
          amigos={amigos}
          ddragon={ddConRoles}
          campeonesStats={campeonesStats}
          onCerrar={vi.fn()}
        />,
      );

      // En Rotacao en equipo siempre entran los 5 sin checkboxes, sin Partida X ni Rotar siguiente partida
      expect(screen.queryByRole("checkbox")).not.toBeInTheDocument();
      expect(screen.queryByText(/Partida 1/)).not.toBeInTheDocument();
      expect(screen.queryByRole("button", { name: /Rotar siguiente partida/ })).not.toBeInTheDocument();

      await user.click(screen.getByRole("button", { name: "Sortear líneas" }));
      expect(screen.getByRole("button", { name: "Volver a sortear" })).toBeInTheDocument();
      expect(screen.getAllByRole("button", { name: "Elegir campeón" })).toHaveLength(5);

      // Cambiar a la pestaña de Ruleta de campeón: antes de girar NO muestra la pista vacía con marco
      await user.click(screen.getByRole("tab", { name: "Ruleta de campeón" }));
      expect(screen.queryByLabelText("Ruleta horizontal de campeones")).not.toBeInTheDocument();
      expect(screen.queryByText(/Presiona «Girar ruleta»/)).not.toBeInTheDocument();

      const checkbox = screen.getByRole("checkbox", { name: "Solo campeones jugados" });
      expect(checkbox).toBeDisabled();

      // Seleccionar jugador habilita el checkbox
      await user.selectOptions(screen.getByLabelText(/Jugador/), "a1");
      expect(checkbox).toBeEnabled();

      // En Mid hay 1 campeón en el catálogo
      await user.click(screen.getByRole("button", { name: "Mid" }));
      expect(screen.getByText(/campeones disponibles en Mid/)).toBeInTheDocument();

      await user.click(screen.getByRole("button", { name: "Girar ruleta" }));
      expect(screen.getByText("Ahri")).toBeInTheDocument();
      expect(screen.getByText("Sin partidas registradas en Mid")).toBeInTheDocument();
      expect(screen.queryByLabelText("Ruleta horizontal de campeones")).not.toBeInTheDocument();

      // En Jungla sale Amumu con su winrate, victorias/derrotas y KDA promedio
      await user.click(screen.getByRole("button", { name: "Jungla" }));
      await user.click(screen.getByRole("button", { name: "Girar ruleta" }));
      expect(screen.getByText("Amumu")).toBeInTheDocument();
      expect(screen.getByText("0% WR")).toBeInTheDocument();
      expect(screen.getByText("0V")).toBeInTheDocument();
      expect(screen.getByText("4D")).toBeInTheDocument();
      expect(screen.getByText("1,45")).toBeInTheDocument();
      expect(screen.getByText("(2,3 / 6,5 / 7,1)")).toBeInTheDocument();

      const btnSonido = screen.getByRole("button", { name: /Silenciar efectos de Rotacao/i });
      expect(btnSonido).toHaveAttribute("aria-pressed", "true");
      await user.click(btnSonido);
      const btnSilencio = screen.getByRole("button", { name: /Activar efectos de Rotacao/i });
      expect(btnSilencio).toHaveAttribute("aria-pressed", "false");
      expect(window.localStorage.getItem("lolsapo_rotacao_sonido")).toBe("0");
      await user.click(btnSilencio);
      expect(window.localStorage.getItem("lolsapo_rotacao_sonido")).toBe("1");
    } finally {
      window.matchMedia = matchMediaOriginal;
      window.localStorage.removeItem("lolsapo_rotacao_sonido");
    }
  });
});

describe("SeccionDestacadosAnual", () => {
  const crearPartidaAnual = (id, slug, kills, deaths) => ({
    amigos: [slug],
    partida_id: id,
    campeon_id: 103,
    campeon: "Ahri",
    asesinatos: kills,
    muertes: deaths,
    asistencias: 5,
    kda: Number(((kills + 5) / Math.max(deaths, 1)).toFixed(2)),
    resultado: deaths > kills ? "derrota" : "victoria",
    modo: "Normal (Reclutamiento)",
    fecha: AHORA - 3600 * 1000,
    danio: 18000,
  });

  it("muestra 6 bloques con Mejor y Peor arriba, selector de años cuando llega 2027 y Top 10 -> Ver más hasta Top 20", async () => {
    const user = userEvent.setup();
    const amigos = [
      crearAmigo({ slug: "sapito-las", riot_id: "Sapito#LAS", nombre: "Sapito" }),
      crearAmigo({ slug: "rana-las", riot_id: "Rana#LAS", nombre: "Rana" }),
    ];
    const top20Mejores = Array.from({ length: 15 }, (_, i) =>
      crearPartidaAnual(`m${i}`, "sapito-las", 20 - i, 1),
    );
    const top10Jugador = top20Mejores.slice(0, 10);

    const destacados = {
      anual: {
        anio_actual: 2027,
        anios: {
          2027: {
            anio: 2027,
            cerrado: false,
            mejor_jugador_anio: null,
            peor_jugador_anio: null,
            tops_global: { mejor_jugador_anio: [], peor_jugador_anio: [] },
            tops_por_jugador: { mejor_jugador_anio: {}, peor_jugador_anio: {} },
          },
          2026: {
            anio: 2026,
            cerrado: true,
            mejor_jugador_anio: top20Mejores[0],
            peor_jugador_anio: crearPartidaAnual("p1", "rana-las", 0, 12),
            campeon_maldito_anio: {
              campeon_id: 157,
              campeon: "Yasuo",
              partidas: 5,
              victorias: 1,
              derrotas: 4,
              winrate: 20.0,
              kda: 1.45,
              amigos: ["sapito-las", "rana-las"],
            },
            ranking_campeones_malditos: [
              {
                campeon_id: 157,
                campeon: "Yasuo",
                partidas: 5,
                victorias: 1,
                derrotas: 4,
                winrate: 20.0,
                kda: 1.45,
                amigos: ["sapito-las", "rana-las"],
                partidas_detalle: [
                  {
                    ...crearPartidaAnual("y1", "sapito-las", 2, 11),
                    campeon_id: 157,
                    campeon: "Yasuo",
                    danio: 9500,
                  },
                ],
              },
              {
                campeon_id: 99,
                campeon: "Lux",
                partidas: 6,
                victorias: 3,
                derrotas: 3,
                winrate: 50.0,
                kda: 3.1,
                amigos: ["rana-las"],
              },
            ],
            modo_pve_anio: {
              amigos: ["sapito-las"],
              partidas: 12,
              kp_promedio: 25.4,
              cs_min: 7.8,
            },
            ranking_modo_pve: [
              { amigos: ["sapito-las"], partidas: 12, kp_promedio: 25.4, cs_min: 7.8 },
              { amigos: ["rana-las"], partidas: 10, kp_promedio: 61.0, cs_min: 5.5 },
            ],
            ladron_kills_anio: {
              amigos: ["rana-las"],
              partidas: 10,
              asesinatos: 30,
              danio_total: 50010,
              danio_por_kill: 1667,
              danio_promedio: 5001,
            },
            ranking_ladron_kills: [
              {
                amigos: ["rana-las"],
                partidas: 10,
                asesinatos: 30,
                danio_total: 50010,
                danio_por_kill: 1667,
                danio_promedio: 5001,
                campeones_ks: [
                  {
                    campeon_id: 35,
                    campeon: "Shaco",
                    partidas: 4,
                    asesinatos: 15,
                    danio_por_kill: 1200,
                    danio_promedio: 4500,
                  },
                ],
                campeon_menos_ks: {
                  puesto: 11,
                  campeon_id: 102,
                  campeon: "Shyvana",
                  partidas: 5,
                  asesinatos: 41,
                  danio_por_kill: 3124,
                  danio_promedio: 25619,
                },
              },
              {
                amigos: ["sapito-las"],
                partidas: 12,
                asesinatos: 20,
                danio_total: 80000,
                danio_por_kill: 4000,
                danio_promedio: 6667,
                campeones_ks: [],
              },
            ],
            tops_global: {
              mejor_jugador_anio: top20Mejores,
              peor_jugador_anio: [crearPartidaAnual("p1", "rana-las", 0, 12)],
            },
            tops_por_jugador: {
              mejor_jugador_anio: { "sapito-las": top10Jugador },
              peor_jugador_anio: { "rana-las": [crearPartidaAnual("p1", "rana-las", 0, 12)] },
            },
          },
        },
      },
    };

    render(<SeccionDestacadosAnual destacados={destacados} amigos={amigos} ddragon={ddragon} ahora={AHORA} />);

    // 1 bloque Próximamente arriba al centro (los 3 de abajo son Campeón maldito, Modo PvE y Ladrón de kills)
    expect(screen.getAllByText("Próximamente")).toHaveLength(1);
    expect(screen.getByRole("heading", { name: "Campeón maldito" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Modo PvE" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Ladrón de kills" })).toBeInTheDocument();

    // Cambiar de 2027 a 2026 y comprobar los 3 premios
    await user.click(screen.getByRole("button", { name: "2026" }));
    expect(screen.getByText("20,0%")).toBeInTheDocument();
    expect(screen.getByText(/1V – 4D \(5 partidas\)/)).toBeInTheDocument();
    expect(screen.getByText("25,4%")).toBeInTheDocument();
    expect(screen.getByText("1.667")).toBeInTheDocument();

    const abrirMejor = screen.getByRole("button", { name: /Ver top anual: Mejor KDA del año/ });
    await user.click(abrirMejor);

    const dialogo = screen.getByRole("dialog");
    expect(within(dialogo).getAllByRole("listitem")).toHaveLength(10);

    await user.click(within(dialogo).getByRole("button", { name: /Ver más/ }));
    expect(within(dialogo).getAllByRole("listitem")).toHaveLength(15);

    // Pestaña Por jugador
    await user.click(within(dialogo).getByRole("button", { name: "Por jugador" }));
    expect(within(dialogo).getAllByRole("listitem")).toHaveLength(10);
    await user.click(within(dialogo).getByRole("button", { name: "Cerrar" }));

    // Abrir modales de los 3 premios anuales
    const abrirMaldito = screen.getByRole("button", { name: "Ver ranking anual: Campeón maldito" });
    await user.click(abrirMaldito);
    const modalMaldito = screen.getByRole("dialog");
    expect(within(modalMaldito).getByText(/Campeones malditos de 2026/)).toBeInTheDocument();
    expect(within(modalMaldito).getAllByRole("listitem")).toHaveLength(2);
    // Entrar a la vista dedicada de partidas de Yasuo y volver al Top
    await user.click(within(modalMaldito).getByRole("button", { name: /Yasuo/i }));
    const btnVolverMaldito = within(modalMaldito).getByRole("button", { name: /Volver al Top 2/ });
    expect(btnVolverMaldito).toHaveFocus();
    expect(within(modalMaldito).getByText(/2 asesinatos, 11 muertes, 5 asistencias/)).toBeInTheDocument();
    expect(within(modalMaldito).getByText("Daño: 9.500")).toBeInTheDocument();
    await user.click(btnVolverMaldito);
    expect(within(modalMaldito).getByText(/Campeones malditos de 2026/)).toBeInTheDocument();
    expect(within(modalMaldito).getByRole("button", { name: /Yasuo/i })).toHaveFocus();
    await user.click(within(modalMaldito).getByRole("button", { name: "Cerrar" }));
    expect(abrirMaldito).toHaveFocus();

    const abrirPve = screen.getByRole("button", { name: "Ver ranking anual: Modo PvE" });
    await user.click(abrirPve);
    const modalPve = screen.getByRole("dialog");
    expect(within(modalPve).getByText(/Modo PvE de 2026/)).toBeInTheDocument();
    expect(within(modalPve).getAllByRole("listitem")).toHaveLength(2);
    await user.click(within(modalPve).getByRole("button", { name: "Cerrar" }));

    const abrirKs = screen.getByRole("button", { name: "Ver ranking anual: Ladrón de kills" });
    await user.click(abrirKs);
    const modalKs = screen.getByRole("dialog");
    expect(within(modalKs).getByText(/Ladrón de kills de 2026/)).toBeInTheDocument();
    expect(within(modalKs).getAllByRole("listitem")).toHaveLength(2);
    // Entrar al Top campeones KS de Rana y volver al ranking
    await user.click(within(modalKs).getByRole("button", { name: /Rana/i }));
    const btnVolverKs = within(modalKs).getByRole("button", { name: /Volver al ranking/ });
    expect(btnVolverKs).toHaveFocus();
    expect(within(modalKs).getByText("Shaco")).toBeInTheDocument();
    expect(within(modalKs).getByText("1.200 daño/kill")).toBeInTheDocument();
    expect(within(modalKs).getByText("#11")).toBeInTheDocument();
    expect(within(modalKs).getByText("Shyvana")).toBeInTheDocument();
    expect(within(modalKs).getByText("3.124 daño/kill")).toBeInTheDocument();
    await user.click(btnVolverKs);
    expect(within(modalKs).getByText(/Ladrón de kills de 2026/)).toBeInTheDocument();
    expect(within(modalKs).getByRole("button", { name: /Rana/i })).toHaveFocus();
    await user.click(within(modalKs).getByRole("button", { name: "Cerrar" }));
  });

  it("validarDatos preserva destacados.anual sin descartarlo", () => {
    const crudo = crearDatos({
      destacados: {
        hoy_desde: AHORA - 1000,
        semana_desde: AHORA - 1000,
        mes: null,
        anual: {
          anio_actual: 2026,
          anios: {
            2026: {
              anio: 2026,
              desde: Date.UTC(2026, 0, 1, 4),
              hasta: Date.UTC(2027, 0, 1, 4),
              cerrado: false,
              mejor_jugador_anio: crearPartidaAnual("a1", "sapito-las", 15, 1),
              peor_jugador_anio: crearPartidaAnual("a2", "rana-azul-las", 0, 10),
              campeon_maldito_anio: {
                campeon_id: 157,
                campeon: "Yasuo",
                partidas: 5,
                victorias: 1,
                derrotas: 4,
                winrate: 20,
                kda: 1.4,
                amigos: ["sapito-las"],
              },
              ranking_campeones_malditos: [],
              modo_pve_anio: {
                amigos: ["sapito-las"],
                partidas: 6,
                kp_promedio: 28.5,
                cs_min: 7.2,
              },
              ranking_modo_pve: [],
              ladron_kills_anio: {
                amigos: ["rana-azul-las"],
                partidas: 6,
                asesinatos: 20,
                danio_total: 40000,
                danio_por_kill: 2000,
                danio_promedio: 6667,
              },
              ranking_ladron_kills: [],
              tops_global: {
                mejor_jugador_anio: [crearPartidaAnual("a1", "sapito-las", 15, 1)],
                peor_jugador_anio: [crearPartidaAnual("a2", "rana-azul-las", 0, 10)],
              },
              tops_por_jugador: {
                mejor_jugador_anio: {
                  "sapito-las": [crearPartidaAnual("a1", "sapito-las", 15, 1)],
                },
                peor_jugador_anio: {
                  "rana-azul-las": [crearPartidaAnual("a2", "rana-azul-las", 0, 10)],
                },
              },
            },
          },
        },
      },
    });
    const validado = validarDatos(crudo);
    expect(validado.destacados.anual?.anio_actual).toBe(2026);
    expect(validado.destacados.anual?.anios["2026"].mejor_jugador_anio?.amigos).toEqual(["sapito-las"]);
    expect(validado.destacados.anual?.anios["2026"].campeon_maldito_anio?.campeon).toBe("Yasuo");
    expect(validado.destacados.anual?.anios["2026"].modo_pve_anio?.kp_promedio).toBe(28.5);
    expect(validado.destacados.anual?.anios["2026"].ladron_kills_anio?.danio_por_kill).toBe(2000);
    expect(validado.destacados.anual?.anios["2026"].tops_global.mejor_jugador_anio).toHaveLength(1);
    expect(
      validado.destacados.anual?.anios["2026"].tops_por_jugador.peor_jugador_anio["rana-azul-las"],
    ).toHaveLength(1);
  });

  it("en la tarjeta principal solo abre Top 20 y dentro del Top 20 abre ModalDetallePartida apilado", async () => {
    const user = userEvent.setup();
    const partidaCompleta = {
      id: "m0",
      modo: "Normal (Reclutamiento)",
      duracion: 1800,
      fecha: AHORA - 3600 * 1000,
      resultado: "victoria",
      equipos: {
        100: { victoria: true, torres: 8, dragones: 3, barones: 1, baneos: [] },
        200: { victoria: false, torres: 2, dragones: 1, barones: 0, baneos: [] },
      },
      participantes: [
        {
          amigo: "sapito-las",
          nombre: "Sapito",
          equipo: 100,
          posicion: "MIDDLE",
          campeon_id: 103,
          campeon: "Ahri",
          asesinatos: 20,
          muertes: 1,
          asistencias: 5,
          cs: 210,
          oro: 15000,
          danio: 42000,
          items: [3089],
          hechizos: [4, 14],
          runas: { primaria: 8112, secundaria: 8200 },
        },
        {
          amigo: null,
          nombre: "Rival",
          equipo: 200,
          posicion: "MIDDLE",
          campeon_id: 157,
          campeon: "Yasuo",
          asesinatos: 1,
          muertes: 7,
          asistencias: 2,
          cs: 150,
          oro: 9000,
          danio: 12000,
          items: [],
          hechizos: [4, 14],
          runas: {},
        },
      ],
    };
    const amigos = [
      crearAmigo({
        slug: "sapito-las",
        riot_id: "Sapito#LAS",
        nombre: "Sapito",
        partidas: [partidaCompleta],
      }),
    ];
    const entrada = crearPartidaAnual("m0", "sapito-las", 20, 1);
    const destacados = {
      anual: {
        anio_actual: 2026,
        anios: {
          2026: {
            anio: 2026,
            cerrado: false,
            mejor_jugador_anio: entrada,
            peor_jugador_anio: null,
            tops_global: { mejor_jugador_anio: [entrada], peor_jugador_anio: [] },
            tops_por_jugador: { mejor_jugador_anio: { "sapito-las": [entrada] }, peor_jugador_anio: {} },
          },
        },
      },
    };

    render(<SeccionDestacadosAnual destacados={destacados} amigos={amigos} ddragon={ddragon} ahora={AHORA} />);

    // En la tarjeta principal no hay botón separado de detalle: toda la tarjeta abre Top 20
    expect(
      screen.queryByRole("button", { name: "Ver detalles de la partida con Ahri" }),
    ).not.toBeInTheDocument();

    // Clic en la tarjeta abre Top 20 -> clic en la fila abre ModalDetallePartida encima -> Escape cierra solo detalle
    await user.click(screen.getByRole("button", { name: "Ver top anual: Mejor KDA del año" }));
    const modalTop = screen.getByRole("dialog");
    expect(within(modalTop).getByRole("heading", { level: 2 })).toHaveTextContent(
      /Top 1 · Mejor KDA de 2026/,
    );

    const btnFilaEnTop = within(modalTop).getByRole("button", {
      name: "Ver detalles de la partida con Ahri",
    });
    await user.click(btnFilaEnTop);
    await waitFor(() => {
      expect(screen.getAllByRole("dialog")).toHaveLength(2);
    });
    const dialogos = screen.getAllByRole("dialog");
    expect(within(dialogos[1]).getByText("Rival")).toBeInTheDocument();

    await user.keyboard("{Escape}");
    expect(screen.getAllByRole("dialog")).toHaveLength(1);
    expect(within(screen.getByRole("dialog")).getByRole("heading", { level: 2 })).toHaveTextContent(
      /Top 1 · Mejor KDA de 2026/,
    );
    expect(document.documentElement).toHaveClass("overflow-hidden");

    await user.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Cerrar" }));
    expect(document.documentElement).not.toHaveClass("overflow-hidden");
  });
});
