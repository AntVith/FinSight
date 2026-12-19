# product: learn-tabs-ui

- Role: product
- Task: Spec amendment and mockups for a tabbed Learn page (You, Money foundations, Taxes and programs)
- Branch: agent/financial-literacy
- Commit SHA(s): pending: committed by CEO
- Status: done

## Files changed
```
docs/specs/financial-literacy-tab.md (amended: Learn page layout section, criteria 18 to 26, risks, open questions)
docs/specs/mockups/README.md (learn-tabs section)
docs/specs/mockups/learn-tabs/you-tab.html (new)
docs/specs/mockups/learn-tabs/track-tab.html (new)
docs/specs/mockups/learn-tabs/mobile.html (new)
docs/specs/mockups/learn-tabs/states.html (new)
ledger/entries/20261218-233317-product-learn-tabs-ui.md (new)
```
No Bash available; the CEO should paste the real `git diff --stat` after committing.

## Commands run
```
none (no Bash; mockups not opened in a browser by this agent)
```

## Not done / skipped
- Mockups not browser-tested; states.html has a misnamed last heading ("Narrow or no JavaScript note") that should read "Deep link and Back behavior".
- track-tab.html links to you-tab.html for the You tab rather than embedding it.

## Research used
- none

## Risks and open questions
- XP thresholds in mockups are demo values; confirm before build.
- Hidden-content discoverability risk, mitigated by rings, resume card, and Picked for you.
- No human gates touched by the layout change.

## Suggested next step
- Human reviews mockups, then engineering-manager plans the tab component step.
