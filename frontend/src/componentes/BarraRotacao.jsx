function IconoRuleta({ className = "h-6 w-6" }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      <circle cx="12" cy="12" r="9" />
      <circle cx="12" cy="12" r="2.5" />
      <path d="M12 3v6.5" />
      <path d="M12 14.5V21" />
      <path d="M4.2 7.5 9.8 10.7" />
      <path d="M14.2 13.3 19.8 16.5" />
      <path d="M19.8 7.5 14.2 10.7" />
      <path d="M9.8 13.3 4.2 16.5" />
    </svg>
  );
}

/**
 * Acceso directo al modal de Rotacao debajo de «En partida».
 * Combina ancho completo y presencia protagonista con estética oscura y acentos dorados.
 */
export function BarraRotacao({ onAbrir, refBoton }) {
  return (
    <section aria-labelledby="titulo-rotacao-acceso">
      <button
        ref={refBoton}
        type="button"
        onClick={onAbrir}
        className="group relative flex w-full cursor-pointer items-center justify-between gap-4 overflow-hidden rounded-2xl border border-sapo/35 bg-superficie px-5 py-5 text-left transition-[border-color,transform,background-color] duration-200 hover:-translate-y-0.5 hover:border-sapo/70 hover:bg-superficie-alta/90 active:scale-[0.99] focus-visible:ring-2 focus-visible:ring-sapo focus-visible:ring-offset-2 focus-visible:ring-offset-fondo focus-visible:outline-none sm:px-7 sm:py-6"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-12 -bottom-12 size-44 rounded-full bg-sapo/12 blur-3xl transition-opacity duration-300 group-hover:opacity-100"
        />
        <div className="relative flex min-w-0 items-center gap-4">
          <span className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-sapo/10 text-sapo transition-transform duration-300 group-hover:scale-105 group-hover:rotate-45">
            <IconoRuleta className="h-6 w-6" />
          </span>
          <div className="min-w-0">
            <span className="mb-1.5 inline-flex items-center rounded-full border border-sapo/25 bg-sapo/10 px-2.5 py-0.5 text-[10px] font-semibold tracking-wider text-sapo uppercase">
              Herramienta de grupo
            </span>
            <span
              id="titulo-rotacao-acceso"
              className="block font-titulo text-xl leading-tight font-semibold text-texto sm:text-2xl"
            >
              Girar Rotacao ·{" "}
              <span className="texto-gradiente-calido">Líneas y ruleta</span>
            </span>
            <span className="mt-1 block text-xs text-texto-suave sm:text-sm">
              Sortea las 5 líneas del equipo partida a partida o gira la ruleta de campeones filtrada por rol.
            </span>
          </div>
        </div>

        <span
          aria-hidden="true"
          className="relative hidden shrink-0 items-center gap-1.5 rounded-lg bg-sapo px-4 py-2.5 text-sm font-semibold text-black transition-transform duration-150 group-hover:translate-x-0.5 sm:inline-flex"
        >
          Abrir ruleta →
        </span>
      </button>
    </section>
  );
}
