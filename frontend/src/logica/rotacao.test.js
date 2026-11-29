import { describe, expect, it } from "vitest";
import { avanzarRotacion, campeonesPorPool, siguienteLineaRotacao, sortearRotacao } from "./rotacao.js";

describe("rotacao", () => {
  it("rota en el orden cíclico Jungla → Top → Support → ADC → Mid → Jungla", () => {
    expect(siguienteLineaRotacao("JUNGLE")).toBe("TOP");
    expect(siguienteLineaRotacao("TOP")).toBe("UTILITY");
    expect(siguienteLineaRotacao("UTILITY")).toBe("BOTTOM");
    expect(siguienteLineaRotacao("BOTTOM")).toBe("MIDDLE");
    expect(siguienteLineaRotacao("MIDDLE")).toBe("JUNGLE");
  });

  it("sortea las 5 líneas al azar sin repetir y avanzarRotacion rota a todos", () => {
    const amigos = [
      { slug: "a1", nombre: "Uno" },
      { slug: "a2", nombre: "Dos" },
      { slug: "a3", nombre: "Tres" },
      { slug: "a4", nombre: "Cuatro" },
      { slug: "a5", nombre: "Cinco" },
    ];
    const sorteo = sortearRotacao(amigos, () => 0.42);
    expect(sorteo).toHaveLength(5);
    expect(new Set(sorteo.map((s) => s.linea)).size).toBe(5);

    const siguiente = avanzarRotacion(sorteo);
    expect(siguiente.map((s) => s.linea)).toEqual(
      sorteo.map((s) => siguienteLineaRotacao(s.linea)),
    );
  });

  it("filtra campeones por línea desde posiciones de Data Dragon/Meraki", () => {
    const ddragon = {
      campeones: {
        1: { id: "Annie", nombre: "Annie", posiciones: ["MIDDLE", "UTILITY"] },
        32: { id: "Amumu", nombre: "Amumu", posiciones: ["JUNGLE", "UTILITY"] },
        62: { id: "MonkeyKing", nombre: "Wukong", posiciones: ["JUNGLE", "TOP"] },
      },
    };
    const resJg = campeonesPorPool({ ddragon, linea: "JUNGLE" });
    expect(resJg.campeones.map((c) => c.nombre)).toEqual(["Amumu", "Wukong"]);
    expect(resJg.sinPosicionesMeta).toBe(false);
  });

  it("con soloJugados filtra los campeones jugados en esa línea y usa respaldo si no tiene en esa línea", () => {
    const ddragon = {
      campeones: {
        32: { id: "Amumu", nombre: "Amumu", posiciones: ["JUNGLE"] },
        103: { id: "Ahri", nombre: "Ahri", posiciones: ["MIDDLE"] },
      },
    };
    const campeonesStats = {
      por_amigo: {
        sapito: {
          todo: {
            por_linea: {
              JUNGLE: [{ campeon_id: 32, campeon: "Amumu", partidas: 7, winrate: 57.1 }],
              TOP: [],
            },
            campeones: [
              { campeon_id: 32, campeon: "Amumu", partidas: 7, winrate: 57.1 },
              { campeon_id: 103, campeon: "Ahri", partidas: 3, winrate: 33.3 },
            ],
          },
        },
      },
    };

    const jg = campeonesPorPool({
      ddragon,
      campeonesStats,
      linea: "JUNGLE",
      slugAmigo: "sapito",
      soloJugados: true,
    });
    expect(jg.campeones.map((c) => c.nombre)).toEqual(["Amumu"]);
    expect(jg.usadoRespaldoHistorial).toBe(false);

    const top = campeonesPorPool({
      ddragon,
      campeonesStats,
      linea: "TOP",
      slugAmigo: "sapito",
      soloJugados: true,
    });
    expect(top.campeones.map((c) => c.nombre)).toEqual(["Amumu", "Ahri"]);
    expect(top.usadoRespaldoHistorial).toBe(true);
  });
});
