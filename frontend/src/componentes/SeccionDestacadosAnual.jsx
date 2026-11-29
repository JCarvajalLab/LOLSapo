import { useRef, useState } from "react";
import { urlIconoPerfil } from "../logica/ddragon.js";
import { ImagenDD } from "./ImagenDD.jsx";
import { ModalTopAnual } from "./ModalTopAnual.jsx";
import { PartidaDestacada } from "./PartidaDestacada.jsx";
import { TituloSeccion } from "./TituloSeccion.jsx";

// 6 bloques en grilla 3x2: Mejor a la izquierda, Próximamente al centro, Peor a la derecha, y 3 Próximamente abajo.
const BLOQUES_ANUALES = [
  { tipo: "destacado", clave: "mejor_jugador_anio", titulo: "Mejor jugador del año", mejor: true },
  { tipo: "proximo", id: "proximo-1", titulo: "Próxima estadística" },
  { tipo: "destacado", clave: "peor_jugador_anio", titulo: "Peor jugador del año", mejor: false },
  { tipo: "proximo", id: "proximo-2", titulo: "Próxima estadística" },
  { tipo: "proximo", id: "proximo-3", titulo: "Próxima estadística" },
  { tipo: "proximo", id: "proximo-4", titulo: "Próxima estadística" },
];

/**
 * Sección de Estadísticas Anuales (debajo de Estadísticas Generales).
 * Permite cambiar de año cuando comienza un nuevo año calendario (ej. ver 2026 desde el 1 de enero de 2027).
 */
export function SeccionDestacadosAnual({ destacados, amigos, ddragon, ahora }) {
  const anual = destacados?.anual;
  const mapaAnios = anual?.anios;
  const aniosDisponibles = mapaAnios
    ? Object.keys(mapaAnios).sort((a, b) => Number(b) - Number(a))
    : [];

  const [anioSeleccionado, setAnioSeleccionado] = useState(
    () => (anual?.anio_actual ? String(anual.anio_actual) : aniosDisponibles[0] ?? ""),
  );
  const [abierta, setAbierta] = useState(null);
  const botones = useRef({});

  if (!anual || aniosDisponibles.length === 0) return null;

  const anioActivo = mapaAnios[anioSeleccionado] ? anioSeleccionado : aniosDisponibles[0];
  const datosAnio = mapaAnios[anioActivo];
  if (!datosAnio) return null;

  const porSlug = new Map((amigos ?? []).map((a) => [a.slug, a]));
  const nota = `Partidas en equipo (2 o más del grupo) de Normal y Ranked del año ${anioActivo}${datosAnio.cerrado ? " (año cerrado)" : ""}`;

  const cerrarModal = () => {
    const clave = abierta;
    setAbierta(null);
    botones.current[clave]?.focus();
  };

  return (
    <section aria-labelledby="titulo-estadisticas-anuales" aria-describedby="nota-estadisticas-anuales">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <TituloSeccion id="titulo-estadisticas-anuales">
          Estadísticas anuales
          <span className="cifras text-sm font-normal text-texto-suave">({anioActivo})</span>
        </TituloSeccion>

        {aniosDisponibles.length > 1 && (
          <div role="group" aria-label="Elegir año" className="segmentos mb-3">
            {aniosDisponibles.map((anioStr) => {
              const activo = anioStr === anioActivo;
              return (
                <button
                  key={anioStr}
                  type="button"
                  aria-pressed={activo}
                  onClick={() => {
                    setAnioSeleccionado(anioStr);
                    setAbierta(null);
                  }}
                  className="segmento min-h-8 text-xs"
                >
                  {anioStr}
                </button>
              );
            })}
          </div>
        )}
      </div>

      <p id="nota-estadisticas-anuales" className="-mt-2 mb-3 text-xs break-words text-texto-suave">
        {nota}
      </p>

      <ul className="grid auto-rows-fr grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {BLOQUES_ANUALES.map((bloque) => {
          if (bloque.tipo === "proximo") {
            return (
              <li key={bloque.id} className="min-w-0">
                <article className="flex h-full min-h-36 flex-col justify-between rounded-lg border border-dashed border-borde bg-transparent p-3 sm:p-4">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm leading-5 text-texto-suave">{bloque.titulo}</h3>
                    <span className="rounded-full border border-borde px-2 py-0.5 text-[11px] text-texto-suave">
                      Próximamente
                    </span>
                  </div>
                  <p className="text-xs text-texto-suave/80">
                    Espacio reservado para futuras métricas anuales del grupo.
                  </p>
                </article>
              </li>
            );
          }

          const tarjeta = datosAnio[bloque.clave];
          const topGlobal = datosAnio.tops_global?.[bloque.clave] ?? [];
          const clicable = Boolean(tarjeta && topGlobal.length > 0);
          const filo = bloque.mejor ? "filo-victoria" : "filo-derrota";
          const slug = tarjeta?.amigos?.[0];
          const amigo = slug ? porSlug.get(slug) ?? { slug, riot_id: slug } : null;

          return (
            <li key={bloque.clave} className="min-w-0">
              <article
                data-anual={bloque.clave}
                className={`group relative flex h-full flex-col gap-2.5 rounded-lg border p-3 sm:p-4 ${
                  tarjeta ? `losa ${filo}` : "border-dashed border-borde bg-transparent"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm leading-5 text-texto-suave">{bloque.titulo}</h3>
                  {clicable && (
                    <span
                      aria-hidden="true"
                      className="shrink-0 rounded-full border border-borde px-2 py-0.5 text-xs whitespace-nowrap text-texto-suave group-hover:border-sapo/60 group-hover:text-sapo"
                    >
                      Top 20 ›
                    </span>
                  )}
                </div>

                {tarjeta && amigo ? (
                  <>
                    <div className="flex items-center gap-2">
                      <ImagenDD
                        src={urlIconoPerfil(ddragon, amigo.perfil?.icono)}
                        alt={`Ícono de ${amigo.riot_id ?? slug}`}
                        respaldo={amigo.riot_id ?? slug}
                        tamaño={28}
                        redonda
                      />
                      <span className="truncate font-semibold text-texto">
                        {amigo.nombre || amigo.riot_id || slug}
                      </span>
                    </div>
                    <PartidaDestacada t={tarjeta} ddragon={ddragon} ahora={ahora} mejor={bloque.mejor} />
                  </>
                ) : (
                  <div className="flex flex-1 flex-col justify-center">
                    <p className="text-texto-suave">No existen partidas registradas en equipo en {anioActivo}</p>
                  </div>
                )}

                {clicable && (
                  <button
                    ref={(el) => {
                      botones.current[bloque.clave] = el;
                    }}
                    type="button"
                    onClick={() => setAbierta(bloque.clave)}
                    aria-label={`Ver top anual: ${bloque.titulo}`}
                    className="absolute -inset-px cursor-pointer rounded-lg border border-transparent hover:border-sapo/60"
                  />
                )}
              </article>
            </li>
          );
        })}
      </ul>

      {abierta && (
        <ModalTopAnual
          clave={abierta}
          anio={anioActivo}
          nota={nota}
          topGlobal={datosAnio.tops_global?.[abierta] ?? []}
          topsPorJugador={datosAnio.tops_por_jugador?.[abierta] ?? {}}
          amigos={amigos}
          porSlug={porSlug}
          ddragon={ddragon}
          ahora={ahora}
          onCerrar={cerrarModal}
        />
      )}
    </section>
  );
}
