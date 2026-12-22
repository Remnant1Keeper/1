@echo off
setlocal
chcp 65001 >nul
if not exist "%~dp0launch_lesson.ps1" (
  echo [ERROR] launch_lesson.ps1 not found. Extract the entire ZIP archive first.
  pause
  exit /b 1
)
powershell.exe -NoLogo -NoProfile -ExecutionPolicy Bypass -NoExit -File "%~dp0launch_lesson.ps1" -Build
