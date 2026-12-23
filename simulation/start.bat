@echo off
setlocal
cd /d "%~dp0" || exit /b 1
for %%I in (node.exe) do set "NODE_EXE=%%~$PATH:I"
if not defined NODE_EXE (
  for %%I in ("%ProgramFiles%\nodejs\node.exe" "%ProgramFiles(x86)%\nodejs\node.exe" "%LOCALAPPDATA%\Programs\nodejs\node.exe") do (
    if not defined NODE_EXE if exist "%%~I" set "NODE_EXE=%%~I"
  )
)
if not exist "%NODE_EXE%" (
  echo Node.js not found. Install Node.js LTS or add its directory to PATH.
  pause
  exit /b 1
)
"%NODE_EXE%" "%~dp0server.mjs" --open
if errorlevel 1 (
  pause
  exit /b 1
)
