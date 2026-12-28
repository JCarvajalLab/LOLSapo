import { useEffect, useState } from "react";
import { antiguedadDatos } from "../logica/antiguedad.js";
import { nombreCampeon, urlCampeon, urlIconoPerfil } from "../logica/ddragon.js";
import { esNumero, fechaCompleta, haceCuanto } from "../logica/formato.js";
import { ImagenDD } from "./ImagenDD.jsx";
import { TituloSeccion } from "./TituloSeccion.jsx";

const DIA_MS = 24 * 3600 * 1000;
const SEMANA_MS = 7 * DIA_MS;
const MES_MS = 30 * DIA_MS;

function ultimaFechaDe(amigo) {
  const fechas = [amigo?.ultima_conexion, amigo?.partidas?.[0]?.fecha].filter(
    (f) => esNumero(f) && f > 0,
  );
  return fechas.length > 0 ? Math.max(...fechas) : null;
}

/** Formatea segundos transcurridos en partida como MM:SS (o H:MM:SS). */
export function formatearCronometro(segundosTotales) {
  if (!esNumero(segundosTotales) || segundosTotales < 0) return null;
  const seg = Math.floor(segundosTotales);
  const horas = Math.floor(seg / 3600);
  const mins = Math.floor((seg % 3600) / 60);
  const secs = seg % 60;
  const mm = String(mins).padStart(2, "0");
  const ss = String(secs).padStart(2, "0");
  return horas > 0 ? `${horas}:${mm}:${ss}` : `${mm}:${ss}`;
}

function segundosEnPartida(jugando, actualizadoMs, ahoraMs) {
  if (!jugando || !esNumero(ahoraMs)) return null;
  if (esNumero(jugando.inicio) && jugando.inicio > 0) {
    return Math.max(0, Math.floor((ahoraMs - jugando.inicio) / 1000));
  }
  if (esNumero(jugando.duracion)) {
    const extra = esNumero(actualizadoMs) ? Math.max(0, ahoraMs - actualizadoMs) / 1000 : 0;
    return Math.max(0, Math.floor(jugando.duracion + extra));
  }
  return null;
}

/** Clasifica la inactividad en 4 tramos: <1d, 1-7d, 7-30d y >=30d. */
export function estadoInactividad(ultimaMs, ahoraMs) {
  if (!esNumero(ultimaMs) || !esNumero(ahoraMs)) {
    return {
      clave: "muerto",
      etiqueta: "Muerto (Dead)",
      textoClase: "text-texto-suave",
      puntoClase: "bg-zinc-500",
    };
  }
  const diff = Math.max(0, ahoraMs - ultimaMs);
  if (diff < DIA_MS) {
    return {
      clave: "inactivo",
      etiqueta: "Inactivo",
      textoClase: "text-amber-400",
      puntoClase: "bg-amber-400",
    };
  }
  if (diff < SEMANA_MS) {
    return {
      clave: "sin-conexion",
      etiqueta: "Sin conexión",
      textoClase: "text-orange-400",
      puntoClase: "bg-orange-400",
    };
  }
  if (diff < MES_MS) {
    return {
      clave: "desaparecido",
      etiqueta: "Desaparecido",
      textoClase: "text-red-400",
      puntoClase: "bg-red-500",
    };
  }
  return {
    clave: "muerto",
    etiqueta: "Muerto (Dead)",
    textoClase: "text-rose-400/90",
    puntoClase: "bg-zinc-500",
  };
}

function IconoEstado({ clave }) {
  const props = {
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 2,
    strokeLinecap: "round",
    strokeLinejoin: "round",
    className: "size-3 shrink-0",
    "aria-hidden": "true",
  };

  if (clave === "conectado") {
    return (
      <svg {...props}>
        <circle cx="12" cy="12" r="3" fill="currentColor" stroke="none" />
        <path d="M16.24 7.76a6 6 0 0 1 0 8.48" />
        <path d="M7.76 16.24a6 6 0 0 1 0-8.48" />
      </svg>
    );
  }
  if (clave === "inactivo") {
    return (
      <svg {...props}>
        <circle cx="12" cy="12" r="9" />
        <path d="M12 7v5l3 2" />
      </svg>
    );
  }
  if (clave === "sin-conexion") {
    return (
      <svg {...props}>
        <path d="M2 2l20 20" />
        <path d="M8.5 16.5a5 5 0 0 1 7 0" />
        <path d="M5 13a10 10 0 0 1 5.17-2.69" />
        <path d="M13.83 10.31A10 10 0 0 1 19 13" />
      </svg>
    );
  }
  if (clave === "desaparecido") {
    return (
      <svg {...props}>
        <circle cx="12" cy="12" r="9" />
        <path d="M9.5 9a2.5 2.5 0 0 1 5 0c0 1.5-2.5 2-2.5 3.5" />
        <circle cx="12" cy="17" r="0.5" fill="currentColor" />
      </svg>
    );
  }
  return (
    <svg {...props}>
      <path d="M9 10h.01" />
      <path d="M15 10h.01" />
      <path d="M10 18v3" />
      <path d="M14 18v3" />
      <path d="M7 15a7 7 0 1 1 10 0v3H7v-3z" />
    </svg>
  );
}

function etiquetaResultadoLol(partida) {
  if (partida?.resultado === "remake") return { texto: "Remake", clase: "font-medium text-remake" };
  const esVictoria = partida?.resultado
    ? partida.resultado === "victoria"
    : Boolean(partida?.victoria);
  return esVictoria
    ? { texto: "Victoria", clase: "font-medium text-victoria" }
    : { texto: "Derrota", clase: "font-medium text-derrota" };
}

function detalleUltimaPartida(partida, juego, ultimaMs, ahora, ddragon) {
  if (!partida) return undefined;
  const hace = ultimaMs ? haceCuanto(ultimaMs, ahora) : null;
  if (juego === "lol-en-vivo") {
    const campeon = partida.campeon_id ? nombreCampeon(ddragon, partida.campeon_id) : null;
    const partes = [
      "Última partida vista en vivo",
      partida.modo,
      campeon,
      hace,
      "(Riot no entrega resultado de este modo)",
    ].filter(Boolean);
    return partes.join(" · ");
  }
  const durMin = esNumero(partida.duracion) ? `${Math.round(partida.duracion / 60)} min` : null;
  if (juego === "tft") {
    const partes = [
      `TFT #${partida.puesto}`,
      partida.modo,
      esNumero(partida.nivel) && partida.nivel > 0 ? `Nivel ${partida.nivel}` : null,
      esNumero(partida.ronda) && partida.ronda > 0 ? `Ronda ${partida.ronda}` : null,
      durMin,
      hace,
    ].filter(Boolean);
    return partes.join(" · ");
  }
  const campeon =
    partida.campeon_id || partida.campeon
      ? nombreCampeon(ddragon, partida.campeon_id, partida.campeon)
      : null;
  const kda =
    esNumero(partida.asesinatos) && esNumero(partida.muertes) && esNumero(partida.asistencias)
      ? `${partida.asesinatos}/${partida.muertes}/${partida.asistencias}`
      : null;
  const partes = [
    etiquetaResultadoLol(partida).texto,
    partida.modo,
    campeon,
    kda ? `KDA ${kda}` : null,
    durMin,
    hace,
  ].filter(Boolean);
  return partes.join(" · ");
}

function detalleEnVivo(jugando, juego, campeonNombre, cronometro, grupo) {
  const partes = [
    juego === "tft" ? "Jugando TFT" : "Jugando",
    jugando?.modo || "En partida",
    campeonNombre,
    cronometro,
    grupo >= 2 ? `En grupo (${grupo})` : null,
  ].filter(Boolean);
  return partes.join(" · ");
}

function contarGrupoEnVivo(enVivo, partidaId) {
  if (!Array.isArray(enVivo) || partidaId === null || partidaId === undefined) return 0;
  const encontrada = enVivo.find((p) => p?.id === partidaId);
  return Array.isArray(encontrada?.amigos) ? encontrada.amigos.length : 0;
}

function resolverActividad(
  amigo,
  amigoTft,
  enVivoLol,
  enVivoTft,
  actualizadoLolMs,
  actualizadoTftMs,
  ahora,
) {
  const lolCaduco = antiguedadDatos(actualizadoLolMs, ahora).nivel === "caduco";
  const tftCaduco = antiguedadDatos(actualizadoTftMs, ahora).nivel === "caduco";

  if (!lolCaduco && amigo.jugando) {
    return {
      conectado: true,
      juego: "lol",
      jugando: amigo.jugando,
      actualizadoJuegoMs: actualizadoLolMs,
      grupo: contarGrupoEnVivo(enVivoLol, amigo.jugando.partida_id),
      ultimaMs: ahora,
      ultimaPartida: null,
      juegoUltima: null,
    };
  }

  if (!tftCaduco && amigoTft?.jugando) {
    return {
      conectado: true,
      juego: "tft",
      jugando: amigoTft.jugando,
      actualizadoJuegoMs: actualizadoTftMs,
      grupo: contarGrupoEnVivo(enVivoTft, amigoTft.jugando.partida_id),
      ultimaMs: ahora,
      ultimaPartida: null,
      juegoUltima: null,
    };
  }

  const fechaLol = ultimaFechaDe(amigo);
  const fechaTft = ultimaFechaDe(amigoTft);
  const usaTft = fechaTft !== null && (fechaLol === null || fechaTft > fechaLol);
  const enVivoReciente =
    !usaTft &&
    amigo?.ultima_en_vivo &&
    esNumero(amigo.ultima_en_vivo.fecha) &&
    (!esNumero(amigo?.partidas?.[0]?.fecha) ||
      amigo.ultima_en_vivo.fecha > amigo.partidas[0].fecha)
      ? amigo.ultima_en_vivo
      : null;
  const ultimaPartida = usaTft
    ? (amigoTft?.partidas?.[0] ?? null)
    : (enVivoReciente ?? amigo?.partidas?.[0] ?? null);
  const esPartidaTft =
    usaTft ||
    (ultimaPartida !== null && !("resultado" in ultimaPartida) && !("victoria" in ultimaPartida) && esNumero(ultimaPartida.puesto));

  return {
    conectado: false,
    juego: null,
    jugando: null,
    actualizadoJuegoMs: null,
    grupo: 0,
    ultimaMs: usaTft ? fechaTft : fechaLol,
    ultimaPartida,
    juegoUltima: esPartidaTft
      ? "tft"
      : enVivoReciente
        ? "lol-en-vivo"
        : ultimaPartida || fechaLol !== null
          ? "lol"
          : null,
  };
}

/**
 * Lista de conexión unificada (LoL + TFT):
 * - Conectado: cronómetro incremental en vivo, campeón/modo y badge de grupo.
 * - Desconectado: escalado (<1d Inactivo, 1-7d Sin conexión, 7-30d Desaparecido, >=30d Muerto)
 *   junto al resumen corto de su última partida.
 */
export function SeccionConexion({
  amigos,
  amigosTft = null,
  enVivo = null,
  enVivoTft = null,
  actualizadoLolMs = null,
  actualizadoTftMs = null,
  ddragon,
  ahora,
  onElegirAmigo,
  compacto = false,
}) {
  const tftPorSlug = new Map((amigosTft ?? []).map((a) => [a.slug, a]));

  const items = Array.isArray(amigos)
    ? amigos
        .map((amigo) => ({
          amigo,
          ...resolverActividad(
            amigo,
            tftPorSlug.get(amigo.slug),
            enVivo,
            enVivoTft,
            actualizadoLolMs,
            actualizadoTftMs,
            ahora,
          ),
        }))
        .sort((a, b) => {
          if (a.conectado !== b.conectado) return a.conectado ? -1 : 1;
          return (b.ultimaMs ?? 0) - (a.ultimaMs ?? 0);
        })
    : [];

  const hayConectados = items.some((x) => x.conectado);
  const [tickMs, setTickMs] = useState(() => ahora ?? Date.now());

  useEffect(() => {
    if (!hayConectados) return undefined;
    const id = setInterval(() => setTickMs(Date.now()), 1000);
    return () => clearInterval(id);
  }, [hayConectados]);

  if (items.length === 0) return null;

  const conectados = items.filter((x) => x.conectado).length;

  return (
    <section aria-labelledby="titulo-conexion">
      <TituloSeccion id="titulo-conexion">
        Estado de conexión
        <span className="cifras text-sm font-normal text-texto-suave">
          ({conectados}/{items.length} en línea)
        </span>
      </TituloSeccion>

      <ul
        className={
          compacto
            ? "flex flex-col gap-2"
            : "grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-5"
        }
        aria-label="Lista de conexión de amigos"
      >
        {items.map((item) => {
          const { amigo, conectado, juego, jugando, actualizadoJuegoMs, grupo, ultimaMs, ultimaPartida, juegoUltima } =
            item;
          const nombre = amigo.nombre || amigo.riot_id?.split("#")[0] || amigo.slug;
          const modo = jugando?.modo || "En partida";

          const viejo =
            conectado && antiguedadDatos(actualizadoJuegoMs, tickMs).nivel === "viejo";
          const relojVivo = viejo ? actualizadoJuegoMs : tickMs;
          const cronometro = conectado
            ? formatearCronometro(segundosEnPartida(jugando, actualizadoJuegoMs, relojVivo))
            : null;

          const estadoDesc = conectado ? null : estadoInactividad(ultimaMs, ahora);
          const exacta = !conectado && ultimaMs ? fechaCompleta(ultimaMs) : null;

          const campeonVivoNombre =
            conectado && juego === "lol" && jugando?.campeon_id
              ? nombreCampeon(ddragon, jugando.campeon_id)
              : null;
          const campeonVivoUrl =
            conectado && juego === "lol" && jugando?.campeon_id
              ? urlCampeon(ddragon, jugando.campeon_id)
              : null;

          const campeonUltimaUrl =
            !conectado &&
            (juegoUltima === "lol" || juegoUltima === "lol-en-vivo") &&
            ultimaPartida?.campeon_id
              ? urlCampeon(ddragon, ultimaPartida.campeon_id, ultimaPartida.campeon)
              : null;

          const ariaEstado = conectado
            ? `Conectado, jugando ${juego === "tft" ? `TFT ${modo}` : modo}`
            : estadoDesc.etiqueta;

          const tooltipEstado = conectado
            ? detalleEnVivo(jugando, juego, campeonVivoNombre, cronometro, grupo)
            : exacta
              ? `Última conexión: ${exacta}`
              : "Sin actividad registrada";
          const tooltipUltimaPartida = !conectado
            ? detalleUltimaPartida(ultimaPartida, juegoUltima, ultimaMs, ahora, ddragon)
            : undefined;

          return (
            <li key={amigo.slug} className="min-w-0">
              <button
                type="button"
                onClick={() => onElegirAmigo?.(amigo.slug)}
                aria-label={`Estado de conexión de ${nombre}: ${ariaEstado}`}
                className={`flex h-full w-full cursor-pointer items-center gap-2.5 rounded-xl border px-3 py-2.5 text-left transition-colors ${
                  conectado
                    ? "border-green-500/45 bg-green-950/25 hover:border-green-400/65"
                    : "border-sapo/35 bg-fondo/60 hover:border-sapo/60 hover:bg-superficie/45"
                }`}
                title={conectado ? tooltipEstado : undefined}
              >
                <div className="relative shrink-0">
                  <ImagenDD
                    src={urlIconoPerfil(ddragon, amigo.perfil?.icono)}
                    alt=""
                    respaldo={amigo.riot_id}
                    tamaño={32}
                    redonda
                  />
                  <span
                    aria-hidden="true"
                    className={`absolute -right-0.5 -bottom-0.5 size-3 rounded-full border-2 border-superficie ${
                      conectado
                    ? "bg-green-500 shadow-[0_0_8px_rgb(34_197_94/0.6)]"
                    : estadoDesc.puntoClase
                    }`}
                  />
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-1.5">
                    <span className="truncate text-sm font-semibold text-texto">{nombre}</span>
                    <span
                      data-estado-conexion={conectado ? "conectado" : estadoDesc.clave}
                      title={!conectado ? tooltipEstado : undefined}
                      className={`inline-flex shrink-0 items-center gap-1 text-[11px] font-medium ${
                        conectado ? "text-green-400" : estadoDesc.textoClase
                      }`}
                    >
                      <IconoEstado clave={conectado ? "conectado" : estadoDesc.clave} />
                      {conectado ? "Conectado" : estadoDesc.etiqueta}
                    </span>
                  </div>

                  {conectado ? (
                    <div className="mt-0.5 space-y-0.5 text-xs">
                      <div className="flex items-center justify-between gap-1.5">
                        <span className="flex min-w-0 items-center gap-1 text-emerald-300/95">
                          {campeonVivoUrl && (
                            <img
                              src={campeonVivoUrl}
                              alt=""
                              className="size-3.5 shrink-0 rounded-sm object-cover"
                            />
                          )}
                          {juego === "tft" && (
                            <span className="rounded bg-green-500/20 px-1 py-px text-[10px] font-semibold text-green-300">
                              TFT
                            </span>
                          )}
                          <span className="truncate">
                            {campeonVivoNombre ? `${campeonVivoNombre} · ${modo}` : modo}
                          </span>
                        </span>
                        {cronometro && (
                          <span
                            data-cronometro="true"
                            className="cifras shrink-0 font-medium text-emerald-300"
                          >
                            {cronometro}
                          </span>
                        )}
                      </div>
                      {grupo >= 2 && (
                        <p className="text-[11px] text-emerald-400/80">
                          En grupo ({grupo})
                        </p>
                      )}
                    </div>
                  ) : (
                    <div className="mt-0.5 text-xs text-texto-suave">
                      {ultimaPartida ? (
                        <p
                          className="flex items-center gap-1 truncate text-[11px]"
                          title={tooltipUltimaPartida}
                        >
                          {campeonUltimaUrl && (
                            <img
                              src={campeonUltimaUrl}
                              alt=""
                              className="size-3.5 shrink-0 rounded-sm object-cover"
                            />
                          )}
                          {juegoUltima === "tft" ? (
                            <>
                              <span
                                className={
                                  ultimaPartida.puesto <= 4
                                    ? "font-medium text-victoria"
                                    : "font-medium text-derrota"
                                }
                              >
                                TFT #{ultimaPartida.puesto}
                              </span>
                              <span className="truncate">· {ultimaPartida.modo}</span>
                            </>
                          ) : juegoUltima === "lol-en-vivo" ? (
                            <>
                              <span className="text-texto-suave">Última:</span>
                              <span className="font-medium text-texto">
                                {ultimaPartida.campeon_id
                                  ? nombreCampeon(ddragon, ultimaPartida.campeon_id)
                                  : "Partida"}
                              </span>
                              <span className="truncate">· {ultimaPartida.modo}</span>
                            </>
                          ) : (
                            <>
                              <span className={etiquetaResultadoLol(ultimaPartida).clase}>
                                {etiquetaResultadoLol(ultimaPartida).texto}
                              </span>
                              <span className="truncate">· {ultimaPartida.modo}</span>
                            </>
                          )}
                        </p>
                      ) : (
                        <p className="truncate text-[11px]">Sin actividad registrada</p>
                      )}
                    </div>
                  )}
                </div>
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
