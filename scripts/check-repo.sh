#!/bin/bash
# check repo existence on GitHub
set -e
GH_TOKEN=$(cut -d= -f2 /root/github.env | head -1)
code=$(curl -s -o /dev/null -w "%{http_code}" -H "Authorization: token $GH_TOKEN" https://api.github.com/repos/Carlys17/agentparallax)
echo "repo check: $code"
if [ "$code" = "404" ]; then
  echo "repo not found - creating"
  curl -s -X POST \
    -H "Authorization: token $GH_TOKEN" \
    -H "Accept: application/vnd.github+json" \
    https://api.github.com/user/repos \
    -d '{"name":"agentparallax","description":"AgentParallax - the discovery layer for onchain AI agents on BNB Smart Chain. Build the Era hackathon.","private":false}' | head -5
fi