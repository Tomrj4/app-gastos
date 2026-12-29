# Hoja de ruta

**Prioridad inmediata** · Contrastar la [cobertura de movimientos](docs/testing/matriz-mp.md) y confirmar si la cuenta admite la generación automática de reportes.

## 1 · Verificar la información disponible

- [x] Monorepo, controles locales, CI definida, CLI de reportes y contrato de correo.
- [x] Documentar hipótesis, privacidad, arquitectura y límites de fuentes.
- [x] Rutas de settlement_report contrastadas con OpenAPI. CLI con diagnóstico y prueba PowerShell preparada.
- [x] Comprobar el acceso autenticado al listado de Mercado Pago. La prueba local obtuvo HTTP 200 en `GET /settlement_report/list`.
- [x] Confirmar búsqueda autenticada y obtención manual de un CSV de siete días desde el panel. Probar detalle anidado y CSV local con datos inventados.
- [x] Verificar por API el detalle con JSON y CSV, la búsqueda por nombre exacto y la descarga. El titular confirmó que el SHA-256 coincide con el archivo del panel.
- [x] Consultar la programación en modo lectura y distinguir la frecuencia configurada de la activación.
- [x] Validar en Windows la consulta autenticada, la resolución por nombre con `resolve` y la descarga y el análisis del CSV con `analyze`.
- [x] Procesar el PDF mensual oficial con `statement` en Windows, conciliar saldos y totales al centavo y verificar la salida de `diagnose statement`.
- [ ] Comparar los movimientos de dinero en cuenta entre la API, la actividad y el resumen durante el período común.
- [ ] Priorizar las fuentes de BBVA para sus compras financiadas. Investigar dónde observar la compra original de Mercado Crédito además del débito posterior.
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
