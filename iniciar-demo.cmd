@echo off
cd /d "%~dp0"
echo Encendiendo la demostracion (portal, n8n y servidor MCP)...
call npm run demo -- --inyeccion --abrir
pause
