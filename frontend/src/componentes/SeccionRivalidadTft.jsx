import { urlIconoPerfil } from "../logica/ddragon.js";
import { formatearPromedio } from "../logica/tft.js";
import { ImagenDD } from "./ImagenDD.jsx";
import { TituloSeccion } from "./TituloSeccion.jsx";

function datosAmigo(amigos, slug) {
  const amigo = (amigos || []).find((a) => a && a.slug === slug);
  return {
    nombre: amigo?.nombre || amigo?.riot_id?.split("#")[0] || slug,
    icono: amigo?.perfil?.icono ?? null,
  };
}

/**
 * Sección "Rivalidad en el lobby" (TFT): duelos cara a cara entre amigos del grupo
 * que coincidieron en la misma partida, con marcador, barra proporcional, promedios
 * y cuántas veces entraron juntos al Top 4.
 */
export function SeccionRivalidadTft({ rivalidad, amigos = [], ddragon }) {
  const duelos = Array.isArray(rivalidad?.duelos) ? rivalidad.duelos : [];
  if (!rivalidad || duelos.length === 0) return null;

  const totalLobbies = Number.isInteger(rivalidad.lobbies_compartidos)
    ? rivalidad.lobbies_compartidos
    : 0;

  return (
    <section aria-labelledby="titulo-tft-rivalidad" className="space-y-3">
      <div className="space-y-1">
        <TituloSeccion id="titulo-tft-rivalidad">
          <span>Rivalidad en el lobby</span>
          {totalLobbies > 0 && (
            <span className="cifras rounded-full border border-borde bg-superficie px-2 py-0.5 text-[11px] font-medium text-texto-suave">
              {totalLobbies} {totalLobbies === 1 ? "lobby compartido" : "lobbies compartidos"}
            </span>
          )}
        </TituloSeccion>
        <p className="text-xs text-texto-suave">
          Cuando coinciden 2 o más del grupo en la misma partida de TFT — quién quedó más arriba.
        </p>
      </div>

      <ul
        className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3"
        aria-label="Duelos cara a cara en TFT"
      >
        {duelos.map((d) => (
          <TarjetaDuelo
            key={`${d.a}-${d.b}`}
            duelo={d}
            amigoA={datosAmigo(amigos, d.a)}
            amigoB={datosAmigo(amigos, d.b)}
            ddragon={ddragon}
          />
        ))}
      </ul>
    </section>
  );
}

function TarjetaDuelo({ duelo, amigoA, amigoB, ddragon }) {
  const va = duelo.victorias_a ?? 0;
  const vb = duelo.victorias_b ?? 0;
  const empates = duelo.empates ?? 0;
  const partidas = duelo.partidas ?? va + vb + empates;
  const totalDecisivas = va + vb;
  const pctA = totalDecisivas > 0 ? Math.round((va / totalDecisivas) * 100) : 50;
  const pctB = 100 - pctA;

  const ganaA = va > vb;
  const ganaB = vb > va;

  return (
    <li className="flex flex-col gap-3 rounded-xl border border-borde bg-superficie p-4 transition-colors hover:border-sapo/35">
      {/* Fila superior: A · marcador · B */}
      <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <ImagenDD
            src={urlIconoPerfil(ddragon, amigoA.icono)}
            alt={`Ícono de ${amigoA.nombre}`}
            respaldo={amigoA.nombre}
            tamaño={28}
            redonda
          />
          <span
            className={`truncate text-sm ${ganaA ? "font-bold text-texto" : "font-medium text-texto-suave"}`}
            title={amigoA.nombre}
          >
            {amigoA.nombre}
          </span>
        </div>

        <div className="flex flex-col items-center px-1 text-center">
          <div className="cifras flex items-baseline gap-1 font-titulo text-lg leading-none font-bold">
            <span className={ganaA ? "text-sapo" : "text-texto-suave"}>{va}</span>
            <span className="text-xs font-normal text-texto-suave">-</span>
            <span className={ganaB ? "text-sapo" : "text-texto-suave"}>{vb}</span>
          </div>
          <span className="cifras mt-1 text-[10px] text-texto-suave whitespace-nowrap">
            {partidas} {partidas === 1 ? "lobby" : "lobbies"}
            {empates > 0 ? ` · ${empates} emp.` : ""}
          </span>
        </div>

        <div className="flex min-w-0 items-center justify-end gap-2">
          <span
            className={`truncate text-right text-sm ${ganaB ? "font-bold text-texto" : "font-medium text-texto-suave"}`}
            title={amigoB.nombre}
          >
            {amigoB.nombre}
          </span>
          <ImagenDD
            src={urlIconoPerfil(ddragon, amigoB.icono)}
            alt={`Ícono de ${amigoB.nombre}`}
            respaldo={amigoB.nombre}
            tamaño={28}
            redonda
          />
        </div>
      </div>

      {/* Barra proporcional A vs B */}
      <div
        className="flex h-2 w-full gap-0.5 overflow-hidden rounded-full bg-fondo"
        aria-hidden="true"
      >
        <div
          className={`h-full rounded-l-full transition-all ${ganaA ? "bg-sapo" : "bg-superficie-alta"}`}
          style={{ width: `${pctA}%` }}
        />
        <div
          className={`h-full rounded-r-full transition-all ${ganaB ? "bg-sapo" : "bg-superficie-alta"}`}
          style={{ width: `${pctB}%` }}
        />
      </div>

      {/* Fila inferior: promedios y Top 4 juntos */}
      <div className="flex items-center justify-between gap-2 text-[11px] text-texto-suave">
        <span className="cifras whitespace-nowrap">
          Prom.{" "}
          <span className={`font-semibold ${ganaA ? "text-texto" : "text-texto-suave"}`}>
            {formatearPromedio(duelo.promedio_a)}
          </span>
        </span>
        {duelo.top4_juntos > 0 ? (
          <span className="cifras rounded bg-sapo/10 px-1.5 py-0.5 text-[10px] font-medium text-sapo whitespace-nowrap">
            {duelo.top4_juntos}× Top 4 juntos
          </span>
        ) : (
          <span className="text-[10px] text-texto-suave/70">—</span>
        )}
        <span className="cifras whitespace-nowrap text-right">
          Prom.{" "}
          <span className={`font-semibold ${ganaB ? "text-texto" : "text-texto-suave"}`}>
            {formatearPromedio(duelo.promedio_b)}
          </span>
        </span>
      </div>
    </li>
  );
}
