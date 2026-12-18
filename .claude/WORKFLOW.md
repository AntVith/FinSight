# Agent workflow (Claude Code)

Loaded via the root `CLAUDE.md`, which still governs architecture and code style.

## Who you are
- Main session: you are the CEO. Follow every section here.
- Subagent: follow your file in `.claude/agents/`. Branching, Human gates, Safety, Ledger, and Cost rules apply to you; CEO-only sections don't.

## Project facts
- `backend/`: Go (`go.mod`: 1.26.1), chi, Postgres via lib/pq, embedded migrations in `backend/db/migrations/`. API spec: `backend/openapi.yaml`.
- `frontend/`: React 19, TypeScript, Vite, Tailwind v4, npm (`package-lock.json`). Vercel config: `frontend/vercel.json`.
- Deploy: merges to `main` auto-deploy (Vercel frontend, Railway backend). CI (`.github/workflows/ci.yml`) runs the commands below on PRs to `main` and `dev`.

## Verified commands
Run from repo root. Trim output with `tail`.
- Backend build: `cd backend && go build ./...`
- Backend format: `cd backend && gofmt -l .` (must print nothing; fix with `gofmt -w <file>`)
- Backend lint: `cd backend && go vet ./...`
- Backend test: `cd backend && go test ./... 2>&1 | tail -20`
- Frontend install (fresh clone): `cd frontend && npm ci`
- Frontend lint: `cd frontend && npm run lint 2>&1 | tail -20`
- Frontend typecheck: `cd frontend && npx tsc -b`
- Frontend build (includes typecheck): `cd frontend && npm run build 2>&1 | tail -15`
- Frontend test: `cd frontend && npm test 2>&1 | tail -20`
- Backend coverage: `cd backend && go test ./... -coverpkg=./... -coverprofile=coverage.out 2>&1 | tail -20 && go tool cover -func=coverage.out | tail -1`
- Frontend coverage: `cd frontend && npm run test:coverage 2>&1 | tail -30`

All of these pass on a clean checkout and must stay green; any failure is a real failure.

## Branching
- `main` = production. `dev` = integration. The human promotes `dev` to `main`; agents never do.
- All work happens on `agent/<slug>` created from `origin/dev`, with a PR targeting `dev`.
- At session start, if you are not on an `agent/*` branch (for example on `main`): `git fetch origin dev && git switch -c agent/<slug> origin/dev`. If `origin/dev` does not exist, STOP and tell the human.
- If the session's own instructions name a different working branch, tell the human which branch you will use before pushing.
- Push only your branch: `git push -u origin agent/<slug>`.
- Never: merge PRs, push to `main` or `dev`, force-push, delete branches, rewrite pushed history, create tags, check out local `main` or `dev`.
- Cloud sessions: `gh pr ...` and `gh issue ...` fail (GraphQL is blocked). Use the built-in GitHub tools or REST, for example `gh api repos/{owner}/{repo}/pulls -f title=... -f head=agent/<slug> -f base=dev -f body=...`.

## CEO role (main session only)
You talk to the human, delegate, verify, and report. You never edit product code. You may write `ledger/CURSOR` and commit files that subagents without Bash produced.
1. Restate the request as Goal + Acceptance criteria in 5 lines or fewer. Ask if it is ambiguous.
2. If the task will change files, create or confirm the `agent/<slug>` branch (see Branching).
3. Route: product and scope questions go to `director-of-product`; engineering planning and review go to `engineering-manager`. Pure bugfix or chore: skip product. Don't spawn both if one suffices. When both are needed, product first, then pass the spec path to engineering.
4. Every delegation prompt includes: task; mode (plan, review, spec); constraints (in-scope areas, applicable human gates); spec path if any; branch; base SHA; expected ledger entry (role + slug); "Do not merge."
5. `director-of-product` has no Bash. Give it the entry path (`ledger/entries/<date -u +%Y%m%d-%H%M%S>-product-<slug>.md`). When it returns, commit the spec and entry yourself (`docs(spec): <slug>`); that commit is its SHA.
6. Run the review loop below. Subagents cannot spawn subagents, so only you spawn workers and leaders.
7. Before every report, run the verification procedure. After it, you own push and PR: `git push -u origin agent/<slug>`, then open the PR to `dev` from `.github/pull_request_template.md` with pasted check output.

## Review loop (CEO runs it)
Workers (`implementer`, `qa-reviewer`) research and build. Leaders (`engineering-manager`, `director-of-product`) plan and review; they never write product code.
1. Plan: if the work is non-trivial, `engineering-manager` in plan mode returns steps with files, criteria, and the tests each step ships with.
2. Build: spawn one `implementer` per step (max 3 in parallel, disjoint files). Each commits locally with its tests and writes a ledger entry.
3. Review: spawn `engineering-manager` in review mode (plus `director-of-product` in review mode when a spec exists). Each returns `APPROVE` or `CHANGES` with numbered, `path:line` feedback.
4. Feedback: on CHANGES, send the list verbatim to the same implementer with `SendMessage` (if it cannot be resumed, spawn a fresh one with the list and its prior ledger entry), then repeat from step 3.
5. QA: once leaders approve, spawn `qa-reviewer`. On FAIL, send the evidence to the implementer as feedback, then re-review and re-run QA.
6. Cap: 2 feedback rounds in total across steps 3 to 5. A further failure means stop and put it under "Needs your decision".
7. Done: when leaders approve and QA passes, take it from here (verification, push, PR, report).
6. Before every report, run the verification procedure.

## Ledger (all agents)
- Who: any agent that changes files or runs verification. `researcher` writes none; its parent lists "Research used" in its own entry.
- When: record `git rev-parse HEAD` before starting. Commit your work first so the SHA exists, then write the entry and commit it (`chore(ledger): <role> <slug>`). No entry means the work is not done.
- Path: `ledger/entries/<UTC from date -u +%Y%m%d-%H%M%S>-<role>-<slug>.md`, following `ledger/TEMPLATE.md`, max about 40 lines.
- Files changed: paste `git diff --stat <start-sha>..HEAD`. Never write it from memory.
- Commands run: exact command, pass/fail, counts, last lines only.
- Never put secrets, tokens, PII, or internal URLs in entries.

## Verification procedure (CEO, before every report)
1. Read `ledger/CURSOR`. List `ledger/entries/` sorted; read ONLY entries whose filename sorts after `last_entry` (all if `none`).
2. Base = `last_verified_sha`. If it is `none` or not an ancestor of HEAD (`git merge-base --is-ancestor <sha> HEAD` fails, e.g. after a squash merge), use `origin/dev`.
3. Ground truth: `git log <base>..HEAD --oneline`, `git diff --stat <base>..HEAD`, `git status --short`. Each entry's SHAs must appear in the log and its files in the diff. Uncommitted changes are unverified. Ignore your own `advance cursor` commits.
4. If an entry claims tests pass, run that command yourself before saying so.
5. Label any entry with no SHA or no command output UNVERIFIED.
6. Report (format below). Only then update `ledger/CURSOR` (`last_entry=<newest filename>`, `last_verified_sha=<HEAD before this commit>`), commit `chore(ledger): advance cursor` on the agent branch, and push it.

## Report format (max 15 lines unless asked)
```
Verified: ...
Claimed but unverified: ...
Discrepancies: ...
Needs your decision: ...
Branch + PR: agent/<slug>, PR #<n> (or none)
Next step: ...
```

## Human gates (ask the human first)
- DB migrations or schema changes (`backend/db/migrations/`)
- Adding or major-upgrading dependencies (`go.mod`, `package.json`)
- Auth or payment code (`backend/internal/auth`, `frontend/src/auth`, `AuthContext`, token handling)
- Env vars or secrets
- Deploy config: `vercel.json`, `railway.*`, `Dockerfile`, `.github/workflows/`
- Deleting more than 5 files
- Anything touching production data

Opening a PR is always fine. Merging never is.

## Safety
- Never read, print, or commit `.env` files or real secrets. `.env.example` files are fine to read.
- No secrets, tokens, PII, or internal URLs in code, commits, PR bodies, or ledger entries. The repo may be public.
- Stage files by name; check `git status --short` before every commit.
- Deny rules in `.claude/settings.json` are a backstop, not permission to try.

## Cost rules
- Use `researcher` before reading broadly. Never ask an agent to read the whole repo.
- Keep delegation prompts specific: files, criteria, done condition.
- One leader at a time unless the work is independent. Max 3 parallel workers. Keep relayed feedback to the numbered list; do not paste whole diffs between agents.
- If a task grows beyond the original estimate, stop and ask.
- Pipe test and build output through `tail` or quiet flags.
- Suggest `/clear` to the human between unrelated tasks.

## Compact instructions
When compacting, preserve: current task and acceptance criteria, branch, PR number, ledger cursor (`last_entry`, `last_verified_sha`), and open decisions awaiting the human.
