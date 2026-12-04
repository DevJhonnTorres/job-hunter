# Job Hunter: diseño

Fecha: 2026-12-04. Estado: pendiente de aprobación.

## Intención y por qué
Jhonn (desarrollo de software, Cali, Colombia) quiere llegar a entrevistas con menos trabajo manual. Busca empleo en Colombia (COP) y remoto internacional (USD). Quiere un sistema que busque ofertas, adapte la hoja de vida a cada una y postule por él.

## Objetivos
- Entrevistas en Colombia y en remoto internacional.
- Menos horas diarias en buscar, filtrar y redactar.
- Postulaciones relevantes y bien adaptadas, no masivas.

## No objetivos
- No postular en masa en LinkedIn ni Computrabajo.
- No hacer scraping de LinkedIn ni automatizar su navegador.
- No inventar experiencia ni habilidades.

## Anti-objetivos (fracaso aunque funcione técnicamente)
- Que baneen la cuenta de LinkedIn o de otros portales.
- Que se envíe algo sin aprobación de Jhonn.
- Que se filtren datos personales al repo público.

## Restricciones
- Salario mínimo: **3.000.000 COP/mes** (dicho por Jhonn).
- Salario mínimo USD: **1.500 USD/mes** (supuesto mío, por confirmar).
- Idioma: español para ofertas locales, inglés para internacionales.
- Stack propio de Jhonn: TypeScript y Node.
- Repo público `job-hunter` en su GitHub. CV base, correos y tokens quedan fuera (.gitignore y variables de entorno).
- Commits en Conventional Commits.
- LinkedIn: no se pudo leer (error 999). Se usan CV y repos; el texto del perfil se suma cuando Jhonn lo pegue o exporte.

## Enfoques considerados
- **A. Bot que postula solo:** máximo volumen, pero riesgo de baneo y bajo retorno. Descartado.
- **B. Pipeline semiautomático:** buscar, puntuar, adaptar y dejar en cola; Jhonn envía. Seguro, pero todo manual al final.
- **C. Híbrido (elegido por Jhonn):** B más envío automático solo donde es seguro (Greenhouse, Lever, Ashby, correo directo), siempre tras su aprobación.

## Diseño
Perfil base (`profile.yaml`, fuera del repo): resumen del CV y proyectos con sus tecnologías, y reglas (salario mínimo, modalidades, idiomas).

1. **Recolección:** APIs públicas de Greenhouse, Lever y Ashby; feeds de Remote OK, We Work Remotely y Wellfound; alertas de LinkedIn, Computrabajo y Elempleo leídas desde Gmail (sin scraping).
2. **Filtro y puntaje:** Claude (API) compara oferta vs perfil, nota de 0 a 100, con razones. Descarta por debajo del umbral o del salario mínimo. Deduplica ofertas.
3. **Adaptación:** genera CV (resalta los proyectos relevantes) y carta corta por oferta, solo con hechos del perfil. Salida en Markdown y PDF.
4. **Cola de revisión:** Google Sheets con oferta, nota, enlaces al CV y la carta, y estado (pendiente, aprobada, enviada, respuesta, entrevista, descartada).
5. **Envío:** tras aprobar, envío automático por API en Greenhouse, Lever y Ashby, o por correo directo. En el resto deja enlace y material listos.
6. **Seguimiento:** detecta respuestas de reclutadores en Gmail, crea borrador de respuesta, propone horario en Google Calendar y recuerda seguimientos.
7. **Ejecución:** tarea diaria programada (cron local o Vercel cron).

## Fases
1. Recolección, puntaje y cola de revisión.
2. Adaptación de CV y carta.
3. Envío y seguimiento.

## Pendiente para el constructor
- Elegir librerías concretas, formato del PDF y esquema exacto de la hoja.
- Definir el umbral de puntaje inicial (propuesta: 70).
- Ajustes de ejecución (hora diaria, límites de llamadas a la API).

## Pendiente de Jhonn
- Confirmar el mínimo en USD.
- Aportar el texto de LinkedIn (ZIP o pegado).
- Arreglar el rewrite `/api` del frontend del antifraude, que apunta a una URL de ejemplo.
