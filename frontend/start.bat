@echo off
cd /d "%~dp0"
echo Open http://localhost:5500
python -m http.server 5500
