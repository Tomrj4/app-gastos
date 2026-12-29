# Validar el reporte existente en Windows

Usá PowerShell 7.2 o posterior, Git, Node 24.12 o posterior de la serie 24 y npm 11. Desde la raíz de una copia de confianza, ejecutá un bloque por vez en la misma terminal. Evitá transcripciones, carpetas sincronizadas, grabaciones y equipos compartidos. Revisá el código del PR antes de usar datos privados.

**Para probar el PDF solo necesitás los pasos 1 y 2.** La prueba de la API es independiente y reutiliza el reporte de siete días de Todas las transacciones. No ejecutes `request` ni guardes cambios en el panel. Si interrumpís una prueba con token, pasá al cierre del paso 7.

## 1. Actualizar y validar sin credenciales

El bloque selecciona el PR #4 para probar el PDF. Para validar el PR #3 en otra sesión, usá `$rama = 'fix/mercadopago-real-reports-contract'` en la primera línea y seguí los pasos 1, 3, 4, 5 y 7.

```powershell
$rama = 'feat/mercadopago-monthly-statement'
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

## 2. Comprobar el resumen mensual en pesos sin token

Para comprobar la CLI del PR #4, usá el **mismo PDF original** que validaste con el lector de `e038043`. Guardalo fuera del repositorio. Una vez instaladas las dependencias podés desconectarte. El asistente no carga `.env`. Escribí la ruta absoluta cuando se solicite, sin comillas.

```powershell
$pdf = Read-Host 'Ruta completa del PDF mensual'
& $cli -CommandArgs @('statement',$pdf)
$estado = $LASTEXITCODE
& $cli -CommandArgs @('diagnose','statement',$pdf)
Remove-Variable pdf
if ($estado -or $LASTEXITCODE) { throw 'Revisá el diagnóstico del PDF' }
```

La primera salida es privada. Comprobá mes, moneda y cantidad de movimientos con el original. `conciliado=true` requiere que cada saldo posterior, las entradas, las salidas y el saldo final coincidan al centavo. En el diagnóstico compartible esperá `ok=true` y `conciliado=true`. El fallo termina con código 1. Revisá la página y la fila en privado si se indican. No edites las cifras para forzar la conciliación ni compartas el archivo.

El lector admite hasta 8 MiB y 100 páginas con texto horizontal sin rotación, con encabezado de tabla en cada página. Admite el encabezado en una línea y el de tres con `ID de la` arriba y `operación` abajo. En este último, la fecha `DD-MM-AAAA`, la referencia y los dos importes quedan en el centro vertical de la fila. El lector comprueba que las líneas de descripción estén entre las columnas de fecha y referencia. Si no puede asignarlas con seguridad, devuelve `fila_invalida`.

Reconoce el período numérico o escrito en español y montos con coma y dos decimales. La extracción tiene 30 segundos y límites de texto. PDF escaneados, protegidos con contraseña, páginas sin movimientos y diseños distintos pueden quedar sin interpretar. La prueba local no guarda ni cruza registros.

**Fin de la prueba del PDF.** El resto de la guía es opcional.

### Analizar un CSV ya descargado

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
& $cli -Token $token -CommandArgs @('list')
if ($LASTEXITCODE) { throw 'Falló el listado. Pasá al cierre del paso 7.' }
```

Solo si identificás la fila del reporte existente usá su `id` de tarea en el paso 4. `report_id` puede estar vacío. Ante fallo de esquema usá `& $cli -Token $token -CommandArgs @('diagnose','list')` antes del cierre. Ante 401, 403 o 429 detené las consultas y revisá el [tratamiento de errores](../integrations/mercado-pago.md).

## 4. Verificar el detalle y obtener el ID del reporte

```powershell
$tarea = Read-Host 'ID de tarea tomado de list'
& $cli -Token $token -CommandArgs @('diagnose','status',$tarea)
if ($LASTEXITCODE) { throw 'Revisá el diagnóstico y pasá al cierre' }
```

Para el caso observado, buscá `contrato=anidado`, `estado=available` y `csv=unico`. El campo `sinEstadoInterno` distingue `ausente`, `nulo` y `vacio`. Un JSON complementario es compatible. Si el estado interno es desconocido, está en proceso o informa un fallo, detenete. Para una tarea **plana** procesada, usá únicamente `& $cli -Token $token -CommandArgs @('analyze',$tarea)` y pasá al cierre.

```powershell
& $cli -Token $token -CommandArgs @('resolve',$tarea)
if ($LASTEXITCODE) { throw 'No hay un CSV verificado. Pasá al paso 6.' }
```

`resolve` lee el detalle y busca el nombre exacto del CSV sin descargarlo. Para el reporte del panel se espera `status=processed` y `format=CSV`, incluso si el proveedor devuelve `offset=1` para el único resultado. No agregues parámetros de paginación a `resolve`. El campo **`idReporte` es privado** y pertenece al resultado de esa búsqueda. Aunque `coincideId=false`, podés seleccionar explícitamente ese reporte. Nunca uses el ID de tarea o `report.id` como sustituto.

## 5. Seleccionar y descargar en memoria

Si necesitás comprobar a qué período corresponde el candidato, contrastá su ID con una búsqueda independiente por las fechas **del reporte ya generado**, en formato `AAAA-MM-DDTHH:mm:ss-03:00` si corresponde. Este bloque es opcional.

```powershell
$desde = Read-Host 'Inicio ISO 8601 con zona'
$hasta = Read-Host 'Fin ISO 8601 con zona'
& $cli -Token $token -CommandArgs @('search',$desde,$hasta,'0','30')
```

Si hay más páginas, avanzá el offset según `paging`. Si no podés identificar el reporte, usá la copia local del paso 2. Si lo reconocés, ingresá el `idReporte` del paso 4 cuando se te pida. Evitá automatizar la selección.

```powershell
$reporte = Read-Host 'ID del reporte verificado que elegís descargar'
if ([string]::IsNullOrWhiteSpace($reporte)) { throw 'Selección cancelada' }
& $cli -Token $token -CommandArgs @('analyze',$tarea,$reporte)
if ($LASTEXITCODE) { throw 'Descarga interrumpida. Pasá al paso 6.' }
```

La CLI vuelve a leer la tarea y busca con `file_name`. Solo descarga si encuentra un resultado único, disponible, con el mismo nombre, formato CSV y el ID seleccionado. No vuelve a buscar por ID. Si analizaste la copia local, compará los agregados privados con el paso 2. Si todo coincide, pasá al cierre del paso 7. La CLI no guarda el archivo ni imprime su hash.

## 6. Diagnóstico opcional y programación

Si falla la verificación por nombre, obtené un diagnóstico sin descargar el archivo.

```powershell
& $cli -Token $token -CommandArgs @('diagnose','resolve',$tarea)
```

Si falló la descarga, `& $cli -Token $token -CommandArgs @('diagnose','analyze',$tarea,$reporte)` repite la operación de lectura. Para investigar un fallo anterior de `entry`, usá el bloque siguiente **solo si querés repetir esa consulta por ID** y con el mismo período de la prueba original. Si la consulta original fue sin fechas, usá `& $cli -Token $token -CommandArgs @('diagnose','entry',$reporte)`. Puede descargar de nuevo si la búsqueda tiene éxito. No es un paso del flujo por nombre.

```powershell
if ($reporte -and $desde -and $hasta) {
    & $cli -Token $token -CommandArgs @('diagnose','entry',$reporte,$desde,$hasta)
}
```

Ante `archivo_ambiguo`, revisá `motivo` en la [tabla de diagnóstico](../integrations/mercado-pago.md#ambigüedad-de-entry). No elijas la primera fila ni cambies de ID para forzar una descarga.

```powershell
& $cli -Token $token -CommandArgs @('schedule-info')
```

Este GET de configuración ya funcionó en la prueba del titular. Una frecuencia configurada no implica programación activa. Dejá los ajustes como están. Compartí únicamente el JSON de `diagnose` tras revisarlo. Nunca publiques los IDs, el CSV, su hash, la salida de `resolve` o `schedule-info` ni la sesión completa.

## 7. Cerrar y contrastar

```powershell
if ($token) { $token.Dispose() }
Remove-Variable token,tarea,reporte,desde,hasta,csv -ErrorAction SilentlyContinue
```

Cerrá la terminal y limpiá el portapapeles si lo usaste. Completá una copia **privada** de la [matriz](matriz-mp.md) con la actividad oficial para la misma ventana. Conservá solo el material imprescindible y eliminá copias temporales. La prueba busca medir cobertura y repetibilidad sin producir movimientos ni reportes nuevos.
