@echo off
chcp 65001 >nul
title Rasp Shop
cd /d "%~dp0"
where node >nul 2>nul || (echo Node.js fehlt. Bitte von https://nodejs.org installieren ^(LTS^) und nochmals starten.& pause & exit /b 1)
node -e "const [a,b]=process.versions.node.split(String.fromCharCode(46)).map(Number);process.exit(a>22||a===22&&b>=13?0:1)" || (echo Node.js ist zu alt, noetig ist 22.13 oder neuer: https://nodejs.org & pause & exit /b 1)
if not exist data\stadt.mmdb (echo Hole die Ortsdatei fuer die Besucherkarte, rund 60 MB ...& node server\ortsdatei.mjs)
start "" /min cmd /c "timeout /t 2 >nul & start http://localhost:3200"
node server\server.mjs
pause
