@echo off
setlocal
set "browser=%ProgramFiles%\Google\Chrome\Application\chrome.exe"
if not exist "%browser%" set "browser=%LOCALAPPDATA%\Google\Chrome\Application\chrome.exe"
if not exist "%browser%" set "browser=%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe"
if not exist "%browser%" (
  start "" "%~dp0index.html"
  exit /b
)
set "page=%~dp0index.html"
start "" "%browser%" --no-first-run --no-default-browser-check --user-data-dir="%LOCALAPPDATA%\OttomanRun\GameProfile" --autoplay-policy=no-user-gesture-required --app="file:///%page:\=/%"
