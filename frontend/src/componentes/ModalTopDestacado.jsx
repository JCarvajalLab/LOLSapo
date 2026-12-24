import { useState } from "react";
import { nombreCampeon, urlIconoPerfil } from "../logica/ddragon.js";
import { esTopDePartida, plural } from "../logica/destacados.js";
import { anchoPartidas, esWinratePositivo, formatearTasa } from "../logica/sinergia.js";
import { Barra } from "./Barra.jsx";
import { Dialogo } from "./Dialogo.jsx";
import { ImagenDD } from "./ImagenDD.jsx";
import { PartidaDestacada } from "./PartidaDestacada.jsx";

const esMejor = (clave) => clave.startsWith("mejor_jugador");

/** Pestañas del top de mejor/peor jugador: una entrada por amigo o las partidas del período. */
const VISTAS = [
  { clave: "global", etiqueta: "Global" },
  { clave: "jugador", etiqueta: "Por jugador" },
];

function ayudaVista(vista, mejor) {
  const adjetivo = mejor ? "mejor" : "peor";
  return vista === "global"
    ? `Global: las ${adjetivo}es partidas, aunque se repita un jugador`
    : `Por jugador: la ${adjetivo} partida de cada uno`;
}

/**
 * Top 5 del grupo de una tarjeta de destacados, en el `Dialogo` común (foco, Esc, clic fuera, ✕).
 * `top` ya viene validado y ordenado por el recolector (`logica/destacados.js`); la fila #1
 * es la de la tarjeta y va resaltada. Devolver el foco le toca a quien la abre.
 * Con `topGlobal` (mejor/peor jugador) aparecen las pestañas «Global» (las mejores/peores
 * partidas aunque se repita un amigo, por defecto) y «Por jugador» (`top`).
 */
export function ModalTopDestacado({
  clave,
  titulo,
  nota,
  top,
  topGlobal = null,
  porSlug,
  ddragon,
  ahora,
  onAbrirDetalle = null,
  onCerrar,
}) {
  const [vista, setVista] = useState("global");
  const idTitulo = `titulo-top-${clave}`;
  const conPestañas = Array.isArray(topGlobal) && topGlobal.length > 0;
  const global = conPestañas && vista === "global";
  const lista = global ? topGlobal : top;
  const maximo = Math.max(0, ...lista.map((e) => e.partidas ?? 0));
  return (
    <Dialogo
      idTitulo={idTitulo}
      onCerrar={onCerrar}
      titulo={
        <>
          <h2 id={idTitulo} className="titulo-seccion text-lg break-words">
            Top 5 <span className="text-texto-suave">·</span> {titulo}
          </h2>
          {nota && <p className="mt-1 text-xs break-words text-texto-suave">{nota}</p>}
        </>
      }
    >
      {conPestañas && (
        <div className="mb-3">
          <div role="group" aria-label="Vista del top" className="segmentos">
            {VISTAS.map((v) => {
              const activo = v.clave === vista;
              return (
                <button
                  key={v.clave}
                  type="button"
                  aria-pressed={activo}
                  onClick={() => setVista(v.clave)}
                  className="segmento min-h-9"
                >
                  {v.etiqueta}
                </button>
              );
            })}
          </div>
          <p className="mt-1 text-xs text-texto-suave">{ayudaVista(vista, esMejor(clave))}</p>
        </div>
      )}
      <ol className="cascada space-y-2">
        {lista.map((entrada, i) => {
          const esPartida = esTopDePartida(clave);
          const campeon = esPartida ? nombreCampeon(ddragon, entrada.campeon_id, entrada.campeon) : null;
          const clicable = Boolean(esPartida && onAbrirDetalle && entrada.partida_id);
          return (
            <FilaTop
              key={global ? `${i}-${entrada.partida_id ?? ""}` : entrada.amigos[0]}
              posicion={i + 1}
              amigo={porSlug.get(entrada.amigos[0])}
              slug={entrada.amigos[0]}
              ddragon={ddragon}
              onClic={clicable ? (el) => onAbrirDetalle(entrada, el) : null}
              etiquetaClic={clicable ? `Ver detalles de la partida con ${campeon}` : undefined}
            >
              {esPartida ? (
                <PartidaDestacada
                  t={entrada}
                  ddragon={ddragon}
                  ahora={ahora}
                  mejor={esMejor(clave)}
                  compacta
                  enFilaClicable={clicable}
                />
              ) : (
                <Record t={entrada} porPartidas={clave === "mas_partidas"} maximo={maximo} />
              )}
            </FilaTop>
          );
        })}
      </ol>
    </Dialogo>
  );
}

/** Una fila numerada: «#1», ícono y nombre del amigo y debajo su partida o su récord. */
function FilaTop({ posicion, amigo, slug, ddragon, onClic = null, etiquetaClic, children }) {
  const primero = posicion === 1;
  const riotId = amigo?.riot_id ?? slug;
  const nombre = amigo?.nombre || riotId;
  const baseEstilo = "flex w-full items-center gap-2 rounded-md p-2 sm:gap-3";

  const contenido = (
    <>
      <span
        className={`marcador w-8 shrink-0 self-start leading-none ${primero ? "text-3xl text-sapo" : "pt-1 text-xl text-texto-suave"}`}
      >
        #{posicion}
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        <p className="flex min-w-0 items-center gap-2">
          <ImagenDD
            src={urlIconoPerfil(ddragon, amigo?.perfil?.icono)}
            alt={`Ícono de ${riotId}`}
            respaldo={riotId}
            tamaño={24}
            redonda
          />
          <span className="min-w-0 font-semibold break-words transition-colors group-hover/fila:text-sapo">
            {nombre}
          </span>
        </p>
        {children}
      </div>
      {onClic && (
        <span
          aria-hidden="true"
          className="flex size-7 shrink-0 items-center justify-center rounded-full border border-borde/80 bg-superficie-alta/60 text-sm font-semibold text-texto-suave transition-all group-hover/fila:translate-x-0.5 group-hover/fila:border-sapo/70 group-hover/fila:bg-sapo/15 group-hover/fila:text-sapo"
        >
          ›
        </span>
      )}
    </>
  );

  return (
    <li
      data-primero={primero ? "" : undefined}
      className={`rounded-md border transition-all duration-150 ${
        primero ? "border-sapo/60 bg-sapo-fondo" : "border-borde bg-fondo"
      } ${
        onClic
          ? "hover:-translate-y-0.5 hover:border-sapo/80 hover:bg-superficie-alta/70 hover:shadow-[0_6px_18px_-8px_color-mix(in_srgb,var(--color-sapo)_35%,transparent)] active:translate-y-0 motion-reduce:hover:translate-y-0"
          : ""
      }`}
    >
      {onClic ? (
        <button
          type="button"
          onClick={(e) => onClic(e.currentTarget)}
          aria-label={etiquetaClic}
          title="Ver detalles completos de la partida"
          className={`group/fila ${baseEstilo} cursor-pointer text-left focus-visible:ring-2 focus-visible:ring-sapo focus-visible:outline-none`}
        >
          {contenido}
        </button>
      ) : (
        <div className={baseEstilo}>{contenido}</div>
      )}
    </li>
  );
}

/**
 * Récord de un amigo: «3 V – 1 D · 75,0 % · 4 partidas» y una barra. En «Más partidas» la
 * barra es proporcional a las partidas (respecto del que más jugó); en el resto, al winrate
 * (verde desde 50 %). El texto dice siempre el número; la barra y el color solo lo refuerzan.
 */
function Record({ t, porPartidas, maximo }) {
  const positivo = esWinratePositivo(t.winrate);
  const colorTasa = positivo ? "text-victoria" : "text-derrota";
  return (
    <div>
      <p className="cifras flex flex-wrap items-baseline gap-x-2 text-sm">
        <span>
          <span aria-hidden="true">
            <span className="font-semibold text-victoria">{t.victorias} V</span> <span className="text-texto-suave">–</span>{" "}
            <span className="font-semibold text-derrota">{t.derrotas} D</span>
          </span>
          <span className="sr-only">
            {plural(t.victorias, "victoria")} y {plural(t.derrotas, "derrota")}
          </span>
        </span>
        <span data-tasa="" className={`font-semibold ${colorTasa}`}>
          {formatearTasa(t.winrate)}
        </span>
        <span className={porPartidas ? "font-semibold text-texto" : "text-texto-suave"}>{plural(t.partidas, "partida")}</span>
      </p>
      <div className="mt-1">
        {porPartidas ? (
          <Barra ancho={anchoPartidas(t.partidas, maximo)} clase="bg-ranked" />
        ) : (
          <Barra ancho={t.winrate} clase={positivo ? "bg-victoria" : "bg-derrota"} />
        )}
      </div>
    </div>
  );
}
