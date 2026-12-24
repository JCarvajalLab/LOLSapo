import { useEffect, useRef, useState } from "react";
import { nombreCampeon, urlCampeon, urlIconoPerfil } from "../logica/ddragon.js";
import { colorResultado, formatearDanio, formatearKdaDestacado } from "../logica/destacados.js";
import { fechaCorta, formatearDuracion } from "../logica/formato.js";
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

function IndicadorClic({ visible }) {
  if (!visible) return null;
  return (
    <span
      aria-hidden="true"
      className="flex size-7 shrink-0 items-center justify-center rounded-full border border-borde/80 bg-superficie-alta/60 text-sm font-semibold text-texto-suave transition-all group-hover/fila:translate-x-0.5 group-hover/fila:border-sapo/70 group-hover/fila:bg-sapo/15 group-hover/fila:text-sapo"
    >
      ›
    </span>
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
        <IndicadorClic visible={clickable} />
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
                  {typeof p.duracion === "number" && p.duracion > 0 && (
                    <span className="cifras font-medium text-texto/85">
                      {formatearDuracion(p.duracion)}
                    </span>
                  )}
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

function FilaCampeonKs({ c, puesto, primero, ultimo, maxDanioPorKill, ddragon }) {
  const campeon = nombreCampeon(ddragon, c.campeon_id, c.campeon);
  const colorValor = primero ? "text-derrota" : ultimo ? "text-victoria" : "text-sapo";
  const colorBarra = primero ? "bg-derrota/80" : ultimo ? "bg-victoria/75" : "bg-sapo/75";
  const ancho =
    maxDanioPorKill > 0
      ? Math.max(8, Math.min(100, Math.round((c.danio_por_kill / maxDanioPorKill) * 100)))
      : 100;

  return (
    <li
      data-primero={primero ? "" : undefined}
      className={`flex gap-2 rounded-md border p-2.5 sm:gap-3 ${
        primero
          ? "border-sapo/60 bg-sapo-fondo"
          : ultimo
            ? "border-victoria/35 bg-victoria-fondo/25"
            : "border-borde bg-fondo"
      }`}
    >
      <span
        className={`marcador min-w-8 shrink-0 leading-none ${
          primero
            ? "text-3xl text-sapo"
            : ultimo
              ? "pt-0.5 text-xl text-victoria"
              : "pt-0.5 text-xl text-texto-suave"
        }`}
      >
        #{puesto}
      </span>

      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
            <ImagenDD
              src={urlCampeon(ddragon, c.campeon_id, c.campeon)}
              alt={campeon}
              respaldo={campeon}
              tamaño={28}
              className="shrink-0 rounded border border-borde/70"
            />
            <span className="truncate font-semibold text-texto">{campeon}</span>
          </div>
          <span className={`marcador cifras shrink-0 text-xl leading-none ${colorValor}`}>
            {fmtEntero.format(c.danio_por_kill)} daño/kill
          </span>
        </div>

        <div
          aria-hidden="true"
          className="h-1.5 overflow-hidden rounded-full border border-borde/40 bg-superficie-alta"
        >
          <div className={`h-full rounded-full ${colorBarra}`} style={{ width: `${ancho}%` }} />
        </div>

        <p className="cifras text-xs text-texto-suave">
          {c.partidas} partidas · {fmtEntero.format(c.asesinatos)} kills ·{" "}
          {fmtEntero.format(c.danio_promedio)} daño prom.
        </p>
      </div>
    </li>
  );
}

function VistaCampeonesKs({ jugadorItem, porSlug, ddragon }) {
  const slug = jugadorItem.amigos?.[0] ?? "";
  const nombre = nombreAmigo(porSlug, slug);
  const lista = jugadorItem.campeones_ks ?? [];
  const menosKs = jugadorItem.campeon_menos_ks ?? null;
  const maxDanioPorKill =
    menosKs?.danio_por_kill ?? lista[lista.length - 1]?.danio_por_kill ?? 0;

  return (
    <>
      {(lista.length > 1 || menosKs) && (
        <div className="mb-2 flex items-center justify-between px-1 text-[11px] font-medium text-texto-suave">
          <span className="text-derrota/90">↑ Más KS (menos daño/kill)</span>
          <span className="text-victoria/90">Más daño por kill ↓</span>
        </div>
      )}
      <ol aria-label={`Campeones KS de ${nombre}`} className="cascada space-y-2">
        {lista.map((c, idx) => (
          <FilaCampeonKs
            key={`ks-${c.campeon_id}`}
            c={c}
            puesto={idx + 1}
            primero={idx === 0}
            ultimo={!menosKs && lista.length > 1 && idx === lista.length - 1}
            maxDanioPorKill={maxDanioPorKill}
            ddragon={ddragon}
          />
        ))}
        {menosKs && (
          <>
            <li aria-hidden="true" className="flex items-center gap-2 px-2.5 py-0.5 sm:gap-3">
              <span className="flex min-w-8 shrink-0 flex-col items-center gap-1 py-0.5">
                <span className="size-1 rounded-full bg-texto-suave/40" />
                <span className="size-1 rounded-full bg-texto-suave/65" />
                <span className="size-1 rounded-full bg-victoria/70" />
              </span>
              <span className="h-px flex-1 bg-gradient-to-r from-borde/90 via-victoria/30 to-transparent" />
            </li>
            <FilaCampeonKs
              key={`ks-ultimo-${menosKs.campeon_id}`}
              c={menosKs}
              puesto={menosKs.puesto}
              primero={false}
              ultimo={true}
              maxDanioPorKill={maxDanioPorKill}
              ddragon={ddragon}
            />
          </>
        )}
      </ol>
    </>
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
  clickable = false,
}) {
  const amigo = porSlug.get(slug);
  const nombre = nombreAmigo(porSlug, slug);
  const colorValor = primero ? "text-derrota" : ultimo ? "text-victoria" : "text-sapo";
  const colorBarra = primero ? "bg-derrota/80" : ultimo ? "bg-victoria/75" : "bg-sapo/75";

  return (
    <div className="flex min-w-0 flex-1 items-center gap-2.5">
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
            <span className="truncate font-semibold text-texto transition-colors group-hover/fila:text-sapo">
              {nombre}
            </span>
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

        <div
          aria-hidden="true"
          className="h-1.5 overflow-hidden rounded-full border border-borde/40 bg-superficie-alta"
        >
          <div className={`h-full rounded-full ${colorBarra}`} style={{ width: `${anchoBarra}%` }} />
        </div>

        <p className="cifras text-xs text-texto-suave">{detalle}</p>
      </div>
      <IndicadorClic visible={clickable} />
    </div>
  );
}

function FilaModoPve({ item, primero, ultimo, porSlug, ddragon }) {
  const kp = item.kp_promedio ?? 0;
  const ausencia = Math.max(0, 100 - kp);
  return (
    <FilaRankingJugador
      slug={item.amigos?.[0] ?? ""}
      primero={primero}
      ultimo={ultimo}
      etiquetaPrimero="Más PvE"
      etiquetaUltimo="Más en peleas"
      valorDerecha={`${fmtDecimal(item.kp_promedio, 1)}% KP`}
      anchoBarra={Math.max(4, Math.min(100, kp))}
      detalle={`Ausente en ${fmtDecimal(ausencia, 1)}% de las kills · ${fmtDecimal(item.cs_min, 1)} CS/min · ${item.partidas} partidas`}
      porSlug={porSlug}
      ddragon={ddragon}
    />
  );
}

function FilaLadronKills({
  item,
  primero,
  ultimo,
  maxDanioPorKill,
  porSlug,
  ddragon,
  clickable = false,
}) {
  const ancho =
    maxDanioPorKill > 0
      ? Math.max(8, Math.min(100, Math.round((item.danio_por_kill / maxDanioPorKill) * 100)))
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
      clickable={clickable}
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
      "Mide cuánto daño promedio necesita cada jugador para llevarse una kill (menor daño por kill = remata con menos daño). Toca un jugador para ver sus campeones más KS.",
  };
}

/**
 * Modal de ranking para los premios anuales:
 * - «campeon_maldito»: Top 10 campeones con vista dedicada de sus partidas al tocar uno.
 * - «modo_pve»: ranking de los integrantes de menor a mayor KP%.
 * - «ladron_kills»: ranking por menor daño por kill con Top 5 campeones KS por jugador.
 */
export function ModalPremioAnual({ tipo, anio, lista = [], porSlug, ddragon, onCerrar }) {
  const [detalleActivo, setDetalleActivo] = useState(null);
  const refBotonVolver = useRef(null);
  const refsFilas = useRef({});
  const claveDetalleRef = useRef(null);
  const debeRestaurarFilaRef = useRef(false);
  const idTitulo = `titulo-modal-premio-${tipo}`;
  const soportaDetalle = tipo === "campeon_maldito" || tipo === "ladron_kills";
  const enDetalle = soportaDetalle && detalleActivo !== null;
  const { titulo, subtitulo } = descripcionModal(tipo, anio, lista.length);

  useEffect(() => {
    if (enDetalle) {
      refBotonVolver.current?.focus();
    } else if (debeRestaurarFilaRef.current) {
      debeRestaurarFilaRef.current = false;
      if (claveDetalleRef.current) {
        refsFilas.current[claveDetalleRef.current]?.focus();
      }
    }
  }, [enDetalle]);

  const volverAlListado = () => {
    debeRestaurarFilaRef.current = true;
    setDetalleActivo(null);
  };

  let cabeceraTitulo;
  if (enDetalle && tipo === "campeon_maldito") {
    const campeon = nombreCampeon(ddragon, detalleActivo.campeon_id, detalleActivo.campeon);
    cabeceraTitulo = (
      <div>
        <button
          ref={refBotonVolver}
          type="button"
          onClick={volverAlListado}
          className="group mb-3 inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-sapo/50 bg-sapo/15 px-3 py-1.5 text-xs font-semibold text-sapo shadow-sm transition-all hover:border-sapo hover:bg-sapo/25 active:scale-[0.98] focus-visible:ring-2 focus-visible:ring-sapo focus-visible:outline-none"
        >
          <span aria-hidden="true" className="transition-transform group-hover:-translate-x-0.5">
            ←
          </span>
          <span>Volver al Top {lista.length}</span>
        </button>
        <div className="flex items-center gap-3">
          <ImagenDD
            src={urlCampeon(ddragon, detalleActivo.campeon_id, detalleActivo.campeon)}
            alt={campeon}
            respaldo={detalleActivo.campeon}
            tamaño={40}
            className="shrink-0 rounded-md border border-borde"
          />
          <div className="min-w-0">
            <h2 id={idTitulo} className="titulo-seccion text-lg break-words">
              {campeon} · {anio}
            </h2>
            <p className="cifras mt-0.5 text-xs text-texto-suave">
              <span className="font-semibold text-derrota">
                {fmtDecimal(detalleActivo.winrate, 1)}% WR
              </span>{" "}
              · {detalleActivo.victorias}V – {detalleActivo.derrotas}D ({detalleActivo.partidas}) ·
              KDA {fmtDecimal(detalleActivo.kda, 2)}
            </p>
          </div>
        </div>
      </div>
    );
  } else if (enDetalle && tipo === "ladron_kills") {
    const slug = detalleActivo.amigos?.[0] ?? "";
    const amigo = porSlug.get(slug);
    const nombre = nombreAmigo(porSlug, slug);
    cabeceraTitulo = (
      <div>
        <button
          ref={refBotonVolver}
          type="button"
          onClick={volverAlListado}
          className="group mb-3 inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-sapo/50 bg-sapo/15 px-3 py-1.5 text-xs font-semibold text-sapo shadow-sm transition-all hover:border-sapo hover:bg-sapo/25 active:scale-[0.98] focus-visible:ring-2 focus-visible:ring-sapo focus-visible:outline-none"
        >
          <span aria-hidden="true" className="transition-transform group-hover:-translate-x-0.5">
            ←
          </span>
          <span>Volver al ranking</span>
        </button>
        <div className="flex items-center gap-3">
          <ImagenDD
            src={urlIconoPerfil(ddragon, amigo?.perfil?.icono)}
            alt={`Ícono de ${amigo?.riot_id ?? nombre}`}
            respaldo={amigo?.riot_id ?? nombre}
            tamaño={40}
            redonda
          />
          <div className="min-w-0">
            <h2 id={idTitulo} className="titulo-seccion text-lg break-words">
              {nombre} · Top {detalleActivo.campeones_ks?.length ?? 0} campeones KS ({anio})
            </h2>
            <p className="cifras mt-0.5 text-xs text-texto-suave">
              <span className="font-semibold text-derrota">
                {fmtEntero.format(detalleActivo.danio_por_kill)} daño/kill
              </span>{" "}
              · {fmtEntero.format(detalleActivo.asesinatos)} kills · {detalleActivo.partidas}{" "}
              partidas
            </p>
            <p className="mt-1 text-[11px] text-texto-suave/80">
              Campeones con los que promedia menos daño por kill (mínimo 5 partidas, o 3 de respaldo).
            </p>
          </div>
        </div>
      </div>
    );
  } else {
    cabeceraTitulo = (
      <>
        <h2 id={idTitulo} className="titulo-seccion text-lg break-words">
          {titulo}
        </h2>
        <p className="mt-1 text-xs break-words text-texto-suave">{subtitulo}</p>
      </>
    );
  }

  return (
    <Dialogo
      idTitulo={idTitulo}
      onCerrar={onCerrar}
      anchoMax={soportaDetalle ? "max-w-xl" : "max-w-lg"}
      titulo={cabeceraTitulo}
    >
      {enDetalle ? (
        tipo === "ladron_kills" ? (
          <VistaCampeonesKs jugadorItem={detalleActivo} porSlug={porSlug} ddragon={ddragon} />
        ) : (
          <VistaPartidasCampeon campeonItem={detalleActivo} porSlug={porSlug} ddragon={ddragon} />
        )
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
              const maxDanioPorKill = lista[lista.length - 1]?.danio_por_kill ?? 0;
              const claveItem =
                tipo === "campeon_maldito"
                  ? `champ-${item.campeon_id}`
                  : `amigo-${item.amigos?.[0] ?? idx}`;
              const esMaldito = tipo === "campeon_maldito";
              const clicable =
                tipo === "campeon_maldito"
                  ? (item.partidas_detalle ?? []).length > 0
                  : tipo === "ladron_kills"
                    ? (item.campeones_ks ?? []).length > 0
                    : false;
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
                  maxDanioPorKill={maxDanioPorKill}
                  porSlug={porSlug}
                  ddragon={ddragon}
                  clickable={clicable}
                />
              );

              return (
                <li key={claveItem} data-primero={primero ? "" : undefined}>
                  {clicable ? (
                    <button
                      ref={(el) => {
                        refsFilas.current[claveItem] = el;
                      }}
                      type="button"
                      onClick={() => {
                        claveDetalleRef.current = claveItem;
                        setDetalleActivo(item);
                      }}
                      className={`group/fila ${estiloBase} cursor-pointer text-left transition-all duration-150 hover:-translate-y-0.5 hover:border-sapo/80 hover:bg-superficie-alta/70 hover:shadow-[0_6px_18px_-8px_color-mix(in_srgb,var(--color-sapo)_35%,transparent)] active:translate-y-0 motion-reduce:hover:translate-y-0 focus-visible:ring-2 focus-visible:ring-sapo focus-visible:outline-none`}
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
