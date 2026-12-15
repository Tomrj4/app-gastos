# Mercado Pago · Auditoría al 15 de diciembre de 2026

## Evidencia oficial

Consulté la [matriz de productos y países](https://github.com/mercadopago/openapi/blob/4bf7b8751434d29f5a1d9a2dfe498c69ce50d3cb/README.md), la [especificación OpenAPI](https://github.com/mercadopago/openapi/blob/4bf7b8751434d29f5a1d9a2dfe498c69ce50d3cb/spec3.json), los [esquemas de reportes](https://github.com/mercadopago/openapi/blob/4bf7b8751434d29f5a1d9a2dfe498c69ce50d3cb/schemas/reports.yaml), el [SDK oficial Node](https://github.com/mercadopago/sdk-nodejs) y la [guía oficial de integración para desarrolladores](https://github.com/mercadopago/mercadopago-plugins-marketplace/blob/HEAD/plugins/mercadopago/codex/skills/mp-integrate/SKILL.md). El [portal local de movimientos](https://www.mercadopago.com.ar/developers/es/docs/reports/account-money/api) y [credenciales](https://www.mercadopago.com.ar/developers/es/docs/your-integrations/credentials) devolvieron HTTP 403. No se verificaron el formulario local ni sus condiciones.

La matriz incluye reportes en Argentina. La especificación describe `settlement_report` como reporte de todas las transacciones y distingue `release_report` para liberaciones. Elegimos el primero como candidato. La expresión “todas” no acredita inclusión de actividad como comprador, pagos QR, tarjetas o transferencias de un particular. No se verificó equivalencia exacta con la pantalla argentina de movimientos. No inferirla de una API de cobros.

## Contrato implementado

Base fija `https://api.mercadopago.com/v1/account/settlement_report`. Todos los pedidos usan HTTPS y `Authorization: Bearer`. Sin URLs configurables, redirecciones ni token en query. La CLI no necesita el SDK de pagos.

| Comando | Método y ruta relativa          | Evidencia esperada                                                               |
| ------- | ------------------------------- | -------------------------------------------------------------------------------- |
| list    | GET base                        | Primera página con ID técnico y estado, solo para uso local                      |
| check   | GET base                        | 200 y listado válido, incluso vacío. Prueba solo acceso a lectura del listado    |
| request | POST base                       | JSON con begin_date y end_date ISO 8601. 202 con id y estado                     |
| status  | GET /task/{task_id}             | pending, in_progress, done o failed                                              |
| search  | GET /search                     | Filtros begin_date y end_date. Primera página, ID y estado available o expired   |
| analyze | GET de tarea y GET /{file_name} | Extrae nombre CSV seguro de ruta oficial o busca ID único disponible en GET base |
| entry   | GET /search y GET /{file_name}  | Selecciona explícitamente ID de reporte en ese rango cuando difiere de la tarea  |

Los IDs de tarea y de archivo pueden diferir. La especificación documenta `download_url` al finalizar, sin garantizar su host o formato. Se descartan URLs ajenas o con parámetros, nunca se siguen. Si el listado no permite vincular el archivo, usá `entry` solo tras identificarlo. Se acepta listado con `results` o array directo, y también `file_name` en tarea como tolerancias sin confirmar. No se infieren asociaciones por fecha.

La API documenta configuración de columnas y alias, separador, zona y frecuencia diaria, semanal o mensual, programación mediante `/schedule` y listado programado `/list`. La CLI no modifica configuración, cron, SFTP o avisos. No están confirmados máximos de días, retención, inclusividad de extremos, latencia, costo, cupo de generación ni frecuencia de consultas para una cuenta personal. No asumir gratuidad. La CLI convierte instantes con zona explícita a UTC con precisión de milisegundos. No interpreta fechas sueltas.

## Autorización y operación

Para el piloto de un titular usar [el procedimiento local](../security/credenciales.md). El SDK remite al panel de credenciales de una aplicación. La emisión para una persona sin actividad comercial queda abierta. Para delegación futura la especificación describe Authorization Code con `state`, `https://auth.mercadopago.com/authorization` y `POST /oauth/token`, grants de renovación y credenciales de cliente. Evaluar `read` y `offline_access`, callback exacto, PKCE según soporte, token cifrado y rotación. Verificar primero que se autoricen reportes para terceros, incluido el POST puntual. La existencia de OAuth o client credentials no concede acceso a otra cuenta. Ningún flujo OAuth fue ejecutado.

- 400 requiere revisar ventana y requisitos. 401 indica revisar token. 403 puede venir del proveedor o de la red. 404 requiere verificar ruta, ID y vigencia. Ante 429 respetar Retry-After si se dispone de él y bajar frecuencia. No hay reintento automático.
- Ante timeout, 5xx o formato desconocido después de POST, buscar primero reportes existentes y verificar en panel. No repetir a ciegas. Si falla un GET, esperar y consultar con intervalos crecientes. Solo consulta manual en esta etapa.
- Límites locales por solicitud de 30 segundos, JSON de 1 MiB y CSV UTF-8 de 8 MiB, 50.000 registros y 150 columnas. No hay paginación automática ni soporte ZIP. Datos en memoria. Solo se imprimen IDs técnicos de tarea/reporte y estados necesarios o métricas agregadas.
- PapaParse procesa comillas y separadores coma, punto y coma, tabulador o barra vertical. [Candidatos de columnas y tipos](../../packages/parsers/src/settlement.ts) son hipótesis. Cuenta por el primer tipo presente en orden TRANSACTION_TYPE, RECORD_TYPE y TYPE. Los desconocidos se agrupan en OTRO. Los importes con agrupación o más de dos decimales se marcan para revisión. La existencia de una columna no garantiza semántica ni completitud. Sin totales financieros ni importación de filas.

## Verificación del contrato para App Gastos · 15 de diciembre de 2026

El titular confirmó cuenta personal de Argentina y aplicación Checkout API / Orders de producción. La CLI no usa Orders. Se cotejó de nuevo el JSON oficial en la revisión enlazada arriba y la versión publicada en HEAD. Coincidieron byte por byte (SHA-256 `da7e3a7482982b1b6880a5f71411edcab54ce354a8eda55a970ec6c09973592b`). Los cinco pares método/ruta de la tabla corresponden a getSettlementReport, createSettlementReport, searchSettlementReports, getSettlementReportTask y downloadSettlementReport, todos con bearerAuth. La ruta adicional GET /list se describe como listado de reportes **programados**. El comando local list usa GET base para el listado general.

El único POST construye el cuerpo con begin_date y end_date. No hay URL de destino configurable, comandos de pago o transferencia, webhook, configuración ni programación de reportes. `diagnose` solo admite lecturas o demo y proyecta una lista cerrada de campos técnicos. Ver [flujo de ejecución](../testing/mercado-pago-windows.md). Estas restricciones pertenecen al cliente. El token de producción podría tener permisos más amplios si se usa fuera de él.

### Reporte de otras operaciones

La búsqueda en los paths y esquemas de la [especificación oficial](https://github.com/mercadopago/openapi/blob/4bf7b8751434d29f5a1d9a2dfe498c69ce50d3cb/spec3.json), la [variante MLA](https://github.com/mercadopago/openapi/blob/4bf7b8751434d29f5a1d9a2dfe498c69ce50d3cb/overlays/MLA.yaml) y la matriz de productos solo permitió identificar dos familias de reportes de cuenta. La primera es settlement_report. La segunda, release_report, documenta liberaciones de fondos. No hay evidencia suficiente para equiparar esta última a “Otras operaciones”. El portal regional y las consultas de documentación de esa denominación devolvieron 403. La ausencia del contrato en la especificación no demuestra que el producto no exista.

**Decisión:** no llamar a una ruta deducida del nombre comercial ni modificar ajustes para probarla. Si faltan movimientos, verificar en la sección Reportes del panel si aparece “Otras operaciones”. Pedir al soporte oficial el enlace público para Argentina, alcance de cuenta personal, permisos de lectura, generación puntual, archivo y límites. Hasta confirmar el contrato, dejar la columna complementaria en “Sin verificar”. Si solo existe exportación manual, sirve para cotejo privado pero no acredita automatización. Comparar la misma ventana y comprobar referencias compartidas, tipos adicionales y duplicados antes de sumar fuentes.
