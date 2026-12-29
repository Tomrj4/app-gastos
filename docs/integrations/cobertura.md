# Matriz de cobertura · 28 de diciembre de 2026

**Documentado** significa que una fuente oficial describe el canal. **Observado** indica antecedentes de plantillas sin verificación independiente. **Pendiente** requiere verificación en la cuenta. El titular validó listado y búsqueda con una cuenta personal argentina. Obtuvo desde el panel un CSV con movimientos positivos y negativos, sin comercio ni descripción. El único tipo observado fue `SETTLEMENT`. El CSV descargado por API coincidió con el del panel. Quedan pendientes la generación por API y el contraste de las ocho clases.

| Entidad y movimiento                        | Canal candidato             | Evidencia y brecha                       | Qué contrastar                                                  |
| ------------------------------------------- | --------------------------- | ---------------------------------------- | --------------------------------------------------------------- |
| Mercado Pago · compra con saldo             | settlement_report           | Pendiente                                | Débito, comercio e ID                                           |
| Mercado Pago · compra con tarjeta           | mismo reporte               | Pendiente                                | Tarjeta, moneda y posible diferencia entre autorización y cargo |
| Mercado Pago · pago QR                      | mismo reporte               | Pendiente                                | Canal QR frente a pago genérico y fondeo                        |
| Mercado Pago · transferencia enviada        | mismo reporte               | Pendiente                                | Salida, contraparte y referencia                                |
| Mercado Pago · transferencia recibida       | mismo reporte               | Pendiente                                | Entrada y cuenta propia frente a tercero                        |
| Mercado Pago · pago de servicios            | mismo reporte               | Pendiente                                | Prestador, débito y comisión                                    |
| Mercado Pago · devolución                   | mismo reporte               | Pendiente                                | Reversión parcial o total e ID de compra                        |
| Mercado Pago · reintegro                    | mismo reporte               | Pendiente                                | Beneficio diferenciado de devolución                            |
| BBVA · transferencias entrantes y salientes | Graph, avisos               | Observado, automático potencial          | Variantes, ID y precisión de fecha                              |
| BBVA · DEBIN debitado                       | Graph, avisos               | Observado                                | Vendedor y cuenta                                               |
| BBVA · Visa                                 | Prisma                      | Histórico                                | Vigencia y diferencia entre autorización y confirmación         |
| BBVA · Visa y Mastercard                    | Aviso de resumen            | Observado, solo totales y vencimiento    | PDF adjunto o enlace autenticado, faltan consumos               |
| Ualá · transferencias                       | Graph                       | Observado                                | Sentido, plantilla, remitente y referencia                      |
| Ualá · compras con crédito                  | Resumen por correo          | Envío documentado, mensual potencial     | Adjunto, detalle, cuotas y cifrado                              |
| Ualá · prepaga y QR                         | PUSH excluido, extracto ARS | Solicitud manual documentada             | Separar consumos y QR, averiguar envío periódico personal       |
| Ualá · caja de ahorro ARS                   | Extracto solicitado por mes | Semiautomático si Graph procesa el envío | No cuenta como captura autónoma                                 |

Para la prueba en la cuenta argentina, usá la [matriz de siete días](../testing/matriz-mp.md) fuera de la copia pública.

Ver [Mercado Pago](mercado-pago.md), [bancos](bancos.md), [Microsoft Graph](graph.md) y [método de contraste](../testing/validacion.md). Un canal ausente o una muestra vacía representa información desconocida, nunca saldo cero.
