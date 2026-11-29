import { useEffect, useRef, useState } from "react";
import { urlCampeon, urlIconoPerfil, urlSplashCampeon } from "../logica/ddragon.js";
import {
  avanzarRotacion,
  campeonesPorPool,
  etiquetaLinea,
  LINEAS_ROTACAO,
  sortearRotacao,
} from "../logica/rotacao.js";
import { Dialogo } from "./Dialogo.jsx";
import { ImagenDD } from "./ImagenDD.jsx";

const PESTANAS = [
  { clave: "equipo", etiqueta: "Rotacao en equipo" },
  { clave: "campeon", etiqueta: "Ruleta de campeón" },
];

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
 * 1) Rotacao en equipo (siempre los 5 integrantes) con fijación secuencial y avance cíclico de ronda.
 * 2) Selección manual de línea + ruleta horizontal de campeones con filtro opcional de campeones jugados.
 */
export function ModalRotacao({ amigos = [], ddragon, campeonesStats, onCerrar }) {
  const [pestana, setPestana] = useState("equipo");
  const equipoFijo = amigos.slice(0, 5);

  // Modo 1: Rotacao (5 líneas)
  const [asignaciones, setAsignaciones] = useState([]);
  const [fijadosHasta, setFijadosHasta] = useState(0);
  const [ronda, setRonda] = useState(0);
  const [claveAnimEquipo, setClaveAnimEquipo] = useState(0);

  // Modo 2: Ruleta de campeón
  const [lineaManual, setLineaManual] = useState("JUNGLE");
  const [slugJugador, setSlugJugador] = useState("");
  const [soloJugados, setSoloJugados] = useState(false);
  const [girandoCampeon, setGirandoCampeon] = useState(false);
  const [cinta, setCinta] = useState([]);
  const [desplazamiento, setDesplazamiento] = useState(0);
  const [campeonElegido, setCampeonElegido] = useState(null);

  const timersEquipo = useRef([]);
  const timerRuleta = useRef(null);
  const rafRuleta = useRef(null);
  const carruselRef = useRef(null);

  const limpiarTimersEquipo = () => {
    timersEquipo.current.forEach((id) => clearTimeout(id));
    timersEquipo.current = [];
  };

  useEffect(() => {
    return () => {
      limpiarTimersEquipo();
      clearTimeout(timerRuleta.current);
      if (rafRuleta.current) cancelAnimationFrame(rafRuleta.current);
    };
  }, []);

  const porSlug = new Map(equipoFijo.map((a) => [a.slug, a]));
  const fijandoEquipo = asignaciones.length > 0 && fijadosHasta < asignaciones.length;

  const prefiereMovimientoReducido = () =>
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const animarBloqueoSecuencial = (nuevasAsignaciones) => {
    limpiarTimersEquipo();
    setClaveAnimEquipo((k) => k + 1);
    setAsignaciones(nuevasAsignaciones);

    if (prefiereMovimientoReducido() || nuevasAsignaciones.length <= 1) {
      setFijadosHasta(nuevasAsignaciones.length);
      return;
    }

    setFijadosHasta(0);
    nuevasAsignaciones.forEach((_, idx) => {
      const id = setTimeout(() => {
        setFijadosHasta(idx + 1);
      }, 95 * (idx + 1));
      timersEquipo.current.push(id);
    });
  };

  const girarRotacao = () => {
    if (equipoFijo.length === 0) return;
    setRonda(1);
    animarBloqueoSecuencial(sortearRotacao(equipoFijo));
  };

  const rotarSiguiente = () => {
    if (asignaciones.length === 0) return;
    setRonda((r) => r + 1);
    animarBloqueoSecuencial(avanzarRotacion(asignaciones));
  };

  const irARuletaCampeon = (slug, linea) => {
    clearTimeout(timerRuleta.current);
    if (rafRuleta.current) cancelAnimationFrame(rafRuleta.current);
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

    const ganador = poolCampeones[Math.floor(Math.random() * poolCampeones.length)];
    const nuevaCinta = construirCinta(poolCampeones, ganador);
    const anchoContenedor = carruselRef.current?.clientWidth || 520;
    const centroGanador = INDICE_GANADOR * PASO_CARRUSEL + TARJETA_ANCHO / 2;
    const destino = -(centroGanador - anchoContenedor / 2);

    if (prefiereMovimientoReducido()) {
      setCinta(nuevaCinta);
      setGirandoCampeon(false);
      setDesplazamiento(destino);
      setCampeonElegido(ganador);
      return;
    }

    setCampeonElegido(null);
    setGirandoCampeon(false);
    setDesplazamiento(0);
    setCinta(nuevaCinta);

    // Dos cuadros para garantizar que el navegador pinte la posición 0 antes de iniciar la transición.
    rafRuleta.current = requestAnimationFrame(() => {
      rafRuleta.current = requestAnimationFrame(() => {
        setGirandoCampeon(true);
        setDesplazamiento(destino);
      });
    });

    timerRuleta.current = setTimeout(() => {
      setGirandoCampeon(false);
      setCampeonElegido(ganador);
    }, DURACION_RULETA_MS + 60);
  };

  const splashGanador = campeonElegido ? urlSplashCampeon(ddragon, campeonElegido.id) : null;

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
            Asigna las 5 líneas al azar y avanza la rotación partida a partida, o sortea un campeón en tu línea.
          </p>
        </>
      }
    >
      <div className="mb-4">
        <div role="tablist" aria-label="Modos de Rotacao" className="segmentos">
          {PESTANAS.map((p) => {
            const activo = pestana === p.clave;
            return (
              <button
                key={p.clave}
                type="button"
                role="tab"
                aria-selected={activo}
                onClick={() => setPestana(p.clave)}
                className="segmento min-h-9 cursor-pointer"
              >
                {p.etiqueta}
              </button>
            );
          })}
        </div>
      </div>

      {pestana === "equipo" ? (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-borde bg-fondo/50 px-3 py-2">
            <div className="text-xs text-texto-suave">
              <span className="font-semibold text-texto">Orden de rotación:</span>{" "}
              Jungla · Top · Support · ADC · Mid
            </div>
            {ronda > 0 && (
              <span className="cifras rounded border border-sapo/40 bg-sapo/15 px-2 py-0.5 text-xs font-semibold text-sapo">
                Partida {ronda}
              </span>
            )}
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={equipoFijo.length === 0 || fijandoEquipo}
              onClick={girarRotacao}
              className="cursor-pointer rounded-md border border-sapo/60 bg-sapo/20 px-4 py-2 text-sm font-semibold text-sapo transition-colors hover:bg-sapo/30 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {fijandoEquipo ? "Sorteando líneas..." : asignaciones.length > 0 ? "Volver a sortear" : "Sortear líneas"}
            </button>
            {asignaciones.length > 0 && (
              <button
                type="button"
                disabled={fijandoEquipo}
                onClick={rotarSiguiente}
                className="cursor-pointer rounded-md border border-borde bg-superficie-alta/70 px-3.5 py-2 text-sm font-medium text-texto transition-colors hover:border-texto-suave disabled:cursor-not-allowed disabled:opacity-50"
                title="Avanzar en el ciclo: Jungla → Top → Support → ADC → Mid"
              >
                Rotar siguiente partida
              </button>
            )}
          </div>

          {asignaciones.length > 0 ? (
            <ul className="space-y-2" aria-label="Líneas asignadas">
              {asignaciones.map((item, idx) => {
                const amigo = porSlug.get(item.slug);
                const fijado = idx < fijadosHasta;
                return (
                  <li
                    key={`${claveAnimEquipo}-${item.slug}`}
                    className={`flex flex-wrap items-center justify-between gap-2 rounded-md border px-3 py-2 transition-opacity ${
                      fijado
                        ? "rotacao-lock border-borde bg-fondo/80 opacity-100"
                        : "border-borde/40 bg-fondo/30 opacity-35"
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
                      <span className="marcador min-w-[5.25rem] rounded border border-sapo/40 bg-sapo/15 px-2.5 py-1 text-center text-xs tracking-wide text-sapo">
                        {fijado ? etiquetaLinea(item.linea) : "···"}
                      </span>
                      <button
                        type="button"
                        disabled={!fijado}
                        onClick={() => irARuletaCampeon(item.slug, item.linea)}
                        className="cursor-pointer rounded border border-borde px-2.5 py-1 text-xs text-texto-suave transition-colors hover:border-texto-suave hover:text-texto disabled:cursor-not-allowed disabled:opacity-40"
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
                    className="flex items-center justify-between gap-2 rounded-md border border-borde/70 bg-fondo/45 px-3 py-2"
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
        <div className="space-y-4">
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
                        : "border-borde bg-fondo/60 text-texto-suave hover:border-texto-suave hover:text-texto"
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
              disabled={poolCampeones.length === 0 || girandoCampeon}
              onClick={girarRuletaCampeon}
              className="cursor-pointer rounded-md border border-sapo/60 bg-sapo/20 px-4 py-2 text-sm font-semibold text-sapo transition-colors hover:bg-sapo/30 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {girandoCampeon ? "Girando ruleta..." : campeonElegido ? "Girar de nuevo" : "Girar ruleta"}
            </button>
          </div>

          {/* Pista horizontal de ruleta */}
          <div
            ref={carruselRef}
            className="relative overflow-hidden rounded-lg border border-borde bg-fondo py-4"
            aria-label="Ruleta horizontal de campeones"
          >
            {/* Marcador central fijo */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-1 left-1/2 z-20 w-[92px] -translate-x-1/2 rounded-md border-2 border-sapo/75 bg-sapo/5 shadow-[0_0_20px_rgba(245,184,61,0.2)]"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute top-0 left-1/2 z-20 h-2.5 w-0.5 -translate-x-1/2 bg-sapo"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute bottom-0 left-1/2 z-20 h-2.5 w-0.5 -translate-x-1/2 bg-sapo"
            />
            {/* Degradados laterales para integrar bordes sin cortes bruscos */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 left-0 z-10 w-16 bg-gradient-to-r from-fondo to-transparent"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 right-0 z-10 w-16 bg-gradient-to-l from-fondo to-transparent"
            />

            {cinta.length > 0 ? (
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
                {cinta.map((champ, idx) => {
                  const esGanadorDetenido = !girandoCampeon && campeonElegido && idx === INDICE_GANADOR;
                  return (
                    <div
                      key={`${champ.id}-${idx}`}
                      className={`flex shrink-0 flex-col items-center gap-1.5 rounded-md border p-2 ${
                        esGanadorDetenido
                          ? "border-sapo/60 bg-sapo-fondo/70"
                          : "border-borde/70 bg-superficie/90"
                      }`}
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
                  );
                })}
              </div>
            ) : (
              <div className="flex items-center justify-center py-4 text-xs text-texto-suave">
                Presiona «Girar ruleta» para sortear un campeón de {etiquetaLinea(lineaManual)}.
              </div>
            )}
          </div>

          {campeonElegido && !girandoCampeon && (
            <div
              data-resultado-campeon="true"
              className="rotacao-revelar relative overflow-hidden rounded-lg border border-sapo/60 bg-superficie"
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
                  {campeonElegido.partidas ? (
                    <p className="mt-1 text-xs text-texto-suave">
                      {campeonElegido.partidas} partidas registradas con este campeón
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
