import { nombreCampeon, nombreHechizo, nombreRuna, urlCampeon, urlHechizo, urlRuna } from "../logica/ddragon.js";
import { antiguedadDatos } from "../logica/antiguedad.js";
import {
  claseWinrate,
  formatearWinrate,
  haceCuanto,
  temporadaRanked,
  textoMaestria,
  nombreRango,
  textoRangoLp,
} from "../logica/formato.js";
import { equiposEnVivo, minutosEnPartida, nombreEquipo, nombresAmigos } from "../logica/partidas.js";
import { EtiquetaModo } from "./Etiquetas.jsx";
import { IconoConSaco } from "./IconoConSaco.jsx";
import { ImagenDD } from "./ImagenDD.jsx";
import { TituloSeccion } from "./TituloSeccion.jsx";

/*
  Grilla de cada jugador, igual en todas las filas y en ambos equipos:
  [campeón] [2 hechizos] [runas] [Riot ID / campeón · maestría] [rango y racha / winrate de la temporada]
  En móvil se ocultan las runas, la línea de winrate, los LP y los puntos de maestría.
*/
const GRILLA_JUGADOR =
  "grid h-12 grid-cols-[2.25rem_1.125rem_minmax(0,1fr)_auto] items-center gap-x-2 px-2 " +
  "sm:grid-cols-[2.5rem_1.125rem_1.125rem_minmax(0,1fr)_10.5rem]";

/** Color del nombre de cada equipo; la franja y el tinte del estandarte salen del CSS. */
const ACENTOS = {
  100: "text-ranked",
  200: "text-derrota",
};

/**
 * Panel "En partida": siempre ocupa el mismo espacio mínimo.
 * Sin partidas muestra un texto centrado; con partidas, una tarjeta de ancho completo por partida.
 * Según la antigüedad de `actualizado`:
 * - más de 15 min: aviso, tarjetas atenuadas y minutos congelados "al consultar";
 * - más de 60 min: solo el aviso, sin tarjetas.
 */
export function SeccionEnPartida({ enVivo, ddragon, amigos, actualizadoMs, ahora }) {
  const partidas = Array.isArray(enVivo) ? enVivo : [];
  const { nivel, minutos: antiguedad } = antiguedadDatos(actualizadoMs, ahora);
  const caduco = nivel === "caduco";
  const viejo = nivel === "viejo";
  const visibles = caduco ? [] : partidas;
  // Con datos viejos, los minutos se congelan en el momento de la consulta.
  const relojPartidas = viejo ? actualizadoMs : ahora;

  return (
    <section aria-labelledby="titulo-en-partida">
      <TituloSeccion id="titulo-en-partida">
        <span aria-hidden="true" className={visibles.length && !viejo ? "led text-sapo" : "text-texto-suave"}>
          ●
        </span>
        En partida
        {visibles.length > 0 && <span className="cifras text-sm font-normal text-texto-suave">({visibles.length})</span>}
      </TituloSeccion>
      {caduco ? (
        <div className="min-h-32 rounded-xl border border-sapo/35 bg-fondo/60 p-2 sm:p-4">
          <AvisoAntiguedad>
            {antiguedad === null
              ? "No se sabe cuándo se consultó a Riot. No se puede saber quién está en partida ahora."
              : `Datos de ${haceCuanto(actualizadoMs, ahora)}. No se puede saber quién está en partida ahora.`}
          </AvisoAntiguedad>
        </div>
      ) : visibles.length === 0 ? (
        <div className="min-h-32 rounded-xl border border-sapo/35 bg-fondo/60 p-2 sm:p-4">
          <div className="flex min-h-24 flex-col items-center justify-center gap-1">
            <p className="text-texto-suave">Nadie en partida.</p>
            {viejo && <p className="cifras text-xs text-texto-suave">Datos de hace {antiguedad} min.</p>}
          </div>
        </div>
      ) : (
        <>
          {viejo && (
            <p data-tono="aviso" className="canto mb-3 rounded-md py-2 pr-3 pl-4 text-sm text-sapo">
              <span aria-hidden="true" className="mr-1">
                ⚠
              </span>
              Datos de hace <span className="cifras">{antiguedad}</span> min. Puede que estas partidas ya hayan
              terminado.
            </p>
          )}
          <ul className="flex flex-col gap-3" aria-label="Partidas en curso">
            {visibles.map((p, i) => (
              <li key={p.id ?? i} className="w-full min-w-0">
                <PartidaEnVivo
                  partida={p}
                  ddragon={ddragon}
                  amigos={amigos}
                  actualizadoMs={actualizadoMs}
                  ahora={relojPartidas}
                  atenuada={viejo}
                />
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}

/** Aviso centrado de datos caducos (más de 60 min). También lo usa la vista de TFT. */
export function AvisoAntiguedad({ children }) {
  return (
    <p className="flex min-h-24 items-center justify-center px-2 text-center text-sm text-sapo">
      <span aria-hidden="true" className="mr-2">
        ⚠
      </span>
      {children}
    </p>
  );
}

function PartidaEnVivo({ partida, ddragon, amigos, actualizadoMs, ahora, atenuada }) {
  const minutos = minutosEnPartida(partida, actualizadoMs, ahora);
  const equipos = equiposEnVivo(partida);
  const quienes = nombresAmigos(partida.amigos, amigos);
  // Dos equipos quedan enfrentados en escritorio; Arena (más equipos) llena columnas.
  const columnas =
    equipos.length > 2 ? "grid-cols-[repeat(auto-fill,minmax(17rem,1fr))]" : "enfrentados md:grid-cols-2";
  const textoMinutos =
    minutos === null ? "Tiempo desconocido" : `${minutos} min de partida${atenuada ? " (al consultar)" : ""}`;

  return (
    <article
      className={`w-full rounded-xl border border-sapo/35 bg-fondo/60 p-3 sm:p-4 ${atenuada ? "opacity-90 grayscale" : ""}`}
      data-atenuada={atenuada ? "true" : undefined}
    >
      <header className="mb-3 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-sm">
        <EtiquetaModo item={partida} />
        <span className="cifras inline-flex items-center gap-1.5 text-texto">
          {minutos !== null && !atenuada && (
            <span aria-hidden="true" className="led text-[0.625rem] leading-none text-sapo">
              ●
            </span>
          )}
          {textoMinutos}
        </span>
        {quienes && <span className="min-w-0 truncate font-semibold text-sapo sm:ml-auto">{quienes}</span>}
      </header>
      {equipos.length === 0 ? (
        <p className="text-sm text-texto-suave">No hay datos de los equipos.</p>
      ) : (
        <div className={`grid gap-2 sm:gap-3 ${columnas}`}>
          {equipos.map((eq, i) => (
            <Equipo key={eq.equipo} equipo={eq} indice={i} ddragon={ddragon} sinAnillo={atenuada} />
          ))}
        </div>
      )}
    </article>
  );
}

function infoPremade(jugador, equipoJugadores, conAmigos) {
  if (!jugador?.premade) return null;
  const miembros = (equipoJugadores || []).filter((p) => p.premade === jugador.premade);
  if (miembros.length < 2) return null;

  const amigosEnGrupo = miembros.filter((p) => Boolean(p.amigo));
  const esGrupoAmigos = amigosEnGrupo.length >= 1;
  const tamano = miembros.length;
  const tipo = tamano === 2 ? "Dúo" : tamano === 3 ? "Trío" : tamano === 4 ? "Cuarteto" : "Equipo";
  const partidas = jugador.premade_partidas ?? null;
  const esReciente = partidas === 1;

  if (esGrupoAmigos) {
    const textoInsignia = esReciente ? "Repite partida" : tipo;
    const descTooltip = esReciente
      ? `Jugaron juntos la partida anterior (${tipo})`
      : partidas
        ? `Premade del grupo (${tipo} · ${partidas} partidas juntos)`
        : `Premade del grupo (${tipo})`;

    return {
      texto: textoInsignia,
      claseBorde: esReciente ? "border-l-4 border-sapo/60" : "border-l-4 border-sapo",
      claseFondo: esReciente ? "bg-sapo-fondo/50" : "bg-sapo-fondo",
      claseInsignia: esReciente
        ? "bg-sapo/15 text-sapo/90 border border-sapo/30"
        : "bg-sapo/20 text-sapo border border-sapo/40",
      tooltip: descTooltip,
    };
  }

  if (conAmigos) {
    const textoInsignia = esReciente ? "Repite aliado" : `${tipo} aliado`;
    const descTooltip = esReciente
      ? `Coincidieron en la partida anterior (${tipo} aliado)`
      : partidas
        ? `Premade aliada detectada (${tipo} · ${partidas} partidas juntos)`
        : `Premade aliada detectada (${tipo})`;

    return {
      texto: textoInsignia,
      claseBorde: esReciente ? "border-l-4 border-sky-400/60" : "border-l-4 border-sky-400",
      claseFondo: esReciente ? "bg-sky-950/15" : "bg-sky-950/25",
      claseInsignia: esReciente
        ? "bg-sky-900/40 text-sky-200 border border-sky-500/40"
        : "bg-sky-900/60 text-sky-300 border border-sky-600/50",
      tooltip: descTooltip,
    };
  }

  const esGrupoPar = jugador.premade % 2 === 0;
  const textoInsignia = esReciente ? "Repite rival" : `${tipo} rival`;
  const descTooltip = esReciente
    ? `Coincidieron en la partida anterior (${tipo} rival)`
    : partidas
      ? `Premade rival detectada (${tipo} · ${partidas} partidas juntos)`
      : `Premade rival detectada (${tipo})`;

  return {
    texto: textoInsignia,
    claseBorde: esGrupoPar
      ? esReciente
        ? "border-l-4 border-amber-400/60"
        : "border-l-4 border-amber-400"
      : esReciente
        ? "border-l-4 border-purple-400/60"
        : "border-l-4 border-purple-400",
    claseFondo: esGrupoPar
      ? esReciente
        ? "bg-amber-950/15"
        : "bg-amber-950/25"
      : esReciente
        ? "bg-purple-950/15"
        : "bg-purple-950/25",
    claseInsignia: esGrupoPar
      ? esReciente
        ? "bg-amber-900/40 text-amber-200 border border-amber-500/40"
        : "bg-amber-900/60 text-amber-300 border border-amber-600/50"
      : esReciente
        ? "bg-purple-900/40 text-purple-200 border border-purple-500/40"
        : "bg-purple-900/60 text-purple-300 border border-purple-600/50",
    tooltip: descTooltip,
  };
}

function Equipo({ equipo, indice, ddragon, sinAnillo }) {
  const texto = ACENTOS[equipo.equipo] ?? "text-texto-suave";
  const nombre = nombreEquipo(equipo.equipo, indice);
  // El equipo donde juega alguien del grupo lleva el ojo de sapo junto al nombre.
  const conAmigos = equipo.jugadores.some((j) => Boolean(j.amigo));
  return (
    <div className="estandarte min-w-0 rounded-md py-2 pr-1 pl-1.5" data-equipo={equipo.equipo}>
      <h3 className={`mb-1 flex items-center gap-1.5 px-2 font-titulo text-sm font-bold ${texto}`}>
        {nombre}
        {conAmigos && (
          <span aria-hidden="true" className="text-[0.625rem] leading-none text-sapo">
            ●
          </span>
        )}
      </h3>
      <ul className="space-y-0.5" aria-label={`Jugadores del ${nombre.toLowerCase()}`}>
        {equipo.jugadores.map((j, k) => (
          <JugadorEnVivo
            key={`${j.campeon_id}-${k}`}
            jugador={j}
            equipoJugadores={equipo.jugadores}
            conAmigos={conAmigos}
            ddragon={ddragon}
            sinAnillo={sinAnillo}
          />
        ))}
      </ul>
      {equipo.bloqueos.length > 0 && (
        <div className="mt-2 flex flex-wrap items-center gap-1 px-2 text-xs text-texto-suave">
          <span className="mr-1">Baneos:</span>
          <ul className="flex flex-wrap gap-1.5" aria-label={`Baneos del ${nombre.toLowerCase()}`}>
            {equipo.bloqueos.map((id, k) => (
              <li key={`${id}-${k}`} className="baneo">
                <ImagenDD
                  src={urlCampeon(ddragon, id)}
                  alt={nombreCampeon(ddragon, id)}
                  tamaño={22}
                  className="opacity-75 grayscale"
                />
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

function JugadorEnVivo({ jugador, equipoJugadores, conAmigos, ddragon, sinAnillo }) {
  const campeon = nombreCampeon(ddragon, jugador.campeon_id);
  const esAmigo = Boolean(jugador.amigo);
  const nombre = typeof jugador.nombre === "string" && jugador.nombre ? jugador.nombre : null;
  const hechizos = Array.isArray(jugador.hechizos) ? jugador.hechizos.slice(0, 2) : [];
  const runas = jugador.runas && typeof jugador.runas === "object" ? jugador.runas : {};
  // Texto completo para lectores y title; en móvil se ocultan los LP para que quepa la fila.
  const rango = textoRangoLp(jugador.rango);
  const tier = nombreRango(jugador.rango);
  const lp = typeof jugador.rango?.lp === "number" ? jugador.rango.lp : 0;
  const temporada = rango ? temporadaRanked(jugador.rango) : null;
  const maestria = textoMaestria(jugador.maestria);
  const premade = infoPremade(jugador, equipoJugadores, conAmigos);

  return (
    <li
      className={`${GRILLA_JUGADOR} rounded transition-colors ${
        premade ? `${premade.claseBorde} ${premade.claseFondo}` : esAmigo ? "bg-sapo-fondo" : ""
      }`}
      data-amigo={esAmigo ? "true" : undefined}
      data-premade={premade ? jugador.premade : undefined}
    >
      <IconoConSaco src={urlCampeon(ddragon, jugador.campeon_id)} alt={campeon} tamaño={36} enPartida={esAmigo && !sinAnillo} />

      <span className="flex flex-col gap-0.5">
        {[0, 1].map((i) =>
          hechizos[i] !== undefined ? (
            <ImagenDD
              key={i}
              src={urlHechizo(ddragon, hechizos[i])}
              alt={nombreHechizo(ddragon, hechizos[i])}
              tamaño={18}
            />
          ) : (
            <span key={i} className="block h-[18px] w-[18px] rounded-md bg-fondo/60" aria-hidden="true" />
          ),
        )}
      </span>

      <span className="hidden flex-col items-center gap-0.5 sm:flex">
        {runas.principal ? (
          <ImagenDD src={urlRuna(ddragon, runas.principal)} alt={nombreRuna(ddragon, runas.principal)} tamaño={18} redonda />
        ) : (
          <span className="block h-[18px] w-[18px]" aria-hidden="true" />
        )}
        {runas.secundaria ? (
          <ImagenDD
            src={urlRuna(ddragon, runas.secundaria)}
            alt={nombreRuna(ddragon, runas.secundaria)}
            tamaño={16}
            redonda
          />
        ) : (
          <span className="block h-4 w-4" aria-hidden="true" />
        )}
      </span>

      <span className="min-w-0 overflow-hidden leading-tight">
        <span className="flex items-center gap-1.5 min-w-0">
          <span className={`truncate text-sm ${esAmigo ? "font-semibold text-sapo" : ""}`} title={nombre ?? campeon}>
            {nombre ?? campeon}
          </span>
          {premade && (
            <span
              className={`shrink-0 rounded px-1.5 py-0.5 text-[10px] font-semibold tracking-wide ${premade.claseInsignia}`}
              title={premade.tooltip}
              data-insignia-premade="true"
            >
              {premade.texto}
            </span>
          )}
        </span>
        <span className="flex min-w-0 gap-1 text-xs text-texto-suave">
          <span className="min-w-0 truncate">{nombre ? campeon : "Modo streamer"}</span>
          {maestria && (
            <span className="cifras shrink-0 whitespace-nowrap" title={maestria.titulo} data-maestria="true">
              <span aria-hidden="true">· </span>
              {maestria.primeraVez ? (
                <span className="italic">{maestria.corto}</span>
              ) : (
                <span className="text-texto">
                  {maestria.nivel}
                  <span className="hidden sm:inline"> · {maestria.puntos}</span>
                </span>
              )}
              <span className="sr-only"> ({maestria.titulo})</span>
            </span>
          )}
        </span>
        {esAmigo && <span className="sr-only"> (del grupo)</span>}
      </span>

      <span className="min-w-0 text-right text-xs leading-tight">
        <span className={`cifras flex items-center justify-end gap-1 ${rango ? "" : "text-texto-suave"}`}>
          {jugador.rango?.racha === true && rango && (
            <span role="img" aria-label="En racha de victorias" title="En racha de victorias" className="shrink-0">
              🔥
            </span>
          )}
          <span className="truncate" title={rango ?? undefined} data-rango="true">
            {tier ? (
              <>
                {tier}
                <span className="hidden sm:inline"> · {lp} LP</span>
              </>
            ) : (
              "Sin clasificar"
            )}
          </span>
        </span>
        {temporada && (
          <span className="cifras hidden truncate text-texto-suave sm:block" data-winrate="true">
            <span className={`font-semibold ${claseWinrate(temporada.winrate)}`}>
              {formatearWinrate(temporada.winrate)}
            </span>{" "}
            · {temporada.partidas} {temporada.partidas === 1 ? "partida" : "partidas"}
          </span>
        )}
      </span>
    </li>
  );
}
