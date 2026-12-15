# Guía de desarrollo

Trabajá en la copia existente desde la raíz con Node 24 y npm 11. Revisá `git status`, README, ROADMAP y la matriz antes de editar. Conservá cambios ajenos. Ejecutá `npm run security:git`, `npm ci`, `npm run check` y `npm run mp -- demo`. Mantené package-lock.json y actualizá documentación, evidencias y roadmap cuando cambie el alcance.

- Etapa 1 exclusivamente web, centrada en verificar fuentes en Argentina. No avanzar a producto, automatización remota ni infraestructura sin validar resultados y recibir indicaciones.
- Los tests y CI solo usan transportes simulados y datos ficticios. No ejecutar comandos reales con credenciales sin autorización del titular. La única escritura prevista es solicitar un reporte puntual explícito. Nunca crear operaciones, modificar programación remota ni acceder a home banking.
- En PowerShell 7 usá scripts/Test-MpReport.ps1 sin credenciales. Solo compartir el JSON de diagnose. No agregar rutas sin una referencia oficial y pruebas de método y destino.
- No imprimir secretos, enlaces firmados, errores HTTP crudos ni contenido de archivos. No solicitar datos sensibles por chat. Sin IA externa, scraping, PUSH o Android.
- TypeScript estricto con sintaxis borrable por Node. Validar fronteras externas. Importes exactos, moneda original, UTC para instantes y fecha civil separada. Separar hechos, inferencias y datos desconocidos.
- Documentá proveedor, fecha, evidencia y límites. Un mock o una API comercial no acredita cobertura personal.
