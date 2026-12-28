// Mejor o peor partida de un destacado: la de la tarjeta y la de cada fila del top 5.
import { lazy, Suspense, useRef } from "react";
import { nombreCampeon, urlCampeon } from "../logica/ddragon.js";
import { colorResultado, formatearDanio, formatearKdaDestacado } from "../logica/destacados.js";
import { esNumero, fechaCompleta, haceCuanto } from "../logica/formato.js";
import { Dialogo } from "./Dialogo.jsx";
import { MarcaResultado } from "./Etiquetas.jsx";
import { ImagenDD } from "./ImagenDD.jsx";

const ModalDetallePartida = lazy(() =>
  import("./ModalDetallePartida.jsx").then((m) => ({ default: m.ModalDetallePartida })),
);

/** "85 / 48 / 60" con las muertes en color derrota, como en las partidas. */
function Kda({ a, m, asi }) {
  return (
    <>
      <span aria-hidden="true">
        <span className="text-victoria">{a}</span>{" "}
        <span className="text-texto-suave font-normal">/</span>{" "}
        <span className="text-derrota">{m}</span>{" "}
        <span className="text-texto-suave font-normal">/</span>{" "}
        <span className="text-asistencias">{asi}</span>
      </span>
      <span className="sr-only">
        {a} asesinatos, {m} muertes, {asi} asistencias
      </span>
    </>
  );
}

/**
 * Mejor o peor jugador de la partida (de hoy, de la semana o del mes): misma tarjeta, cambia el color del KDA.
 * El nombre del campeón sale de Data Dragon ("Maestro Yi"), con `campeon` de respaldo.
 * El daño a campeones va en su línea bajo el KDA, en color del resultado de esa partida
 * (el texto «Victoria»/«Derrota» de abajo lo dice sin depender del color); sin dato no se muestra.
 * `compacta` achica la imagen y el texto para las filas del top 5.
 */
export function PartidaDestacada({
  t,
  ddragon,
  ahora,
  mejor,
  compacta = false,
  onAbrirDetalle = null,
  enFilaClicable = false,
}) {
  const refBoton = useRef(null);
  const campeon = nombreCampeon(ddragon, t.campeon_id, t.campeon);
  const danio = formatearDanio(t.danio);
  const puedeAbrir = Boolean(onAbrirDetalle && t.partida_id);
  const activar = (e) => {
    e.stopPropagation();
    onAbrirDetalle(t, refBoton.current ?? e.currentTarget);
  };

  const contenido = (
    <>
      <div className={`flex min-w-0 items-center ${compacta ? "gap-2" : "gap-3"}`}>
        {puedeAbrir ? (
          <button
            ref={refBoton}
            type="button"
            onClick={activar}
            aria-label={`Ver detalles de la partida con ${campeon}`}
            title="Ver detalles completos de la partida"
            className="shrink-0 cursor-pointer rounded-md p-0.5 transition-transform group-hover/champ:scale-105 group-hover/champ:ring-2 group-hover/champ:ring-sapo/80 active:scale-95 focus-visible:ring-2 focus-visible:ring-sapo focus-visible:outline-none motion-reduce:group-hover/champ:scale-100"
          >
            <ImagenDD src={urlCampeon(ddragon, t.campeon_id, t.campeon)} alt={campeon} tamaño={compacta ? 36 : 44} />
          </button>
        ) : (
          <span
            className={
              enFilaClicable
                ? "shrink-0 rounded-md p-0.5 transition-transform group-hover/fila:scale-105 group-hover/fila:ring-2 group-hover/fila:ring-sapo/80 motion-reduce:group-hover/fila:scale-100"
                : "shrink-0"
            }
          >
            <ImagenDD src={urlCampeon(ddragon, t.campeon_id, t.campeon)} alt={campeon} tamaño={compacta ? 36 : 44} />
          </span>
        )}
        <div className="min-w-0">
          <p className={`marcador leading-tight ${compacta ? "text-lg" : "text-xl"}`}>
            <span
              className={
                puedeAbrir
                  ? "transition-colors group-hover/champ:text-sapo"
                  : enFilaClicable
                    ? "transition-colors group-hover/fila:text-sapo"
                    : undefined
              }
            >
              {campeon}
            </span>{" "}
            <span className="text-texto-suave">·</span> <Kda a={t.asesinatos} m={t.muertes} asi={t.asistencias} />
          </p>
          <p className={`cifras text-sm font-semibold ${mejor ? "text-victoria" : "text-derrota"}`}>
            KDA {formatearKdaDestacado(t.kda)}
          </p>
          {danio && (
            <p data-danio="" className={`cifras text-sm font-semibold ${colorResultado(t.resultado)}`}>
              {danio}
            </p>
          )}
          <p className="flex flex-wrap items-center gap-x-2 text-xs text-texto-suave">
            <span>{t.modo || "Modo especial"}</span>
            <time
              dateTime={esNumero(t.fecha) ? new Date(t.fecha).toISOString() : undefined}
              title={fechaCompleta(t.fecha)}
              className="whitespace-nowrap"
            >
              {haceCuanto(t.fecha, ahora)}
            </time>
            <MarcaResultado resultado={t.resultado} />
          </p>
        </div>
      </div>
      {puedeAbrir && (
        <span
          aria-hidden="true"
          className="ml-2 flex size-6 shrink-0 items-center justify-center rounded-full border border-borde/70 bg-superficie-alta/50 text-xs font-semibold text-texto-suave transition-all group-hover/champ:translate-x-0.5 group-hover/champ:border-sapo/70 group-hover/champ:bg-sapo/15 group-hover/champ:text-sapo"
        >
          ›
        </span>
      )}
    </>
  );

  if (!puedeAbrir) {
    return (
      <div className={`flex items-center ${compacta ? "gap-2" : "mt-auto gap-3"}`}>{contenido}</div>
    );
  }

  return (
    <div
      onClick={activar}
      title="Ver detalles completos de la partida"
      className={`group/champ relative z-10 -mx-1.5 -mb-1.5 flex cursor-pointer items-center justify-between rounded-md px-1.5 py-1.5 transition-colors duration-150 hover:bg-superficie-alta/70 active:scale-[0.99] motion-reduce:transition-none ${
        compacta ? "" : "mt-auto"
      }`}
    >
      {contenido}
    </div>
  );
}

/** Modal compartido para abrir el detalle completo (o aviso si aún no existe registro). */
export function VentanaDetalleDestacado({ detalle, sinDetalle, ddragon, ahora, onCerrar }) {
  if (detalle) {
    return (
      <Suspense fallback={null}>
        <ModalDetallePartida
          partida={detalle.partida}
          ddragon={ddragon}
          ahora={ahora}
          slugPropio={detalle.slugPropio}
          onCerrar={onCerrar}
        />
      </Suspense>
    );
  }
  if (!sinDetalle) return null;
  return (
    <Dialogo
      idTitulo="titulo-sin-detalle-destacado"
      onCerrar={onCerrar}
      anchoMax="max-w-sm"
      titulo={<h2 id="titulo-sin-detalle-destacado" className="titulo-seccion text-lg">Detalle no disponible</h2>}
    >
      <p className="text-sm text-texto-suave">
        No encontramos el detalle completo de la partida con {sinDetalle.campeon}.
      </p>
    </Dialogo>
  );
}
