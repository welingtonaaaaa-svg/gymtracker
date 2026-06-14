@echo off
title GymTracker - Publicar no GitHub
color 0A
echo.
echo  ============================================
echo   GYMTRACKER - Publicar no GitHub Pages
echo  ============================================
echo.

:: Verifica se git esta instalado
git --version >nul 2>&1
if errorlevel 1 (
    echo  [ERRO] Git nao encontrado!
    echo  Baixe em: https://git-scm.com/download/win
    echo.
    pause
    exit /b
)

:: Verifica se ja existe repo
if exist ".git" (
    echo  Repositorio ja existe! Pulando init...
    goto :commit
)

echo  1. Criando repositorio local...
git init
echo.

:commit
echo  2. Adicionando arquivos...
git add -A
echo.

echo  3. Criando commit...
git commit -m "GymTracker - Personal Trainer Digital"
echo.

echo  4. Configurando branch principal...
git branch -M main
echo.

echo  ============================================
echo   PROXIMOS PASSOS:
echo  ============================================
echo.
echo  5. Crie um repositorio no GitHub:
echo     https://github.com/new
echo     Nome: gymtracker
echo     NAO marque "Add README"
echo.
echo  6. Depois rode:
echo     git remote add origin https://github.com/SEU-USER/gymtracker.git
echo     git push -u origin main
echo.
echo  7. Ative GitHub Pages:
echo     Repositorio > Settings > Pages
echo     Source: Main branch
echo     Save
echo.
echo  8. Acesse:
echo     https://SEU-USER.github.io/gymtracker/
echo.
echo  ============================================
pause
