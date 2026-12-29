# Matriz de cobertura · 29 de diciembre de 2026

**Documentado** significa que una fuente oficial describe el canal. **Observado** indica antecedentes de plantillas sin verificación independiente. **Pendiente** requiere verificación en la cuenta. El titular verificó que el CSV descargado por API coincide con el del panel. Esa comparación no garantiza cobertura completa.

La API se prioriza para dinero en cuenta. En las preferencias observadas no apareció una opción de correo para todas las compras y transferencias. El PDF mensual aporta descripción y saldo posterior. Su cobertura se contrasta por separado.

| Entidad y movimiento                        | Canal candidato             | Evidencia y brecha                       | Qué contrastar                                                     |
| ------------------------------------------- | --------------------------- | ---------------------------------------- | ------------------------------------------------------------------ |
| Mercado Pago · compra con saldo             | CSV de cuenta y PDF         | Pendiente                                | Débito, comercio e ID                                              |
| Mercado Pago · tarjeta bancaria externa     | Fuentes del emisor          | Cobertura parcial en MP                  | Priorizar BBVA para sus compras. Separar compra y pago del resumen |
| Mercado Crédito · compra financiada         | Fuente por identificar      | Captura pendiente                        | Distinguir compra de débito por deuda en el PDF                    |
| Mercado Pago · fondeo por débito BBVA       | PDF y actividad oficial     | Dos filas con ID compartido verificadas  | Conservar ingreso de fondos y transferencia enviada                |
| Mercado Pago · rendimientos                 | PDF en pesos                | Descripción observada                    | Comparar con actividad y CSV cuando corresponda                    |
| Mercado Pago · pago QR                      | CSV de cuenta y PDF         | Pendiente                                | Canal QR frente a pago genérico y fondeo                           |
| Mercado Pago · transferencia enviada        | CSV de cuenta y PDF         | Pendiente                                | Salida, contraparte y referencia                                   |
| Mercado Pago · transferencia recibida       | CSV de cuenta y PDF         | Pendiente                                | Entrada y cuenta propia frente a tercero                           |
| Mercado Pago · pago de servicios            | CSV de cuenta y PDF         | Pendiente                                | Prestador, débito y comisión                                       |
| Mercado Pago · devolución                   | CSV de cuenta y PDF         | Pendiente                                | Reversión parcial o total e ID de compra                           |
| Mercado Pago · reintegro                    | CSV de cuenta y PDF         | Pendiente                                | Beneficio diferenciado de devolución                               |
| BBVA · transferencias entrantes y salientes | Graph, avisos               | Observado, automático potencial          | Variantes, ID y precisión de fecha                                 |
| BBVA · DEBIN debitado                       | Graph, avisos               | Observado                                | Vendedor y cuenta                                                  |
| BBVA · Visa                                 | Prisma                      | Histórico                                | Vigencia y diferencia entre autorización y confirmación            |
| BBVA · Visa y Mastercard                    | Aviso de resumen            | Observado, solo totales y vencimiento    | PDF adjunto o enlace autenticado, faltan consumos                  |
| Ualá · transferencias                       | Graph                       | Observado                                | Sentido, plantilla, remitente y referencia                         |
| Ualá · compras con crédito                  | Resumen por correo          | Envío documentado, mensual potencial     | Adjunto, detalle, cuotas y cifrado                                 |
| Ualá · prepaga y QR                         | PUSH excluido, extracto ARS | Solicitud manual documentada             | Separar consumos y QR, averiguar envío periódico personal          |
| Ualá · caja de ahorro ARS                   | Extracto solicitado por mes | Semiautomático si Graph procesa el envío | No cuenta como captura autónoma                                    |

Para la prueba en la cuenta argentina, usá la [matriz de contraste](../testing/matriz-mp.md) fuera de la copia pública.

Ver [Mercado Pago](mercado-pago.md), [bancos](bancos.md), [Microsoft Graph](graph.md) y [método de contraste](../testing/validacion.md). Un canal ausente o una muestra vacía representa información desconocida, nunca saldo cero.
