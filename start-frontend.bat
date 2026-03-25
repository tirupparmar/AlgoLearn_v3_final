@echo off
echo Starting AlgoLearn Frontend...
cd /d "%~dp0frontend"
if not exist .env (echo VITE_BACKEND_URL=http://localhost:4000>.env)
npm install
npm run dev
pause
