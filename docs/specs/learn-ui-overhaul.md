# Spec: Learn UI overhaul

- Slug: learn-ui-overhaul
- Status: draft (revision 2: Path layout chosen)
- Mockups: `docs/specs/mockups/learn-ui-overhaul/` (`directions.html`, `lesson.html`, `mobile.html`, `states.html`). Open directly in a browser; each has a Dark toggle. Builds on `docs/specs/financial-literacy-tab.md` ("Learn page layout") and `docs/specs/mockups/learn-tabs/`.

## Problem
The Learn page works but looks like a first draft. The You tab stacks three separate cards (resume, level with ladder, badges) that all say "where am I", so the top of the page is tall and repetitive. Lesson rows are plain, the lesson page is an unstyled column with the disclaimer, stamp, and back link crowded above the body, and the quiz is bare radio buttons with a small default Check button. Loading, error, and finished states are single plain text lines. It does not read as production ready.

## User value
Learners get a page that shows progress at a glance, makes the next action obvious, and is pleasant to read and to quiz on, on phone and desktop, in light and dark. The human gets a polished Learn tab without extra headers or wasted vertical space.

## Direction (decided)
Path layout, chosen by the human. Same data and routes as today; only the presentation changes.
- You tab: one gradient hero band with the tree, level name, XP text, badges, and the resume (Continue) panel. The milestone bar with all five tree stages sits on its own full-width row inside the hero, below the text, so its labels never share space with the XP text.
- Track tabs: one gradient header (title, blurb, "n of m" lessons, XP, progress bar, Continue) and lessons on a connected vertical path. The path is still an ordered list (`ol`); the connector line and number nodes are decoration (`aria-hidden`), nothing is locked.
- Kept from the earlier "Refined tabs" idea: no "Learn" title row (tab strip first), no redundant sub-headers, compact density (finished rows shrink to one line).
- Not chosen (kept only as a note): "Refined tabs" (A, plain hero card, card rows) and "Compact" (C, 72px strip, hairline rows). The mockup switch was removed; they can be recovered from git history (commit `21dc03d`).

## Scope
Visual and layout changes only, to the existing Learn views and components. Routes, content, XP and level rules, tab URL behavior, and data flow do not change. Copy changes are limited to the three Your numbers strings in AC 24.
- You tab: merge the resume card, level, ladder, and badges into one hero; About you, Picked for you, and Your numbers stay as cards in a tidier two-column grid. About you and Your numbers get the new card container style only; their internals (fields, chips, Edit/Remove/Skip, fetch, calculations, meters) keep today's behavior.
- Level and tree presentation: one milestone bar that carries all five tree stages (whole-journey bar, see Open questions 1), replacing the separate ladder row.
- Track tab: header and path rows as above (done rows one line, Up next clearly highlighted, chevron affordance).
- Lesson page: breadcrumb back link (track name only), title with meta chips (XP, quiz count, review stamp; no reading time), readable body measure, disclaimer demoted to one muted line, calculator card, restyled quiz, quiz result and level-up banners, sources footer.
- Quiz: large option rows (48px), selected, correct, and not-quite states that never rely on color alone, answered counter, clear disabled hint, existing feedback copy kept. The Check button is inline under the last question on every width.
- States: new user, loading skeleton, load error, save error, all finished, lesson not found, track finished (see `states.html`).
- Motion: ring and bar fills, one scale-in on the tree icon when the level changes (with the text banner), skeleton shimmer; all off under `prefers-reduced-motion`.
- Accessibility pass: focus rings, 44px targets, contrast, progress semantics.

Cross-cutting layout decisions:
- No "Learn" page title row. The tab strip is the first element under the dashboard sub-nav.
- No repeated sub-headers inside cards that duplicate the tab or card title.
- Reading column about 720px wide (about 65 to 75 characters) at 17px with 1.75 line height on the lesson page.
- Mobile keeps the approved rules: tabs at least 56px tall and 96px wide, single column, no bottom bar.
- XP text is never positioned on top of other content. The journey bar has its own row; its label row has an em-based height so it grows with text size; XP text wraps (`overflow-wrap`) instead of overflowing. Details in AC 19.

Decisions taken by the Director of Product on the human's behalf (one line each):
- Breadcrumb shows the track name only, no "Lesson 5 of 6". Reason: the path and the row number already show position, and one fewer string to wrap on a phone.
- Check answers is an inline button, not a sticky bottom bar. Reason: a sticky bar can cover the last option or collide with the on-screen keyboard, and the disabled hint reads best next to the button.
- Dark mode primary button: lighter teal fill with dark text, as in the mockups. Reason: it gives clearly higher contrast than white on teal-600 on a near-black page; it must use an existing `brand-*` shade, not a new color.

## Non-goals
- No new dependency (no animation, icon, or UI kit; icons are inline SVG, charts stay Recharts).
- No backend, API, `openapi.yaml`, migration, schema, auth, or Plaid change; no change to what financial data is read.
- No change to lessons, tracks, quiz questions, XP, level thresholds, badge rules, or the URL scheme (`?tab=`, `#about-you`, lesson routes).
- No estimated reading time (no per-lesson time exists in content; the human said no).
- No restyle of the internals of About you or Your numbers beyond the copy in AC 24.
- No new gamification (no streaks, confetti, sound, leaderboards, urgency copy); the banned patterns in `financial-literacy-tab.md` still hold. The level-up scale-in is a single short animation on the tree icon, not confetti.
- No change to the dashboard shell, sub-nav, or `AccountMenu` beyond level icon reuse.
- No new brand colors; the Lagoon teal tokens (`brand-*`) stay.

## Acceptance criteria
Each is testable by a command, a test, or a concrete manual check. Rendering checks are done with the real frontend under Playwright at 1280 and 390 (and the width sweep in AC 19), light and dark, with mocked `/api` responses and screenshots attached to the PR.
1. Given `/dashboard/learn` renders, then no element repeats the page name "Learn" as a heading above the tab strip, and the tab strip is the first content under the dashboard sub-nav (test: no `h1` or heading named "Learn" in the Learn view).
2. Given the You tab with progress loaded, then exactly one hero region (labelled "Your level") contains the level name, tree icon, XP and "XP to next level" text, the milestone bar, both badges, and the resume or finished panel; no separate ladder `ol` and no separate resume `section` outside it (test by role and label).
3. Given 50 XP, then the milestone bar fill equals 50/135 of its width, shows all five stages with the reached ones marked, marks Seedling as current with `aria-current="step"`, and exposes a `progressbar` with `aria-valuenow` 50, `aria-valuemax` 135, and `aria-valuetext` "50 XP, 10 XP to Sapling" (unit test; replaces the old "Progress to next level" bar).
4. Given a new user (no completed lessons), then the hero shows Sprout, "0 XP", a "Start first lesson" button linking to the first lesson, and no earned badges; both badges expose ", not yet earned" text.
5. Given all 10 lessons done, then the hero shows Money tree, "Top level reached.", the finished text "You finished every lesson" with the existing sentence, and no Continue button.
6. Given a track tab with 4 of 6 done, then the header shows "4 of 6" lessons, "N of M XP" with values matching `LearnContext`, a `progressbar` named "<track title> progress" with `aria-valuenow` 67, and a Continue button that links to the first incomplete lesson of that track and sits in the header, not repeated per row.
7. Given the same track, then lessons render as an ordered list (`ol` named "Lessons") with one `li` per lesson; the connector line and number nodes are `aria-hidden` decoration; completed rows are one line (title, "N XP earned", hidden text "Completed"), exactly one row is marked "Up next" with a visible border and tag, and not-started rows keep the "N XP, 3 quiz questions" line; every row is a link to its lesson with at least 44px height on phones (test per row state).
8. Given a profile-related lesson, then "Related to your answer" still appears on its row and in Picked for you, as text (existing tests still pass).
9. Given any lesson page, then the breadcrumb back link reads the track title only (no "Lesson n of m"), links to `/dashboard/learn?tab=<track slug>`, and is at least 44px tall; the title is the page's single top heading; meta chips show XP, quiz count, and the review stamp text from `lessonStamp` and no reading time; the disclaimer `LEARN_DISCLAIMER` appears once, after the body, as muted text (test for each).
10. Given a lesson body, then body text is at least 16px (17px on lesson page), line height at least 1.6, and the text column is at most about 75 characters wide at 1280 (manual check with screenshot; class check in test).
11. Given the quiz, then every option is a labelled radio inside a `fieldset` with a `legend`, each option row is at least 48px tall and the whole row is clickable, the selected row has a visible border and tinted fill, and keyboard focus shows a 3px focus ring (Testing Library + manual).
12. Given the quiz is checked, then each correct answer shows its existing explanation with a check icon, each wrong one shows "Not quite. Try another answer." with an icon and an amber treatment; state is conveyed by icon and text as well as color (test for text and `aria-hidden` icons; manual grayscale check).
13. Given some questions unanswered, then Check answers is disabled and a visible hint "Answer all three to check." shows (the number comes from the question count), and an "n of m answered" counter updates as options change.
14. Given a first pass, then a status shows "All correct. Nice work." and "You earned N XP.", and when the level changed a separate status shows "You reached <level>." with the new tree icon; given a practice retake, then "All correct. Nice review." and "No extra XP" copy show and no completion call is made (existing logic tests still pass).
15. Given progress is loading, then the You tab and track header show a skeleton with the hero frame, tab labels render from static content, the region has `role="status"` text "Loading your progress…", and the layout height changes by no more than 24px when data arrives (Playwright layout check or manual).
16. Given a progress load error, then one `role="alert"` with "Try again" shows, tabs and lesson links still work, and no other text blocks reading; given a save error, the existing error message shows with an icon (test).
17. Given `prefers-reduced-motion: reduce`, then ring and bar fills, the level scale-in, and skeleton shimmer do not animate (test on `motion-safe:` classes or media query). Given the level changes after a first pass and motion is allowed, then the new tree icon in the level-up banner plays one scale-in (about 0.5s, one iteration) next to the "You reached <level>." text; the text banner shows regardless of motion preference.
18. Given light and dark mode, then body text, muted text, accent text on its fill, and the amber warning text each meet WCAG AA contrast (4.5:1 for text, 3:1 for icons and borders that carry meaning), measured on the shipped tokens and recorded in the PR (manual or axe check). Given dark mode, then primary buttons use the lighter existing `brand-*` teal with dark text (as in the mockups), not white on `brand-600`, and the measured ratio of that pair is recorded.
19. Given any width from 320 to 1280 px, in light and dark, at default text size and at 200% text size (browser text zoom or root font size), with long values (for example a 5-digit XP total such as "12,345 XP" and a 40-character lesson title), then no XP text or label in the hero, journey bar, track header, lesson rows, lesson chips, or Your numbers rows overlaps another element or is clipped by its container or the viewport edge (checked at 320, 390, 768, 1024, 1280, programmatically with bounding boxes of the XP text nodes against their siblings and container where feasible, plus screenshots). Specifically: the journey bar and its stage labels occupy their own row below the level and XP text; all five stage labels show only when there is room (at least 48rem), otherwise only the current level is labelled; the first and last labels align to the bar's edges; XP text wraps rather than overflowing; and there is no page-level horizontal scroll. The full stage list stays available in the progressbar value text.
20. Given 390 width, then there is no page-level horizontal scroll, every tab, button, option, and row is at least 44px tall (tabs 56px), the Check answers button is inline, full width, at least 48px tall, directly under the last question (not sticky, and never covering an option), and cards are one column (Playwright).
21. Given 1280 width, then the You tab shows the hero then a two-column grid (About you and Picked for you left, Your numbers right) and the first screen at 1280x800 includes the hero and the start of the grid without scrolling past the fold more than before this change (screenshot comparison in the PR). Given a narrower width (under 50rem), then the grid is one column.
22. Given the accessibility tree, then existing ARIA tab behavior (roving tabindex, Left, Right, Home, End, panels labelled by tabs) is unchanged and its tests pass; progress rings stay decorative with "n of m completed" text on each track tab.
23. Given the diff, then it adds no dependency (`package.json` and lockfile unchanged), no `fetch`, `axios.create`, `localStorage`, or `console.log`; uses Tailwind utilities only (inline `style` only for dynamic widths and positions); has no em-dashes in code or copy; and `npm run lint`, `npx tsc -b`, `npm test`, `npm run build` pass with coverage in touched areas not lower. Changed or added components each have or update a Vitest test for their states (hero by level, track header, lesson row states, quiz states), using fake data only.
24. Given the Your numbers panel (`frontend/src/components/YourNumbersPanel/YourNumbersPanel.tsx`), then the copy changes only as follows and no logic changes (fake-data test updates only):
    - Row (line 43): current `{actual} of about {target}` becomes `{actual} of {target}`, for example "$2,400.00 of $2,500.00". Test at `YourNumbersPanel.test.tsx:81` changes from `/of about \$2,500\.00/` to `/of \$2,500\.00/`.
    - Intro with real data (line 98): current "Here is how your average monthly spending compares with a 50/30/20 split. Targets are approximate and based on your income range." becomes "Your average monthly spending compared with a 50/30/20 split. Targets are approximate and based on your income range." (the word "approximate" stays here, so dropping "about" loses no meaning).
    - Link when no income range (line 119): current "Add your income to maximize your learn experience" becomes "Add your income range to see your own targets".
    - All other strings are unchanged, including both sample-data intros, "Sample figures, not your data", and the runway and category notes. No em-dashes.
25. Given the About you and Your numbers sections, then only their outer container (border, radius, padding, background, shadow, heading style) matches the new card style; their fields, chips, Edit, Remove, Skip, links, loading and error states, and fetches behave exactly as before (existing tests for both pass unchanged apart from AC 24's one assertion).

## Third-party and real-world constraints
This is a front-end styling change. It uses no third-party service, adds no env vars, no dependencies, and no backend, so every line below is n/a.
1. Trial or sandbox limits and expiry: n/a.
2. Carrier or regulatory registration: n/a.
3. Per-unit cost: n/a.
4. Test or sandbox mode: n/a (all states are exercised with mocked `/api` responses and fake data in Vitest and Playwright, including CI).
5. Credentials needed: n/a (no keys, none in `VITE_*`).

## Risks
- Human gates: none expected. No migration, dependency, auth, env var, or deploy config change. Touching `frontend/src/context/` is not needed; if the implementer finds a need to change `AuthContext`, token handling, or `package.json`, stop and ask. "Your numbers" reads financial data already approved in `financial-literacy-tab.md`; this change restyles its container and edits three copy strings only, and must not add or change any fetch or calculation.
- The hero replaces the "Progress to next level" progressbar with a whole-journey bar and a new accessible name. Existing tests that query the old name or the ladder `ol` must be updated in the same change; behavior is otherwise identical.
- The Path layout changes more markup than a plain card layout (node column beside each row), so more existing row tests may need updating. The nodes must stay outside the link so the link text and accessible name are unchanged.
- Dark mode primary button needs a token decision inside the existing `brand-*` scale. If no existing shade gives the measured contrast, stop and ask rather than adding a color.
- Journey label logic uses a rem-based width breakpoint so enlarged text falls back to one label; if Tailwind's default breakpoints do not express it, use an arbitrary `min-[48rem]:` value rather than inline style.
- Skeleton and animation add visual noise for some users; reduced motion is honored (AC 17).
- `docs/specs/mockups/README.md` lines 28 to 30 still describe directions A, B, C and the sticky-less mobile frames as "direction A"; the CEO should update them (the product role cannot edit it).

## Open questions
1. Default taken, not answered by the human: the milestone bar is a whole-journey bar (fills 0 to 135 XP across all five stages) rather than a bar that fills 0 to 100 percent between the current and next level. The first shows all five tree stages together; the second matches today's meaning exactly. Confirm or reverse.
2. Is the proposed Your numbers wording in AC 24 (three strings) what the human wants, or only the row text ("of about" removed)? Default taken: all three strings in AC 24.
Needs deeper code lookup (for `researcher`): which existing tests query "Progress to next level", the ladder `ol`, or the exact Quiz and Resume copy, to size the test update for AC 2, 3, and 13; the current container markup and classes of `AboutYouCtas` (the section wrapper only) and `YourNumbersPanel` (line 83 wrapper is `rounded-lg border ... p-4`); and which existing `brand-*` shade, if any, matches the dark button color in the mockups (`#5cd0e6` on `#06222a`).
