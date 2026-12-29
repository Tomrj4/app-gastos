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
$csv = Join-Path ([IO.Path]::GetTempPath()) "prueba $([guid]::NewGuid()).csv"
try {
    [IO.File]::WriteAllText($csv, "TYPE;AMOUNT`nSETTLEMENT;-2.03")
    $output = & $cli -CommandArgs @('diagnose','local',$csv)
    $result = $output | ConvertFrom-Json
    if ($LASTEXITCODE -ne 0 -or !$result.ok -or $result.csv.columnas.Count -ne 2 -or
        $output.Contains($csv) -or $output.Contains('2.03') -or $output.Contains('SETTLEMENT')) {
        throw 'Falló el diagnóstico local sin credenciales'
    }
} finally { [IO.File]::Delete($csv) }
Write-Output 'PowerShell OK'
# Los casos negativos esperan código 1. Devolver éxito solo después de validar todos los casos.
exit 0
