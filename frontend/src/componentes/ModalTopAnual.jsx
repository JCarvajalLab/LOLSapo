import { useState } from "react";
import { nombreCampeon, urlIconoPerfil } from "../logica/ddragon.js";
import { Dialogo } from "./Dialogo.jsx";
import { ImagenDD } from "./ImagenDD.jsx";
import { PartidaDestacada } from "./PartidaDestacada.jsx";

const VISTAS = [
  { clave: "global", etiqueta: "Global" },
  { clave: "jugador", etiqueta: "Por jugador" },
];

/**
 * Modal de Top Anual (mejor o peor jugador del año):
 * - «Global»: Top 10 con botón «Ver más» hasta Top 20.
 * - «Por jugador»: selector por amigo que muestra su Top 10 mejores o peores partidas del año.
 */
export function ModalTopAnual({
  clave,
  anio,
  nota,
  topGlobal = [],
  topsPorJugador = {},
  amigos = [],
  porSlug,
  ddragon,
  ahora,
  onAbrirDetalle = null,
  onCerrar,
}) {
  const mejor = clave.startsWith("mejor_");
  const titulo = mejor ? `Mejor KDA de ${anio}` : `Peor KDA de ${anio}`;
  const idTitulo = `titulo-anual-${clave}`;

  const [vista, setVista] = useState("global");
  const [expandido, setExpandido] = useState(false);

  const candidatos = amigos.length > 0 ? amigos : Object.keys(topsPorJugador).map((slug) => ({ slug }));
  const primeroConDatos = candidatos.find((a) => (topsPorJugador[a.slug] ?? []).length > 0)?.slug ?? candidatos[0]?.slug ?? "";
  const [slugJugador, setSlugJugador] = useState(primeroConDatos);

  const globalVisibles = expandido ? topGlobal.slice(0, 20) : topGlobal.slice(0, 10);
  const listaJugador = (topsPorJugador[slugJugador] ?? []).slice(0, 10);
  const listaActual = vista === "global" ? globalVisibles : listaJugador;

  return (
    <Dialogo
      idTitulo={idTitulo}
      onCerrar={onCerrar}
      titulo={
        <>
          <h2 id={idTitulo} className="titulo-seccion text-lg break-words">
            {vista === "global" ? `Top ${globalVisibles.length}` : "Top 10 por jugador"}{" "}
            <span className="text-texto-suave">·</span> {titulo}
          </h2>
          {nota && <p className="mt-1 text-xs break-words text-texto-suave">{nota}</p>}
        </>
      }
    >
      <div className="mb-3 space-y-2.5">
        <div role="group" aria-label="Vista del top anual" className="segmentos">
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

        <p className="text-xs text-texto-suave">
          {vista === "global"
            ? `Global: las ${mejor ? "mejores" : "peores"} partidas del año en grupo (hasta Top 20)`
            : `Por jugador: las 10 ${mejor ? "mejores" : "peores"} partidas de cada integrante en ${anio}`}
        </p>

        {vista === "jugador" && candidatos.length > 0 && (
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Elegir integrante">
            {candidatos.map((a) => {
              const activo = a.slug === slugJugador;
              const nombre = a.nombre || a.riot_id?.split("#")[0] || a.slug;
              const tiene = (topsPorJugador[a.slug] ?? []).length > 0;
              return (
                <button
                  key={a.slug}
                  type="button"
                  aria-pressed={activo}
                  onClick={() => setSlugJugador(a.slug)}
                  className={`rounded-md border px-2.5 py-1 text-xs font-medium transition-colors ${
                    activo
                      ? "border-sapo bg-sapo/20 text-sapo"
                      : tiene
                        ? "border-borde bg-fondo text-texto-suave hover:border-texto-suave hover:text-texto"
                        : "border-borde/50 bg-fondo/40 text-texto-suave/60"
                  }`}
                >
                  {nombre}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {listaActual.length === 0 ? (
        <p className="rounded-md border border-dashed border-borde p-4 text-center text-xs text-texto-suave">
          No hay partidas registradas para mostrar en este filtro.
        </p>
      ) : (
        <ol className="cascada space-y-2">
          {listaActual.map((entrada, i) => {
            const primero = i === 0;
            const slug = entrada.amigos?.[0] ?? slugJugador;
            const amigo = porSlug.get(slug);
            const riotId = amigo?.riot_id ?? slug;
            const nombre = amigo?.nombre || riotId;
            const campeon = nombreCampeon(ddragon, entrada.campeon_id, entrada.campeon);
            const clicable = Boolean(onAbrirDetalle && entrada.partida_id);
            const baseEstilo = "flex w-full items-center gap-2 rounded-md p-2 sm:gap-3";

            const contenido = (
              <>
                <span
                  className={`marcador w-8 shrink-0 self-start leading-none ${
                    primero ? "text-3xl text-sapo" : "pt-1 text-xl text-texto-suave"
                  }`}
                >
                  #{i + 1}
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
                  <PartidaDestacada
                    t={entrada}
                    ddragon={ddragon}
                    ahora={ahora}
                    mejor={mejor}
                    compacta
                    enFilaClicable={clicable}
                  />
                </div>
                {clicable && (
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
                key={`${slug}-${entrada.partida_id ?? i}`}
                data-primero={primero ? "" : undefined}
                className={`rounded-md border transition-all duration-150 ${
                  primero ? "border-sapo/60 bg-sapo-fondo" : "border-borde bg-fondo"
                } ${
                  clicable
                    ? "hover:-translate-y-0.5 hover:border-sapo/80 hover:bg-superficie-alta/70 hover:shadow-[0_6px_18px_-8px_color-mix(in_srgb,var(--color-sapo)_35%,transparent)] active:translate-y-0 motion-reduce:hover:translate-y-0"
                    : ""
                }`}
              >
                {clicable ? (
                  <button
                    type="button"
                    onClick={(e) => onAbrirDetalle(entrada, e.currentTarget)}
                    aria-label={`Ver detalles de la partida con ${campeon}`}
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
          })}
        </ol>
      )}

      {vista === "global" && topGlobal.length > 10 && (
        <div className="mt-3 flex justify-center">
          <button
            type="button"
            onClick={() => setExpandido((v) => !v)}
            className="rounded-md border border-borde bg-superficie-alta/60 px-4 py-1.5 text-xs font-semibold text-texto transition-colors hover:border-sapo/60 hover:text-sapo"
          >
            {expandido
              ? "Ver solo Top 10"
              : `Ver más (hasta Top ${Math.min(topGlobal.length, 20)})`}
          </button>
        </div>
      )}
    </Dialogo>
  );
}
