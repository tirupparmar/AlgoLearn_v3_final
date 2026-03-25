#!/bin/bash
echo "🚀 Starting AlgoLearn Backend..."
cd "$(dirname "$0")/backend"
if [ ! -f .env ]; then
  cp .env.example .env 2>/dev/null || echo "PORT=4000" > .env
fi
npm install --silent
node index.js
