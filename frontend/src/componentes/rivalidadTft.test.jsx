import { describe, expect, it } from "vitest";
import { render, screen, within } from "@testing-library/react";
import { HeroDashboard } from "./HeroDashboard.jsx";
import { SeccionRivalidadTft } from "./SeccionRivalidadTft.jsx";
import { AHORA, crearDatosTft, ddragonTft } from "../test/fixtures/tft.js";

const HORA = 3600 * 1000;

describe("SeccionRivalidadTft", () => {
  it("no renderiza nada cuando rivalidad es nula o no tiene duelos", () => {
    const { container, rerender } = render(
      <SeccionRivalidadTft rivalidad={null} amigos={[]} ddragon={ddragonTft} />,
    );
    expect(container).toBeEmptyDOMElement();

    rerender(
      <SeccionRivalidadTft
        rivalidad={{ lobbies_compartidos: 0, duelos: [] }}
        amigos={[]}
        ddragon={ddragonTft}
      />,
    );
    expect(container).toBeEmptyDOMElement();
  });

  it("muestra duelos cara a cara con marcador, promedios y Top 4 juntos", () => {
    const datos = crearDatosTft();
    const rivalidad = {
      lobbies_compartidos: 49,
      duelos: [
        {
          a: "croac-las",
          b: "lodo-las",
          partidas: 39,
          victorias_a: 24,
          victorias_b: 15,
          empates: 0,
          promedio_a: 3.4,
          promedio_b: 4.8,
          top4_juntos: 11,
          ultima_fecha: AHORA - HORA,
        },
      ],
    };

    render(
      <SeccionRivalidadTft
        rivalidad={rivalidad}
        amigos={datos.amigos}
        ddragon={ddragonTft}
      />,
    );

    expect(
      screen.getByRole("heading", { name: /Rivalidad en el lobby/ }),
    ).toBeInTheDocument();
    expect(screen.getByText("49 lobbies compartidos")).toBeInTheDocument();

    const lista = screen.getByRole("list", { name: "Duelos cara a cara en TFT" });
    const tarjeta = within(lista).getByRole("listitem");
    expect(tarjeta).toHaveTextContent("Croac");
    expect(tarjeta).toHaveTextContent("Lodo");
    expect(tarjeta).toHaveTextContent("24");
    expect(tarjeta).toHaveTextContent("15");
    expect(tarjeta).toHaveTextContent("39 lobbies");
    expect(tarjeta).toHaveTextContent("3,4");
    expect(tarjeta).toHaveTextContent("4,8");
    expect(tarjeta).toHaveTextContent("11× Top 4 juntos");
  });
});

describe("HeroDashboard caducidad", () => {
  it("muestra 0/N en partida cuando los datos están caducos (> 60 min)", () => {
    const datosTft = crearDatosTft({
      actualizado: new Date(AHORA - 3 * HORA).toISOString(),
    });
    datosTft.amigos[0].jugando = { modo: "Clasificatoria" };
    datosTft.amigos[1].jugando = { modo: "Normal" };

    render(<HeroDashboard datos={null} datosTft={datosTft} modo="tft" ahora={AHORA} />);
    expect(screen.getByText("0/3")).toBeInTheDocument();
    expect(screen.queryByText(/en partida ahora/)).not.toBeInTheDocument();
  });

  it("conserva el conteo en partida cuando los datos son recientes", () => {
    const datosTft = crearDatosTft({
      actualizado: new Date(AHORA - 5 * 60 * 1000).toISOString(),
    });
    datosTft.amigos[0].jugando = { modo: "Clasificatoria" };

    render(<HeroDashboard datos={null} datosTft={datosTft} modo="tft" ahora={AHORA} />);
    expect(screen.getByText("1/3")).toBeInTheDocument();
    expect(screen.getByText("1 de 3 en partida ahora")).toBeInTheDocument();
  });

  it("renderiza el título LCP inmediatamente con placeholders mientras cargan los datos", () => {
    render(<HeroDashboard datos={null} datosTft={null} modo="lol" ahora={AHORA} />);
    expect(
      screen.getByRole("heading", { level: 2, name: /Tu grupo de LoL, medido al detalle/ }),
    ).toBeInTheDocument();
    expect(screen.getAllByText("—")).toHaveLength(3);
  });
});
