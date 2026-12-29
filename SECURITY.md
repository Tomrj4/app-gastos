# Seguridad

El alcance actual incluye la CLI de reportes, su asistente de PowerShell, el procesamiento de CSV y PDF locales y la integración continua. El titular verificó el listado, la búsqueda y la descarga por nombre. La generación por API sigue en evaluación. La CLI limita los destinos y las operaciones permitidas, pero una credencial de producción puede tener permisos adicionales fuera de ella.

## Comunicar una vulnerabilidad

1. Consultá la [pestaña Security](https://github.com/Tomrj4/app-gastos/security). Si GitHub ofrece **Report a vulnerability**, usá ese canal privado. Indicá versión, impacto y pasos mínimos con datos inventados.
2. Si esa opción no aparece, pedí al mantenedor que habilite un canal privado mediante un issue sin detalles técnicos sensibles. Esperá a que esté disponible antes de compartir la información.
3. Nunca publiques tokens, datos financieros, instrucciones de explotación, respuestas reales, capturas ni archivos del titular en issues, PR o logs.

Si una credencial quedó expuesta, revocala o rotala desde el proveedor, revisá la actividad y avisá por un canal seguro. Borrar el archivo no elimina copias previas. Coordiná cualquier limpieza de historial con el propietario.

## Pruebas locales

Usá la demo sin credenciales para desarrollar. Analizá únicamente documentos oficiales obtenidos por vos. El límite del hilo de extracción no reemplaza el aislamiento del sistema operativo. Para una prueba autorizada, revisá primero el código y las dependencias, aplicá privilegios mínimos y usá un equipo privado sin transcripción. Seguí la [guía local](docs/testing/mercado-pago-windows.md). No ejecutes código de terceros con secretos. Compartí solamente resultados sanitizados después de revisarlos.

[Modelo de amenazas](docs/security/amenazas.md) · [Controles de publicación](docs/security/publicacion.md)
