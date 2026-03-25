@echo off
echo Starting AlgoLearn Backend...
cd /d "%~dp0backend"
if not exist .env (copy .env.example .env 2>nul || echo PORT=4000>.env)
npm install
node index.js
pause
