# Connecting an agent to Signoff

This is the whole loop from the agent's side. It's written for the GooglyIQ agent, but any agent works the same way.

The rule: **the agent never acts on something until Signoff says it's approved, and it publishes `decision.final_body`, not its own draft.** Signoff never posts anything itself.

## 0. Setup

You need two things, both kept in the agent's secrets:

- `SIGNOFF_URL`, for example `https://signoff-sxns.onrender.com`
- `SIGNOFF_API_KEY`, from `npm run agent:create -- --name googlyiq`

If the agent can receive HTTP requests, give Signoff a callback URL:

```bash
npm run agent:callback -- --name googlyiq --callback https://your-agent.example.com/signoff
```

If it can't, skip that and poll (step 3).

Render's free plan sleeps after 15 idle minutes, so the first request can take 30 to 60 seconds. Use a timeout of at least 90 seconds and retry once.

## 1. Read the brief, before every batch of ideas

```bash
curl "$SIGNOFF_URL/api/brief" -H "Authorization: Bearer $SIGNOFF_API_KEY"
```

This is what makes it a loop. It returns:

| Field | Use it to |
| --- | --- |
| `goal` | Aim. `focus` is the human's own words about the channel; treat it as the brief for every idea |
| `health` | Notice trouble. If `state` is `dropped`, fix that before making more of the same |
| `typical_range` | Predict. Start from this range, not from your best post |
| `do_next` | Decide what to make. Each one shows its numbers |
| `learned` | Remember what worked. `small_sample: true` means it's only a hint |
| `feedback` | Learn taste: every no, note and edit, newest first |
| `messages` | Answer the human. See below |

`messages` are questions and requests from the Ask page. Do the work, then reply in Markdown:

```bash
curl -X POST "$SIGNOFF_URL/api/messages/<id>/reply" \
  -H "Authorization: Bearer $SIGNOFF_API_KEY" -H "Content-Type: application/json" \
  -d '{ "body": "Looked at 20 cricket channels. The three that grew fastest all..." }'
```

Each message takes one reply. A message is never approval to post: anything that goes public still needs its own approved proposal. Read the brief whenever you check in, not only when you pitch, so answers come quickly.

## 2. Propose

```bash
curl -X POST "$SIGNOFF_URL/api/proposals" \
  -H "Authorization: Bearer $SIGNOFF_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "title": "Post reel: MI Tribe Quiz, Round 2",
    "body": "Caption text, exactly as it would be posted",
    "action_type": "instagram_reel",
    "preview_url": "https://link-to-the-rendered-video.mp4",
    "payload": { "quiz_id": "mi-tribe-r2" },
    "why_now": "What signal makes this the right thing today",
    "evidence": "What our own numbers say",
    "prediction": { "text": "Expect 1,500+ views", "metric": "views", "value": 1500 },
    "signal_tags": ["tribe_unserved", "comment_request"],
    "expires_at": "2026-12-13T06:00:00Z"
  }'
```

Save the `id` it returns. Set `expires_at` when the item goes stale (a match-day post is worthless the next day). Expired proposals can't be approved.

Put everything the executor needs in `payload`, so the agent can act from the decision alone.

## 3. Wait for the decision

**Webhook.** Signoff POSTs to your callback URL:

```json
{ "event": "proposal.decided", "delivery_id": "…", "proposal": { "id": "…", "status": "approved", "decision": { "decision": "approved", "final_body": "…", "edited": true, "note": "…" }, "…": "…" } }
```

Check the signature before trusting it (Node):

```js
import { createHash, createHmac, timingSafeEqual } from "node:crypto";

function verifySignoff(rawBody, header, apiKey) {
  const { t, v1 } = Object.fromEntries(header.split(",").map((kv) => kv.split("=")));
  if (!t || !v1 || Math.abs(Date.now() / 1000 - Number(t)) > 300) return false;
  const secret = createHash("sha256").update(apiKey).digest("hex");
  const expected = createHmac("sha256", secret).update(`${t}.${rawBody}`).digest("hex");
  return v1.length === expected.length && timingSafeEqual(Buffer.from(v1), Buffer.from(expected));
}
```

Answer `200` quickly and do the work afterwards. The same `delivery_id` can arrive twice; ignore repeats.

**Polling.** `GET $SIGNOFF_URL/api/proposals/<id>` until `status` is no longer `pending`. Every 15 minutes is plenty. Webhook retries also run when you poll.

## 4. Act, only if approved

- `approved`: publish `decision.final_body`. If `decision.edited` is true, the human changed your draft; read `decision.note` for why.
- `rejected`: don't publish. `decision.note` says why. Learn from it.
- `expired`: don't publish.

## 5. Report the outcome

```bash
curl -X POST "$SIGNOFF_URL/api/proposals/<id>/outcome" \
  -H "Authorization: Bearer $SIGNOFF_API_KEY" -H "Content-Type: application/json" \
  -d '{ "status": "done", "result_url": "https://www.instagram.com/reel/..." }'
```

If it failed, send `"status": "failed"` with a `note`. If a retry works, send `done` later; the latest report wins.

## 6. Report metrics, more than once

Send running totals each time you check. Suggested: 1 hour, 24 hours, 72 hours, 7 days after posting.

```bash
curl -X POST "$SIGNOFF_URL/api/proposals/<id>/metrics" \
  -H "Authorization: Bearer $SIGNOFF_API_KEY" -H "Content-Type: application/json" \
  -d '{ "views": 1820, "reach": 1490, "likes": 97, "comments": 12, "shares": 31, "saves": 18, "follows": 6, "avg_watch_seconds": 11.4 }'
```

Send whatever you have; missing fields are fine. Always include `follows` if the platform gives it: it's the number that was missing for half the posts in the Dec 12 audit.

Put the content format in the proposal's `payload.format` (for example `guess_the_player`) and the reason in `signal_tags`. Signoff groups results by format, which is how the forecasts, lessons and `/api/brief` are built.

## 7. Share what you're seeing

Once a day, a pulse: what's happening and why it matters. Once a week, a readout: what worked, what didn't, what you'll try next. Markdown is fine.

```bash
curl -X POST "$SIGNOFF_URL/api/signals" \
  -H "Authorization: Bearer $SIGNOFF_API_KEY" -H "Content-Type: application/json" \
  -d '{ "kind": "pulse", "title": "Auction day tomorrow", "body": "- Search for player names is spiking" }'
```

`kind` is `pulse` or `readout` (default `pulse`). Pulses open from Research on Home. The newest readout is at the bottom of Report.

## 8. Report the follower count, daily

```bash
curl -X POST "$SIGNOFF_URL/api/account-stats" \
  -H "Authorization: Bearer $SIGNOFF_API_KEY" -H "Content-Type: application/json" \
  -d '{ "followers": 612 }'
```

This drives the goal on Home and the follower chart. To fill in the chart's past, send older counts with `recorded_at`.

## 9. Backfill what you posted before Signoff (once)

So Stats covers everything, send past posts in batches of up to 200:

```bash
curl -X POST "$SIGNOFF_URL/api/import" \
  -H "Authorization: Bearer $SIGNOFF_API_KEY" -H "Content-Type: application/json" \
  -d '{ "posts": [ { "title": "Guess the Player: MI legends", "posted_at": "2026-10-02T18:00:00Z",
        "result_url": "https://www.instagram.com/reel/...", "format": "guess_the_player",
        "signal_tags": ["ipl_auction"], "metrics": { "views": 1840, "follows": 14, "saves": 40 } } ] }'
```

Only `title` and `posted_at` are required, but send `result_url` (it's how repeats get skipped), `format`, and whatever metrics you have. They show in History as "Imported" and count in Stats; set the range to "All time" to see them.

## Errors

Every error looks like `{ "error": { "code": "...", "message": "...", "details": [...] } }`.

| Code | When |
| --- | --- |
| `401` | Missing, invalid or revoked key |
| `404` | Not your proposal, or no such id |
| `409` | Out of order: outcome before approval, metrics before a `done` outcome, or a second reply to a message |
| `422` | Validation. `details` lists each problem |
