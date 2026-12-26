@echo off
setlocal
cd /d "%~dp0"
set "npm_config_cache=%CD%\.aitest\npm"
set "PYTHONDONTWRITEBYTECODE=1"
set "skipArt="
set "batchRun="
for %%A in (%*) do (
  if /i "%%~A"=="--no-art" set "skipArt=--no-art"
  if /i "%%~A"=="--no-pause" set "batchRun=1"
)
where.exe node.exe >nul 2>nul
if errorlevel 1 (
  echo Install Node.js 22 with npm first. See docs\UNITY.md
  goto failed
)
set "needDeps="
for %%D in (@napi-rs\canvas vite three @dimforge\rapier3d-compat fflate typescript @types\three) do (
  if not exist "node_modules\%%D\package.json" set "needDeps=1"
)
if defined needDeps (
  call npm.cmd ci --no-audit --no-fund --cache .aitest/npm
  if errorlevel 1 goto failed
)
call npm.cmd run update -- %skipArt%
if errorlevel 1 goto failed
echo Built releases\Windrest-Windows.zip and releases\Island-Demo.zip
if not defined batchRun pause
exit /b 0
:failed
echo Check .aitest\delivery and docs\UNITY.md.
if not defined batchRun pause
exit /b 1
