# BBVA y Ualá · Fuentes consultadas el 15 de diciembre de 2026

## Ualá Argentina

Las [preguntas frecuentes](https://www.uala.com.ar/preguntas-frecuentes) distinguen productos. También se consultaron [caja de ahorro](https://www.uala.com.ar/caja-de-ahorro) y [tarjeta de crédito](https://www.uala.com.ar/tarjeta-de-credito).

- **Posible automatización mensual.** En “¿Dónde puedo consultar el resumen de la tarjeta?” Ualá indica que lo envía al email registrado hasta cinco días antes del vencimiento. También menciona envío tras cada cierre. Verificar en Outlook si llega como documento, enlace o aviso, si requiere autenticación y si contiene cada consumo. No atribuirle compras de prepaga ni QR con saldo.
- **Transferencias.** El titular observa correo. Revisar un ejemplo de cada sentido y avisos de rechazo. No extrapolar descripciones de Ualá Empresas a particulares. No hay remitente personal validado para habilitar todavía.
- **Contingencia semiautomática.** “¿Cómo pido el resumen de mis movimientos?” indica tocar saldo en pesos → Documentos de la cuenta → Resúmenes → mes. Llega por correo. La selección es manual aunque Graph pudiera procesarlo después. La FAQ describe un envío automático mensual de cuenta en la sección de Empresas. No se verificó opción equivalente para caja de ahorro personal. Consultar a soporte si ofrece adhesión periódica y si distingue compras, QR y servicios.
- **Manual.** Consultar comprobantes en la app o descargar el resumen. Para compras y QR el titular solo observó PUSH, excluido del proyecto. No se identificó un aviso personal por operación que cubra ambos automáticamente.
- **APIs.** [Ualá Bis](https://developers.ualabis.com.ar/) documenta cobros de comercios. Las [API del BCRA](https://www.bcra.gob.ar/apis-banco-central/) publican deudores, cheques, estadísticas y transparencia. Ninguna de esas páginas documenta lectura del historial privado del titular. La [documentación de Belvo](https://developers.belvo.com/) muestra productos en Brasil y México, sin acreditar Ualá Argentina. Antes de considerar agregación exigir cobertura AR por producto, consentimiento revocable, lectura sin entregar claves, frecuencia, costo dentro del límite y condiciones de tratamiento. No se verificó proveedor elegible. Fini no se usó como prueba.

## BBVA Argentina

La [guía oficial de resúmenes Visa y Mastercard](https://www.bbva.com.ar/economia-para-tu-dia-a-dia/ef/tarjeta-de-credito/como-ver-el-resumen-de-tarjetas-visa-y-mastercard.html) describe Banca Online y PDF, y menciona e-resumen por correo en términos generales. En los mensajes observados por el titular solo hay saldos ARS/USD, mínimo, vencimiento y un enlace. Confirmar con el banco si cada plástico admite PDF adjunto periódico. Verificar metadatos de adjuntos con consentimiento. No abrir enlaces desde el backend, reutilizar sesiones ni inferir que se pueden descargar sin autenticación. Sin adjunto o API autorizada no está resuelta la recuperación autónoma del detalle.

Plantillas candidatas según la auditoría del titular, aún sin muestras procesadas por la aplicación:

| Remitente                       | Asunto o fragmento                                                    | Campos a validar                                                                             |
| ------------------------------- | --------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| avisos@bbva.com.ar              | Realizaste una transferencia / AVISO TRANSFERENCIA INMEDIATA DEBITADA | Destinatario, fecha, referencia, motivo, importe y origen según versión                      |
| mismo                           | AVISO TRANSFERENCIA INMEDIATA ACREDITADA                              | Fecha, cuenta, origen e importe                                                              |
| mismo                           | AVISO DEBIN DEBITADO                                                  | Fecha, cuenta, vendedor e importe                                                            |
| mismo                           | Ya podes descargar tu resumen de tarjeta Visa BBVA / Mastercard BBVA  | Período si figura, vencimiento y totales, sin imputar un gasto                               |
| prismahome@prismasystems.com.ar | Nuevos consumos de sus tarjetas                                       | Histórico Visa, verificar vigencia, emisor, comercio, importe, hora, últimos cuatro y cuotas |

El remitente por sí solo no acredita autenticidad. Una autorización puede expirar o revertirse. No se confirmó un canal equivalente para consumos individuales Mastercard.
