# LOLSapo

Web estilo **OP.GG** para un grupo cerrado de amigos en **LAS**, hecha para funcionar a **costo cero** en GitHub Pages. Reúne presencia en vivo, estadísticas y recaps anuales de **League of Legends** y **Teamfight Tactics**.

- **Sitio en vivo:** https://jcarvajallab.github.io/LOLSapo/ (se actualiza cada ~4 minutos)
- **Rendimiento:** 100/100 en PageSpeed Insights (Móvil y Escritorio)

## Arquitectura

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/arquitectura-dark.png" />
  <source media="(prefers-color-scheme: light)" srcset="docs/arquitectura.png" />
  <img alt="Arquitectura de LOLSapo: Navegador, GitHub Pages, rama datos, GitHub Actions, Cloudflare Worker, Recolector Python y Riot Games API" src="docs/arquitectura.png" width="100%" />
</picture>

La web **nunca** llama a la API de Riot directamente (la key es secreta):

1. Un **Cloudflare Worker** (`disparador/`) lanza `publicar.yml` cada **4 minutos**.
2. **GitHub Actions** ejecuta el **recolector en Python** (`recolector/`), consulta Riot con los secrets del environment `produccion` y guarda los JSON públicos (`lol.json`, `tft.json`, `detalles_destacados.json`) y el historial acumulado en la rama **`datos`**.
3. El **frontend** (React 19 + Vite + Tailwind) publicado en GitHub Pages solo lee esos JSON cada 1 minuto.

## Qué incluye

- **League of Legends:** Estado de conexión unificado (incluyendo modos no indexados como ARAM Caos), **En partida** en vivo con premades mixtas, destacados (Hoy, Semana, Mes y Anuales con Top 5 / Top 20), sinergia entre amigos, estadísticas de campeones/roles, récords, ruleta **Rotacao**, historial con detalle de partida (curva de oro y daño), calendario de actividad reciente (incluyendo partidas vistas en vivo) y **Recap anual ("Mi 2026")**.
- **Teamfight Tactics:** Estado de conexión unificado, **HeroDashboard** con KPIs de semana/mes, destacados semanales/mensuales/anuales, **Rivalidad en el lobby** (duelos cara a cara), **Recap anual ("MI 2026 · TFT")**, últimos 30 puestos, modal de estadísticas y **detalle de partida de 8 jugadores**.

> El detalle completo de funcionalidades y decisiones vive en [docs/REQUERIMIENTOS.md](docs/REQUERIMIENTOS.md) y [docs/HISTORIAL.md](docs/HISTORIAL.md).

## Usarlo con tus amigos (Fork)

| Qué | Dónde | Obligatorio |
|-----|-------|-------------|
| API key de Riot | `.env` (local) o secret en GitHub Actions | Sí |
| Lista de amigos (máx. 10) | [config/amigos.json](config/amigos.json) | Sí |
| URLs raw de tu rama `datos` | `RUTA_DATOS_RAW`, `RUTA_DATOS_TFT_RAW`, `RUTA_DETALLES_DESTACADOS_RAW` en [frontend/src/logica/datos.js](frontend/src/logica/datos.js) | Sí (en GitHub Pages) |
| Repo del Worker | `"REPO"` en [disparador/wrangler.jsonc](disparador/wrangler.jsonc) | Sí (si usas Worker) |
| Ruta base y Open Graph | `base` en [frontend/vite.config.js](frontend/vite.config.js) y URLs en [frontend/index.html](frontend/index.html) | Solo si renombras el repo |
| Servidor (si no es LAS) | `PLATAFORMA` y `REGION` en [recolector/lolsapo/riot_api.py](recolector/lolsapo/riot_api.py) | No |
| Nombres de modos | [config/modos.json](config/modos.json) y [config/modos_tft.json](config/modos_tft.json) | No |
| Paleta y estilos | [frontend/src/estilos/index.css](frontend/src/estilos/index.css) | No |

Ejemplo de `config/amigos.json`:

```json
{
  "amigos": ["TuNombre#LAS", "AmigoUno#LAS", "AmigoDos#1234"]
}
```

> **Seguridad:** nunca subas `.env` ni API keys al repo. En local usa una *Development Key* (caduca cada 24 h); en producción necesitas una *Personal API Key* gratuita en [Riot Developer Portal](https://developer.riotgames.com/). `pre-commit` (`gitleaks`) y `verificar:build` bloquean cualquier secreto o PUUID antes de publicar.

## Correrlo en local

**Requisitos:** Git, Python 3.12+ (recomendado 3.14) y Node.js LTS (20/22+).

```powershell
git clone https://github.com/JCarvajalLab/LOLSapo.git
cd LOLSapo
cp .env.example .env   # pega tu RIOT_API_KEY (y opcionalmente RIOT_API_KEY_TFT)

# 1. Recolector (Python)
py -3 -m venv .venv
.venv\Scripts\Activate.ps1
pip install --require-hashes -r recolector/requirements-dev.txt
pip install --no-deps --no-build-isolation -e recolector
python -m lolsapo      # genera frontend/public/datos/lol.json y tft.json

# 2. Web (en otra terminal)
cd frontend
npm install
npm run dev            # http://localhost:5173
```

Opciones útiles del recolector: `--juego lol|tft`, `--cantidad N`, `--cada MIN`, `-v`. En macOS/Linux activa el entorno virtual con `python3 -m venv .venv && source .venv/bin/activate`.

## Publicarlo en GitHub Pages

1. **Repo público** → **Actions** habilitado → **Pages → Source: GitHub Actions**.
2. En **Settings → Environments**, crea `produccion` (limitado a `main`) y agrega el secret `RIOT_API_KEY_LOL` (y opcionalmente `RIOT_API_KEY_TFT`).
3. En **Settings → Secrets and variables → Actions → Variables**, crea `PUBLICAR_ACTIVO=true`.
4. **Disparador (Cloudflare Worker)** para mantener la actualización cada 4 min (`*/4` en [disparador/wrangler.jsonc](disparador/wrangler.jsonc)), con un token *Fine-grained* (`Actions: Read and write` solo en este repo):

```powershell
cd disparador
npm install
npx wrangler login
npx wrangler secret put GH_TOKEN
npx wrangler deploy
```

> No borres la rama automática **`datos`**: guarda el registro histórico acumulado (sin PUUIDs).

## Desarrollo y verificaciones

```powershell
pre-commit install
pre-commit run --all-files

# Recolector
cd recolector; pytest; ruff check .; ruff format --check .; bandit -c pyproject.toml -r lolsapo

# Frontend
cd frontend; npm run lint; npm test; npm run build; npm run verificar:build; npm audit

# Disparador
cd disparador; npm run lint; npm test; npx wrangler deploy --dry-run --outdir .wrangler/dry; npm audit
```

## Estructura del repositorio

```text
config/      Lista de amigos y mapa de modos de juego
recolector/  Recolector Python (lolsapo) y sus tests
frontend/    Web React 19 + Vite 8 + Tailwind v4 y sus tests
disparador/  Cloudflare Worker (cron */4 min)
docs/        Diagrama de arquitectura, historial y requerimientos
.github/     Workflows (CI, publicar.yml) y Dependabot
```

## Aviso legal

LOLSapo no está respaldado por Riot Games y no refleja las opiniones de Riot Games ni de nadie oficialmente involucrado en la producción o gestión de League of Legends. League of Legends y Riot Games son marcas registradas de Riot Games, Inc.
