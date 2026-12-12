#!/usr/bin/env bash
# Posts one fake GooglyIQ proposal to Signoff with curl.
# The content is sample data for testing, not a real post.
#
#   SIGNOFF_URL=http://localhost:3000 SIGNOFF_API_KEY=so_... ./scripts/seed-googlyiq.sh
set -euo pipefail

# Read SIGNOFF_* from .env without executing it (a Neon URL contains "&").
# Values already set in the shell win.
env_get() { [ -f .env ] && grep -E "^$1=" .env | tail -n 1 | cut -d= -f2- || true; }
: "${SIGNOFF_URL:=$(env_get SIGNOFF_URL)}"
: "${SIGNOFF_URL:=http://localhost:3000}"
: "${SIGNOFF_API_KEY:=$(env_get SIGNOFF_API_KEY)}"
: "${SIGNOFF_API_KEY:?Set SIGNOFF_API_KEY (from npm run agent:create -- --name googlyiq)}"

# Expires in 20 hours. GNU date first, then BSD/macOS date.
EXPIRES=$(date -u -d '+20 hours' +%Y-%m-%dT%H:%M:%SZ 2>/dev/null || date -u -v+20H +%Y-%m-%dT%H:%M:%SZ)

curl -sS -X POST "$SIGNOFF_URL/api/proposals" \
  -H "Authorization: Bearer $SIGNOFF_API_KEY" \
  -H "Content-Type: application/json" \
  --data-binary @- <<JSON
{
  "agent": "googlyiq",
  "title": "Post reel: MI Tribe Quiz, Round 2",
  "body": "**Caption**\n\nMumbai fans, Round 2 is yours. 5 questions, 30 seconds each. Drop your score below and tag the friend who thinks they know MI better than you.\n\n#MumbaiIndians #CricketQuiz #GooglyIQ",
  "preview_url": "https://example.com/googlyiq/previews/mi-round-2.mp4",
  "action_type": "instagram_reel",
  "payload": {
    "platform": "instagram",
    "format": "reel",
    "quiz_id": "mi-tribe-r2",
    "questions": 5,
    "audio": "narration-v3"
  },
  "why_now": "Sample data. MI is the only big tribe without a Round 2 yet, and three comments on the last MI reel asked for one.",
  "evidence": "Tribe Round 2s are our best format: CSK 1,965 views, RCB 1,815. Generic history quizzes median about half that.",
  "prediction": {
    "text": "Expect 1,500+ views and above-median shares within 72 hours.",
    "metric": "views",
    "value": 1500
  },
  "signal_tags": ["tribe_unserved", "comment_request", "format_round2"],
  "expires_at": "$EXPIRES"
}
JSON
echo
