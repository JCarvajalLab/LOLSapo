import { describe, expect, it, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { FilaPartidaCompactaTft } from "./FilaPartidaCompactaTft.jsx";
import { FilaPartidaTft } from "./FilaPartidaTft.jsx";
import { ModalDetallePartidaTft } from "./ModalDetallePartidaTft.jsx";
import { ModalRecapTft } from "./ModalRecapTft.jsx";
import { AHORA, crearDatosTft, ddragonTft, partidaTft } from "../test/fixtures/tft.js";

function crearPartidaCompleta() {
  const base = partidaTft(2, { danio: 135, eliminados: 2 });
  const unidadesEjemplo = [
    { id: "TFTX_Nenufar", estrellas: 2, rareza: 6, items: ["TFTX_Espada"] },
    { id: "TFTX_Charca", estrellas: 3, rareza: 4, items: ["TFTX_Escudo"] },
  ];
  const rasgosEjemplo = [
    { id: "TFTX_Anfibio", unidades: 4, estilo: 3, nivel: 2, unico: false },
    { id: "TFTX_Saltarin", unidades: 2, estilo: 1, nivel: 1, unico: false },
  ];
  return {
    ...base,
    participantes: [
      {
        nombre: "Primero#LAS",
        puesto: 1,
        amigo: null,
        nivel: 9,
        ronda: 36,
        eliminados: 3,
        danio: 180,
        oro: 14,
        rasgos: rasgosEjemplo,
        unidades: unidadesEjemplo,
      },
      {
        nombre: "Croac#LAS",
        puesto: 2,
        amigo: "croac-las",
        nivel: 8,
        ronda: 36,
        eliminados: 2,
        danio: 135,
        oro: 0,
        rasgos: base.rasgos,
        unidades: base.unidades,
      },
      ...[3, 4, 5, 6, 7].map((puesto) => ({
        nombre: `Rival ${puesto}#LAS`,
        puesto,
        amigo: null,
        nivel: 8,
        ronda: 35 - puesto,
        eliminados: 0,
        danio: 100 - puesto * 5,
        oro: 5,
        rasgos: rasgosEjemplo,
        unidades: unidadesEjemplo,
      })),
      {
        nombre: "Renacuaja#LAS",
        puesto: 8,
        amigo: "renacuaja-las",
        nivel: 7,
        ronda: 24,
        eliminados: 0,
        danio: 35,
        oro: 0,
        rasgos: [],
        unidades: [{ id: "TFTX_Renacuajo", estrellas: 1, rareza: 0, items: [] }],
      },
    ].reverse(), // desordenados a propósito para probar que el modal ordena del 1 al 8
  };
}

describe("ModalDetallePartidaTft", () => {
  it("muestra los 8 jugadores ordenados del #1 al #8 y resalta al propio y al grupo", () => {
    const partida = crearPartidaCompleta();
    render(
      <ModalDetallePartidaTft
        partida={partida}
        ddragon={ddragonTft}
        ahora={AHORA}
        slugPropio="croac-las"
        onCerrar={vi.fn()}
      />,
    );

    const dialogo = screen.getByRole("dialog");
    expect(within(dialogo).getByRole("heading", { name: "Detalle de partida" })).toBeInTheDocument();
    expect(within(dialogo).getByText("Set 99")).toBeInTheDocument();

    const lista = within(dialogo).getByRole("list", { name: "Clasificación de los 8 jugadores" });
    const filas = [...lista.children];
    expect(filas).toHaveLength(8);
    expect(filas[0]).toHaveTextContent("#1");
    expect(filas[0]).toHaveTextContent("Primero#LAS");
    expect(filas[0]).toHaveTextContent("14 oro");
    expect(filas[0]).toHaveTextContent("180");
    expect(filas[0]).toHaveTextContent("3 eliminados");

    expect(filas[1]).toHaveAttribute("data-propio", "true");
    expect(within(filas[1]).getByText("Tú")).toBeInTheDocument();
    expect(filas[1]).toHaveTextContent("Croac#LAS");

    expect(filas[7]).toHaveAttribute("data-amigo", "true");
    expect(within(filas[7]).getByText("Del grupo")).toBeInTheDocument();
    expect(filas[7]).toHaveTextContent("Renacuaja#LAS");
  });

  it("tolera partidas históricas sin tablero rival y mantiene el tablero propio", () => {
    const historica = partidaTft(3, { danio: 92 });
    render(
      <ModalDetallePartidaTft
        partida={historica}
        ddragon={ddragonTft}
        ahora={AHORA}
        slugPropio="croac-las"
        onCerrar={vi.fn()}
      />,
    );

    const dialogo = screen.getByRole("dialog");
    expect(
      within(dialogo).getByText(/Esta partida fue registrada antes de guardar los tableros rivales/),
    ).toBeInTheDocument();

    const lista = within(dialogo).getByRole("list", { name: "Clasificación de los 8 jugadores" });
    const filas = [...lista.children];
    // El jugador propio (#3) conserva su tablero desde la partida raíz.
    expect(within(filas[2]).getByRole("list", { name: "Unidades de Croac#LAS" })).toBeInTheDocument();
    // Los rivales muestran el aviso discreto.
    expect(within(filas[0]).getByText("Tablero disponible en nuevas partidas")).toBeInTheDocument();
  });
});

describe("apertura del modal desde las filas de partida TFT", () => {
  it("FilaPartidaTft abre el modal con clic y con Enter, y lo cierra con Cerrar", async () => {
    render(
      <FilaPartidaTft
        partida={crearPartidaCompleta()}
        ddragon={ddragonTft}
        ahora={AHORA}
        slugPropio="croac-las"
      />,
    );

    const fila = screen.getByRole("article");
    expect(fila).toHaveAttribute("aria-haspopup", "dialog");

    await userEvent.click(fila);
    expect(await screen.findByRole("dialog")).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Cerrar" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

    fila.focus();
    await userEvent.keyboard("{Enter}");
    expect(await screen.findByRole("dialog")).toBeInTheDocument();
  });

  it("FilaPartidaCompactaTft abre el modal con clic y con Enter", async () => {
    render(
      <FilaPartidaCompactaTft
        partida={crearPartidaCompleta()}
        ddragon={ddragonTft}
        ahora={AHORA}
        slugPropio="croac-las"
      />,
    );

    const fila = screen.getByRole("article");
    await userEvent.click(fila);
    expect(await screen.findByRole("dialog")).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Cerrar" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

    fila.focus();
    await userEvent.keyboard("{Enter}");
    expect(await screen.findByRole("dialog")).toBeInTheDocument();
  });
});

describe("ModalRecapTft fallback sin bloque recap", () => {
  it("usa estadisticas.total si el JSON no trae datos.recap", () => {
    const datos = crearDatosTft();
    delete datos.recap;
    const amigo = datos.amigos[0];

    render(
      <ModalRecapTft
        amigo={amigo}
        datos={datos}
        ddragon={ddragonTft}
        onCerrar={vi.fn()}
        onVerPartidas={vi.fn()}
      />,
    );

    expect(screen.queryByText(/Sin partidas de TFT registradas en/)).not.toBeInTheDocument();
    expect(screen.getByText("12")).toBeInTheDocument();
    expect(screen.getByText(/58%/)).toBeInTheDocument();
  });
});
