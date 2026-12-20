# impl: learn-s4-you-tab

- Role: impl
- Task: S4 You tab hero (single "Your level" region with LevelJourneyBar, badges, resume panel; skeleton; alerts with icon; two-column grid)
- Branch: agent/learn-ui-overhaul
- Commit SHA(s): c16c566
- Status: done

## Files changed
```
 .../src/components/LearnYouTab/LearnYouTab.tsx     | 133 ++++++++++-----------
 frontend/src/views/DashboardLearn.test.tsx         |  71 +++++++----
 2 files changed, 110 insertions(+), 94 deletions(-)
```
(start SHA 02e9c59; range diff also contains S5 commits, not mine)

## Commands run
```
cd frontend && npx tsc -b -> pass
cd frontend && npm run lint -> pass
cd frontend && npm test -> 629 pass, 1 fail (track tab Continue button class, belongs to S6, untouched)
```

## Not done / skipped
- Level-up scale-in and banner (AC 17) live on the lesson page, so they belong to S5; not in the You tab.
- No separate LearnYouTab.test.tsx; states covered in DashboardLearn.test.tsx.
- Journey bar fill 50/135 is covered by LevelJourneyBar's own test; here only aria values are asserted.

## Research used
- none

## Risks and open questions
- Cards now use rounded-xl p-5 shadow-sm to match About you and Your numbers.
- XP numbers use toLocaleString (12,345).

## Suggested next step
- S6 fixes the remaining track tab test.
