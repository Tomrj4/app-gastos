#Requires -Version 7.2
# Pruebas locales, sin credenciales ni solicitudes HTTP.
$ErrorActionPreference = 'Stop'
$cli = Join-Path $PSScriptRoot 'Invoke-MpReport.ps1'
$demo = & $cli -CommandArgs @('diagnose','demo') | ConvertFrom-Json
if ($LASTEXITCODE -ne 0 -or !$demo.ok -or !$demo.csv -or $demo.csv.filas) {
    throw 'Falló el diagnóstico de demostración'
}
$result = & $cli -CommandArgs @('diagnose','check') | ConvertFrom-Json
if ($LASTEXITCODE -ne 1 -or $result.error -ne 'sin_credencial') { throw 'Se esperaba rechazo sin token' }
$fake = ConvertTo-SecureString 'ficticio' -AsPlainText -Force
try {
    $result = & $cli -Token $fake -CommandArgs @('diagnose','status','../') | ConvertFrom-Json
    if ($LASTEXITCODE -ne 1 -or $result.error -ne 'consulta_no_completada') { throw 'Falló el ingreso oculto' }
} finally { $fake.Dispose() }
Write-Output 'PowerShell OK'
# El último caso espera código 1. Devolver éxito solo después de validar todos los casos.
exit 0
