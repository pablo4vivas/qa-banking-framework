# QA Banking Automation Framework (Playwright + TypeScript + CI/CD)

Framework de aseguramiento de calidad end-to-end diseñado bajo estándares del sector bancario/fintech, integrando Gobernanza de IA, Arquitectura Page Object Model (POM), Pruebas de Contrato y Seguridad en APIs REST, Auditoría SQL y Ejecución Continua en GitHub Actions.

## Arquitectura del Proyecto

* `ANTIGRAVITY.md` & `.antigravity/skills/`: Gobernanza agéntica, prevención de fuga de datos sensibles (PII) y generación estandarizada de matrices de prueba (ISTQB).
* `docs/casos-transferencias.md`: Análisis de riesgos, partición de equivalencia y valores límite para la HU-101 (Transferencias Inmediatas).
* `tests/pages/` & `tests/specs/`: Automatización Web E2E en TypeScript con Playwright y patrón Page Object Model.
* `tests/api/`: Pruebas de backend validando cálculo impositivo (0.6%), Idempotencia (< 5s) y Seguridad IDOR (403 Forbidden).
* `tests/db/`: Validación de integridad contable y asientos de doble partida en SQL.
* `.github/workflows/playwright.yml`: Quality Gate automatizado en la nube en cada push con publicación de reportes HTML.

## Ejecución Local / Codespaces

    npm ci
    npx playwright install --with-deps chromium
    python3 -m unittest discover -s tests/db -v
    npx playwright test
