# Historial y Contexto Vivo — LOLSapo

> **Propósito:** Resumen ejecutivo actualizado del proyecto. Permite que cualquier agente o sesión nueva sepa **qué está implementado, cómo funciona y qué reglas aplican** sin tener que leer todo el repositorio.
> **Regla:** Leer este archivo al inicio de cada chat o mejora, y actualizarlo en su propio commit atómico (`docs(historial): ...`) al planificar o cerrar cada cambio.

---

## 1. Estado actual

- **Versión vigente en `main`:** `v1.1.0` (PR #89: Estado de conexión unificado LoL+TFT, cronómetro `MM:SS`, íconos SVG, URL sin `#/` y datos en vivo de TFT). Sitio activo en `https://jcarvajallab.github.io/LOLSapo/`.
- **Ramas en GitHub:**
  - `main`: producción (dispara deploy a GitHub Pages vía `.github/workflows/publicar.yml`).
  - `develop`: rama de integración y pruebas antes de abrir PR a `main`.
  - `datos`: almacenamiento automático de registros acumulados y JSONs públicos (`datos/registro/*.json`, `datos/registro_tft/*.json`, `datos/lol.json`, `datos/tft.json`, `datos/detalles_destacados.json`).
- **API Keys activas en `produccion`:**
  - `RIOT_API_KEY_LOL`: activa y operativa cada 5 min (Worker `disparador` + respaldo cron cada 30 min).
  - `RIOT_API_KEY_TFT`: **habilitada y operativa desde 2026-12-22** como secret separado en `produccion`. Desbloquea cuota independiente para TFT y todos los endpoints (`account-v1`, `tft-summoner-v1`, `tft-league-v1`, `tft-match-v1` y `spectator-tft-v5` nativo).
- **Qué funciona hoy en LoL:**
  - **En partida y Estado de conexión:** detección en vivo (`spectator-v5`), premades mixtas en vivo (distinguiendo 1 vs 2+ partidas recientes compartidas, incluyendo ARAM Caos) y barra de **Estado de conexión** por amigo (última actividad).
  - **Destacados (Hoy, Semana, Mes):** Mejor/Peor KDA (antes Mejor/Peor jugador), Balance del grupo, Más partidas, Mejor winrate, Rachas de victorias/derrotas; modales `Top 5` / `Top 20` con detalle de partida al hacer clic en cada fila (vía `detalles_destacados.json` bajo demanda).
  - **Estadísticas anuales:** Mejor KDA del año, Peor KDA del año, **Campeón maldito** (peor winrate grupal + Top 10 + partidas), **Modo PvE** (menor KP% en rojo) y **Ladrón de kills** (menor daño/kill en rojo + Top 5 campeones KS por jugador + separador con el campeón menos KS y su puesto real).
  - **Estadísticas generales (estilo OP.GG) y Sinergia:** Rotación automática (`Rotacao` con ruleta) y selector manual, donut de roles, tabla global/individual de campeones (30d/90d/Total, filtros por carril, ordenamiento), sinergia con quién gana más (30d / Total), récords, comparador y calendario de actividad.
  - **Historial de partidas:** vista compacta y completa, filtros por modo y modal de detalle de partida a 2 columnas con curva de ventaja de oro real y selector de daño.
- **Qué funciona hoy en TFT:**
  - Vista TFT (`#tft`) con "Estado de conexión" unificado (LoL + TFT), "En partida" oculto automáticamente cuando no hay partidas en vivo (`spectator-tft-v5`), **HeroDashboard** con KPIs semanales/mensuales y control de caducidad, destacados semanales, mensuales y **anuales** (6 premios de personalidad), **Rivalidad en el lobby** (duelos cara a cara en lobbies compartidos), **Recap anual ("MI 2026 · TFT")** con fallback a `estadisticas.total`, ranking (rango Ranked o % Top 4), tarjetas por amigo con últimos 30 puestos, estadísticas por modo, modal de estadísticas por amigo y **modal de detalle de partida de 8 jugadores** (tableros, rasgos, unidades, oro y barra de daño).

---

## 2. Arquitectura y decisiones clave vigentes

- **Separación de datos y código:** La web nunca llama a Riot. El recolector genera `lol.json`, `tft.json` y `detalles_destacados.json`, y el workflow `publicar.yml` guarda tanto los registros históricos de LoL (`datos/registro/`) como los de TFT (`datos/registro_tft/`) en la única rama `datos`. El frontend en producción lee los JSON frescos desde `raw.githubusercontent.com/.../datos/datos/*.json` con fallback al build estático.
- **Seguridad:** `.env` ignorado por git, `gitleaks` en `pre-commit` y CI, `Bandit`, `pip-audit`, `npm audit`, `verificar:build` (sin keys, sin PUUIDs, CSP válida) y barrera explícita antes de pushear a `datos`.
- **Política Git:** Prohibido `squash merge` en GitHub; commits atómicos en ramas locales desde `develop` (borrando la rama local tras integrar en `develop`), prototipado obligatorio en `localhost` y **prohibido que el agente haga merge de PRs** (solo crea el PR para que Deo lo apruebe).

---

## 3. Próximo a realizar

- **En `develop` (listo para PR a `main`):**
  - **Card Recap anual ("Mi 2026"):** al hacer clic en cualquier jugador de **Estado de conexión**, se abre un modal sin marco externo doble (`sinMarco` en `Dialogo.jsx`) con el Splash Art de su campeón más jugado de fondo, puesto `#1`–`#5`, liga/LP, partidas, KDA medio, horas en partida, mejor día, **peor día** (en rojo), mejor racha, récord de daño, promedios, multikills, mejor dúo, *Tu campeón (más jugado)*, *Mejor winrate (mín. 10 partidas)* y botón *"Ver últimas partidas"*. La nueva edición anual se libera automáticamente cada **20 de diciembre** (`America/Santiago`), manteniendo las ediciones previas en el selector.
- **Siguiente:** Definir e implementar la fase de mejoras de **TFT** aprovechando `RIOT_API_KEY_TFT` (detalle de partida de 8 jugadores, estadísticas de unidades/rasgos, métricas anuales), prototipando primero en `localhost`.

---

## 4. Registro cronológico de cambios

| Tag / Hito | Fecha | Resumen |
|------------|-------|---------|
| `v0.1.0` | 2026-10-01 | **Fase 1:** Base de seguridad (`pre-commit`, `gitleaks`, `.gitleaks.toml`, CI inicial, Dependabot). |
| `v0.2.0` | 2026-10-01 | **Fase 2:** Recolector Python LoL (`account-v1`, `summoner-v4`, `league-v4`, `match-v5`, `spectator-v5`), mapa de modos y registro acumulado. |
| `v0.3.0` | 2026-10-01 | **Fase 3:** Frontend React + Vite + Tailwind en `localhost` (tarjetas, ranking, filtros, historial). |
| `v0.4.0` | 2026-10-02 | **Fase 4:** Pulido visual, estados de error/carga, responsive, aviso legal y CSP. |
| `v0.5.0` | 2026-10-02 | **Fase 5:** Repo público, rulesets, GitHub Pages, rama `datos` y Cloudflare Worker (`disparador/`). |
| `v0.6.0` | 2026-10-03 | **Fase 6:** Integración inicial de TFT (`tft-league-v1`, `tft-match-v1`, `tft-summoner-v1`, selector LoL/TFT). |
| `v0.7.0` | 2026-10-05 | **Fase 7:** Destacados (hoy/semana/mes), sinergia entre amigos (30 días / Total) y rediseño visual. |
| `v0.8.0` | 2026-10-30 | **Fase 8:** Modal de detalle de partida (curva de oro/daño), estadísticas de campeones/roles (OP.GG), récords, comparador, calendario y mejoras de TFT. |
| `v0.9.0` | 2026-11-29 | **Datos vivos y premades:** Lectura en vivo desde rama `datos`, separación de jobs `build`/`deploy` en Pages y detección de premades mixtas en vivo (ARAM Caos). |
| `v1.0.0` | 2026-12-01 | **Cierre bloque anual y UX:** Estado de conexión, Rotacao con ruleta, estadísticas anuales (*Campeón maldito*, *Modo PvE*, *Ladrón de kills* con último campeón), títulos *Mejor/Peor KDA* con modal de detalle bajo demanda y parches de seguridad (`cross-spawn`, `minimatch`, `ws`). |
| `v1.1.0` | 2026-12-22 | **Estado de conexión y TFT en vivo:** Estandarización `develop` + `HISTORIAL.md`, `RIOT_API_KEY_TFT` activa, presencia unificada LoL+TFT con cronómetro `MM:SS` e íconos SVG, tooltips separados y extracción de íconos/rango en vivo de TFT. |
| `v1.2.0` | 2026-12-22 | **Rutas limpias, 404 y fix Estado de conexión:** Migración a `History API` sin `#`, página 404 animada con paleta LOLSapo, lectura real de `resultado` (`Victoria`/`Derrota`) y `ultima_en_vivo` para modos no indexados como ARAM Caos. |
| *(en curso)* | 2026-12-22 | **Frecuencia de actualización:** Ajuste de `disparador/` a cada 4 min (`*/4`) y refresco del frontend a 1 min (`60s`). |
| `v1.3.0` | 2026-12-23 | **Card Recap anual ("Mi 2026"):** Bloque `recap` en `recolector/lolsapo/recap.py` (corte anual cada 20 de diciembre) y modal `ModalRecapJugador.jsx` al presionar en **Estado de conexión**. |
| *(en curso)* | 2026-12-23 | **Fix `recap.py`:** Soporte para `registradas` en formato `list[dict]` que entrega `recolector.py`. |
| *(en curso)* | 2026-12-23 | **Compactación Card Recap:** Ajuste vertical de `ModalRecapJugador.jsx` (formato 1 columna compacto, `max-w-md` y filas de una línea) para encajar completo en pantalla. |
| *(en curso)* | 2026-12-23 | **SEO y Social Preview:** Metadatos Open Graph y Twitter Card con imagen `og-lolsapo.jpg` (1200×630), `canonical`, `robots.txt` y título dinámico por ruta en `useJuego.js`. |
| *(en curso)* | 2026-12-24 | **Rediseño visual Obsidian + Jade (60-30-10):** Fondo `#000000`, tarjetas `#0d0d0f`, acento jade `#00d4aa` (texto negro encima), `CursorGlow` 60fps, cabecera de 1 fila con *segmented pill* y logo SVG, `HeroDashboard` en LoL y TFT, card Bento de Rotacao, puntos de estado verde vivo (`green-500`/`400`), `TituloSeccion` corregido, limpieza de colores navy/ámbar en modales y sparkline TFT. |
| *(en curso)* | 2026-12-24 | **Bloque 1 TFT (Recap, Hero y Anual):** `recap_tft.py` y `ModalRecapTft.jsx` ("MI 2026 · TFT" con distribución de puestos, composición más usada, carries y Splash Art), KPIs reales de semana/mes en `HeroDashboard.jsx` y `SeccionDestacadosAnualTft.jsx` con 6 premios anuales (*Rey del #1*, *Mejor promedio*, *Más constante*, *Récord de daño*, *Abonado al 8.º*, *Peor promedio*). |
| *(en curso)* | 2026-12-24 | **Bloque 2 TFT (Detalle de partida 8 jugadores y fallback Recap):** `validacion_tft.py` y `registro.py` guardan nivel, ronda, eliminados, daño, oro, rasgos y unidades de los 8 participantes sin llamadas extra a Riot; `ModalDetallePartidaTft.jsx`, filas clickeables (`FilaPartidaTft.jsx`, `FilaPartidaCompactaTft.jsx`) y fallback de `ModalRecapTft.jsx` a `estadisticas.total`. |
| *(en curso)* | 2026-12-24 | **Ocultar En partida vacía en TFT:** `SeccionEnPartidaTft.jsx` devuelve `null` cuando no hay partidas en vivo, los datos caducaron o `disponible` es falso (evita mostrar *"Nadie en partida."* mientras `spectator-tft-v5` devuelve `404` en LAS, pero reaparece sola si Riot vuelve a entregar partidas en curso). |
| `v1.4.0` *(propuesto)* | 2026-12-25 | **Rivalidad TFT, fix Hero y optimizaciones PageSpeed:** `rivalidad_tft.py` y `SeccionRivalidadTft.jsx` (duelos cara a cara en lobbies compartidos), fix de caducidad (`> 60 min`) en `HeroDashboard.jsx`, `preconnect` a `raw.githubusercontent.com` y `ddragon.leagueoflegends.com`, code-splitting con `React.lazy` (`index-*.js` de `606,04 kB` → `416,64 kB`, −31,3 %), accesibilidad `<dd>` en `<dl>` y `target-size` en `TarjetaCampeones.jsx`, y `min-h-[80vh]` en `<main>` para eliminar salto del footer (CLS escritorio). |
| *(en curso)* | 2026-12-25 | **Optimización LCP móvil (`HeroDashboard`):** renderizado inmediato del Hero con título `<h2>` y placeholders `—` durante la carga inicial de `lol.json` / `tft.json` para reducir el LCP en móvil (`4,7 s`). |
| *(en curso)* | 2026-12-28 | **Unificación visual Obsidian + Jade, actividad en vivo y docs:** doble borde eliminado en *En partida*, tarjetas/modales/tooltips unificados en `bg-fondo/60` + `border-sapo/35` (Ranking sin etiqueta `Primero · ` y filas 4–5 uniformes, fix de borde overlay en `TarjetaCampeones.jsx`), paleta semántica **Lima `#a3e635` + Celeste `#38bdf8`** (conservando `#34d399` en `[data-historial-partidas]`), partidas vistas en vivo no indexadas (`partidas_en_vivo` / ARAM Caos) en `actividad` reciente, diagrama de arquitectura (`docs/arquitectura.png` / `docs/arquitectura-dark.png`) y `README.md` simplificado para forks. |
