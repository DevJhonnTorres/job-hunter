# Job Hunter Fase 1 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Un comando diario que recolecta ofertas de desarrollo de software (Colombia y remoto internacional), descarta las que no cumplen el salario o la modalidad, las puntúa de 0 a 100 con Claude y deja las que superan el umbral en una hoja de Google Sheets lista para revisión.

**Architecture:** Pipeline lineal de funciones puras con un tipo común `Job`: fuentes → deduplicación → filtros duros → puntaje con IA → cola en Sheets. Cada fuente falla de forma aislada y no detiene la corrida. Nada se envía a ningún portal en esta fase.

**Tech Stack:** TypeScript (strict), Node 22, vitest, zod, yaml, fast-xml-parser, `@anthropic-ai/sdk`, `googleapis`.

**Spec:** `docs/superpowers/specs/2026-12-04-job-hunter-design.md`

## Global Constraints

- Salario mínimo: 3.000.000 COP/mes y 1.500 USD/mes (el de USD es provisional, vive en `profile.yaml`).
- Idioma de las ofertas: español para locales, inglés para internacionales.
- Umbral de puntaje inicial: 70, configurable.
- Modelo de puntaje por defecto: `claude-sonnet-5-5`, configurable por variable de entorno `SCORING_MODEL`.
- No hacer scraping de LinkedIn ni automatizar su navegador. LinkedIn, Computrabajo y Elempleo solo entran por alertas de correo en Gmail.
- No enviar nada a ningún portal en esta fase.
- CV base, `profile.yaml`, tokens y credenciales fuera del repo (`.gitignore` y variables de entorno). El repo es público.
- Commits en Conventional Commits.
- TypeScript estricto y Node.

## Review Focus

- Oferta sin salario publicado: no se descarta, se marca `salary: unknown` y pasa al puntaje.
- Salario en otra moneda o por año: se normaliza a mensual antes de comparar con el piso de su moneda.
- La misma oferta en dos fuentes (por URL canónica o por empresa + título): sale una sola vez, y una oferta ya vista en corridas anteriores no se vuelve a encolar.
- Una fuente caída, con 404 o con JSON inválido no tumba la corrida ni las otras fuentes.
- La respuesta de Claude no es JSON válido o trae un puntaje fuera de 0 a 100: la oferta se marca `score_error` y no se encola con nota inventada.
- Descripciones enormes o con HTML: se limpian y se truncan antes de enviarlas al modelo.
- Oferta que exige residir en otro país o trae ubicación ambigua: pasa a puntaje con la ubicación a la vista, no se descarta en silencio.

---

## File Structure

- `package.json`, `tsconfig.json`, `vitest.config.ts`, `.gitignore`, `.env.example`
- `config/companies.yaml`: tableros por ATS (`greenhouse`, `lever`, `ashby`: lista de slugs).
- `profile.example.yaml`: plantilla del perfil (el real, `profile.yaml`, queda en `.gitignore`).
- `src/types.ts`: `Job`, `Profile`, `Score`.
- `src/profile.ts`: carga y valida el perfil.
- `src/sources/{greenhouse,lever,ashby,feeds,gmailAlerts}.ts`: una fuente por archivo.
- `src/dedupe.ts`, `src/filter.ts`, `src/score.ts`
- `src/queue/sheets.ts`: lee ids vistos y agrega filas.
- `src/run.ts`: orquesta el pipeline. `src/cli.ts`: punto de entrada.
- `tests/` espejo de `src/`, con fixtures en `tests/fixtures/`.

---

### Task 1: Scaffold, tipos y perfil

**Files:**
- Create: `package.json`, `tsconfig.json`, `vitest.config.ts`, `.gitignore`, `.env.example`, `profile.example.yaml`, `src/types.ts`, `src/profile.ts`
- Test: `tests/profile.test.ts`

**Interfaces:**
- Produces:
  - `type Job = { id: string; source: string; title: string; company: string; location: string; remote: boolean; url: string; description: string; salary: { min: number; max: number; currency: 'COP' | 'USD'; period: 'month' | 'year' } | 'unknown'; language: 'es' | 'en' | 'unknown' }`
  - `type Profile = { summary: string; skills: string[]; projects: { name: string; stack: string[]; description: string }[]; rules: { minSalary: { COP: number; USD: number }; scoreThreshold: number; modalities: ('remote' | 'hybrid' | 'onsite')[]; city: string } }`
  - `type Score = { jobId: string; score: number; reasons: string[]; status: 'ok' | 'score_error' }`
  - `loadProfile(path: string): Profile` en `src/profile.ts`.

- [ ] **Step 1: Escribir el test que falla.** `loadProfile` lee `profile.example.yaml` y devuelve `rules.minSalary.COP === 3000000`, `rules.minSalary.USD === 1500` y `rules.scoreThreshold === 70`. Otro test: un YAML sin `rules.minSalary` lanza error con el nombre del campo faltante.
- [ ] **Step 2: Correr `npx vitest run tests/profile.test.ts` y verificar que falla** porque `loadProfile` no existe.
- [ ] **Step 3: Crear el proyecto y el código.** `package.json` con scripts `test`, `build`, `start`; `tsconfig` con `strict: true`; `.gitignore` incluye `node_modules`, `.env`, `profile.yaml`, `cv/`, `token.json`, `data/`. `profile.example.yaml` se llena con el resumen, habilidades (Node.js, TypeScript, Next.js, React, Vue 3, Express, PostgreSQL, MongoDB, Supabase, Docker, Linux, Solidity) y proyectos tomados del CV (CaliCoins, sistema antifraude, ZynexLabs, ETH Cali, Hermes). `loadProfile` parsea con `yaml` y valida con un esquema zod.
- [ ] **Step 4: Correr los tests y verificar que pasan.** Esperado: PASS.
- [ ] **Step 5: Commit** `feat: scaffold project, types and profile loader`.

### Task 2: Fuentes ATS (Greenhouse, Lever, Ashby)

**Files:**
- Create: `src/sources/greenhouse.ts`, `src/sources/lever.ts`, `src/sources/ashby.ts`, `config/companies.yaml`, `src/http.ts`
- Test: `tests/sources/ats.test.ts`, `tests/fixtures/{greenhouse,lever,ashby}.json`

**Interfaces:**
- Consumes: `Job` de Task 1.
- Produces:
  - `fetchGreenhouse(board: string, fetchFn?: typeof fetch): Promise<Job[]>` (`https://boards-api.greenhouse.io/v1/boards/{board}/jobs?content=true`)
  - `fetchLever(company: string, fetchFn?: typeof fetch): Promise<Job[]>` (`https://api.lever.co/v0/postings/{company}?mode=json`)
  - `fetchAshby(board: string, fetchFn?: typeof fetch): Promise<Job[]>` (`https://api.ashbyhq.com/posting-api/job-board/{board}`)
  - Cada `id` tiene la forma `{source}:{id-de-la-oferta}`; `source` es `'greenhouse' | 'lever' | 'ashby'`.
  - `stripHtml(html: string, maxChars: number): string` en `src/http.ts`.

- [ ] **Step 1: Escribir los tests.** Con un fixture por ATS (respuesta real recortada) y un `fetchFn` falso, verificar que cada función devuelve `Job[]` con `id` prefijado, `title`, `company`, `url` y `description` sin etiquetas HTML. Caso 404 y caso JSON inválido: devuelven `[]` y no lanzan excepción.
- [ ] **Step 2: Correr y verificar que falla.**
- [ ] **Step 3: Implementar las tres funciones y `stripHtml`** (trunca a `maxChars`, por defecto 6000). Marcar `remote` cuando la ubicación o el título contengan "remote" o "remoto"; salario `'unknown'` si el ATS no lo publica. `config/companies.yaml` con tres o cuatro tableros reales por ATS como semilla, que Jhonn ampliará.
- [ ] **Step 4: Correr y verificar que pasan.**
- [ ] **Step 5: Commit** `feat: add Greenhouse, Lever and Ashby sources`.

### Task 3: Feeds públicos (Remote OK, We Work Remotely)

**Files:**
- Create: `src/sources/feeds.ts`
- Test: `tests/sources/feeds.test.ts`, `tests/fixtures/{remoteok.json,wwr.xml}`

**Interfaces:**
- Consumes: `Job`, `stripHtml`.
- Produces:
  - `fetchRemoteOk(fetchFn?: typeof fetch): Promise<Job[]>` (`https://remoteok.com/api`; el primer elemento del arreglo es un aviso legal y se ignora).
  - `fetchWeWorkRemotely(fetchFn?: typeof fetch): Promise<Job[]>` (`https://weworkremotely.com/categories/remote-programming-jobs.rss`, parseado con `fast-xml-parser`).
  - Todas las ofertas de feeds llevan `remote: true`.

- [ ] **Step 1: Tests con los fixtures.** Se ignora el aviso legal de Remote OK; el salario de Remote OK (si trae `salary_min`/`salary_max`) llega como USD por año; WWR sin salario da `'unknown'`.
- [ ] **Step 2: Correr y verificar que falla.**
- [ ] **Step 3: Implementar las dos funciones** con el mismo manejo de errores que Task 2 (devolver `[]`).
- [ ] **Step 4: Correr y verificar que pasan.**
- [ ] **Step 5: Commit** `feat: add Remote OK and We Work Remotely feeds`.

### Task 4: Alertas de correo en Gmail

**Files:**
- Create: `src/sources/gmailAlerts.ts`, `src/google.ts` (cliente OAuth compartido con Sheets)
- Test: `tests/sources/gmailAlerts.test.ts`, `tests/fixtures/{linkedin-alert,computrabajo-alert,elempleo-alert}.html`

**Interfaces:**
- Consumes: `Job`.
- Produces:
  - `parseAlertEmail(from: string, html: string): Job[]` (función pura; reconoce remitentes de LinkedIn, Computrabajo y Elempleo; `source` = `linkedin-alert` | `computrabajo-alert` | `elempleo-alert`; `description` vacía en esta fase).
  - `fetchGmailAlerts(auth: OAuth2Client, sinceDays?: number): Promise<Job[]>` (consulta mensajes de esos remitentes de los últimos `sinceDays`, por defecto 2, solo lectura con el scope `gmail.readonly`).
  - `getAuthClient(): Promise<OAuth2Client>` en `src/google.ts` (lee credenciales desde variables de entorno y `token.json`).

- [ ] **Step 1: Tests de `parseAlertEmail`** con un fixture por remitente: cada uno devuelve al menos una oferta con `title`, `company`, `url` y `id` estable (derivado de la URL sin parámetros de seguimiento). Un correo de otro remitente devuelve `[]`.
- [ ] **Step 2: Correr y verificar que falla.**
- [ ] **Step 3: Implementar `parseAlertEmail`** con selectores sobre el HTML y `fetchGmailAlerts` con `googleapis`. Los fixtures deben ser correos reales de Jhonn con datos personales borrados; si no existen aún, la implementación se escribe contra la estructura del primer correo real que él aporte.
- [ ] **Step 4: Correr y verificar que pasan.**
- [ ] **Step 5: Commit** `feat: read job alert emails from Gmail`.

### Task 5: Deduplicación y filtros duros

**Files:**
- Create: `src/dedupe.ts`, `src/filter.ts`
- Test: `tests/dedupe.test.ts`, `tests/filter.test.ts`

**Interfaces:**
- Consumes: `Job`, `Profile`.
- Produces:
  - `dedupe(jobs: Job[], seenIds: Set<string>): Job[]`: quita ofertas ya vistas y duplicadas dentro de la corrida (misma URL canónica, o mismo `company` + `title` normalizados).
  - `monthlySalary(job: Job): { amount: number; currency: 'COP' | 'USD' } | 'unknown'` (el máximo del rango, convertido a mensual si el periodo es `year`).
  - `passesHardFilters(job: Job, profile: Profile): { pass: boolean; reason?: string }`.

- [ ] **Step 1: Escribir los tests.**
  - `dedupe` descarta un `id` ya visto y colapsa dos ofertas con la misma URL canónica.
  - `monthlySalary` convierte 24.000 USD/año en 2.000 USD/mes.
  - `passesHardFilters` rechaza 2.000.000 COP/mes con `reason` mencionando el piso, acepta 3.500.000 COP/mes y 1.800 USD/mes, acepta `'unknown'`, y rechaza una oferta presencial fuera de Cali.
- [ ] **Step 2: Correr y verificar que falla.**
- [ ] **Step 3: Implementar.** Se compara cada salario contra el piso de su propia moneda, sin convertir entre COP y USD. Una oferta remota pasa la regla de ubicación; una presencial o híbrida solo si su ubicación contiene `profile.rules.city`.
- [ ] **Step 4: Correr y verificar que pasan.**
- [ ] **Step 5: Commit** `feat: add dedupe and hard filters`.

### Task 6: Puntaje con Claude

**Files:**
- Create: `src/score.ts`
- Test: `tests/score.test.ts`

**Interfaces:**
- Consumes: `Job`, `Profile`, `Score`, `stripHtml`.
- Produces: `scoreJob(job: Job, profile: Profile, client: Pick<Anthropic, 'messages'>, model?: string): Promise<Score>`.

- [ ] **Step 1: Escribir los tests con un cliente falso.**
  - Respuesta JSON válida `{"score": 82, "reasons": ["..."]}` da `status: 'ok'` y `score: 82`.
  - Texto que no es JSON da `status: 'score_error'`.
  - `score: 140` da `status: 'score_error'`.
  - El prompt enviado contiene el título de la oferta y no supera 8000 caracteres de descripción.
- [ ] **Step 2: Correr y verificar que falla.**
- [ ] **Step 3: Implementar `scoreJob`.** Un solo mensaje que incluye el perfil (resumen, habilidades, proyectos) y la oferta, con la instrucción de basarse únicamente en hechos del perfil y de responder solo JSON. Validar la respuesta con zod (`score` entero de 0 a 100, `reasons` de 1 a 4 textos). Modelo por defecto desde `SCORING_MODEL` o `claude-sonnet-5-5`. Ante error de red o de la API: `score_error` con la razón, sin lanzar excepción.
- [ ] **Step 4: Correr y verificar que pasan.**
- [ ] **Step 5: Commit** `feat: score jobs against profile with Claude`.

### Task 7: Cola de revisión en Google Sheets

**Files:**
- Create: `src/queue/sheets.ts`
- Test: `tests/queue/sheets.test.ts`

**Interfaces:**
- Consumes: `Job`, `Score`, `getAuthClient` (Task 4).
- Produces:
  - `readSeenIds(sheets: SheetsClient, spreadsheetId: string): Promise<Set<string>>` (lee la columna de ids de todas las filas, también las descartadas).
  - `appendJobs(sheets: SheetsClient, spreadsheetId: string, rows: { job: Job; score: Score }[]): Promise<void>`.
  - Columnas de la hoja `Cola`, en este orden: `id, fecha, fuente, titulo, empresa, ubicacion, remoto, salario, nota, razones, url, estado`. El `estado` inicial es `pendiente`.
  - `SheetsClient` es el subconjunto mínimo de `googleapis` que usa el módulo, para poder falsearlo.

- [ ] **Step 1: Tests con un cliente falso.** `appendJobs` envía una fila por oferta con las 12 columnas en orden y `estado = 'pendiente'`; `readSeenIds` devuelve los ids de la columna A sin la fila de encabezado; una lista vacía no hace llamadas.
- [ ] **Step 2: Correr y verificar que falla.**
- [ ] **Step 3: Implementar** con `spreadsheets.values.get` y `append`. El `spreadsheetId` sale de la variable de entorno `SHEET_ID`.
- [ ] **Step 4: Correr y verificar que pasan.**
- [ ] **Step 5: Commit** `feat: add Google Sheets review queue`.

### Task 8: Orquestación, CLI y ejecución diaria

**Files:**
- Create: `src/run.ts`, `src/cli.ts`, `README.md`, `scripts/daily.sh`
- Test: `tests/run.test.ts`

**Interfaces:**
- Consumes: todas las anteriores.
- Produces: `runPipeline(deps: { sources: (() => Promise<Job[]>)[]; seenIds: Set<string>; profile: Profile; score: (job: Job) => Promise<Score>; append: (rows: { job: Job; score: Score }[]) => Promise<void> }): Promise<{ collected: number; afterFilters: number; queued: number; errors: string[] }>`.

- [ ] **Step 1: Escribir los tests con dependencias falsas.**
  - Una fuente que lanza excepción no impide que las otras aporten ofertas, y su mensaje aparece en `errors`.
  - Las ofertas que no superan los filtros duros o el umbral (70) no se encolan.
  - Las ofertas con `score_error` no se encolan.
  - Las ofertas ya vistas no se puntúan, para no gastar llamadas.
  - El resumen devuelve los conteos correctos.
- [ ] **Step 2: Correr y verificar que falla.**
- [ ] **Step 3: Implementar `runPipeline` y `cli.ts`.** El CLI arma las fuentes desde `config/companies.yaml`, los feeds y Gmail, puntúa con concurrencia máxima de 3, y al final imprime el resumen. `scripts/daily.sh` ejecuta `npm start`; el `README` explica la configuración (variables de entorno, creación del perfil, credenciales de Google) y cómo programarlo con `cron` o `launchd`.
- [ ] **Step 4: Correr toda la suite (`npm test`) y verificar que pasa, y `npm run build` sin errores de tipos.**
- [ ] **Step 5: Corrida real de prueba** con `npm start` contra una hoja de prueba; verificar que aparecen filas con `estado = pendiente`.
- [ ] **Step 6: Commit** `feat: wire pipeline, CLI and daily run`.
