#!/bin/bash
echo "🌐 Starting AlgoLearn Frontend..."
cd "$(dirname "$0")/frontend"
if [ ! -f .env ]; then
  echo "VITE_BACKEND_URL=http://localhost:4000" > .env
fi
npm install --silent
npm run dev
