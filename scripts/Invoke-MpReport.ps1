#Requires -Version 7.2
[CmdletBinding()]
param(
    [Parameter(Mandatory)][string[]]$CommandArgs,
    [SecureString]$Token
)

$ErrorActionPreference = 'Stop'
$start = [System.Diagnostics.ProcessStartInfo]::new()
$start.FileName = (Get-Command node -CommandType Application | Select-Object -First 1).Source
$start.UseShellExecute = $false
$start.RedirectStandardOutput = $true
$start.StandardOutputEncoding = [Text.Encoding]::UTF8
$start.ArgumentList.Add((Join-Path $PSScriptRoot '../apps/cli/src/main.ts'))
foreach ($item in $CommandArgs) { $start.ArgumentList.Add($item) }

# No leer .env ni heredar opciones de depuración. El proceso padre no recibe el token en claro en su entorno.
foreach ($name in 'MP_ACCESS_TOKEN','NODE_OPTIONS','NODE_DEBUG','NODE_DEBUG_NATIVE','NODE_TLS_REJECT_UNAUTHORIZED','SSLKEYLOGFILE') {
    [void]$start.Environment.Remove($name)
}
$child = $null
try {
    if ($Token) {
        $start.Environment['MP_ACCESS_TOKEN'] = [Net.NetworkCredential]::new('', $Token).Password
    }
    $child = [System.Diagnostics.Process]::Start($start)
    [void]$start.Environment.Remove('MP_ACCESS_TOKEN')
    $output = $child.StandardOutput.ReadToEnd()
    $child.WaitForExit()
    if ($output) { Write-Output $output.TrimEnd() }
    exit $child.ExitCode
} finally {
    [void]$start.Environment.Remove('MP_ACCESS_TOKEN')
    if ($child) { $child.Dispose() }
}
