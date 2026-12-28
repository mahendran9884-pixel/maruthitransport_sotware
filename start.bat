@echo off
title Maruthi Transport Server
echo Starting Maruthi Transport at http://localhost:4000 ...
start "" "http://localhost:4000"
node server/index.js
pause
