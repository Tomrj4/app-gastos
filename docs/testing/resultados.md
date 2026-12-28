# Informe de etapa 1

## Adaptación a la prueba real · 28 de diciembre de 2026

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

**Pendiente de verificación manual.** Resolver la relación entre identificadores, el listado en preparación, los formatos de `files`, el MIME y la equivalencia del nombre con `file_name`. Verificar habilitación y costo de la programación y consultar el 404 con soporte. La existencia de una configuración previa o de permisos diferentes por operación son hipótesis. La clave de deduplicación y la cobertura por clase quedan abiertas.

**Siguiente prueba.** Seguir la [guía de Windows](mercado-pago-windows.md) con el mismo reporte y completar la [matriz](matriz-mp.md) en privado. El procedimiento no requiere generar otro reporte.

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
