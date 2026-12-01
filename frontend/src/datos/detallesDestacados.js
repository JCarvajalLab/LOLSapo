import { cargarJson, RUTA_DETALLES_DESTACADOS } from "../logica/datos.js";

let cachePromesa = null;
let cacheFetch = null;

/** Reinicia la caché en memoria (útil en tests). */
export function limpiarCacheDetallesDestacados() {
  cachePromesa = null;
  cacheFetch = null;
}

function validarIndiceDetalles(json) {
  if (!json || typeof json !== "object" || !json.partidas || typeof json.partidas !== "object") {
    return {};
  }
  return json.partidas;
}

/**
 * Busca la partida completa en memoria dentro de `amigos[slug].partidas` (últimas 20).
 * Si existe con sus participantes completos, evita cualquier llamada de red.
 */
export function buscarPartidaEnAmigos(amigos, slug, partidaId) {
  if (!Array.isArray(amigos) || !partidaId) return null;
  const ordenados = slug
    ? [...amigos.filter((a) => a?.slug === slug), ...amigos.filter((a) => a?.slug !== slug)]
    : amigos;
  for (const amigo of ordenados) {
    const encontrada = (amigo?.partidas ?? []).find(
      (p) => p?.id === partidaId && Array.isArray(p.participantes) && p.participantes.length > 0,
    );
    if (encontrada) return encontrada;
  }
  return null;
}

/**
 * Obtiene el detalle completo de una partida destacada (para `ModalDetallePartida`):
 * primero intenta desde `amigos` en memoria y, si es histórica, descarga `detalles_destacados.json`
 * bajo demanda una sola vez por sesión.
 */
export async function obtenerDetallePartidaDestacada(amigos, slug, partidaId, fetchFn = fetch) {
  const enMemoria = buscarPartidaEnAmigos(amigos, slug, partidaId);
  if (enMemoria) return enMemoria;
  if (!partidaId) return null;

  if (!cachePromesa || cacheFetch !== fetchFn) {
    cacheFetch = fetchFn;
    const promesa = cargarJson(RUTA_DETALLES_DESTACADOS, validarIndiceDetalles, fetchFn).catch(() => {
      if (cachePromesa === promesa) {
        cachePromesa = null;
        cacheFetch = null;
      }
      return null;
    });
    cachePromesa = promesa;
  }

  const indice = await cachePromesa;
  return buscarEnIndice(indice, slug, partidaId);
}

function buscarEnIndice(indice, slug, partidaId) {
  if (!indice || typeof indice !== "object") return null;
  if (slug && indice[`${slug}:${partidaId}`]) {
    return indice[`${slug}:${partidaId}`];
  }
  const sufijo = `:${partidaId}`;
  const claveAlterna = Object.keys(indice).find((k) => k.endsWith(sufijo));
  return claveAlterna ? indice[claveAlterna] : null;
}
