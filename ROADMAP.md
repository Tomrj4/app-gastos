# Hoja de ruta

**Prioridad inmediata** · Validar en privado el resumen mensual y, por separado, la CLI del [PR #3](https://github.com/Tomrj4/app-gastos/pull/3) con la [guía local](docs/testing/mercado-pago-windows.md). La prueba directa de la API ya confirmó la descarga por nombre.

## 1 · Verificar la información disponible

- [x] Monorepo, controles locales, CI definida, CLI de reportes y contrato de correo.
- [x] Documentar hipótesis, privacidad, arquitectura y límites de fuentes.
- [x] Rutas de settlement_report contrastadas con OpenAPI. CLI con diagnóstico y prueba PowerShell preparada.
- [x] Comprobar el acceso autenticado al listado de Mercado Pago. La prueba local obtuvo HTTP 200 en `GET /settlement_report/list`.
- [x] Confirmar búsqueda autenticada y obtención manual de un CSV de siete días desde el panel. Probar detalle anidado y CSV local con datos inventados.
- [x] Verificar por API el detalle con JSON y CSV, la búsqueda por nombre exacto y la descarga. El titular confirmó que el SHA-256 coincide con el archivo del panel.
- [x] Consultar la programación en modo lectura y distinguir la frecuencia configurada de la activación.
- [x] Leer resúmenes PDF de Mercado Pago en memoria y conciliar por fila y período con documentos sintéticos.
- [ ] Volver a probar el PDF oficial tras adaptar el lector al encabezado de tres líneas y las descripciones centradas. Comparar movimientos de dinero en cuenta entre API, actividad y resumen sobre el período común.
- [ ] Priorizar las fuentes de BBVA para sus compras financiadas. Investigar dónde observar la compra original de Mercado Crédito además del débito posterior.
- [ ] Probar `resolve` y `analyze` con selección explícita en Windows. Confirmar la representación de `report.status` y el motivo de `archivo_ambiguo` en `entry` si vuelve a ocurrir.
- [ ] Aclarar el vínculo entre identificadores y observar el listado durante la preparación si se presenta otra oportunidad. Confirmar el 404 del POST, permisos, cuotas, costos y viabilidad de reportes programados para particulares.
- [ ] Contrastar las ocho clases con la actividad oficial, incluidas tarjetas vinculadas. Medir retrasos, colisiones de referencias y solapamientos antes de deduplicar.
- [ ] Evaluar el aporte del [contrato de Otras operaciones](docs/integrations/mercado-pago.md) para brechas comprobadas y confirmar habilitación antes de integrar.
- [ ] Confirmar canal vigente de Prisma y contenido de resúmenes BBVA y Ualá. Registrar si existe adjunto procesable sin interacción y qué falta en QR y tarjeta.
- [ ] Revisar la matriz con el titular. Decidir qué fuentes permiten autonomía suficiente. No habilitar la etapa siguiente automáticamente.

## 2 · Tras la revisión

Probar consentimiento delegado de Graph en cuenta personal, delta por carpeta, rotación y revocación. Crear fixtures sintéticos de plantillas verificadas. Si Mercado Pago no cubre uso personal, solicitar confirmación oficial o evaluar proveedor regulado con consentimiento y presupuesto comprobable. Marcar brechas explícitas.

## 3 · Con fuentes validadas y autorización

Probar PostgreSQL y Drizzle, aislamiento, cifrado, scheduler con recuperación y trazabilidad. Medir tiempo, cuotas y costo antes de desplegar. Verificar deduplicación, transferencias propias, cuotas y pagos de resumen. Construir la PWA con cobertura visible y el [apartado de importación manual de PDF, CSV y XLSX](docs/architecture/modelo.md#importación-manual-prevista). Hogar compartido, presupuestos e IA quedan fuera del MVP.

## 4 · Demostración pública futura

Cuando exista una interfaz verificada, ofrecer una demo interactiva con datos sintéticos, sin registro ni cuentas conectadas. Incorporar al README capturas de esa demo, el enlace, la documentación de la API y el diagrama actualizado.
