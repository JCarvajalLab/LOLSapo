import { urlIconoPerfil } from "../logica/ddragon.js";
import { fechaCompleta, haceCuanto } from "../logica/formato.js";
import { ImagenDD } from "./ImagenDD.jsx";
import { TituloSeccion } from "./TituloSeccion.jsx";

function ultimaConexionDe(amigo) {
  if (typeof amigo?.ultima_conexion === "number" && Number.isFinite(amigo.ultima_conexion)) {
    return amigo.ultima_conexion;
  }
  const ultimaPartida = amigo?.partidas?.[0]?.fecha;
  return typeof ultimaPartida === "number" && Number.isFinite(ultimaPartida) ? ultimaPartida : null;
}

/**
 * Lista de conexión del grupo: punto verde si está jugando (incluido ARAM Caos),
 * punto rojo cuando está sin conexión junto a la fecha y hora de su última partida.
 */
export function SeccionConexion({ amigos, ddragon, ahora, onElegirAmigo, compacto = false }) {
  if (!Array.isArray(amigos) || amigos.length === 0) return null;

  const ordenados = [...amigos]
    .map((amigo) => ({
      amigo,
      conectado: Boolean(amigo.jugando),
      ultimaMs: amigo.jugando ? ahora : ultimaConexionDe(amigo),
    }))
    .sort((a, b) => {
      if (a.conectado !== b.conectado) return a.conectado ? -1 : 1;
      return (b.ultimaMs ?? 0) - (a.ultimaMs ?? 0);
    });

  const conectados = ordenados.filter((x) => x.conectado).length;

  return (
    <section aria-labelledby="titulo-conexion">
      <TituloSeccion id="titulo-conexion">
        Estado de conexión
        <span className="cifras text-sm font-normal text-texto-suave">
          ({conectados}/{ordenados.length} en línea)
        </span>
      </TituloSeccion>

      <div className="losa rounded-lg border p-2.5 sm:p-3">
        <ul
          className={
            compacto
              ? "flex flex-col gap-2"
              : "grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-5"
          }
          aria-label="Lista de conexión de amigos"
        >
          {ordenados.map(({ amigo, conectado, ultimaMs }) => {
            const nombre = amigo.nombre || amigo.riot_id?.split("#")[0] || amigo.slug;
            const relativo = ultimaMs ? haceCuanto(ultimaMs, ahora) : null;
            const exacta = ultimaMs ? fechaCompleta(ultimaMs) : null;
            const modo = amigo.jugando?.modo || "En partida";

            return (
              <li key={amigo.slug} className="min-w-0">
                <button
                  type="button"
                  onClick={() => onElegirAmigo?.(amigo.slug)}
                  aria-label={`Estado de conexión de ${nombre}: ${conectado ? `Conectado, jugando ${modo}` : "Sin conexión"}`}
                  className={`flex w-full items-center gap-2.5 rounded-md border px-2.5 py-2 text-left transition-colors ${
                    conectado
                      ? "border-emerald-500/40 bg-emerald-950/20 hover:border-emerald-400/60"
                      : "border-borde bg-fondo/60 hover:border-texto-suave/50 hover:bg-superficie-alta/40"
                  }`}
                  title={exacta ? `Última conexión: ${exacta}` : undefined}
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
                        conectado ? "bg-emerald-500" : "bg-red-500"
                      }`}
                    />
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-1.5">
                      <span className="truncate text-sm font-semibold text-texto">{nombre}</span>
                      <span
                        data-estado-conexion={conectado ? "conectado" : "desconectado"}
                        className={`shrink-0 text-[11px] font-medium ${
                          conectado ? "text-emerald-400" : "text-red-400"
                        }`}
                      >
                        {conectado ? "Conectado" : "Sin conexión"}
                      </span>
                    </div>
                    <p className="truncate text-xs text-texto-suave">
                      {conectado ? (
                        <span className="text-emerald-300/90">Jugando {modo}</span>
                      ) : ultimaMs ? (
                        <>
                          <span>Última: {relativo}</span>
                          {!compacto && exacta && (
                            <span className="hidden xl:inline"> · {exacta}</span>
                          )}
                        </>
                      ) : (
                        "Sin actividad registrada"
                      )}
                    </p>
                  </div>
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
