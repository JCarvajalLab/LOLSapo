import { antiguedadDatos } from "../logica/antiguedad.js";
import { esNumero, isoAMs } from "../logica/formato.js";

/**
 * Hero compacto de cabecera estilo dashboard moderno (obsidian + jade).
 * Muestra 3 métricas de grupo concretas y dinámicas con su subetiqueta explicativa.
 */
export function HeroDashboard({ datos, datosTft, modo = "lol", ahora = null }) {
  const esTft = modo === "tft";
  const cargando = esTft ? !datosTft : !datos;
  const amigosBase = Array.isArray(datos?.amigos)
    ? datos.amigos
    : Array.isArray(datosTft?.amigos)
      ? datosTft.amigos
      : [];
  const totalAmigos = amigosBase.length;
  const amigosTftMap = new Map((datosTft?.amigos ?? []).map((a) => [a.slug, a]));

  const caducoLol =
    ahora != null && antiguedadDatos(isoAMs(datos?.actualizado), ahora).nivel === "caduco";
  const caducoTft =
    ahora != null && antiguedadDatos(isoAMs(datosTft?.actualizado), ahora).nivel === "caduco";

  const enLinea = amigosBase.filter(
    (a) =>
      (!caducoLol && Boolean(a.jugando)) ||
      (!caducoTft && Boolean(amigosTftMap.get(a.slug)?.jugando)),
  ).length;

  const balanceHoy = !esTft ? datos?.destacados?.balance_hoy : null;
  const tieneHoy =
    balanceHoy &&
    ((esNumero(balanceHoy.victorias) && balanceHoy.victorias > 0) ||
      (esNumero(balanceHoy.derrotas) && balanceHoy.derrotas > 0));

  const balanceMes = !esTft ? datos?.destacados?.balance_mes : null;
  const tieneMes =
    balanceMes &&
    ((esNumero(balanceMes.victorias) && balanceMes.victorias > 0) ||
      (esNumero(balanceMes.derrotas) && balanceMes.derrotas > 0));

  const balSemTft = esTft ? datosTft?.destacados?.balance_semana : null;
  const tieneSemTft = Boolean(balSemTft && esNumero(balSemTft.partidas) && balSemTft.partidas > 0);

  const balMesTft = esTft ? datosTft?.destacados?.balance_mes : null;
  const tieneMesTft = Boolean(balMesTft && esNumero(balMesTft.partidas) && balMesTft.partidas > 0);

  return (
    <section
      aria-label="Resumen del grupo"
      className="hero-mesh relative overflow-hidden rounded-2xl border border-sapo/30 bg-superficie px-5 py-6 sm:px-8 sm:py-7"
    >
      {/* Orbes ambientales difuminados (sutiles, sin ruido visual) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-12 -right-8 size-44 rounded-full bg-sapo/15 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-16 left-1/4 size-40 rounded-full bg-emerald-400/10 blur-3xl"
      />

      <div className="relative flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
        <div className="max-w-xl">
          <div className="inline-flex items-center gap-2 rounded-full border border-sapo/25 bg-sapo/10 px-3 py-1 text-[11px] font-semibold tracking-wide text-sapo">
            <span
              aria-hidden="true"
              className={`size-1.5 rounded-full ${enLinea > 0 ? "bg-green-400 animate-pulse shadow-[0_0_8px_rgb(74_222_128/0.75)]" : "bg-texto-suave"}`}
            />
            <span>{enLinea > 0 ? `${enLinea} de ${totalAmigos} en partida ahora` : esTft ? "LAS · TFT" : "LAS · Grupo cerrado"}</span>
          </div>

          <h2 className="mt-3.5 font-titulo text-3xl leading-[1.08] font-normal tracking-tight text-texto sm:text-4xl">
            {esTft ? "Tu grupo de TFT, " : "Tu grupo de LoL, "}
            <span className="texto-gradiente font-semibold">medido al detalle</span>
          </h2>

          <p className="mt-2.5 text-sm leading-relaxed text-texto-suave">
            {esTft
              ? "Presencia unificada de LoL y TFT, lobbies ranked en vivo, destacados y puestos recientes en un solo lugar."
              : "Presencia unificada de League of Legends y TFT, destacados diarios a anuales, sinergias y Recap de temporada en un solo lugar."}
          </p>
        </div>

        {/* Tira de 3 métricas dinámicas de grupo con sublabel */}
        <dl className="grid grid-cols-3 gap-3 border-t border-borde pt-5 sm:gap-5 lg:shrink-0 lg:gap-8 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-8">
          <div>
            <dt className="text-[11px] font-medium tracking-wider text-texto-suave uppercase">
              En partida
            </dt>
            <dd className="cifras mt-1 font-titulo text-xl font-bold text-sapo sm:text-3xl">
              {cargando || totalAmigos === 0 ? (
                <span className="text-texto-suave">—</span>
              ) : (
                `${enLinea}/${totalAmigos}`
              )}
            </dd>
            <dd className="mt-0.5 text-[11px] text-texto-suave">LoL y TFT ahora</dd>
          </div>
          <div>
            <dt className="text-[11px] font-medium tracking-wider text-texto-suave uppercase">
              {esTft ? "Semana (TFT)" : "Hoy (grupo)"}
            </dt>
            <dd className="cifras mt-1 font-titulo text-xl font-bold sm:text-3xl">
              {cargando ? (
                <span className="text-texto-suave">—</span>
              ) : esTft ? (
                tieneSemTft ? (
                  <span className="texto-gradiente">{balSemTft.top4_pct ?? 0}%</span>
                ) : (
                  <span className="text-texto-suave">0 p</span>
                )
              ) : tieneHoy ? (
                <span className="texto-gradiente">{balanceHoy.victorias}V-{balanceHoy.derrotas}D</span>
              ) : (
                <span className="text-texto-suave">0-0</span>
              )}
            </dd>
            <dd className="mt-0.5 text-[11px] text-texto-suave">
              {cargando
                ? "Cargando…"
                : esTft
                  ? tieneSemTft
                    ? `${balSemTft.partidas} p · Top 4`
                    : "Sin partidas esta semana"
                  : tieneHoy
                    ? "Balance del día"
                    : "Sin partidas hoy"}
            </dd>
          </div>
          <div>
            <dt className="text-[11px] font-medium tracking-wider text-texto-suave uppercase">
              {esTft ? "Mes (TFT)" : "Mes (grupo)"}
            </dt>
            <dd className="cifras mt-1 font-titulo text-xl font-bold sm:text-3xl">
              {cargando ? (
                <span className="text-texto-suave">—</span>
              ) : esTft ? (
                tieneMesTft ? (
                  <span className="texto-gradiente-calido">{balMesTft.top4_pct ?? 0}%</span>
                ) : (
                  <span className="text-texto-suave">0 p</span>
                )
              ) : (
                <span className="texto-gradiente-calido">
                  {tieneMes ? `${balanceMes.victorias}V-${balanceMes.derrotas}D` : "0-0"}
                </span>
              )}
            </dd>
            <dd className="mt-0.5 text-[11px] text-texto-suave">
              {cargando
                ? "Cargando…"
                : esTft
                  ? tieneMesTft
                    ? `${balMesTft.partidas} p · ${balMesTft.primeros ?? 0} primeros`
                    : "Sin partidas este mes"
                  : tieneMes
                    ? "Balance del mes"
                    : "Sin partidas este mes"}
            </dd>
          </div>
        </dl>
      </div>
    </section>
  );
}
