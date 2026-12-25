import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { useAhora } from "./datos/useAhora.js";
import { useDatosLol } from "./datos/useDatosLol.js";
import { useDatosTft } from "./datos/useDatosTft.js";
import { isoAMs } from "./logica/formato.js";
import { rutaDeAmigo } from "./rutas/hash.js";
import { useAmigosAbiertos, useAmigosAbiertosLocal } from "./rutas/useAmigosAbiertos.js";
import { useJuego } from "./rutas/useJuego.js";
import { BarraRotacao } from "./componentes/BarraRotacao.jsx";
import { CursorGlow } from "./componentes/CursorGlow.jsx";
import { Encabezado } from "./componentes/Encabezado.jsx";
import { EsqueletoPagina } from "./componentes/Esqueleto.jsx";
import { ErrorCarga, EstadoVacio } from "./componentes/Estados.jsx";
import { FilaAmigo, idBotonAmigo } from "./componentes/FilaAmigo.jsx";
import { HeroDashboard } from "./componentes/HeroDashboard.jsx";
import { Ranking } from "./componentes/Ranking.jsx";
import { SeccionCampeones } from "./componentes/SeccionCampeones.jsx";
import { SeccionConexion } from "./componentes/SeccionConexion.jsx";
import { SeccionDestacadosAnual } from "./componentes/SeccionDestacadosAnual.jsx";
import { SeccionDestacadosHoy } from "./componentes/SeccionDestacadosHoy.jsx";
import { SeccionDestacadosMes } from "./componentes/SeccionDestacadosMes.jsx";
import { SeccionDestacadosSemana } from "./componentes/SeccionDestacadosSemana.jsx";
import { SeccionEnPartida } from "./componentes/SeccionEnPartida.jsx";
import { idPanelJuego, idPestana } from "./componentes/SelectorJuego.jsx";
import { TituloSeccion } from "./componentes/TituloSeccion.jsx";

const ModalCampeones = lazy(() =>
  import("./componentes/ModalCampeones.jsx").then((m) => ({ default: m.ModalCampeones })),
);
const ModalRecapJugador = lazy(() =>
  import("./componentes/ModalRecapJugador.jsx").then((m) => ({ default: m.ModalRecapJugador })),
);
const ModalRecords = lazy(() =>
  import("./componentes/ModalRecords.jsx").then((m) => ({ default: m.ModalRecords })),
);
const ModalRotacao = lazy(() =>
  import("./componentes/ModalRotacao.jsx").then((m) => ({ default: m.ModalRotacao })),
);
const ModalSinergia = lazy(() =>
  import("./componentes/ModalSinergia.jsx").then((m) => ({ default: m.ModalSinergia })),
);
const PaginaNoEncontrada = lazy(() =>
  import("./componentes/PaginaNoEncontrada.jsx").then((m) => ({ default: m.PaginaNoEncontrada })),
);
const VistaTft = lazy(() =>
  import("./componentes/VistaTft.jsx").then((m) => ({ default: m.VistaTft })),
);

export default function App({ fetchFn }) {
  const { datos, cargando, error } = useDatosLol(fetchFn);
  const ahora = useAhora();
  const amigosAbiertos = useAmigosAbiertos();
  const { juego, rutaValida, cambiar } = useJuego();
  // tft.json se carga siempre para unificar presencia en vivo y última actividad LoL+TFT.
  const tft = useDatosTft(fetchFn, true);
  const amigosAbiertosTft = useAmigosAbiertosLocal();
  const { limpiarEnfocar: limpiarEnfocarLol } = amigosAbiertos;
  const { limpiarEnfocar: limpiarEnfocarTft } = amigosAbiertosTft;
  const cambiarJuego = (nuevo) => {
    limpiarEnfocarLol();
    limpiarEnfocarTft();
    cambiar(nuevo);
  };
  // El encabezado muestra la antigüedad de los datos del juego que se mira.
  const actual = juego === "tft" ? tft : { datos, cargando, error };

  return (
    <div className="relative flex min-h-screen flex-col">
      <CursorGlow />
      <a
        href="#contenido"
        onClick={(e) => {
          e.preventDefault();
          document.getElementById("contenido")?.focus();
        }}
        className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-50 focus:rounded focus:bg-superficie focus:px-3 focus:py-2"
      >
        Saltar al contenido
      </a>
      <Encabezado
        actualizado={actual.datos?.actualizado}
        ahora={ahora}
        falloActualizar={Boolean(actual.error && actual.datos)}
        juego={juego}
        onCambiarJuego={cambiarJuego}
      />

      <main id="contenido" tabIndex={-1} aria-busy={actual.cargando} className="relative z-10 mx-auto w-full max-w-6xl min-h-[80vh] flex-1 px-4 pt-6 pb-12 focus:outline-none sm:pt-8">
        {!rutaValida ? (
          <Suspense fallback={null}>
            <PaginaNoEncontrada
              onVolverInicio={() => cambiarJuego("lol")}
              onIrTft={() => cambiarJuego("tft")}
            />
          </Suspense>
        ) : (
          <>
            <PanelJuego clave="lol" activo={juego === "lol"}>
              <VistaLol
                datos={datos}
                error={error}
                datosTft={tft.datos}
                ahora={ahora}
                {...amigosAbiertos}
              />
            </PanelJuego>
            <PanelJuego clave="tft" activo={juego === "tft"}>
              <Suspense fallback={<EsqueletoPagina etiqueta="Cargando datos de TFT…" />}>
                <VistaTft
                  datos={tft.datos}
                  datosLol={datos}
                  error={tft.error}
                  ahora={ahora}
                  {...amigosAbiertosTft}
                />
              </Suspense>
            </PanelJuego>
          </>
        )}
      </main>

      <footer className="relative z-10 border-t border-borde">
        <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-6 text-xs leading-relaxed text-texto-suave sm:flex-row sm:items-start sm:gap-6">
          <p aria-hidden="true" className="marcador shrink-0 text-base leading-none text-texto">
            LOL<span className="text-sapo">Sapo</span>
          </p>
          <p className="max-w-[72ch]">
            LOLSapo no está respaldado por Riot Games y no refleja las opiniones de Riot Games ni de nadie
            involucrado oficialmente en la producción o gestión de League of Legends. League of Legends y Riot Games
            son marcas registradas de Riot Games, Inc.
          </p>
        </div>
      </footer>

      <BotonSubir />
    </div>
  );
}

function BotonSubir() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const alScrollear = () => setVisible(window.scrollY > 420);
    alScrollear();
    window.addEventListener("scroll", alScrollear, { passive: true });
    return () => window.removeEventListener("scroll", alScrollear);
  }, []);

  if (!visible) return null;

  return (
    <button
      type="button"
      onClick={() => window.scrollTo?.({ top: 0, behavior: "smooth" })}
      aria-label="Volver arriba"
      className="fixed right-5 bottom-5 z-40 flex size-11 cursor-pointer items-center justify-center rounded-full bg-sapo text-lg font-bold text-black shadow-[0_8px_24px_rgb(0_212_170/0.35)] transition-[transform,filter] duration-150 hover:brightness-110 active:scale-95"
    >
      <span aria-hidden="true">↑</span>
    </button>
  );
}

/** Panel de una pestaña de juego. Solo se monta el contenido de la pestaña activa. */
function PanelJuego({ clave, activo, children }) {
  return (
    <div role="tabpanel" id={idPanelJuego(clave)} aria-labelledby={idPestana(clave)} hidden={!activo}>
      {activo && children}
    </div>
  );
}

/** Vista de League of Legends: la página principal. */
function VistaLol({ datos, error, datosTft, ahora, abiertos, alternar, abrir, enfocar }) {
  // Sinergia abierta: { slug, origen } (origen = enlace del ranking que recibe el foco al cerrar).
  const [sinergiaDe, setSinergiaDe] = useState(null);
  const [configModalCampeones, setConfigModalCampeones] = useState(null);
  const [configModalRecords, setConfigModalRecords] = useState(null);
  const [rotacaoAbierta, setRotacaoAbierta] = useState(false);
  const [recapDe, setRecapDe] = useState(null);
  const refBotonCampeones = useRef(null);
  const refBotonRecords = useRef(null);
  const refBotonRotacao = useRef(null);

  if (error && !datos) return <ErrorCarga error={error} />;
  if (!datos) {
    return (
      <div className="space-y-8 sm:space-y-10">
        <HeroDashboard datos={null} datosTft={datosTft} ahora={ahora} />
        <EsqueletoPagina />
      </div>
    );
  }

  const actualizadoMs = isoAMs(datos.actualizado);
  const amigoSinergia = sinergiaDe && datos.amigos.find((a) => a.slug === sinergiaDe.slug);

  const irAAmigo = (slug) => {
    abrir(slug);
    document.getElementById(idBotonAmigo(slug))?.focus({ preventScroll: true });
  };
  const abrirRecap = (slug) => {
    setRecapDe({ slug, origen: document.activeElement });
  };
  const cerrarRecap = () => {
    const origen = recapDe?.origen;
    setRecapDe(null);
    origen?.focus?.();
  };
  const amigoRecap = recapDe && datos.amigos.find((a) => a.slug === recapDe.slug);

  // Sin sinergia en el JSON (archivo viejo), el ranking abre las partidas como antes.
  const alElegirRanking = (slug, origen) => {
    if (datos.sinergia) setSinergiaDe({ slug, origen });
    else abrir(slug);
  };
  const cerrarSinergia = () => {
    setSinergiaDe(null);
    sinergiaDe?.origen?.focus();
  };
  const verPartidas = () => {
    const { slug } = sinergiaDe;
    setSinergiaDe(null);
    irAAmigo(slug);
  };
  const cerrarCampeones = () => {
    setConfigModalCampeones(null);
    refBotonCampeones.current?.focus();
  };
  const cerrarRecords = () => {
    setConfigModalRecords(null);
    refBotonRecords.current?.focus();
  };
  const cerrarRotacao = () => {
    setRotacaoAbierta(false);
    refBotonRotacao.current?.focus();
  };

  return (
    <div className="space-y-8 sm:space-y-10">
      <HeroDashboard datos={datos} datosTft={datosTft} ahora={ahora} />

      <SeccionConexion
        amigos={datos.amigos}
        amigosTft={datosTft?.amigos}
        enVivo={datos.en_vivo}
        enVivoTft={datosTft?.en_vivo}
        actualizadoLolMs={actualizadoMs}
        actualizadoTftMs={isoAMs(datosTft?.actualizado)}
        ddragon={datos.ddragon}
        ahora={ahora}
        onElegirAmigo={abrirRecap}
      />

      <SeccionEnPartida
        enVivo={datos.en_vivo}
        ddragon={datos.ddragon}
        amigos={datos.amigos}
        actualizadoMs={actualizadoMs}
        ahora={ahora}
      />

      {datos.amigos.length > 0 && (
        <BarraRotacao onAbrir={() => setRotacaoAbierta(true)} refBoton={refBotonRotacao} />
      )}

      <SeccionDestacadosHoy destacados={datos.destacados} amigos={datos.amigos} ddragon={datos.ddragon} ahora={ahora} />
      <SeccionDestacadosSemana destacados={datos.destacados} amigos={datos.amigos} ddragon={datos.ddragon} ahora={ahora} />
      <SeccionDestacadosMes destacados={datos.destacados} amigos={datos.amigos} ddragon={datos.ddragon} ahora={ahora} />

      <SeccionDestacadosAnual
        destacados={datos.destacados}
        amigos={datos.amigos}
        ddragon={datos.ddragon}
        ahora={ahora}
      />

      <SeccionCampeones
        campeones={datos.campeones}
        records={datos.records}
        amigos={datos.amigos}
        ddragon={datos.ddragon}
        onVerDetalle={(config) => setConfigModalCampeones(config || {})}
        onVerRecords={(config) => setConfigModalRecords(config || {})}
        refBoton={refBotonCampeones}
      />

      <div className="grid gap-x-8 gap-y-8 lg:grid-cols-[18rem_minmax(0,1fr)] lg:items-start">
        <Ranking
          ranking={datos.ranking}
          amigos={datos.amigos}
          onElegir={alElegirRanking}
          hrefDe={rutaDeAmigo}
        />

        <section aria-labelledby="titulo-amigos" className="min-w-0">
          <TituloSeccion id="titulo-amigos">Amigos</TituloSeccion>
          {datos.amigos.length === 0 ? (
            <EstadoVacio>
              No hay amigos configurados. Agrégalos en el archivo de configuración y ejecuta el script de datos.
            </EstadoVacio>
          ) : (
            <ul className="space-y-3">
              {datos.amigos.map((amigo) => (
                <FilaAmigo
                  key={amigo.slug}
                  amigo={amigo}
                  ddragon={datos.ddragon}
                  ahora={ahora}
                  actualizadoMs={actualizadoMs}
                  abierto={abiertos.has(amigo.slug)}
                  onAlternar={alternar}
                  enfocar={enfocar?.slug === amigo.slug ? enfocar : null}
                />
              ))}
            </ul>
          )}
        </section>
      </div>

      <Suspense fallback={null}>
        {amigoSinergia && (
          <ModalSinergia
            amigo={amigoSinergia}
            sinergia={datos.sinergia}
            amigos={datos.amigos}
            ddragon={datos.ddragon}
            onCerrar={cerrarSinergia}
            onVerPartidas={verPartidas}
          />
        )}

        {configModalCampeones && (
          <ModalCampeones
            campeones={datos.campeones}
            amigos={datos.amigos}
            ddragon={datos.ddragon}
            onCerrar={cerrarCampeones}
            amigoInicial={configModalCampeones.amigo || "global"}
            periodoInicial={configModalCampeones.periodo || "dias_30"}
            lineaInicial={configModalCampeones.linea || null}
          />
        )}

        {configModalRecords && (
          <ModalRecords
            records={datos.records}
            amigos={datos.amigos}
            ddragon={datos.ddragon}
            onCerrar={cerrarRecords}
            amigoInicial={configModalRecords.amigo || ""}
            periodoInicial={configModalRecords.periodo || "dias_30"}
            tabInicial={configModalRecords.tab || "records"}
          />
        )}

        {rotacaoAbierta && (
          <ModalRotacao
            amigos={datos.amigos}
            ddragon={datos.ddragon}
            campeonesStats={datos.campeones}
            onCerrar={cerrarRotacao}
          />
        )}
        {amigoRecap && (
          <ModalRecapJugador
            amigo={amigoRecap}
            datos={datos}
            ddragon={datos.ddragon}
            onCerrar={cerrarRecap}
            onVerPartidas={(slug) => {
              setRecapDe(null);
              irAAmigo(slug);
            }}
          />
        )}
      </Suspense>
    </div>
  );
}
