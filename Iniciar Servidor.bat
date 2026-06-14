@echo off
title GymTracker - Servidor HTTPS
color 0A
echo.
echo  ============================================
echo   GYMTRACKER - Instalar no Celular (HTTPS)
echo  ============================================
echo.
echo  Iniciando servidor HTTPS...
echo.

:: Verifica se Python esta instalado
python --version >nul 2>&1
if errorlevel 1 (
    echo  [ERRO] Python nao encontrado!
    echo  Baixe em: https://www.python.org/downloads/
    echo.
    pause
    exit /b
)

:: Inicia o servidor HTTPS
python "%~dp0servidor_https.py"

pause
