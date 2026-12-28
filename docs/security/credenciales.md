# Prueba local con una cuenta propia

**Windows:** usá [el procedimiento de PowerShell 7](../testing/mercado-pago-windows.md). Los pasos siguientes son la alternativa genérica para Bash.

1. Desde un equipo privado iniciá sesión en el [portal oficial argentino](https://www.mercadopago.com.ar/developers/). Entrá a **Tus integraciones** y seleccioná una aplicación propia autorizada para la cuenta que querés auditar. Verificá el titular. Si no existe, solo el titular puede decidir crearla desde el panel, ingresar nombre, finalidad y datos reales que exija el formulario, revisar condiciones y completar las verificaciones de identidad aplicables. No elijas un producto comercial ficticio. Si el panel exige una tienda, activación comercial o permisos incompatibles, frená y consultá a soporte por `settlement_report` para particulares.
2. Confirmá habilitación y costo antes de generar reportes. En **Credenciales** buscá el **Access Token** de producción para observar actividad real. Una Public Key, un Client Secret o un token de prueba no demuestran cobertura personal. Los nombres y requisitos del panel pueden cambiar. No concedas permisos financieros adicionales para esta prueba. Si el token tiene capacidades de escritura, tratá su filtración como crítica.
3. Instalá y probá primero sin secretos. En Bash, desde la raíz, usá una lectura oculta sin incluir el valor en el historial. Hacelo en un equipo confiable, sin trazas, grabación de pantalla ni depuración HTTP.

```bash
set +x
read -rs -p 'Access Token de Mercado Pago: ' MP_ACCESS_TOKEN
echo
export MP_ACCESS_TOKEN
npm run mp -- check
```

Alternativa local para sesiones repetidas, solo si no existe ya `.env`. Ejecutá `(umask 077 && cp -n .env.example .env)` y editá `MP_ACCESS_TOKEN` en privado. Confirmá `git check-ignore .env`. Nunca cargues archivos .env de terceros. La variable exportada tiene precedencia. No cargues secretos en CI, Vite, código, argumentos, imágenes ni archivos compartidos.

4. Reutilizá el período y reporte del panel. Los valores siguientes son ilustrativos. Reemplazá fechas e identificadores en privado. No repitas el POST pendiente de investigación.

```bash
desde='2026-01-04T00:00:00-03:00'
hasta='2026-01-10T23:59:59-03:00'
npm run mp -- list
npm run mp -- diagnose status ID_DE_TAREA
npm run mp -- search "$desde" "$hasta"
# Para un detalle anidado con un único CSV, verificar y elegir el reporte en privado
npm run mp -- resolve ID_DE_TAREA
npm run mp -- analyze ID_DE_TAREA ID_DE_REPORTE
npm run mp -- schedule-info
unset MP_ACCESS_TOKEN
```

5. Consultá [límites y errores](../integrations/mercado-pago.md) y registrá solo evidencia anonimizada según el [plan](../testing/validacion.md). Cerrá la terminal, quitá la credencial del archivo local si lo usaste y revisá revocación o rotación con el titular si era temporal o hubo exposición. No interrumpas otras integraciones que dependan de ella.

Graph no necesita credenciales en esta etapa. En el futuro se usará consentimiento interactivo del titular y almacenamiento cifrado del lado servidor. Nunca se solicitarán contraseñas bancarias o del buzón.
