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

if not exist "apps\web\.env" (
  echo Falta o arquivo apps\web\.env, com o endereco e as chaves do Supabase.
  echo Copie apps\web\.env.example, preencha e rode de novo. O passo a passo esta em docs\supabase.md.
  pause
  exit /b
)

set "NODE_ENV=development"
set "HOST=127.0.0.1"
set "PORT=13001"
echo Abrindo o site...
set "SITE=http://127.0.0.1:%PORT%"
curl.exe -fsS "%SITE%/login" -o NUL 2>nul || start "Flashub Web" /D "%~dp0apps\web" node.exe --conditions=development --env-file-if-exists=.env server.ts
curl.exe -fsS --retry 30 --retry-delay 1 --retry-connrefused "%SITE%/login" -o NUL 2>nul || goto erro
start "" "%SITE%/motorista"
exit /b 0

:erro
echo O Flashub nao respondeu. Confira a janela Flashub Web.
pause
exit /b 1
