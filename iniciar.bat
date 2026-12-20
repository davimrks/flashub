@echo off
chcp 65001 >nul
cd /d "%~dp0"
for /f "usebackq tokens=1,* delims==" %%A in ("%~dp0.env") do set "%%A=%%B"
echo.
echo === Iniciando o app ===
echo.

where node >nul 2>nul
if errorlevel 1 (
  echo O Node.js nao esta instalado. Instale em https://nodejs.org e rode este arquivo de novo.
  pause
  exit /b
)

node -e "const [a,b]=process.versions.node.split('.').map(Number);process.exit(a>22||(a===22&&b>=18)?0:1)"
if errorlevel 1 (
  echo Seu Node.js e antigo demais. Instale a versao mais recente em https://nodejs.org e rode de novo.
  node -v
  pause
  exit /b
)

if not exist "node_modules" (
  echo Instalando dependencias, pode demorar alguns minutos...
  call npm install
)

if not exist "apps\pocketbase\pocketbase.exe" (
  echo Baixando o PocketBase...
  powershell -NoProfile -ExecutionPolicy Bypass -Command "[Net.ServicePointManager]::SecurityProtocol=[Net.SecurityProtocolType]::Tls12; $r=Invoke-RestMethod 'https://api.github.com/repos/pocketbase/pocketbase/releases/latest'; $a=$r.assets | Where-Object { $_.name -like '*windows_amd64.zip' } | Select-Object -First 1; Invoke-WebRequest $a.browser_download_url -OutFile 'pb.zip'; Expand-Archive 'pb.zip' -DestinationPath 'apps\pocketbase' -Force; Remove-Item 'pb.zip'"
)
if not exist "apps\pocketbase\pocketbase.exe" (
  echo Nao consegui baixar o PocketBase. Baixe manualmente em https://github.com/pocketbase/pocketbase/releases e coloque o pocketbase.exe na pasta apps\pocketbase.
  pause
  exit /b
)

echo Abrindo o banco de dados...
start "PocketBase (nao feche)" cmd /k "cd /d %~dp0apps\pocketbase && pocketbase.exe serve --http=127.0.0.1:8090 --hooksWatch=false"
timeout /t 5 >nul

echo Abrindo o site...
start "Site (nao feche)" cmd /k "cd /d %~dp0apps\web && set NODE_ENV=development&& node --conditions=development --env-file-if-exists=.env server.ts"
timeout /t 8 >nul

start http://localhost:3000
echo.
echo Pronto. Se o navegador nao abriu, acesse http://localhost:3000
echo Para encerrar, feche as duas janelas pretas "nao feche".
pause
