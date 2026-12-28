# Mercado Pago · Contrato revisado el 18 de diciembre de 2026

## Evidencia de producción

En una prueba local con una cuenta personal argentina, el GET a la ruta base devolvió HTTP 404 y el GET a `/v1/account/settlement_report/list` devolvió HTTP 200 con la misma credencial. Quedó verificado el acceso al listado. La generación, la descarga y la cobertura de operaciones personales siguen pendientes. [Resultados de las pruebas](../testing/resultados.md).

## Contrato regional aplicado

Base fija `https://api.mercadopago.com/v1/account/settlement_report`. La CLI usa `Authorization: Bearer`, HTTPS, destinos fijos y redirecciones deshabilitadas.

| Comando            | Método y ruta         | Parámetros y respuesta esperada                                                                                                                                                                                             |
| ------------------ | --------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `check`, `list`    | GET `/list`           | HTTP 200 con arreglo, incluso vacío. `id` identifica la tarea y `report_id` identifica el reporte si está disponible. Los ejemplos difieren en la presencia de `status` y `file_name`                                       |
| `request`          | POST base             | `begin_date` y `end_date` en JSON ISO 8601 UTC. HTTP 202 con tarea. HTTP 203 indica que no se creó un reporte                                                                                                               |
| `status`           | GET `/task/{task-id}` | HTTP 200 con objeto de tarea, `id`, `status`, `report_id` nullable, `format` y `file_name` al procesarse                                                                                                                    |
| `search`           | GET `/search`         | Filtros `begin_date` y `end_date` del período reportado. HTTP 200 con `paging` y `results`. El `id` de cada resultado es el del reporte. Valores documentados de `offset` y `limit` por defecto 0 y 30, máximos 10000 y 500 |
| `analyze`, `entry` | GET `/{file_name}`    | HTTP 200 con el archivo. `analyze` toma el nombre de la tarea procesada o consulta `/search?id={report_id}`. `entry` busca un ID de reporte explícito. Ambos exigen coincidencia y nombre inequívocos                       |

La referencia de tarea enumera `pending`, `processing`, `processed`, `failed` y `deleted`. El nombre y el reporte asociado pueden faltar durante la generación. Si falta el nombre incluso después de procesarse, el cliente solo intenta resolverlo con un `report_id` explícito. No deduce el archivo por la fecha, el ID de tarea ni una URL devuelta por el servicio. La salida local incluye IDs técnicos. El diagnóstico compartible los omite junto con nombres de archivo, fechas, importes y metadatos de cuenta.

### Diferencias con OpenAPI en GitHub

El OpenAPI incluye GET base para listado y describe `/list` como listado de reportes programados. La referencia argentina y la prueba local respaldan usar `/list` para el listado disponible. La referencia separa el arreglo de listado, el objeto de tarea y el objeto paginado de búsqueda. El OpenAPI usa un esquema común para colecciones, describe estados `in_progress`, `done`, `available` y `expired`, y señala `download_url` en la tarea y descarga CSV. Se conservan esos estados como compatibilidad sin cambiar la resolución de archivos. La referencia regional documenta el nombre de archivo y los formatos CSV y XLSX.

La guía muestra el token en la URL para listar y la referencia de estado muestra el token tanto en la URL como en la cabecera. Las referencias de listado, búsqueda y descarga usan `Authorization`. La CLI mantiene el token exclusivamente en la cabecera. Falta probar la consulta real de tarea con esa cabecera. Si devuelve 401 o 403, compartí solo el diagnóstico sanitizado para investigar la discrepancia.

### Fuentes consultadas

El portal devolvió HTTP 403 al abrirlo directamente desde el entorno. Se pudieron consultar las versiones en texto de las páginas públicas el 18 de diciembre de 2026.

- [Generación por API](https://www.mercadopago.com.ar/developers/es/docs/checkout-api-orders/resources/reports/account-money/api) y [creación](https://www.mercadopago.com.ar/developers/es/reference/settlements-report/create-report/post).
- [Listado](https://www.mercadopago.com.ar/developers/es/reference/settlements-report/query-report/get), [búsqueda](https://www.mercadopago.com.ar/developers/es/reference/settlements-report/search-report/get), [estado](https://www.mercadopago.com.ar/developers/es/reference/settlements-report/query-task-status/get) y [descarga](https://www.mercadopago.com.ar/developers/es/reference/settlements-report/download-report/get).
- [OpenAPI publicado en GitHub](https://github.com/mercadopago/openapi/blob/ac1d881294bf8b36869a0afe87c3acdfd9324dfd/spec3.json).

## Autorización y operación

Para el piloto, usá el procedimiento local. La emisión y el alcance pueden variar según la cuenta y la aplicación. [Credenciales locales](../security/credenciales.md). Para delegación futura la especificación describe Authorization Code con `state`, `https://auth.mercadopago.com/authorization` y `POST /oauth/token`, grants de renovación y credenciales de cliente. Evaluar `read` y `offline_access`, callback exacto, PKCE según soporte, token cifrado y rotación. Verificar primero que se autoricen reportes para terceros, incluido el POST puntual. La existencia de OAuth o client credentials no concede acceso a otra cuenta. Ningún flujo OAuth fue ejecutado.

- 400 requiere revisar ventana y requisitos. 401 indica revisar token. 403 puede venir del proveedor o de la red. 404 requiere verificar ruta, ID y vigencia. Ante 429 respetar Retry-After si se dispone de él y bajar frecuencia. No hay reintento automático.
- Ante timeout, 5xx o formato desconocido después de POST, buscar primero reportes existentes y verificar en panel. No repetir a ciegas. Si falla un GET, esperar y consultar con intervalos crecientes. Solo consulta manual en esta etapa.
- Límites locales por solicitud de 30 segundos, JSON de 1 MiB y CSV UTF-8 de 8 MiB, 50.000 registros y 150 columnas. La paginación es manual. Se valida la extensión y el tipo de contenido antes de leer el CSV y el analizador comprueba la codificación y estructura. La referencia incluye CSV y XLSX. La CLI identifica XLSX y detiene la descarga con un mensaje, ya que el análisis local admite CSV UTF-8. Datos en memoria. Solo se imprimen IDs técnicos de tarea/reporte y estados necesarios o métricas agregadas.
- PapaParse procesa comillas y separadores coma, punto y coma, tabulador o barra vertical. [Candidatos de columnas y tipos](../../packages/parsers/src/settlement.ts) son hipótesis. Cuenta por el primer tipo presente en orden TRANSACTION_TYPE, RECORD_TYPE y TYPE. Los desconocidos se agrupan en OTRO. Los importes con agrupación o más de dos decimales se marcan para revisión. La existencia de una columna no garantiza semántica ni completitud. Sin totales financieros ni importación de filas.

### Reporte de otras operaciones

La búsqueda en los paths y esquemas de la [especificación oficial](https://github.com/mercadopago/openapi/blob/4bf7b8751434d29f5a1d9a2dfe498c69ce50d3cb/spec3.json), la [variante MLA](https://github.com/mercadopago/openapi/blob/4bf7b8751434d29f5a1d9a2dfe498c69ce50d3cb/overlays/MLA.yaml) y la matriz de productos solo permitió identificar dos familias de reportes de cuenta. La primera es settlement_report. La segunda, release_report, documenta liberaciones de fondos. No hay evidencia suficiente para equiparar esta última a “Otras operaciones”. El portal regional y las consultas de documentación de esa denominación devolvieron 403. La ausencia del contrato en la especificación no demuestra que el producto no exista.

**Decisión:** no llamar a una ruta deducida del nombre comercial ni modificar ajustes para probarla. Si faltan movimientos, verificar en la sección Reportes del panel si aparece “Otras operaciones”. Pedir al soporte oficial el enlace público para Argentina, alcance de cuenta personal, permisos de lectura, generación puntual, archivo y límites. Hasta confirmar el contrato, dejar la columna complementaria en “Sin verificar”. Si solo existe exportación manual, sirve para cotejo privado pero no acredita automatización. Comparar la misma ventana y comprobar referencias compartidas, tipos adicionales y duplicados antes de sumar fuentes.
