import { useCallback, useEffect, useState } from "react";
import {
  reemplazarRuta,
  rutaDeAmigo,
  rutaDeJuego,
  slugDesdeUbicacion,
} from "./hash.js";

/**
 * Qué amigos tienen el panel desplegado.
 * `/amigo/<slug>` (o `#/amigo/<slug>`) abre ese amigo; abrir o cerrar un panel actualiza la URL.
 */
export function useAmigosAbiertos() {
  const [abiertos, setAbiertos] = useState(() => {
    const slug = slugDesdeUbicacion();
    return slug ? new Set([slug]) : new Set();
  });
  // Pedido de desplazamiento: el contador permite repetirlo para el mismo amigo.
  const [enfocar, setEnfocar] = useState(() => {
    const slug = slugDesdeUbicacion();
    return slug ? { slug, n: 0 } : null;
  });

  const abrir = useCallback((slug) => {
    setAbiertos((prev) => (prev.has(slug) ? prev : new Set(prev).add(slug)));
    setEnfocar((prev) => ({ slug, n: (prev?.n ?? 0) + 1 }));
    reemplazarRuta(`${rutaDeAmigo(slug)}${window.location.search}`);
  }, []);

  useEffect(() => {
    const alCambiar = () => {
      const slug = slugDesdeUbicacion();
      if (!slug) return;
      setAbiertos((prev) => (prev.has(slug) ? prev : new Set(prev).add(slug)));
      setEnfocar((prev) => ({ slug, n: (prev?.n ?? 0) + 1 }));
    };
    window.addEventListener("hashchange", alCambiar);
    window.addEventListener("popstate", alCambiar);
    return () => {
      window.removeEventListener("hashchange", alCambiar);
      window.removeEventListener("popstate", alCambiar);
    };
  }, []);

  const alternar = useCallback(
    (slug) => {
      if (abiertos.has(slug)) {
        const siguiente = new Set(abiertos);
        siguiente.delete(slug);
        setAbiertos(siguiente);
        if (slugDesdeUbicacion() === slug) {
          reemplazarRuta(`${rutaDeJuego("lol")}${window.location.search}`);
        }
      } else {
        setAbiertos(new Set(abiertos).add(slug));
        reemplazarRuta(`${rutaDeAmigo(slug)}${window.location.search}`);
      }
    },
    [abiertos],
  );

  const limpiarEnfocar = useCallback(() => setEnfocar(null), []);

  return { abiertos, alternar, abrir, enfocar, limpiarEnfocar };
}

/**
 * Igual que useAmigosAbiertos pero sin tocar la URL (lo usa la pestaña TFT,
 * cuya ruta es siempre "/tft"). Misma forma: { abiertos, alternar, abrir, enfocar }.
 */
export function useAmigosAbiertosLocal() {
  const [abiertos, setAbiertos] = useState(() => new Set());
  const [enfocar, setEnfocar] = useState(null);

  const abrir = useCallback((slug) => {
    setAbiertos((prev) => (prev.has(slug) ? prev : new Set(prev).add(slug)));
    setEnfocar((prev) => ({ slug, n: (prev?.n ?? 0) + 1 }));
  }, []);

  const alternar = useCallback((slug) => {
    setAbiertos((prev) => {
      const siguiente = new Set(prev);
      if (siguiente.has(slug)) siguiente.delete(slug);
      else siguiente.add(slug);
      return siguiente;
    });
  }, []);

  const limpiarEnfocar = useCallback(() => setEnfocar(null), []);

  return { abiertos, alternar, abrir, enfocar, limpiarEnfocar };
}
