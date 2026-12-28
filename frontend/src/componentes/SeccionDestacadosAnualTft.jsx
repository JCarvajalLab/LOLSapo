import { useState } from "react";
import { esNumero, formatearWinrate } from "../logica/formato.js";
import { Dialogo } from "./Dialogo.jsx";
import { TituloSeccion } from "./TituloSeccion.jsx";

const formatearEntero = (n) => (esNumero(n) ? n.toLocaleString("es-CL") : "0");

const PREMIOS_TFT = [
  {
    clave: "mas_primeros",
    titulo: "Rey del #1",
    nota: "Mayor cantidad de victorias absolutas (puesto #1).",
    borde: "border-oro/35",
    filo: "",
    color: "text-oro",
    valor: (f) => `${formatearEntero(f.primeros)}`,
    detalle: (f) => `${formatearEntero(f.partidas)} p · #${f.promedio} prom.`,
  },
  {
    clave: "mejor_promedio",
    titulo: "Mejor promedio",
    nota: "Puesto medio más bajo (mín. 5 partidas).",
    borde: "",
    filo: "filo-victoria",
    color: "text-victoria",
    valor: (f) => (esNumero(f.promedio) ? `#${f.promedio}` : "—"),
    detalle: (f) => `${formatearEntero(f.partidas)} p · ${formatearWinrate(f.top4_pct)} Top 4`,
  },
  {
    clave: "mejor_top4_pct",
    titulo: "Más constante",
    nota: "Mayor porcentaje de Top 4 (mín. 5 partidas).",
    borde: "",
    filo: "filo-victoria",
    color: "text-sapo",
    valor: (f) => (esNumero(f.top4_pct) ? `${Math.round(f.top4_pct)}%` : "—"),
    detalle: (f) => `${formatearEntero(f.top4)} de ${formatearEntero(f.partidas)} p`,
  },
  {
    clave: "record_danio",
    titulo: "Récord de daño",
    nota: "Mayor daño a jugadores en una sola partida.",
    borde: "border-sapo/30",
    filo: "",
    color: "text-texto",
    valor: (f) => formatearEntero(f.danio),
    detalle: (f) => `Puesto #${f.puesto} · ${f.modo || "TFT"}`,
  },
  {
    clave: "mas_octavos",
    titulo: "Abonado al 8.º",
    nota: "Más partidas terminadas en último lugar (#8).",
    borde: "",
    filo: "filo-derrota",
    color: "text-derrota",
    valor: (f) => `${formatearEntero(f.octavos)}`,
    detalle: (f) => `${f.octavos === 1 ? "vez" : "veces"} último · ${formatearEntero(f.partidas)} p`,
  },
  {
    clave: "peor_promedio",
    titulo: "Peor promedio",
    nota: "Puesto medio más alto del año (mín. 5 partidas).",
    borde: "",
    filo: "filo-derrota",
    color: "text-derrota",
    valor: (f) => (esNumero(f.promedio) ? `#${f.promedio}` : "—"),
    detalle: (f) => `${formatearEntero(f.partidas)} p · ${formatearWinrate(f.top4_pct)} Top 4`,
  },
];

function nombreAmigo(amigos, slug) {
  const amigo = amigos?.find((a) => a.slug === slug);
  return amigo?.nombre || amigo?.riot_id?.split("#")[0] || slug;
}

/**
 * Bloque "Estadísticas del año (TFT)" con selector de año y 6 tarjetas con personalidad
 * (positivos, récord y humor de grupo) que abren el Top 5 por amigo.
 */
export function SeccionDestacadosAnualTft({ destacados, amigos }) {
  const anual = destacados?.anual;
  const anios = Array.isArray(anual?.anios) ? anual.anios : [];
  const [anioSeleccionado, setAnioSeleccionado] = useState(anual?.anio_actual ?? anios[0]);
  const [premioAbierto, setPremioAbierto] = useState(null);

  if (!anual || anios.length === 0) return null;

  const anioActivo = anios.includes(anioSeleccionado) ? anioSeleccionado : anios[0];
  const datosAnio = anual.por_anio?.[String(anioActivo)] ?? {};
  const tops = datosAnio.tops ?? {};
  const filasAbiertas = premioAbierto ? (tops[premioAbierto.clave] ?? []) : [];

  return (
    <section aria-labelledby="titulo-tft-anual">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <TituloSeccion id="titulo-tft-anual">
          Estadísticas del año{" "}
          <span className="cifras text-sm font-normal text-texto-suave">({anioActivo})</span>
        </TituloSeccion>
        {anios.length > 1 && (
          <div className="segmentos" role="group" aria-label="Año de estadísticas TFT">
            {anios.map((a) => (
              <button
                key={a}
                type="button"
                aria-pressed={a === anioActivo}
                onClick={() => setAnioSeleccionado(a)}
                className="segmento min-h-8 cursor-pointer"
              >
                {a}
              </button>
            ))}
          </div>
        )}
      </div>

      <p className="mb-3 text-xs text-texto-suave">
        Calculado sobre todo el registro acumulado de TFT del grupo en {anioActivo}. Haz clic en cada tarjeta para ver el Top.
      </p>

      <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {PREMIOS_TFT.map((premio) => {
          const item = datosAnio[premio.clave];
          const listaTop = tops[premio.clave] ?? [];
          const clicable = Boolean(item && listaTop.length > 0);
          return (
            <li key={premio.clave} data-destacado="true" className="min-w-0">
              {clicable ? (
                <button
                  type="button"
                  onClick={() => setPremioAbierto(premio)}
                  className={`${premio.filo} ${premio.borde || "border-sapo/35"} flex h-full w-full cursor-pointer flex-col justify-between rounded-xl border bg-fondo/60 p-4 text-left transition-colors hover:border-sapo/65 hover:bg-superficie/40`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-xs font-semibold tracking-wider text-texto-suave uppercase">
                      {premio.titulo}
                    </p>
                    <span className="text-[11px] font-medium text-sapo">Ver top →</span>
                  </div>
                  <div className="mt-2 flex items-baseline justify-between gap-3">
                    <span className="truncate font-titulo text-lg font-bold text-texto">
                      {nombreAmigo(amigos, item.amigos?.[0])}
                    </span>
                    <span className={`marcador text-3xl leading-none ${premio.color}`}>
                      {premio.valor(item)}
                    </span>
                  </div>
                  <p className="cifras mt-1.5 text-xs text-texto-suave">{premio.detalle(item)}</p>
                </button>
              ) : (
                <div className="flex h-full flex-col justify-between rounded-xl border border-dashed border-borde bg-transparent p-4">
                  <p className="text-xs font-semibold tracking-wider text-texto-suave uppercase">
                    {premio.titulo}
                  </p>
                  <p className="mt-3 text-sm text-texto-suave">Sin datos suficientes</p>
                </div>
              )}
            </li>
          );
        })}
      </ul>

      {premioAbierto && (
        <Dialogo
          idTitulo={`titulo-modal-tft-anual-${premioAbierto.clave}`}
          onCerrar={() => setPremioAbierto(null)}
          titulo={
            <div>
              <h2
                id={`titulo-modal-tft-anual-${premioAbierto.clave}`}
                className="titulo-seccion text-lg"
              >
                {premioAbierto.titulo} · {anioActivo}
              </h2>
              <p className="mt-0.5 text-xs text-texto-suave">{premioAbierto.nota}</p>
            </div>
          }
        >
          <ol className="cascada space-y-2">
            {filasAbiertas.map((fila, i) => {
              const primero = i === 0;
              return (
                <li
                  key={`${fila.amigos?.[0]}-${i}`}
                  className={`flex items-center justify-between gap-3 rounded-lg border px-3 py-2.5 ${
                    primero ? "border-sapo/60 bg-sapo-fondo" : "border-borde bg-fondo"
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span
                      className={`marcador w-6 text-center text-lg ${
                        primero ? "text-sapo" : "text-texto-suave"
                      }`}
                    >
                      #{i + 1}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate font-titulo text-sm font-bold text-texto">
                        {nombreAmigo(amigos, fila.amigos?.[0])}
                      </p>
                      <p className="cifras text-[11px] text-texto-suave">
                        {premioAbierto.detalle(fila)}
                      </p>
                    </div>
                  </div>
                  <span className={`marcador shrink-0 text-xl ${premioAbierto.color}`}>
                    {premioAbierto.valor(fila)}
                  </span>
                </li>
              );
            })}
          </ol>
        </Dialogo>
      )}
    </section>
  );
}
