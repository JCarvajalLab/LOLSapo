import { useRef } from "react";

export const JUEGOS = [
  { clave: "lol", etiqueta: "League of Legends" },
  { clave: "tft", etiqueta: "TFT" },
];

export const idPestana = (clave) => `pestana-${clave}`;
export const idPanelJuego = (clave) => `vista-${clave}`;

/**
 * Pestañas League of Legends | TFT con el patrón accesible de tablist:
 * flechas izquierda y derecha (y Inicio/Fin) mueven el foco y activan la pestaña.
 */
export function SelectorJuego({ juego, onCambiar }) {
  const refs = useRef({});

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
      role="tablist"
      aria-label="Juego"
      className="inline-flex w-full items-center gap-1 rounded-full border border-borde bg-superficie p-1 shadow-[inset_0_1px_0_0_var(--color-luz)] sm:w-auto"
      onKeyDown={alTeclear}
    >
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
            className={`min-h-11 flex-1 cursor-pointer rounded-full px-4 font-titulo text-sm font-bold transition-[background-color,color,transform,box-shadow] duration-150 active:scale-[0.98] sm:flex-initial ${
              activo
                ? "bg-sapo text-fondo shadow-[0_2px_10px_color-mix(in_srgb,var(--color-sapo)_35%,transparent)]"
                : "text-texto-suave hover:bg-superficie-alta/70 hover:text-texto"
            }`}
          >
            {j.etiqueta}
          </button>
        );
      })}
    </div>
  );
}
