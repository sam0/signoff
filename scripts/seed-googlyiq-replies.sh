#!/usr/bin/env bash
# Posts three fake GooglyIQ comment-reply proposals, for trying batch approve.
# Sample data only. Same env vars as seed-googlyiq.sh.
set -euo pipefail

env_get() { [ -f .env ] && grep -E "^$1=" .env | tail -n 1 | cut -d= -f2- || true; }
: "${SIGNOFF_URL:=$(env_get SIGNOFF_URL)}"
: "${SIGNOFF_URL:=http://localhost:3000}"
: "${SIGNOFF_API_KEY:=$(env_get SIGNOFF_API_KEY)}"
: "${SIGNOFF_API_KEY:?Set SIGNOFF_API_KEY (from npm run agent:create -- --name googlyiq)}"

post() {
  curl -sS -o /dev/null -w "%{http_code} $1\n" -X POST "$SIGNOFF_URL/api/proposals" \
    -H "Authorization: Bearer $SIGNOFF_API_KEY" \
    -H "Content-Type: application/json" \
    --data-binary @- <<JSON
{
  "title": "Reply to @$1",
  "body": "$2",
  "action_type": "comment_reply",
  "payload": { "platform": "instagram", "comment_author": "$1" },
  "why_now": "Sample data. Unanswered comment on the latest reel, $3.",
  "evidence": "Reels where we reply within a day get more follow-up comments than ones we leave quiet.",
  "prediction": { "text": "A reply keeps the thread going.", "metric": "comments", "value": 1 },
  "signal_tags": ["comment_reply"]
}
JSON
}

post "cricket_dad_99" "Ha, 4/5 is solid. Question 3 caught a lot of people. Round 2 drops this week." "2h old"
post "rcb_forever" "Fair point, we owe RCB fans a tougher round. Noted for next week." "5h old"
post "statsguru_k" "Good catch, thanks. It was 1983, not 1987. We'll pin a correction." "9h old"
