// Lógica pura para el modo ROTACAO (sorteo de líneas y filtrado de campeones).
import { nombreCampeon } from "./ddragon.js";

export const LINEAS_ROTACAO = [
  { clave: "TOP", nombre: "Top", completo: "Superior" },
  { clave: "JUNGLE", nombre: "Jungla", completo: "Jungla" },
  { clave: "MIDDLE", nombre: "Mid", completo: "Central" },
  { clave: "BOTTOM", nombre: "ADC", completo: "Tirador" },
  { clave: "UTILITY", nombre: "Support", completo: "Soporte" },
];

// Ciclo pedido: Jungla -> Top -> Support -> ADC -> Mid -> Jungla
export const ORDEN_CICLO_ROTACAO = ["JUNGLE", "TOP", "UTILITY", "BOTTOM", "MIDDLE"];

export function etiquetaLinea(clave) {
  return LINEAS_ROTACAO.find((l) => l.clave === clave)?.nombre ?? clave;
}

/** Siguiente línea en el ciclo de rotación (Jungla → Top → Support → ADC → Mid → Jungla). */
export function siguienteLineaRotacao(lineaActual) {
  const idx = ORDEN_CICLO_ROTACAO.indexOf(lineaActual);
  if (idx === -1) return ORDEN_CICLO_ROTACAO[0];
  return ORDEN_CICLO_ROTACAO[(idx + 1) % ORDEN_CICLO_ROTACAO.length];
}

/**
 * Asigna líneas al azar sin repetir entre los jugadores elegidos (hasta 5).
 */
export function sortearRotacao(amigosSeleccionados, rng = Math.random) {
  const lista = Array.isArray(amigosSeleccionados) ? amigosSeleccionados.slice(0, 5) : [];
  if (lista.length === 0) return [];
  const poolLineas = LINEAS_ROTACAO.slice(0, lista.length).map((l) => l.clave);
  const mezcladas = [...poolLineas];
  for (let i = mezcladas.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [mezcladas[i], mezcladas[j]] = [mezcladas[j], mezcladas[i]];
  }
  return lista.map((amigo, idx) => ({
    slug: amigo.slug,
    nombre: amigo.nombre || amigo.riot_id?.split("#")[0] || amigo.slug,
    linea: mezcladas[idx],
  }));
}

/** Avanza cada asignación al siguiente rol del ciclo de Rotacao. */
export function avanzarRotacion(asignaciones) {
  if (!Array.isArray(asignaciones)) return [];
  return asignaciones.map((item) => ({
    ...item,
    linea: siguienteLineaRotacao(item.linea),
  }));
}

function extraerStats(c) {
  if (!c) return {};
  return {
    partidas: c.partidas ?? 0,
    victorias: c.victorias ?? null,
    derrotas: c.derrotas ?? null,
    winrate: c.winrate ?? null,
    kda: c.kda ?? null,
    promedioKda: c.promedio_kda ?? null,
  };
}

function mapaStatsJugador(campeonesStats, slugAmigo, linea) {
  const statsPorId = new Map();
  if (!slugAmigo) return statsPorId;
  const bloque = campeonesStats?.por_amigo?.[slugAmigo]?.todo;
  const generales = Array.isArray(bloque?.campeones) ? bloque.campeones : [];
  const enLinea = Array.isArray(bloque?.por_linea?.[linea]) ? bloque.por_linea[linea] : [];
  for (const c of generales) {
    statsPorId.set(String(c.campeon_id), c);
  }
  for (const c of enLinea) {
    statsPorId.set(String(c.campeon_id), c);
  }
  return statsPorId;
}

/**
 * Devuelve los campeones disponibles para la ruleta de campeón según la línea elegida,
 * si hay un jugador seleccionado y si se activó «Solo campeones jugados».
 */
export function campeonesPorPool({
  ddragon,
  campeonesStats,
  linea,
  slugAmigo = "",
  soloJugados = false,
}) {
  if (soloJugados && slugAmigo) {
    const bloque = campeonesStats?.por_amigo?.[slugAmigo]?.todo;
    const enLinea = Array.isArray(bloque?.por_linea?.[linea]) ? bloque.por_linea[linea] : [];
    const usarHistorialCompleto = enLinea.length === 0;
    const fuente = usarHistorialCompleto
      ? Array.isArray(bloque?.campeones)
        ? bloque.campeones
        : []
      : enLinea;

    const mapear = (c) => ({
      id: String(c.campeon_id),
      nombre: nombreCampeon(ddragon, c.campeon_id, c.campeon),
      ...extraerStats(c),
    });

    const vistos = new Set();
    const lista = [];
    for (const c of fuente) {
      const id = String(c.campeon_id);
      if (vistos.has(id)) continue;
      vistos.add(id);
      lista.push(mapear(c));
    }
    return {
      campeones: lista,
      usadoRespaldoHistorial: usarHistorialCompleto && lista.length > 0,
      sinPosicionesMeta: false,
    };
  }

  const statsPorId = mapaStatsJugador(campeonesStats, slugAmigo, linea);
  const catalogo = ddragon?.campeones ?? {};
  const entradas = Object.entries(catalogo);
  const algunoConPosiciones = entradas.some(
    ([, info]) => Array.isArray(info?.posiciones) && info.posiciones.length > 0,
  );

  const filtrados = algunoConPosiciones
    ? entradas.filter(([, info]) => Array.isArray(info?.posiciones) && info.posiciones.includes(linea))
    : entradas;

  const lista = filtrados
    .map(([id, info]) => ({
      id: String(id),
      nombre: info?.nombre || info?.id || String(id),
      ...extraerStats(statsPorId.get(String(id))),
    }))
    .sort((a, b) => a.nombre.localeCompare(b.nombre, "es"));

  return {
    campeones: lista,
    usadoRespaldoHistorial: false,
    sinPosicionesMeta: !algunoConPosiciones && lista.length > 0,
  };
}
