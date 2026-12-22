# Guía de Agentes — LOLSapo

> [!IMPORTANT]
> **REGLA OBLIGATORIA — MEMORIA VIVA (`docs/HISTORIAL.md`):**
> 1. **Al inicio de cada chat, tarea o mejora**, lee [`docs/HISTORIAL.md`](docs/HISTORIAL.md) antes de revisar todo el repositorio o hacer cambios.
> 2. **Durante y al cierre de cada tarea o fase**, actualiza `docs/HISTORIAL.md` en su propio commit atómico (`docs(historial): ...`) con qué se hizo, decisiones vigentes y qué sigue.

---

## 1. Visión y Stack

- **Proyecto:** Web estilo op.gg para un grupo cerrado de amigos en LAS (**LoL** + **TFT**), costo cero, publicada en GitHub Pages (`https://jcarvajallab.github.io/LOLSapo/`).
- **Stack:**
  - **Recolector:** Python 3.14 (`recolector/lolsapo/`), `requests`, `pytest`, `ruff`, `bandit`, `pip-audit`.
  - **Frontend:** React 19 + Vite 8 + Tailwind CSS v4 (`frontend/`), `Vitest`, `Testing Library`, `ESLint`.
  - **Disparador:** Cloudflare Worker (`disparador/`), `wrangler`, `Vitest`, `ESLint`.
  - **Automatización:** `.github/workflows/ci.yml`, `.github/workflows/publicar.yml`, `pre-commit` con `gitleaks` y `actionlint`.

---

## 2. Reglas de Trabajo Obligatorias

1. **🚫 Prohibido mergear Pull Requests:** El agente **nunca** acepta ni hace merge de un PR. Al terminar y validar las mejoras de una fase, solo **crea el PR**; **Deo lo revisa y acepta**.
2. **🖥️ Prototipos locales en `localhost` primero:** Toda mejora visual o funcional se prototipa y prueba primero en `http://localhost:5173`. Solo se avanza e integra cuando quede aprobada en local.
3. **🧱 Commits atómicos sin *squash*:**
   - 1 commit = 1 cambio lógico que funciona y compila por sí solo.
   - Formato **Conventional Commits** en español (`feat:`, `fix:`, `style:`, `refactor:`, `test:`, `docs:`, `chore:`, `security:`, `ci:`).
   - Conservar los commits atómicos al integrar (sin *squash merge*).
4. **🏷️ Tags por hito:** Al integrar una nueva fase o versión estable en `main`, registrar el hito en `docs/HISTORIAL.md` y proponer su tag anotado (`vX.Y.Z`).

---

## 3. Flujo Git

- **Ramas en GitHub (3):**
  - `main`: producción (protegida, dispara `publicar.yml` a GitHub Pages).
  - `develop`: integración y pruebas (CI activo en cada push).
  - `datos`: rama automática de datos vivos (`lol.json`, `tft.json`, `detalles_destacados.json`, `registro/` y `registro_tft/`). **Nunca borrarla** ni hacer cambios manuales desde ramas de código.
- **Ramas locales:** crear ramas cortas desde `develop` (`feat/...`, `fix/...`, `docs/...`) con commits atómicos. Al validar en `localhost`, integrar en `develop` conservando los commits atómicos, subir `develop` y **eliminar la rama local**.

---

## 4. Seguridad y Calidad (No Negociables)

- 🚫 Nunca leer, imprimir, copiar ni subir `.env` o API keys (`RIOT_API_KEY_LOL`, `RIOT_API_KEY_TFT`), ni exponer PUUIDs en JSONs públicos o en la rama `datos`.
- 🚫 El frontend nunca llama a la API de Riot ni usa `dangerouslySetInnerHTML`.
- 🚫 Los tests nunca llaman a la API real (siempre mocks/fixtures).
- Antes de subir o abrir PR, ejecutar y reportar:
  - `recolector/`: `pytest`, `ruff check .`, `ruff format --check .`, `bandit -c pyproject.toml -r lolsapo`, `pip-audit --strict --require-hashes -r requirements-dev.txt`.
  - `frontend/`: `npm run lint`, `npm test`, `npm run build`, `npm run verificar:build`, `npm audit`.
  - `disparador/`: `npm run lint`, `npm test`, `npx wrangler deploy --dry-run --outdir .wrangler/dry`, `npm audit`.
  - Raíz: `pre-commit run --all-files` (`gitleaks`, formato LF, `actionlint`).
