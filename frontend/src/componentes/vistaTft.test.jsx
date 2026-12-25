import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import App from "../App.jsx";
import { useAmigosAbiertosLocal } from "../rutas/useAmigosAbiertos.js";
import { VistaTft } from "./VistaTft.jsx";
import { EsqueletoPagina } from "./Esqueleto.jsx";
import { FilaAmigoTftEsqueleto } from "./FilaAmigoTft.jsx";
import { FilaPartidaTft } from "./FilaPartidaTft.jsx";
import { SeccionEnPartidaTft } from "./SeccionEnPartidaTft.jsx";
import { crearDatos } from "../test/fixtures/lol.js";
import { AHORA, crearDatosTft, ddragonTft, fetchPorRuta, historialCroac, partidaEnVivoTft, partidaTft } from "../test/fixtures/tft.js";

const MIN = 60 * 1000;

/** VistaTft con el estado real del acordeón. */
function Vista({ datos, error = null, ahora = AHORA }) {
  const abiertos = useAmigosAbiertosLocal();
  return <VistaTft datos={datos} error={error} ahora={ahora} {...abiertos} />;
}

function renderVista(datos, opciones) {
  return render(<Vista datos={datos} {...opciones} />);
}

async function abrir(riotId) {
  const boton = screen.getByRole("button", { name: riotId });
  await userEvent.click(boton);
  return boton;
}

describe("vista de TFT con datos", () => {
  it("muestra Estado de conexión, ranking y una fila por amigo (oculta En partida si está vacía)", () => {
    renderVista(crearDatosTft());
    expect(screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent)).toEqual([
      "Tu grupo de TFT, medido al detalle",
      "Estado de conexión(0/3 en línea)",
      "Ranking",
      "Amigos",
    ]);
    expect(screen.queryByRole("heading", { name: /En partida/ })).not.toBeInTheDocument();
    expect(screen.queryByText("Nadie en partida.")).not.toBeInTheDocument();

    const ranking = screen.getAllByRole("link");
    expect(ranking[0]).toHaveTextContent("Croac#LAS");
    expect(ranking[0]).toHaveTextContent("Primero · Platino II · 61 LP");
    expect(ranking[0]).toHaveAttribute("href", "/tft");
    expect(ranking[2]).toHaveTextContent("Sin Ranked · top 4 —");

    const seccionAmigos = screen.getByRole("heading", { name: "Amigos" }).closest("section");
    const filas = within(seccionAmigos).getAllByRole("button");
    // Las filas van por partidas registradas (12, 3, 0), no por el orden del JSON.
    expect(filas.map((b) => b.textContent)).toEqual(["Croac#LAS", "Lodo#LAS", "Renacuaja#LAS"]);
    const croac = filas[0].closest("li");
    expect(croac).toHaveTextContent("Platino II · 61 LP");
    expect(croac).toHaveTextContent("58%");
    expect(croac).toHaveTextContent("3,9");
    expect(croac).toHaveTextContent("12");
    expect(filas[2].closest("li")).toHaveTextContent("Sin rango");
  });

  it("muestra el ícono de invocador y el nivel como en League", () => {
    renderVista(crearDatosTft());
    const croac = screen.getByRole("button", { name: "Croac#LAS" }).closest("li");
    const icono = within(croac).getByRole("img", { name: "Ícono de Croac#LAS" });
    expect(icono.tagName).toBe("IMG");
    expect(icono).toHaveAttribute("src", "https://ddragon.leagueoflegends.com/cdn/99.1.1/img/profileicon/4022.png");
    expect(within(croac).getByText("Nivel 834")).toBeInTheDocument();
  });

  it("sin perfil muestra las iniciales y Nivel desconocido", () => {
    renderVista(crearDatosTft());
    const renacuaja = screen.getByRole("button", { name: "Renacuaja#LAS" }).closest("li");
    const icono = within(renacuaja).getByRole("img", { name: "Ícono de Renacuaja#LAS" });
    expect(icono.tagName).toBe("SPAN");
    expect(icono).toHaveTextContent("R");
    expect(within(renacuaja).getByText("Nivel desconocido")).toBeInTheDocument();
    // Nivel 0 no es un nivel real: también se muestra como desconocido.
    const lodo = screen.getByRole("button", { name: "Lodo#LAS" }).closest("li");
    expect(within(lodo).getByText("Nivel desconocido")).toBeInTheDocument();
  });

  it("sin Data Dragon muestra las iniciales pero conserva el nivel", () => {
    renderVista(crearDatosTft({ ddragon: null }));
    const croac = screen.getByRole("button", { name: "Croac#LAS" }).closest("li");
    const icono = within(croac).getByRole("img", { name: "Ícono de Croac#LAS" });
    expect(icono.tagName).toBe("SPAN");
    expect(icono).toHaveTextContent("C");
    expect(within(croac).getByText("Nivel 834")).toBeInTheDocument();
  });

  it("el anillo de En partida rodea el ícono de perfil", () => {
    const datos = crearDatosTft();
    datos.amigos[0].jugando = { modo: "Clasificatoria" };
    const { container } = renderVista(datos);
    const anillo = container.querySelector(".saco-vocal");
    expect(anillo).not.toBeNull();
    expect(within(anillo).getByRole("img", { name: "Ícono de Croac#LAS" })).toHaveAttribute(
      "src",
      "https://ddragon.leagueoflegends.com/cdn/99.1.1/img/profileicon/4022.png",
    );
  });

  it("todas las filas usan la misma grilla de alto fijo", () => {
    const { container } = renderVista(crearDatosTft());
    const grillas = [...container.querySelectorAll("section[aria-labelledby='titulo-tft-amigos'] ul > li > div:first-child")].map(
      (d) => d.className,
    );
    expect(grillas).toHaveLength(3);
    expect(new Set(grillas).size).toBe(1);
    expect(grillas[0]).toContain("sm:h-[78px]");
  });

  it("el esqueleto de carga usa la misma grilla que las filas reales", () => {
    const real = renderVista(crearDatosTft()).container.querySelector("section[aria-labelledby='titulo-tft-amigos'] ul > li > div");
    const { container } = render(<EsqueletoPagina FilaEsqueleto={FilaAmigoTftEsqueleto} etiqueta="Cargando datos de TFT…" />);
    const esqueleto = container.querySelector("ul > li[data-esqueleto] > div");
    const grilla = (el) => el.className.split(" ").filter((c) => c.includes("grid") || c.includes("h-["));
    expect(grilla(esqueleto)).toEqual(grilla(real));
  });

  it("el acordeón abre y cierra el panel del amigo", async () => {
    renderVista(crearDatosTft());
    const boton = await abrir("Croac#LAS");
    expect(boton).toHaveAttribute("aria-expanded", "true");
    const panel = document.getElementById(boton.getAttribute("aria-controls"));
    expect(panel).toBeVisible();

    // El rango ya se ve en la fila y en el Ranking: el panel no repite el bloque de rangos.
    expect(within(panel).queryByRole("list", { name: "Rangos" })).not.toBeInTheDocument();
    expect(panel).not.toHaveTextContent("Hyper Roll");
    expect(panel).not.toHaveTextContent("Platino II · 61 LP");

    const desglose = within(panel).getByRole("list", { name: "Desglose por modo" });
    expect(desglose).toHaveTextContent("Clasificatoria · 10 partidas");
    expect(desglose).toHaveTextContent("Top 4 60% · Prom. 3,8");

    expect(within(panel).getAllByRole("article")).toHaveLength(6);

    await userEvent.click(boton);
    expect(boton).toHaveAttribute("aria-expanded", "false");
    expect(panel).not.toBeVisible();
  });

  it("amigo sin partidas ni rangos muestra estados vacíos", async () => {
    renderVista(crearDatosTft());
    const boton = await abrir("Renacuaja#LAS");
    const panel = document.getElementById(boton.getAttribute("aria-controls"));
    expect(panel).not.toHaveTextContent("Sin rango en ninguna cola de TFT esta temporada.");
    expect(panel).toHaveTextContent("Sin partidas registradas todavía.");
    expect(panel).toHaveTextContent("Todavía no hay partidas de TFT registradas.");
  });

  it("clic en el ranking abre el modal de estadísticas y se puede cerrar", async () => {
    renderVista(crearDatosTft());
    const enlaceCroac = screen.getByRole("link", { name: /Croac#LAS/ });
    await userEvent.click(enlaceCroac);
    expect(await screen.findByRole("dialog")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Croac#LAS", level: 2 })).toBeInTheDocument();
    expect(screen.getByText("Posiciones")).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Cerrar" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("sin amigos muestra un estado vacío", () => {
    renderVista(crearDatosTft({ amigos: [], ranking: [] }));
    expect(screen.getByText(/No hay amigos configurados/)).toBeInTheDocument();
    expect(screen.getByText("Todavía no hay ranking.")).toBeInTheDocument();
  });
});

describe("orden de las filas de amigos en TFT", () => {
  const conTotal = (amigo, total) => ({ ...amigo, estadisticas: { ...amigo.estadisticas, total } });

  it("más partidas primero; empate por top 4 % (null al final) y luego Riot ID", () => {
    const base = crearDatosTft();
    const [croac, renacuaja, lodo] = base.amigos;
    const amigos = [
      conTotal(croac, { partidas: 5, top4_pct: null }),
      conTotal(renacuaja, { partidas: 5, top4_pct: 40 }),
      conTotal(lodo, { partidas: 20, top4_pct: 10 }),
      conTotal({ ...croac, slug: "barro-las", riot_id: "barro#LAS" }, { partidas: 5, top4_pct: 40 }),
    ];
    renderVista(crearDatosTft({ amigos }));
    const filas = within(screen.getByRole("region", { name: "Amigos" })).getAllByRole("button", { expanded: false });
    expect(filas.map((b) => b.textContent)).toEqual(["Lodo#LAS", "barro#LAS", "Renacuaja#LAS", "Croac#LAS"]);
  });

  it("el ranking conserva el orden de ranking", () => {
    renderVista(crearDatosTft());
    expect(screen.getAllByRole("link").map((l) => l.textContent)).toEqual([
      expect.stringContaining("Croac#LAS"),
      expect.stringContaining("Lodo#LAS"),
      expect.stringContaining("Renacuaja#LAS"),
    ]);
  });
});

describe("filtros por modo en TFT", () => {
  async function abrirCroac() {
    renderVista(crearDatosTft());
    const boton = await abrir("Croac#LAS");
    return document.getElementById(boton.getAttribute("aria-controls"));
  }

  it("muestra Todos / Rankeds / Normales / Otros, sin ARAM", async () => {
    const panel = await abrirCroac();
    const grupo = within(panel).getByRole("group", { name: "Filtrar por modo" });
    expect(within(grupo).getAllByRole("button").map((b) => b.textContent)).toEqual(["Todos", "Rankeds", "Normales", "Otros"]);
    expect(within(panel).queryByRole("button", { name: "ARAM" })).not.toBeInTheDocument();
    expect(within(grupo).getByRole("button", { name: "Todos" })).toHaveAttribute("aria-pressed", "true");
  });

  it("aplica el filtro a las partidas, al resumen y al desglose", async () => {
    const panel = await abrirCroac();
    const stats = within(panel).getByRole("region", { name: "Estadísticas del filtro" });
    expect(stats).toHaveTextContent("Todos: 12 partidas · top 4 58% · prom. 3,9");
    expect(within(panel).getAllByRole("article")).toHaveLength(6);

    await userEvent.click(within(panel).getByRole("button", { name: "Rankeds" }));
    expect(within(panel).getByRole("button", { name: "Rankeds" })).toHaveAttribute("aria-pressed", "true");
    expect(within(panel).getByRole("button", { name: "Todos" })).toHaveAttribute("aria-pressed", "false");
    expect(within(panel).getAllByRole("article")).toHaveLength(5);
    expect(stats).toHaveTextContent("Rankeds: 10 partidas · top 4 60% · prom. 3,8");
    const desglose = within(panel).getByRole("list", { name: "Desglose por modo" });
    expect(within(desglose).getAllByRole("listitem")).toHaveLength(1);
    expect(desglose).toHaveTextContent("Clasificatoria");

    await userEvent.click(within(panel).getByRole("button", { name: "Normales" }));
    expect(within(panel).getAllByRole("article")).toHaveLength(1);
    expect(stats).toHaveTextContent("Normales: 2 partidas · top 4 50% · prom. 4,5");
    expect(within(panel).getByRole("list", { name: "Desglose por modo" })).toHaveTextContent("Normal");
  });

  it("filtro sin partidas: estado vacío que sugiere Todos", async () => {
    const panel = await abrirCroac();
    await userEvent.click(within(panel).getByRole("button", { name: "Otros" }));
    expect(within(panel).queryByRole("article")).not.toBeInTheDocument();
    expect(panel).toHaveTextContent("No hay partidas de Otros entre las últimas 10. Prueba con Todos.");
    expect(panel).toHaveTextContent("Sin partidas registradas en este filtro.");
    expect(within(panel).getByRole("region", { name: "Estadísticas del filtro" })).toHaveTextContent(
      "Otros: 0 partidas · top 4 — · prom. —",
    );

    await userEvent.click(within(panel).getByRole("button", { name: "Todos" }));
    expect(within(panel).getAllByRole("article")).toHaveLength(6);
  });

  it("amigo sin partidas: mantiene el mensaje de sin partidas en cualquier filtro", async () => {
    renderVista(crearDatosTft());
    const boton = await abrir("Renacuaja#LAS");
    const panel = document.getElementById(boton.getAttribute("aria-controls"));
    await userEvent.click(within(panel).getByRole("button", { name: "Rankeds" }));
    expect(panel).toHaveTextContent("Todavía no hay partidas de TFT registradas.");
    expect(panel).not.toHaveTextContent("Prueba con Todos");
  });

  it("partida con categoría desconocida cae en Otros", async () => {
    const datos = crearDatosTft();
    datos.amigos[0].partidas = [partidaTft(2, { id: "LA2_TFT_RARO", categoria: "rarisima", modo: "Modo especial" })];
    renderVista(datos);
    const boton = await abrir("Croac#LAS");
    const panel = document.getElementById(boton.getAttribute("aria-controls"));
    await userEvent.click(within(panel).getByRole("button", { name: "Otros" }));
    expect(within(panel).getAllByRole("article")).toHaveLength(1);
  });
});

describe("partida de TFT", () => {
  function renderPartida(puesto, cambios, ddragon = ddragonTft) {
    return render(<FilaPartidaTft partida={partidaTft(puesto, cambios)} ddragon={ddragon} ahora={AHORA} slugPropio="croac-las" />);
  }

  it.each([
    [1, "primero", "text-oro"],
    [2, "top4", "text-victoria"],
    [4, "top4", "text-victoria"],
    [5, "abajo", "text-derrota"],
    [8, "abajo", "text-derrota"],
  ])("puesto %i: número en texto y color %s", (puesto, grupo, texto) => {
    renderPartida(puesto);
    const articulo = screen.getByRole("article");
    // El tono del canto (oro, verde o rojo) sale de data-puesto en index.css.
    expect(articulo).toHaveAttribute("data-puesto", grupo);
    expect(articulo).toHaveClass("canto");
    const marca = articulo.querySelector("[data-puesto]:not(article)");
    expect(marca).toHaveClass(texto);
    expect(marca).toHaveTextContent(`${puesto}.º puesto`);
  });

  it("muestra modo, fecha, duración, nivel, rasgos y unidades con estrellas e ítems", () => {
    renderPartida(1);
    const articulo = screen.getByRole("article", { name: "1.º puesto, Clasificatoria" });
    expect(articulo).toHaveTextContent("Clasificatoria");
    expect(articulo).toHaveTextContent("hace 1 hora");
    expect(articulo).toHaveTextContent("35 min");
    expect(articulo).toHaveTextContent("Nivel 8 · 2 eliminados");

    const rasgos = within(articulo).getAllByRole("listitem").filter((li) => li.hasAttribute("data-estilo"));
    expect(rasgos.map((r) => r.getAttribute("data-estilo"))).toEqual(["4", "1", "3"]);
    expect(rasgos[2]).toHaveAttribute("data-unico", "true");
    expect(screen.getByAltText("Anfibio (4), nivel prismático")).toHaveAttribute(
      "src",
      "https://ddragon.leagueoflegends.com/cdn/99.1.1/img/tft-trait/Trait_Icon_X_Anfibio.png",
    );
    expect(rasgos[0].querySelector("span")).toHaveClass("bg-rasgo-prisma");

    expect(screen.getByAltText("Nenúfar, 2 estrellas, costo 5")).toBeInTheDocument();
    expect(screen.getByAltText("Charca, 3 estrellas, costo 4").parentElement).toHaveClass("border-costo-4");
    const items = screen.getByRole("list", { name: "Ítems de Nenúfar" });
    expect(within(items).getAllByRole("img").map((i) => i.getAttribute("alt") ?? i.getAttribute("aria-label"))).toEqual([
      "Espada de Caña",
      "Escudo de Hoja",
      "Desconocido",
    ]);
  });

  it("oculta el daño si es 0 y lo muestra si no", () => {
    const { unmount } = renderPartida(3);
    expect(screen.getByRole("article")).not.toHaveTextContent("de daño");
    unmount();
    renderPartida(3, { danio: 12345 });
    expect(screen.getByRole("article")).toHaveTextContent("12.345 de daño");
  });

  it("resalta al amigo y al resto del grupo en el lobby", () => {
    renderPartida(2);
    const lobby = screen.getByRole("list", { name: "Lobby" });
    const filas = within(lobby).getAllByRole("listitem");
    expect(filas).toHaveLength(8);
    expect(filas[1]).toHaveAttribute("data-propio", "true");
    expect(filas[1]).toHaveTextContent("Croac#LAS");
    expect(filas[7]).toHaveAttribute("data-amigo", "true");
    expect(filas[7]).toHaveTextContent("Renacuaja#LAS (del grupo)");
    expect(filas[3]).toHaveTextContent("Jugador oculto");
    expect(filas[0]).not.toHaveAttribute("data-amigo");
  });

  it("sin ddragon no muestra imágenes: usa nombres e iniciales", () => {
    const { container } = renderPartida(1, {}, null);
    expect(container.querySelector("img")).toBeNull();
    expect(screen.getByRole("img", { name: "Anfibio (4), nivel prismático" })).toHaveTextContent("A");
    expect(screen.getByRole("img", { name: "Charca, 3 estrellas, costo 5" })).toBeInTheDocument();
    expect(screen.getAllByRole("img", { name: "Espada" })).toHaveLength(2);
  });

  it("tolera una partida sin tablero ni lobby", () => {
    render(<FilaPartidaTft partida={{ id: "x", puesto: null }} ddragon={null} ahora={AHORA} />);
    const articulo = screen.getByRole("article", { name: "— puesto, Modo especial" });
    expect(articulo).toHaveTextContent("Sin datos del tablero.");
    expect(screen.queryByRole("list", { name: "Lobby" })).not.toBeInTheDocument();
  });
});

describe("en partida y avisos", () => {
  it("muestra la partida en vivo con los amigos resaltados", () => {
    const datos = crearDatosTft();
    const actualizadoMs = AHORA - 5 * MIN;
    datos.en_vivo = [partidaEnVivoTft(actualizadoMs)];
    datos.amigos[0].jugando = { partida_id: 777, queue_id: 1100, modo: "Clasificatoria", categoria: "ranked", inicio: null, duracion: 600 };
    const { container } = renderVista(datos);

    const enVivo = screen.getByRole("list", { name: "Partidas en curso" });
    expect(enVivo).toHaveTextContent("15 min de partida");
    expect(enVivo).toHaveTextContent("Croac y Renacuaja");
    const jugadores = within(enVivo).getAllByRole("listitem").filter((li) => li.closest("[aria-label='Jugadores del lobby']"));
    expect(jugadores).toHaveLength(8);
    const amigosEnLobby = jugadores.filter((j) => j.dataset.amigo === "true");
    expect(amigosEnLobby).toHaveLength(2);
    expect(amigosEnLobby[0]).toHaveTextContent("Croac#LAS");
    expect(amigosEnLobby[0]).toHaveTextContent("Platino II · 61 LP");
    expect(amigosEnLobby[0]).toHaveTextContent("Dúo");
    expect(amigosEnLobby[1]).toHaveTextContent("Renacuaja#LAS");
    expect(amigosEnLobby[1]).toHaveTextContent("Sin clasificar");
    expect(jugadores[3]).toHaveTextContent("Jugador oculto");

    const fila = screen.getByRole("button", { name: "Croac#LAS" }).closest("li");
    expect(fila).toHaveTextContent("En partida · Clasificatoria");
    expect(fila.querySelector('[data-en-partida="true"]')).not.toBeNull();
    expect(container.querySelectorAll('[data-en-partida="true"]')).toHaveLength(1);
  });

  it("en_vivo_disponible false: oculta la sección En partida", () => {
    renderVista(crearDatosTft({ en_vivo_disponible: false, en_vivo: [partidaEnVivoTft()] }));
    expect(screen.queryByRole("list", { name: "Partidas en curso" })).not.toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: /En partida/ })).not.toBeInTheDocument();
    expect(screen.queryByText("Nadie en partida.")).not.toBeInTheDocument();
  });

  it("muestra el aviso global sin romper la página", () => {
    const aviso = "No se pudieron consultar los datos de TFT: límite de Riot. Se muestran los últimos datos conocidos.";
    renderVista(crearDatosTft({ error: aviso }));
    expect(screen.getByRole("status")).toHaveTextContent(aviso);
    expect(screen.getByRole("button", { name: "Croac#LAS" })).toBeInTheDocument();
  });

  it("amigo con error: aviso discreto y sus últimos datos", () => {
    renderVista(crearDatosTft());
    const fila = screen.getByRole("button", { name: "Lodo#LAS" }).closest("li");
    expect(fila.querySelector('[data-aviso-error="true"]')).toHaveTextContent("Sin actualizar: se muestran sus últimos datos");
    expect(fila).toHaveTextContent("Plata IV");
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("sin ddragon la vista se ve igual, sin imágenes", async () => {
    const { container } = renderVista(crearDatosTft({ ddragon: null }));
    await abrir("Croac#LAS");
    expect(screen.getAllByRole("article")).toHaveLength(6);
    expect(container.querySelector("img")).toBeNull();
  });

  it("datos de hace 20 min: aviso, partida atenuada y fila sin anillo", () => {
    const actualizadoMs = AHORA - 20 * MIN;
    const datos = crearDatosTft({ actualizado: new Date(actualizadoMs).toISOString(), en_vivo: [partidaEnVivoTft(actualizadoMs)] });
    datos.amigos[0].jugando = { modo: "Clasificatoria", categoria: "ranked" };
    const { container } = renderVista(datos);
    expect(screen.getByText(/Puede que estas partidas ya hayan terminado/)).toHaveTextContent("Datos de hace 20 min.");
    expect(container.querySelector('article[data-atenuada="true"]')).toHaveTextContent("10 min de partida (al consultar)");
    expect(container.querySelector('[data-en-partida="true"]')).toBeNull();
    expect(container.querySelector('[data-atenuado="true"]')).toHaveTextContent("En partida · Clasificatoria");
  });

  it("datos de hace 90 min: oculta En partida", () => {
    const actualizadoMs = AHORA - 90 * MIN;
    const datos = crearDatosTft({ actualizado: new Date(actualizadoMs).toISOString(), en_vivo: [partidaEnVivoTft(actualizadoMs)] });
    datos.amigos[0].jugando = { modo: "Clasificatoria", categoria: "ranked" };
    renderVista(datos);
    expect(screen.queryByRole("list", { name: "Partidas en curso" })).not.toBeInTheDocument();
    expect(screen.queryByText("En partida · Clasificatoria")).not.toBeInTheDocument();
  });

  it("la sección En partida no muestra nada si la lista viene vacía", () => {
    const { container } = render(<SeccionEnPartidaTft enVivo={null} amigos={[]} actualizadoMs={AHORA} ahora={AHORA} />);
    expect(container).toBeEmptyDOMElement();
  });

  it("avisa cuando un amigo está en partida pero el lobby en vivo no está disponible", () => {
    const amigos = [
      { slug: "iskrat-las", nombre: "ISkrat", jugando: { modo: "Clasificatoria" } },
    ];
    render(<SeccionEnPartidaTft enVivo={[]} amigos={amigos} actualizadoMs={AHORA} ahora={AHORA} />);
    expect(screen.getByText(/ISkrat está en partida de TFT/)).toBeInTheDocument();
    expect(screen.getByText(/No se pudo cargar el lobby completo/)).toBeInTheDocument();
  });

  it("muestra la partida en curso cuando enVivo contiene jugadores", () => {
    const partidaTft = {
      id: 999999991,
      queue_id: 1100,
      modo: "Clasificatoria",
      categoria: "ranked",
      inicio: AHORA - 16 * 60 * 1000,
      duracion: 16 * 60,
      amigos: ["iskrat-las", "nic-las"],
      jugadores: [
        {
          nombre: "ISkrat#LAS",
          amigo: "iskrat-las",
          icono: 847,
          nivel: 847,
          rango: { tier: "PLATINUM", division: "III", lp: 52 },
          top4_pct: 54,
          partidas: 61,
          premade: 1,
        },
        {
          nombre: "Nic#LAS",
          amigo: "nic-las",
          icono: 7198,
          nivel: 1077,
          rango: { tier: "PLATINUM", division: "II", lp: 85 },
          top4_pct: 54,
          partidas: 185,
          premade: 1,
        },
      ],
    };

    render(
      <SeccionEnPartidaTft
        enVivo={[partidaTft]}
        amigos={[
          { slug: "iskrat-las", nombre: "ISkrat" },
          { slug: "nic-las", nombre: "Nic" },
        ]}
        actualizadoMs={AHORA}
        ahora={AHORA}
      />,
    );

    expect(screen.queryByText("Nadie en partida.")).not.toBeInTheDocument();
    expect(screen.getByRole("list", { name: "Partidas en curso" })).toBeInTheDocument();
    const lobby = screen.getByRole("list", { name: "Jugadores del lobby" });
    expect(within(lobby).getByText("ISkrat#LAS")).toBeInTheDocument();
    expect(within(lobby).getByText("Nic#LAS")).toBeInTheDocument();
  });
});

describe("carga de tft.json en la app", () => {
  beforeEach(() => {
    window.history.replaceState(null, "", "/#/tft");
  });

  it("404: estado vacío claro", async () => {
    render(<App fetchFn={fetchPorRuta({ lol: crearDatos(), tft: 404 })} />);
    expect(await screen.findByText(/Todavía no hay datos de TFT/)).toHaveTextContent(
      "Corre el recolector (python -m lolsapo) para generar datos/tft.json.",
    );
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("archivo dañado: error accionable con el nombre del archivo", async () => {
    render(<App fetchFn={fetchPorRuta({ lol: crearDatos(), tft: { sin: "amigos" } })} />);
    expect(await screen.findByRole("alert")).toHaveTextContent("Vuelve a correr el recolector para generar datos/tft.json de nuevo.");
  });

  it("muestra la fecha de tft.json en el encabezado", async () => {
    const tft = crearDatosTft({ actualizado: new Date(Date.now() - 7 * MIN).toISOString() });
    render(<App fetchFn={fetchPorRuta({ lol: crearDatos({ actualizado: new Date().toISOString() }), tft })} />);
    await screen.findByRole("button", { name: "Croac#LAS" });
    expect(screen.getByText(/Datos de Riot:/)).toHaveTextContent("Datos de Riot: hace 7 minutos");
  });

  it("carga tft.json al inicio para unificar conexión y no lo pide de nuevo al cambiar a TFT", async () => {
    window.history.replaceState(null, "", "/");
    const fetchFn = vi.fn(fetchPorRuta({ lol: crearDatos({ actualizado: new Date().toISOString() }), tft: crearDatosTft() }));
    render(<App fetchFn={fetchFn} />);
    await screen.findByRole("heading", { name: "Amigos" });
    expect(fetchFn.mock.calls.map(([ruta]) => ruta)).toEqual(["./datos/lol.json", "./datos/tft.json"]);

    await userEvent.click(screen.getByRole("tab", { name: "TFT" }));
    await screen.findByRole("button", { name: "Croac#LAS" });
    expect(fetchFn.mock.calls.map(([ruta]) => ruta)).toEqual(["./datos/lol.json", "./datos/tft.json"]);
  });
});

describe("historial de puestos en el panel", () => {
  async function abrirPanel(riotId, datos = crearDatosTft()) {
    renderVista(datos);
    const boton = await abrir(riotId);
    return document.getElementById(boton.getAttribute("aria-controls"));
  }

  const NOMBRE_GRILLA = "Puestos, del más reciente al más antiguo";
  const celdas = (panel) => within(within(panel).getByRole("list", { name: NOMBRE_GRILLA })).getAllByRole("listitem");

  it("muestra la grilla con N real, más reciente primero y colores por puesto", async () => {
    const panel = await abrirPanel("Croac#LAS");
    const seccion = within(panel).getByRole("region", { name: "Historial de puestos" });
    expect(within(seccion).getByRole("heading", { level: 3 })).toHaveTextContent("Posición en las últimas 12 partidas");
    expect(seccion).toHaveTextContent("Más reciente primero");

    const lista = celdas(panel);
    expect(lista).toHaveLength(12);
    expect(lista.map((c) => c.textContent.split("Partida")[0])).toEqual([
      "#2", "#1", "#5", "#8", "#3", "#4", "#6", "#1", "#7", "#2", "#4", "#5",
    ]);
    expect(lista[0]).toHaveAttribute("title", "Partida 1 (más reciente): 2.º · Clasificatoria");
    expect(lista[0]).toHaveTextContent("Partida 1 (más reciente): 2.º · Clasificatoria");
    expect(lista[2]).toHaveAttribute("title", "Partida 3: 5.º · Normal");

    expect(lista[1]).toHaveAttribute("data-puesto", "primero");
    expect(lista[1]).toHaveClass("bg-oro-fondo", "text-oro");
    expect(lista[0]).toHaveAttribute("data-puesto", "top4");
    expect(lista[0]).toHaveClass("bg-victoria-fondo", "text-victoria");
    expect(lista[3]).toHaveAttribute("data-puesto", "abajo");
    expect(lista[3]).toHaveClass("bg-fondo", "text-derrota");
  });

  it("aplica el filtro de modo a la grilla", async () => {
    const panel = await abrirPanel("Croac#LAS");
    await userEvent.click(within(panel).getByRole("button", { name: "Rankeds" }));
    const seccion = within(panel).getByRole("region", { name: "Historial de puestos" });
    expect(within(seccion).getByRole("heading", { level: 3 })).toHaveTextContent("Posición en las últimas 8 partidas");
    expect(seccion).toHaveTextContent("Rankeds · Más reciente primero");
    expect(celdas(panel).map((c) => c.getAttribute("data-puesto"))).toEqual([
      "top4", "primero", "abajo", "top4", "abajo", "abajo", "top4", "abajo",
    ]);

    await userEvent.click(within(panel).getByRole("button", { name: "Otros" }));
    expect(within(seccion).getByRole("heading", { level: 3 })).toHaveTextContent("Posición en la última partida");
    expect(celdas(panel)[0]).toHaveAttribute("title", "Partida 1 (más reciente): 3.º · Dúo dinámico");
  });

  it("filtro sin puestos: texto discreto en lugar de la grilla", async () => {
    const datos = crearDatosTft();
    datos.amigos[0].historial = historialCroac.filter((x) => x.categoria === "normal").slice(0, 2);
    const panel = await abrirPanel("Croac#LAS", datos);
    await userEvent.click(within(panel).getByRole("button", { name: "Rankeds" }));
    const seccion = within(panel).getByRole("region", { name: "Historial de puestos" });
    expect(seccion).toHaveTextContent("No hay partidas de Rankeds en las últimas 2. Prueba con Todos.");
    expect(within(seccion).getByRole("heading", { level: 3 })).toHaveTextContent(/^Posición en las últimas partidas$/);
    expect(within(panel).queryByRole("list", { name: NOMBRE_GRILLA })).not.toBeInTheDocument();
  });

  it("sin historial (vacío o archivo viejo) no muestra la grilla y el panel sigue entero", async () => {
    const panel = await abrirPanel("Renacuaja#LAS");
    expect(within(panel).queryByRole("region", { name: "Historial de puestos" })).not.toBeInTheDocument();
    expect(panel).not.toHaveTextContent("Sin rango en ninguna cola de TFT esta temporada.");
    // Los filtros quedan solos en su fila, sin contenedor vacío al lado.
    const filtros = within(panel).getByRole("group", { name: "Filtrar por modo" });
    expect(filtros.parentElement.parentElement.children).toHaveLength(1);

    const botonLodo = await abrir("Lodo#LAS");
    const lodo = document.getElementById(botonLodo.getAttribute("aria-controls"));
    expect(within(lodo).queryByRole("region", { name: "Historial de puestos" })).not.toBeInTheDocument();
    expect(within(lodo).queryByRole("list", { name: "Rangos" })).not.toBeInTheDocument();
    expect(within(lodo).getByRole("group", { name: "Filtrar por modo" })).toBeInTheDocument();
  });

  it("el panel ordena filtros, resumen, grilla y últimas partidas", async () => {
    const panel = await abrirPanel("Croac#LAS");
    const contando = within(panel).getByText(/^Contando desde/);
    const filtros = within(panel).getByRole("group", { name: "Filtrar por modo" });
    const resumen = within(panel).getByRole("region", { name: "Estadísticas del filtro" });
    const grilla = within(panel).getByRole("region", { name: "Historial de puestos" });
    const partidas = within(panel).getByRole("region", { name: "Últimas partidas" });
    const orden = [contando, filtros, resumen, grilla, partidas];
    for (let i = 1; i < orden.length; i++) {
      expect(orden[i - 1].compareDocumentPosition(orden[i]) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    }
    // Filtros y grilla comparten fila en escritorio (lg:flex-row) y se apilan en móvil.
    const fila = filtros.parentElement.parentElement;
    expect(fila).toContainElement(grilla);
    expect(fila).toHaveClass("flex-col", "lg:flex-row", "lg:items-start");
  });
});

describe("selector de vista detallada / compacta en TFT", () => {
  beforeEach(() => {
    window.localStorage?.clear();
  });

  it("permite cambiar a vista compacta y persistir en localStorage", async () => {
    renderVista(crearDatosTft());
    const boton = await abrir("Croac#LAS");
    const panel = document.getElementById(boton.getAttribute("aria-controls"));

    const botonCompacta = within(panel).getByRole("button", { name: "Vista compacta" });
    await userEvent.click(botonCompacta);

    expect(botonCompacta).toHaveAttribute("aria-pressed", "true");
    expect(within(panel).getByRole("button", { name: "Vista detallada" })).toHaveAttribute("aria-pressed", "false");
    expect(window.localStorage.getItem("lolsapo_vista_historial_tft")).toBe("compacta");

    // Sigue mostrando los artículos de partidas en vista compacta
    expect(within(panel).getAllByRole("article")).toHaveLength(6);
  });

  it("no muestra el selector si el amigo no tiene partidas", async () => {
    renderVista(crearDatosTft());
    const boton = await abrir("Renacuaja#LAS");
    const panel = document.getElementById(boton.getAttribute("aria-controls"));

    expect(within(panel).queryByRole("group", { name: "Tipo de vista de partidas" })).not.toBeInTheDocument();
  });
});

describe("destacados de la semana y del mes en TFT", () => {
  it("muestra destacados de la semana y del mes si vienen en datos", () => {
    const datos = crearDatosTft();
    datos.destacados = {
      semana_desde: 1790884800000,
      mejor_jugador_semana: null,
      mejor_top4_semana: null,
      balance_semana: null,
      mas_partidas_semana: null,
      peor_jugador_semana: null,
      mes: {
        anio: 2026,
        mes: 10,
        nombre: "octubre",
        desde: 1790800000000,
        hasta: 1793500000000,
        cerrado: false,
      },
      mejor_jugador_mes: null,
      mejor_top4_mes: null,
      balance_mes: null,
      mas_partidas_mes: null,
      peor_jugador_mes: null,
    };
    renderVista(datos);
    expect(screen.getByRole("heading", { name: "Destacados de la semana (TFT)" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: /Destacados de octubre/ })).toBeInTheDocument();
  });

  it("no muestra secciones de destacados si destacados no viene en datos", () => {
    const datos = crearDatosTft();
    delete datos.destacados;
    renderVista(datos);
    expect(screen.queryByRole("heading", { name: "Destacados de la semana (TFT)" })).not.toBeInTheDocument();
  });

  it("muestra KPIs reales en HeroDashboard TFT, destacados anuales y abre ModalRecapTft", async () => {
    const datos = crearDatosTft();
    const primero = datos.amigos[0];
    datos.destacados = {
      semana_desde: 1790884800000,
      balance_semana: {
        partidas: 4,
        primeros: 1,
        top4: 3,
        top4_pct: 75,
        promedio: 3.1,
        amigos: [primero.slug],
        jugadas: { [primero.slug]: 4 },
      },
      balance_mes: {
        partidas: 10,
        primeros: 3,
        top4: 7,
        top4_pct: 70,
        promedio: 3.3,
        amigos: [primero.slug],
        jugadas: { [primero.slug]: 10 },
      },
      mes: {
        anio: 2026,
        mes: 12,
        nombre: "diciembre",
        desde: 1796094000000,
        hasta: 1798772400000,
        cerrado: false,
      },
      anual: {
        anios: [2026],
        anio_actual: 2026,
        por_anio: {
          2026: {
            mas_primeros: { amigos: [primero.slug], partidas: 12, primeros: 3, top4: 8, top4_pct: 66.7, promedio: 3.2 },
            mejor_promedio: { amigos: [primero.slug], partidas: 12, primeros: 3, top4: 8, top4_pct: 66.7, promedio: 3.2 },
            mejor_top4_pct: { amigos: [primero.slug], partidas: 12, primeros: 3, top4: 8, top4_pct: 66.7, promedio: 3.2 },
            record_danio: { amigos: [primero.slug], danio: 192, puesto: 1, modo: "Clasificatoria" },
            mas_octavos: { amigos: [primero.slug], partidas: 12, octavos: 2 },
            peor_promedio: { amigos: [primero.slug], partidas: 12, top4_pct: 66.7, promedio: 4.8 },
            tops: {
              mas_primeros: [{ amigos: [primero.slug], partidas: 12, primeros: 3, top4: 8, top4_pct: 66.7, promedio: 3.2 }],
              mejor_promedio: [{ amigos: [primero.slug], partidas: 12, primeros: 3, top4: 8, top4_pct: 66.7, promedio: 3.2 }],
              mejor_top4_pct: [{ amigos: [primero.slug], partidas: 12, primeros: 3, top4: 8, top4_pct: 66.7, promedio: 3.2 }],
              record_danio: [{ amigos: [primero.slug], danio: 192, puesto: 1, modo: "Clasificatoria" }],
              mas_octavos: [{ amigos: [primero.slug], partidas: 12, octavos: 2 }],
              peor_promedio: [{ amigos: [primero.slug], partidas: 12, top4_pct: 66.7, promedio: 4.8 }],
            },
          },
        },
      },
    };
    datos.recap = {
      anio_actual: 2026,
      anios: [2026],
      por_anio: {
        2026: {
          [primero.slug]: {
            partidas: 12,
            primeros: 3,
            top4: 8,
            top4_pct: 66.7,
            primeros_pct: 25,
            promedio: 3.2,
            puestos: { 1: 3, 2: 2, 3: 2, 4: 1, 5: 1, 6: 1, 7: 1, 8: 1 },
            horas_jugadas: 6.4,
            mejor_dia: { fecha: "2026-10-10", partidas: 3, top4: 3, primeros: 2, promedio: 1.7 },
            peor_dia: { fecha: "2026-10-12", partidas: 2, top4: 0, abajo: 2, promedio: 7.0 },
            mejor_racha_top4: 4,
            record_danio: { danio: 192, puesto: 1, fecha: 1791650000000 },
            eliminados_total: 21,
            nivel_promedio: 8.5,
            unidad_favorita: { id: "TFT19_Ahri", partidas: 7, top4: 5, top4_pct: 71.4, promedio: 3.0 },
            unidades_top: [{ id: "TFT19_Ahri", partidas: 7, top4: 5, top4_pct: 71.4, promedio: 3.0 }],
            rasgo_favorito: { id: "TFT19_Mage", partidas: 6, top4: 4, top4_pct: 66.7, promedio: 3.2 },
            composicion_favorita: {
              rasgo_id: "TFT19_Mage",
              carry_id: "TFT19_Ahri",
              partidas: 6,
              top4: 4,
              top4_pct: 66.7,
              promedio: 3.2,
            },
            carries_top: [{ id: "TFT19_Ahri", partidas: 7, top4: 5, top4_pct: 71.4, promedio: 3.0 }],
          },
        },
      },
    };

    renderVista(datos);
    const hero = screen.getByRole("region", { name: "Resumen del grupo" });
    expect(within(hero).getByText("75%")).toBeInTheDocument();
    expect(within(hero).getByText("70%")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: /Estadísticas del año/ })).toBeInTheDocument();
    expect(screen.getByText("Rey del #1")).toBeInTheDocument();
    expect(screen.getByText("Abonado al 8.º")).toBeInTheDocument();
    expect(screen.getByText("192")).toBeInTheDocument();

    // Abrir ModalRecapTft desde Estado de conexión
    const botonConexion = screen.getByRole("button", {
      name: new RegExp(`Estado de conexión de ${primero.nombre}`),
    });
    await userEvent.click(botonConexion);
    expect(await screen.findByRole("dialog")).toBeInTheDocument();
    expect(screen.getByText(/MI 2026 · TFT/)).toBeInTheDocument();
    expect(screen.getByText(/Distribución de puestos/i)).toBeInTheDocument();
    expect(screen.getByText(/4 seguidas/)).toBeInTheDocument();
    expect(screen.getByText(/Tu composición más usada/i)).toBeInTheDocument();
    expect(screen.getByText(/Carry top/i)).toBeInTheDocument();
  });
});
