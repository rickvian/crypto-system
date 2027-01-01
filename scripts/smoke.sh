#!/usr/bin/env bash
# Smoke-test a running API (local or deployed). Exits non-zero on first failure.
set -euo pipefail

API_BASE="${API_BASE_URL:-http://localhost:9000}"
API_BASE="${API_BASE%/}"

echo "Smoke test against: ${API_BASE}"

health="$(curl -sf "${API_BASE}/health")"
echo "GET /health -> ${health}"
echo "${health}" | grep -q '"status":"ok"'
echo "${health}" | grep -q '"database":"up"'

if [[ -n "${ADMIN_USERNAME:-}" && -n "${ADMIN_PASSWORD:-}" ]]; then
  login_body="$(curl -sf -X POST "${API_BASE}/auth/login" \
    -H "Content-Type: application/json" \
    -d "{\"username\":\"${ADMIN_USERNAME}\",\"password\":\"${ADMIN_PASSWORD}\"}")"
  echo "POST /auth/login -> ok"
  token="$(echo "${login_body}" | node -e "const j=JSON.parse(require('fs').readFileSync(0,'utf8')); if(!j.token) process.exit(1); process.stdout.write(j.token);")"
  curl -sf "${API_BASE}/auth/me" -H "Authorization: Bearer ${token}" >/dev/null
  echo "GET /auth/me -> ok"
else
  echo "Skipping auth (set ADMIN_USERNAME and ADMIN_PASSWORD to test login)."
fi

user_body="$(curl -sf -X POST "${API_BASE}/user" \
  -H "Content-Type: application/json" \
  -d "{\"username\":\"smoke_$(date +%s)\"}")"
token="$(echo "${user_body}" | node -e "process.stdout.write(JSON.parse(require('fs').readFileSync(0,'utf8')).token)")"
echo "POST /user -> ok"

curl -sf "${API_BASE}/balance" -H "Authorization: Bearer ${token}" | grep -q '"balance"'
echo "GET /balance -> ok"

curl -sf -X POST "${API_BASE}/topup" \
  -H "Authorization: Bearer ${token}" \
  -H "Content-Type: application/json" \
  -d '{"amount":10}' -o /dev/null -w ''
echo "POST /topup -> 204"

curl -sf "${API_BASE}/top_transactions_per_user" -H "Authorization: Bearer ${token}" >/dev/null
curl -sf "${API_BASE}/top_users" -H "Authorization: Bearer ${token}" >/dev/null
echo "GET /top_transactions_per_user and GET /top_users -> ok"

echo "Smoke test passed."