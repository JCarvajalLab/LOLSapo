import { useCallback, useEffect, useState } from "react";
import { esRutaValida, juegoDesdeUbicacion, rutaDeJuego } from "./hash.js";

/**
 * Juego elegido ("lol" o "tft") y validez de la ruta actual, sincronizados con History API.
 * Soporta además enlaces antiguos con "#/tft" y "#/amigo/<slug>".
 */
export function useJuego() {
  const [estado, setEstado] = useState(() => ({
    juego: juegoDesdeUbicacion(),
    rutaValida: esRutaValida(),
  }));

  useEffect(() => {
    const alCambiar = () =>
      setEstado({
        juego: juegoDesdeUbicacion(),
        rutaValida: esRutaValida(),
      });
    window.addEventListener("hashchange", alCambiar);
    window.addEventListener("popstate", alCambiar);
    return () => {
      window.removeEventListener("hashchange", alCambiar);
      window.removeEventListener("popstate", alCambiar);
    };
  }, []);

  const cambiar = useCallback((nuevo) => {
    if (nuevo !== "lol" && nuevo !== "tft") return;
    setEstado({ juego: nuevo, rutaValida: true });
    const destino = rutaDeJuego(nuevo);
    if (window.location.pathname !== destino || window.location.hash) {
      window.history.pushState(null, "", `${destino}${window.location.search}`);
    }
    window.scrollTo?.({ top: 0, behavior: "auto" });
  }, []);

  return { juego: estado.juego, rutaValida: estado.rutaValida, cambiar };
}
