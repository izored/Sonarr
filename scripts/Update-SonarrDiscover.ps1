#requires -Version 5.1
<#
.SYNOPSIS
    Builds the Sonarr + Discover fork from source and deploys it over an
    existing Windows service install.

.DESCRIPTION
    Runs the backend (dotnet) and frontend (yarn) builds, stops the Sonarr
    service, copies the output into place, and restarts the service.

    UI location: a Release build serves its UI from <InstallDir>\bin\UI. Only
    a Debug build looks one level up, in <InstallDir>\UI
    (PathExtensions.GetUiFolder), so this script deploys to bin\UI.

    Run this from the repo root after `git rebase upstream/develop`, or any
    time you want to redeploy the latest build.

.PARAMETER InstallDir
    The Sonarr data/app directory. Default: C:\ProgramData\Sonarr

.PARAMETER ServiceName
    The Windows service name. Default: Sonarr

.PARAMETER SkipBuild
    Deploy the existing _output without rebuilding.

.EXAMPLE
    ./scripts/Update-SonarrDiscover.ps1
#>
[CmdletBinding()]
param(
    [string]$InstallDir = 'C:\ProgramData\Sonarr',
    [string]$ServiceName = 'Sonarr',
    [switch]$SkipBuild
)

$ErrorActionPreference = 'Stop'
$repoRoot = Split-Path -Parent $PSScriptRoot
$output = Join-Path $repoRoot '_output'
$backendOut = Join-Path $output 'net10.0'
$uiOut = Join-Path $output 'UI'

function Write-Step($msg) { Write-Host "==> $msg" -ForegroundColor Cyan }

# Ensure the toolchain is reachable this session. Appended, not prepended, so a
# newer Node put first on PATH by the caller (package.json "volta" pins it) wins.
$env:PATH = $env:PATH + ";$env:ProgramFiles\dotnet;$env:ProgramFiles\nodejs;$env:APPDATA\npm"

if (-not $SkipBuild) {
    Write-Step 'Building backend (dotnet)…'
    dotnet build (Join-Path $repoRoot 'src/Sonarr.sln') -c Release --nologo
    if ($LASTEXITCODE -ne 0) { throw 'Backend build failed.' }

    Write-Step 'Installing frontend deps (yarn)…'
    Push-Location $repoRoot
    try {
        yarn install --frozen-lockfile
        if ($LASTEXITCODE -ne 0) { throw 'yarn install failed.' }

        Write-Step 'Building frontend (yarn build)…'
        yarn build
        if ($LASTEXITCODE -ne 0) { throw 'Frontend build failed.' }
    }
    finally { Pop-Location }
}

if (-not (Test-Path (Join-Path $backendOut 'Sonarr.Console.exe'))) {
    throw "Backend output not found at $backendOut. Build first (omit -SkipBuild)."
}
if (-not (Test-Path (Join-Path $uiOut 'index.html'))) {
    throw "Frontend output not found at $uiOut. Build first (omit -SkipBuild)."
}

Write-Step "Stopping service '$ServiceName'…"
if (Get-Service $ServiceName -ErrorAction SilentlyContinue) {
    Stop-Service $ServiceName

    # The service can report Stopped while Sonarr.Console.exe is still shutting
    # down (seen: ~30 s). Starting again before it exits makes the new instance
    # quit with "Another instance is already running", so wait for the process.
    $deadline = (Get-Date).AddSeconds(90)
    while ((Get-Process -Name 'Sonarr.Console' -ErrorAction SilentlyContinue) -and (Get-Date) -lt $deadline) {
        Start-Sleep -Seconds 1
    }
    if (Get-Process -Name 'Sonarr.Console' -ErrorAction SilentlyContinue) {
        throw 'Sonarr.Console.exe is still running 90 s after the service stopped. Deploy aborted.'
    }
}

# Safety backup of the current bin (once per deploy)
$binDir = Join-Path $InstallDir 'bin'
if (Test-Path $binDir) {
    $backup = Join-Path $InstallDir ("bin.backup-" + (Get-Date -Format 'yyyyMMdd-HHmmss'))
    Write-Step "Backing up current bin -> $backup"
    Copy-Item $binDir $backup -Recurse

    # Keep only the 3 most recent backups so they don't accumulate forever.
    Get-ChildItem $InstallDir -Directory -Filter 'bin.backup-*' |
        Sort-Object Name -Descending | Select-Object -Skip 3 |
        ForEach-Object { Remove-Item $_.FullName -Recurse -Force -ErrorAction SilentlyContinue }
}

Write-Step 'Deploying backend -> bin\ …'
# /MIR (not /E): libraries upstream drops must not linger in bin\ (the backup above keeps the old set).
robocopy $backendOut $binDir /MIR /XD (Join-Path $backendOut 'UI') /NFL /NDL /NJH /NJS /NP | Out-Null
if ($LASTEXITCODE -gt 7) { throw "robocopy (backend) failed with code $LASTEXITCODE" }

Write-Step 'Deploying frontend -> bin\UI\ …  (where a Release build serves it from)'
robocopy $uiOut (Join-Path $binDir 'UI') /MIR /NFL /NDL /NJH /NJS /NP | Out-Null
if ($LASTEXITCODE -gt 7) { throw "robocopy (UI) failed with code $LASTEXITCODE" }

Write-Step "Starting service '$ServiceName'…"
Start-Service $ServiceName
Start-Sleep -Seconds 6

$status = (Get-Service $ServiceName).Status
Write-Step "Done. Service status: $status"
Write-Host "Reminder: keep Settings -> General -> Updates -> Automatic = OFF so the built-in updater can't overwrite this build." -ForegroundColor Yellow
