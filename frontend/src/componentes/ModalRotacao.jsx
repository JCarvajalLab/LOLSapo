import { useEffect, useRef, useState } from "react";
import { urlCampeon, urlIconoPerfil } from "../logica/ddragon.js";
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
  { clave: "equipo", etiqueta: "Rotacao (5 líneas)" },
  { clave: "campeon", etiqueta: "Ruleta de campeón" },
];

/**
 * Modal interactivo de ROTACAO con 2 modos:
 * 1) Sorteo al azar de las 5 líneas entre los jugadores + botón de rotación cíclica.
 * 2) Selección manual de línea + ruleta de campeón (con filtro opcional de solo campeones jugados).
 */
export function ModalRotacao({ amigos = [], ddragon, campeonesStats, onCerrar }) {
  const [pestana, setPestana] = useState("equipo");

  // Estado Modo 1: Rotacao en equipo
  const [seleccionados, setSeleccionados] = useState(() =>
    amigos.slice(0, 5).map((a) => a.slug),
  );
  const [asignaciones, setAsignaciones] = useState([]);
  const [girandoEquipo, setGirandoEquipo] = useState(false);

  // Estado Modo 2: Ruleta de campeón
  const [lineaManual, setLineaManual] = useState("JUNGLE");
  const [slugJugador, setSlugJugador] = useState("");
  const [soloJugados, setSoloJugados] = useState(false);
  const [girandoCampeon, setGirandoCampeon] = useState(false);
  const [campeonElegido, setCampeonElegido] = useState(null);

  const timerEquipo = useRef(null);
  const timerCampeon = useRef(null);

  useEffect(() => {
    return () => {
      clearInterval(timerEquipo.current);
      clearInterval(timerCampeon.current);
    };
  }, []);

  const porSlug = new Map(amigos.map((a) => [a.slug, a]));

  const alternarJugador = (slug) => {
    setSeleccionados((prev) =>
      prev.includes(slug) ? prev.filter((s) => s !== slug) : [...prev, slug],
    );
  };

  const girarRotacao = () => {
    const elegidos = amigos.filter((a) => seleccionados.includes(a.slug)).slice(0, 5);
    if (elegidos.length === 0) return;
    clearInterval(timerEquipo.current);
    setGirandoEquipo(true);
    let pasos = 0;
    timerEquipo.current = setInterval(() => {
      setAsignaciones(sortearRotacao(elegidos));
      pasos += 1;
      if (pasos >= 8) {
        clearInterval(timerEquipo.current);
        setAsignaciones(sortearRotacao(elegidos));
        setGirandoEquipo(false);
      }
    }, 70);
  };

  const rotarSiguiente = () => {
    setAsignaciones((prev) => avanzarRotacion(prev));
  };

  const irARuletaCampeon = (slug, linea) => {
    setSlugJugador(slug);
    setLineaManual(linea);
    setCampeonElegido(null);
    setPestana("campeon");
  };

  const alCambiarJugador = (nuevoSlug) => {
    setSlugJugador(nuevoSlug);
    if (!nuevoSlug) setSoloJugados(false);
    setCampeonElegido(null);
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
    clearInterval(timerCampeon.current);
    setGirandoCampeon(true);
    let pasos = 0;
    timerCampeon.current = setInterval(() => {
      const idx = Math.floor(Math.random() * poolCampeones.length);
      setCampeonElegido(poolCampeones[idx]);
      pasos += 1;
      if (pasos >= 12) {
        clearInterval(timerCampeon.current);
        const finalIdx = Math.floor(Math.random() * poolCampeones.length);
        setCampeonElegido(poolCampeones[finalIdx]);
        setGirandoCampeon(false);
      }
    }, 65);
  };

  return (
    <Dialogo
      idTitulo="titulo-modal-rotacao"
      anchoMax="max-w-2xl"
      onCerrar={onCerrar}
      titulo={
        <>
          <h2 id="titulo-modal-rotacao" className="titulo-seccion text-lg">
            ROTACAO <span className="text-texto-suave">·</span> Ruleta de líneas y campeones
          </h2>
          <p className="mt-1 text-xs text-texto-suave">
            Modo 1 para sortear las líneas del grupo al azar; Modo 2 para elegir línea manual y sortear campeón.
          </p>
        </>
      }
    >
      <div className="mb-4">
        <div role="tablist" aria-label="Modos de ROTACAO" className="segmentos">
          {PESTANAS.map((p) => {
            const activo = pestana === p.clave;
            return (
              <button
                key={p.clave}
                type="button"
                role="tab"
                aria-selected={activo}
                onClick={() => setPestana(p.clave)}
                className="segmento min-h-9"
              >
                {p.etiqueta}
              </button>
            );
          })}
        </div>
      </div>

      {pestana === "equipo" ? (
        <div className="space-y-4">
          <div>
            <p className="mb-2 text-xs font-medium text-texto-suave">
              Participantes en la rotación ({seleccionados.length}/5):
            </p>
            <div className="flex flex-wrap gap-2">
              {amigos.slice(0, 5).map((amigo) => {
                const marcado = seleccionados.includes(amigo.slug);
                const nombre = amigo.nombre || amigo.riot_id?.split("#")[0] || amigo.slug;
                return (
                  <label
                    key={amigo.slug}
                    className={`flex cursor-pointer items-center gap-2 rounded-md border px-2.5 py-1.5 text-xs font-medium transition-colors ${
                      marcado
                        ? "border-sapo/50 bg-sapo-fondo text-texto"
                        : "border-borde bg-fondo/50 text-texto-suave"
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={marcado}
                      onChange={() => alternarJugador(amigo.slug)}
                      className="accent-sapo"
                    />
                    <span>{nombre}</span>
                  </label>
                );
              })}
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={seleccionados.length === 0 || girandoEquipo}
              onClick={girarRotacao}
              className="rounded-md border border-sapo/60 bg-sapo/25 px-4 py-2 text-sm font-semibold text-sapo transition-colors hover:bg-sapo/35 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {girandoEquipo ? "Sorteando líneas..." : "Girar Rotacao"}
            </button>
            {asignaciones.length > 0 && (
              <button
                type="button"
                disabled={girandoEquipo}
                onClick={rotarSiguiente}
                className="rounded-md border border-borde bg-superficie-alta/60 px-3 py-2 text-sm font-medium text-texto transition-colors hover:border-texto-suave disabled:opacity-50"
                title="Ciclo: Jungla → Top → Support → ADC → Mid"
              >
                Siguiente rotación →
              </button>
            )}
          </div>

          {asignaciones.length > 0 ? (
            <ul className="space-y-2" aria-label="Líneas asignadas">
              {asignaciones.map((item) => {
                const amigo = porSlug.get(item.slug);
                return (
                  <li
                    key={item.slug}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-borde bg-fondo/70 px-3 py-2"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <ImagenDD
                        src={urlIconoPerfil(ddragon, amigo?.perfil?.icono)}
                        alt={item.nombre}
                        respaldo={item.nombre}
                        tamaño={28}
                        redonda
                      />
                      <span className="truncate text-sm font-semibold text-texto">
                        {item.nombre}
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      <span className="rounded border border-sapo/40 bg-sapo/15 px-2.5 py-1 text-xs font-bold tracking-wide text-sapo">
                        {etiquetaLinea(item.linea)}
                      </span>
                      <button
                        type="button"
                        onClick={() => irARuletaCampeon(item.slug, item.linea)}
                        className="rounded border border-borde px-2 py-1 text-xs text-texto-suave hover:border-texto-suave hover:text-texto"
                      >
                        Ruleta campeón →
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="rounded-md border border-dashed border-borde p-4 text-center text-xs text-texto-suave">
              Presiona «Girar Rotacao» para asignar las líneas al azar. Luego puedes rotar partido a partido con «Siguiente rotación».
            </p>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          <div>
            <p className="mb-2 text-xs font-medium text-texto-suave">
              1. Elige la línea manualmente:
            </p>
            <div role="group" aria-label="Línea para ruleta de campeón" className="flex flex-wrap gap-1.5">
              {LINEAS_ROTACAO.map((l) => {
                const activa = lineaManual === l.clave;
                return (
                  <button
                    key={l.clave}
                    type="button"
                    aria-pressed={activa}
                    onClick={() => {
                      setLineaManual(l.clave);
                      setCampeonElegido(null);
                    }}
                    className={`rounded-md border px-3 py-1.5 text-xs font-semibold transition-colors ${
                      activa
                        ? "border-sapo bg-sapo/25 text-sapo"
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
                {amigos.map((a) => (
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
                  setCampeonElegido(null);
                }}
                className="accent-sapo"
              />
              <span>Solo campeones jugados</span>
            </label>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs text-texto-suave">
              {poolCampeones.length} campeones disponibles en {etiquetaLinea(lineaManual)}
              {usadoRespaldoHistorial && " (sin partidas en esta línea; usando su historial)"}
              {sinPosicionesMeta && " (catálogo general; sin roles meta cargados aún)"}
            </p>
            <button
              type="button"
              disabled={poolCampeones.length === 0 || girandoCampeon}
              onClick={girarRuletaCampeon}
              className="rounded-md border border-sapo/60 bg-sapo/25 px-4 py-2 text-sm font-semibold text-sapo transition-colors hover:bg-sapo/35 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {girandoCampeon ? "Girando..." : "Girar ruleta"}
            </button>
          </div>

          {campeonElegido ? (
            <div
              data-resultado-campeon="true"
              className="flex flex-col items-center gap-2 rounded-lg border border-sapo/50 bg-sapo-fondo/60 p-5 text-center"
            >
              <ImagenDD
                src={urlCampeon(ddragon, campeonElegido.id)}
                alt={campeonElegido.nombre}
                respaldo={campeonElegido.nombre}
                tamaño={64}
              />
              <p className="text-lg font-bold text-texto">{campeonElegido.nombre}</p>
              <p className="text-xs text-sapo">
                {etiquetaLinea(lineaManual)}
                {campeonElegido.partidas ? ` · ${campeonElegido.partidas} partidas previas` : ""}
              </p>
            </div>
          ) : (
            <p className="rounded-md border border-dashed border-borde p-5 text-center text-xs text-texto-suave">
              Elige la línea y presiona «Girar ruleta» para sortear un campeón.
            </p>
          )}
        </div>
      )}
    </Dialogo>
  );
}
