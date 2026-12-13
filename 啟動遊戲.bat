@echo off
chcp 65001 >nul
title EngQuest 英文冒險 — 啟動中
set "PATH=%LOCALAPPDATA%\node-portable\node-v22.12.0-win-x64;%PATH%"
cd /d "%~dp0"

echo ========================================
echo   EngQuest 吉伊卡哇討伐英文冒險
echo   正在啟動本機伺服器並自動開啟瀏覽器...
echo   （遊玩期間請勿關閉此視窗）
echo ========================================

start "" cmd /c "timeout /t 2 /nobreak >nul && start http://localhost:5173"
call npm.cmd run dev -- --port 5173
pause
