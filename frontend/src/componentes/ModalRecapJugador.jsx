import { useState } from "react";
import { nombreCampeon, urlCampeon, urlIconoPerfil, urlSplashCampeon } from "../logica/ddragon.js";
import {
  claseWinrate,
  esNumero,
  formatearWinrate,
  nombreRango,
  urlEmblemaRango,
} from "../logica/formato.js";

const formatearEntero = (n) => (esNumero(n) ? n.toLocaleString("es-CL") : "0");
import { Dialogo } from "./Dialogo.jsx";
import { ImagenDD } from "./ImagenDD.jsx";

const POSICION_SPLASH = {
  Ziggs: "object-[74%_25%]",
  Shaco: "object-[64%_22%]",
  Heimerdinger: "object-[78%_25%]",
  Hwei: "object-[52%_18%]",
  Twitch: "object-[55%_20%]",
};

const NOMBRES_LINEA = {
  TOP: "Superior",
  JUNGLE: "Jungla",
  MIDDLE: "Central",
  BOTTOM: "Inferior",
  UTILITY: "Soporte",
};

function formatearFechaCorta(fechaIso) {
  if (typeof fechaIso !== "string") return "";
  const partes = fechaIso.split("-");
  if (partes.length !== 3) return fechaIso;
  const anio = Number(partes[0]);
  const mes = Number(partes[1]) - 1;
  const dia = Number(partes[2]);
  const d = new Date(Date.UTC(anio, mes, dia));
  if (Number.isNaN(d.getTime())) return fechaIso;
  return new Intl.DateTimeFormat("es-CL", {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  }).format(d);
}

function datosFallback(amigo, datos) {
  const est = amigo?.estadisticas?.total ?? {};
  const campBloque = datos?.campeones?.por_amigo?.[amigo?.slug]?.todo;
  const lista = campBloque?.campeones ?? [];
  const estrella = [...lista].sort((a, b) => (b.partidas ?? 0) - (a.partidas ?? 0))[0] ?? null;
  return {
    partidas: est.partidas ?? 0,
    victorias: est.victorias ?? 0,
    derrotas: est.derrotas ?? 0,
    winrate: est.winrate ?? null,
    horas_jugadas: null,
    kda_ratio: null,
    promedio_kda: null,
    mejor_dia: null,
    peor_dia: null,
    mejor_racha: null,
    multikills: null,
    record_danio: null,
    danio_promedio: null,
    cs_promedio: null,
    vision_promedio: null,
    campeon_estrella: estrella,
    mejor_campeon_wr: null,
    rol_principal: null,
    mejor_duo: null,
  };
}

function FilaDato({ etiqueta, valor, detalle = null, claseValor = "text-texto" }) {
  return (
    <div className="flex items-baseline justify-between gap-2 border-b border-white/8 py-1 last:border-b-0">
      <span className="shrink-0 text-[10px] font-semibold tracking-wider text-texto-suave uppercase">
        {etiqueta}
      </span>
      <div className="min-w-0 text-right">
        <span className={`cifras text-xs font-bold ${claseValor}`}>{valor}</span>
        {detalle && (
          <span className="cifras ml-1.5 text-[10px] text-texto-suave">({detalle})</span>
        )}
      </div>
    </div>
  );
}

/**
 * Tarjeta modal estilo Recap anual ("Mi 2026") al presionar una persona en Estado de conexión.
 */
export function ModalRecapJugador({
  amigo,
  datos,
  ddragon,
  onCerrar,
  onVerPartidas,
}) {
  const recap = datos?.recap;
  const anios = Array.isArray(recap?.anios) && recap.anios.length > 0 ? recap.anios : [2026];
  const [anioSeleccionado, setAnioSeleccionado] = useState(recap?.anio_actual ?? anios[0]);

  if (!amigo) return null;

  const nombre = amigo.nombre || amigo.riot_id?.split("#")[0] || amigo.slug;
  const infoAnio =
    recap?.por_anio?.[String(anioSeleccionado)]?.[amigo.slug] ?? datosFallback(amigo, datos);

  const posicionRanking =
    datos?.ranking?.find((r) => r.slug === amigo.slug)?.posicion ?? null;
  const rango = amigo.rangos?.solo || amigo.rangos?.flex || null;
  const textoRango = nombreRango(rango);
  const urlEmblema = urlEmblemaRango(rango?.tier);

  const estrella = infoAnio.campeon_estrella;
  const mejorWr = infoAnio.mejor_campeon_wr;
  const splashUrl = estrella?.campeon_id
    ? urlSplashCampeon(ddragon, estrella.campeon_id, estrella.campeon)
    : null;
  const splashPos =
    POSICION_SPLASH[estrella?.campeon] ??
    POSICION_SPLASH[nombreCampeon(ddragon, estrella?.campeon_id, estrella?.campeon)] ??
    "object-[65%_22%]";
  const estrellaIcono = estrella?.campeon_id
    ? urlCampeon(ddragon, estrella.campeon_id, estrella.campeon)
    : null;
  const mejorWrIcono = mejorWr?.campeon_id
    ? urlCampeon(ddragon, mejorWr.campeon_id, mejorWr.campeon)
    : null;

  const duoAmigo = infoAnio.mejor_duo?.slug
    ? datos?.amigos?.find((a) => a.slug === infoAnio.mejor_duo.slug)
    : null;
  const duoNombre = duoAmigo?.nombre || duoAmigo?.riot_id?.split("#")[0] || infoAnio.mejor_duo?.slug;

  const mk = infoAnio.multikills;
  const multikillsTexto = mk
    ? [
        mk.pentas > 0 ? `${mk.pentas} Penta` : null,
        mk.quadras > 0 ? `${mk.quadras} Quadra` : null,
        mk.triples > 0 ? `${mk.triples} Triple` : null,
        mk.dobles > 0 ? `${mk.dobles} Doble` : null,
      ]
        .filter(Boolean)
        .join(" · ") || "Sin multikills"
    : null;

  return (
    <Dialogo idTitulo="titulo-recap-jugador" anchoMax="max-w-md" sinMarco onCerrar={onCerrar}>
      <div className="relative flex max-h-[90vh] flex-col justify-between overflow-y-auto rounded-xl border border-sapo/35 bg-fondo shadow-2xl shadow-black/70">
        {/* Fondo completo con Splash Art del campeón más jugado */}
        {splashUrl && (
          <img
            src={splashUrl}
            alt=""
            aria-hidden="true"
            decoding="async"
            referrerPolicy="no-referrer"
            className={`pointer-events-none absolute inset-0 h-full w-full object-cover ${splashPos} opacity-55 saturate-125`}
          />
        )}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-b from-fondo/35 via-fondo/75 to-fondo/95"
        />

        <div className="relative flex flex-1 flex-col justify-between p-4 sm:p-5">
          <div>
            {/* Cabecera */}
            <div className="flex items-start justify-between gap-3">
              <div className="flex min-w-0 items-center gap-2.5">
                <div className="rounded-full ring-2 ring-sapo ring-offset-2 ring-offset-fondo">
                  <ImagenDD
                    src={urlIconoPerfil(ddragon, amigo.perfil?.icono)}
                    alt=""
                    respaldo={amigo.riot_id}
                    tamaño={40}
                    redonda
                  />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] font-bold tracking-widest text-sapo uppercase">
                      MI {anioSeleccionado}
                    </span>
                    {anios.length > 1 && (
                      <select
                        aria-label="Seleccionar año"
                        value={anioSeleccionado}
                        onChange={(e) => setAnioSeleccionado(Number(e.target.value))}
                        className="rounded border border-borde bg-superficie px-1.5 py-0.5 text-[11px] text-texto"
                      >
                        {anios.map((a) => (
                          <option key={a} value={a}>
                            {a}
                          </option>
                        ))}
                      </select>
                    )}
                  </div>
                  <h2
                    id="titulo-recap-jugador"
                    className="truncate font-titulo text-xl font-extrabold text-texto"
                  >
                    {nombre}
                  </h2>
                  <p className="truncate text-[11px] text-texto-suave">{amigo.riot_id}</p>
                </div>
              </div>

              <button
                type="button"
                onClick={onCerrar}
                aria-label="Cerrar"
                className="flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-full border border-borde/90 bg-superficie-alta/80 text-xs text-texto-suave transition-all hover:border-sapo/60 hover:text-texto focus-visible:ring-2 focus-visible:ring-sapo focus-visible:outline-none"
              >
                <span aria-hidden="true">✕</span>
              </button>
            </div>

          {/* Ranking y Liga */}
          <div className="mt-3 flex flex-wrap items-end justify-between gap-2 border-b border-white/10 pb-2.5">
            <div>
              <p className="text-[10px] font-bold tracking-widest text-sapo uppercase">
                Grupo LOLSapo {anioSeleccionado}
              </p>
              <div className="mt-0.5 flex items-baseline gap-2.5">
                {posicionRanking !== null && (
                  <span className="cifras font-titulo text-4xl leading-none font-black text-sapo">
                    #{posicionRanking}
                  </span>
                )}
                <div className="flex items-center gap-1.5">
                  {urlEmblema && (
                    <img src={urlEmblema} alt="" className="size-7 object-contain" />
                  )}
                  <span className="text-sm font-bold text-texto">
                    {textoRango
                      ? `${textoRango}${esNumero(rango?.lp) ? ` · ${rango.lp} LP` : ""}`
                      : "Sin clasificar"}
                  </span>
                </div>
              </div>
            </div>
            {infoAnio.rol_principal && (
              <span className="rounded-full border border-sapo/35 bg-sapo-fondo/70 px-2.5 py-0.5 text-[11px] font-semibold text-sapo">
                Rol: {NOMBRES_LINEA[infoAnio.rol_principal.linea] ?? infoAnio.rol_principal.linea} (
                {infoAnio.rol_principal.porcentaje}%)
              </span>
            )}
          </div>

          {/* Métricas principales */}
          <div className="mt-2">
            <FilaDato
              etiqueta="Partidas"
              valor={`${formatearEntero(infoAnio.partidas)} · ${formatearWinrate(infoAnio.winrate)} victorias`}
              detalle={`${formatearEntero(infoAnio.victorias)}V - ${formatearEntero(infoAnio.derrotas)}D`}
              claseValor={claseWinrate(infoAnio.winrate)}
            />
            {infoAnio.promedio_kda && (
              <FilaDato
                etiqueta="KDA medio"
                valor={`${infoAnio.promedio_kda.asesinatos} / ${infoAnio.promedio_kda.muertes} / ${infoAnio.promedio_kda.asistencias}`}
                detalle={esNumero(infoAnio.kda_ratio) ? `${infoAnio.kda_ratio} KDA` : null}
              />
            )}
            {esNumero(infoAnio.horas_jugadas) && (
              <FilaDato
                etiqueta="En partida"
                valor={`${infoAnio.horas_jugadas.toLocaleString("es-CL")} horas`}
              />
            )}
            {infoAnio.mejor_dia && (
              <FilaDato
                etiqueta="Mejor día"
                valor={`${infoAnio.mejor_dia.victorias}V - ${infoAnio.mejor_dia.derrotas}D · ${formatearFechaCorta(infoAnio.mejor_dia.fecha)}`}
                detalle={`${formatearWinrate(infoAnio.mejor_dia.winrate)} winrate ese día`}
                claseValor="text-victoria"
              />
            )}
            {infoAnio.peor_dia && (
              <FilaDato
                etiqueta="Peor día"
                valor={`${infoAnio.peor_dia.victorias}V - ${infoAnio.peor_dia.derrotas}D · ${formatearFechaCorta(infoAnio.peor_dia.fecha)}`}
                detalle={`${formatearWinrate(infoAnio.peor_dia.winrate)} winrate ese día`}
                claseValor="text-derrota"
              />
            )}
            {esNumero(infoAnio.mejor_racha) && infoAnio.mejor_racha > 0 && (
              <FilaDato
                etiqueta="Mejor racha"
                valor={`${infoAnio.mejor_racha} victorias seguidas`}
                claseValor="text-sapo"
              />
            )}
            {infoAnio.record_danio && (
              <FilaDato
                etiqueta="Récord de daño"
                valor={`${formatearEntero(infoAnio.record_danio.danio)}`}
                detalle={
                  infoAnio.record_danio.campeon_id || infoAnio.record_danio.campeon
                    ? `Con ${nombreCampeon(ddragon, infoAnio.record_danio.campeon_id, infoAnio.record_danio.campeon)}`
                    : null
                }
              />
            )}
            {esNumero(infoAnio.danio_promedio) && (
              <FilaDato
                etiqueta="Promedios"
                valor={`${formatearEntero(infoAnio.danio_promedio)} daño`}
                detalle={`${infoAnio.cs_promedio ?? 0} CS · ${infoAnio.vision_promedio ?? 0} visión`}
              />
            )}
            {multikillsTexto && <FilaDato etiqueta="Multikills" valor={multikillsTexto} />}
            {infoAnio.mejor_duo && (
              <FilaDato
                etiqueta="Mejor dúo"
                valor={`${duoNombre} · ${formatearWinrate(infoAnio.mejor_duo.winrate)}`}
                detalle={`${infoAnio.mejor_duo.victorias}V de ${infoAnio.mejor_duo.partidas} partidas juntos`}
              />
            )}
          </div>

          </div>

          {/* Campeón más jugado, mejor winrate y acción */}
          <div>
            {(estrella || mejorWr) && (
            <div className="mt-3 space-y-1.5">
              {estrella && (
                <div className="flex items-center gap-2.5 rounded-lg border border-sapo/35 bg-superficie/75 p-2.5">
                  {estrellaIcono && (
                    <img
                      src={estrellaIcono}
                      alt=""
                      className="size-10 shrink-0 rounded-md border border-sapo/50 object-cover"
                    />
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="text-[10px] font-bold tracking-widest text-sapo uppercase">
                      Tu campeón (más jugado)
                    </p>
                    <p className="truncate font-titulo text-base font-bold text-texto">
                      {nombreCampeon(ddragon, estrella.campeon_id, estrella.campeon)}
                    </p>
                    <p className="cifras text-[11px] text-texto-suave">
                      {formatearEntero(estrella.partidas)} partidas ·{" "}
                      <span className={claseWinrate(estrella.winrate)}>
                        {formatearWinrate(estrella.winrate)} ganadas
                      </span>
                      {esNumero(estrella.kda) ? ` · ${estrella.kda} KDA` : ""}
                    </p>
                  </div>
                </div>
              )}

              {mejorWr ? (
                <div className="flex items-center gap-2.5 rounded-lg border border-borde bg-superficie/55 px-2.5 py-1.5">
                  {mejorWrIcono && (
                    <img
                      src={mejorWrIcono}
                      alt=""
                      className="size-8 shrink-0 rounded-md border border-borde object-cover"
                    />
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="text-[10px] font-bold tracking-widest text-victoria uppercase">
                      Mejor winrate (mín. 10 partidas)
                    </p>
                    <p className="truncate text-xs font-semibold text-texto">
                      {nombreCampeon(ddragon, mejorWr.campeon_id, mejorWr.campeon)}{" "}
                      <span className="cifras text-[11px] font-normal text-texto-suave">
                        · {formatearEntero(mejorWr.partidas)} p ·{" "}
                        <span className="font-semibold text-victoria">
                          {formatearWinrate(mejorWr.winrate)}
                        </span>
                      </span>
                    </p>
                  </div>
                </div>
              ) : (
                <div className="flex items-center gap-2.5 rounded-lg border border-borde/70 bg-superficie/40 px-2.5 py-2">
                  <div className="min-w-0 flex-1">
                    <p className="text-[10px] font-bold tracking-widest text-texto-suave uppercase">
                      Mejor winrate (mín. 10 partidas)
                    </p>
                    <p className="text-[11px] text-texto-suave">
                      Ninguno aún ({nombre} no alcanza 10 partidas con un campeón)
                    </p>
                  </div>
                </div>
              )}
            </div>
          )}

            {/* Acción inferior */}
            {onVerPartidas && (
              <div className="mt-3 flex justify-end">
                <button
                  type="button"
                  onClick={() => onVerPartidas(amigo.slug)}
                  className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-sapo px-3.5 py-1.5 text-xs font-bold text-fondo transition hover:brightness-110"
                >
                  Ver últimas partidas →
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </Dialogo>
  );
}
