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
        className="group relative flex w-full cursor-pointer items-center justify-between gap-4 rounded-xl border-2 border-sapo/70 bg-gradient-to-b from-sapo/20 via-superficie to-fondo px-5 py-4 text-left shadow-[0_12px_30px_-14px_rgba(245,184,61,0.45)] transition-all hover:border-sapo hover:from-sapo/28 hover:shadow-[0_14px_34px_-10px_rgba(245,184,61,0.65)] focus-visible:ring-2 focus-visible:ring-sapo focus-visible:ring-offset-2 focus-visible:ring-offset-fondo focus-visible:outline-none sm:px-6 sm:py-5"
      >
        <div className="flex min-w-0 items-center gap-4">
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full border border-sapo/60 bg-sapo text-fondo shadow-sm transition-transform duration-300 group-hover:scale-105 group-hover:rotate-45">
            <IconoRuleta className="h-6 w-6" />
          </span>
          <div className="min-w-0">
            <span
              id="titulo-rotacao-acceso"
              className="marcador block text-xl leading-tight text-texto sm:text-2xl"
            >
              Girar Rotacao · Líneas y ruleta de campeones
            </span>
            <span className="mt-1 block text-xs text-texto-suave sm:text-sm">
              Sortea las 5 líneas del equipo partida a partida o gira la ruleta de campeones filtrada por rol.
            </span>
          </div>
        </div>

        <span
          aria-hidden="true"
          className="hidden shrink-0 rounded-lg bg-sapo px-4 py-2 text-sm font-semibold text-fondo shadow-sm transition-transform group-hover:translate-x-0.5 sm:inline-flex"
        >
          Entrar
        </span>
      </button>
    </section>
  );
}
