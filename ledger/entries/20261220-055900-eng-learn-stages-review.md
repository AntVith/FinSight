# eng: learn-stages-review

- Role: eng
- Task: Review Phase A (stages 3 to 5) against docs/specs/learn-stages.md and the plan entry
- Branch: agent/learn-stages
- Commit SHA(s): reviewed HEAD 3b4a384 against base a137e0f
- Status: CHANGES

## Commands run
```
cd frontend && npm run lint          pass (no output)
cd frontend && npx tsc -b            pass (no output)
cd frontend && npm test              pass, 96 files, 912 tests
grep em/en dash in content, utils, views, LevelJourneyBar   none
grep "you should|you must" in stage content                 none
```

## Verdict
CHANGES (2 items, see report): lesson 17 calculator not wired to UI; lesson taxYear not tied to its facts' taxYear by a test.
Model, claims handling, levels (first five thresholds unchanged), journey bar, LearnJourney, disclaimer wiring, no profile reads in age/suggested logic: acceptable.
