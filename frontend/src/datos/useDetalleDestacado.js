import { useCallback, useRef, useState } from "react";
import { obtenerDetallePartidaDestacada } from "./detallesDestacados.js";

/**
 * Estado y acciones para abrir `ModalDetallePartida` bajo demanda al presionar al campeón
 * en las tarjetas o listas de Mejor KDA / Peor KDA. Restaura el foco al botón origen al cerrar.
 */
export function useDetalleDestacado(amigos, fetchFn) {
  const [detalle, setDetalle] = useState(null);
  const [cargando, setCargando] = useState(false);
  const [sinDetalle, setSinDetalle] = useState(null);
  const refOrigen = useRef(null);
  const idSolicitud = useRef(0);

  const abrirDetalle = useCallback(
    async (entrada, elementoOrigen) => {
      if (elementoOrigen) refOrigen.current = elementoOrigen;
      const slug = entrada?.amigos?.[0] ?? "";
      const partidaId = entrada?.partida_id;
      const solicitudActual = ++idSolicitud.current;

      setSinDetalle(null);
      setCargando(true);
      try {
        const partida = await obtenerDetallePartidaDestacada(amigos, slug, partidaId, fetchFn);
        if (solicitudActual !== idSolicitud.current) return;
        if (partida) {
          setDetalle({ partida, slugPropio: slug });
        } else {
          setSinDetalle({
            campeon: entrada?.campeon ?? "esta partida",
            partidaId,
          });
        }
      } finally {
        if (solicitudActual === idSolicitud.current) {
          setCargando(false);
        }
      }
    },
    [amigos, fetchFn],
  );

  const cerrarDetalle = useCallback(() => {
    idSolicitud.current += 1;
    setDetalle(null);
    setSinDetalle(null);
    setCargando(false);
    refOrigen.current?.focus();
  }, []);

  return { detalle, cargando, sinDetalle, abrirDetalle, cerrarDetalle };
}
