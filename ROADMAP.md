# Hoja de ruta

**Prioridad inmediata** · Validar la lectura del reporte existente de Mercado Pago con la [guía local](docs/testing/mercado-pago-windows.md) y determinar si la programación del proveedor permite prescindir del POST puntual.

## 1 · Verificar la información disponible

- [x] Monorepo, controles locales, CI definida, CLI de reportes y contrato de correo.
- [x] Documentar hipótesis, privacidad, arquitectura y límites de fuentes.
- [x] Rutas de settlement_report contrastadas con OpenAPI. CLI con diagnóstico y prueba PowerShell preparada.
- [x] Comprobar el acceso autenticado al listado de Mercado Pago. La prueba local obtuvo HTTP 200 en `GET /settlement_report/list`.
- [x] Confirmar búsqueda autenticada y obtención manual de un CSV de siete días desde el panel. Probar detalle anidado y CSV local con datos inventados.
- [ ] Verificar la relación entre IDs y la descarga por API sin regenerar. Identificar los formatos reales de archivos y el esquema de listado durante la preparación si se presenta de nuevo.
- [ ] Consultar la programación existente en modo lectura. Confirmar con el proveedor el 404 del POST, permisos, cuotas, costos y viabilidad de reportes programados para particulares.
- [ ] Contrastar las ocho clases con la actividad oficial, incluidas tarjetas vinculadas. Medir retrasos, colisiones de referencias y solapamientos antes de deduplicar.
- [ ] Evaluar el aporte del [contrato de Otras operaciones](docs/integrations/mercado-pago.md) para brechas comprobadas y confirmar habilitación antes de integrar.
- [ ] Confirmar canal vigente de Prisma y contenido de resúmenes BBVA y Ualá. Registrar si existe adjunto procesable sin interacción y qué falta en QR y tarjeta.
- [ ] Revisar la matriz con el titular. Decidir qué fuentes permiten autonomía suficiente. No habilitar la etapa siguiente automáticamente.

## 2 · Tras la revisión

Probar consentimiento delegado de Graph en cuenta personal, delta por carpeta, rotación y revocación. Crear fixtures sintéticos de plantillas verificadas. Si Mercado Pago no cubre uso personal, solicitar confirmación oficial o evaluar proveedor regulado con consentimiento y presupuesto comprobable. Marcar brechas explícitas.

## 3 · Con fuentes validadas y autorización

Probar PostgreSQL y Drizzle, aislamiento, cifrado, scheduler con recuperación y trazabilidad. Medir tiempo, cuotas y costo antes de desplegar. Verificar deduplicación, transferencias propias, cuotas y pagos de resumen. Recién entonces construir la PWA de consulta con calidad y cobertura visibles. Hogar compartido, presupuestos e IA quedan fuera del MVP.

## 4 · Demostración pública futura

Cuando exista una interfaz verificada, ofrecer una demo interactiva con datos sintéticos, sin registro ni cuentas conectadas. Incorporar al README capturas de esa demo, el enlace, la documentación de la API y el diagrama actualizado.
