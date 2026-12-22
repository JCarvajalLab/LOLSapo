import { rutaDeJuego } from "../rutas/hash.js";

/**
 * Página 404 inspirada en el diseño de fantasmas animados de Astro,
 * adaptada a la paleta oscura y tipografía de LOLSapo (sin estilos inline por CSP).
 */
export function PaginaNoEncontrada({ onVolverInicio, onIrTft }) {
  return (
    <section
      aria-labelledby="titulo-404"
      className="relative flex min-h-[calc(100vh-16rem)] items-center justify-center overflow-hidden px-4 py-8 sm:py-12"
    >
      <div
        className="pointer-events-none absolute -top-24 left-1/4 -z-10 h-96 w-96 rounded-full bg-ranked/12 blur-3xl"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute right-1/4 -bottom-24 -z-10 h-96 w-96 rounded-full bg-sapo/10 blur-3xl"
        aria-hidden="true"
      />

      <div className="mx-auto w-full max-w-5xl">
        <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-12 lg:gap-12">
          {/* Columna izquierda: ilustración SVG animada de fantasmas */}
          <div className="flex justify-center lg:col-span-7">
            <div className="relative w-full max-w-md sm:max-w-lg">
              <svg
                id="ghostsSVG"
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 560 375"
                className="h-auto w-full drop-shadow-md select-none"
                aria-label="Fantasmas amigables sosteniendo un letrero de error 404"
                role="img"
              >
                <defs>
                  <filter
                    id="ghost-glow-a"
                    colorInterpolationFilters="sRGB"
                    x="-50%"
                    y="-50%"
                    height="200%"
                    width="200%"
                  >
                    <feOffset in="SourceAlpha" result="SA-offset" />
                    <feGaussianBlur in="SA-offset" stdDeviation="12" result="SA-o-blur" />
                    <feComponentTransfer in="SA-o-blur" result="SA-o-b-contIN">
                      <feFuncA
                        type="table"
                        tableValues="0 1 0.65 0.5 0.55 0.6 0.65 0.55 0.4 0.1 0"
                      />
                    </feComponentTransfer>
                    <feComposite
                      operator="in"
                      in="SA-o-blur"
                      in2="SA-o-b-contIN"
                      result="SA-o-b-cont"
                    />
                    <feComponentTransfer in="SA-o-b-cont" result="SA-o-b-c-sprd">
                      <feFuncA type="linear" />
                    </feComponentTransfer>
                    <feColorMatrix
                      in="SA-o-b-c-sprd"
                      values="0 0 0 0 0.353 0 0 0 0 0.706 0 0 0 0 0.902 0 0 0 0.85 0"
                      result="SA-o-b-c-s-recolor"
                    />
                    <feMerge>
                      <feMergeNode in="SA-o-b-c-s-recolor" />
                      <feMergeNode in="SourceGraphic" />
                    </feMerge>
                  </filter>
                  <filter
                    id="ghost-glow-b"
                    colorInterpolationFilters="sRGB"
                    x="-50%"
                    y="-50%"
                    height="200%"
                    width="200%"
                  >
                    <feOffset in="SourceAlpha" result="SA-offset" />
                    <feGaussianBlur in="SA-offset" stdDeviation="7" result="SA-o-blur" />
                    <feComponentTransfer in="SA-o-blur" result="SA-o-b-contIN">
                      <feFuncA
                        type="table"
                        tableValues="0 1 0.65 0.5 0.55 0.6 0.65 0.55 0.4 0.1 0"
                      />
                    </feComponentTransfer>
                    <feComposite
                      operator="in"
                      in="SA-o-blur"
                      in2="SA-o-b-contIN"
                      result="SA-o-b-cont"
                    />
                    <feComponentTransfer in="SA-o-b-cont" result="SA-o-b-c-sprd">
                      <feFuncA type="linear" slope="3.8" />
                    </feComponentTransfer>
                    <feColorMatrix
                      in="SA-o-b-c-sprd"
                      values="0 0 0 0 0.353 0 0 0 0 0.706 0 0 0 0 0.902 0 0 0 0.85 0"
                      result="SA-o-b-c-s-recolor"
                    />
                    <feMerge>
                      <feMergeNode in="SA-o-b-c-s-recolor" />
                      <feMergeNode in="SourceGraphic" />
                    </feMerge>
                  </filter>
                  <filter
                    id="ghost-glow-c"
                    colorInterpolationFilters="sRGB"
                    x="-50%"
                    y="-50%"
                    height="200%"
                    width="200%"
                  >
                    <feOffset in="SourceAlpha" result="SA-offset" />
                    <feGaussianBlur in="SA-offset" stdDeviation="4" result="SA-o-blur" />
                    <feComponentTransfer in="SA-o-blur" result="SA-o-b-contIN">
                      <feFuncA
                        type="table"
                        tableValues="0 1 0.65 0.5 0.55 0.6 0.65 0.55 0.4 0.1 0"
                      />
                    </feComponentTransfer>
                    <feComposite
                      operator="in"
                      in="SA-o-blur"
                      in2="SA-o-b-contIN"
                      result="SA-o-b-cont"
                    />
                    <feComponentTransfer in="SA-o-b-cont" result="SA-o-b-c-sprd">
                      <feFuncA type="linear" slope="2" />
                    </feComponentTransfer>
                    <feColorMatrix
                      in="SA-o-b-c-sprd"
                      values="0 0 0 0 0.353 0 0 0 0 0.706 0 0 0 0 0.902 0 0 0 0.85 0"
                      result="SA-o-b-c-s-recolor"
                    />
                    <feMerge>
                      <feMergeNode in="SA-o-b-c-s-recolor" />
                      <feMergeNode in="SourceGraphic" />
                    </feMerge>
                  </filter>
                </defs>

                <ellipse
                  className="ghost-shadow"
                  fill="rgba(90, 180, 230, 0.22)"
                  cx="182.7"
                  cy="355"
                  rx="110"
                  ry="13"
                  filter="url(#ghost-glow-a)"
                />

                <g id="ghost-all" className="ghost-shy-anim">
                  <g fill="var(--ghost-color)" filter="url(#ghost-glow-a)">
                    <path d="M141.7 310.8c-8 0-17.7-6.6-6.5-20.2s13.8-17.2 13.8-17.2c13.5-15.5 13.9-49.2 12.9-59.8-1-10.6-8.8-67 9.5-92.2 15.5-25.6 36.1-32 61.7-31.9 31.5 1.2 48 22.6 52.6 34.6 0 0 21.6 38.4 4.3 107-16.2 64.1-36.4 70.6-51.9 58.8 0 0-6.6-5.1-16.8 6.9-7.5 8.7-20.7 15.5-25.5 7.4 0 0-7.7-13.6-26.4-3.4.1-.1-20.4 10-27.7 10z" />
                    <path d="M171.2 189.7c-.2 6.7-42 4.5-47.7-18.5-1.2-4-4.9-6.8-9.3-6.8-5.4 0-9.7 4.4-9.7 9.7 0 1.1.2 2.2.5 3.2 9.4 31.9 47.9 36.2 72.1 64.7M293.1 199.1c1.8 10.9 14.2 35.1 41.3 32.6 4.1-.2 8.1 2.4 9.5 6.5 1.8 5.1-.9 10.7-5.8 12.5-1.1.3-2.1.5-3.2.5-15.7.7-36-5.3-47.7-19.5" />
                    <path d="M332 233.5s2.8-6-.4-6.8c-3.2-.8-8.8 1.8-8.1 8.7.7 6.9 8.5-1.9 8.5-1.9" />
                  </g>
                  <path
                    fill="var(--ghost-light)"
                    d="M154.4 297.4c-4.7 1-15.5-4.2-1.3-14.2s23.3-26.2 19.5-77.1c-.8-9-7.5-56.9 8.1-78.4 13.2-21.8 30.7-27.2 52.4-27.1 26.8 1 40.8 19.2 44.7 29.4 0 0 18.4 32.6 3.7 90.9-13.8 54.5-30.9 60-44.1 50 0 0-5.6-4.3-14.3 5.9-6.4 7.4-14 13.2-21.7 6.3 0 0-10.2-8.9-24.3 1.6-4.6 3.7-15.1 11.1-22.7 12.7z"
                    filter="url(#ghost-glow-a)"
                  />
                  <path
                    fill="rgba(255,255,255,.6)"
                    d="M200.5 283.2c7.7 7 15.5-.9 21.9-8.4 8.8-10.3 14.4-6 14.4-6 13.3 10.2 30.6 4.6 44.6-50.7 14.9-59.2-3.7-87-3.7-87-4.7-7.8-12.4-22.7-36.5-29.7l-.3-.5c23.4 3.2 33.1 17.5 39.4 29.3 0 0 18.5 33.1 3.7 92.3-13.9 55.3-31.2 60.9-44.6 50.7 0 0-5.7-4.4-14.4 6-6.4 7.5-14.2 13.4-21.9 6.4l-2.6-2.4z"
                    filter="url(#ghost-glow-b)"
                  />

                  <g id="sign" className="sign-anim">
                    <path
                      d="M165.8 136.9l-11-66.3c-.5-3.2-3.8-6.6-6.6-6.1L30 84.3c-4 .8-5.5 5-5 8.2l11.1 66.2c.5 3.2 3.2 5.5 6 5l59.6-10 7.6 50.2 7.4-1.1-7.7-50.4 52.6-8.8c2.9-.5 4.7-3.5 4.2-6.7z"
                      fill="#0f1418"
                    />
                    <path
                      fill="#182027"
                      stroke="#24303a"
                      strokeWidth="2"
                      d="M167.7 134.8l-11-66.3c-.5-3.2-3.2-5.5-6-5L31 83.7c-2.8.5-4.6 3.5-4.1 6.7L38 156.6c.5 3.2 3.2 5.5 6 5l59.6-10 7.6 50.2 7.4-1.1-7.7-50.4 52.6-8.8c2.9-.5 4.7-3.5 4.2-6.7z"
                    />
                    <path
                      d="M111.2 201.8l7.4-1.1-1.9 2.1-7.4 1.1 1.9-2.1z"
                      fill="#24303a"
                    />
                    <path
                      d="M152.3 117.2l-5.4.9 1.6 9.3-9.3 1.6-1.6-9.3-19.2 3.2-1.1-6.6 14.9-32.4 8.8-1.5 4.7 28.3 5.4-.9 1.2 7.4zm-16-4.9l-1.3-7.6c-.2-1.3-.5-3.1-.8-5.6-.3-2.4-.5-3.9-.5-4.3h-.2c-.5 1.8-1.1 3.6-1.9 5.4l-6.2 13.9 10.9-1.8zM112.8 110.3c1.3 7.9 1 13.9-.9 18.1-1.9 4.2-5.6 6.8-10.9 7.7-5.2.9-9.4-.4-12.7-3.9-3.3-3.5-5.6-9-6.9-16.6-1.3-7.9-1-14 .9-18.2s5.6-6.7 10.9-7.6c5.2-.9 9.4.4 12.8 3.9 3.3 3.5 5.6 9 6.8 16.6zm-22 3.7c.9 5.5 2.1 9.4 3.4 11.6 1.4 2.2 3.2 3.2 5.4 2.8 2.2-.4 3.6-1.9 4.2-4.4.6-2.6.4-6.6-.5-12.1s-2.1-9.4-3.5-11.6c-1.4-2.2-3.2-3.2-5.4-2.8-2.2.4-3.6 1.8-4.2 4.4-.5 2.5-.3 6.6.6 12.1zM80.3 129.3l-5.4.9 1.6 9.3-9.3 1.6-1.6-9.3-19.2 3.2-1.1-6.6L60.1 96l8.8-1.5 4.7 28.3 5.4-.9 1.3 7.4zm-15.9-4.9l-1.3-7.6c-.2-1.3-.5-3.1-.8-5.6-.3-2.4-.5-3.9-.5-4.3h-.2c-.5 1.8-1.1 3.6-1.9 5.4l-6.2 13.9 10.9-1.8z"
                      fill="#f5b83d"
                    />
                  </g>

                  <path
                    fill="var(--ghost-color)"
                    d="M114.7 170.9s-5.8-3.2-6.8 0 1.3 8.9 8.3 8.6c6.8-.4-1.5-8.6-1.5-8.6"
                  />
                  <path
                    fill="var(--ghost-light)"
                    d="M160.7 202.3c1.3 0-.1-6.5-.1-6.5-30.4 1.1-39.9-23.3-39.9-23.3s-1.2-2-4.6-2.1c0 0 .3 2.3-1.7 2.1-1.7-.2-3.9-1.2-4.5-.1-.7 1.1.5 5.2 5 5.3 0 0 2.1 0 3.2-.6 0 0 12.7 23.5 41.6 25.3h1zM293.9 210.1l-.9 7.7s9.5 22.2 44.1 22.7h4.7c0-1.1-.9-3.9-3.4-5.7-2.4-1.8-8.2-1.5-8.2-1.5 2.4-4 .5-5.5-1.9-4.8-2.9.9-3.2 4.8-3.1 4.8-21.7-2-31-22.5-31-22.5"
                  />

                  <g fill="var(--blush-color)">
                    <ellipse cx="188.9" cy="169.5" rx="10.4" ry="4.7" />
                    <ellipse cx="266.9" cy="169.5" rx="10.4" ry="4.7" />
                  </g>

                  <path
                    strokeWidth="4.5"
                    stroke="#0E0E0E"
                    fill="none"
                    strokeLinecap="round"
                    d="M220.4 174.6s7-.8 17.6-.4"
                  />

                  <g id="ghost--eyes" className="eyes-blink-anim" fill="#0E0E0E">
                    <circle cx="262.4" cy="151.2" r="7.5" />
                    <circle cx="192.4" cy="151.2" r="7.5" />
                  </g>
                </g>

                <g id="ghost-friendly-all" className="ghost-friendly-anim">
                  <ellipse
                    className="ghost-friendly-shadow"
                    fill="rgba(90, 180, 230, 0.22)"
                    cx="441.4"
                    cy="203.4"
                    rx="45.1"
                    ry="4.6"
                    filter="url(#ghost-glow-c)"
                  />
                  <g fill="var(--ghost-color)" filter="url(#ghost-glow-c)">
                    <path d="M401.6 132c-1 11.3-6.3 17.7-12.3 23.1-.4.4-.8.7-1.3 1-2.4 1.1-5.4.1-6.6-2.4-1-2-.5-4.4 1.1-5.8 5.3-6.2 8.6-12.5 9.4-23.4" />
                    <path d="M387.1 150s5.4-2.6 2.1-3.9c-3.3-1.3-5.1-.1-5.1 1.6 0 1.7 3 2.3 3 2.3M456.7 178.1c-9.6-5.2-13.5 1.7-13.5 1.7-2.5 4.1-9.2.7-13.1-3.8-5.2-6.1-8.6-3.5-8.6-3.5-7.9 6-18.3 2.7-26.6-30.1-8.9-35.1 2.2-54.8 2.2-54.8 3.7-7.8 12.3-13.7 24.2-15.4 11.2-1.6 23.6-.7 34.4 14 9.4 12.9 5.4 41.8 4.9 47.2-.5 5.4-.3 22.7 6.6 30.6 0 0 1.3 1.8 7.1 8.8 5.7 7 .8 10.3-3.3 10.3-3.9.2-14.4-5-14.3-5z" />
                    <path
                      className="arm--waving"
                      d="M434.9 135.7c18.9 3.1 30.9 18.9 47.4 14.6.5-.1 1.1-.3 1.5-.6 2.3-1.4 3.1-4.4 1.7-6.8-1.2-1.9-3.4-2.8-5.4-2.3-11.6 3.6-23.6-14.2-20.7-16.1"
                    />
                  </g>
                  <path
                    fill="var(--ghost-light)"
                    d="M453.4 170.9c-7.3-5.5-12.6-.9-12.6-.9-4 3.6-8 .6-11.3-3.3-4.5-5.3-7.4-3.1-7.4-3.1-6.9 5.2-15.8 2.3-23-26-7.7-30.4 1.9-47.4 1.9-47.4 2-5.3 9.3-14.8 23.3-15.3 11.3 0 20.4 2.8 27.3 14.1 8.1 11.2 4.6 36.1 4.2 40.8-2 26.5 2.7 34.9 10.1 40.1 7.4 5.2 1.8 7.9-.7 7.4-3.9-.7-9.4-4.5-11.8-6.4z"
                  />
                  <path
                    fill="var(--ghost-highlight)"
                    d="M447.3 165.3c-6-4.9-10.3-.8-10.3-.8-3.2 3.2-6.5.5-9.2-2.9-3.7-4.7-6-2.7-6-2.7-5.6 4.6-12.9 2.1-18.7-23.2-6.2-27 1.5-42.2 1.5-42.2 1.6-4.7 7.6-13.2 18.9-13.6 9.2 0 16.6 2.5 22.2 12.6 6.6 9.9 3.8 32.1 3.4 36.3-1.6 23.6 2.2 31.1 8.2 35.7 6 4.6 1.4 7-.5 6.6-3.1-.7-7.5-4.1-9.5-5.8z"
                  />
                  <path
                    fill="#0E0E0E"
                    d="M427,122.9c4.1,0,7.4-3.2,7.6-7.3c0.3-1.8-1.2-1.3-1.2-1.3c-1.6,0.5-3.9,0.7-6.4,0.7h-0.4 c-2.5,0-4.7-0.1-6.4-0.7c0,0-1.5-0.5-1.2,1.3c0.2,4,3.6,7.2,7.6,7.3H427z"
                  />
                  <path
                    fill="var(--blush-color)"
                    d="M426.9,122.3c1.9,0,3.5-0.6,4.4-1.6c-0.9-1-2.6-1.7-4.6-1.7c-1.9,0-3.5,0.6-4.4,1.6 C423.2,121.6,425,122.3,426.9,122.3"
                  />
                  <g
                    className="eyes-blink-anim"
                    fill="none"
                    stroke="#0E0E0E"
                    strokeWidth="3"
                    strokeLinecap="round"
                  >
                    <path d="M442 105c2-3 6-3 8 0" />
                    <path d="M407 105c2-3 6-3 8 0" />
                  </g>
                </g>
              </svg>
            </div>
          </div>

          {/* Columna derecha: contenido y acciones de retorno */}
          <div className="text-center lg:col-span-5 lg:text-left">
            <div className="inline-flex items-center gap-1.5 rounded-full border border-sapo/35 bg-sapo-fondo/70 px-3.5 py-1.5 text-xs font-bold text-sapo">
              <span className="h-2 w-2 animate-pulse rounded-full bg-sapo" />
              <span>Error 404 · Ruta no encontrada</span>
            </div>

            <h1
              id="titulo-404"
              className="mt-4 font-titulo text-6xl font-black tracking-tight text-texto sm:text-7xl lg:text-8xl"
            >
              4<span className="text-sapo">0</span>4
            </h1>

            <h2 className="mt-2 font-titulo text-2xl font-bold tracking-tight text-texto sm:text-3xl">
              ¡Oops! Esta ruta se perdió en la niebla
            </h2>

            <p className="mt-4 text-base leading-relaxed text-texto-suave">
              La página que buscas no existe en LOLSapo o fue movida. Puedes volver al resumen de
              League of Legends o pasar directo a TFT.
            </p>

            <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:justify-center lg:justify-start">
              <a
                href={rutaDeJuego("lol")}
                onClick={(e) => {
                  e.preventDefault();
                  onVolverInicio?.();
                }}
                className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl bg-sapo px-6 py-3.5 text-sm font-bold text-fondo shadow-md shadow-sapo/15 transition hover:brightness-110 focus-visible:outline-2 focus-visible:outline-sapo"
              >
                <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6"
                  />
                </svg>
                ← Volver a League of Legends
              </a>

              <a
                href={rutaDeJuego("tft")}
                onClick={(e) => {
                  e.preventDefault();
                  onIrTft?.();
                }}
                className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-borde bg-superficie px-6 py-3.5 text-sm font-bold text-texto transition hover:border-sapo hover:text-sapo focus-visible:outline-2 focus-visible:outline-sapo"
              >
                Ir a TFT
              </a>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
