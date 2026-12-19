# impl: learn-tabs-fixes

- Role: impl
- Task: Round 1 review fixes: level banner baseline only after ready; edge fade cue on the Learn tab strip
- Branch: agent/financial-literacy
- Commit SHA(s): 46edb9d
- Status: done

## Files changed
```
 .../src/components/LearnTabs/LearnTabs.test.tsx    |  46 ++++++
 frontend/src/components/LearnTabs/LearnTabs.tsx    | 177 +++++++++++++--------
 frontend/src/views/DashboardLearnLesson.test.tsx   |  15 ++
 frontend/src/views/DashboardLearnLesson.tsx        |  10 +-
 4 files changed, 177 insertions(+), 71 deletions(-)
```
(Start SHA fd1eaa4. LearnTabs.tsx diff is mostly re-indent from the new wrapper div.)

## Commands run
```
npm run lint -> pass
npx tsc -b -> pass
npm test (x2) -> pass (580 passed)
npm run build -> pass
npm run test:coverage -> pass (All files 94.88 stmts)
npm run shots -- --only learn, then npm run shots -> pass
```
learn-progressed-390.png read: right-edge fade on the clipped tab, no page overflow.

## Not done / skipped
- Dark mode fade not visually inspected beyond learn-lesson-dark shots running ok.

## Research used
- none

## Risks and open questions
- Fade colors assume page bg slate-50 / gray-950.

## Suggested next step
- Re-review.
