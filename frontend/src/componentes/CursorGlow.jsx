import { useEffect, useRef } from "react";

/**
 * Resplandor radial suave que sigue el cursor sobre el fondo negro (como la referencia jade-obsidian).
 * Actualiza variables CSS directamente en el nodo para no provocar re-renders en React.
 */
export function CursorGlow() {
  const ref = useRef(null);

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof window === "undefined") return;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    if (window.matchMedia?.("(pointer: coarse)").matches) return;

    let rafId = null;
    let x = window.innerWidth * 0.5;
    let y = 200;

    const pintar = () => {
      rafId = null;
      el.style.setProperty("--mx", `${x}px`);
      el.style.setProperty("--my", `${y}px`);
      el.style.opacity = "0.28";
    };

    const alMover = (e) => {
      x = e.clientX;
      y = e.clientY;
      if (rafId === null) {
        rafId = window.requestAnimationFrame(pintar);
      }
    };

    const alSalir = () => {
      el.style.opacity = "0";
    };

    window.addEventListener("pointermove", alMover, { passive: true });
    document.addEventListener("pointerleave", alSalir);
    return () => {
      window.removeEventListener("pointermove", alMover);
      document.removeEventListener("pointerleave", alSalir);
      if (rafId !== null) window.cancelAnimationFrame(rafId);
    };
  }, []);

  return <div ref={ref} aria-hidden="true" className="cursor-glow" />;
}
