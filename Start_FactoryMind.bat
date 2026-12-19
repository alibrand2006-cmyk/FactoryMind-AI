@echo off
setlocal
cd /d "%~dp0"
if not exist ".venv\Scripts\python.exe" (
  echo Copy this update into the existing FactoryMind-AI project folder.
  pause
  exit /b 1
)
".venv\Scripts\python.exe" start_factorymind.py
if errorlevel 1 pause
