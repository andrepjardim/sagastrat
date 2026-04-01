@echo off
echo ============================================
echo  APJ SCE Scraper - Instalador Windows
echo ============================================
echo.

:: Verificar Python
python --version >nul 2>&1
if errorlevel 1 (
    echo [ERRO] Python nao encontrado.
    echo Instala Python 3.8+ em https://www.python.org/downloads/
    echo Certifica-te de marcar "Add Python to PATH" durante a instalacao.
    pause
    exit /b 1
)

echo [1/2] A instalar dependencias Python...
pip install -r requirements.txt
if errorlevel 1 (
    echo [ERRO] Falha ao instalar dependencias.
    pause
    exit /b 1
)

echo.
echo [2/2] A verificar Google Chrome...
reg query "HKEY_LOCAL_MACHINE\SOFTWARE\Google\Chrome" >nul 2>&1
if errorlevel 1 (
    reg query "HKEY_CURRENT_USER\SOFTWARE\Google\Chrome" >nul 2>&1
    if errorlevel 1 (
        echo [AVISO] Google Chrome nao detectado.
        echo Instala o Chrome em https://www.google.com/chrome/
        echo O scraper requer o Google Chrome instalado para funcionar.
        pause
        exit /b 1
    )
)
echo         Google Chrome encontrado.

echo.
echo ============================================
echo  Instalacao concluida com sucesso!
echo ============================================
echo.
echo Para executar: python sce_scraper.py
echo.
pause