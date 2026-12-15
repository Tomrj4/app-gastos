# Informe de etapa 1 · 15 de diciembre de 2026

**Resultado:** base de desarrollo y prueba técnica local disponibles. La viabilidad de la captura autónoma sigue abierta. El repositorio contenía únicamente un README de la alternativa Android descartada. Se reemplazó por el proyecto web en etapa de validación.

## Ejecución en el entorno de desarrollo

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

Ver [control de exposición](../security/publicacion.md), [guía Windows](mercado-pago-windows.md) y [matriz de contraste](matriz-mp.md). La API de Otras operaciones sigue sin contrato confirmado.

## Investigación y límites

- Se consultaron fuentes oficiales fechadas en los documentos de [Mercado Pago](../integrations/mercado-pago.md), [Graph](../integrations/graph.md), [BBVA y Ualá](../integrations/bancos.md) e [infraestructura](../architecture/decisiones.md). La documentación regional web de Mercado Pago devolvió 403. La base contractual fue su OpenAPI oficial en GitHub.
- Una consulta HTTP real sin autorización al listado de reportes devolvió 403. No permite distinguir restricción de red de denegación del servicio. No había token configurado. No se realizó ninguna operación autenticada, generación ni descarga real. Las ocho clases de Mercado Pago quedan sin verificar, así como límites y costo del producto para particulares.
- Ualá documenta envío del resumen de crédito y solicitud manual del extracto personal. BBVA menciona e-resumen, pero los avisos informados no detallan consumos. No se verificaron adjuntos ni Prisma vigente. Graph solo tiene diseño y contrato. Ver [matriz](../integrations/cobertura.md).
- No se crearon cuentas, aplicaciones remotas, infraestructura, pagos, transferencias ni suscripciones. No se modificaron configuraciones de las entidades. No hay gasto contratado.

## Acciones requeridas del usuario

1. Confirmar condiciones y costos. Ejecutar la [guía de Windows](mercado-pago-windows.md) localmente con una credencial autorizada. Nunca enviarla por chat.
2. Comparar en privado la actividad con la [matriz](matriz-mp.md). Compartir únicamente JSON de diagnose y conclusiones sin detalles financieros.

## Recomendación

Confirmar primero la cobertura de la cuenta personal. Si aparece una brecha, verificar con el proveedor el alcance y la documentación de Otras operaciones antes de implementar otra fuente. No avanzar con dashboard u otras integraciones en esta prueba.

## Corrección de la integración continua

En la [ejecución de 33a4e8c](https://github.com/Tomrj4/app-gastos/actions/runs/49624103249) el job check pasó. El job windows imprimió PowerShell OK pero terminó con código 1. El último caso negativo verifica precisamente ese código y el ejecutor de Actions propaga el último valor de LASTEXITCODE. Se reprodujo con `pwsh -NoProfile -Command './scripts/Test-MpReport.ps1; exit $LASTEXITCODE'`. Ahora el script devuelve 0 al completar todas las comprobaciones. Los fallos de las aserciones mantienen el error terminante. No se cambió el workflow ni se omitieron pruebas.

La [revisión de publicación](../security/publicacion.md) recoge la auditoría y las propuestas de configuración del repositorio.
