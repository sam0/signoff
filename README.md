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

## Status

This is step 1 of 5 from [SPEC.md](SPEC.md). What works today:

- [x] Postgres schema for agents, proposals, decisions, outcomes, metrics, signals
- [x] `POST /api/proposals` with per-agent API keys (stored as hashes, revocable)
- [x] `GET /api/proposals/:id` so an agent can check its proposal
- [x] CLI to create, rotate, revoke and list agents
- [x] A curl script that sends a fake GooglyIQ proposal
- [x] Render Blueprint (`render.yaml`) for free-tier hosting, with Neon for Postgres
- [ ] Inbox with approve, edit and reject (step 2)
- [ ] Webhook delivery, outcome and metrics endpoints (step 3)
- [ ] History, learnings view, signals panel, expiry, email nudge (step 4)

There's no human login yet, and nothing in the UI yet. The home page is a placeholder.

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
```

You should get back a `201` with the proposal and `"status": "pending"`. The seed content is sample data, not a real post.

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

### `GET /api/proposals/:id`

Returns the proposal, including `decision` (which is `null` until a human acts on it). An agent can only read its own proposals. Any other id returns `404`.

## Managing agents

```bash
npm run agent:create -- --name <name> [--callback <url>]
npm run agent:create -- --name <name> --rotate   # new key, old one stops working
npm run agent:revoke -- --name <name>
npm run agent:list
```

## Stack

Next.js 16 (App Router), Postgres, Drizzle ORM, Zod. Hosted on Render, with the database on Neon, both on free tiers. Migrations are plain SQL files in [`drizzle/`](drizzle).

When you change `src/db/schema.ts`, run `npm run db:generate` to write a new migration, then `npm run db:migrate`.

## Deploy (Render + Neon, free tiers)

1. **Neon**: create a project in AWS US West 2 (Oregon), next to Render's Oregon region. Copy the connection string. The driver strips Neon's `channel_binding` parameter, so the string works as copied.
2. **Render**: New, then Blueprint, then pick this repo. Render reads `render.yaml`, creates one free web service, and asks for `DATABASE_URL`. Paste the Neon string there, in the dashboard only.
3. **First agent key**: Render's free plan has no shell, so run this from your own machine with the Neon string in your local `.env`:

   ```bash
   npm run db:migrate
   npm run agent:create -- --name googlyiq
   ```

4. **Smoke test**: `SIGNOFF_URL=https://<your-service>.onrender.com ./scripts/seed-googlyiq.sh`

Things to know about the free tiers:

- Render's free service sleeps after 15 minutes with no traffic. The first request after that takes 30 to 60 seconds. Agents should use a generous timeout and retry.
- Neon's free tier scales to zero when idle and has a monthly compute allowance. `/api/health` never touches the database, so Render's health checks don't keep Neon awake.
- Migrations run on every start. Already-applied migrations are skipped.
