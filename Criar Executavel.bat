@echo off
title GymTracker - Gerar Executavel HTTPS
color 0B
echo.
echo  ============================================
echo   Gerando EXECUTAVEL HTTPS do GymTracker
echo  ============================================
echo.

:: Verifica se PyInstaller esta instalado
pip show pyinstaller >nul 2>&1
if errorlevel 1 (
    echo  Instalando PyInstaller...
    pip install pyinstaller
    echo.
)

:: Verifica se cryptography esta instalado
pip show cryptography >nul 2>&1
if errorlevel 1 (
    echo  Instalando cryptography...
    pip install cryptography
    echo.
)

echo  Compilando para .exe...
echo.

pyinstaller --onefile --noconsole --name "GymTracker HTTPS" --distpath "%~dp0" --clean "%~dp0servidor_https.py"

:: Limpa pastas temporarias do build
if exist "%~dp0build" rmdir /s /q "%~dp0build"
if exist "%~dp0GymTracker HTTPS.spec" del "%~dp0GymTracker HTTPS.spec"

echo.
echo  ============================================
echo   PRONTO!
echo  ============================================
echo.
echo  O executavel esta em:
echo  %~dp0GymTracker HTTPS.exe
echo.
echo  Dica: Copie o .exe para junto da pasta do app
echo  e rode nele para iniciar o servidor HTTPS.
echo.
pause
