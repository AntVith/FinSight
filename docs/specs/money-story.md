# Spec: Money story (a swipeable recap of your spending)

- Slug: money-story
- Status: draft

## Problem
The dashboard is dense and reads like a report. There is no moment that makes a first-time visitor stop, smile, or want to show someone. The AI summary is a paragraph among many cards.

## User value
A full-screen sequence of bold cards turns the user's data into a short story: total spend, favorite merchant, biggest purchase, busiest day, and an AI-written "money persona". It is instantly understandable and very demo friendly.

## Wow moment
You press "Play your money story" and the screen fills with huge numbers counting up, ending on a card that names your money persona.

## Scope
- Button on Overview opens a full-screen story at `/dashboard/story`.
- Five cards in order: total spent, favorite merchant (most visits), biggest single purchase, busiest weekday, money persona.
- New protected endpoint `GET /api/story`: computes all figures from posted transactions, plus persona text `{ title, description }` and one short caption per card from Claude. Update `backend/openapi.yaml` and `README.md`.
- Shared data rules: spend is positive-amount outflows; `INCOME`, `TRANSFER_IN`, `TRANSFER_OUT` and `LOAN_PAYMENTS` are excluded; pending is excluded. The period is all synced history and is labeled with its dates.
- All numbers and names on cards come from server computation. Model text containing any digit is discarded and replaced with fixed fallback copy.
- Cost bounds: one Claude call (proposed 400 output tokens, no retry) per user per change in the data, cached in memory; at most 3 generations per user per UTC day and 100 service-wide. Beyond that, or on any model failure, the story plays with fallback copy.
- Animation with CSS and Tailwind only; honors reduced motion.

## Non-goals
- No image or video export, social sharing, or public links.
- No date range picker, year in review comparisons, or music.
- No advice or judgement about spending.
- No persistence of generated text.

## Acceptance criteria
Each must be testable by a command, a test, or a concrete manual check.
1. Given fake transactions, when `GET /api/story` is called, then total, favorite merchant, biggest purchase and busiest weekday equal hand-computed values with excluded categories and pending rows ignored.
2. Given a mocked model whose caption contains a digit, when the story is built, then that caption is the fallback copy.
3. Given a mocked model that fails or returns unparseable text, when the story is requested, then the response is 200 with fallback persona and captions.
4. Given unchanged data, when the story is requested twice, then Claude is called once.
5. Given the per-user or service-wide cap is reached, when requested on changed data, then the response is 200 with fallback copy and no Claude call.
6. Given two fake users, when each requests a story, then neither sees the other's figures; without a token the response is 401.
7. Given fewer than 5 spending transactions, when requested, then the response reports not enough data and the UI shows the empty copy.
8. Given the story is open, when the user clicks, taps, or presses the right or left arrow, then it advances or goes back; Escape or "Close" returns to Overview; a progress bar shows the position.
9. Given no interaction, when 6 seconds pass, then the next card shows; "Pause" stops this; the last card stays.
10. Given `prefers-reduced-motion`, when the story plays, then numbers appear without counting and nothing auto-advances.
11. Given a 375px wide screen, when each card renders, then no text is clipped and controls are reachable by keyboard.
12. Given a run of the endpoint, when logs are captured, then they contain no merchant names, amounts, prompt or model output.
13. Given the change, when the verified backend and frontend commands run, then all pass.

## UX details
- Overview button: "Play your money story".
- Loading: "Writing your story…".
- Card headings: "You spent", "You kept coming back to", "Your biggest purchase", "Your busiest day", "Your money persona".
- Sub-lines: "from {start} to {end}", "{count} visits", "on {date}".
- Fallback persona: title "The steady spender", description "Here is your spending at a glance."
- Persona card footnote: "Written by AI for fun. Not financial advice."
- Controls: "Pause", "Play", "Close", "Replay", "Back to overview".
- Error: "We could not load your story. Try again." Empty: "Not enough spending yet. Update your data and come back."

## Demo behavior
One click on the demo account. The first visitor after a data change or redeploy waits for one short AI call; everyone else gets the cached story immediately. The whole story runs in about 30 seconds.

## Size estimate
M (about 2 days).

## Risks
- Human gates: reads financial data and sends aggregates and merchant names to Claude (explicit approval required). No migration, dependency, env var, auth or Plaid change expected.
- Sandbox data is repetitive, so "favorite merchant" may tie; tie-break by higher total, then name.
- Persona tone could feel judgemental; the prompt must ask for friendly, neutral wording and fallback copy covers failures.

## Open questions
- Should the persona be playful ("Frequent flyer") or plain? Proposed: playful and kind, never negative.
- Should there be an optional "roast me" tone? Proposed: not in v1.
