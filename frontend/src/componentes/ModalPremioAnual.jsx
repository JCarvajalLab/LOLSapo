import { useState } from "react";
import { nombreCampeon, urlCampeon, urlIconoPerfil } from "../logica/ddragon.js";
import { colorResultado, formatearDanio, formatearKdaDestacado } from "../logica/destacados.js";
import { fechaCorta } from "../logica/formato.js";
import { Dialogo } from "./Dialogo.jsx";
import { MarcaResultado } from "./Etiquetas.jsx";
import { ImagenDD } from "./ImagenDD.jsx";

const fmtEntero = new Intl.NumberFormat("es-CL");

function fmtDecimal(num, decimales = 1) {
  if (typeof num !== "number" || !Number.isFinite(num)) return "—";
  return num.toFixed(decimales).replace(".", ",");
}

function nombreAmigo(porSlug, slug) {
  const amigo = porSlug.get(slug);
  return amigo?.nombre || amigo?.riot_id?.split("#")[0] || slug;
}

function KdaColores({ a, m, asi }) {
  return (
    <>
      <span aria-hidden="true" className="marcador text-lg leading-none">
        <span className="text-victoria">{a}</span>{" "}
        <span className="font-normal text-texto-suave">/</span>{" "}
        <span className="text-derrota">{m}</span>{" "}
        <span className="font-normal text-texto-suave">/</span>{" "}
        <span className="text-sapo">{asi}</span>
      </span>
      <span className="sr-only">
        {a} asesinatos, {m} muertes, {asi} asistencias
      </span>
    </>
  );
}

function FilaCampeonMaldito({ item, primero, porSlug, ddragon, clickable = false }) {
  const campeon = nombreCampeon(ddragon, item.campeon_id, item.campeon);
  const nombres = (item.amigos ?? []).slice(0, 3).map((s) => nombreAmigo(porSlug, s));

  return (
    <div className="flex min-w-0 flex-1 items-center justify-between gap-3">
      <div className="flex min-w-0 flex-1 items-center gap-2.5">
        <ImagenDD
          src={urlCampeon(ddragon, item.campeon_id, item.campeon)}
          alt={campeon}
          respaldo={campeon}
          tamaño={34}
          className="shrink-0 rounded-md border border-borde/70 transition-colors group-hover/fila:border-sapo/60"
        />
        <div className="min-w-0">
          <p className="truncate font-semibold text-texto transition-colors group-hover/fila:text-sapo">
            {campeon}
          </p>
          {nombres.length > 0 && (
            <p className="truncate text-xs text-texto-suave">Jugado por {nombres.join(", ")}</p>
          )}
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-2.5">
        <div className="cifras flex flex-col items-end text-right">
          <span
            className={`marcador text-xl leading-none ${
              primero ? "text-derrota" : "text-derrota/85"
            }`}
          >
            {fmtDecimal(item.winrate, 1)}% WR
          </span>
          <span className="mt-1 text-xs text-texto-suave">
            {item.victorias}V – {item.derrotas}D ({item.partidas}) · KDA {fmtDecimal(item.kda, 2)}
          </span>
        </div>
        {clickable && (
          <span
            aria-hidden="true"
            className="flex size-7 shrink-0 items-center justify-center rounded-full border border-borde/80 bg-superficie-alta/60 text-sm font-semibold text-texto-suave transition-all group-hover/fila:translate-x-0.5 group-hover/fila:border-sapo/70 group-hover/fila:bg-sapo/15 group-hover/fila:text-sapo"
          >
            ›
          </span>
        )}
      </div>
    </div>
  );
}

function VistaPartidasCampeon({ campeonItem, porSlug, ddragon }) {
  const campeon = nombreCampeon(ddragon, campeonItem.campeon_id, campeonItem.campeon);
  const detalle = campeonItem.partidas_detalle ?? [];

  return (
    <ol aria-label={`Partidas jugadas con ${campeon}`} className="cascada space-y-2.5">
      {detalle.map((p, idx) => {
        const slug = p.amigos?.[0] ?? "";
        const amigo = porSlug.get(slug);
        const jugador = nombreAmigo(porSlug, slug);
        const gano = p.resultado === "victoria";
        const danio = formatearDanio(p.danio);
        const colorRes = colorResultado(p.resultado);

        return (
          <li
            key={`${p.partida_id ?? idx}-${slug}`}
            className={`flex items-center justify-between gap-3 rounded-lg border border-borde border-l-2 bg-fondo px-3.5 py-3 ${
              gano ? "border-l-victoria" : "border-l-derrota"
            }`}
          >
            <div className="flex min-w-0 items-center gap-3">
              <ImagenDD
                src={urlIconoPerfil(ddragon, amigo?.perfil?.icono)}
                alt=""
                respaldo={amigo?.riot_id ?? jugador}
                tamaño={32}
                redonda
              />
              <div className="min-w-0">
                <p className="truncate font-semibold text-texto">{jugador}</p>
                <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-texto-suave">
                  <span>{p.modo || "Partida"}</span>
                  <span>{fechaCorta(p.fecha)}</span>
                  <MarcaResultado resultado={p.resultado} />
                </p>
              </div>
            </div>

            <div className="cifras flex shrink-0 flex-col items-end text-right">
              <KdaColores a={p.asesinatos} m={p.muertes} asi={p.asistencias} />
              <p className={`mt-0.5 text-xs font-semibold ${colorRes}`}>
                KDA {formatearKdaDestacado(p.kda)}
              </p>
              {danio && <p className={`text-xs font-semibold ${colorRes}`}>{danio}</p>}
            </div>
          </li>
        );
      })}
    </ol>
  );
}

function FilaRankingJugador({
  slug,
  primero,
  ultimo,
  etiquetaPrimero,
  etiquetaUltimo,
  valorDerecha,
  anchoBarra,
  detalle,
  porSlug,
  ddragon,
}) {
  const amigo = porSlug.get(slug);
  const nombre = nombreAmigo(porSlug, slug);
  const colorValor = primero ? "text-derrota" : ultimo ? "text-victoria" : "text-sapo";
  const colorBarra = primero ? "bg-derrota/80" : ultimo ? "bg-victoria/75" : "bg-sapo/75";

  return (
    <div className="flex min-w-0 flex-1 flex-col gap-1.5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <ImagenDD
            src={urlIconoPerfil(ddragon, amigo?.perfil?.icono)}
            alt={`Ícono de ${amigo?.riot_id ?? nombre}`}
            respaldo={amigo?.riot_id ?? nombre}
            tamaño={26}
            redonda
          />
          <span className="truncate font-semibold text-texto">{nombre}</span>
          {primero && (
            <span className="shrink-0 rounded bg-derrota-fondo/80 px-1.5 py-0.5 text-[10px] font-semibold text-derrota">
              {etiquetaPrimero}
            </span>
          )}
          {!primero && ultimo && (
            <span className="shrink-0 rounded bg-victoria-fondo/80 px-1.5 py-0.5 text-[10px] font-semibold text-victoria">
              {etiquetaUltimo}
            </span>
          )}
        </div>
        <span className={`marcador cifras shrink-0 text-xl leading-none ${colorValor}`}>
          {valorDerecha}
        </span>
      </div>

      <div className="h-1.5 overflow-hidden rounded-full border border-borde/40 bg-superficie-alta">
        <div className={`h-full rounded-full ${colorBarra}`} style={{ width: `${anchoBarra}%` }} />
      </div>

      <p className="cifras text-xs text-texto-suave">{detalle}</p>
    </div>
  );
}

function FilaModoPve({ item, primero, ultimo, porSlug, ddragon }) {
  const ausencia = Math.max(0, 100 - (item.kp_promedio ?? 0));
  return (
    <FilaRankingJugador
      slug={item.amigos?.[0] ?? ""}
      primero={primero}
      ultimo={ultimo}
      etiquetaPrimero="Más PvE"
      etiquetaUltimo="Más en peleas"
      valorDerecha={`${fmtDecimal(item.kp_promedio, 1)}% KP`}
      anchoBarra={Math.max(4, Math.min(100, ausencia))}
      detalle={`Ausente en ${fmtDecimal(ausencia, 1)}% de las kills · ${fmtDecimal(item.cs_min, 1)} CS/min · ${item.partidas} partidas`}
      porSlug={porSlug}
      ddragon={ddragon}
    />
  );
}

function FilaLadronKills({ item, primero, ultimo, minDanioPorKill, porSlug, ddragon }) {
  const ancho =
    minDanioPorKill > 0 && item.danio_por_kill > 0
      ? Math.max(12, Math.min(100, Math.round((minDanioPorKill / item.danio_por_kill) * 100)))
      : 100;

  return (
    <FilaRankingJugador
      slug={item.amigos?.[0] ?? ""}
      primero={primero}
      ultimo={ultimo}
      etiquetaPrimero="Más KS"
      etiquetaUltimo="Más daño/kill"
      valorDerecha={`${fmtEntero.format(item.danio_por_kill)} daño/kill`}
      anchoBarra={ancho}
      detalle={`${fmtEntero.format(item.asesinatos)} kills · ${fmtEntero.format(item.danio_promedio)} daño prom. · ${item.partidas} partidas`}
      porSlug={porSlug}
      ddragon={ddragon}
    />
  );
}

function descripcionModal(tipo, anio, cantidad) {
  if (tipo === "campeon_maldito") {
    return {
      titulo: `Top ${cantidad} · Campeones malditos de ${anio}`,
      subtitulo:
        "Campeones en grupo con menor winrate del año (mínimo 5 partidas, o 3 de respaldo). Toca un campeón para ver sus partidas.",
    };
  }
  if (tipo === "modo_pve") {
    return {
      titulo: `Ranking · Modo PvE de ${anio}`,
      subtitulo:
        "Mide quién participa menos en las kills del equipo (menor KP% = más tiempo farmeando lejos de las peleas). Arriba el más PvE, abajo el más presente en teamfights.",
    };
  }
  return {
    titulo: `Ranking · Ladrón de kills de ${anio}`,
    subtitulo:
      "Mide cuánto daño promedio necesita cada jugador para llevarse una kill (menor daño por kill = remata con menos daño). Arriba el más KS, abajo el que más daño pone por kill.",
  };
}

/**
 * Modal de ranking para los premios anuales:
 * - «campeon_maldito»: Top 10 campeones con vista dedicada de sus partidas al tocar uno.
 * - «modo_pve»: ranking de los integrantes de menor a mayor KP%.
 * - «ladron_kills»: ranking de los integrantes de menor a mayor daño por kill.
 */
export function ModalPremioAnual({ tipo, anio, lista = [], porSlug, ddragon, onCerrar }) {
  const [campeonActivo, setCampeonActivo] = useState(null);
  const idTitulo = `titulo-modal-premio-${tipo}`;
  const enDetalle = tipo === "campeon_maldito" && campeonActivo !== null;
  const { titulo, subtitulo } = descripcionModal(tipo, anio, lista.length);

  const cabeceraTitulo = enDetalle ? (
    <div>
      <button
        type="button"
        onClick={() => setCampeonActivo(null)}
        className="group mb-3 inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-sapo/50 bg-sapo/15 px-3 py-1.5 text-xs font-semibold text-sapo shadow-sm transition-all hover:border-sapo hover:bg-sapo/25 active:scale-[0.98] focus-visible:ring-2 focus-visible:ring-sapo focus-visible:outline-none"
      >
        <span aria-hidden="true" className="transition-transform group-hover:-translate-x-0.5">
          ←
        </span>
        <span>Volver al Top {lista.length}</span>
      </button>
      <div className="flex items-center gap-3">
        <ImagenDD
          src={urlCampeon(ddragon, campeonActivo.campeon_id, campeonActivo.campeon)}
          alt={nombreCampeon(ddragon, campeonActivo.campeon_id, campeonActivo.campeon)}
          respaldo={campeonActivo.campeon}
          tamaño={40}
          className="shrink-0 rounded-md border border-borde"
        />
        <div className="min-w-0">
          <h2 id={idTitulo} className="titulo-seccion text-lg break-words">
            {nombreCampeon(ddragon, campeonActivo.campeon_id, campeonActivo.campeon)} · {anio}
          </h2>
          <p className="cifras mt-0.5 text-xs text-texto-suave">
            <span className="font-semibold text-derrota">
              {fmtDecimal(campeonActivo.winrate, 1)}% WR
            </span>{" "}
            · {campeonActivo.victorias}V – {campeonActivo.derrotas}D ({campeonActivo.partidas}) ·
            KDA {fmtDecimal(campeonActivo.kda, 2)}
          </p>
        </div>
      </div>
    </div>
  ) : (
    <>
      <h2 id={idTitulo} className="titulo-seccion text-lg break-words">
        {titulo}
      </h2>
      <p className="mt-1 text-xs break-words text-texto-suave">{subtitulo}</p>
    </>
  );

  return (
    <Dialogo
      idTitulo={idTitulo}
      onCerrar={onCerrar}
      anchoMax={tipo === "campeon_maldito" ? "max-w-xl" : "max-w-lg"}
      titulo={cabeceraTitulo}
    >
      {enDetalle ? (
        <VistaPartidasCampeon campeonItem={campeonActivo} porSlug={porSlug} ddragon={ddragon} />
      ) : lista.length === 0 ? (
        <p className="rounded-md border border-dashed border-borde p-4 text-center text-xs text-texto-suave">
          No hay datos suficientes para mostrar en este ranking.
        </p>
      ) : (
        <>
          {(tipo === "modo_pve" || tipo === "ladron_kills") && (
            <div className="mb-2 flex items-center justify-between px-1 text-[11px] font-medium text-texto-suave">
              <span className="text-derrota/90">
                {tipo === "modo_pve" ? "↑ Más PvE (menos peleas)" : "↑ Más KS (menos daño/kill)"}
              </span>
              <span className="text-victoria/90">
                {tipo === "modo_pve" ? "Más en peleas ↓" : "Más daño por kill ↓"}
              </span>
            </div>
          )}
          <ol className="cascada space-y-2">
            {lista.map((item, idx) => {
              const primero = idx === 0;
              const ultimo = lista.length > 1 && idx === lista.length - 1;
              const minDanioPorKill = lista[0]?.danio_por_kill ?? 0;
              const claveItem =
                tipo === "campeon_maldito"
                  ? `champ-${item.campeon_id}`
                  : `amigo-${item.amigos?.[0] ?? idx}`;
              const esMaldito = tipo === "campeon_maldito";
              const clicable = esMaldito && (item.partidas_detalle ?? []).length > 0;
              const estiloBase = `flex w-full gap-2 rounded-md border p-2.5 sm:gap-3 ${
                primero ? "border-sapo/60 bg-sapo-fondo" : "border-borde bg-fondo"
              }`;

              const numero = (
                <span
                  className={`marcador w-8 shrink-0 leading-none ${
                    primero ? "text-3xl text-sapo" : "pt-0.5 text-xl text-texto-suave"
                  }`}
                >
                  #{idx + 1}
                </span>
              );

              const cuerpo = esMaldito ? (
                <FilaCampeonMaldito
                  item={item}
                  primero={primero}
                  porSlug={porSlug}
                  ddragon={ddragon}
                  clickable={clicable}
                />
              ) : tipo === "modo_pve" ? (
                <FilaModoPve
                  item={item}
                  primero={primero}
                  ultimo={ultimo}
                  porSlug={porSlug}
                  ddragon={ddragon}
                />
              ) : (
                <FilaLadronKills
                  item={item}
                  primero={primero}
                  ultimo={ultimo}
                  minDanioPorKill={minDanioPorKill}
                  porSlug={porSlug}
                  ddragon={ddragon}
                />
              );

              return (
                <li key={claveItem} data-primero={primero ? "" : undefined}>
                  {clicable ? (
                    <button
                      type="button"
                      onClick={() => setCampeonActivo(item)}
                      className={`group/fila ${estiloBase} cursor-pointer text-left transition-all duration-150 hover:-translate-y-0.5 hover:border-sapo/80 hover:bg-superficie-alta/70 hover:shadow-[0_6px_18px_-8px_rgba(245,184,61,0.35)] active:translate-y-0 motion-reduce:hover:translate-y-0 focus-visible:ring-2 focus-visible:ring-sapo focus-visible:outline-none`}
                    >
                      {numero}
                      {cuerpo}
                    </button>
                  ) : (
                    <div className={estiloBase}>
                      {numero}
                      {cuerpo}
                    </div>
                  )}
                </li>
              );
            })}
          </ol>
        </>
      )}
    </Dialogo>
  );
}
