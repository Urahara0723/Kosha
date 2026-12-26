@echo off
cd /d "%~dp0"
python -m kosha.web --open
if errorlevel 1 pause
