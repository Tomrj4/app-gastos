# Mercado Pago · Todas las transacciones

Revisión del 29 de diciembre de 2026 para una cuenta personal argentina. [Prueba en Windows](../testing/mercado-pago-windows.md) · [Evidencia](../testing/resultados.md) · [Matriz de contraste](../testing/matriz-mp.md).

**Resultado del titular.** El titular generó un reporte en el panel y descargó el mismo CSV por API mediante una búsqueda por nombre exacto. La respuesta fue HTTP 200, `text/csv` y contenido no vacío con el mismo SHA-256 que la copia del panel. Esta comprobación se hizo directamente en PowerShell. La nueva CLI reproduce ese recorrido con transporte simulado. El 404 de generación puntual, la automatización y la cobertura por clase siguen abiertos.

## Contrato oficial y decisiones del cliente

Base fija `https://api.mercadopago.com/v1/account/settlement_report`. Enlaces a la documentación argentina consultada en versión de texto. Todos los GET esperan HTTP 200.

| Comando             | Ruta y referencia                                                                                                      | Interpretación                                                                                                                                                                                                                |
| ------------------- | ---------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `check`, `list`     | [GET /list](https://www.mercadopago.com.ar/developers/es/reference/settlements-report/query-report/get)                | Arreglo, incluso vacío. Cada `id` identifica una tarea. `report_id` puede ser nulo. Los ejemplos difieren en la presencia de estado y nombre.                                                                                 |
| `request`           | [POST en la base](https://www.mercadopago.com.ar/developers/es/reference/settlements-report/create-report/post)        | JSON con `begin_date` y `end_date` en UTC. Se espera 202 con una tarea. La guía señala que con 203 no se creó el reporte. Suspendido en la prueba manual actual.                                                              |
| `status`            | [GET /task/{task-id}](https://www.mercadopago.com.ar/developers/es/reference/settlements-report/query-task-status/get) | La referencia plana identifica al `id` devuelto como el de la tarea. El reporte asociado tiene su propio `report_id`.                                                                                                         |
| `search`, `resolve` | [GET /search](https://www.mercadopago.com.ar/developers/es/reference/settlements-report/search-report/get)             | `results[].id` identifica el reporte. Admite filtros por ID, nombre exacto y período reportado en UTC. Incluye origen manual y programado por defecto. `paging` con offset y límite, por defecto 0 y 30, máximos 10000 y 500. |
| `analyze`, `entry`  | [GET /{file_name}](https://www.mercadopago.com.ar/developers/es/reference/settlements-report/download-report/get)      | Nombre de archivo validado. El proveedor documenta CSV y XLSX. La CLI solo descarga CSV.                                                                                                                                      |
| `schedule-info`     | [GET /config](https://www.mercadopago.com.ar/developers/es/reference/settlements-report/query-configurations/get)      | Solo proyecta `scheduled` y `frequency.type` en privado. Omite canales de entrega, prefijo y demás configuración.                                                                                                             |

La referencia regional de tarea enumera `pending`, `processing`, `processed`, `failed` y `deleted`. Se conserva compatibilidad con `in_progress` y `done` del [OpenAPI de GitHub](https://github.com/mercadopago/openapi/blob/ac1d881294bf8b36869a0afe87c3acdfd9324dfd/spec3.json). El OpenAPI también distingue reportes `available` y `expired`. Para listar, la referencia regional y el resultado real respaldan `/list`. El GET base del OpenAPI devolvió 404 en una prueba anterior. Es un hallazgo distinto del 404 del POST.

### Dos variantes del detalle

- **Plana documentada.** Se exige que el ID de tarea coincida exactamente, sin convertir cadenas a números ni eliminar ceros. Solo `processed` o `done` habilitan resolver el archivo. Se usa `file_name` o, si falta, una búsqueda con `report_id` explícito.
- **Anidada observada.** En el detalle había `status=available`, `report.id`, `report.status` y dos objetos en `files`. No había `report_id`, `file_name` ni `format` principales. El `id` externo devuelto difería del consultado. No hay un mapeo documentado entre ese ID, `report.id`, la tarea y `results[].id`. Una representación numérica distinta o un identificador interno son hipótesis. PowerShell puede convertir fechas a DateTime, por lo que el cliente prescinde de esos campos para resolver la identidad.
- **Control de identidad.** `status` permite inspeccionar la estructura anidada y expone `coincideId`. `ok=true` en su diagnóstico solo confirma lectura y validación. Si el ID difiere, `analyze` exige seleccionar explícitamente un reporte, aunque `report.id` coincida con la tarea. Un estado interno desconocido se muestra como `desconocido`. Los metadatos incompatibles no se reinterpretan como una tarea plana.
- **En preparación.** El titular observó un error de esquema en el listado hasta que terminó la generación. No se capturó el JSON de esa etapa. El cliente mantiene el contrato conocido. Ante otra discrepancia, `diagnose list` puede indicar el primer campo reconocido incompatible sin publicar su valor. El listado procesado con `report_id=null` es válido.

### Verificación y descarga por nombre

El titular observó un archivo `json` y otro `csv`. La [guía de exportación](https://www.mercadopago.com.ar/developers/es/docs/checkout-api-orders/resources/reports/account-money/generate) describe `files` en notificaciones. La prueba confirmó para ese reporte la relación entre `files[].name` y `file_name` en la [búsqueda oficial](https://www.mercadopago.com.ar/developers/es/reference/settlements-report/search-report/get). Se verifica de nuevo en cada operación.

1. `resolve ID_TAREA` consulta `GET /task/{task-id}`. Exige `available` principal. La versión anterior rechazaba `report.status` vacío tras quitar espacios. Se reprodujo el fallo con ese valor. El diagnóstico distingue campo ausente, nulo o vacío sin atribuir al proveedor una variante concreta. Un valor interno desconocido o incompatible bloquea la descarga.
2. Elegir un único CSV por nombre simple y tipo `csv`, `text/csv` o `application/csv`. Se admite JSON complementario (`json` o `application/json` con extensión `.json`) y se conserva el soporte de metadatos XLSX. Solo el CSV puede descargarse. No se consumen las URL. Tipos desconocidos, extensiones contradictorias, rutas y varios CSV bloquean la selección.
3. Buscar por `GET /search?file_name=…` sin filtros de ID, con coincidencia exacta de mayúsculas. Exigir `total=1` y **un solo resultado** con ID válido, `format=CSV` y disponibilidad (`processed` en producción, también se admiten `available` y `done`). Solo en esta búsqueda se acepta `offset=1` además de `0`. `resolve` muestra en privado el `idReporte` encontrado. `diagnose resolve` omite el ID.
4. `analyze ID_TAREA ID_REPORTE` repite los dos GET y compara el ID seleccionado con el del resultado actual. Si el ID de la tarea y el del detalle difieren, el segundo argumento es obligatorio. Si coinciden, es opcional y se verifica siempre que se indique. El ID seleccionado permite elegir el reporte verificado independientemente. No demuestra equivalencia entre los identificadores. Si hay dudas sobre el período, contrastar con `search` o conservar la copia local.
5. Solo entonces usar `GET /{file_name}` en la base fija. La CLI acepta `text/csv`, `application/csv`, `text/plain` y `application/octet-stream` con validación UTF-8 y de estructura CSV. Analiza el archivo en memoria. El hash se comparó en la prueba manual y queda fuera del diagnóstico.

### Ambigüedad de entry

`entry` hace otra búsqueda con `id` y, opcionalmente, fechas. El titular obtuvo `archivo_ambiguo`. La versión anterior agrupaba en ese error un offset distinto de cero, un total distinto del número de resultados o múltiples coincidencias de ID. Sin el diagnóstico de la nueva versión no se puede determinar cuál se presentó. No hay evidencia suficiente para atribuirlo a un filtro ignorado por el proveedor.

| `motivo` de `diagnose`     | Condición que detiene la descarga                                               |
| -------------------------- | ------------------------------------------------------------------------------- |
| `offset_no_inicial`        | Offset distinto de cero en una búsqueda por ID o fuera del caso admitido por nombre. |
| `pagina_incompleta`        | El total anunciado supera las filas recibidas.                                  |
| `paginacion_inconsistente` | Se recibieron más filas que el total o el límite informado.                     |
| `coincidencias_multiples`  | Varias filas coinciden con el filtro o comparten el nombre del archivo elegido. |
| `resultados_adicionales`   | La búsqueda por nombre devolvió además otras filas.                             |

La CLI no omite páginas, no elige la primera coincidencia y no cambia de filtro automáticamente ante un error. El flujo anidado por nombre prescinde de `entry`.

El token viaja exclusivamente en `Authorization: Bearer`, incluso donde los ejemplos del portal lo muestran en la URL. No se siguen redirecciones. Límites por solicitud de 30 segundos, JSON de 1 MiB y CSV de 8 MiB, 50.000 filas y 150 columnas. La CLI descarta cuerpos de error y no reintenta. Ante 401 revisar la credencial, ante 403 revisar permisos y red, ante 429 esperar y reducir frecuencia. Ante error o timeout del POST consultar primero el panel y la búsqueda. [Credenciales locales](../security/credenciales.md).

Para una futura autorización delegada, verificar si el proveedor admite reportes de terceros antes de implementar OAuth. Evaluar Authorization Code con `state`, callback exacto, PKCE según soporte, permisos mínimos, renovación, cifrado y rotación. La existencia de credenciales de cliente no concede acceso a otra cuenta. No se ejecutó ningún flujo OAuth.

## Generación y programación

**HTTP 404 sin causa confirmada.** La [referencia de creación](https://www.mercadopago.com.ar/developers/es/reference/settlements-report/create-report/post) confirma método, ruta y fechas. Enumera 400 por fechas y 401 por token inválido. No atribuye el 404 a una configuración específica. Los 404 documentados por tarea o archivo inexistente corresponden a otros GET. El [panel](https://www.mercadopago.com.ar/developers/es/docs/checkout-api-orders/resources/reports/account-money/panel) y la API son canales separados. Que la cuenta permita crear desde la web y consultar por API deja abierta la autorización para generar por API.

- Revisar el período existente, límites y zona. La guía indica un máximo de 60 días, fechas de API en UTC y selección web en la zona de la cuenta. La ventana de siete días cabe en ese máximo.
- El titular ya pudo leer la configuración con `schedule-info`. [Crear configuración](https://www.mercadopago.com.ar/developers/es/reference/settlements-report/create-new-configuration/post) personaliza las generaciones posteriores y puede devolver 409 si ya existe. No se encontró evidencia de que su ausencia cause este 404. Una lectura fallida tampoco demuestra ausencia. No crear ni actualizar nada para probar una hipótesis.
- Antes de otro POST, confirmar con soporte oficial si la cuenta personal argentina y la aplicación permiten generación puntual o programada, qué permisos, configuración inicial, tarifas y cuotas requieren, y cómo vincular el detalle del panel con la búsqueda. No compartir credenciales ni cargas completas.

**Alternativa prioritaria, condicionada a la cuenta.** La [guía por API](https://www.mercadopago.com.ar/developers/es/docs/checkout-api-orders/resources/reports/account-money/api) permite frecuencia diaria (`daily`), semanal (`weekly`, día de la semana) y mensual (`monthly`, día del mes), con hora configurada. `scheduled` indica activación efectiva. Elegir frecuencia por sí solo no activa nada. [POST /schedule](https://www.mercadopago.com.ar/developers/es/reference/settlements-report/enable-automatic-generation/post) activa y DELETE /schedule desactiva. La CLI no implementa esas escrituras.

Si Mercado Pago ya genera periódicamente o el titular lo habilita en otra etapa, verificar primero que un reporte programado aparezca en `search` y comprobar su descarga por nombre cuando haya una tarea identificable. La futura aplicación recorrería las páginas, procesaría archivos nuevos, normalizaría cada fila y volvería a revisar ventanas superpuestas. Esto podría evitar el POST puntual. No hay sincronizador activo.

## Importes, cobertura y duplicados

El [glosario](https://www.mercadopago.com.ar/developers/es/docs/checkout-api-orders/resources/reports/account-money/report-fields) describe `SOURCE_ID` como identificador de operación. No acredita unicidad por fila ni entre cuentas. El [fixture sintético](../../packages/parsers/src/settlement.fixture.ts) reproduce las doce columnas, `;`, decimales con punto y fechas con milisegundos y desplazamiento. El [analizador](../../packages/parsers/src/settlement.ts) conserva temporalmente cada fila original, también con referencias repetidas, separa fecha civil e instante UTC y representa importes en centésimas enteras exactas. No redondea, totaliza ni persiste. Si faltan moneda o categoría quedan sin determinar. Las demás variantes conservan el análisis genérico.

Un signo indica dirección aritmética. `SETTLEMENT`, el medio de pago o un campo vacío no distinguen consumo, transferencia, ingreso ni rendimiento. La muestra carecía de comercio y descripción. El titular confirmó brechas en compras financiadas con tarjetas externas y Mercado Crédito. Se prioriza el reporte de API para movimientos de dinero en cuenta. La [matriz de cobertura](cobertura.md) indica las fuentes complementarias.

El resumen mensual en pesos aporta fecha civil, descripción, referencia, valor y saldo posterior. La conciliación interna de la CLI comprueba esos movimientos exclusivamente contra el propio documento. La [relación entre cuentas](../architecture/modelo.md#movimientos-y-operaciones) explica por qué una referencia puede identificar dos filas legítimas de signo contrario.

Para deduplicar en otra etapa, distinguir relectura del mismo archivo (cuenta, fuente, huella del contenido y posición de fila) de solapamiento entre archivos. Contrastar por cuenta y fuente una clave candidata con referencia, tipo, instante, moneda comprobada e importe exacto. Medir colisiones, repeticiones legítimas, correcciones y faltantes antes de adoptar una clave. Conservar ambos originales y dejar en revisión las coincidencias dudosas. No descartar filas por `SOURCE_ID` o fecha e importe.

## Otras operaciones

La [guía oficial de Otras operaciones](https://www.mercadopago.com.ar/developers/es/docs/checkout-api-orders/resources/reports/activities-reports/api) documenta `activities_collection` (cobros), `activities_after_collection` (poscobro) y `activities_withdraw` (retiros y transferencias salientes). Requiere configurar cada tipo antes de generar. En esa familia `/v1/reporting/operations/{reportId}/statements` devuelve `record_id` para consultar por `uid` y descargar con `/download?format=CSV`. Los ejemplos de enlaces de notificación pueden apuntar al panel web. La similitud de `available` y `files` no permite trasladar esas rutas, IDs ni requisitos al reporte principal. La CLI no llama esa API. Su habilitación y aporte para particulares siguen sin verificar.
