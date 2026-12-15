# Plan de validación

## Reproducibilidad sin cuenta

Desde la raíz con Node 24 y npm 11 ejecutar `npm ci`, `npm run check` y `npm run mp -- demo`. Se esperan dos filas simuladas, un PAYMENT y un REFUND, sin medio ni contraparte. Sin variable ni .env, `npm run mp -- check` debe terminar con código 1 y explicación local. La CI no debe poseer secretos. No tomar una demo exitosa como evidencia de cobertura.

## Piloto controlado de Mercado Pago

[Comandos para PowerShell 7](mercado-pago-windows.md) · [Matriz privada de ocho clases](matriz-mp.md). Usar únicamente el JSON de diagnose al compartir salidas.

1. Obtener autorización y comprobar las condiciones del [procedimiento de credenciales](../security/credenciales.md). No realizar pagos de prueba, transferencias, cambios de configuración ni generar movimientos. Usar un período cerrado desde el inicio autorizado. Si no existe actividad esperar a que ocurra naturalmente.
2. En privado, identificar en la actividad oficial operaciones ya existentes para cada una de las ocho filas Mercado Pago de la [matriz](../integrations/cobertura.md). Registrar recuentos esperados por clase y ventana, moneda y sentido. Evitar exponer identificadores, importes o nombres. Para aislar tipos, preferir ventanas cortas con una sola operación conocida. Incluir un día sin actividad como control.
3. Probar check y search. Un listado vacío solo acredita acceso al listado. Si no existe reporte adecuado solicitar uno con request una sola vez. Anotar ID técnico localmente. Consultar status con espera creciente, detener ante failed, error o límites. Si se corta la red, revisar panel y search antes de repetir. Distinguir ID de tarea de ID de reporte.
4. Con done ejecutar analyze o usar entry sobre un available inequívoco. Releer el mismo archivo y comparar conteos. Contrastar con el panel en privado, incluidos faltantes, dirección, importes, referencias y fechas cuando sea posible. La CLI no imprime filas. Si los agregados no bastan, usar el visor oficial disponible o dejar el resultado indeterminado. Nunca inferir QR de PAYMENT ni asumir una fila por operación.
5. Medir latencia hasta aparición, zona del reporte y duplicados en bordes de ventanas contiguas. Separar devoluciones parciales, comisiones y compras anuladas. Si faltan operaciones, verificar período, página, retraso y habilitación antes de concluir. No provocar límites mediante carga.
6. Conservar localmente solo lo imprescindible. Documentar hallazgos sin tokens, archivos reales, IDs ni capturas. Reproducir cambios de contrato con un fixture inventado antes de modificar el cliente.

| Clase                        | Muestras esperadas | Correspondencias inequívocas | Omisiones o duplicados | Retraso | Conclusión |
| ---------------------------- | -----------------: | ---------------------------: | ---------------------- | ------- | ---------- |
| Una fila por clase y ventana |                  — |                            — | —                      | —       | Pendiente  |

Marcar **observada** solo con evidencia concordante. Usar **parcial** si faltan campos o eventos, **sin muestra** si no ocurrió el tipo, **bloqueada** si no hay permiso y **no observada en la ventana** ante ausencia contrastada. Un éxito aislado no garantiza cobertura futura.

## Piloto de correo posterior a la revisión

- Pedir consentimiento con alcance explícito. Probar primero metadatos y después lectura solo de plantillas autorizadas. Contrastar remitentes, firma y asunto actuales, presencia de adjuntos y diferencias entre aviso y detalle. Construir ejemplos sintéticos sin reenviar correos reales.
- Simular paginación, cambio de carpeta, eliminación, cursor inválido, 429, caída entre páginas y revocación. Verificar recuperación sin duplicados, sin leer cuerpos ajenos, con el navegador cerrado. Comprobar alerta y desconexión.
- Para cada tarjeta contrastar autorización, resumen, compra en cuotas, pago y devolución. Para Ualá verificar por separado QR, prepaga y crédito. Probar archivos activos o inválidos solo con fixtures inertes. No declarar automatización si requiere pedir el documento cada mes.
