@echo off
cd /d "%~dp0"
where.exe node.exe >nul 2>nul
if errorlevel 1 (
  if exist "dist\Windrest.html" (
    start "" "dist\Windrest.html"
    exit /b
  )
  echo Install Node.js 22.23.5 with npm. See docs\DEPLOY.md
  goto fail
)
node.exe -e "fetch('http://127.0.0.1:5186/',{redirect:'error',signal:AbortSignal.timeout(1500)}).then(r=>r.text()).then(s=>process.exit(s.includes('windrest-isle')?0:1)).catch(()=>process.exit(1))"
if not errorlevel 1 (
  start "" "http://127.0.0.1:5186/"
  exit /b
)
if not exist "node_modules\vite\bin\vite.js" goto install
if not exist "node_modules\@dimforge\rapier3d-compat\package.json" goto install
goto play
:install
call npm.cmd ci --no-audit --no-fund --cache .aitest/npm
if errorlevel 1 goto fail
:play
call npm.cmd run dev
if not errorlevel 1 exit /b
:fail
pause
