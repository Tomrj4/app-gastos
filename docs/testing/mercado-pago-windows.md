# Validar el reporte existente en Windows

Usá PowerShell 7.2 o posterior, Git, Node 24.12 o posterior de la serie 24 y npm 11. Desde la raíz de una copia de confianza, ejecutá un bloque por vez en la misma terminal. Evitá transcripciones, carpetas sincronizadas, grabaciones y equipos compartidos. Revisá el código del PR antes de usar datos privados.

**Reutilizá el reporte de siete días de Todas las transacciones.** Todo el procedimiento usa lectura local o GET. No ejecutes `request` ni guardes cambios en el panel. Tras ingresar el token, si interrumpís la prueba pasá al cierre del paso 7.

## 1. Actualizar y validar sin credenciales

Para probar la rama del PR, usá este bloque. Después de la fusión, reemplazá el valor de `$rama` por `'main'`.

```powershell
$rama = 'fix/mercadopago-real-reports-contract'
if (git status --porcelain) { throw 'Hay cambios locales. Preservalos antes de continuar.' }
git fetch origin
if ($LASTEXITCODE) { throw 'Falló fetch' }
git switch $rama
if ($LASTEXITCODE) { throw 'Revisá la rama' }
git pull --ff-only origin $rama
if ($LASTEXITCODE) { throw 'No se pudo actualizar sin fusionar' }
git log -1 --oneline
```

```powershell
if (Test-Path Env:MP_ACCESS_TOKEN) { throw 'Usá una terminal sin token heredado' }
npm.cmd run security:git
if ($LASTEXITCODE) { throw 'Falló el control de publicación' }
npm.cmd ci
if ($LASTEXITCODE) { throw 'Falló npm ci' }
npm.cmd run check
if ($LASTEXITCODE) { throw 'Fallaron las validaciones' }
$cli = (Resolve-Path .\scripts\Invoke-MpReport.ps1).Path
& .\scripts\Test-MpReport.ps1
if ($LASTEXITCODE) { throw 'Falló PowerShell' }
& $cli -CommandArgs @('demo')
```

La demo tiene dos filas ficticias. Si una política impide ejecutar scripts, revisala con el administrador. No desactives protecciones.

## 2. Analizar la copia del panel sin token

Si conservás el CSV, indicá su ruta absoluta local sin comillas. Mantenelo fuera del repositorio y de unidades compartidas. Si solo está en el panel, podés descargar el **mismo** reporte en CSV. No lo conviertas con Excel. Si no tenés la copia, seguí al paso 3.

```powershell
$csv = Read-Host 'Ruta local completa del CSV original'
& $cli -CommandArgs @('local',$csv)
& $cli -CommandArgs @('diagnose','local',$csv)
```

El primer resultado es privado. Verificá las doce columnas, los signos y las alertas de fechas o importes. El segundo es un diagnóstico sin recuentos. Si solo querés contrastar el contenido, pasá al paso 7.

## 3. Consultar el listado

En Mercado Pago Developers, en la aplicación autorizada, usá el Access Token de producción. Ingresalo únicamente en el aviso oculto. No lo escribas en comandos, chat, archivos ni variables persistentes. El asistente entrega `MP_ACCESS_TOKEN` solo al proceso hijo. Evitá el portapapeles sincronizado. La credencial existe temporalmente en memoria.

```powershell
$token = Read-Host 'Access Token de producción' -AsSecureString
if (!$token.Length) { throw 'Token vacío' }
& $cli -Token $token -CommandArgs @('check')
& $cli -Token $token -CommandArgs @('list')
```

Esperá `listado autorizado`. Solo si identificás la fila del reporte existente usá su `id` de tarea en el paso 4. `report_id` puede estar vacío. Ante fallo de esquema usá `diagnose list` en el paso 6. Ante 401, 403 o 429 detené las consultas y revisá el [tratamiento de errores](../integrations/mercado-pago.md).

## 4. Inspeccionar el detalle

```powershell
$tarea = Read-Host 'ID de tarea tomado de list'
& $cli -Token $token -CommandArgs @('status',$tarea)
& $cli -Token $token -CommandArgs @('diagnose','status',$tarea)
```

En el contrato anidado, `coincideId=false` impide descargar por tarea, incluso con `estado=available`. Pasá al paso 5. También usá la búsqueda independiente si el estado interno es desconocido, el nombre no se confirma o hay ambigüedad. No copies enlaces, ni uses el ID del detalle como ID de búsqueda.

Si la tarea plana está `processed` o `done`, o el detalle anidado coincide y muestra `available` con `csv=unico` y sin estado interno incompatible, podés probar esta vía. Si funciona, pasá al paso 6.

```powershell
& $cli -Token $token -CommandArgs @('analyze',$tarea)
```

## 5. Descargar por búsqueda independiente y analizar en memoria

Tomá el inicio y fin **del período que figura en el panel**, con su zona, en formato `AAAA-MM-DDTHH:mm:ss-03:00` si corresponde. No uses la fecha de creación ni los últimos siete días desde hoy.

```powershell
$desde = Read-Host 'Inicio ISO 8601 con zona'
$hasta = Read-Host 'Fin ISO 8601 con zona'
& $cli -Token $token -CommandArgs @('search',$desde,$hasta,'0','30')
```

Si hay más páginas, repetí con offset `30`, `60` y así sucesivamente según `paging`. Solo si identificás de forma inequívoca el reporte disponible y compatible con CSV, usá su **ID de search**. Si quedan varios candidatos o faltan resultados, conservá el análisis local del paso 2.

```powershell
$reporte = Read-Host 'ID del reporte identificado en search'
& $cli -Token $token -CommandArgs @('entry',$reporte,$desde,$hasta)
```

Compará los agregados privados con el archivo local. La igualdad de recuentos por sí sola no prueba identidad ni cobertura.

## 6. Diagnóstico y programación

```powershell
& $cli -Token $token -CommandArgs @('diagnose','list')
if ($desde -and $hasta) {
    & $cli -Token $token -CommandArgs @('diagnose','search',$desde,$hasta)
}
& $cli -Token $token -CommandArgs @('schedule-info')
```

`schedule-info` lee `GET /config`. Revisá en privado `programado` y `frecuencia` (diaria, semanal o mensual). Si ya estaba activo, contrastá con la programación visible en el panel y buscá un período ya generado. Si está inactivo o la consulta falla, dejalo así. La frecuencia por sí sola no confirma activación.

Compartí únicamente el JSON de `diagnose` tras revisarlo. Si necesitás diagnosticar **una** lectura concreta, anteponé `'diagnose',` a los argumentos del comando, por ejemplo `& $cli -Token $token -CommandArgs @('diagnose','entry',$reporte,$desde,$hasta)`. Esto repite el GET y puede volver a descargar el archivo. No compartas capturas, errores crudos ni la sesión completa.

## 7. Cerrar y contrastar

```powershell
if ($token) { $token.Dispose() }
Remove-Variable token,tarea,reporte,desde,hasta,csv -ErrorAction SilentlyContinue
```

Cerrá la terminal y limpiá el portapapeles si lo usaste. Completá una copia **privada** de la [matriz](matriz-mp.md) con la actividad oficial para la misma ventana. Conservá solo el material imprescindible y eliminá copias temporales. La prueba busca medir cobertura y repetibilidad sin producir movimientos ni reportes nuevos.
