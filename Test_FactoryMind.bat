@echo off
setlocal
cd /d "%~dp0"
if not exist ".venv\Scripts\python.exe" (
 echo Copy the update to your existing FactoryMind-AI folder first.
 pause
 exit /b 1
)
".venv\Scripts\python.exe" -X utf8 test_factorymind.py
set "result=%errorlevel%"
pause
exit /b %result%
