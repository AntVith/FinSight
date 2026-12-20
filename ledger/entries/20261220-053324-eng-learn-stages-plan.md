# eng: learn-stages-plan

- Role: eng
- Task: Plan Phase A (stages 3 to 5, levels 6 to 8, journey card, tabs) of docs/specs/learn-stages.md; no age tailoring
- Branch: agent/learn-stages
- Commit SHA(s): 1825fc6 (start; plan only, no product files changed)
- Status: done

## Files changed
```
none (plan only; this ledger entry is the only file)
```

## Commands run
```
git show origin/dev:<path> (read-only research of learnLevels, learnTabs, LearnTabs, LearnYouTab, LearnTrackTab, LevelIcon, LevelJourneyBar, content, backend/api/learn.go) -> pass
```

## Not done / skipped
- Age tailoring excluded (held for human approval); seam only.

## Research used
- Backend validates lesson id by regex ^[a-z0-9][a-z0-9-]{0,63}$ only, no allowlist; cap 100 completions per user (learnMaxCompletedLessons). 25 lessons fits.

## Risks and open questions
- 8-level journey bar labels crowd at 390 (Sprout 0 and Seedling 20 are 5% apart on a 380 XP scale).
- Per-lesson disclaimer and professional note need DashboardLearnLesson edits, which collide with PR #36; sequence after it merges.
- Content needs human reading of every irs.gov page cited and of all evergreen non-numeric claims.

## Suggested next step
- CEO spawns step 1, then steps 2 to 4 and 5 in parallel.
