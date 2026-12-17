# AI agent workflow

FinSight is built by one developer working with Claude Code agents, mostly from cloud sessions started on a phone. This page explains how that setup is organized and how its output is checked.

## Roles

```
Human
  └─ CEO (main Claude Code session; talks to the human, never writes product code)
       ├─ director-of-product  (writes specs; may spawn researcher)
       └─ engineering-manager  (plans, delegates, runs checks, opens PRs; may spawn workers)
            ├─ researcher   (read-only lookups, cheap model)
            ├─ implementer  (one scoped task, commits locally)
            └─ qa-reviewer  (reviews the diff, runs checks, PASS/FAIL)
```

- The CEO is the main session. Its rules live in `CLAUDE.md` and `.claude/WORKFLOW.md`.
- Leaders (`director-of-product`, `engineering-manager`) can spawn workers. Workers cannot spawn anything. Max depth is CEO, leader, worker.
- Agent definitions are in `.claude/agents/`. Each sets its model explicitly; the model choice per role is the main cost lever.
- Specs are written to `docs/specs/<slug>.md` so engineering works from a file, not from a summary of a summary.

## Verification ledger

Every agent that changes files or runs checks writes a short entry in `ledger/entries/` after committing: what it did, the commit SHAs, the pasted `git diff --stat`, and the exact commands it ran with results. Before reporting, the CEO reads only the new entries (tracked in `ledger/CURSOR`), compares them with `git log` and `git diff`, and re-runs tests itself before calling them passing. Anything it cannot confirm is reported as unverified. See `ledger/README.md`.

## Branching

- `main` is production and auto-deploys. `dev` is the integration branch.
- Agents work on `agent/<slug>` branches cut from `origin/dev` and open PRs into `dev`.
- Agents never merge, push to `main` or `dev`, force-push, delete branches, or create tags.
- The human reviews and merges PRs into `dev`, then promotes `dev` to `main` manually.
- Some changes need human approval before an agent starts them: migrations, dependencies, auth, env vars, deploy config, production data.

## If you want to copy this setup

Copy `CLAUDE.md` (section 16), `.claude/`, `ledger/`, `docs/specs/TEMPLATE.md`, and `.github/pull_request_template.md`, then adapt the commands and paths. Caveats:

- **Branch protection is the real enforcement.** The deny rules in `.claude/settings.json` are best-effort pattern matches on commands and can be bypassed. Protect `main` and `dev` on GitHub (require PRs, block force-push and deletion), and include administrators so the rules also apply to you.
- **Run CI on pull requests.** Agent-reported results are not a substitute for an independent build and test run.
- **Keep a human merge gate.** Agents open PRs; a person merges them.
- **Usage cost adds up.** Every subagent starts a fresh context and loads the project instructions. Use cheaper models for read-only work, keep prompts specific, and cap parallel workers.
- **The ledger is self-reported.** It is only useful because the CEO checks every entry against git. Do the same when you review.
- **One CEO session at a time.** Parallel sessions edit `ledger/CURSOR` on different branches and conflict.
