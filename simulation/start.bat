@echo off
setlocal
cd /d "%~dp0" || exit /b 1
for %%I in (node.exe) do set "NODE_EXE=%%~$PATH:I"
if not defined NODE_EXE set "NODE_EXE=%USERPROFILE%\.cache\codex-runtimes\codex-primary-runtime\dependencies\node\bin\node.exe"
if not exist "%NODE_EXE%" (
  echo Node.js not found. Install Node.js LTS and try again.
  pause
  exit /b 1
)
"%NODE_EXE%" "%~dp0server.mjs" --open
if errorlevel 1 (
  pause
  exit /b 1
)
