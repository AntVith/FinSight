# impl: learn-feedback-r2

- Role: impl
- Task: QA round 2 fixes (AC 13, 15, 19, 20) for learn UI overhaul
- Branch: agent/learn-ui-overhaul
- Commit SHA(s): 27161b7
- Status: done

## Files changed
```
 .../src/components/AboutYouCtas/AboutYouCtas.tsx   |  4 +--
 .../src/components/LearnTrackTab/LearnTrackTab.tsx |  5 ++-
 .../src/components/LearnYouTab/LearnYouTab.tsx     | 41 ++++++++++++++--------
 .../src/components/LessonQuiz/LessonQuiz.test.tsx  | 10 ++++--
 frontend/src/components/LessonQuiz/LessonQuiz.tsx  |  7 +++-
 .../YourNumbersPanel/YourNumbersPanel.tsx          |  2 +-
 frontend/src/views/DashboardLearn.test.tsx         |  2 +-
 frontend/src/views/DashboardLearnLesson.tsx        |  2 +-
 8 files changed, 49 insertions(+), 24 deletions(-)
```

## Commands run
```
npm run lint -> pass
npx tsc -b -> pass
npm test -> pass (641/641)
npm run build -> pass
npm run test:coverage -> pass (statements 95.01%)
Playwright re-measure (QA scripts, status height vs loaded): You tab delta 0/0/-2 (390/768/1280, QA scenario), +20 at 390 with zero progress; track header delta 0 at 390/768/1280
200% font at 390: no element in Learn tabpanel extends past 392px; documentElement scrollWidth still 559 (shell header)
```

## Not done / skipped
- Shell header overflow at 200% (out of scope).

## Research used
- none

## Risks and open questions
- AboutYouCtas income row got flex-wrap and select max-w-full min-w-0 (layout only) because the Save button overflowed its card at 200%.
- Resume panel skeleton height is a compromise (142px mobile) between first-lesson and continue states.
- Track skeleton: real lesson rows already render during loading, so only the header frame needed parity.

## Suggested next step
- Re-run QA.
