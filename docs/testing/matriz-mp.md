# Matriz privada de contraste · Mercado Pago Argentina

Compará la actividad oficial y cada fuente en el período común. Si el CSV abarca siete días y el PDF un mes, no compares sus totales completos. La conciliación interna del PDF sí abarca todo el mes. Copiá esta plantilla **fuera del repositorio** o dentro de `private/` en un equipo confiable. Nunca completes la copia pública con actividad real. No generes operaciones para llenar casilleros.

Registrá por separado qué fuente funcionó (panel, CSV local, búsqueda, descarga por API, PDF mensual) y si coincidieron período, zona y columnas. En la muestra del panel todas las filas tenían `SETTLEMENT`. Los signos, `credit_card`, `available_money` y los vacíos no permiten completar la matriz por sí solos. Para tarjetas, anotá por separado las emitidas por Mercado Pago y las externas vinculadas. Si hubo rendimientos, comisiones, retiros u otros movimientos, agregá filas en tu copia privada.

| Movimiento observado   | Casos en actividad | Coincidencias únicas | Faltantes / duplicados | Qué comprobar localmente                             | Otras operaciones | Resultado |
| ---------------------- | -----------------: | -------------------: | ---------------------- | ---------------------------------------------------- | ----------------- | --------- |
| Compra con saldo       |                  — |                    — | —                      | Débito y fuente de fondos                            | Sin verificar     | Pendiente |
| Compra con tarjeta     |                  — |                    — | —                      | Instrumento, autorización y cargo firme              | Sin verificar     | Pendiente |
| Pago QR                |                  — |                    — | —                      | Canal QR y medio de fondeo                           | Sin verificar     | Pendiente |
| Transferencia enviada  |                  — |                    — | —                      | Sentido de salida, referencia, cuenta propia o ajena | Sin verificar     | Pendiente |
| Transferencia recibida |                  — |                    — | —                      | Sentido de entrada y referencia                      | Sin verificar     | Pendiente |
| Pago de servicio       |                  — |                    — | —                      | Prestador y comisiones separadas                     | Sin verificar     | Pendiente |
| Devolución             |                  — |                    — | —                      | Parcial o total y asociación con compra              | Sin verificar     | Pendiente |
| Reintegro              |                  — |                    — | —                      | Beneficio separado de devolución                     | Sin verificar     | Pendiente |

Para una transferencia financiada por BBVA, buscá por separado el débito bancario, el fondeo en Mercado Pago y la salida. Anotá si las dos filas del PDF comparten referencia. Para Mercado Crédito registrá por separado la evidencia de compra y los pagos de deuda. Conservá la fecha civil del PDF sin asignar hora.

**Criterio.** Registrar por separado recepción de la solicitud, archivo disponible, lectura correcta y cobertura. La CLI privada da agregados. Para una correspondencia individual verificá en el panel o visor oficial la referencia estable y el sentido, moneda, fecha y medio. Si la fuente no permite verificarlos, marcá indeterminado. No emparejes por fecha e importe solamente. Un pago QR con saldo puede tener dos atributos, evitá sumarlo dos veces. Revisá el desfase entre operación y contabilización, especialmente en los extremos de la ventana.

- **Observado** si hay evidencia inequívoca de la clase. **Parcial** si faltan operaciones o campos para distinguirlas.
- **Sin muestra** si no ocurrió. **No observado en la ventana** si ocurrió y falta tras contrastar desfase, rango y posibles páginas. **Bloqueado** si faltó acceso. **Indeterminado** ante ambigüedad.
- Compará fecha de operación, aprobación y liberación con sus respectivos desplazamientos. Una fecha de liberación vacía no prueba rendimiento. No asignes moneda si falta evidencia.
- Para ventanas solapadas ya disponibles, compará repeticiones dentro de cada archivo y entre archivos. Registrá referencias vacías, repetidas, varios importes por referencia y cambios de estado. Conservá las filas en duda. `SOURCE_ID` no tiene unicidad global comprobada.
- No deducir cobertura general de una sola semana. Validar repetibilidad de la lectura y clasificación con datos naturalmente disponibles. Una segunda fuente solo aporta cobertura si agrega hechos ausentes o evidencia verificable sin duplicar el reporte principal.
- Para comunicar resultados usá el diagnóstico [del procedimiento](mercado-pago-windows.md) y, si lo deseás, una conclusión cualitativa sin cantidades ni detalles personales. No publiques esta matriz completada.
