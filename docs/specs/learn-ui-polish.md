# Spec: Learn and Budgets UI polish

- Slug: learn-ui-polish
- Status: shipped after merge with `learn-ui-overhaul` (wording revised after product review, see "Review edits" and "Merge with learn-ui-overhaul")
- Mockups: `docs/specs/mockups/learn-ui-polish/` (`budgets-month-switcher.html`, `lesson-complete.html`, `lesson-header.html`, `page-header.html`). `lesson-header.html` is superseded for the header by the shipped design described under "Merge with learn-ui-overhaul".
- Builds on: `docs/specs/financial-literacy-tab.md` (layout, banned patterns, ARIA, motion rules all still apply) and `docs/specs/learn-ui-overhaul.md` (base for the lesson page)

## Problem
The human reviewed the shipped Learn tab on screen and found it not good enough: "this should not have gone out like this." Four concrete problems, all layout and copy:
1. Budgets month switcher: the Previous and Next buttons are near invisible in dark mode (dark text on a dark surface), carry no icon, and Next is dimmed on the latest month with no reason (`frontend/src/views/DashboardBudgets.tsx:78-100`).
2. After a passed quiz, the lesson page shows "Lesson completed. You earned 10 XP." far above the quiz, then a plain "All correct. Nice work." line, with no next step (`DashboardLearnLesson.tsx`, `LessonQuiz.tsx`).
3. The lesson page has a duplicated heading (shared H1 "Learn" plus the lesson title as a small H2), an underlined "Back to Learn" text link, and loose grey metadata lines.
4. Every dashboard tab repeats where the user is three times: the active sub-nav pill, a small uppercase "Dashboard" label (`Dashboard.tsx:321-323`), and a large title (Overview, Transactions, Accounts, Budgets, Learn) at `Dashboard.tsx:324-330`. The human asked for the label and the large visible title to go.

## Why this slipped
The Learn spec was reviewed against its own acceptance criteria and those criteria were too weak in four ways. Owning it:
- No screen was specified for the lesson page. `mockups/learn-tabs/` covers You, track tabs, mobile tabs, and tab states, but never the lesson page, the quiz, or the post-quiz state, so there was nothing to compare the build against. Criterion 4 tested the API call and XP number, not what the user sees.
- No dark-mode or contrast criterion on interactive controls. Criteria 24 and 26 cover motion and tab height only. The Budgets switcher was a pre-existing control nobody screenshotted in dark mode.
- No post-action or state matrix. Nothing required partial score, retake, already-completed, save-failed, or last-lesson states, or a next step after completion.
- No evidence step. The spec asked for tests but no screenshots in light, dark, and 390 for every changed screen, and the review looked at code and passing tests, not rendered pixels.

Stronger rules, applied to every UI spec from now on and written as criteria below and in "How to verify visually": every screen has a mockup; every interactive control has a contrast, focus, and 44px criterion in light and dark; every user action lists its after-state and each variant; the PR attaches screenshots for light, dark, and 390.

## User value
- Anyone using dark mode can see and understand the month controls.
- Finishing a lesson feels like an achievement and points to the obvious next step, without pressure.
- The lesson page reads like a polished article: one clear title, a way back to the right tab, and a comfortable line length.
- Dashboard tabs lose repeated labels; content starts right under the sub-nav, with more room for the data.

## Merge with learn-ui-overhaul
PR #34 (`learn-ui-overhaul`, in `dev`) rebuilt the same lesson page in parallel. The two were merged on `agent/learn-ui-polish` (merge ledger `ledger/entries/20261220-045117-impl-learn-ui-merge.md`). Dev's design is the base for the lesson page; this spec's results flow and a few behaviors sit on top.

Base from dev (kept):
- Lesson page frame in `DashboardLearnLesson.tsx`: back navigation, visible h1, chip row, 720px column, 17px body, and the disclaimer placed once after the body.
- Quiz frame in `LessonQuiz.tsx`: header with "n of 3 answered" counter, fieldset and legend per question, 48px option rows, hint line, 48px Check button, amber row for a wrong checked answer until it is changed.
- `LearnContinueButton` fills (brand-600, dark brand-400), `LevelJourneyBar`, `LearnYouTab`, track tabs, and level-pop motion on the level icon.

Kept from this spec on top of dev:
- Budgets switcher (untouched by dev), page header cleanup (`sr-only` h1, no "Dashboard" label).
- `LessonResults` after a check (score ring, per-question tags, XP and level bar, next actions, practice, save failed, last lesson, level-up card), replacing dev's inline per-question feedback and "All correct" line.
- Lesson title h1 owns focus on route change; `LessonProgressSteps` (1 Read, 2 Quiz, 3 Done); end-of-body card hidden while results show; level-up tied to the lesson id; "Sources (n)" anchor to the Sources list; 44px links and the shared focus ring.

Dropped (duplicated dev's header, or superseded):
- The `LessonHeader` component and its tests.
- The three-part breadcrumb "Learn / Track / Lesson": dev ships a single back link "‹ <Track name>" in a `nav` labelled "Breadcrumb", at every width.
- Our separate track chip and our formatted "Last reviewed Dec 12, 2026" date: dev's chip "Tax year 2026, last reviewed 2026-12-18" replaces both (the track is named by the back link).
- The disclaimer note in the header: the disclaimer shows once, after the body, as small muted text.
- Dev's standalone "Lesson completed. You earned N XP." paragraph and its level-up banner in the view (now inside the results).

## Scope
Frontend only: layout, copy, and tests. Files that changed: `DashboardBudgets.tsx`, `DashboardLearnLesson.tsx`, `Dashboard.tsx` (header), `components/LessonQuiz/`, `components/LessonResults/`, `components/LearnContinueButton/`, plus small new components and tests. No change to content, routes, API, or progress rules.

### 1. Budgets month switcher (`budgets-month-switcher.html`)
- Previous and Next become real buttons: chevron icon plus visible text label at sm and above; icon only at 390 with `aria-label="Previous month"` and `"Next month"` kept.
- 44px minimum height and width, 1px border at 3:1 or better against the surface, readable text color set for both themes (explicit `dark:` classes), hover state, 3px focus-visible ring with offset.
- Latest month: Next uses `aria-disabled="true"` (not `disabled`) so it stays focusable and describable, with a dashed border and muted fill, `aria-describedby` pointing to helper text "Latest month: nothing newer to show." Activation does nothing.
- Month label is the largest text in the group and announces changes (`aria-live="polite"`).
- Other views: a search of `frontend/src` found no other previous or next month control, so `DashboardBudgets.tsx` is the only place. Recommendation: fix in place; extract a shared `MonthSwitcher` only if a second use appears.

### 2. Quiz completion state (`lesson-complete.html`)
After "Check answers", the quiz area is replaced by a results block directly under the quiz heading (not above the lesson body):
- Summary card: score ("3 of 3 correct"), a score ring, then for a pass "Lesson complete" and an XP chip "+10 XP", plus level progress (level name, "x of y XP", "n XP to <next level>") with the newly added XP shown as a hatched segment plus text.
- Per question: the prompt, the user's answer, a text tag ("Correct" with a check, or "Not quite"), and the explanation for correct answers. Never color alone.
- Partial score (some wrong): "2 of 3 correct", wrong questions tagged "Not quite" in amber (not red) with the hint "Re-read the lesson text, then pick again" and the options inline; the correct answer is not revealed until the user gets it right (unchanged product rule: pass requires all correct). The button becomes "Check answers again", disabled until the changed question is answered. No XP until all correct.
- Next actions on pass: primary "Next lesson: <title>" (next incomplete lesson in the same track, else the first incomplete lesson in content order, else none), outlined "Back to <track name>" to `/dashboard/learn?tab=<track>`, and a text button "Retake for practice (no XP)".
- One next step at a time: while a results block is showing (any check on this page), the results actions are the only next-step actions. The end-of-body card ("Ready to check what you learned?" or "You finished this lesson") is hidden then, so "Next lesson" and "Back to <track>" never appear twice on screen. The header chip "Completed, N XP earned" and the filled "Done" step stay, because they describe status, not actions.
- Last lesson (all 10 done): level card "You reached Money tree." and primary action "Back to You" instead of "Next lesson"; "Review a lesson" secondary. No pressure copy.
- Level up: when the pass changes the level, a level card with the level icon and "You reached <level>." appears once, only after a pass on this page, never on reload or re-render. The icon uses dev's `motion-safe:animate-level-pop`; under `prefers-reduced-motion` it appears with no scale or fade. Copy: "Levels mark what you have learned. Nothing is lost if you pause."
- Retake and already-completed lesson: opening a finished lesson shows a header chip "Completed, 10 XP earned" and the quiz in practice mode ("Retake this for practice. No extra XP."). A practice pass shows the same summary with "Practice run, no XP added", level bar unchanged, and the same next actions.
- Save failed: the existing amber alert with "Try again" stays; the XP chip, level bar, and "Next lesson" are hidden until the save succeeds (rollback behavior unchanged); "Back to <track>" stays.
- Focus: on check, focus moves to the results summary (`tabindex=-1`, `role="status"`) and the page scrolls it into view.
- The old standalone "Lesson completed" and "All correct" lines are removed (also dev's versions of them).

### 3. Lesson header and navigation (as shipped after the merge)
- Back navigation: a `nav` labelled "Breadcrumb" holding one 44px link "‹ <Track name>" to `/dashboard/learn?tab=<track slug>`, at every width. Not an underlined plain link. (The earlier three-part trail was dropped, see the merge section.)
- The lesson title is the page's only h1 and is visible. It receives focus on route change, taking over the role of the shared heading.
- Chip row under the title: "10 XP" (or "Completed, 10 XP earned"), "3 quiz questions", the stamp chip "Tax year 2026, last reviewed <date>", and a "Sources (n)" link that anchors to the Sources list at the end. No reading-time chip. No track chip (the back link names the track).
- Disclaimer "General education, not tax or legal advice" shows once, as small muted text after the body and before the end-of-body card.
- Progress through the lesson: a three-step indicator "1 Read, 2 Quiz, 3 Done"; Read is current for a new lesson; Done fills after completion; all filled when already completed. No scroll-percentage and no timer.
- Body: 720px column, 16px at 390 and 17px above, line height about 1.75. Calculators keep their width.
- Next action: no sticky bar (dashboard mobile rule: no bottom bar). An end-of-body card "Ready to check what you learned?" with "Go to the quiz". After completion, and before any results block shows, the same card shows "You finished this lesson" with "Next lesson" (or "Back to <track>" when none is left).

### 4. Remove the "Dashboard" label and the visible page title (`page-header.html`)
- Delete the "Dashboard" paragraph (`Dashboard.tsx` about line 321) and make the page title visually hidden on every tab page: keep the single `h1` (with `pageHeadingRef` and `tabIndex={-1}`) but give it the Tailwind `sr-only` class. Its text stays the tab name (Overview, Transactions, Accounts, Budgets, Learn), so screen readers still get a page heading and the focus-on-navigation behavior still lands on a real heading. The Overview loading skeleton `h1` (about line 280) gets the same treatment.
- Nothing replaces the visible title, and no per-page subtitle is added. Budgets keeps its month in the switcher; Learn keeps its level on the You tab.
- Spacing: with the header gone, content starts directly under the sub-nav. Replace the wrapper `py-6 sm:py-10` with `pt-4 sm:pt-8 pb-6 sm:pb-10`, and keep the existing `space-y-6 sm:space-y-8` between sections. No empty gap where the title was.
- Lesson routes (`/dashboard/learn/:lessonId`): the shared header renders no h1 at all (visible or hidden); the lesson title is the single, visible h1.
- Tests that assert the heading today: `App.test.tsx` lines about 139 to 154 look up `heading level 1` named "Overview", "Transactions", and "Accounts" and check focus on it. These keep passing with an `sr-only` h1 and must not be weakened.

## Non-goals
- No backend, API, migration, dependency, auth, Plaid, env, or deploy change.
- No new content, XP values, level thresholds, or quiz rules (pass still needs all answers right; quiz scores are still not stored).
- No streaks, timers, loss framing, urgency, leaderboards, sounds, or confetti.
- No sticky bottom bar. No reading-time estimate. No refactor of other dashboard views beyond the shared header.

## Acceptance criteria
Each is testable by Vitest and Testing Library (V), Playwright or manual screenshots (P), or a concrete manual check (M). PRs attach P and M evidence for light, dark, and 390. Criteria 20 to 22 and 26 were reworded for the shipped header; all others are unchanged.

Budgets switcher
1. (V) Given Budgets renders, "Previous month" and "Next month" are buttons with chevron `svg` marked `aria-hidden`, and at least 44px height via `min-h-11` and `min-w-11` classes.
2. (V) Given the selected month is the current month, "Next month" has `aria-disabled="true"`, is not `disabled`, `aria-describedby` points to an element with the text "Latest month: nothing newer to show.", and clicking it does not change the month label.
3. (V) Given an earlier month, Next is enabled, clicking it advances the month, and the helper text is not shown.
4. (M, P) In dark and light mode, button text and icon contrast against their background is at least 4.5:1, the border at least 3:1, and the focus ring at least 3:1 against the adjacent surface; values recorded in the PR from devtools. The Previous button is clearly visible in dark mode at 1280 and 390.
5. (P) At 390 the switcher fits one row without horizontal scroll; visible labels may collapse to icons while accessible names remain.
6. (V) Tab order is Previous, Next; Space and Enter activate; a `focus-visible` ring class is present on both.

Quiz results
7. (V) Given all answers correct on an uncompleted lesson, after "Check answers" a status region shows "3 of 3 correct", "+10 XP" (lesson XP), the level name and "n XP to <next level>", each question shows a "Correct" text tag and its explanation, and `completeLesson` is called exactly once.
8. (V) Given 2 of 3 correct, the summary reads "2 of 3 correct", the wrong question shows "Not quite" and the re-read hint but not the correct answer or its explanation, no XP chip shows, `completeLesson` is not called, and the button reads "Check answers again" and is disabled until a changed question is answered.
9. (V) Given a pass, the results block offers "Next lesson: <title>" linking to the next incomplete lesson in the same track, falling back to the first incomplete lesson in content order; "Back to <track name>" linking to `/dashboard/learn?tab=<track slug>`; and a "Retake for practice (no XP)" button that resets the quiz without calling `completeLesson`.
10. (V) Given the last incomplete lesson, no "Next lesson" renders; "Back to You" is the primary action and "You reached Money tree." shows once.
11. (V) Given a pass that changes the level, the level card "You reached <level>." renders once, and does not render when the page is opened on an already-reached level or after the progress reloads.
12. (V) Given `prefers-reduced-motion: reduce`, the level card and XP bar carry only `motion-safe:` animation classes (no unconditional transition or animation class) and appear immediately.
13. (V) Given an already completed lesson, the header shows "Completed, 10 XP earned" and the quiz opens as "Practice quiz" with "Retake this for practice. No extra XP."; a practice pass shows "Practice run, no XP added" and no XP chip, and the level bar value is unchanged.
14. (V) Given `completeLesson` fails, the amber alert with "Try again" shows, and the XP chip, level bar, and "Next lesson" do not render, while "Back to <track name>" does.
15. (V) After "Check answers" focus is on the results summary element; it has `role="status"` and `tabindex="-1"`.
16. (V) The old standalone lines "Lesson completed. You earned" and "All correct. Nice work." no longer appear anywhere.
17. (M, P) Results blocks in the mockup states (pass, level up, partial, practice, save failed, last lesson) are screenshotted in light, dark, and 390; no horizontal scroll at 390; each action at least 44px tall; correct and not-quite states are distinguishable without color (text tag).
18. (V) Copy check on UI copy written for this work (results, header, switcher, buttons): no "streak", "lose", "miss", "hurry", "only", countdown or timer text, no em-dashes, sentence case. The lesson body text is existing content and is out of scope of this check (it contains "only" in places). The copy test has no named exceptions; the practice line is "Practice run, no XP added".
18a. (V) While a results block is showing, there is exactly one "Next lesson" link and one "Back to <track name>" link on the page (the end-of-body card is hidden), and the header chip still reads "Completed, N XP earned" after a first pass.

Lesson header
19. (V) Given `/dashboard/learn/<id>`, the page has exactly one `h1`, its text is the lesson title, and it is visible (no `sr-only` class).
20. (V) A `nav` labelled "Breadcrumb" holds one link whose text is the track name and whose href is `/dashboard/learn?tab=<track slug>`, for a lesson in each of the two tracks. (Reworded: the three-part trail with "Learn" and `aria-current` lesson name was dropped.)
21. (P) At 1280 and 390 the back link is at least 44px tall and shows a chevron plus the track name. (Reworded: it is the same single control at all widths.)
22. (V) The header shows chips for XP (or "Completed, N XP earned") and "3 quiz questions", the stamp chip with "Tax year 2026" and "last reviewed <date>", and a "Sources (n)" link targeting the Sources list by id; the disclaimer text "General education, not tax or legal advice" appears exactly once on the page, after the body. (Reworded: no track chip, disclaimer not in the header.)
23. (V) A step indicator named "Lesson progress" shows Read current for a new lesson, Done filled after completion, and all filled for an already completed lesson.
24. (V) The body wrapper has a bounded width class (the 720px column); (P) at 1280 the measured line length is no more than 75 characters.
25. (V) At the end of the body, "Go to the quiz" links to the quiz section id; after completion, and while no results block shows, the same card shows "Next lesson".
26. (M, P) Light, dark, and 390 screenshots of the header; text contrast at least 4.5:1, chip borders at least 3:1; focus ring visible on the back link, Sources link, steps, and end action.

Page title and "Dashboard" label
27. (V) For each of `/dashboard`, `/dashboard/transactions`, `/dashboard/accounts`, `/dashboard/budgets`, `/dashboard/learn`: the page has exactly one `h1` whose text is the tab name and whose class list includes `sr-only`; no element in the page header has the text "Dashboard"; the `Navbar` link "Dashboard" is unaffected. The same holds for the Overview loading skeleton.
28. (V) On `/dashboard/learn/<id>` the shared header renders no h1 and no "Learn" heading; the only h1 is the visible lesson title (criterion 19).
29. (V) The existing `App.test.tsx` heading and focus tests (about lines 134 to 155) pass unchanged; the full suite passes; any other test touched is listed in the PR description.
30. (V) Heading focus: after a mobile menu navigation the single h1 receives focus (the hidden tab h1 on tab pages, the lesson title on lesson routes); not on tab clicks or first load (unchanged).
31. (P) At 1280 and 390, light and dark, no tab shows a visible page title or "Dashboard" text above its content, content begins at the spacing in `page-header.html` (about 32px below the sub-nav at sm and above, 16px at 390), and no page shows an empty gap where the title was.

General
32. Repo checks pass (`npm run lint`, `npx tsc -b`, `npm test`, `npm run build`); coverage in touched files does not drop; no `fetch`, `axios.create`, `localStorage`, `console.log`, `any`, or new dependency; Tailwind only (inline `style` only for dynamic geometry such as bar width).

## Review edits
- Criterion 13 and item 2: "Practice only, no XP added" became "Practice run, no XP added", so it no longer contains the word banned by criterion 18. Criterion 18 now says the copy test has no named exceptions.
- Item 2, item 3, criterion 25: the end-of-body card is hidden while a results block shows, so next actions are never duplicated. New criterion 18a tests it.
- Post-merge review (second pass): sections 3 and the lesson-header criteria 20 to 22 and 26 now describe the shipped header; criterion 18 is scoped to UI copy, not lesson body content. No other criterion was weakened.

## How to verify visually
Run the app with mocked `/api`, screenshot at 1280 and 390 in light and dark: Budgets (earlier month and latest month, Previous focused), each lesson-results state in `lesson-complete.html`, a lesson header for each track, and the five dashboard tabs. Attach to the PR. A change with no dark and no 390 screenshots is not ready for review.

## Risks
- Human gates: none expected. No migration, dependency, auth, env, deploy, or financial data change. The Budgets change touches only layout of a control; it does not change what budget data is read.
- Heading ownership: the page h1 and focus target live in the shared `Dashboard.tsx` header. Skipping it on lesson routes and putting the h1 in the lesson view needs a small, careful change to that focus logic. Covered by criteria 28 and 30.
- A visually hidden h1 takes focus with no visible ring. This is the existing behavior and is acceptable because focus is set by navigation, not by tabbing; flagged so QA does not report it as missing focus styling.
- `aria-disabled` on Next needs its click handler to ignore activation, or the month will move past the latest.
- Revealing wrong-answer detail: showing explanations only for correct answers keeps the quiz honest but may frustrate; see open questions.
- Removing the visible title makes the sub-nav the only visible location cue. Screenshots show the current tab name beside "Update data" at 390, so this is resolved in practice.

## Open questions
- Should a wrong answer ever reveal the correct answer (for example after a second miss)? Proposed: no, keep today's rule (explanation only once correct).
- Should "Next lesson" prefer the same track first (shipped) or strict content order across tracks?
- Nice-to-have, not blocking: show the stamp date in a friendly format (for example "Dec 18, 2026") instead of ISO; and keep "Sources (n)" on the same line as the chips at 390 (see post-merge review).
