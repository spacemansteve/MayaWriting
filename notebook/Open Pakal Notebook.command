#!/bin/bash
set -e
cd "$(dirname "$0")"
export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"
if curl --silent --max-time 2 http://localhost:5173/ | grep -q '<title>Pakal Notebook</title>'; then
  open http://localhost:5173/
else
  npm run dev -- --open
fi
