/**
 * Bloque de acceso rápido al modal de ROTACAO (ruleta de líneas para los 5 y ruleta de campeón).
 */
export function BarraRotacao({ onAbrir, refBoton, compacto = false }) {
  return (
    <section aria-labelledby="titulo-rotacao-acceso">
      <div
        className={`losa flex ${
          compacto ? "flex-col items-stretch gap-3 p-3" : "flex-col items-start justify-between gap-3 p-3 sm:flex-row sm:items-center sm:p-4"
        } rounded-lg border border-sapo/30 bg-sapo-fondo/40`}
      >
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h2 id="titulo-rotacao-acceso" className="marcador text-lg leading-none text-sapo">
              ROTACAO
            </h2>
            <span className="rounded bg-sapo/15 px-1.5 py-0.5 text-[10px] font-semibold tracking-wider text-sapo uppercase">
              5 Autofill
            </span>
          </div>
          <p className="mt-1 text-xs text-texto-suave">
            Sortea al azar las 5 líneas del equipo, avanza la rotación partida a partida y gira la ruleta de campeón por rol.
          </p>
        </div>
        <button
          ref={refBoton}
          type="button"
          onClick={onAbrir}
          className="shrink-0 rounded-md border border-sapo/50 bg-sapo/20 px-4 py-2 text-sm font-semibold text-sapo transition-colors hover:bg-sapo/30 focus-visible:ring-2 focus-visible:ring-sapo focus-visible:outline-none"
        >
          Abrir ruleta ROTACAO
        </button>
      </div>
    </section>
  );
}
