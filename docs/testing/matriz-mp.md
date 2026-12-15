# Matriz privada de contraste · Mercado Pago Argentina

Trabajá con la misma ventana de siete días en la actividad del titular y el reporte. Copiá esta plantilla **fuera del repositorio** o dentro de `private/` en un equipo confiable. Nunca completes la copia pública con actividad real. No generes operaciones para llenar casilleros.

| Movimiento observado   | Casos en actividad | Coincidencias únicas | Faltantes / duplicados | Qué comprobar localmente                             | Otras operaciones | Resultado |
| ---------------------- | -----------------: | -------------------: | ---------------------- | ---------------------------------------------------- | ----------------- | --------- |
| Compra con saldo       |                  — |                    — | —                      | Débito y fuente de fondos                            | Sin verificar     | Pendiente |
| Compra con tarjeta MP  |                  — |                    — | —                      | Instrumento, autorización y cargo firme              | Sin verificar     | Pendiente |
| Pago QR                |                  — |                    — | —                      | Canal QR y medio de fondeo                           | Sin verificar     | Pendiente |
| Transferencia enviada  |                  — |                    — | —                      | Sentido de salida, referencia, cuenta propia o ajena | Sin verificar     | Pendiente |
| Transferencia recibida |                  — |                    — | —                      | Sentido de entrada y referencia                      | Sin verificar     | Pendiente |
| Pago de servicio       |                  — |                    — | —                      | Prestador y comisiones separadas                     | Sin verificar     | Pendiente |
| Devolución             |                  — |                    — | —                      | Parcial o total y asociación con compra              | Sin verificar     | Pendiente |
| Reintegro              |                  — |                    — | —                      | Beneficio separado de devolución                     | Sin verificar     | Pendiente |

**Criterio.** Registrar por separado recepción de la solicitud, archivo disponible, lectura correcta y cobertura. La CLI privada da agregados. Para una correspondencia individual verificá en el panel o visor oficial la referencia estable y el sentido, moneda, fecha y medio. Si la fuente no permite verificarlos, marcá indeterminado. No emparejes por fecha e importe solamente. Un pago QR con saldo puede tener dos atributos, evitá sumarlo dos veces. Revisá el desfase entre operación y contabilización, especialmente en los extremos de la ventana.

- **Observado** si hay evidencia inequívoca de la clase. **Parcial** si faltan operaciones o campos para distinguirlas.
- **Sin muestra** si no ocurrió. **No observado en la ventana** si ocurrió y falta tras contrastar desfase, rango y posibles páginas. **Bloqueado** si faltó acceso. **Indeterminado** ante ambigüedad.
- No deducir cobertura general de una sola semana. Validar repetibilidad de la lectura y clasificación con datos naturalmente disponibles. Una segunda fuente solo aporta cobertura si agrega hechos ausentes o evidencia verificable sin duplicar el reporte principal.
- Para comunicar resultados usá el diagnóstico [del procedimiento](mercado-pago-windows.md) y, si lo deseás, una conclusión cualitativa sin cantidades ni detalles personales. No publiques esta matriz completada.
