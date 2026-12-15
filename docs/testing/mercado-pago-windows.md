# Prueba de Mercado Pago en Windows

Preparada para **App Gastos**, cuenta personal Argentina, Checkout API / Orders con producción activada. La activación la informó el titular. El acceso efectivo a reportes y su costo siguen pendientes de confirmación. No se necesita crear otra aplicación ni modificar la configuración de Mercado Pago.

Usá **PowerShell 7.2 o superior** (pwsh, no Windows PowerShell 5.1), Git y Node.js 24.12 o posterior de la serie 24 con npm 11. Trabajá en una copia privada local de esta rama o del PR revisado, desde la carpeta que contiene package.json. Evitá carpetas sincronizadas, transcripción, terminal compartida y extensiones que registren entradas. No ejecutes código de un PR desconocido con tu token.

Ejecutá **un bloque por vez** en la misma terminal. Los comandos de instalación son previos al ingreso del secreto. Hasta el paso 5 inclusive solo hay consultas al proveedor.

## 1. Instalar y comprobar sin credenciales

```powershell
$PSVersionTable.PSVersion
node --version
npm.cmd --version
git status --short
npm.cmd ci
if ($LASTEXITCODE -ne 0) { throw 'Falló la instalación' }
npm.cmd run security:git
if ($LASTEXITCODE -ne 0) { throw 'Revisá las exclusiones antes de continuar' }
npm.cmd run check
if ($LASTEXITCODE -ne 0) { throw 'Fallaron los controles' }
$cli = (Resolve-Path .\scripts\Invoke-MpReport.ps1).Path
& .\scripts\Test-MpReport.ps1
& $cli -CommandArgs @('diagnose','demo')
```

La demo es ficticia. Si Windows bloquea la ejecución de scripts, verificá el origen y la política local con el administrador. No desactives las protecciones. No continúes ante errores. Si se usa un ZIP sin metadatos Git, obtené una copia con Git para poder revisar los archivos versionados.

## 2. Configurar el entorno sin guardar el secreto

En Mercado Pago Developers → Tus integraciones → App Gastos → Credenciales de producción, seleccioná **Access Token**. No uses Public Key ni Client Secret. No pegues el valor en una línea de comando, un chat, un issue o el archivo .env.example. No uses setx. Si usás portapapeles, evitá historial y sincronización, y vacialo después.

```powershell
if (Test-Path Env:MP_ACCESS_TOKEN) { throw 'Abrí una sesión sin token heredado' }
$token = Read-Host 'Access Token de producción (entrada oculta)' -AsSecureString
if ($token.Length -eq 0) { throw 'No se ingresó el token' }
```

El asistente pasa `MP_ACCESS_TOKEN` solo al entorno del proceso Node hijo. No modifica el entorno persistente, no abre .env y no lo pasa por argumentos. El token necesariamente existe en claro un instante en memoria. Otros procesos privilegiados podrían leerlo. No ejecutes programas no confiables durante la prueba. Ante cualquier interrupción pasá al paso 10.

## 3. Verificar autenticación y acceso al listado

```powershell
& $cli -Token $token -CommandArgs @('check')
if ($LASTEXITCODE -ne 0) { throw 'Detenete y consultá el diagnóstico del paso 9' }
```

Esperado: `listado autorizado`. Valida token y permiso para consultar ese recurso, incluso si no hay archivos. El acceso para generar y el contenido personal se verifican por separado.

## 4. Definir la ventana de siete días

El siguiente bloque fija **168 horas hasta el momento de ejecución**. Usa instantes UTC independientemente de la zona de Windows. Mantené los valores durante todo el procedimiento. No vuelvas a calcularlos para recuperar el mismo reporte.

```powershell
$fin = [DateTimeOffset]::UtcNow
$formato = "yyyy-MM-dd'T'HH:mm:ss'Z'"
$desde = $fin.AddDays(-7).ToString($formato, [Globalization.CultureInfo]::InvariantCulture)
$hasta = $fin.ToString($formato, [Globalization.CultureInfo]::InvariantCulture)
```

## 5. Consultar archivos existentes

```powershell
& $cli -Token $token -CommandArgs @('list')
& $cli -Token $token -CommandArgs @('search',$desde,$hasta)
if ($LASTEXITCODE -ne 0) { throw 'No generar hasta aclarar la búsqueda' }
```

El resultado local contiene IDs de reporte y estados. No lo compartas. La consulta cubre la primera página. Si el total supera los resultados o la ventana es ambigua, contrastá con el panel oficial antes de generar. Si ya hay un archivo `available` identificado para la ventana, salteá los pasos 6 y 7 y usá la alternativa del paso 8.

## 6. Generar una sola vez, solo si hace falta

**Única operación POST.** Confirmá previamente que el servicio está habilitado y que no aplica cargos. Genera un reporte en Mercado Pago y puede activar avisos ya configurados. No cambia la programación ni solicita movimientos de dinero. Si hay dudas sobre costo o permisos, no ejecutes este bloque.

```powershell
$tarea = $null
$respuesta = & $cli -Token $token -CommandArgs @('request',$desde,$hasta)
if ($LASTEXITCODE -ne 0) { throw 'Solicitud no confirmada. Buscá el reporte antes de volver a solicitarlo' }
$tarea = $respuesta | ConvertFrom-Json
$tarea.status
```

Ante timeout, respuesta inesperada o corte de conexión, **no repitas el POST**. Volvé a consultar el listado, la misma ventana y el panel. Si perdiste la sesión y conservás el ID de tarea en privado podés recuperarlo con `$tarea = @{ id = (Read-Host 'ID técnico de tarea') }`.

## 7. Consultar estado

```powershell
if (!$tarea.id) { throw 'Falta el ID de tarea' }
$salida = & $cli -Token $token -CommandArgs @('status',$tarea.id)
if ($LASTEXITCODE -ne 0) { throw 'Falló la consulta de estado' }
$estado = $salida | ConvertFrom-Json
$estado.status
```

Si figura `pending` o `in_progress`, esperá y repetí solo este bloque con intervalos crecientes. Si aparece `failed`, detenete. Ante 429 esperá según indicación del proveedor. Solo `done` habilita el próximo paso.

## 8. Descargar en memoria y analizar

```powershell
if ($estado.status -ne 'done' -or $estado.id -ne $tarea.id) { throw 'La tarea todavía no está lista' }
& $cli -Token $token -CommandArgs @('analyze',$tarea.id)
```

**Alternativa para un archivo existente** si no generaste una tarea o el nombre no puede resolverse. Usá el ID de reporte de `search`, que puede ser distinto del ID de tarea.

```powershell
$reporte = Read-Host 'ID del reporte available en la ventana consultada'
& $cli -Token $token -CommandArgs @('entry',$reporte,$desde,$hasta)
```

Ambos caminos descargan el CSV en memoria y devuelven localmente recuentos y columnas, sin escribir filas a disco. Usá la [matriz privada](matriz-mp.md) para contrastar con la actividad oficial. Un tipo genérico no identifica necesariamente el medio de pago.

## 9. Generar un diagnóstico para compartir

Elegí **solo** la línea correspondiente a la consulta a diagnosticar. Son lecturas nuevas, sin repetir la generación. Para un error de POST informá solo su código HTTP si apareció. No hay reproducción automática del POST.

```powershell
& $cli -Token $token -CommandArgs @('diagnose','check')
& $cli -Token $token -CommandArgs @('diagnose','list')
& $cli -Token $token -CommandArgs @('diagnose','search',$desde,$hasta)
& $cli -Token $token -CommandArgs @('diagnose','status',$tarea.id)
& $cli -Token $token -CommandArgs @('diagnose','analyze',$tarea.id)
& $cli -Token $token -CommandArgs @('diagnose','entry',$reporte,$desde,$hasta)
```

Revisá y compartí únicamente el **JSON de diagnose**. No incluyas líneas de comandos, pantalla, rutas locales, salida privada, archivos, capturas, traceback ni identificadores. Se permiten nombre de consulta, éxito, estado técnico, HTTP o error genérico y, para CSV, nombres de columnas reconocidos, grupos ausentes y banderas de calidad. No hay conteos, valores, tipos observados, fechas, IDs, URL ni nombres de archivo. Un error da código de salida 1. Ejemplo ficticio:

```json
{ "comando": "check", "ok": false, "http": 403 }
```

401 requiere revisar el token. 403 puede ser autorización o red. 404 puede indicar ruta o recurso no disponible. 400 exige revisar rango o requisitos. Un error de contrato o CSV requiere estudiar el esquema en privado, sin pegar el cuerpo. Ver [investigación](../integrations/mercado-pago.md).

## 10. Cerrar y limpiar

```powershell
if ($token) { $token.Dispose() }
Remove-Variable token,tarea,estado,respuesta,salida,reporte,desde,hasta,fin -ErrorAction SilentlyContinue
Test-Path Env:MP_ACCESS_TOKEN
git status --short
```

La comprobación debería mostrar `False`. Cerrá la sesión al terminar. Si sospechás exposición, revocá o rotá la credencial desde el panel y revisá su uso. Eliminar un archivo del último commit no elimina su historial.
