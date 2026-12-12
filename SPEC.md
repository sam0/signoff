# Signoff: the decision loop for AI agents

A build spec for Sam, Dec 2026. Written to be dropped into a new repo and
handed to Claude Code.

## What this project is

**Signoff is a brand new project, its own repo, its own product.**
GooglyIQ (Sam's Instagram cricket-quiz channel, run by a Claude agent) is
**customer zero**: the first agent that connects to Signoff and the daily
proof that it works. Signoff is not part of the googly-quizzes repo and
must not depend on it. Any agent should be able to connect.

## The problem

Sam runs an AI agent that makes a daily cricket quiz for Instagram
(@googlyiq, 111 posts, ~78 followers). The agent writes, fact-checks,
narrates, renders, and can post and reply via the Instagram API. Sam's
rule: nothing posts without his explicit OK for that exact item.

Today the pieces exist but are disconnected:

- A daily email digest reports followers, hottest posts, what is not
  working, and a to-do list ("Reply: post it", "Reply: all"). It is a
  report with no buttons. It points Sam back into a pinned chat to act.
- Approval happens in chat, with magic reply phrases. When Sam is busy,
  proposals wait. Dec 9-10, 2026: no posts at all, channel dark two days,
  9 comment-reply drafts still waiting for his OK.
- Topics get picked by gut. There is no systematic listening: what is in
  the cricket zeitgeist right now, what should we address, why, what is
  in it for the channel?
- Learnings are manual and rare. An audit on Dec 12 found ~29% quiz
  completion, 63% of reels with zero comments, tribe quizzes far
  outperforming generic history, and experiments "running" for weeks with
  no readout. Metrics are half-recorded (follows missing for half the
  posts) because outcomes are never logged against decisions.

The deeper problem: **there is no loop.** Listening, deciding, approving,
posting, measuring, and learning happen in separate places, so the cycle
never turns and the channel does not compound what it learns.

## The product: one loop, one inbox

Signoff is a small web app that runs the loop:

**Listen → Decide → Approve → Post → Measure → Learn → Listen again**

In the simplest terms: the agent is an employee who cannot act without
permission. Today the employee knocks on Sam's door in chat. Signoff is
the tray on his desk. Proposals land in the tray with their reasoning
attached. Sam clears the tray when it suits him: approve, edit, or
reject. The agent executes and reports the outcome. The tray remembers
everything and keeps score.

### The proposal carries the why

This is the core idea. A proposal is not just "post MI Round 2." It is a
small bet with reasoning attached:

- **What**: the exact action and content (caption, preview link).
- **Why now**: the signal. A match tonight, a player in the news, a
  tribe not served in a week, a comment thread asking for it.
- **Evidence**: what Sam's own data says. "Tribe Round 2s are our best
  format: CSK 1,965 views, RCB 1,815. Generic history medians half that."
- **Prediction**: expected outcome, stated before posting. "Expect
  1,500+ views, above-median shares."
- **Cost of waiting**: what decays if he approves tomorrow instead.

When the outcome comes back, Signoff scores the prediction. Over weeks
it learns which signals actually predict performance for this channel:
the cross-section of external zeitgeist and internal evidence. That
scorecard is the product's brain and its moat.

### The loop, step by step

1. **Listen**: the agent gathers signals (match schedule, trending
   topics, audience comments, what similar channels post) and Sam's own
   recent performance. Signoff shows a simple signals panel next to the
   queue. Start dumb: the agent writes the signals into each proposal's
   "why now" and a daily signals note. No fancy ingestion in MVP.
2. **Decide**: the agent drafts proposals, each with what/why/evidence/
   prediction. Sam can also create a proposal himself ("do a Dhoni
   retro this week") and assign it to the agent.
3. **Approve**: one inbox, mobile-first. Approve, edit then approve,
   reject with a note the agent can learn from. Batch approve for
   low-risk items (comment replies).
4. **Post**: the agent executes on approval (webhook or poll), then
   reports outcome: done/failed, URL.
5. **Measure**: the agent reports metrics against the proposal over time
   (views, likes, comments, shares, follows). Signoff compares actual
   vs prediction.
6. **Learn**: a learnings view: prediction accuracy, best and worst
   signals, format performance, approval latency, missed days. A weekly
   one-page readout generated from this data replaces the manual audit
   and upgrades the daily email digest.

## Why this is the right project for Sam

- Customer zero is real and daily. The product gets used every day of
  the build, which keeps it honest.
- Human-in-the-loop control is the defining product problem of the agent
  era. Building it in public on sam0 is a hiring artifact for AI PM
  roles: problem, system, data, iteration, all visible.
- It monetizes two ways: SaaS for builders/teams running agents who
  need control and audit; and a channel that demonstrably knows what to
  post and why is what sponsors pay for.
- It compounds his existing work: GooglyIQ is the demo, the Dec 12 audit
  is the launch story, sam0.github.io gets a flagship project.

## MVP scope (two weeks, part-time, chilling pace)

### Must have

1. **Proposal API**: `POST /api/proposals`, API key per agent. Fields:
   agent, title, body (markdown), preview_url, action_type, payload
   (JSON), why_now, evidence, prediction (text + optional numeric
   target), expires_at.
2. **Inbox UI**: pending proposals, newest first, grouped by agent.
   Detail view shows preview, why, evidence, prediction. Mobile-first,
   big tap targets.
3. **Decisions**: approve, edit then approve, reject with note. Record
   who, when, note, edited body.
4. **Decision delivery**: webhook to agent callback URL with decision
   and final content; `GET /api/proposals/:id` for polling fallback.
5. **Outcome + metrics reporting**: `POST /api/proposals/:id/outcome`
   (status, result_url) and `POST /api/proposals/:id/metrics`
   (views/likes/comments/shares/follows, timestamped, repeatable).
6. **History/audit**: searchable past proposals with decision, outcome,
   prediction vs actual.
7. **Learnings view**: prediction accuracy, performance by action_type
   and by signal tag, approval latency, zero-comment rate, missed days.
   Simple tables and one or two charts. No ML.
8. **Signals panel**: agent posts a daily signals note via API
   (`POST /api/signals`); shown beside the queue. Plain markdown.
9. **Auth**: single user (Sam). Email magic link or GitHub login. API
   keys per agent, hashed at rest, revocable.
10. **GooglyIQ integration**: the Claude agent proposes the daily quiz
    and comment replies through Signoff, executes on approval, reports
    outcome and metrics. The daily email digest can stay, but approval
    moves out of chat.

### Explicit non-goals for MVP

- No multi-user teams, roles, or quorum. One human.
- No LLM calls inside Signoff. It routes decisions and keeps score; it
  does not generate content or listen by itself. Agents do that.
- No auto-approve rules yet (v2: "auto-approve comment replies, always
  ask for posts", with a kill switch).
- No native app. Phone browser is enough. Email nudge if a proposal
  sits too long is enough notification.
- No billing. Free while it is a public experiment.

### Data model

- `agents`: id, name, api_key_hash, callback_url, created_at
- `proposals`: id, agent_id, title, body, preview_url, action_type,
  payload_json, why_now, evidence, prediction_text, prediction_value,
  signal_tags (array), status (pending/approved/rejected/expired),
  created_at, expires_at
- `decisions`: id, proposal_id, decision, note, edited_body, decided_at
- `outcomes`: id, proposal_id, status, result_url, reported_at
- `metrics`: id, proposal_id, views, likes, comments, shares, saves,
  follows, recorded_at
- `signals`: id, agent_id, body, created_at

### Tech

Match what Sam already ships: Next.js + Postgres, deployed on Render or
similar. Boring on purpose. Public repo on sam0 from the first commit.
README tells the story in Sam's voice: plain, no hype, emojis sparingly.

### Build order (each step usable)

1. Days 1-2: repo, schema, proposal API + keys, seed a fake GooglyIQ
   proposal with curl. README with the problem story.
2. Days 3-4: inbox + detail + approve/edit/reject. Start using it for
   real GooglyIQ approvals immediately, even if delivery is manual.
3. Days 5-6: webhook delivery, outcome + metrics endpoints. Wire the
   GooglyIQ agent end to end.
4. Week 2: history, learnings view, signals panel, expiry + email
   nudge, polish. First weekly readout generated from real data.
5. End of week 2: build-log post. "My agent missed two days because
   approval lived in chat. So I built the loop."

### Success criteria

- GooglyIQ runs through Signoff daily for two weeks, zero missed days
  caused by approval friction.
- Every proposal carries why/evidence/prediction; prediction vs actual
  is visible for at least 10 posted items.
- The learnings view answers, from data: which signals predict views,
  which formats earn comments, how fast Sam approves.
- One other person connects an agent and approves something real.
- README explains it to a hiring manager in 60 seconds.

## V2 ideas (write down, do not build yet)

- Auto-approve rules with guardrails and a kill switch.
- Batch approval for a week of content in one sitting.
- Escalation nudges (email, WhatsApp) for stale proposals.
- Agent scorecards: approval rate, prediction accuracy per agent.
- Listening integrations: trending topics, match calendars, competitor
  channels, comment mining, fed into the signals panel automatically.
- Teams: multiple approvers, quorum for risky actions.
- Public scorecard page: the loop's results as build-in-public proof.

## Monetization path (later, not MVP)

- Free: one agent, one approver, 30-day history.
- Paid: multiple agents, teams, unlimited history, auto-approve rules,
  listening integrations, scorecards.
- Channel side: sponsors and brand deals follow a channel that can show
  its decision data. The tool and the channel sell each other.

## Guardrails

- Personal project, personal time, personal accounts. No Microsoft
  internal anything. Iron curtain holds.
- Signoff never posts or sends anything itself. Agents execute after
  approval. The human stays in the loop; that is the product.
- GooglyIQ's hard rule stands: nothing posts without Sam's explicit OK
  for that exact item, now given in Signoff instead of chat.
- No secrets in the repo. API keys hashed at rest.
- Nothing on LinkedIn until Sam says so. Build log lives on
  sam0.github.io and the repo.
