# Spec: Learn UI overhaul

- Slug: learn-ui-overhaul
- Status: draft
- Mockups: `docs/specs/mockups/learn-ui-overhaul/` (`directions.html`, `lesson.html`, `mobile.html`, `states.html`). Open directly in a browser; each has a Dark toggle. Builds on `docs/specs/financial-literacy-tab.md` ("Learn page layout") and `docs/specs/mockups/learn-tabs/`.

## Problem
The Learn page works but looks like a first draft. The You tab stacks three separate cards (resume, level with ladder, badges) that all say "where am I", so the top of the page is tall and repetitive. Lesson rows are plain, the lesson page is an unstyled column with the disclaimer, stamp, and back link crowded above the body, and the quiz is bare radio buttons with a small default Check button. Loading, error, and finished states are single plain text lines. It does not read as production ready.

## User value
Learners get a page that shows progress at a glance, makes the next action obvious, and is pleasant to read and to quiz on, on phone and desktop, in light and dark. The human gets a polished Learn tab without extra headers or wasted vertical space.

## Scope
Visual and layout changes only, to the existing Learn views and components. Routes, content, XP and level rules, tab URL behavior, copy meaning, and data flow do not change.
- You tab: merge the resume card, level, ladder, and badges into one hero band; keep About you, Picked for you, Your numbers as cards in a tidier two-column grid.
- Level and tree presentation: one milestone bar that carries all five tree stages, replacing the separate ladder row.
- Track tab: one compact header (title, blurb, n of m, XP, progress bar, Continue) and refined lesson rows (done rows shrink to one line, Up next is clearly highlighted, chevron affordance).
- Lesson page: breadcrumb back link, title with meta chips (XP, quiz count, review stamp), readable body measure, disclaimer demoted to one muted line, calculator card, restyled quiz, quiz result and level-up banners, sources footer.
- Quiz: large option rows (48px), selected, correct, and not-quite states that never rely on color alone, answered counter, clear disabled hint, existing feedback copy kept.
- States: new user, loading skeleton, load error, save error, all finished, lesson not found, track finished (see `states.html`).
- Motion: ring and bar fills, one scale-in on level change, skeleton shimmer; all off under `prefers-reduced-motion`.
- Accessibility pass: focus rings, 44px targets, contrast, progress semantics.

Directions offered in `directions.html` (same data, switch at the top):
- A, Refined tabs (recommended): keep the approved classic tabs. One hero card combines level, a milestone bar with all five tree stages, badges, and Continue. Three cards become one and the old ladder row disappears. Lowest risk, least new code, keeps all existing tests mostly valid.
- B, Path: warmer. Large tree in a gradient banner; lessons on a connected vertical path (still an ordered list; the line is decoration). More personality, a little more height.
- C, Compact: one 72px strip replaces the level cards; lessons become hairline rows. Densest, but progress feels weakest.

Recommendation: A. It answers the human's "no redundant headers, no wasted vertical space" best without leaving the approved tab model, and B can be added later as a skin on the same markup if wanted.

Cross-cutting layout decisions (all directions):
- No "Learn" page title row. The tab strip is the first element under the dashboard sub-nav.
- No repeated sub-headers inside cards that duplicate the tab or card title.
- Reading column about 720px wide (about 65 to 75 characters) at 17px with 1.75 line height on the lesson page.
- Mobile keeps the approved rules: tabs at least 56px tall and 96px wide, single column, no bottom bar. The quiz Check button sits in a sticky bottom bar on phones only.

## Non-goals
- No new dependency (no animation, icon, or UI kit; icons are inline SVG, charts stay Recharts).
- No backend, API, `openapi.yaml`, migration, schema, auth, or Plaid change; no change to what financial data is read.
- No change to lessons, tracks, quiz questions, XP, level thresholds, badge rules, or the URL scheme (`?tab=`, `#about-you`, lesson routes).
- No new gamification (no streaks, confetti, sound, leaderboards, urgency copy); the banned patterns in `financial-literacy-tab.md` still hold.
- No change to the dashboard shell, sub-nav, or `AccountMenu` beyond level icon reuse.
- No new brand colors; the Lagoon teal tokens (`brand-*`) stay.

## Acceptance criteria
Each is testable by a command, a test, or a concrete manual check. Rendering checks are done with the real frontend under Playwright at 1280 and 390, light and dark, with mocked `/api` responses and screenshots attached to the PR.
1. Given `/dashboard/learn` renders, then no element repeats the page name "Learn" as a heading above the tab strip, and the tab strip is the first content under the dashboard sub-nav (test: no `h1` or heading named "Learn" in the Learn view).
2. Given the You tab with progress loaded, then exactly one hero region (labelled "Your level") contains the level name, tree icon, XP and "XP to next level" text, the milestone bar, both badges, and the resume or finished panel; no separate ladder `ol` and no separate resume `section` outside it (test by role and label).
3. Given 50 XP, then the milestone bar fill equals 50/135 of its width, shows all five stages with the reached ones marked, marks Seedling as current with `aria-current="step"`, and exposes a `progressbar` with `aria-valuenow` 50, `aria-valuemax` 135, and `aria-valuetext` "50 XP, 10 XP to Sapling" (unit test; replaces the old "Progress to next level" bar).
4. Given a new user (no completed lessons), then the hero shows Sprout, "0 XP", a "Start first lesson" button linking to the first lesson, and no earned badges; both badges expose ", not yet earned" text.
5. Given all 10 lessons done, then the hero shows Money tree, "Top level reached.", the finished text "You finished every lesson" with the existing sentence, and no Continue button.
6. Given a track tab with 4 of 6 done, then the header shows "4 of 6" lessons, "N of M XP" with values matching `LearnContext`, a `progressbar` named "<track title> progress" with `aria-valuenow` 67, and a Continue button that links to the first incomplete lesson of that track and sits in the header, not repeated per row.
7. Given the same track, then completed rows are one line (check, title, "N XP earned", hidden text "Completed"), exactly one row is marked "Up next" with a visible border and tag, and not-started rows keep the "N XP, 3 quiz questions" line; every row is a link to its lesson with at least 44px height on phones (test per row state).
8. Given a profile-related lesson, then "Related to your answer" still appears on its row and in Picked for you, as text (existing tests still pass).
9. Given any lesson page, then the breadcrumb back link reads the track title, links to `/dashboard/learn?tab=<track slug>`, and is at least 44px tall; the title is an `h1` or the page's single top heading; meta chips show XP, quiz count, and the review stamp text from `lessonStamp`; the disclaimer `LEARN_DISCLAIMER` appears once, after the body, as muted text (test for each).
10. Given a lesson body, then body text is at least 16px (17px on lesson page), line height at least 1.6, and the text column is at most about 75 characters wide at 1280 (manual check with screenshot; class check in test).
11. Given the quiz, then every option is a labelled radio inside a `fieldset` with a `legend`, each option row is at least 48px tall and the whole row is clickable, the selected row has a visible border and tinted fill, and keyboard focus shows a 3px focus ring (Testing Library + manual).
12. Given the quiz is checked, then each correct answer shows its existing explanation with a check icon, each wrong one shows "Not quite. Try another answer." with an icon and an amber treatment; state is conveyed by icon and text as well as color (test for text and `aria-hidden` icons; manual grayscale check).
13. Given some questions unanswered, then Check answers is disabled and a visible hint "Answer all three to check." shows (the number comes from the question count), and an "n of m answered" counter updates as options change.
14. Given a first pass, then a status shows "All correct. Nice work." and "You earned N XP.", and when the level changed a separate status shows "You reached <level>." with the new tree icon; given a practice retake, then "All correct. Nice review." and "No extra XP" copy show and no completion call is made (existing logic tests still pass).
15. Given progress is loading, then the You tab and track header show a skeleton with the hero frame, tab labels render from static content, the region has `role="status"` text "Loading your progress…", and the layout height changes by no more than 24px when data arrives (Playwright layout check or manual).
16. Given a progress load error, then one `role="alert"` with "Try again" shows, tabs and lesson links still work, and no other text blocks reading; given a save error, the existing error message shows with an icon (test).
17. Given `prefers-reduced-motion: reduce`, then ring and bar fills, the level scale-in, and skeleton shimmer do not animate (test on `motion-safe:` classes or media query).
18. Given light and dark mode, then body text, muted text, accent text on its fill, and the amber warning text each meet WCAG AA contrast (4.5:1 for text, 3:1 for icons and borders that carry meaning), measured on the shipped tokens and recorded in the PR (manual or axe check).
19. Given 390 width, then there is no page-level horizontal scroll, every tab, button, option, and row is at least 44px tall (tabs 56px), the quiz Check button is in a sticky bottom bar that does not cover the last option (scrolling to the end still reveals every option), and cards are one column (Playwright).
20. Given 1280 width, then the You tab shows hero then a two-column grid (About you and Picked for you left, Your numbers right) and the first screen at 1280x800 includes the hero and the start of the grid without scrolling past the fold more than before this change (screenshot comparison in the PR).
21. Given the accessibility tree, then existing ARIA tab behavior (roving tabindex, Left, Right, Home, End, panels labelled by tabs) is unchanged and its tests pass; progress rings stay decorative with "n of m completed" text on each track tab.
22. Given the diff, then it adds no dependency (`package.json` and lockfile unchanged), no `fetch`, `axios.create`, `localStorage`, or `console.log`; uses Tailwind utilities only (inline `style` only for dynamic widths and positions); has no em-dashes in code or copy; and `npm run lint`, `npx tsc -b`, `npm test`, `npm run build` pass with coverage in touched areas not lower.
23. Given changed or added components, then each has or updates a Vitest test for its states (hero by level, track header, lesson row states, quiz states), using fake data only.

## Third-party and real-world constraints
This is a front-end styling change. It uses no third-party service, adds no env vars, no dependencies, and no backend, so every line below is n/a.
1. Trial or sandbox limits and expiry: n/a.
2. Carrier or regulatory registration: n/a.
3. Per-unit cost: n/a.
4. Test or sandbox mode: n/a (all states are exercised with mocked `/api` responses and fake data in Vitest and Playwright, including CI).
5. Credentials needed: n/a (no keys, none in `VITE_*`).

## Risks
- Human gates: none expected. No migration, dependency, auth, env var, or deploy config change. Touching `frontend/src/context/` is not needed; if the implementer finds a need to change `AuthContext`, token handling, or `package.json`, stop and ask. "Your numbers" reads financial data already approved in `financial-literacy-tab.md`; this change restyles it only and must not add or change any fetch.
- The hero replaces the "Progress to next level" progressbar with a whole-journey bar and a new accessible name. Existing tests that query the old name or the ladder `ol` must be updated in the same change; behavior is otherwise identical.
- Direction B or C would change more markup than A and more existing tests.
- Dark mode: the current primary button is `bg-brand-600` with white text; mockups use the lighter teal with dark text in dark mode for contrast. If the shipped dark button is kept as is, AC 18 still needs measured ratios recorded.
- Sticky mobile Check bar can cover content or collide with the on-screen keyboard; covered by AC 19.
- Skeleton and animation add visual noise for some users; reduced motion is honored (AC 17).
- `docs/specs/mockups/README.md` does not yet list this folder; the CEO should add a short entry (the product role cannot edit it).

## Open questions
1. Direction: confirm A (recommended), or choose B or C, or mix (for example A hero with B path on track tabs).
2. Whole-journey milestone bar (recommended) versus keeping a bar that fills 0 to 100 percent between the current and next level. The first shows the five tree stages together; the second matches today's meaning exactly.
3. Estimated reading time on lesson meta chips: not shown because no per-lesson time exists in content. Add a field later, or leave it out?
4. Breadcrumb includes "Lesson 5 of 6". Keep it, or show only the track name?
5. Sticky Check button bar on phones: keep, or use a normal inline button (simpler, no keyboard collision risk)?
6. Dark mode primary button: keep the current white-on-teal-600 or move to the lighter teal with dark text shown in the mockups (needs a small token decision, not a new color)?
7. Level-up celebration: keep the single scale-in on the tree icon plus the text banner (as mocked), or text only?
8. Should the "Your numbers" panel and About you internals be restyled in this change, or only their card containers? (Mockups show container style only; internals keep today's behavior.)
Needs deeper code lookup (for `researcher`): which existing tests query "Progress to next level", the ladder `ol`, or the exact Quiz and Resume copy, to size the test update for AC 2, 3, and 13; and the current internals of `AboutYouCtas`, `YourNumbersPanel`, and `CalculatorPanel` (not read here).
