import { useEffect, useRef, useState } from "react";
import { urlCampeon, urlIconoPerfil, urlSplashCampeon } from "../logica/ddragon.js";
import { claseWinrate, esNumero } from "../logica/formato.js";
import {
  campeonesPorPool,
  etiquetaLinea,
  LINEAS_ROTACAO,
  sortearRotacao,
} from "../logica/rotacao.js";
import {
  programarTicksRuleta,
  sonarBloqueoLinea,
  sonarJackpot,
  sonarTickRuleta,
} from "../logica/sonidoRotacao.js";
import { Dialogo } from "./Dialogo.jsx";
import { ImagenDD } from "./ImagenDD.jsx";

function fmtDecimal(num, decimales = 1) {
  if (!esNumero(num)) return null;
  return num.toFixed(decimales).replace(".", ",");
}

const PESTANAS = [
  { clave: "equipo", etiqueta: "Rotacao en equipo" },
  { clave: "campeon", etiqueta: "Ruleta de campeón" },
];

const CLAVES_LINEAS = LINEAS_ROTACAO.map((l) => l.clave);

// Medidas del carrusel horizontal de la ruleta de campeón
const TARJETA_ANCHO = 88;
const TARJETA_GAP = 8;
const PASO_CARRUSEL = TARJETA_ANCHO + TARJETA_GAP;
const TOTAL_SLOTS_CINTA = 32;
const INDICE_GANADOR = 25;
const DURACION_RULETA_MS = 2100;

function construirCinta(pool, ganador) {
  if (!pool || pool.length === 0 || !ganador) return [];
  return Array.from({ length: TOTAL_SLOTS_CINTA }, (_, i) =>
    i === INDICE_GANADOR ? ganador : pool[Math.floor(Math.random() * pool.length)],
  );
}

/**
 * Modal interactivo de Rotacao con dos modos:
 * 1) Rotacao en equipo (siempre los 5 integrantes) con ruleta secuencial tipo tragamonedas por jugador.
 * 2) Selección manual de línea + ruleta horizontal de campeones visible únicamente mientras gira.
 */
export function ModalRotacao({ amigos = [], ddragon, campeonesStats, onCerrar }) {
  const [pestana, setPestana] = useState("equipo");
  const equipoFijo = amigos.slice(0, 5);

  // Modo 1: Rotacao (5 líneas)
  const [asignaciones, setAsignaciones] = useState([]);
  const [fijadosHasta, setFijadosHasta] = useState(0);
  const [rolesGirando, setRolesGirando] = useState(() => CLAVES_LINEAS);
  const [claveAnimEquipo, setClaveAnimEquipo] = useState(0);

  // Modo 2: Ruleta de campeón
  const [lineaManual, setLineaManual] = useState("JUNGLE");
  const [slugJugador, setSlugJugador] = useState("");
  const [soloJugados, setSoloJugados] = useState(false);
  const [girandoCampeon, setGirandoCampeon] = useState(false);
  const [cinta, setCinta] = useState([]);
  const [desplazamiento, setDesplazamiento] = useState(0);
  const [campeonElegido, setCampeonElegido] = useState(null);

  const [sonidoActivo, setSonidoActivo] = useState(() => {
    try {
      return localStorage.getItem("lolsapo_rotacao_sonido") !== "0";
    } catch {
      return true;
    }
  });
  const sonidoActivoRef = useRef(sonidoActivo);

  useEffect(() => {
    sonidoActivoRef.current = sonidoActivo;
  }, [sonidoActivo]);

  const timersEquipo = useRef([]);
  const intervaloGiroEquipo = useRef(null);
  const timerRuleta = useRef(null);
  const rafRuleta = useRef(null);
  const cancelarSonidoRuleta = useRef(null);
  const carruselRef = useRef(null);

  const alternarSonido = () => {
    setSonidoActivo((prev) => {
      const siguiente = !prev;
      sonidoActivoRef.current = siguiente;
      if (!siguiente) {
        cancelarSonidoRuleta.current?.();
        cancelarSonidoRuleta.current = null;
      }
      try {
        localStorage.setItem("lolsapo_rotacao_sonido", siguiente ? "1" : "0");
      } catch {
        // Ignorar errores de almacenamiento privado.
      }
      return siguiente;
    });
  };

  const limpiarAnimEquipo = () => {
    clearInterval(intervaloGiroEquipo.current);
    intervaloGiroEquipo.current = null;
    timersEquipo.current.forEach((id) => clearTimeout(id));
    timersEquipo.current = [];
  };

  useEffect(() => {
    return () => {
      limpiarAnimEquipo();
      clearTimeout(timerRuleta.current);
      if (rafRuleta.current) cancelAnimationFrame(rafRuleta.current);
      cancelarSonidoRuleta.current?.();
      cancelarSonidoRuleta.current = null;
    };
  }, []);

  const porSlug = new Map(equipoFijo.map((a) => [a.slug, a]));
  const fijandoEquipo = asignaciones.length > 0 && fijadosHasta < asignaciones.length;

  const prefiereMovimientoReducido = () =>
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const girarRotacao = () => {
    if (equipoFijo.length === 0) return;
    limpiarAnimEquipo();
    const resultado = sortearRotacao(equipoFijo);
    setClaveAnimEquipo((k) => k + 1);
    setAsignaciones(resultado);

    if (prefiereMovimientoReducido()) {
      setFijadosHasta(resultado.length);
      if (sonidoActivoRef.current) sonarJackpot();
      return;
    }

    setFijadosHasta(0);
    let tick = 0;
    intervaloGiroEquipo.current = setInterval(() => {
      tick += 1;
      setRolesGirando(
        equipoFijo.map((_, i) => CLAVES_LINEAS[(tick + i * 2) % CLAVES_LINEAS.length]),
      );
      if (sonidoActivoRef.current && tick % 2 === 0) {
        sonarTickRuleta(0.8);
      }
    }, 65);

    resultado.forEach((_, idx) => {
      const espera = 480 + idx * 340;
      const id = setTimeout(() => {
        setFijadosHasta(idx + 1);
        if (sonidoActivoRef.current) {
          if (idx === resultado.length - 1) {
            sonarJackpot();
          } else {
            sonarBloqueoLinea(idx);
          }
        }
        if (idx === resultado.length - 1) {
          clearInterval(intervaloGiroEquipo.current);
          intervaloGiroEquipo.current = null;
        }
      }, espera);
      timersEquipo.current.push(id);
    });
  };

  const irARuletaCampeon = (slug, linea) => {
    clearTimeout(timerRuleta.current);
    if (rafRuleta.current) cancelAnimationFrame(rafRuleta.current);
    cancelarSonidoRuleta.current?.();
    cancelarSonidoRuleta.current = null;
    setGirandoCampeon(false);
    setCinta([]);
    setSlugJugador(slug);
    setLineaManual(linea);
    setCampeonElegido(null);
    setPestana("campeon");
  };

  const resetRuleta = () => {
    clearTimeout(timerRuleta.current);
    if (rafRuleta.current) cancelAnimationFrame(rafRuleta.current);
    cancelarSonidoRuleta.current?.();
    cancelarSonidoRuleta.current = null;
    setGirandoCampeon(false);
    setCinta([]);
    setDesplazamiento(0);
    setCampeonElegido(null);
  };

  const alCambiarJugador = (nuevoSlug) => {
    setSlugJugador(nuevoSlug);
    if (!nuevoSlug) setSoloJugados(false);
    resetRuleta();
  };

  const {
    campeones: poolCampeones,
    usadoRespaldoHistorial,
    sinPosicionesMeta,
  } = campeonesPorPool({
    ddragon,
    campeonesStats,
    linea: lineaManual,
    slugAmigo: slugJugador,
    soloJugados: Boolean(slugJugador) && soloJugados,
  });

  const girarRuletaCampeon = () => {
    if (poolCampeones.length === 0) return;
    clearTimeout(timerRuleta.current);
    if (rafRuleta.current) cancelAnimationFrame(rafRuleta.current);
    cancelarSonidoRuleta.current?.();
    cancelarSonidoRuleta.current = null;

    const ganador = poolCampeones[Math.floor(Math.random() * poolCampeones.length)];
    if (prefiereMovimientoReducido()) {
      setCinta([]);
      setGirandoCampeon(false);
      setCampeonElegido(ganador);
      if (sonidoActivoRef.current) sonarJackpot();
      return;
    }

    const nuevaCinta = construirCinta(poolCampeones, ganador);
    const anchoContenedor = carruselRef.current?.clientWidth || 560;
    const centroGanador = INDICE_GANADOR * PASO_CARRUSEL + TARJETA_ANCHO / 2;
    const destino = -(centroGanador - anchoContenedor / 2);

    setCampeonElegido(null);
    setGirandoCampeon(false);
    setDesplazamiento(0);
    setCinta(nuevaCinta);

    rafRuleta.current = requestAnimationFrame(() => {
      rafRuleta.current = requestAnimationFrame(() => {
        setGirandoCampeon(true);
        setDesplazamiento(destino);
        if (sonidoActivoRef.current) {
          cancelarSonidoRuleta.current = programarTicksRuleta(DURACION_RULETA_MS, (factor) => {
            if (sonidoActivoRef.current) sonarTickRuleta(factor);
          });
        }
      });
    });

    timerRuleta.current = setTimeout(() => {
      cancelarSonidoRuleta.current?.();
      cancelarSonidoRuleta.current = null;
      setGirandoCampeon(false);
      setCinta([]);
      setCampeonElegido(ganador);
      if (sonidoActivoRef.current) sonarJackpot();
    }, DURACION_RULETA_MS + 180);
  };

  const splashGanador = campeonElegido ? urlSplashCampeon(ddragon, campeonElegido.id) : null;
  const mostrarCarrusel = cinta.length > 0 && !campeonElegido;

  return (
    <Dialogo
      idTitulo="titulo-modal-rotacao"
      anchoMax="max-w-2xl"
      onCerrar={onCerrar}
      titulo={
        <>
          <h2 id="titulo-modal-rotacao" className="titulo-seccion text-lg">
            Rotacao <span className="text-texto-suave">·</span> Líneas y campeones
          </h2>
          <p className="mt-1 text-xs text-texto-suave">
            Sortea al azar las 5 líneas del equipo para arrancar o elige tu línea manualmente para girar campeón.
          </p>
        </>
      }
    >
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div role="tablist" aria-label="Modos de Rotacao" className="segmentos">
          {PESTANAS.map((p) => {
            const activo = pestana === p.clave;
            return (
              <button
                key={p.clave}
                id={`tab-rotacao-${p.clave}`}
                type="button"
                role="tab"
                aria-selected={activo}
                aria-controls={`panel-rotacao-${p.clave}`}
                onClick={() => setPestana(p.clave)}
                className="segmento min-h-9 cursor-pointer"
              >
                {p.etiqueta}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={alternarSonido}
          aria-pressed={sonidoActivo}
          aria-label={sonidoActivo ? "Silenciar efectos de Rotacao" : "Activar efectos de Rotacao"}
          className={`inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-lg border px-3 text-xs font-medium transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-sapo ${
            sonidoActivo
              ? "border-sapo/40 bg-sapo/10 text-sapo hover:bg-sapo/20"
              : "border-borde bg-fondo/60 text-texto-suave hover:text-texto"
          }`}
        >
          <svg
            aria-hidden="true"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="h-3.5 w-3.5"
          >
            <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
            {sonidoActivo ? (
              <>
                <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
                <path d="M19.07 4.93a10 10 0 0 1 0 14.14" />
              </>
            ) : (
              <>
                <line x1="22" y1="9" x2="16" y2="15" />
                <line x1="16" y1="9" x2="22" y2="15" />
              </>
            )}
          </svg>
          <span>{sonidoActivo ? "Sonido" : "Silencio"}</span>
        </button>
      </div>

      {pestana === "equipo" ? (
        <div
          role="tabpanel"
          id="panel-rotacao-equipo"
          aria-labelledby="tab-rotacao-equipo"
          className="space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs text-texto-suave">
              Participantes fijos ({equipoFijo.length})
            </p>
            <button
              type="button"
              disabled={equipoFijo.length === 0 || fijandoEquipo}
              onClick={girarRotacao}
              className="cursor-pointer rounded-md border border-sapo/60 bg-sapo/20 px-4 py-2 text-sm font-semibold text-sapo transition-colors hover:bg-sapo/30 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {fijandoEquipo
                ? "Sorteando líneas..."
                : asignaciones.length > 0
                  ? "Volver a sortear"
                  : "Sortear líneas"}
            </button>
          </div>

          {asignaciones.length > 0 ? (
            <ul className="space-y-2" aria-label="Asignación actual de líneas" aria-live="polite">
              {asignaciones.map((item, idx) => {
                const amigo = porSlug.get(item.slug);
                const fijado = idx < fijadosHasta;
                const lineaMostrada = fijado ? item.linea : rolesGirando[idx] ?? CLAVES_LINEAS[idx % 5];

                return (
                  <li
                    key={`${claveAnimEquipo}-${item.slug}`}
                    className={`flex flex-wrap items-center justify-between gap-2 rounded-md border px-3 py-2 transition-colors ${
                      fijado
                        ? "rotacao-lock border-sapo/25 bg-superficie/35"
                        : "border-sapo/45 bg-sapo-fondo/25"
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <ImagenDD
                        src={urlIconoPerfil(ddragon, amigo?.perfil?.icono)}
                        alt={item.nombre}
                        respaldo={item.nombre}
                        tamaño={30}
                        redonda
                      />
                      <span className="truncate text-sm font-semibold text-texto">
                        {item.nombre}
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      <span
                        className={`marcador min-w-[5.5rem] rounded border px-2.5 py-1 text-center text-xs tracking-wide ${
                          fijado
                            ? "border-sapo/50 bg-sapo/15 text-sapo"
                            : "rotacao-girando border-sapo/70 bg-sapo/25 text-texto"
                        }`}
                      >
                        {etiquetaLinea(lineaMostrada)}
                      </span>
                      <button
                        type="button"
                        disabled={!fijado}
                        onClick={() => irARuletaCampeon(item.slug, item.linea)}
                        className="cursor-pointer rounded border border-borde px-2.5 py-1 text-xs text-texto-suave transition-colors hover:border-texto-suave hover:text-texto disabled:cursor-not-allowed disabled:opacity-35"
                      >
                        Elegir campeón
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          ) : (
            <ul className="space-y-2" aria-label="Integrantes listos para sortear">
              {equipoFijo.map((amigo) => {
                const nombre = amigo.nombre || amigo.riot_id?.split("#")[0] || amigo.slug;
                return (
                  <li
                    key={amigo.slug}
                    className="flex items-center justify-between gap-2 rounded-md border border-borde/60 bg-superficie/35 px-3 py-2"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <ImagenDD
                        src={urlIconoPerfil(ddragon, amigo.perfil?.icono)}
                        alt={nombre}
                        respaldo={nombre}
                        tamaño={30}
                        redonda
                      />
                      <span className="truncate text-sm font-medium text-texto">{nombre}</span>
                    </div>
                    <span className="rounded border border-dashed border-borde px-2.5 py-1 text-xs text-texto-suave">
                      Sin asignar
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      ) : (
        <div
          role="tabpanel"
          id="panel-rotacao-campeon"
          aria-labelledby="tab-rotacao-campeon"
          className="space-y-4"
        >
          <div>
            <p className="mb-2 text-xs font-medium text-texto-suave">
              1. Elige la línea manualmente:
            </p>
            <div role="group" aria-label="Línea para ruleta de campeón" className="grid grid-cols-5 gap-1.5">
              {LINEAS_ROTACAO.map((l) => {
                const activa = lineaManual === l.clave;
                return (
                  <button
                    key={l.clave}
                    type="button"
                    aria-pressed={activa}
                    onClick={() => {
                      setLineaManual(l.clave);
                      resetRuleta();
                    }}
                    className={`cursor-pointer rounded-md border px-2 py-2 text-xs font-semibold transition-colors ${
                      activa
                        ? "border-sapo bg-sapo/20 text-sapo"
                        : "border-borde/60 bg-superficie/35 text-texto-suave hover:border-sapo/40 hover:text-texto"
                    }`}
                  >
                    {l.nombre}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 sm:items-end">
            <div>
              <label htmlFor="rotacao-jugador" className="mb-1 block text-xs font-medium text-texto-suave">
                2. Jugador (opcional):
              </label>
              <select
                id="rotacao-jugador"
                value={slugJugador}
                onChange={(e) => alCambiarJugador(e.target.value)}
                className="w-full rounded-md border border-borde bg-fondo px-2.5 py-2 text-sm text-texto focus:border-sapo focus:outline-none"
              >
                <option value="">Ninguno (catálogo por línea)</option>
                {equipoFijo.map((a) => (
                  <option key={a.slug} value={a.slug}>
                    {a.nombre || a.riot_id?.split("#")[0] || a.slug}
                  </option>
                ))}
              </select>
            </div>

            <label
              className={`flex items-center gap-2 rounded-md border px-3 py-2 text-xs font-medium ${
                slugJugador
                  ? "cursor-pointer border-borde bg-fondo text-texto"
                  : "cursor-not-allowed border-borde/50 bg-fondo/40 text-texto-suave/60"
              }`}
            >
              <input
                type="checkbox"
                checked={soloJugados}
                disabled={!slugJugador}
                onChange={(e) => {
                  setSoloJugados(e.target.checked);
                  resetRuleta();
                }}
                className="accent-sapo"
              />
              <span>Solo campeones jugados</span>
            </label>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs text-texto-suave">
              <span className="cifras font-semibold text-texto">{poolCampeones.length}</span>{" "}
              campeones disponibles en {etiquetaLinea(lineaManual)}
              {usadoRespaldoHistorial && " (sin partidas en esta línea; usando su historial)"}
              {sinPosicionesMeta && " (catálogo general; sin roles cargados aún)"}
            </p>
            <button
              type="button"
              disabled={poolCampeones.length === 0 || girandoCampeon || mostrarCarrusel}
              onClick={girarRuletaCampeon}
              className="cursor-pointer rounded-md border border-sapo/60 bg-sapo/20 px-4 py-2 text-sm font-semibold text-sapo transition-colors hover:bg-sapo/30 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {mostrarCarrusel || girandoCampeon
                ? "Girando ruleta..."
                : campeonElegido
                  ? "Girar de nuevo"
                  : "Girar ruleta"}
            </button>
          </div>

          {/* Pista horizontal: visible únicamente mientras gira la ruleta */}
          {mostrarCarrusel && (
            <div
              ref={carruselRef}
              className="relative overflow-hidden rounded-lg border border-sapo/25 bg-fondo/60 py-4"
              aria-label="Ruleta horizontal de campeones"
            >
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-y-1 left-1/2 z-20 w-[92px] -translate-x-1/2 rounded-md border-2 border-sapo/80 bg-sapo/5 shadow-[0_0_20px_color-mix(in_srgb,var(--color-sapo)_22%,transparent)]"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute top-0 left-1/2 z-20 h-2.5 w-0.5 -translate-x-1/2 bg-sapo"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute bottom-0 left-1/2 z-20 h-2.5 w-0.5 -translate-x-1/2 bg-sapo"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-y-0 left-0 z-10 w-16 bg-gradient-to-r from-fondo to-transparent"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-y-0 right-0 z-10 w-16 bg-gradient-to-l from-fondo to-transparent"
              />

              <div
                className="flex will-change-transform"
                style={{
                  gap: `${TARJETA_GAP}px`,
                  transform: `translate3d(${desplazamiento}px, 0, 0)`,
                  transition: girandoCampeon
                    ? `transform ${DURACION_RULETA_MS}ms cubic-bezier(0.1, 0.88, 0.22, 1)`
                    : "none",
                }}
              >
                {cinta.map((champ, idx) => (
                  <div
                    key={`${champ.id}-${idx}`}
                    className="flex shrink-0 flex-col items-center gap-1.5 rounded-md border border-borde/60 bg-superficie/35 p-2"
                    style={{ width: `${TARJETA_ANCHO}px` }}
                  >
                    <ImagenDD
                      src={urlCampeon(ddragon, champ.id)}
                      alt={champ.nombre}
                      respaldo={champ.nombre}
                      tamaño={48}
                    />
                    <span className="w-full truncate text-center text-[11px] font-medium text-texto">
                      {champ.nombre}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {campeonElegido && !mostrarCarrusel && (
            <div
              data-resultado-campeon="true"
              aria-live="polite"
              className="rotacao-revelar relative overflow-hidden rounded-lg border border-sapo/45 bg-fondo/60"
            >
              {splashGanador && (
                <img
                  src={splashGanador}
                  alt=""
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-20"
                />
              )}
              <div className="relative flex items-center gap-4 bg-gradient-to-r from-fondo/95 via-fondo/85 to-fondo/70 p-4">
                <ImagenDD
                  src={urlCampeon(ddragon, campeonElegido.id)}
                  alt={campeonElegido.nombre}
                  respaldo={campeonElegido.nombre}
                  tamaño={64}
                  className="ring-2 ring-sapo"
                />
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-semibold text-sapo">
                    Campeón asignado · {etiquetaLinea(lineaManual)}
                  </p>
                  <p className="marcador mt-0.5 truncate text-2xl text-texto">
                    {campeonElegido.nombre}
                  </p>
                  {campeonElegido.partidas > 0 ? (
                    <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs cifras">
                      {esNumero(campeonElegido.winrate) && (
                        <span className={`font-semibold ${claseWinrate(campeonElegido.winrate)}`}>
                          {Math.round(campeonElegido.winrate)}% WR
                        </span>
                      )}
                      {esNumero(campeonElegido.victorias) && esNumero(campeonElegido.derrotas) ? (
                        <span className="font-medium text-texto-suave">
                          <span className="text-victoria">{campeonElegido.victorias}V</span>
                          {" - "}
                          <span className="text-derrota">{campeonElegido.derrotas}D</span>
                        </span>
                      ) : (
                        <span className="text-texto-suave">
                          {campeonElegido.partidas}{" "}
                          {campeonElegido.partidas === 1 ? "partida" : "partidas"}
                        </span>
                      )}
                      {(esNumero(campeonElegido.kda) || campeonElegido.promedioKda) && (
                        <span className="text-texto-suave">
                          KDA{" "}
                          {esNumero(campeonElegido.kda) && (
                            <span className="font-semibold text-texto">
                              {fmtDecimal(campeonElegido.kda, 2)}
                            </span>
                          )}
                          {campeonElegido.promedioKda && (
                            <span className="ml-1 text-texto-suave/85">
                              ({fmtDecimal(campeonElegido.promedioKda.asesinatos, 1)} /{" "}
                              {fmtDecimal(campeonElegido.promedioKda.muertes, 1)} /{" "}
                              {fmtDecimal(campeonElegido.promedioKda.asistencias, 1)})
                            </span>
                          )}
                        </span>
                      )}
                    </div>
                  ) : slugJugador ? (
                    <p className="mt-1 text-xs text-texto-suave">
                      Sin partidas registradas en {etiquetaLinea(lineaManual)}
                    </p>
                  ) : null}
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </Dialogo>
  );
}
