import { antiguedadDatos } from "../logica/antiguedad.js";
import { fechaCompleta, haceCuanto, isoAMs } from "../logica/formato.js";
import { SelectorJuego } from "./SelectorJuego.jsx";

/** Color del punto junto a la antigüedad: el texto ya dice cuánto hace; el punto solo lo refuerza. */
const PUNTO = {
  fresco: "bg-green-500 shadow-[0_0_8px_rgb(34_197_94/0.55)]",
  viejo: "bg-amber-400",
  caduco: "bg-derrota",
};

/**
 * Logo y antigüedad de los datos (RF-08).
 * `actualizado` es cuándo el recolector consultó a Riot, no cuándo cargó la página.
 * Debajo van las pestañas de juego, siempre visibles. La antigüedad es la del juego que se mira.
 */
export function Encabezado({ actualizado, ahora, falloActualizar, juego = "lol", onCambiarJuego }) {
  const ms = isoAMs(actualizado);
  const { nivel } = antiguedadDatos(ms, ahora);
  const punto = falloActualizar ? PUNTO.caduco : ms ? PUNTO[nivel] : PUNTO.fresco;
  return (
    <header className="sticky top-0 z-30 border-b border-white/6 bg-black/78 backdrop-blur-xl">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-2.5 sm:py-3">
        <div className="flex items-center gap-2.5">
          <h1 className="marcador flex items-center gap-2.5 text-[1.6rem] leading-none">
            <span
              aria-hidden="true"
              className="flex size-8 items-center justify-center rounded-xl border border-sapo/40 bg-superficie shadow-[inset_0_1px_0_0_var(--color-luz),0_4px_12px_-4px_color-mix(in_srgb,var(--color-sapo)_30%,transparent)]"
            >
              <svg viewBox="0 0 24 24" className="size-5 text-sapo" fill="none">
                <circle cx="8" cy="7.5" r="2.75" stroke="currentColor" strokeWidth="1.8" />
                <circle cx="16" cy="7.5" r="2.75" stroke="currentColor" strokeWidth="1.8" />
                <circle cx="8" cy="7.5" r="0.9" fill="currentColor" />
                <circle cx="16" cy="7.5" r="0.9" fill="currentColor" />
                <path
                  d="M5 13.5C5 10.5 8 9 12 9s7 1.5 7 4.5c0 3.2-3.1 5.5-7 5.5s-7-2.3-7-5.5Z"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinejoin="round"
                />
                <path
                  d="M8.5 14.5c1 .9 2.2 1.3 3.5 1.3s2.5-.4 3.5-1.3"
                  stroke="currentColor"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                />
              </svg>
            </span>
            <span>
              LOL<span className="text-sapo">Sapo</span>
            </span>
          </h1>
          <span className="hidden rounded-md border border-borde bg-superficie px-1.5 py-0.5 text-[10px] font-bold tracking-wider text-texto-suave uppercase sm:inline-flex">
            LAS
          </span>
        </div>

        <nav aria-label="Juego" className="order-3 w-full sm:order-2 sm:w-auto">
          <SelectorJuego juego={juego} onCambiar={onCambiarJuego ?? (() => {})} />
        </nav>

        <div className="order-2 text-xs sm:order-3 sm:text-sm">
          <p className="inline-flex items-center gap-2 rounded-full border border-borde bg-superficie/90 px-3 py-1.5 text-texto-suave shadow-[inset_0_1px_0_0_var(--color-luz)]">
            <span aria-hidden="true" className={`size-2 shrink-0 rounded-full ${punto}`} data-punto-antiguedad={nivel} />
            <span>
              {ms ? (
                <>
                  Datos de Riot:{" "}
                  <time dateTime={actualizado} title={fechaCompleta(ms)} className="font-medium text-texto">
                    {haceCuanto(ms, ahora)}
                  </time>
                </>
              ) : (
                "Datos de Riot: sin fecha"
              )}
            </span>
          </p>
          {falloActualizar && (
            <p role="status" className="mt-1 text-right text-xs text-texto-suave">
              <span aria-hidden="true" className="mr-1 text-derrota">
                ●
              </span>
              No se pudo actualizar, se reintentará en 2 minutos.
            </p>
          )}
        </div>
      </div>
    </header>
  );
}
