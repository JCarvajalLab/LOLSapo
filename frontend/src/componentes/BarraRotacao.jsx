/**
 * Acceso directo al modal de Rotacao debajo de «En partida».
 */
export function BarraRotacao({ onAbrir, refBoton }) {
  return (
    <section aria-labelledby="titulo-rotacao-acceso">
      <div className="losa flex flex-col items-start justify-between gap-3 rounded-lg border border-borde border-l-4 border-l-sapo p-3 sm:flex-row sm:items-center sm:p-4">
        <div className="min-w-0">
          <h2 id="titulo-rotacao-acceso" className="marcador text-lg leading-none text-texto">
            Rotacao
          </h2>
          <p className="mt-1.5 text-xs text-texto-suave">
            Sortea las 5 líneas del equipo partida a partida o gira la ruleta de campeones filtrada por rol.
          </p>
        </div>
        <button
          ref={refBoton}
          type="button"
          onClick={onAbrir}
          className="shrink-0 cursor-pointer rounded-md border border-sapo/50 bg-sapo/15 px-4 py-2 text-sm font-semibold text-sapo transition-colors hover:bg-sapo/25 focus-visible:ring-2 focus-visible:ring-sapo focus-visible:outline-none"
        >
          Abrir Rotacao
        </button>
      </div>
    </section>
  );
}
