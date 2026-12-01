// Mejor o peor partida de un destacado: la de la tarjeta y la de cada fila del top 5.
import { useRef } from "react";
import { nombreCampeon, urlCampeon } from "../logica/ddragon.js";
import { colorResultado, formatearDanio, formatearKdaDestacado } from "../logica/destacados.js";
import { esNumero, fechaCompleta, haceCuanto } from "../logica/formato.js";
import { Dialogo } from "./Dialogo.jsx";
import { MarcaResultado } from "./Etiquetas.jsx";
import { ImagenDD } from "./ImagenDD.jsx";
import { ModalDetallePartida } from "./ModalDetallePartida.jsx";

/** "85 / 48 / 60" con las muertes en color derrota, como en las partidas. */
function Kda({ a, m, asi }) {
  return (
    <>
      <span aria-hidden="true">
        <span className="text-victoria">{a}</span>{" "}
        <span className="text-texto-suave font-normal">/</span>{" "}
        <span className="text-derrota">{m}</span>{" "}
        <span className="text-texto-suave font-normal">/</span>{" "}
        <span className="text-sapo">{asi}</span>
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
export function PartidaDestacada({ t, ddragon, ahora, mejor, compacta = false, onAbrirDetalle = null }) {
  const refBoton = useRef(null);
  const campeon = nombreCampeon(ddragon, t.campeon_id, t.campeon);
  const danio = formatearDanio(t.danio);
  const puedeAbrir = Boolean(onAbrirDetalle && t.partida_id);
  const activar = (e) => {
    e.stopPropagation();
    onAbrirDetalle(t, refBoton.current ?? e.currentTarget);
  };

  return (
    <div className={`flex items-center ${compacta ? "gap-2" : "mt-auto gap-3"}`}>
      {puedeAbrir ? (
        <button
          ref={refBoton}
          type="button"
          onClick={activar}
          aria-label={`Ver detalles de la partida con ${campeon}`}
          title="Ver detalles completos de la partida"
          className="relative z-10 shrink-0 cursor-pointer rounded-md p-0.5 transition-transform hover:scale-105 hover:ring-2 hover:ring-sapo/80 active:scale-95 focus-visible:ring-2 focus-visible:ring-sapo focus-visible:outline-none motion-reduce:hover:scale-100"
        >
          <ImagenDD src={urlCampeon(ddragon, t.campeon_id, t.campeon)} alt={campeon} tamaño={compacta ? 36 : 44} />
        </button>
      ) : (
        <ImagenDD src={urlCampeon(ddragon, t.campeon_id, t.campeon)} alt={campeon} tamaño={compacta ? 36 : 44} />
      )}
      <div className="min-w-0">
        <p className={`marcador leading-tight ${compacta ? "text-lg" : "text-xl"}`}>
          {puedeAbrir ? (
            <span
              onClick={activar}
              title="Ver detalles completos de la partida"
              className="relative z-10 cursor-pointer transition-colors hover:text-sapo"
            >
              {campeon}
            </span>
          ) : (
            campeon
          )}{" "}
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
  );
}

/** Modal compartido para abrir el detalle completo (o aviso si aún no existe registro). */
export function VentanaDetalleDestacado({ detalle, sinDetalle, ddragon, ahora, onCerrar }) {
  if (detalle) {
    return (
      <ModalDetallePartida
        partida={detalle.partida}
        ddragon={ddragon}
        ahora={ahora}
        slugPropio={detalle.slugPropio}
        onCerrar={onCerrar}
      />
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
