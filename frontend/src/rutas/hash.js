const SLUG_OK = /^[a-z0-9-]+$/;

export function baseApp() {
  const base = import.meta.env.BASE_URL || "/";
  return base.endsWith("/") ? base : `${base}/`;
}

/** Extrae la ruta relativa a la base ("/", "/tft", "/amigo/sapito-las", etc.). */
export function rutaRelativa(pathname = window.location.pathname) {
  if (typeof pathname !== "string") return "/";
  const base = baseApp();
  let rel = pathname;
  if (base !== "/" && pathname.startsWith(base.slice(0, -1))) {
    rel = pathname.slice(base.length - 1) || "/";
  }
  if (!rel.startsWith("/")) rel = `/${rel}`;
  return rel.length > 1 && rel.endsWith("/") ? rel.slice(0, -1) : rel;
}

export function rutaDeJuego(juego) {
  const base = baseApp();
  return juego === "tft" ? `${base}tft` : base;
}

export function rutaDeAmigo(slug) {
  return `${baseApp()}amigo/${encodeURIComponent(slug)}`;
}

/** "#/amigo/<slug>" -> slug; cualquier otra cosa -> null (inicio). */
export function slugDesdeHash(hash) {
  if (typeof hash !== "string") return null;
  const m = /^#\/amigo\/([^/?#]+)\/?$/.exec(hash);
  if (!m) return null;
  let slug;
  try {
    slug = decodeURIComponent(m[1]);
  } catch {
    return null;
  }
  return SLUG_OK.test(slug) ? slug : null;
}

export function slugDesdeUbicacion(pathname = window.location.pathname, hash = window.location.hash) {
  const rel = rutaRelativa(pathname);
  const m = /^\/amigo\/([^/?#]+)$/.exec(rel);
  if (m) {
    try {
      const slug = decodeURIComponent(m[1]);
      if (SLUG_OK.test(slug)) return slug;
    } catch {
      return null;
    }
  }
  return slugDesdeHash(hash);
}

export function hashDeAmigo(slug) {
  return `#/amigo/${encodeURIComponent(slug)}`;
}

/** Cambia la URL sin agregar una entrada nueva al historial. */
export function reemplazarRuta(ruta) {
  window.history.replaceState(null, "", ruta);
}

/** Cambia el hash sin agregar una entrada nueva al historial. */
export function reemplazarHash(hash) {
  const url = `${window.location.pathname}${window.location.search}${hash}`;
  window.history.replaceState(null, "", url);
}

export const HASH_TFT = "#/tft";
export const HASH_INICIO = "";

/** Juego de la vista: "#/tft" es TFT; "#/", "#/amigo/<slug>" o cualquier otro, League. */
export function juegoDesdeHash(hash) {
  return typeof hash === "string" && /^#\/tft\/?$/.test(hash) ? "tft" : "lol";
}

export function juegoDesdeUbicacion(
  pathname = window.location.pathname,
  hash = window.location.hash,
) {
  if (rutaRelativa(pathname) === "/tft") return "tft";
  return juegoDesdeHash(hash);
}

/** True si la ruta actual corresponde a League, TFT o un amigo válido. */
export function esRutaValida(pathname = window.location.pathname, hash = window.location.hash) {
  const rel = rutaRelativa(pathname);
  if (rel === "/tft") return true;
  if (/^\/amigo\/[^/?#]+$/.test(rel)) {
    return slugDesdeUbicacion(pathname, "") !== null;
  }
  if (rel !== "/") return false;
  if (!hash || hash === "#" || hash === "#/" || hash === "#contenido") return true;
  return /^#\/tft\/?$/.test(hash) || slugDesdeHash(hash) !== null;
}
