# Informe de etapa 1

## Resumen mensual de Mercado Pago en Windows · 29 de diciembre de 2026

En la prueba privada de `709989e`, PDF.js extrajo el texto del resumen oficial y el lector devolvió `formato_incompatible`. Se reprodujo el rechazo con un PDF inventado y se corrigió la lectura del encabezado de tres líneas, los totales por etiqueta y las descripciones centradas.

Pasaron las 111 pruebas de Vitest. Además de conciliar al centavo, se verificó el texto exacto de cada descripción, incluso en dos filas consecutivas con la misma fecha y referencia. Desplazar una línea fuera de su columna o del centro de la fila produce `fila_invalida` aun con saldos correctos.

**Validación externa de [`e038043`](https://github.com/Tomrj4/app-gastos/commit/e0380438f0cd279cc75bbeca3bec0f7d9489dec0).** El titular ejecutó el lector de forma independiente sobre un PDF oficial de Mercado Pago. Comparó cada movimiento con sus celdas originales. Coincidieron las fechas, las descripciones multilínea, los identificadores, los importes, los saldos posteriores y las posiciones en el documento. La conciliación fue exacta y se conservaron ambos movimientos de cada par con igual referencia, igual importe absoluto y signos opuestos.

**Validación final en Windows.** El titular ejecutó [la CLI completa](mercado-pago-windows.md) con el mismo PDF oficial, sin token. `statement` leyó todos los movimientos y concilió al centavo cada saldo posterior, las entradas, las salidas y el saldo final. `diagnose statement` confirmó el resultado sin revelar datos del resumen. Esta conciliación comprueba la coherencia interna del documento. La cobertura de la API se evalúa por separado.

## Auditoría y resumen mensual · 29 de diciembre de 2026

La auditoría inicial comparó `1cd3c51` del [PR #3](https://github.com/Tomrj4/app-gastos/pull/3) con el saneamiento y la primera versión del lector, antes de adaptar el formato del PDF oficial. Las pruebas automatizadas usan exclusivamente datos inventados.

| Indicador                                               | Base | Tras saneamiento | Con PDF |
| ------------------------------------------------------- | ---: | ---------------: | ------: |
| Pruebas de Vitest aprobadas                             |   95 |               95 |     109 |
| Dependencias directas de ejecución de terceros          |    2 |                2 |       3 |
| Líneas TypeScript de ejecución, sin pruebas ni fixtures |  922 |              926 |    1244 |

- Se unificaron tres validaciones de IDs de entrada y se concentró el control del nombre de descarga en el destino HTTP. Se mantiene la validación independiente de metadatos antes de buscar. El CSV personal convierte una vez el importe principal. La prueba de normalización dejó de separar columnas manualmente. Git ahora excluye PDF con cualquier combinación de mayúsculas.
- Se conservaron los contratos de Mercado Pago, los rechazos de seguridad, las pruebas de regresión y el contrato documental de correo sin ejecución. No se justificó unificar los formatos de origen ni introducir un sistema de importadores.
- El código nuevo separa extracción acotada con [PDF.js](../architecture/decisiones.md) e interpretación financiera. CSV y PDF comparten validación de fechas civiles y centésimas enteras. Se probó un PDF generado en memoria con dos páginas, encabezados repetidos, una descripción en dos líneas y dos movimientos opuestos con referencia compartida. Se verificaron errores de fechas, importes, saldos parciales, entradas, salidas, saldo final y documento incompatible.
- El asistente de PowerShell verificó lectura local, salida anonimizada y código 1 ante una diferencia de un centavo. La [guía](mercado-pago-windows.md) explica los límites y la prueba de la CLI en Windows.

## Descarga por nombre exacto · 28 y 29 de diciembre de 2026

**Comprobado por el titular en producción.** El listado y la lectura de programación funcionaron. El detalle de la tarea devolvió `available`, un ID distinto del consultado, un JSON y un CSV. Al filtrar `/search` por el nombre exacto del CSV apareció un único reporte con ID, `processed` y `CSV`. La descarga directa por la ruta oficial devolvió HTTP 200, `text/csv` y un archivo no vacío. El SHA-256 coincidió con el de la copia del panel. No se publican nombres, identificadores, huellas ni configuración privada.

**Investigación.** Con el cliente anterior se reprodujo `esquema_incompatible` en `status` usando una cadena interna vacía o con espacios. Además, el selector anterior rechazaba la extensión complementaria `.json`. Para `entry` el mensaje anterior agrupaba varias causas de ambigüedad. El nuevo [diagnóstico por motivo](../integrations/mercado-pago.md#ambigüedad-de-entry) permite diferenciarlas sin publicar la paginación.

**Pruebas de la CLI.** Pasaron 95 pruebas de Vitest, TypeScript y Biome. También se ejecutó el asistente de PowerShell con una credencial ficticia y respuestas simuladas para `diagnose status`, `resolve`, `analyze` y `diagnose entry`. El transporte sintético reproduce la selección explícita y verifica la secuencia de GET por tarea, nombre exacto y archivo. Se comprobó que el cliente rechaza páginas incompletas, nombres o formatos incompatibles, resultados adicionales y cambios del ID elegido. No se usaron credenciales de Mercado Pago ni archivos del titular.

**Seguimiento del 29 de diciembre.** El titular obtuvo `archivo_ambiguo` (`offset_no_inicial`) en `resolve`. Tanto sin paginación explícita como con `offset=0&limit=30`, la búsqueda por nombre devolvió `offset=1`, `limit=30`, `total=1` y una fila. Se reprodujo el fallo y se comprobó la corrección con respuestas simuladas. La búsqueda por ID sigue exigiendo `offset=0`.

**Validación final en Windows.** El titular se autenticó con la CLI y consultó el listado y el detalle por la API oficial. `diagnose status` reconoció el estado interno vacío. `resolve` identificó un único reporte disponible en formato CSV por coincidencia exacta del nombre. Tras la selección explícita, `analyze` repitió la verificación, descargó el archivo y lo analizó en memoria sin errores de interpretación de fechas o importes.

**Alcance.** Se verificó la lectura de un reporte existente. El CSV carecía de moneda y contraparte, y el medio de pago no siempre figuraba. Quedan pendientes la [cobertura por clase](matriz-mp.md) y la generación automática de reportes.

## Primera adaptación del detalle anidado · 28 de diciembre de 2026

**Conclusión.** Se comprobó que el panel permite acceder a movimientos de una cuenta personal argentina. Todavía falta demostrar que el flujo por API permite recuperarlos de forma periódica y con cobertura suficiente.

| Evidencia                                         | Alcance y resultado                                                                                                                                                                                                                                                                                     |
| ------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Titular, Windows y PowerShell 7, cliente anterior | TypeScript, Biome y 71 pruebas aprobadas. `check` autorizado, `list` HTTP 200, `diagnose list` y `diagnose search` correctos. POST puntual HTTP 404.                                                                                                                                                    |
| Titular, reporte del panel                        | El listado falló durante la preparación y después aceptó una tarea `processed` con `report_id` nulo. El detalle directo devolvió `available`, ID diferente, `report` y dos archivos. La CLI anterior rechazó ese esquema.                                                                               |
| Titular, descarga manual                          | Siete días, doce columnas, signos positivos y negativos, `SETTLEMENT`, sin comercio ni descripción. No se incorporaron filas o respuestas reales.                                                                                                                                                       |
| Documentación regional                            | Métodos, rutas, filtros por nombre y por ID, formatos CSV/XLSX y programación diaria, semanal o mensual. [Fuentes y límites](../integrations/mercado-pago.md).                                                                                                                                          |
| Validación local de este cambio                   | Node 24.22.3, npm 11.19.1, instalación limpia, TypeScript estricto, Biome, 90 pruebas de Vitest, demo, PowerShell 7.7.1 y controles de publicación. `npm audit` no informó vulnerabilidades conocidas.                                                                                                  |
| Simulaciones                                      | Ambos contratos, discrepancia de IDs, metadatos ambiguos, tipos y destinos rechazados, coincidencia exacta en búsqueda y consulta de configuración de solo lectura. CSV sintético con decimales exactos, fecha civil y UTC, celdas vacías y referencias repetidas. El diagnóstico omite datos privados. |

La [CI en Linux y Windows](https://github.com/Tomrj4/app-gastos/actions/workflows/ci.yml) comprueba el código sin credenciales. El estado de cada revisión se consulta en los checks del PR. No se hicieron solicitudes autenticadas reales ni se modificaron cuentas en esta intervención.

En esta primera ronda quedaban por comprobar los formatos, el MIME y la equivalencia del nombre con `file_name`. La ronda de descarga por nombre documentada arriba aportó esa evidencia para el reporte existente. El listado en preparación y la clave de deduplicación siguen sin verificar.

## Antecedentes · 15 de diciembre de 2026

**Resultado:** base de desarrollo y prueba técnica local disponibles. La viabilidad de la captura autónoma sigue abierta. El repositorio contenía únicamente un README de la alternativa Android descartada. Se reemplazó por el proyecto web en etapa de validación.

## Validación local inicial

| Control                                                  | Resultado                                                                                          |
| -------------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| Node 24.22.3, npm 11.19.1, instalación limpia con npm ci | Correcta, tres workspaces                                                                          |
| npm run check                                            | TypeScript estricto y Biome correctos. Vitest ejecutó 47 pruebas en tres archivos, todas aprobadas |
| npm run mp -- demo                                       | CSV ficticio de dos filas, PAYMENT y REFUND. Detectó ausencia de medio y contraparte               |
| npm run mp -- check sin token                            | Rechazo local esperado, código 1 sin petición                                                      |
| npm audit                                                | Cero vulnerabilidades conocidas reportadas en la consulta                                          |
| GitHub Actions                                           | Ver diagnóstico de la primera ejecución al final                                                   |

Se probaron con transporte **simulado** el listado, creación de reporte, estado, descarga, selección por ID, tiempos de operación con zona, errores HTTP, validación de respuestas y límites de bytes. Los CSV sintéticos cubren estructuras inválidas, privacidad, campos faltantes y decimales exactos. No se usaron datos financieros reales.

### Ampliación de la prueba de Mercado Pago

Se verificaron los cinco pares método y ruta contra OpenAPI y se agregó un modo de diagnóstico de solo lectura. PowerShell 7.7.1 en Linux ejecutó la prueba sin conexión. También se probaron los bloques de la guía con un transporte temporal simulado y una credencial ficticia. Se observó un solo POST de reporte con 168 horas de diferencia entre extremos. El resultado inicial de Windows se detalla al final.

Ver [control de exposición](../security/publicacion.md), [guía Windows](mercado-pago-windows.md) y [matriz de contraste](matriz-mp.md). En esa fecha todavía no se había localizado el contrato de Otras operaciones.

## Investigación y límites

- Se consultaron fuentes oficiales fechadas en los documentos de [Mercado Pago](../integrations/mercado-pago.md), [Graph](../integrations/graph.md), [BBVA y Ualá](../integrations/bancos.md) e [infraestructura](../architecture/decisiones.md). La documentación regional web de Mercado Pago devolvió 403. La base contractual fue su OpenAPI oficial en GitHub.
- En la exploración inicial, una consulta sin autorización devolvió 403. La primera prueba autenticada del titular se detalla más abajo. Los límites y el costo para cuentas personales siguen pendientes.
- Ualá documenta envío del resumen de crédito y solicitud manual del extracto personal. BBVA menciona e-resumen, pero los avisos informados no detallan consumos. No se verificaron adjuntos ni Prisma vigente. Graph solo tiene diseño y contrato. Ver [matriz](../integrations/cobertura.md).
- No se crearon cuentas, aplicaciones remotas, infraestructura, pagos, transferencias ni suscripciones. No se modificaron configuraciones de las entidades. No hay gasto contratado.

## Plan original de la primera prueba

1. Repetir `check` con el cliente corregido. Confirmar condiciones y costos. Ejecutar la [guía de Windows](mercado-pago-windows.md) localmente con una credencial autorizada. Nunca enviarla por chat.
2. Comparar en privado la actividad con la [matriz](matriz-mp.md). Compartir únicamente JSON de diagnose y conclusiones sin detalles financieros.

## Recomendación

Confirmar primero la cobertura de la cuenta personal. Si aparece una brecha, verificar con el proveedor el alcance y la documentación de Otras operaciones antes de implementar otra fuente. No avanzar con dashboard u otras integraciones en esta prueba.

## Corrección de la integración continua

En la [ejecución de 33a4e8c](https://github.com/Tomrj4/app-gastos/actions/runs/49624103249) el job check pasó. El job windows imprimió PowerShell OK pero terminó con código 1. El último caso negativo verifica precisamente ese código y el ejecutor de Actions propaga el último valor de LASTEXITCODE. Se reprodujo con `pwsh -NoProfile -Command './scripts/Test-MpReport.ps1; exit $LASTEXITCODE'`. Ahora el script devuelve 0 al completar todas las comprobaciones. Los fallos de las aserciones mantienen el error terminante.

La [revisión de publicación](../security/publicacion.md) recoge la auditoría y las propuestas de configuración del repositorio.

## Primera prueba autenticada y corrección · 18 de diciembre de 2026

El titular informó que PowerShell 7 en Windows pasó TypeScript, Biome, las 47 pruebas iniciales, la demo y el asistente. La CLI recibió HTTP 404 en GET base. Un GET directo a `/v1/account/settlement_report/list` con el mismo token recibió HTTP 200. Esta intervención usó respuestas simuladas para probar listado, búsqueda paginada, generación, estado y descarga. Quedaron pendientes la obtención del CSV y el contraste de cobertura. [Contrato regional y diferencias con OpenAPI](../integrations/mercado-pago.md).

El checkout de Windows con `core.autocrlf=true` había provocado 36 errores de formato. Se fijó LF en Git y Biome. Ahora el job Windows ejecuta TypeScript, Biome y Vitest además del asistente de PowerShell. El job Linux conserva sus controles.
