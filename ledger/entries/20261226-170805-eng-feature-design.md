# eng: feature-design

- Role: eng
- Task: append engineering design and slices to the five new feature specs and note in recurring-charges
- Branch: agent/feature-backlog-specs
- Commit SHA(s): none yet (CEO commits); base bdb6574
- Status: done

## Files changed
Uncommitted at time of writing (`git diff --stat`):
```
 docs/specs/ask-finsight.md      | 74 +++++++++++++++++++++++++++++++++++++++++
 docs/specs/money-river.md       | 63 +++++++++++++++++++++++++++++++++++
 docs/specs/money-story.md       | 69 ++++++++++++++++++++++++++++++++++++++
 docs/specs/money-weather.md     | 51 ++++++++++++++++++++++++++++
 docs/specs/recurring-charges.md |  4 +++
 docs/specs/time-machine.md      | 36 ++++++++++++++++++++
 6 files changed, 297 insertions(+)
```

## Commands run
```
node -p "require('recharts/package.json').version" -> pass (3.8.1; Sankey present)
```
Design only: no build, lint or test run.

## Not done / skipped
- No implementation.

## Research used
- none

## Risks and open questions
- Human gates: financial data approval for all five; Claude data sending for money-story and ask-finsight.
- Async Claude calls (story, ask) instead of synchronous, unless the human grants an exception.
- ask-finsight needs a day_type filter for weekend questions.
- Unconfirmed: sandbox data supports 3 predicted charges (money-weather criterion 11).

## Suggested next step
- CEO commits, files feature tickets from the slice tables, and asks the human for gate approvals.
