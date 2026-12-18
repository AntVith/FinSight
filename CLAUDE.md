# FinSight

Personal finance analyzer: Plaid-linked transactions in Postgres, Claude-generated spending insights, Go (chi) backend, React + TypeScript + Tailwind v4 frontend. Sandbox by design: no real money, real banks, or real PII.

## Working principles
- Scope explicitly, edit minimally. One concern per commit.
- Match existing patterns (hooks, context, repository layer, axios interceptors) before inventing new ones.
- Code ships with tests. Whenever logic is added or changed and a test is feasible, add or update one in the same change (Go tests beside the package; Vitest + Testing Library for the frontend), with fake data only. Only pure config, copy, and styling are exempt. Coverage must not drop in the area touched; QA fails a change that skips feasible tests.
- Never invent secrets. If `.env` lacks a value, surface the gap; never hardcode a placeholder.
- Comments explain intent, never the obvious. Put assumptions in the PR description, not the diff.
- No `console.log`, debug prints, or commented-out code in diffs.

## Security guardrails
- `.env` files are gitignored. Never `git add -f` them or paste their contents anywhere.
- `VITE_*` values are inlined into the client bundle: treat them as public. Only sandbox demo credentials may go there.
- Auth tokens live in `sessionStorage`, never `localStorage`. Do not migrate without an RFC.
- The axios response interceptor does a single-flight refresh on 401. Never bypass it with `fetch` or a second axios instance.
- Backend logs never include passwords, JWTs, refresh tokens, Plaid access tokens, or Claude prompts carrying user PII.
- CORS is env-driven via `ALLOWED_ORIGINS`; the localhost fallback is dev only.

## Frontend rules
- Views: `src/views/`, one file per page, no subfolders.
- Components: `src/components/ComponentName/ComponentName.tsx`, one folder per UI section.
- All HTTP goes through `src/api/client.ts`. No `fetch`, no `axios.create`.
- Shared types live only in `src/types/index.ts`; import with `import type`.
- Plaid Link only via `src/hooks/usePlaidLink.ts` (surgical edits only to that hook).
- Auth via `src/context/AuthContext.tsx` + `src/auth/tokenStore.ts`. Components use `useAuthenticatedSession()`, never the token store.
- State: `useState` + `useContext` only. No Redux, Zustand, Recoil, MobX.
- UI: Tailwind utilities only; charts with Recharts. No Bootstrap, MUI, Chakra, or other UI kits. Inline `style` only for dynamic geometry.

## Frontend style
- Functional components only (exception: `RouteErrorBoundary`).
- `interface Props { ... }`, not `type Props =`. Named exports only, never `export default`.
- `async/await`, never `.then()` chains.
- Every component that calls the API handles loading and error states.
- No `any`, `@ts-ignore`, or `@ts-expect-error`.
- Descriptive identifiers (`transactionsLedger`, not `data`). Keep API field names when destructuring.
- Format Plaid category strings only with `formatCategoryName` from `src/utils/formatters`.

## Backend rules
- Layers: repositories in `backend/db/repository/`, HTTP handlers in `backend/api/`, domain logic in `backend/internal/`. Don't blur them.
- Migrations are embedded (`backend/db/migrations/*.sql`), applied at boot in transactions, append-only and idempotent.
- Protected routes go inside the `authService.BearerMiddleware` group in `backend/api/http.go`.
- Heavy work (Claude generation, long Plaid syncs) runs in a goroutine with `context.WithTimeout`; user-facing requests return in under a second.
- SQL is schema-qualified (`finsight.users`); never rely on `search_path`. No writes to the public schema.
- DB calls take `context.Context` first and respect cancellation.
- Wrap errors: `fmt.Errorf("layer: action: %w", err)`. Never swallow.
- Handlers respond with JSON (except `/health`). Exported identifiers get a `// Name does X` comment.
- Avoid `interface{}`/`any` across package boundaries; use named types or generics.
- API contract: `backend/openapi.yaml`. Update it (and `README.md` when relevant) whenever a route, auth flow, or migration changes.
- Seed data only via `go run ./cmd/seeddemo`. Never write fake data into a live database.

## Writing voice
- No em-dashes anywhere. Use commas, semicolons, colons, or periods.
- Sentence case headers. Plain user-facing copy (`Signing you in…`), no marketing fluff.
- Conventional Commits: `feat(fe): ...`, `fix(be): ...`, `chore: ...`, `refactor: ...`.

## Claude Code agent workflow
Claude Code sessions (local and cloud) and their subagents also follow the CEO, leaders, workers workflow, branching model, human gates, verified commands, and verification ledger defined here:

@.claude/WORKFLOW.md

## Standing agent rules
These refine the workflow above and apply in every Claude Code session.
- Branches and PRs: `agent/<slug>` branches with PRs into `dev` are the standing workflow. The human authorizes this over any session default (a different working branch, a different PR base), so use it without asking.
- Merge style: agent PRs are merged with a merge commit, never squash (and never rebase), so the SHAs recorded in ledger entries stay valid. Agents still never merge.
- Reporting a PR as ready: the CEO first checks the PR's CI check status and states it in the report (for example, passing, failing, or still pending).
- Trivial changes: for a single-file docs or chore change, do not spawn leaders. Use the `implementer` directly, or make the change directly.
- Questions: ask the human only at human gates or for real ambiguity. Decide cosmetic choices (wording, naming, formatting) yourself.
- Discrepancies: that report field is only for mismatches between claims and evidence. Open questions go under "Needs your decision" and unconfirmed claims under "Claimed but unverified".

## Financial data and Plaid gates
- Any change to the Plaid integration, bank-linking flows, token handling, or code that reads or stores financial data requires the human's explicit approval before implementation.
- Agents never use production Plaid keys, access tokens, or real financial data. Use Plaid sandbox credentials only.
- Ledger entries, PR descriptions, and commit messages must never contain account data, tokens, transaction details, or real user information.
- Tests and fixtures use fake data only.
- Never read, print, or commit `.env` files.
