@echo off
cd /d "%~dp0"
where node.exe >nul 2>nul
if errorlevel 1 (
 start "" "Workshop.html"
 exit /b
)
node -e "fetch('http://127.0.0.1:4190/').then(r=>r.text()).then(t=>process.exit(t.includes('id='+String.fromCharCode(34)+'view')?0:1)).catch(()=>process.exit(1))"
if errorlevel 1 (
 start "Electromontage PRO - server" /min node.exe room.cjs
 timeout /t 2 /nobreak >nul
)
start "" "http://127.0.0.1:4190/"
