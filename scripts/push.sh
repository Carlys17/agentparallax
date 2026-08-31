#!/bin/bash
# push baseline to Carlys17/agentparallax
set -e
cd /root/work/agentparallax
GH_TOKEN=$(cut -d= -f2 /root/github.env | head -1)
git remote remove origin 2>/dev/null || true
git remote add origin "https://x-access-token:${GH_TOKEN}@github.com/Carlys17/agentparallax.git"
git push -u origin main 2>&1 | tail -3
git remote set-url --push origin "https://x-access-token:${GH_TOKEN}@github.com/Carlys17/agentparallax.git"