# Hoja de ruta

**Prioridad inmediata:** validar manualmente los reportes de Mercado Pago con la [guía local](docs/testing/mercado-pago-windows.md).

## 1 · Verificar la información disponible

- [x] Monorepo, controles locales, CI definida, CLI de reportes y contrato de correo.
- [x] Documentar hipótesis, privacidad, arquitectura y límites de fuentes.
- [x] Rutas de settlement_report contrastadas con OpenAPI. CLI con diagnóstico y prueba PowerShell preparada.
- [x] Comprobar el acceso autenticado al listado de Mercado Pago. La prueba local obtuvo HTTP 200 en `GET /settlement_report/list`.
- [ ] Confirmar con Mercado Pago el contrato de Otras operaciones y su disponibilidad para particulares antes de agregar una ruta.
- [ ] Validar costo, límites, generación, estado y descarga de un reporte con cuenta personal argentina. Comparar las ocho clases de movimientos con la actividad real y medir retraso.
- [ ] Confirmar canal vigente de Prisma y contenido de resúmenes BBVA y Ualá. Registrar si existe adjunto procesable sin interacción y qué falta en QR y tarjeta.
- [ ] Revisar la matriz con el titular. Decidir qué fuentes permiten autonomía suficiente. No habilitar la etapa siguiente automáticamente.

## 2 · Tras la revisión

Probar consentimiento delegado de Graph en cuenta personal, delta por carpeta, rotación y revocación. Crear fixtures sintéticos de plantillas verificadas. Si Mercado Pago no cubre uso personal, solicitar confirmación oficial o evaluar proveedor regulado con consentimiento y presupuesto comprobable. Marcar brechas explícitas.

## 3 · Con fuentes validadas y autorización

Probar PostgreSQL y Drizzle, aislamiento, cifrado, scheduler con recuperación y trazabilidad. Medir tiempo, cuotas y costo antes de desplegar. Verificar deduplicación, transferencias propias, cuotas y pagos de resumen. Recién entonces construir la PWA de consulta con calidad y cobertura visibles. Hogar compartido, presupuestos e IA quedan fuera del MVP.

## 4 · Demostración pública futura

Cuando exista una interfaz verificada, ofrecer una demo interactiva con datos sintéticos, sin registro ni cuentas conectadas. Incorporar al README capturas de esa demo, el enlace, la documentación de la API y el diagrama actualizado.
