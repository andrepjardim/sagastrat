#!/bin/bash

echo "============================================"
echo " APJ SCE Scraper - Instalador Linux/macOS"
echo "============================================"
echo

# Verificar Python
if ! command -v python3 &>/dev/null; then
    echo "[ERRO] Python 3 não encontrado."
    echo "Instala com: sudo apt install python3 python3-pip  (Ubuntu/Debian)"
    echo "         ou: brew install python                   (macOS)"
    exit 1
fi

echo "[1/2] A instalar dependências Python..."
pip3 install -r requirements.txt
if [ $? -ne 0 ]; then
    echo "[ERRO] Falha ao instalar dependências."
    exit 1
fi

echo
echo "[2/2] A verificar Google Chrome..."
if command -v google-chrome &>/dev/null || command -v google-chrome-stable &>/dev/null; then
    echo "        Google Chrome encontrado."
elif command -v chromium-browser &>/dev/null || command -v chromium &>/dev/null; then
    echo "        Chromium encontrado (compatível)."
else
    echo "[AVISO] Google Chrome não detectado."
    echo "        Ubuntu/Debian: wget https://dl.google.com/linux/direct/google-chrome-stable_current_amd64.deb"
    echo "                       sudo dpkg -i google-chrome-stable_current_amd64.deb"
    echo "        macOS:         brew install --cask google-chrome"
fi

echo
echo "============================================"
echo " Instalação concluída!"
echo "============================================"
echo
echo "Para executar: python3 sce_scraper.py"