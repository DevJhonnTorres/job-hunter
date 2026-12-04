# job-hunter

Pipeline diario que busca ofertas de desarrollo de software (Colombia en COP y remoto internacional en USD), descarta las que no cumplen salario o modalidad, las puntúa de 0 a 100 con Claude y deja las mejores en una hoja de Google Sheets para que las revises. No envía nada a ningún portal.

## Flujo

fuentes → deduplicación → filtros duros (salario y modalidad) → puntaje con Claude → hoja `Cola`

Fuentes: Greenhouse, Lever, Ashby (tableros en `config/companies.yaml`), Remote OK, We Work Remotely, y alertas de correo de LinkedIn, Computrabajo y Elempleo leídas desde Gmail (solo lectura, sin scraping).

## Configuración

1. `npm install`
2. `cp profile.example.yaml profile.yaml` y edítalo con tu información real (queda fuera de git).
3. `cp .env.example .env` y llena:
   - `ANTHROPIC_API_KEY`
   - `SCORING_MODEL` (opcional, por defecto `claude-sonnet-5-5`)
   - `SHEET_ID`: id de tu hoja de Google Sheets
   - `GOOGLE_CLIENT_ID` y `GOOGLE_CLIENT_SECRET`: credenciales OAuth tipo "Aplicación de escritorio" de Google Cloud, con las APIs de Gmail y Sheets activadas
4. En tu hoja crea dos pestañas:
   - `Cola`, con esta fila de encabezado en A1:L1: `id, fecha, fuente, titulo, empresa, ubicacion, remoto, salario, nota, razones, url, estado`
   - `Vistas` (vacía): guarda las ofertas descartadas para no puntuarlas de nuevo.
   En la pantalla de consentimiento de OAuth, publica la app en modo **In production**. En modo *Testing* Google caduca el token a los 7 días y la corrida falla con `invalid_grant`.
5. `npm run authorize` una sola vez: abre la URL que imprime, aprueba el acceso y se crea `token.json` (git-ignored).

## Uso

- `npm run dry`: corre sin Google. Imprime en consola lo que se encolaría. Solo necesita `ANTHROPIC_API_KEY` y `profile.yaml`.
- `npm start`: corrida completa; agrega filas con `estado = pendiente` a `Cola`.
- `npm test`: tests. `npm run build`: chequeo de tipos.

## Programarlo cada día

`scripts/daily.sh` ejecuta `npm start` y guarda el log en `data/run.log`. Agrega `/opt/homebrew/bin` y `/usr/local/bin` al PATH porque cron usa uno mínimo; si instalaste Node con nvm, ajusta esa línea. La corrida termina con código distinto de 0 si hubo errores de fuentes o de puntaje.

cron (todos los días a las 7:00):

    0 7 * * * /ruta/a/job-hunter/scripts/daily.sh

En macOS también puedes usar un agente de `launchd`.

## Reglas

El salario mínimo y el umbral de puntaje viven en `profile.yaml` (`rules`). Una oferta sin salario publicado no se descarta. Las ofertas de LinkedIn, Computrabajo y Elempleo llegan solo por correo; el selector del HTML se debe verificar con tu primer correo real.
