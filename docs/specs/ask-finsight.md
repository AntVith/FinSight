# Spec: Ask FinSight (questions that draw their own charts)

- Slug: ask-finsight
- Status: draft

## Problem
FinSight shows a fixed set of charts and one written summary. If a visitor wonders something specific ("what did I spend on coffee?"), they have to filter the transaction table and add it up. The AI only speaks when spoken to by a sync, never in reply.

## User value
Anyone can type a plain question and get a short answer plus a chart built for that question. It is the clearest possible demonstration that the AI works on the user's own data.

## Wow moment
You type "Where does my money go on weekends?" and a chart you have never seen before animates into place with a one-line answer above it.

## Scope
- New card "Ask FinSight" on Overview, above the check-in card.
- New protected endpoint `POST /api/ask` with body `{ "question": string }` or `{ "suggestion_id": string }`. Update `backend/openapi.yaml` and `README.md`.
- Claude is used only to translate a typed question into a structured query plan from a fixed list: measure (`total`, `count`, `average`, `largest`), grouping (`category`, `merchant`, `month`, `weekday`, `none`), filters (categories, merchants, date range) and chart type (`bar`, `line`, `pie`, `number`). The server validates the plan and computes every number itself from the user's transactions. The answer sentence is assembled by the server from the computed result. The model never supplies a figure.
- Shared data rules: spend is positive-amount outflows; `INCOME`, `TRANSFER_IN`, `TRANSFER_OUT` and `LOAN_PAYMENTS` are excluded; pending is excluded; relative dates ("last month") resolve against the newest posted transaction date, not the calendar, and the resolved range is shown.
- Cost bounds: at most one Claude call per typed question, with a small output limit (proposed 300 tokens) and no retry. Four suggestion chips have plans fixed in code and never call Claude. Identical normalized questions on unchanged data are answered from an in-memory cache. Limits: 20 uncached questions per user per UTC day, and a service-wide ceiling of 200 per day.
- Question length is capped at 200 characters. Questions and answers are not stored in the database, not logged, and not shown to anyone else.

## Non-goals
- No chat thread, follow-up memory, or saved question history.
- No advice, predictions, or "can I afford it" answers.
- No model-written queries of any kind outside the fixed plan fields.
- No export or sharing.

## Acceptance criteria
Each must be testable by a command, a test, or a concrete manual check.
1. Given a signed-in user with fake transactions, when `suggestion_id` for "Top merchants" is posted, then the response is 200 with an answer sentence, a chart type and data points that equal a hand-computed result, and the mocked Claude client records zero calls.
2. Given a mocked model that returns a valid plan, when a typed question is posted, then every number in the response equals the server computation on the fixtures, even if the model output also contains numbers.
3. Given a mocked model that returns an unsupported value, unparseable text, or a "not answerable" plan, when posted, then the response is 200 with `answered: false` and the unsupported copy, and no chart.
4. Given a question already answered on unchanged data, when posted again with different letter case or spacing, then the same result returns and no Claude call is made.
5. Given a user who has used 20 uncached questions today, when a new one is posted, then the response is 429 with the limit copy; suggestion chips and cached questions still return 200.
6. Given the service-wide ceiling is reached, when any user posts a new typed question, then the response is 429 with the limit copy.
7. Given two fake users, when both ask the same question, then each sees only figures from their own transactions.
8. Given no bearer token, when `POST /api/ask` is called, then the response is 401.
9. Given an empty, whitespace-only, or 201-character question, when posted, then the response is 400 and no Claude call is made.
10. Given a run with fake transactions and a distinctive question string, when logs are captured, then they contain neither the question, merchant names, amounts, prompt, nor model output.
11. Given the card is loading, failed, or the user has no transactions, when rendered, then the matching state and copy below appear (Vitest).
12. Given the demo account, when a visitor clicks a suggestion chip, then a chart renders within 2 seconds.
13. Given the change, when backend build, format, vet and test and frontend lint, typecheck, test and build run, then all pass.

## UX details
- Card title: "Ask FinSight". Subtitle: "Ask about your spending in plain words."
- Input placeholder: "What did I spend on food last month?" Button: "Ask".
- Chips: "Top merchants", "Spending by month", "Weekend spending", "Largest purchase".
- Loading: "Working it out…". The chart area keeps its height so the page does not jump.
- Result: answer sentence, chart (Recharts; a large figure for `number`), then "Based on transactions from {start} to {end}."
- Unsupported: "I can only answer questions about your past spending. Try one of the suggestions."
- Limit: "You have reached today's question limit. The suggestions still work."
- Error: "Something went wrong. Try again."
- Empty (no transactions): "Link a bank and update your data to start asking."
- Footnote: "AI reads your question. FinSight does the math. Not financial advice."

## Demo behavior
Works immediately on the demo account through the four chips at no AI cost. A visitor can also type a question; it uses the daily limit shared by everyone on the demo account, after which chips and cached questions keep working.

## Size estimate
L (about 3 to 4 days): new endpoint, plan validator and executor, cache and limits, card with four chart shapes.

## Risks
- Human gates: reads financial data and sends the question plus category and merchant names to Claude (explicit approval required). No migration, dependency, env var, auth or Plaid change expected.
- Questions outside the plan fields will get the unsupported reply; the field list must be generous enough to feel capable.
- In-memory cache and counters reset on redeploy; acceptable for v1.
- Sandbox history is short, so month groupings show only a few points.

## Open questions
- Are the limits (20 per user, 200 service-wide per day) right for a public demo?
- Should typed questions be open on the demo account, or chips only there? Proposed: open.
- Is sending merchant names to Claude acceptable (needed to match "coffee" to merchants)?
