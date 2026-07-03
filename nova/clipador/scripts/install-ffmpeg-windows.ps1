<#
Download a static FFmpeg build for Windows, extract it, and copy ffmpeg.exe to .venv\Scripts
Usage: Run from project root in PowerShell (Admin not required):
  .\scripts\install-ffmpeg-windows.ps1
#>

$ErrorActionPreference = 'Stop'
$projectRoot = Split-Path -Parent $MyInvocation.MyCommand.Path | Split-Path -Parent
$venvScripts = Join-Path $projectRoot '.venv\Scripts'

if (-not (Test-Path $venvScripts)) {
    Write-Host "Virtualenv Scripts folder not found at $venvScripts. Please create a venv first." -ForegroundColor Yellow
    exit 1
}

# Determine latest release URL from gyan.dev or a trusted mirror
$zipUrl = 'https://www.gyan.dev/ffmpeg/builds/ffmpeg-release-essentials.zip'
$tempZip = Join-Path $env:TEMP "ffmpeg.zip"

Write-Host "Downloading FFmpeg (essentials) from $zipUrl..."
Invoke-WebRequest -Uri $zipUrl -OutFile $tempZip -UseBasicParsing

$extractDir = Join-Path $env:TEMP "ffmpeg_extracted_$(Get-Random)"
New-Item -ItemType Directory -Path $extractDir | Out-Null

Write-Host "Extracting..."
Expand-Archive -Path $tempZip -DestinationPath $extractDir -Force

# Find ffmpeg.exe inside extracted folder
# Find ffmpeg.exe and ffprobe.exe inside extracted folder
$found_ffmpeg = Get-ChildItem -Path $extractDir -Filter 'ffmpeg.exe' -Recurse -ErrorAction SilentlyContinue | Select-Object -First 1
$found_ffprobe = Get-ChildItem -Path $extractDir -Filter 'ffprobe.exe' -Recurse -ErrorAction SilentlyContinue | Select-Object -First 1

if (-not $found_ffmpeg) {
  Write-Host "ffmpeg.exe not found inside archive." -ForegroundColor Red
  exit 1
}

$dest_ffmpeg = Join-Path $venvScripts 'ffmpeg.exe'
Copy-Item -Path $found_ffmpeg.FullName -Destination $dest_ffmpeg -Force
Write-Host "ffmpeg.exe copied to $dest_ffmpeg"

if ($found_ffprobe) {
  $dest_ffprobe = Join-Path $venvScripts 'ffprobe.exe'
  Copy-Item -Path $found_ffprobe.FullName -Destination $dest_ffprobe -Force
  Write-Host "ffprobe.exe copied to $dest_ffprobe"
} else {
  Write-Host "ffprobe.exe not found inside archive; some features may still require ffprobe." -ForegroundColor Yellow
}

# Cleanup
Remove-Item $tempZip -Force
Remove-Item -Recurse -Force $extractDir

Write-Host "Done. Reactivate your virtualenv to set FFMPEG_LOCATION automatically."
