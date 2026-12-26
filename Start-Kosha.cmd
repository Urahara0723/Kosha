@echo off
setlocal
cd /d "%~dp0" || (pause & exit /b 1)
echo Starting Kosha. Keep this window open while using the site.
if exist ".venv\Scripts\python.exe" (
    ".venv\Scripts\python.exe" -m kosha.web --open %*
    goto finished
)
where py.exe >nul 2>&1
if errorlevel 1 (
    python -m kosha.web --open %*
) else (
    py -3 -m kosha.web --open %*
)
:finished
if errorlevel 1 (
    echo Kosha stopped. Check the error above.
    pause
    exit /b 1
)
