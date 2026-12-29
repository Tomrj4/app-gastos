# Arquitectura objetivo y modelo conceptual

Hoy la CLI consulta reportes o analiza CSV y resúmenes locales sin persistencia. El resto de este documento describe el diseño futuro para Argentina. Español local, ARS como moneda principal y America/Argentina/Buenos_Aires por defecto. Una fuente fallida no frena las demás.

```text
Programador del servidor → coordinador → adaptador Graph o reportes
    → fuente (plantilla bancaria o archivo) → evento mínimo + checkpoint
    → normalización → deduplicación técnica → conciliación financiera
    → reglas de categoría → PostgreSQL → API autorizada → PWA
```

El proveedor resuelve transporte y autenticación. Cada fuente reconoce formatos, valida y extrae hechos. El núcleo trabaja con eventos tipados sin HTML, OAuth ni dependencias de interfaz. Conservar la evidencia mínima antes de avanzar cursores permite reanudar. Una futura carga manual opcional de efectivo sería otra fuente.

## Relaciones

| Entidad                                             | Responsabilidad y vínculos                                                                                                                                                   |
| --------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| User, Workspace, WorkspaceMember                    | Identidad, espacio personal o de hogar y pertenencia única por par con rol. Verificar acceso y alcance en cada lectura y escritura                                           |
| FinancialInstitution, FinancialAccount, PaymentCard | Catálogo de entidades, cuentas por espacio y tarjetas vinculadas. Registrar titularidad e identificadores protegidos, tarjeta solo por alias y últimos cuatro                |
| IntegrationConnection                               | Usuario autorizante, espacio, proveedor, alcance, estado, inicio de cobertura, referencia a secretos y cursores por fuente. Una casilla puede servir a varias instituciones  |
| SynchronizationRun                                  | Conexión, fuente, ventana, intentos, tiempos, contadores, error sanitizado, próxima ejecución y último éxito                                                                 |
| RawFinancialEvent                                   | Identificador técnico, conexión, fuente, versión, huella, fecha de recepción y evidencia mínima con vencimiento. Un resumen origina múltiples líneas                         |
| Transaction, TransactionSource                      | Movimiento canónico y vínculo muchos a muchos con eventos y líneas, grado de confianza, criterio y estado de revisión                                                        |
| Category, CategorizationRule                        | Catálogo del espacio y reglas deterministas priorizadas y versionadas. Preservar correcciones manuales                                                                       |
| InstallmentPlan, CardStatement                      | Compra original, total, calendario y cuotas identificadas por número. Resumen por tarjeta y período con cierre, vencimiento, mínimos, saldos por moneda y líneas conciliadas |

Transaction incluye ID interno, workspace, entidad, cuenta y tarjeta opcional, magnitud exacta, moneda original, dirección, tipo, fecha de operación y de contabilización por separado, comercio o contraparte, descripción mínima, categoría, estado, referencia externa, conciliación y tiempos de alta y modificación. Diferenciar gasto, ingreso, transferencia propia, enviada a tercero o recibida, pago de tarjeta, devolución, reintegro, comisión, interés, débito automático y ajuste. Pendiente, confirmado, anulado y excluido son estados. Campos desconocidos quedan nulos. Sin fuente completa no publicar saldo exacto.

Instantes en UTC (timestamptz), mostrados en zona del usuario. Si solo hay día civil, guardar DATE y precisión día sin inventar hora. Distinguir día informado y momento de recepción. Importes en bigint de unidades menores por moneda, serializados como texto en JSON. ARS y USD tienen dos decimales. Validar escala de otras monedas antes de convertir, sin redondeos implícitos ni sumar monedas distintas. Sin inventario de divisas o inversiones.

## Exactitud

1. Imponer unicidad por conexión, fuente, ID estable de evento y versión o línea. Si falta ID, huella con clave del contenido normalizado para detectar reentregas probables. Dos operaciones idénticas pueden ser válidas. Conservar ambigüedad cuando no pueda probarse reentrega.
2. Conciliar fuentes por referencia estable de operación en su ámbito. Como evidencia adicional usar dirección, cuenta, tarjeta, moneda, importe, fecha con su precisión, contraparte y comercio. Nunca fusionar solo por día e importe. En conflictos conservar enlaces candidatos para revisión, separar provisionales de totales confirmados. Un aviso de autorización y un cargo firme compatibles representan etapas del mismo hecho.
3. Vincular ambos lados de una transferencia propia con titularidad verificada, cuentas registradas, referencia y sentidos opuestos. BBVA → Mercado Pago por ARS 100.000 y compra posterior por ARS 30.000 dejan ARS 30.000 de gasto y cero ingreso por el traslado. Si falta evidencia, dejar pendiente.
4. Para tarjeta separar gasto por compra, cuotas por período, flujo efectivo de pago y compromiso futuro. Pagar el resumen cancela deuda sin segundo gasto. Intereses y cargos sí se registran por separado. Asociar devoluciones parciales, anulaciones y beneficios al origen cuando sea demostrable. Un total de resumen solo sirve para control.

## Movimientos y operaciones

Un **movimiento de cuenta** es una fila que cambia el saldo. Una **operación financiera** puede explicar varias filas en una o más fuentes. Un **gasto o ingreso económico** requiere conocer el motivo de la operación. El signo por sí solo indica un cambio de saldo.

El titular verificó una transferencia financiada por débito de BBVA. En un ejemplo ficticio, Mercado Pago muestra un ingreso de $5.000 y una transferencia enviada de $5.000 con la misma referencia. El saldo vuelve al punto inicial. Se conservan las dos filas y su posición. El fondeo no acredita un ingreso económico y el envío necesita contexto para saber si hubo consumo. En el futuro podrán vincularse ambas filas con el débito de BBVA, sin fusionarlas por ID, importe o día. La misma cautela aplica a transferencias recibidas.

Para una compra financiada se distingue el consumo del posterior pago de tarjeta o cuota de Mercado Crédito. Si ya se registró la compra, pagar capital cancela deuda. Solo se reconoce por separado un interés o cargo comprobado. Un débito por deuda tampoco permite reconstruir por sí solo la compra original.

## Importación manual prevista

La web combinará APIs oficiales y correo autorizado con carga manual de PDF, CSV y XLSX según la entidad. El usuario verá formato, período, validaciones y una vista previa antes de importar. Se comprobará si el archivo ya se importó y se separarán filas nuevas, posibles enriquecimientos y coincidencias ambiguas para revisión.

Un PDF mensual podrá agregar descripciones, contrapartes documentadas y saldos a registros de la API. Se preservará el origen de cada dato y se admitirán diferencias de cobertura. Los errores de conciliación bloquearán la importación hasta su revisión. El usuario deberá confirmar explícitamente los cambios y podrá consultar el historial. La CLI actual solo valida cada documento por separado.

## Recuperación autónoma

Scheduler externo autenticado, independiente de la PWA. Tomar un bloqueo con vencimiento y generación por conexión y fuente en PostgreSQL. Renovar durante el trabajo y rechazar escrituras de un ejecutor vencido. Procesar una página por transacción con eventos, estado y cursor. Reanudar desde el último commit. Para reportes persistir ventana, ID de tarea, próximo sondeo y archivo ya procesado. Ante POST incierto verificar listado antes de regenerar. No mantener un proceso esperando una tarea remota.

Reintentar GET transitorios con espera exponencial acotada, dispersión y Retry-After. Persistir próxima ejecución y recuperar ventanas perdidas en orden con solapamiento controlado. Aislar formatos desconocidos. Renovar tokens bajo bloqueo, suspender ante revocación. Exponer por fuente última ejecución exitosa, atraso, cobertura incompleta, error o reconexión requerida. Desconexión y borrado deben invalidar trabajos en vuelo.
