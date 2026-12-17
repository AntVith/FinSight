# Verification ledger

A ledger of what each AI agent did and how it checked its work. Entries are self-reported, so the CEO (main Claude Code session) checks every entry against git before reporting to the human.

## How it works
1. Any agent that changes files or runs checks commits its work, then writes one entry in `entries/` and commits that too. No entry means the work is not done.
2. Before each report, the CEO reads `CURSOR`, reads only entries newer than `last_entry`, and compares them with `git log` and `git diff --stat` since `last_verified_sha`. It re-runs a test itself before reporting it as passing.
3. The report lists what was verified, what was claimed but unverified, discrepancies, and decisions needed.
4. After reporting, the CEO advances `CURSOR` and commits it on the agent branch.

## Files
- `TEMPLATE.md`: entry format.
- `entries/<UTC YYYYMMDD-HHMMSS>-<role>-<slug>.md`: one per agent run. The UTC timestamp comes from `date -u +%Y%m%d-%H%M%S` and keeps parallel agents from colliding; filenames sort chronologically.
- `CURSOR`: two lines, `last_entry=<filename or none>` and `last_verified_sha=<sha or none>`.

Roles: `product`, `eng`, `impl`, `qa`. The `researcher` is read-only and writes no entry; its parent notes "Research used".

## Rules
- Run only one active CEO session at a time. Parallel CEO sessions edit `CURSOR` on different branches and cause merge conflicts.
- Never put secrets, tokens, PII, or internal URLs in an entry.
- Entries are append-only. Fix a wrong entry by adding a new one that says what was wrong.
