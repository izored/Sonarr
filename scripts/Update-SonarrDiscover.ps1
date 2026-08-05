#requires -Version 5.1
<#
.SYNOPSIS
    Builds the Sonarr + Discover fork from source and deploys it over an
    existing Windows service install.

.DESCRIPTION
    Runs the backend (dotnet) and frontend (yarn) builds, stops the Sonarr
    service, copies the output into place (v5 serves its UI from
    <InstallDir>\UI, NOT <InstallDir>\bin\UI), and restarts the service.

    Run this from the repo root after `git rebase upstream/v5-develop`, or any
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

# Ensure the toolchain is reachable this session
$env:PATH = "$env:ProgramFiles\dotnet;$env:ProgramFiles\nodejs;$env:APPDATA\npm;" + $env:PATH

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
    Start-Sleep -Seconds 3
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
robocopy $backendOut $binDir /E /XD (Join-Path $backendOut 'UI') /NFL /NDL /NJH /NJS /NP | Out-Null
if ($LASTEXITCODE -gt 7) { throw "robocopy (backend) failed with code $LASTEXITCODE" }

Write-Step 'Deploying frontend -> UI\ …  (v5 serves UI from the install root, not bin)'
robocopy $uiOut (Join-Path $InstallDir 'UI') /MIR /NFL /NDL /NJH /NJS /NP | Out-Null
if ($LASTEXITCODE -gt 7) { throw "robocopy (UI) failed with code $LASTEXITCODE" }

Write-Step "Starting service '$ServiceName'…"
Start-Service $ServiceName
Start-Sleep -Seconds 6

$status = (Get-Service $ServiceName).Status
Write-Step "Done. Service status: $status"
Write-Host "Reminder: keep Settings -> General -> Updates -> Automatic = OFF so the built-in updater can't overwrite this build." -ForegroundColor Yellow
