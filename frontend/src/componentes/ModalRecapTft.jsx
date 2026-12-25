import { useState } from "react";
import { urlCampeon, urlIconoPerfil, urlSplashCampeon } from "../logica/ddragon.js";
import {
  nombreCampeonTft,
  nombreDesdeId,
  nombreRasgoTft,
  urlCampeonTft,
  urlRasgoTft,
} from "../logica/ddragonTft.js";
import {
  esNumero,
  formatearWinrate,
  urlEmblemaRango,
} from "../logica/formato.js";
import { textoRangoTft } from "../logica/tft.js";
import { Dialogo } from "./Dialogo.jsx";
import { ImagenDD } from "./ImagenDD.jsx";

const formatearEntero = (n) => (esNumero(n) ? n.toLocaleString("es-CL") : "0");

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

const normalizarNombre = (texto) =>
  String(texto || "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");

/**
 * Busca la primera unidad de TFT cuyo nombre coincida con un campeón de LoL en Data Dragon,
 * para poder usar su Splash Art panorámico real de fondo y su retrato.
 */
function buscarCampeonLolParaUnidad(unidades, ddragonPerfil) {
  const mapa = ddragonPerfil?.campeones;
  if (!mapa || typeof mapa !== "object" || !Array.isArray(unidades)) return null;
  const entradas = Object.entries(mapa).filter(([, v]) => v && typeof v === "object");
  for (const u of unidades) {
    if (!u?.id) continue;
    const objetivo = normalizarNombre(nombreDesdeId(u.id));
    if (!objetivo) continue;
    const match = entradas.find(
      ([, v]) =>
        normalizarNombre(v.id) === objetivo || normalizarNombre(v.nombre) === objetivo,
    );
    if (match) {
      return { unidad: u, champKey: match[0], champId: match[1].id };
    }
  }
  return null;
}

function FilaDato({ etiqueta, valor, detalle = null, claseValor = "text-texto" }) {
  return (
    <div className="flex items-baseline justify-between gap-2 border-b border-white/8 py-1.5 last:border-b-0">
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
 * Tarjeta modal compacta estilo Recap anual para TFT ("MI 2026 · TFT") con Splash Art real
 * de campeón cuando hay coincidencia, 3 KPIs destacados y barra visual de puestos.
 */
export function ModalRecapTft({
  amigo,
  datos,
  ddragon,
  ddragonPerfil = null,
  onCerrar,
  onVerPartidas,
}) {
  const recap = datos?.recap;
  const anios = Array.isArray(recap?.anios) && recap.anios.length > 0 ? recap.anios : [2026];
  const [anioSeleccionado, setAnioSeleccionado] = useState(recap?.anio_actual ?? anios[0]);

  if (!amigo) return null;

  const nombre = amigo.nombre || amigo.riot_id?.split("#")[0] || amigo.slug;
  const infoRecap = recap?.por_anio?.[String(anioSeleccionado)]?.[amigo.slug];
  const totalFallback = amigo?.estadisticas?.total;
  const usarFallbackTotal =
    !infoRecap && esNumero(totalFallback?.partidas) && totalFallback.partidas > 0;
  const infoAnio = infoRecap ?? {
    partidas: usarFallbackTotal ? totalFallback.partidas : 0,
    primeros: 0,
    top4: usarFallbackTotal ? (totalFallback.top4 ?? 0) : 0,
    top4_pct: usarFallbackTotal ? (totalFallback.top4_pct ?? null) : null,
    primeros_pct: null,
    promedio: usarFallbackTotal ? (totalFallback.promedio ?? null) : null,
    puestos: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0, 7: 0, 8: 0 },
    horas_jugadas: 0,
    mejor_dia: null,
    peor_dia: null,
    mejor_racha_top4: 0,
    record_danio: null,
    eliminados_total: 0,
    nivel_promedio: null,
    unidad_favorita: null,
    unidades_top: [],
    rasgo_favorito: null,
    composicion_favorita: null,
    carries_top: [],
  };

  const posicionRanking =
    datos?.ranking?.find((r) => r.slug === amigo.slug)?.posicion ?? null;
  const rango = amigo.rangos?.ranked ?? null;
  const textoRango = rango ? textoRangoTft(rango) : null;
  const urlEmblema = urlEmblemaRango(rango?.tier);

  const compFav = infoAnio.composicion_favorita ?? null;
  const carriesTop = Array.isArray(infoAnio.carries_top) ? infoAnio.carries_top : [];
  const unidadesTop =
    Array.isArray(infoAnio.unidades_top) && infoAnio.unidades_top.length > 0
      ? infoAnio.unidades_top
      : infoAnio.unidad_favorita
        ? [infoAnio.unidad_favorita]
        : [];
  const candidatosSplash = [
    compFav?.carry_id ? { id: compFav.carry_id } : null,
    ...carriesTop,
    ...unidadesTop,
  ].filter(Boolean);
  const matchLol = buscarCampeonLolParaUnidad(candidatosSplash, ddragonPerfil);
  const rasgoPrincipalId = compFav?.rasgo_id ?? infoAnio.rasgo_favorito?.id ?? null;
  const carryCompId = compFav?.carry_id ?? null;
  const carryTop = carriesTop[0] ?? null;
  const mostrarCarryTop = Boolean(
    carryTop?.id && (!carryCompId || carryTop.id !== carryCompId),
  );
  const carryImagenId = carryCompId ?? carryTop?.id ?? matchLol?.unidad?.id ?? null;

  const splashUrl = matchLol
    ? urlSplashCampeon(ddragonPerfil, matchLol.champKey, matchLol.champId)
    : null;
  const matchRetratoLol = carryImagenId
    ? buscarCampeonLolParaUnidad([{ id: carryImagenId }], ddragonPerfil)
    : null;
  const retratoUrl =
    (carryImagenId ? urlCampeonTft(ddragon, carryImagenId) : null) ??
    (matchRetratoLol
      ? urlCampeon(ddragonPerfil, matchRetratoLol.champKey, matchRetratoLol.champId)
      : null) ??
    (matchLol ? urlCampeon(ddragonPerfil, matchLol.champKey, matchLol.champId) : null);
  const rasgoUrl = rasgoPrincipalId ? urlRasgoTft(ddragon, rasgoPrincipalId) : null;
  const iconoPerfil = urlIconoPerfil(ddragonPerfil ?? ddragon, amigo.perfil?.icono);

  const total = infoAnio.partidas || 0;
  const dist = infoAnio.puestos ?? {};
  const cntPrimero = esNumero(infoAnio.primeros) ? infoAnio.primeros : (dist["1"] ?? 0);
  const cntTop4 = esNumero(infoAnio.top4) ? infoAnio.top4 : 0;
  const cntTop2a4 = Math.max(0, cntTop4 - cntPrimero);
  const cntAbajo = Math.max(0, total - cntTop4);

  const pctPrimero = total > 0 ? (cntPrimero / total) * 100 : 0;
  const pctTop2a4 = total > 0 ? (cntTop2a4 / total) * 100 : 0;
  const pctAbajo = total > 0 ? Math.max(0, 100 - pctPrimero - pctTop2a4) : 0;

  return (
    <Dialogo idTitulo="titulo-recap-tft" anchoMax="max-w-md" sinMarco onCerrar={onCerrar}>
      <div
        className={`relative flex max-h-[90vh] flex-col justify-between overflow-y-auto rounded-2xl border border-sapo/35 bg-fondo shadow-2xl shadow-black/80 ${
          !splashUrl ? "hero-mesh" : ""
        }`}
      >
        {splashUrl ? (
          <img
            src={splashUrl}
            alt=""
            aria-hidden="true"
            decoding="async"
            referrerPolicy="no-referrer"
            className="pointer-events-none absolute inset-0 h-full w-full object-cover object-[60%_20%] opacity-65 saturate-135"
          />
        ) : (
          urlEmblema && (
            <img
              src={urlEmblema}
              alt=""
              aria-hidden="true"
              className="pointer-events-none absolute -top-6 -right-6 size-44 object-contain opacity-12"
            />
          )
        )}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-b from-fondo/15 via-fondo/58 to-fondo/92"
        />

        <div className="relative flex flex-1 flex-col justify-between p-4 sm:p-5">
          <div>
            {/* Cabecera */}
            <div className="flex items-start justify-between gap-3">
              <div className="flex min-w-0 items-center gap-2.5">
                <div className="rounded-full ring-2 ring-sapo ring-offset-2 ring-offset-fondo">
                  <ImagenDD
                    src={iconoPerfil}
                    alt=""
                    respaldo={amigo.riot_id}
                    tamaño={40}
                    redonda
                  />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] font-bold tracking-widest text-sapo uppercase">
                      MI {anioSeleccionado} · TFT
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
                    id="titulo-recap-tft"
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
                className="flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-full border border-borde/90 bg-superficie-alta/80 text-xs text-texto-suave transition-colors hover:border-sapo/60 hover:text-texto focus-visible:ring-2 focus-visible:ring-sapo focus-visible:outline-none"
              >
                <span aria-hidden="true">✕</span>
              </button>
            </div>

            {/* Ranking y Liga */}
            <div className="mt-3 flex flex-wrap items-end justify-between gap-2 border-b border-white/10 pb-2.5">
              <div>
                <p className="text-[10px] font-bold tracking-widest text-sapo uppercase">
                  Grupo LOLSapo TFT {anioSeleccionado}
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
                      {textoRango || "Sin clasificar"}
                    </span>
                  </div>
                </div>
              </div>
              {esNumero(infoAnio.nivel_promedio) && (
                <span className="rounded-full border border-sapo/35 bg-sapo-fondo/70 px-2.5 py-0.5 text-[11px] font-semibold text-sapo">
                  Nv. {infoAnio.nivel_promedio} prom.
                </span>
              )}
            </div>

            {/* Contenido principal o estado vacío */}
            {total === 0 ? (
              <div className="mt-6 rounded-xl border border-dashed border-borde bg-superficie/65 px-4 py-8 text-center">
                <p className="font-titulo text-sm font-bold text-texto">
                  Sin partidas de TFT registradas en {anioSeleccionado}
                </p>
                <p className="mt-1 text-xs text-texto-suave">
                  Cuando {nombre} complete partidas clasificatorias o indexadas por Riot, aparecerá su resumen aquí.
                </p>
              </div>
            ) : (
              <>
                {/* Tira de 3 KPIs protagonistas */}
                <dl className="mt-3 grid grid-cols-3 gap-2">
                  <div className="rounded-xl border border-white/10 bg-fondo/55 px-2.5 py-2 text-center backdrop-blur-[2px]">
                    <dt className="text-[9px] font-bold tracking-wider text-texto-suave uppercase">
                      Partidas
                    </dt>
                    <dd className="cifras mt-0.5 font-titulo text-xl font-extrabold text-texto">
                      {formatearEntero(total)}
                    </dd>
                  </div>
                  <div className="rounded-xl border border-sapo/25 bg-fondo/55 px-2.5 py-2 text-center backdrop-blur-[2px]">
                    <dt className="text-[9px] font-bold tracking-wider text-sapo uppercase">
                      Top 4
                    </dt>
                    <dd className="cifras mt-0.5 font-titulo text-xl font-extrabold text-victoria">
                      {formatearWinrate(infoAnio.top4_pct)}
                    </dd>
                  </div>
                  <div className="rounded-xl border border-white/10 bg-fondo/55 px-2.5 py-2 text-center backdrop-blur-[2px]">
                    <dt className="text-[9px] font-bold tracking-wider text-texto-suave uppercase">
                      Promedio
                    </dt>
                    <dd
                      className={`cifras mt-0.5 font-titulo text-xl font-extrabold ${
                        esNumero(infoAnio.promedio) && infoAnio.promedio <= 4
                          ? "text-oro"
                          : "text-texto"
                      }`}
                    >
                      {esNumero(infoAnio.promedio) ? `#${infoAnio.promedio}` : "—"}
                    </dd>
                  </div>
                </dl>

                {/* Barra visual de distribución de puestos (1.º · 2.º-4.º · 5.º-8.º) */}
                <div className="mt-3 rounded-xl border border-white/8 bg-fondo/50 px-3 py-2.5">
                  <div className="mb-1.5 flex items-center justify-between text-[10px] font-semibold tracking-wider text-texto-suave uppercase">
                    <span>Distribución de puestos</span>
                    {esNumero(infoAnio.primeros_pct) && (
                      <span className="cifras text-oro">
                        {formatearWinrate(infoAnio.primeros_pct)} victorias
                      </span>
                    )}
                  </div>
                  <div
                    role="img"
                    aria-label={`${cntPrimero} primeros, ${cntTop2a4} entre segundo y cuarto, ${cntAbajo} entre quinto y octavo`}
                    className="flex h-2.5 w-full overflow-hidden rounded-full bg-superficie-alta"
                  >
                    {pctPrimero > 0 && (
                      <div
                        className="h-full bg-oro"
                        style={{ width: `${pctPrimero}%` }}
                      />
                    )}
                    {pctTop2a4 > 0 && (
                      <div
                        className="h-full bg-sapo"
                        style={{ width: `${pctTop2a4}%` }}
                      />
                    )}
                    {pctAbajo > 0 && (
                      <div
                        className="h-full bg-derrota/85"
                        style={{ width: `${pctAbajo}%` }}
                      />
                    )}
                  </div>
                  <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 text-[10px] text-texto-suave">
                    <span className="inline-flex items-center gap-1">
                      <span className="size-1.5 rounded-full bg-oro" aria-hidden="true" />
                      <span className="cifras font-semibold text-texto">{cntPrimero}</span>{" "}
                      1.º lugar
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <span className="size-1.5 rounded-full bg-sapo" aria-hidden="true" />
                      <span className="cifras font-semibold text-texto">{cntTop2a4}</span>{" "}
                      2.º–4.º
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <span className="size-1.5 rounded-full bg-derrota/85" aria-hidden="true" />
                      <span className="cifras font-semibold text-texto">{cntAbajo}</span>{" "}
                      5.º–8.º
                    </span>
                  </div>
                </div>

                {/* 5 filas compactas */}
                <div className="mt-2.5">
                  {esNumero(infoAnio.horas_jugadas) && (
                    <FilaDato
                      etiqueta="En partida"
                      valor={`${infoAnio.horas_jugadas.toLocaleString("es-CL")} horas`}
                    />
                  )}
                  {infoAnio.mejor_dia && (
                    <FilaDato
                      etiqueta="Mejor día"
                      valor={`${infoAnio.mejor_dia.top4} Top 4 · ${formatearFechaCorta(infoAnio.mejor_dia.fecha)}`}
                      detalle={`#${infoAnio.mejor_dia.promedio} prom.`}
                      claseValor="text-victoria"
                    />
                  )}
                  {infoAnio.peor_dia && (
                    <FilaDato
                      etiqueta="Peor día"
                      valor={`${infoAnio.peor_dia.abajo} fuera Top 4 · ${formatearFechaCorta(infoAnio.peor_dia.fecha)}`}
                      detalle={`#${infoAnio.peor_dia.promedio} prom.`}
                      claseValor="text-derrota"
                    />
                  )}
                  {esNumero(infoAnio.mejor_racha_top4) && infoAnio.mejor_racha_top4 > 0 && (
                    <FilaDato
                      etiqueta="Mejor racha Top 4"
                      valor={`${infoAnio.mejor_racha_top4} seguidas`}
                      claseValor="text-sapo"
                    />
                  )}
                  {infoAnio.record_danio && (
                    <FilaDato
                      etiqueta="Récord de daño"
                      valor={formatearEntero(infoAnio.record_danio.danio)}
                      detalle={`#${infoAnio.record_danio.puesto} · ${formatearEntero(infoAnio.eliminados_total)} elim.`}
                    />
                  )}
                </div>
              </>
            )}
          </div>

          {/* Tarjeta inferior: Tu composición más usada y botón */}
          <div>
            {(compFav || rasgoPrincipalId || carryTop) && (
              <div className="mt-3 flex items-center gap-2.5 rounded-xl border border-sapo/30 bg-superficie/80 p-2.5 backdrop-blur-[2px]">
                {retratoUrl ? (
                  <img
                    src={retratoUrl}
                    alt=""
                    referrerPolicy="no-referrer"
                    className="size-11 shrink-0 rounded-lg border border-sapo/45 object-cover"
                  />
                ) : (
                  rasgoUrl && (
                    <img
                      src={rasgoUrl}
                      alt=""
                      referrerPolicy="no-referrer"
                      className="size-11 shrink-0 rounded-lg border border-sapo/45 bg-fondo/70 object-contain p-1.5"
                    />
                  )
                )}
                <div className="min-w-0 flex-1">
                  <p className="text-[9px] font-bold tracking-widest text-sapo uppercase">
                    Tu composición más usada
                  </p>
                  <p className="truncate font-titulo text-sm font-bold text-texto">
                    {rasgoPrincipalId ? nombreRasgoTft(ddragon, rasgoPrincipalId) : "Composición"}
                    {carryCompId && (
                      <span className="font-sans text-xs font-medium text-texto-suave">
                        {" "}
                        · Carry: {nombreCampeonTft(ddragon, carryCompId)}
                      </span>
                    )}
                  </p>
                  {(compFav || infoAnio.rasgo_favorito) && (
                    <p className="cifras text-[10px] text-texto-suave">
                      {formatearEntero((compFav ?? infoAnio.rasgo_favorito).partidas)} p ·{" "}
                      <span
                        className={
                          (compFav ?? infoAnio.rasgo_favorito).top4_pct >= 50
                            ? "text-victoria"
                            : "text-texto"
                        }
                      >
                        {formatearWinrate((compFav ?? infoAnio.rasgo_favorito).top4_pct)} Top 4
                      </span>
                      {esNumero((compFav ?? infoAnio.rasgo_favorito).promedio)
                        ? ` · #${(compFav ?? infoAnio.rasgo_favorito).promedio}`
                        : ""}
                    </p>
                  )}
                </div>
                {(mostrarCarryTop || carryCompId) && (
                  <div className="flex shrink-0 items-center gap-1.5 rounded-full border border-borde bg-fondo/70 px-2.5 py-1">
                    <div className="text-right">
                      <p className="text-[8px] font-bold tracking-wider text-texto-suave uppercase">
                        Carry top
                      </p>
                      <p className="max-w-[6.5rem] truncate text-[11px] font-semibold text-texto">
                        {nombreCampeonTft(ddragon, (mostrarCarryTop ? carryTop.id : carryCompId))}
                      </p>
                    </div>
                  </div>
                )}
              </div>
            )}

            {onVerPartidas && (
              <div className="mt-3 flex justify-end">
                <button
                  type="button"
                  onClick={() => onVerPartidas(amigo.slug)}
                  className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-sapo px-3.5 py-1.5 text-xs font-bold text-black transition hover:brightness-110 active:scale-[0.98]"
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
