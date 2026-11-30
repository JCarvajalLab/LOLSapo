import { nombreCampeon, urlCampeon, urlIconoPerfil } from "../logica/ddragon.js";
import { Dialogo } from "./Dialogo.jsx";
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

function FilaCampeonMaldito({ item, primero, porSlug, ddragon }) {
  const campeon = nombreCampeon(ddragon, item.campeon_id, item.campeon);
  const nombres = (item.amigos ?? []).slice(0, 3).map((s) => nombreAmigo(porSlug, s));

  return (
    <div className="flex min-w-0 flex-1 flex-col gap-1.5 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex min-w-0 items-center gap-2.5">
        <ImagenDD
          src={urlCampeon(ddragon, item.campeon_id, item.campeon)}
          alt={campeon}
          respaldo={campeon}
          tamaño={34}
          className="shrink-0 rounded-md border border-borde/70"
        />
        <div className="min-w-0">
          <p className="truncate font-semibold text-texto">{campeon}</p>
          {nombres.length > 0 && (
            <p className="truncate text-xs text-texto-suave">Jugado por {nombres.join(", ")}</p>
          )}
        </div>
      </div>

      <div className="cifras flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5 sm:justify-end">
        <span
          className={`marcador text-xl leading-none ${
            primero ? "text-derrota" : "text-derrota/85"
          }`}
        >
          {fmtDecimal(item.winrate, 1)}% WR
        </span>
        <span className="text-xs text-texto-suave">
          {item.victorias}V – {item.derrotas}D ({item.partidas}) · KDA {fmtDecimal(item.kda, 2)}
        </span>
      </div>
    </div>
  );
}

function FilaModoPve({ item, porSlug, ddragon }) {
  const slug = item.amigos?.[0] ?? "";
  const amigo = porSlug.get(slug);
  const nombre = nombreAmigo(porSlug, slug);
  const ancho = Math.max(4, Math.min(100, item.kp_promedio ?? 0));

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
        </div>
        <span className="marcador cifras shrink-0 text-xl leading-none text-sapo">
          {fmtDecimal(item.kp_promedio, 1)}% KP
        </span>
      </div>

      <div className="h-1.5 overflow-hidden rounded-full border border-borde/40 bg-superficie-alta">
        <div className="h-full rounded-full bg-sapo/80" style={{ width: `${ancho}%` }} />
      </div>

      <p className="cifras text-xs text-texto-suave">
        {fmtDecimal(item.cs_min, 1)} CS/min · {item.partidas} partidas
      </p>
    </div>
  );
}

function FilaLadronKills({ item, porSlug, ddragon }) {
  const slug = item.amigos?.[0] ?? "";
  const amigo = porSlug.get(slug);
  const nombre = nombreAmigo(porSlug, slug);

  return (
    <div className="flex min-w-0 flex-1 flex-col gap-1.5 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex min-w-0 items-center gap-2">
        <ImagenDD
          src={urlIconoPerfil(ddragon, amigo?.perfil?.icono)}
          alt={`Ícono de ${amigo?.riot_id ?? nombre}`}
          respaldo={amigo?.riot_id ?? nombre}
          tamaño={26}
          redonda
        />
        <div className="min-w-0">
          <p className="truncate font-semibold text-texto">{nombre}</p>
          <p className="cifras text-xs text-texto-suave">
            {fmtEntero.format(item.asesinatos)} kills · {fmtEntero.format(item.danio_promedio)} daño
            prom. ({item.partidas})
          </p>
        </div>
      </div>

      <span className="cifras shrink-0 text-right">
        <span className="marcador text-xl leading-none text-sapo">
          {fmtEntero.format(item.danio_por_kill)}
        </span>{" "}
        <span className="text-xs text-texto-suave">daño/kill</span>
      </span>
    </div>
  );
}

function descripcionModal(tipo, anio, cantidad) {
  if (tipo === "campeon_maldito") {
    return {
      titulo: `Top ${cantidad} · Campeones malditos de ${anio}`,
      subtitulo:
        "Campeones en grupo con menor winrate del año (mínimo 5 partidas, o 3 de respaldo).",
    };
  }
  if (tipo === "modo_pve") {
    return {
      titulo: `Ranking · Modo PvE de ${anio}`,
      subtitulo:
        "Ordenado de menor a mayor participación en asesinatos (KP%) promedio con mínimo 5 partidas.",
    };
  }
  return {
    titulo: `Ranking · Ladrón de kills de ${anio}`,
    subtitulo:
      "Ordenado por menor daño promedio infligido por cada asesinato (mínimo 5 partidas y 10 kills).",
  };
}

/**
 * Modal de ranking para los premios anuales:
 * - «campeon_maldito»: Top 10 campeones con peor winrate del grupo.
 * - «modo_pve»: ranking de los integrantes de menor a mayor KP%.
 * - «ladron_kills»: ranking de los integrantes de menor a mayor daño por kill.
 */
export function ModalPremioAnual({ tipo, anio, lista = [], porSlug, ddragon, onCerrar }) {
  const idTitulo = `titulo-modal-premio-${tipo}`;
  const { titulo, subtitulo } = descripcionModal(tipo, anio, lista.length);

  return (
    <Dialogo
      idTitulo={idTitulo}
      onCerrar={onCerrar}
      titulo={
        <>
          <h2 id={idTitulo} className="titulo-seccion text-lg break-words">
            {titulo}
          </h2>
          <p className="mt-1 text-xs break-words text-texto-suave">{subtitulo}</p>
        </>
      }
    >
      {lista.length === 0 ? (
        <p className="rounded-md border border-dashed border-borde p-4 text-center text-xs text-texto-suave">
          No hay datos suficientes para mostrar en este ranking.
        </p>
      ) : (
        <ol className="cascada space-y-2">
          {lista.map((item, idx) => {
            const primero = idx === 0;
            const claveItem =
              tipo === "campeon_maldito"
                ? `champ-${item.campeon_id}`
                : `amigo-${item.amigos?.[0] ?? idx}`;

            return (
              <li
                key={claveItem}
                data-primero={primero ? "" : undefined}
                className={`flex gap-2 rounded-md border p-2.5 sm:gap-3 ${
                  primero ? "border-sapo/60 bg-sapo-fondo" : "border-borde bg-fondo"
                }`}
              >
                <span
                  className={`marcador w-8 shrink-0 leading-none ${
                    primero ? "text-3xl text-sapo" : "pt-0.5 text-xl text-texto-suave"
                  }`}
                >
                  #{idx + 1}
                </span>

                {tipo === "campeon_maldito" ? (
                  <FilaCampeonMaldito
                    item={item}
                    primero={primero}
                    porSlug={porSlug}
                    ddragon={ddragon}
                  />
                ) : tipo === "modo_pve" ? (
                  <FilaModoPve item={item} porSlug={porSlug} ddragon={ddragon} />
                ) : (
                  <FilaLadronKills item={item} porSlug={porSlug} ddragon={ddragon} />
                )}
              </li>
            );
          })}
        </ol>
      )}
    </Dialogo>
  );
}
