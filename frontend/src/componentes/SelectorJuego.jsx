import { useLayoutEffect, useRef, useState } from "react";

export const JUEGOS = [
  { clave: "lol", etiqueta: "League of Legends" },
  { clave: "tft", etiqueta: "TFT" },
];

export const idPestana = (clave) => `pestana-${clave}`;
export const idPanelJuego = (clave) => `vista-${clave}`;

/**
 * Pestañas League of Legends | TFT con indicador deslizante tipo switch (sliding pill).
 * Sigue el patrón accesible de tablist: flechas izquierda/derecha e Inicio/Fin cambian de pestaña.
 */
export function SelectorJuego({ juego, onCambiar }) {
  const contenedorRef = useRef(null);
  const indicadorRef = useRef(null);
  const refs = useRef({});
  const listoRef = useRef(false);
  const [medido, setMedido] = useState(false);

  useLayoutEffect(() => {
    const actualizar = (animar) => {
      const activoEl = refs.current[juego];
      const ind = indicadorRef.current;
      if (!activoEl || !ind) return;
      const ancho = activoEl.offsetWidth;
      if (ancho <= 0) return;

      if (!animar) {
        const previa = ind.style.transition;
        ind.style.transition = "none";
        ind.style.width = `${ancho}px`;
        ind.style.transform = `translate3d(${activoEl.offsetLeft}px, 0, 0)`;
        ind.style.opacity = "1";
        void ind.offsetWidth;
        ind.style.transition = previa;
      } else {
        ind.style.width = `${ancho}px`;
        ind.style.transform = `translate3d(${activoEl.offsetLeft}px, 0, 0)`;
        ind.style.opacity = "1";
      }
      setMedido(true);
    };

    actualizar(listoRef.current);
    listoRef.current = true;

    const cont = contenedorRef.current;
    if (!cont || typeof ResizeObserver === "undefined") return undefined;
    let primeraVez = true;
    const ro = new ResizeObserver(() => {
      if (primeraVez) {
        primeraVez = false;
        return;
      }
      actualizar(false);
    });
    ro.observe(cont);
    return () => ro.disconnect();
  }, [juego]);

  function alTeclear(e) {
    const actual = JUEGOS.findIndex((j) => j.clave === juego);
    let siguiente = null;
    if (e.key === "ArrowRight") siguiente = (actual + 1) % JUEGOS.length;
    if (e.key === "ArrowLeft") siguiente = (actual - 1 + JUEGOS.length) % JUEGOS.length;
    if (e.key === "Home") siguiente = 0;
    if (e.key === "End") siguiente = JUEGOS.length - 1;
    if (siguiente === null) return;
    e.preventDefault();
    const clave = JUEGOS[siguiente].clave;
    onCambiar(clave);
    refs.current[clave]?.focus();
  }

  return (
    <div
      ref={contenedorRef}
      role="tablist"
      aria-label="Juego"
      className="relative inline-flex w-full items-center gap-1 rounded-full border border-borde bg-superficie p-1 shadow-[inset_0_1px_0_0_var(--color-luz)] sm:w-auto"
      onKeyDown={alTeclear}
    >
      {/* Píldora jade que se desliza físicamente entre ambas pestañas */}
      <span
        ref={indicadorRef}
        aria-hidden="true"
        className="indicador-juego pointer-events-none absolute top-1 bottom-1 left-0 rounded-full bg-sapo opacity-0 shadow-[0_2px_12px_color-mix(in_srgb,var(--color-sapo)_40%,transparent)]"
      />

      {JUEGOS.map((j) => {
        const activo = j.clave === juego;
        return (
          <button
            key={j.clave}
            ref={(el) => {
              refs.current[j.clave] = el;
            }}
            type="button"
            role="tab"
            id={idPestana(j.clave)}
            aria-selected={activo}
            aria-controls={idPanelJuego(j.clave)}
            tabIndex={activo ? 0 : -1}
            onClick={() => onCambiar(j.clave)}
            className={`relative z-10 min-h-11 flex-1 cursor-pointer rounded-full px-4 font-titulo text-sm font-bold transition-colors duration-200 active:scale-[0.98] sm:flex-initial ${
              activo
                ? medido
                  ? "text-black"
                  : "bg-sapo text-black shadow-[0_2px_12px_color-mix(in_srgb,var(--color-sapo)_40%,transparent)]"
                : "text-texto-suave hover:text-texto"
            }`}
          >
            {j.etiqueta}
          </button>
        );
      })}
    </div>
  );
}
