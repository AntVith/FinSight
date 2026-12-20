# qa: learn-ui-overhaul

- Role: qa
- Task: QA of Learn UI overhaul (spec docs/specs/learn-ui-overhaul.md, 25 ACs) against base cb9895c
- Branch: agent/learn-ui-overhaul
- Commit SHA(s): reviewed HEAD 2fa2b00
- Status: done (verdict FAIL)

## Files changed
```
none (QA only; this entry). Reviewed: git diff --stat cb9895c..HEAD (34 files, frontend + docs + ledger; backend diff empty)
```

## Commands run
```
npm run lint -> pass (no output)
npx tsc -b -> pass
npm run build -> pass (built; chunk size warning only)
npm test -> pass (81 files, 640 tests)
npm run test:coverage -> pass; Statements 95% (2722/2865), Branches 91.42%, Functions 93.61%, Lines 95.76% (floor 94.88)
git diff --stat cb9895c..HEAD -- backend -> empty
Playwright (chromium, Vite dev, mocked /api): widths 320-1280 light+dark, 200% text at 390, skeleton, quiz, level-up, reduced motion
```
Playwright results:
- No page-level horizontal scroll 320-1280 (both themes); no text overlaps in Learn content.
- AC 15 FAIL: You skeleton 398px vs loaded hero 532px at 390 (delta 134); 300 vs 345 at 1280 (delta 45). Track skeleton is a 96px bar with no header frame; loaded header 242px (390) / 190px (1280), plus list 428/380px. Limit is 24px.
- AC 19 FAIL at 200% root font, 390: scrollWidth 563 > 390. About you and Your numbers cards 531px wide inside a 326px column. Shell header ("Update data") also overflows to 559 (outside scope).
- AC 13 deviation: hint reads "Answer all 3 to check." (spec: "Answer all three to check."); counter OK.
- AC 14 PASS: after first pass, "All correct. Nice work. You earned 10 XP." and "You reached Sapling." show; XP text also appears in the lesson banner ("Lesson completed. You earned 10 XP."), duplicate but within AC wording.
- AC 17 PASS: level-pop plays once (0.5s, 1 iteration); 0 animations under reduced motion; banner text still shows.
- AC 18 partial: dark primary rgb(92,208,230) on rgb(6,38,45) = 8.78:1. Other pairs not measured.
- AC 11/12/20 PASS: 3 fieldsets, option rows 48px, Check button 358x48 (390) inline; "Not quite. Try another answer." shown.
- AC 20 note: Learn-owned targets under 44px at 390 are the unchanged About you internals (Save 32, Skip for now 20, Yes/No 30), the "Add your income range" link (17) and sources link (17); tabs and rows pass.
Screenshots: /tmp/claude-0/s/101409690948/scratchpad/qa/shots/

## Not done / skipped
- AC 18 full contrast table; AC 21 fold comparison against pre-change; manual grayscale check.

## Research used
- none

## Risks and open questions
- Shell title "Learn" above tabs comes from the dashboard shell, not the Learn view (AC 1 test passes).

## Suggested next step
- Fix skeleton height parity (AC 15), min-w-0 on grid cards for 200% text (AC 19), hint copy (AC 13), then re-run QA.
