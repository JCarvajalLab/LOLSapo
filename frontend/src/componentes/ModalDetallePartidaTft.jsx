import { esNumero, fechaCompleta, formatearDuracion, haceCuanto } from "../logica/formato.js";
import { estiloPuesto, rasgosParaMostrar, textoPuesto } from "../logica/tft.js";
import { Dialogo } from "./Dialogo.jsx";
import { EtiquetaModo } from "./Etiquetas.jsx";
import { RasgoTft, UnidadTft } from "./PiezasTft.jsx";

const ID_TITULO = "titulo-detalle-partida-tft";
const numeros = new Intl.NumberFormat("es");
const MAX_RASGOS_FILA = 8;

function ordenarUnidades(unidades) {
  if (!Array.isArray(unidades)) return [];
  return [...unidades]
    .filter((u) => u && typeof u.id === "string")
    .sort((a, b) => {
      const starsA = a.estrellas || 1;
      const starsB = b.estrellas || 1;
      if (starsB !== starsA) return starsB - starsA;
      const itemsA = Array.isArray(a.items) ? a.items.length : 0;
      const itemsB = Array.isArray(b.items) ? b.items.length : 0;
      if (itemsB !== itemsA) return itemsB - itemsA;
      return (b.rareza || 0) - (a.rareza || 0);
    });
}

function normalizarParticipante(j, p, esPropio) {
  const tieneTablero = Array.isArray(j.unidades);
  const unidadesCrudas = tieneTablero ? j.unidades : esPropio ? p.unidades : null;
  const rasgosCrudos = Array.isArray(j.rasgos) ? j.rasgos : esPropio ? p.rasgos : null;
  const nivel = esNumero(j.nivel) ? j.nivel : esPropio && esNumero(p.nivel) ? p.nivel : null;
  const ronda = esNumero(j.ronda) ? j.ronda : esPropio && esNumero(p.ronda) ? p.ronda : null;
  const eliminados = esNumero(j.eliminados)
    ? j.eliminados
    : esPropio && esNumero(p.eliminados)
      ? p.eliminados
      : null;
  const danio = esNumero(j.danio) ? j.danio : esPropio && esNumero(p.danio) ? p.danio : null;
  const oro = esNumero(j.oro) ? j.oro : null;

  return {
    ...j,
    esPropio,
    esAmigo: Boolean(j.amigo),
    tieneTablero: Array.isArray(unidadesCrudas),
    unidades: ordenarUnidades(unidadesCrudas),
    rasgos: rasgosParaMostrar(rasgosCrudos),
    nivel,
    ronda,
    eliminados,
    danio,
    oro,
  };
}

/**
 * Modal de detalle completo de una partida de TFT con la clasificación de los 8 jugadores,
 * sus rasgos activos, unidades con estrellas/ítems, nivel, ronda, oro y barra de daño.
 * Es compatible con partidas históricas que solo guardan el tablero del jugador propio.
 */
export function ModalDetallePartidaTft({ partida, ddragon, ahora, slugPropio, onCerrar }) {
  if (!partida) return null;
  const p = partida;
  const estilo = estiloPuesto(p.puesto);

  const crudos = Array.isArray(p.participantes)
    ? p.participantes
        .filter((j) => j && typeof j === "object")
        .sort((a, b) => (a.puesto ?? 99) - (b.puesto ?? 99))
    : [];

  const jugadores = crudos.map((j) => {
    const esPropio = slugPropio ? j.amigo === slugPropio : j.puesto === p.puesto;
    return normalizarParticipante(j, p, esPropio);
  });

  const maxDanio = jugadores.reduce(
    (max, j) => (esNumero(j.danio) && j.danio > max ? j.danio : max),
    esNumero(p.danio) ? p.danio : 0,
  );

  const hayTablerosRivales = jugadores.some((j) => !j.esPropio && j.tieneTablero);

  return (
    <Dialogo
      idTitulo={ID_TITULO}
      onCerrar={onCerrar}
      anchoMax="max-w-5xl"
      titulo={
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 pr-6">
          <span className={`marcador text-2xl sm:text-3xl leading-none ${estilo.texto}`}>
            {textoPuesto(p.puesto)}
          </span>
          <div className="min-w-0 flex flex-col gap-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 id={ID_TITULO} className="titulo-seccion text-lg sm:text-xl leading-tight">
                Detalle de partida
              </h2>
              <EtiquetaModo item={p} />
              {esNumero(p.set) && (
                <span className="rounded border border-borde bg-fondo px-1.5 py-0.5 text-[10px] font-semibold tracking-wider text-texto-suave uppercase">
                  Set {p.set}
                </span>
              )}
            </div>
            <p className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-texto-suave">
              <time
                dateTime={esNumero(p.fecha) ? new Date(p.fecha).toISOString() : undefined}
                title={fechaCompleta(p.fecha)}
              >
                {haceCuanto(p.fecha, ahora)}
              </time>
              <span aria-hidden="true">·</span>
              <span className="cifras">{formatearDuracion(p.duracion)}</span>
              {esNumero(p.nivel) && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="cifras">Nv. {p.nivel}</span>
                </>
              )}
              {esNumero(p.ronda) && p.ronda > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="cifras">Ronda {p.ronda}</span>
                </>
              )}
              {esNumero(p.danio) && p.danio > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="cifras">{numeros.format(p.danio)} de daño</span>
                </>
              )}
              {esNumero(p.eliminados) && p.eliminados > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="cifras text-victoria">
                    {p.eliminados} {p.eliminados === 1 ? "eliminado" : "eliminados"}
                  </span>
                </>
              )}
            </p>
          </div>
        </div>
      }
    >
      {!hayTablerosRivales && jugadores.length > 0 && (
        <p className="mb-3 rounded-lg border border-borde/80 bg-fondo/50 px-3 py-2 text-xs text-texto-suave">
          Esta partida fue registrada antes de guardar los tableros rivales. Las nuevas partidas
          mostrarán los 8 tableros completos.
        </p>
      )}

      {jugadores.length === 0 ? (
        <p className="rounded-lg border border-dashed border-borde px-4 py-8 text-center text-sm text-texto-suave">
          No hay datos de los jugadores de esta partida.
        </p>
      ) : (
        <ol className="space-y-2" aria-label="Clasificación de los 8 jugadores">
          {jugadores.map((j, idx) => (
            <FilaJugadorLobby
              key={`${j.puesto ?? "x"}-${idx}`}
              jugador={j}
              ddragon={ddragon}
              maxDanio={maxDanio}
            />
          ))}
        </ol>
      )}
    </Dialogo>
  );
}

function FilaJugadorLobby({ jugador, ddragon, maxDanio }) {
  const j = jugador;
  const estilo = estiloPuesto(j.puesto);
  const nombre = typeof j.nombre === "string" && j.nombre ? j.nombre : "Jugador oculto";
  const porcentajeDanio =
    maxDanio > 0 && esNumero(j.danio) && j.danio > 0
      ? Math.max(3, Math.round((j.danio / maxDanio) * 100))
      : 0;

  const claseBordeFondo = j.esPropio
    ? "border-sapo/50 border-l-4 border-l-sapo bg-sapo-fondo/25"
    : j.esAmigo
      ? "border-sapo/35 border-l-4 border-l-sapo/70 bg-superficie/80"
      : `border-borde/70 border-l-4 ${estilo.borde} bg-fondo/50`;

  const barraColor = j.esPropio
    ? "bg-sapo"
    : j.puesto === 1
      ? "bg-oro"
      : j.puesto <= 4
        ? "bg-victoria"
        : "bg-derrota/80";

  return (
    <li
      data-propio={j.esPropio ? "true" : undefined}
      data-amigo={j.esAmigo ? "true" : undefined}
      className={`flex flex-col gap-2.5 rounded-lg border px-3 py-2.5 transition-colors lg:flex-row lg:items-center lg:gap-3 ${claseBordeFondo}`}
    >
      {/* 1. Puesto, nombre y métricas base */}
      <div className="flex min-w-0 items-center gap-2.5 lg:w-52 lg:shrink-0">
        <span className={`marcador w-7 shrink-0 text-center text-lg leading-none ${estilo.texto}`}>
          {esNumero(j.puesto) ? `#${j.puesto}` : "—"}
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex min-w-0 items-center gap-1.5">
            <span
              className={`truncate text-sm ${
                j.esPropio
                  ? "font-bold text-texto"
                  : j.esAmigo
                    ? "font-semibold text-sapo"
                    : "font-medium text-texto/90"
              }`}
              title={nombre}
            >
              {nombre}
            </span>
            {j.esPropio && (
              <span className="shrink-0 rounded bg-sapo px-1.5 py-0.5 text-[9px] font-bold tracking-wider text-fondo uppercase">
                Tú
              </span>
            )}
            {j.esAmigo && !j.esPropio && (
              <span className="shrink-0 rounded border border-sapo/50 bg-sapo-fondo px-1.5 py-0.5 text-[9px] font-semibold tracking-wider text-sapo uppercase">
                Del grupo
              </span>
            )}
          </div>
          <div className="mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] text-texto-suave cifras">
            {esNumero(j.nivel) && j.nivel > 0 && <span>Nv. {j.nivel}</span>}
            {esNumero(j.ronda) && j.ronda > 0 && (
              <>
                {esNumero(j.nivel) && j.nivel > 0 && <span aria-hidden="true">·</span>}
                <span>Ronda {j.ronda}</span>
              </>
            )}
            {esNumero(j.oro) && j.oro > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-oro">{j.oro} oro</span>
              </>
            )}
          </div>
        </div>
      </div>

      {/* 2. Rasgos activos y tablero */}
      <div className="min-w-0 flex-1 space-y-1.5">
        {j.tieneTablero ? (
          <>
            {j.rasgos.length > 0 && (
              <ul className="flex flex-wrap items-center gap-1.5" aria-label={`Rasgos de ${nombre}`}>
                {j.rasgos.slice(0, MAX_RASGOS_FILA).map((r, i) => (
                  <RasgoTft key={`${r.id}-${i}`} rasgo={r} ddragon={ddragon} />
                ))}
              </ul>
            )}
            {j.unidades.length > 0 ? (
              <ul
                className="flex flex-wrap items-end gap-1"
                aria-label={`Unidades de ${nombre}`}
              >
                {j.unidades.map((u, i) => (
                  <UnidadTft key={`${u.id}-${i}`} unidad={u} ddragon={ddragon} compacta />
                ))}
              </ul>
            ) : (
              <p className="text-xs text-texto-suave">Sin unidades en el tablero.</p>
            )}
          </>
        ) : (
          <p className="text-xs italic text-texto-suave/80">
            Tablero disponible en nuevas partidas
          </p>
        )}
      </div>

      {/* 3. Daño infligido con barra proporcional y eliminados */}
      <div className="flex items-center justify-between gap-3 border-t border-borde/40 pt-2 lg:w-32 lg:shrink-0 lg:flex-col lg:items-end lg:justify-center lg:gap-1 lg:border-t-0 lg:pt-0">
        {esNumero(j.danio) && j.danio > 0 ? (
          <div className="w-full max-w-40 lg:max-w-none">
            <div className="flex items-baseline justify-between gap-2 lg:justify-end">
              <span className="text-[10px] text-texto-suave uppercase lg:hidden">Daño</span>
              <span className="cifras text-xs font-semibold text-texto">
                {numeros.format(j.danio)}
                <span className="ml-1 hidden text-[10px] font-normal text-texto-suave lg:inline">
                  daño
                </span>
              </span>
            </div>
            <div
              className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-superficie-alta"
              aria-hidden="true"
            >
              <div
                className={`h-full rounded-full transition-all ${barraColor}`}
                style={{ width: `${porcentajeDanio}%` }}
              />
            </div>
          </div>
        ) : (
          <span className="text-[11px] text-texto-suave">—</span>
        )}
        {esNumero(j.eliminados) && j.eliminados > 0 && (
          <span className="cifras shrink-0 text-[10px] font-medium text-victoria whitespace-nowrap">
            {j.eliminados} {j.eliminados === 1 ? "eliminado" : "eliminados"}
          </span>
        )}
      </div>
    </li>
  );
}
