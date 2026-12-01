import { useRef, useState } from "react";
import { useDetalleDestacado } from "../datos/useDetalleDestacado.js";
import { nombreCampeon, urlCampeon, urlIconoPerfil } from "../logica/ddragon.js";
import { ImagenDD } from "./ImagenDD.jsx";
import { ModalPremioAnual } from "./ModalPremioAnual.jsx";
import { ModalTopAnual } from "./ModalTopAnual.jsx";
import { PartidaDestacada, VentanaDetalleDestacado } from "./PartidaDestacada.jsx";
import { TituloSeccion } from "./TituloSeccion.jsx";

// 6 bloques en grilla 3x2:
// Arriba: Mejor jugador del año | Próxima estadística | Peor jugador del año
// Abajo:  Campeón maldito      | Modo PvE            | Ladrón de kills
const BLOQUES_ANUALES = [
  { tipo: "destacado", clave: "mejor_jugador_anio", titulo: "Mejor KDA del año", mejor: true },
  { tipo: "proximo", id: "proximo-1", titulo: "Próxima estadística" },
  { tipo: "destacado", clave: "peor_jugador_anio", titulo: "Peor KDA del año", mejor: false },
  {
    tipo: "campeon_maldito",
    clave: "campeon_maldito_anio",
    claveRanking: "ranking_campeones_malditos",
    titulo: "Campeón maldito",
  },
  {
    tipo: "modo_pve",
    clave: "modo_pve_anio",
    claveRanking: "ranking_modo_pve",
    titulo: "Modo PvE",
  },
  {
    tipo: "ladron_kills",
    clave: "ladron_kills_anio",
    claveRanking: "ranking_ladron_kills",
    titulo: "Ladrón de kills",
  },
];

const fmtEntero = new Intl.NumberFormat("es-CL");

function fmtDecimal(num, decimales = 1) {
  if (typeof num !== "number" || !Number.isFinite(num)) return "—";
  return num.toFixed(decimales).replace(".", ",");
}

function nombreDeAmigo(porSlug, slug) {
  const amigo = porSlug.get(slug);
  return amigo?.nombre || amigo?.riot_id?.split("#")[0] || slug;
}

function CabeceraAmigoAnual({ amigo, nombre, ddragon }) {
  return (
    <div className="flex items-center gap-2">
      <ImagenDD
        src={urlIconoPerfil(ddragon, amigo?.perfil?.icono)}
        alt={`Ícono de ${amigo?.riot_id ?? nombre}`}
        respaldo={amigo?.riot_id ?? nombre}
        tamaño={28}
        redonda
      />
      <span className="truncate font-semibold text-texto">{nombre}</span>
    </div>
  );
}

function CuerpoPremioAnual({ bloque, dato, porSlug, ddragon }) {
  if (bloque.tipo === "campeon_maldito") {
    const campeon = nombreCampeon(ddragon, dato.campeon_id, dato.campeon);
    const nombres = (dato.amigos ?? []).slice(0, 3).map((s) => nombreDeAmigo(porSlug, s));
    return (
      <>
        <div className="flex items-center gap-2.5">
          <ImagenDD
            src={urlCampeon(ddragon, dato.campeon_id, dato.campeon)}
            alt={campeon}
            respaldo={campeon}
            tamaño={32}
            className="rounded-md border border-borde/70"
          />
          <span className="truncate font-semibold text-texto">{campeon}</span>
        </div>

        <div>
          <p className="flex items-baseline gap-2">
            <span className="marcador cifras text-3xl leading-none text-derrota">
              {fmtDecimal(dato.winrate, 1)}%
            </span>
            <span className="cifras text-xs text-texto-suave">
              {dato.victorias}V – {dato.derrotas}D ({dato.partidas} partidas) · KDA{" "}
              {fmtDecimal(dato.kda, 2)}
            </span>
          </p>
          {nombres.length > 0 && (
            <p className="mt-1 truncate text-xs text-texto-suave/85">
              Jugado por {nombres.join(", ")}
            </p>
          )}
        </div>
      </>
    );
  }

  const slug = dato.amigos?.[0];
  const amigo = slug ? porSlug.get(slug) ?? { slug, riot_id: slug } : null;
  const nombre = slug ? nombreDeAmigo(porSlug, slug) : "—";

  if (bloque.tipo === "modo_pve") {
    const ausencia = Math.max(0, 100 - (dato.kp_promedio ?? 0));
    return (
      <>
        <CabeceraAmigoAnual amigo={amigo} nombre={nombre} ddragon={ddragon} />
        <div>
          <p className="flex items-baseline gap-2">
            <span className="marcador cifras text-3xl leading-none text-sapo">
              {fmtDecimal(dato.kp_promedio, 1)}%
            </span>
            <span className="text-xs text-texto-suave">en peleas (KP)</span>
          </p>
          <p className="cifras mt-1 text-xs text-texto-suave/85">
            Ausente en {fmtDecimal(ausencia, 1)}% de kills · {fmtDecimal(dato.cs_min, 1)} CS/min ·{" "}
            {dato.partidas} partidas
          </p>
        </div>
      </>
    );
  }

  return (
    <>
      <CabeceraAmigoAnual amigo={amigo} nombre={nombre} ddragon={ddragon} />
      <div>
        <p className="flex items-baseline gap-2">
          <span className="marcador cifras text-3xl leading-none text-sapo">
            {fmtEntero.format(dato.danio_por_kill)}
          </span>
          <span className="text-xs text-texto-suave">daño por kill</span>
        </p>
        <p className="cifras mt-1 text-xs text-texto-suave/85">
          {fmtEntero.format(dato.asesinatos)} kills · {fmtEntero.format(dato.danio_promedio)} daño
          prom. · {dato.partidas} partidas
        </p>
      </div>
    </>
  );
}

function TarjetaPremioAnual({
  bloque,
  dato,
  ranking = [],
  anioActivo,
  porSlug,
  ddragon,
  onAbrir,
  refBoton,
}) {
  const etiquetas = {
    campeon_maldito: "Peor WR",
    modo_pve: "Menor KP%",
    ladron_kills: "KS profesional",
  };
  const vacios = {
    campeon_maldito: `Se necesitan al menos 3 partidas con un campeón en equipo en ${anioActivo}.`,
    modo_pve: `Se necesitan al menos 5 partidas en equipo con KP% en ${anioActivo}.`,
    ladron_kills: `Se necesitan al menos 5 partidas y 10 kills en equipo en ${anioActivo}.`,
  };

  if (!dato) {
    return (
      <article
        data-anual={bloque.clave}
        className="flex h-full flex-col justify-between gap-2.5 rounded-lg border border-dashed border-borde bg-transparent p-3 sm:p-4"
      >
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm leading-5 text-texto-suave">{bloque.titulo}</h3>
          <span className="rounded-full border border-borde px-2 py-0.5 text-[11px] text-texto-suave">
            {etiquetas[bloque.tipo]}
          </span>
        </div>
        <p className="text-xs text-texto-suave">{vacios[bloque.tipo]}</p>
      </article>
    );
  }

  const clicable = ranking.length > 0;
  const etiquetaAccion =
    bloque.tipo === "campeon_maldito" ? `Top ${ranking.length} ›` : "Ranking ›";
  const filo = bloque.tipo === "campeon_maldito" ? "filo-derrota" : "";

  return (
    <article
      data-anual={bloque.clave}
      className={`group relative losa ${filo} flex h-full flex-col justify-between gap-2.5 rounded-lg border p-3 sm:p-4`}
    >
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-sm leading-5 text-texto-suave">{bloque.titulo}</h3>
        <span
          aria-hidden="true"
          className={`shrink-0 rounded-full border border-borde px-2 py-0.5 text-xs whitespace-nowrap text-texto-suave ${
            clicable ? "group-hover:border-sapo/60 group-hover:text-sapo" : "text-[11px]"
          }`}
        >
          {clicable ? etiquetaAccion : etiquetas[bloque.tipo]}
        </span>
      </div>

      <CuerpoPremioAnual bloque={bloque} dato={dato} porSlug={porSlug} ddragon={ddragon} />

      {clicable && (
        <button
          ref={refBoton}
          type="button"
          onClick={onAbrir}
          aria-label={`Ver ranking anual: ${bloque.titulo}`}
          className="absolute -inset-px cursor-pointer rounded-lg border border-transparent hover:border-sapo/60"
        />
      )}
    </article>
  );
}

/**
 * Sección de Estadísticas Anuales (arriba de Estadísticas Generales).
 * Permite cambiar de año cuando comienza un nuevo año calendario (ej. ver 2026 desde el 1 de enero de 2027).
 */
export function SeccionDestacadosAnual({ destacados, amigos, ddragon, ahora }) {
  const anual = destacados?.anual;
  const mapaAnios = anual?.anios;
  const aniosDisponibles = mapaAnios
    ? Object.keys(mapaAnios).sort((a, b) => Number(b) - Number(a))
    : [];

  const [anioSeleccionado, setAnioSeleccionado] = useState(
    () => (anual?.anio_actual ? String(anual.anio_actual) : aniosDisponibles[0] ?? ""),
  );
  const [abierta, setAbierta] = useState(null);
  const [premioAbierto, setPremioAbierto] = useState(null);
  const botones = useRef({});
  const { detalle, sinDetalle, abrirDetalle, cerrarDetalle } = useDetalleDestacado(amigos);

  if (!anual || aniosDisponibles.length === 0) return null;

  const anioActivo = mapaAnios[anioSeleccionado] ? anioSeleccionado : aniosDisponibles[0];
  const datosAnio = mapaAnios[anioActivo];
  if (!datosAnio) return null;

  const porSlug = new Map((amigos ?? []).map((a) => [a.slug, a]));
  const nota = `Partidas en equipo (2 o más del grupo) de Normal y Ranked del año ${anioActivo}${datosAnio.cerrado ? " (año cerrado)" : ""}`;

  const cerrarModal = () => {
    const clave = abierta;
    setAbierta(null);
    botones.current[clave]?.focus();
  };

  const cerrarPremioModal = () => {
    const clave = premioAbierto?.clave;
    setPremioAbierto(null);
    if (clave) botones.current[clave]?.focus();
  };

  return (
    <section aria-labelledby="titulo-estadisticas-anuales" aria-describedby="nota-estadisticas-anuales">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <TituloSeccion id="titulo-estadisticas-anuales">
          Estadísticas anuales
          <span className="cifras text-sm font-normal text-texto-suave">({anioActivo})</span>
        </TituloSeccion>

        {aniosDisponibles.length > 1 && (
          <div role="group" aria-label="Elegir año" className="segmentos mb-3">
            {aniosDisponibles.map((anioStr) => {
              const activo = anioStr === anioActivo;
              return (
                <button
                  key={anioStr}
                  type="button"
                  aria-pressed={activo}
                  onClick={() => {
                    setAnioSeleccionado(anioStr);
                    setAbierta(null);
                    setPremioAbierto(null);
                  }}
                  className="segmento min-h-8 text-xs"
                >
                  {anioStr}
                </button>
              );
            })}
          </div>
        )}
      </div>

      <p id="nota-estadisticas-anuales" className="-mt-2 mb-3 text-xs break-words text-texto-suave">
        {nota}
      </p>

      <ul className="grid auto-rows-fr grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {BLOQUES_ANUALES.map((bloque) => {
          if (bloque.tipo === "proximo") {
            return (
              <li key={bloque.id} className="min-w-0">
                <article className="flex h-full min-h-36 flex-col justify-between rounded-lg border border-dashed border-borde bg-transparent p-3 sm:p-4">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm leading-5 text-texto-suave">{bloque.titulo}</h3>
                    <span className="rounded-full border border-borde px-2 py-0.5 text-[11px] text-texto-suave">
                      Próximamente
                    </span>
                  </div>
                  <p className="text-xs text-texto-suave/80">
                    Espacio reservado para futuras métricas anuales del grupo.
                  </p>
                </article>
              </li>
            );
          }

          if (bloque.tipo !== "destacado") {
            return (
              <li key={bloque.clave} className="min-w-0">
                <TarjetaPremioAnual
                  bloque={bloque}
                  dato={datosAnio[bloque.clave]}
                  ranking={datosAnio[bloque.claveRanking] ?? []}
                  anioActivo={anioActivo}
                  porSlug={porSlug}
                  ddragon={ddragon}
                  onAbrir={() => setPremioAbierto(bloque)}
                  refBoton={(el) => {
                    botones.current[bloque.clave] = el;
                  }}
                />
              </li>
            );
          }

          const tarjeta = datosAnio[bloque.clave];
          const topGlobal = datosAnio.tops_global?.[bloque.clave] ?? [];
          const clicable = Boolean(tarjeta && topGlobal.length > 0);
          const filo = bloque.mejor ? "filo-victoria" : "filo-derrota";
          const slug = tarjeta?.amigos?.[0];
          const amigo = slug ? porSlug.get(slug) ?? { slug, riot_id: slug } : null;

          return (
            <li key={bloque.clave} className="min-w-0">
              <article
                data-anual={bloque.clave}
                className={`group relative flex h-full flex-col gap-2.5 rounded-lg border p-3 sm:p-4 ${
                  tarjeta ? `losa ${filo}` : "border-dashed border-borde bg-transparent"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm leading-5 text-texto-suave">{bloque.titulo}</h3>
                  {clicable && (
                    <span
                      aria-hidden="true"
                      className="shrink-0 rounded-full border border-borde px-2 py-0.5 text-xs whitespace-nowrap text-texto-suave group-hover:border-sapo/60 group-hover:text-sapo"
                    >
                      Top 20 ›
                    </span>
                  )}
                </div>

                {tarjeta && amigo ? (
                  <>
                    <div className="flex items-center gap-2">
                      <ImagenDD
                        src={urlIconoPerfil(ddragon, amigo.perfil?.icono)}
                        alt={`Ícono de ${amigo.riot_id ?? slug}`}
                        respaldo={amigo.riot_id ?? slug}
                        tamaño={28}
                        redonda
                      />
                      <span className="truncate font-semibold text-texto">
                        {amigo.nombre || amigo.riot_id || slug}
                      </span>
                    </div>
                    <PartidaDestacada
                      t={tarjeta}
                      ddragon={ddragon}
                      ahora={ahora}
                      mejor={bloque.mejor}
                      onAbrirDetalle={abrirDetalle}
                    />
                  </>
                ) : (
                  <div className="flex flex-1 flex-col justify-center">
                    <p className="text-texto-suave">No existen partidas registradas en equipo en {anioActivo}</p>
                  </div>
                )}

                {clicable && (
                  <button
                    ref={(el) => {
                      botones.current[bloque.clave] = el;
                    }}
                    type="button"
                    onClick={() => setAbierta(bloque.clave)}
                    aria-label={`Ver top anual: ${bloque.titulo}`}
                    className="absolute -inset-px cursor-pointer rounded-lg border border-transparent hover:border-sapo/60"
                  />
                )}
              </article>
            </li>
          );
        })}
      </ul>

      {abierta && (
        <ModalTopAnual
          clave={abierta}
          anio={anioActivo}
          nota={nota}
          topGlobal={datosAnio.tops_global?.[abierta] ?? []}
          topsPorJugador={datosAnio.tops_por_jugador?.[abierta] ?? {}}
          amigos={amigos}
          porSlug={porSlug}
          ddragon={ddragon}
          ahora={ahora}
          onAbrirDetalle={abrirDetalle}
          onCerrar={cerrarModal}
        />
      )}

      <VentanaDetalleDestacado
        detalle={detalle}
        sinDetalle={sinDetalle}
        ddragon={ddragon}
        ahora={ahora}
        onCerrar={cerrarDetalle}
      />

      {premioAbierto && (
        <ModalPremioAnual
          tipo={premioAbierto.tipo}
          anio={anioActivo}
          lista={datosAnio[premioAbierto.claveRanking] ?? []}
          porSlug={porSlug}
          ddragon={ddragon}
          onCerrar={cerrarPremioModal}
        />
      )}
    </section>
  );
}
