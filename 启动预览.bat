@echo off
chcp 65001 >nul
title 系解通 · 启动预览
cd /d "%~dp0"
echo.
echo   系解通 · 本地预览启动中...
echo   浏览器会自动打开 http://localhost:5173/
echo   会弹出一个新的黑色窗口运行预览服务，使用期间请不要关闭它。
echo.
if not exist "node_modules" (
  echo   首次运行，正在安装依赖，大约需要 1 分钟，请稍等...
  call npm install
)
start "系解通-预览服务" /D "%~dp0" cmd /k "npm run dev"
timeout /t 4 /nobreak >nul
start "" "http://localhost:5173/"
echo   已打开浏览器。本窗口 3 秒后自动关闭。
timeout /t 3 /nobreak >nul
exit
