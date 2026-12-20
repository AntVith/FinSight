# qa: learn-ui-polish

- Role: qa
- Task: QA of agent/learn-ui-polish after merge with origin/dev (learn-ui-overhaul) against docs/specs/learn-ui-polish.md
- Branch: agent/learn-ui-polish
- Commit SHA(s): reviewed ac6f6e0 (base origin/dev b39e2c7); this entry committed after
- Status: done (verdict FAIL, one small fix required)

## Files changed
```
Review only. git diff --stat origin/dev..HEAD: 43 files, frontend/src, frontend/e2e-visual, docs, ledger only.
No backend, migration, go.mod, package.json, package-lock, workflow or vercel file changed.
```

## Commands run
```
cd frontend && npm run lint -> pass (no output)
cd frontend && npx tsc -b -> pass (no output)
cd frontend && npm test -> pass (94 files, 756 tests)
cd frontend && npm run build -> pass (built in 648ms; chunk size warning only)
cd frontend && npm run test:coverage -> pass; HEAD all files 96.64 stmts / 93.41 br / 95.58 fn / 97.5 lines; origin/dev 95.21 / 91.49 / 93.96 / 96.01
npm run shots -- --only budgets- / lesson / dashboard- / learn-progressed -> all ok, no overflow or console problems
Throwaway scripts (scratchpad): contrast.py (22 checks, all meet threshold), edge.mjs (Playwright edge cases)
```
Per-file coverage (HEAD vs dev, stmts/br/fn/lines): DashboardLearnLesson.tsx 97.77/92.68/88.88/97.5 vs 96.77/92.3/100/100 (fn and lines DROP; uncovered line 179, the onRetrySave wiring); LessonResults.tsx new 96.96/95.69/100/100; Dashboard.tsx 98.46/96.25/100/99.13 vs 98.44/94.87/100/99.13; learnTabs.ts 100/96/100/100 vs 100/94.73/100/100; DashboardBudgets.tsx 71.42/93.1/58.82/69.81 vs 7.69/0/0/8; other touched components absent from table (skipFull, 100%).

## Not done / skipped
- Contrast computed from Tailwind palette hex values and sampled surfaces, not devtools.
- Backend not run (untouched).

## Risks and open questions
- FAIL reason: view-level retry callback (`onRetrySave` in DashboardLearnLesson.tsx:179) has no test; function and line coverage of that file dropped versus dev. Add a view test: completeLesson rejects/saveError set, click Try again, expect completeLesson called with the lesson id twice.
- Evidence gap: budgets-earlier-focus shots do not show a focus ring (mouse click, then focus without focus-visible); ring is evidenced on budgets-latest-focus.
- Minor: at 390 the "Sources (1)" chip wraps to its own line (known open question in spec).

## Suggested next step
- Implementer adds the retry test, re-run coverage, then re-QA that file only.
