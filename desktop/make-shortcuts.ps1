# Installs the packaged OfficeHydra app and creates one desktop shortcut.
# Build it first:  npm run package
#
# The executable is copied to %LOCALAPPDATA%\Programs\OfficeHydra, so the
# shortcut keeps working if the project folder is moved or deleted.

$ErrorActionPreference = "Stop"

$here = Split-Path -Parent $MyInvocation.MyCommand.Path
$root = Split-Path -Parent $here
$installDir = Join-Path $env:LOCALAPPDATA "Programs\OfficeHydra"

$source = Join-Path $root "dist\office\OfficeHydra.exe"
if (-not (Test-Path $source)) {
  Write-Host "Not built yet. Run 'npm run package' first."
  exit 1
}

New-Item -ItemType Directory -Force -Path $installDir | Out-Null
$target = Join-Path $installDir "OfficeHydra.exe"
try {
  Copy-Item -Path $source -Destination $target -Force
} catch {
  # A running copy holds its own exe open; the existing shortcut keeps working.
  if (-not (Test-Path $target)) {
    Write-Host ("Could not install OfficeHydra: " + $_.Exception.Message)
    exit 1
  }
  Write-Host ("Kept the previous OfficeHydra build. Close OfficeHydra and run 'npm run shortcuts' again to update it.")
}

$iconSource = Join-Path $root "assets\icons\office.ico"
$iconTarget = Join-Path $installDir "office.ico"
if (Test-Path $iconSource) {
  Copy-Item -Path $iconSource -Destination $iconTarget -Force
  $iconLocation = $iconTarget + ",0"
} else {
  $iconLocation = $target + ",0"
}

$desktop = [Environment]::GetFolderPath("Desktop")
$lnk = Join-Path $desktop "OfficeHydra.lnk"
$shell = New-Object -ComObject WScript.Shell
$shortcut = $shell.CreateShortcut($lnk)
$shortcut.TargetPath = $target
$shortcut.WorkingDirectory = $installDir
$shortcut.IconLocation = $iconLocation
$shortcut.Description = "OfficeHydra"
$shortcut.Save()
Write-Host ("Created " + $lnk + "  ->  " + $target)
