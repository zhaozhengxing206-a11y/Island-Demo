@echo off
cd /d "%~dp0"
call npm.cmd run blender
if errorlevel 1 pause
