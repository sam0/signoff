# Signoff

The decision loop for AI agents: listen, decide, approve, post, measure, learn.

An agent proposes one specific action and says why. A human approves it, edits it, or rejects it. The agent does the work and reports what happened. Signoff remembers every decision and keeps score on whether the agent's predictions came true.

## Why I'm building this

I run GooglyIQ, a small Instagram cricket-quiz channel. A Claude agent does most of the work: it writes the quiz, fact-checks it, narrates it, renders it, and can post and reply through the Instagram API. I have one rule: nothing posts without my explicit OK for that exact item.

The rule is fine. Where it lives is the problem. Approval happens in a chat thread, with magic reply phrases. When I'm busy, proposals sit there. On Dec 9 and 10, 2026, the channel went dark for two days, with 9 comment replies still waiting for my OK.

An audit on Dec 12 turned up more:

- About 29% of people who start a quiz finish it.
- 63% of reels got zero comments.
- Tribe quizzes (one IPL team's fans) did much better than general history quizzes.
- Experiments had been "running" for weeks with no readout.
- Follows were missing for about half the posts, because nobody logged outcomes against the decisions that produced them.

Listening, deciding, approving, posting, measuring and learning all happen in different places. So the loop never turns, and the channel doesn't get smarter.

Signoff puts that loop in one place. GooglyIQ is customer zero, but Signoff doesn't depend on it. Any agent with an API key can connect.

## The idea: a proposal carries its reasoning

A proposal is a small bet, not just "post this":

- **What**: the exact action and content.
- **Why now**: the signal behind it (a match tonight, a team's fans not served in a week, comments asking for it).
- **Evidence**: what the channel's own data says.
- **Prediction**: the expected result, stated before posting. For example, 1,500 views.

When the results come in, Signoff compares them with the prediction. Over time that shows which signals actually predict performance.

Signoff never posts anything itself, and it doesn't call an LLM. It routes decisions and keeps the record. Agents do the work.

<img src="docs/screenshots/desktop-inbox.png" alt="Home on desktop: the goal, the four steps of the loop, and ideas waiting for your OK" width="100%">

<img src="docs/screenshots/desktop-report.png" alt="Report on desktop: the week in one line, views per post, what we learned, what to do next time" width="100%">

<p>
  <img src="docs/screenshots/inbox.png" alt="Home on a phone" width="240">
  <img src="docs/screenshots/detail.png" alt="Proposal detail with approve, edit and reject" width="240">
  <img src="docs/screenshots/ask.png" alt="Ask on a phone: a question about the channel, answered from its numbers" width="240">
</p>

<sub>Sample data.</sub>

## Status

Steps 1 to 4 of 5 from [SPEC.md](SPEC.md) are done. What works today:

- [x] Postgres schema for agents, proposals, decisions, outcomes, metrics, signals
- [x] `POST /api/proposals` with per-agent API keys (stored as hashes, revocable)
- [x] `GET /api/proposals/:id` so an agent can check its proposal
- [x] CLI to create, rotate, revoke and list agents
- [x] A curl script that sends a fake GooglyIQ proposal
- [x] Render Blueprint (`render.yaml`) for free-tier hosting, with Neon for Postgres
- [x] GitHub sign-in for one allowed account
- [x] The loop, on Home: Research, Ideas, Posted, Learned. Each step says where it stands and opens it
- [x] Your goal: followers or views a month, a date, and what the agent should know about the channel. Home shows the pace you have and the pace you need
- [x] An alarm when views change level. Signoff compares recent posts with the ones before them and says when the drop started and whether every format fell
- [x] Forecasts: each idea shows what similar recent posts got, next to what the agent predicts
- [x] Ask: questions about the numbers are answered on the spot. Anything else goes to the agent, and its reply lands in the same thread
- [x] Report: the week in one line, views per post, what we learned, and what changes next time
- [x] `GET /api/brief`: the goal, the lessons, your feedback and your questions, so the agent starts each batch with what was learned from the last
- [x] Answers, forecasts and tips are plain rules over the numbers the agent reports. They use medians and recent posts, so one hit or an old streak doesn't skew them. No AI; each one shows its math
- [x] Detail view with preview, why now, evidence, prediction
- [x] Approve right from Home (5 seconds to undo), say No with a one-tap reason, or open an idea to edit it first
- [x] Backlog: tap Later to park an idea and decide another time. It stays pending for the agent and still expires when the agent said it would
- [x] Signed webhook to the agent when a proposal is decided, with retries; polling as the fallback
- [x] Outcome and metrics endpoints, and actual vs predicted on the proposal page
- [x] GooglyIQ agent wired end to end (lives in the GooglyIQ repo; guide in [docs/agents.md](docs/agents.md))
- [x] History: every decision with its result, searchable, filter by approved, rejected, expired
- [x] All the numbers: followers chart, key numbers, typical views by format and topic, top posts, and your decisions. Date range: 7, 30, 90 days or all time
- [x] Research: the agent's daily pulse (what's happening) and weekly readout (what it learned)
- [x] Expiry: pending proposals past `expires_at` flip to `expired` whenever Home or History loads
- [x] Backfill: `POST /api/import` brings in posts from before Signoff so Stats covers the whole history
- [x] Works on desktop (side menu, two-column dashboard) and phone (bottom bar). Light mode only, on purpose
- [ ] Email nudge (needs an email service; left out until there's a free one we're happy with)

Decisions are recorded with who, when, the note, and the edited body.

Signoff only scores a prediction once its latest metrics are at least 72 hours after posting, so a post isn't called a miss while it's still growing. "What's working" groups by `payload.format` when the agent sends one, otherwise by action type.

## Run it locally

You need Node 20 or later and a Postgres database. A local Postgres works, and so does a free [Neon](https://neon.tech) database.

```bash
npm install
cp .env.example .env          # then set DATABASE_URL
npm run db:migrate
npm run agent:create -- --name googlyiq
```

The last command prints an API key once. Only its SHA-256 hash is stored. Put the key in `.env` as `SIGNOFF_API_KEY`, then:

```bash
npm run dev
./scripts/seed-googlyiq.sh
./scripts/seed-googlyiq-replies.sh
```

You should get `201`s back. The seed content is sample data, not real posts.

To see the inbox locally, set `ALLOWED_GITHUB_LOGIN` in `.env` to your GitHub username, open http://localhost:3000, and use **Dev sign-in**. That button and its route only exist under `npm run dev`; a production build returns 404 for them.

## Agent API

Send the key with every request:

```
Authorization: Bearer so_...
```

### `POST /api/proposals`

```json
{
  "title": "Post reel: MI Tribe Quiz, Round 2",
  "body": "Caption in markdown",
  "action_type": "instagram_reel",
  "preview_url": "https://...",
  "payload": { "quiz_id": "mi-tribe-r2" },
  "why_now": "MI fans asked for a Round 2 in the comments.",
  "evidence": "Tribe Round 2s are our best format: CSK 1,965 views, RCB 1,815.",
  "prediction": { "text": "Expect 1,500+ views", "metric": "views", "value": 1500 },
  "signal_tags": ["tribe_unserved", "comment_request"],
  "expires_at": "2026-12-13T06:00:00Z"
}
```

Required: `title`, `body`, `action_type`, `why_now`, `evidence`, `prediction.text`. The rest is optional.

- `action_type` and `signal_tags` are lowercase slugs, like `comment_reply` or `match_tonight`.
- `prediction.metric` is one of `views`, `likes`, `comments`, `shares`, `saves`, `follows`. Send it together with `prediction.value`, or leave both out.
- `agent` is optional. The key already identifies the agent, so if you send it, it has to match.
- Unknown fields are rejected, which catches typos.

Responses:

| Code | Meaning |
| --- | --- |
| `201` | Created. The proposal is returned, and `Location` points to it. |
| `401` | Missing, invalid, or revoked key. |
| `403` | `agent` doesn't match the key. |
| `422` | Validation failed. `error.details` lists each problem. |

### `GET /api/brief`

What the agent reads before each batch of ideas: `goal`, `health`, `typical_range`, `do_next`, `learned`, `feedback` and open `messages`. Reading it marks those messages as picked up. Field by field in [docs/agents.md](docs/agents.md).

### `POST /api/messages/:id/reply`

The agent's answer to a message from Ask. Markdown, one reply per message (`409` after that).

```json
{ "body": "Looked at 20 channels like ours. The three that grew fastest all..." }
```

### `GET /api/proposals/:id`

Returns the proposal, including `decision` (`null` until a human acts on it), the latest `outcome`, and `latest_metrics`. When a proposal was edited before approval, `decision.final_body` is the edited text: publish that, not `body`. An agent can only read its own proposals. Any other id returns `404`.

### `POST /api/proposals/:id/outcome`

What happened after the agent acted. Only for approved proposals (`409` otherwise). You can report more than once; the latest wins.

```json
{ "status": "done", "result_url": "https://www.instagram.com/reel/...", "note": "optional" }
```

`status` is `done` or `failed`.

### `POST /api/proposals/:id/metrics`

A snapshot of running totals, not deltas. Send one each time you check (for example at 1 hour, 24 hours, 72 hours and 7 days). Needs a `done` outcome first (`409` otherwise).

```json
{ "views": 1820, "reach": 1490, "likes": 97, "comments": 12, "shares": 31, "saves": 18, "follows": 6, "avg_watch_seconds": 11.4 }
```

Every field is optional, but send at least one. `recorded_at` defaults to now.

### `POST /api/signals`

What the agent is seeing. `kind` is `pulse` (daily: what's happening and why it matters) or `readout` (weekly: what worked, what didn't, what's next). Defaults to `pulse`. `body` is markdown.

```json
{ "kind": "pulse", "title": "Auction day tomorrow", "body": "- Search for player names is spiking\n- Plan: one auction quiz today" }
```

### `POST /api/import`

Backfill posts made before the agent used Signoff, so History and Stats cover them. Up to 200 per call. Each is recorded as approved by `import`, posted, with its metrics. Resending is safe: a post whose `result_url` is already on file is skipped.

```json
{ "posts": [
  { "title": "Guess the Player: MI legends", "posted_at": "2026-10-02T18:00:00Z",
    "result_url": "https://www.instagram.com/reel/...", "format": "guess_the_player",
    "signal_tags": ["ipl_auction"], "metrics": { "views": 1840, "follows": 14, "saves": 40 } }
] }
```

Returns `{ "imported": 1, "skipped": 0, "ids": [...] }`. Only `title` and `posted_at` are required.

### `POST /api/account-stats`

The account's follower count, once a day. Drives the goal on Home and the follower chart. `recorded_at` defaults to now; send past dates to backfill the chart.

```json
{ "followers": 612 }
```

### Webhook

If the agent has a callback URL, Signoff POSTs `{ "event": "proposal.decided", "delivery_id": "...", "proposal": { ... } }` to it when a proposal is approved or rejected. The `proposal` is the same shape `GET` returns.

- It's signed. `Signoff-Signature: t=<unix seconds>,v1=<hex>`, where `v1` is HMAC-SHA256 of `<t>.<raw body>`, keyed with the hex SHA-256 of the agent's API key. There's no second secret to keep.
- Any non-2xx or no answer within 10 seconds counts as a failure. Retries come at about 1, 5, 30, 120 and 720 minutes, then it stops.
- Render's free plan has no background worker, so retries run the next time Signoff handles a request. That means delivery can lag when nothing is happening. Polling `GET` always works.
- The same decision can arrive twice. Use `delivery_id` to ignore repeats.

[docs/agents.md](docs/agents.md) has the whole loop for an agent, with code to check the signature.

## Managing agents

```bash
npm run agent:create -- --name <name> [--callback <url>]
npm run agent:callback -- --name <name> --callback <url|none>
npm run agent:create -- --name <name> --rotate   # new key, old one stops working
npm run agent:revoke -- --name <name>
npm run agent:list
```

## Stack

Next.js 16 (App Router), Postgres, Drizzle ORM, Zod. Hosted on Render, with the database on Neon, both on free tiers. Migrations are plain SQL files in [`drizzle/`](drizzle).

When you change `src/db/schema.ts`, run `npm run db:generate` to write a new migration, then `npm run db:migrate`.

## Deploy (Render + Neon, free tiers)

1. **GitHub OAuth App** (free): GitHub, Settings, Developer settings, OAuth Apps, New OAuth App. Homepage URL is your Render URL. Authorization callback URL is `https://<your-service>.onrender.com/api/auth/callback`. Generate a client secret. Render names the service `signoff`, so the URL is usually `https://signoff.onrender.com`; if Render assigns a different one, update both URLs in the OAuth App.
2. **Neon**: create a project in AWS US West 2 (Oregon), next to Render's Oregon region. Copy the connection string. The driver strips Neon's `channel_binding` parameter, so the string works as copied.
3. **Render**: New, then Blueprint, then pick this repo. Render reads `render.yaml`, creates one free web service, and asks for `DATABASE_URL`, `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET` and `ALLOWED_GITHUB_LOGIN`. Enter them in the dashboard only. `SESSION_SECRET` is generated for you.
4. **First agent key**: Render's free plan has no shell, so run this from your own machine with the Neon string in your local `.env`:

   ```bash
   npm run db:migrate
   npm run agent:create -- --name googlyiq
   ```

5. **Smoke test**: `SIGNOFF_URL=https://<your-service>.onrender.com ./scripts/seed-googlyiq.sh`

Things to know about the free tiers:

- Render's free service sleeps after 15 minutes with no traffic. The first request after that takes 30 to 60 seconds. Agents should use a generous timeout and retry.
- Neon's free tier scales to zero when idle and has a monthly compute allowance. `/api/health` never touches the database, so Render's health checks don't keep Neon awake.
- Migrations run on every start. Already-applied migrations are skipped.

---

Built by [Sameer Sitaram](https://sam0.github.io/).
