@echo off
setlocal
cd /d "%~dp0"
title Electromontage PRO 1.0 - Radmin VPN
chcp 65001 >nul
where node.exe >nul 2>nul
if errorlevel 1 (
 echo Install Node.js 22 or newer from https://nodejs.org and run again.
 pause
 exit /b 1
)
node.exe room.cjs --vpn --stand
if errorlevel 1 pause
