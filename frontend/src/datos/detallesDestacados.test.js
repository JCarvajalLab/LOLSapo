import { afterEach, describe, expect, it, vi } from "vitest";
import {
  limpiarCacheDetallesDestacados,
  obtenerDetallePartidaDestacada,
} from "./detallesDestacados.js";

describe("detallesDestacados", () => {
  afterEach(() => {
    limpiarCacheDetallesDestacados();
  });

  it("usa la partida desde amigos en memoria sin hacer fetch", async () => {
    const fetchMock = vi.fn();
    const partida = {
      id: "LA2_1",
      participantes: [{ campeon_id: 103, equipo: 100 }],
    };
    const amigos = [{ slug: "ana-las", partidas: [partida] }];

    const res = await obtenerDetallePartidaDestacada(amigos, "ana-las", "LA2_1", fetchMock);
    expect(res).toBe(partida);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("descarga detalles_destacados.json bajo demanda y cachea en memoria", async () => {
    const detalleHistorico = {
      id: "LA2_OLD",
      participantes: [{ campeon_id: 115, equipo: 100 }],
    };
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      headers: { get: () => "application/json" },
      json: async () => ({ version: 1, partidas: { "ana-las:LA2_OLD": detalleHistorico } }),
    });

    const primera = await obtenerDetallePartidaDestacada([], "ana-las", "LA2_OLD", fetchMock);
    const segunda = await obtenerDetallePartidaDestacada([], "ana-las", "LA2_OLD", fetchMock);

    expect(primera).toEqual(detalleHistorico);
    expect(segunda).toEqual(detalleHistorico);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("permite reintentar si falla la descarga y devuelve null", async () => {
    const fetchMock = vi
      .fn()
      .mockRejectedValueOnce(new Error("sin red"))
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        headers: { get: () => "application/json" },
        json: async () => ({
          version: 1,
          partidas: { "ana-las:LA2_2": { id: "LA2_2", participantes: [{ campeon_id: 1 }] } },
        }),
      });

    expect(await obtenerDetallePartidaDestacada([], "ana-las", "LA2_2", fetchMock)).toBeNull();
    const trasReintento = await obtenerDetallePartidaDestacada([], "ana-las", "LA2_2", fetchMock);
    expect(trasReintento?.id).toBe("LA2_2");
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});
