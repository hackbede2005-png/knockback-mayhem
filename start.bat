@echo off
title Knockback Mayhem Server
set PATH=%LOCALAPPDATA%\Programs\nodejs;%PATH%
start "" http://localhost:3000
node server.js
pause
