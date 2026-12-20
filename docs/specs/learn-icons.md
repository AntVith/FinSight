# Spec: Learn level icons (an original leaf buddy that grows with each level)

- Slug: learn-icons
- Status: draft (open questions below need a human answer before build)
- Mockups: `docs/specs/mockups/learn-icons/` (see its README.md)
- Builds on: `docs/specs/learn-stages.md` (9 levels: Sprout 0, Seedling 20, Sapling 60, Young tree 105, Money tree 135, then planned Grove 215, Orchard 300, Forest 380, Evergreen 480) and the banned patterns in `docs/specs/financial-literacy-tab.md`.

## Problem
The current level icons are small plain SVG plants (a stem, two to four blobs, a few gold dots) at one 64x64 design. They read as clip art, differ little between levels, and have no character, so reaching a new level feels flat. `learn-stages` adds four more levels that have no icon at all.

## User value
- Each level feels like meeting a slightly bigger, leafier version of a friendly buddy, which makes progress visible and warm without any pressure.
- Levels are recognizable at a glance in every place they appear (hero, ladder, results, account badge) because the silhouette changes with the level.

## Concept: "Sprig", an original leaf buddy
Working name: Sprig (internal only; the name is not shown in the UI). Sprig is a small, round, friendly bean-shaped trunk with a cream face patch (two glossy dot eyes, a calm smile, soft cheeks), two root feet, and a crown of teal leaves. From Sapling on it gets stub arms that end in a leaf. It grows from a seed-sized sprout to a glowing evergreen. Faces are always content: no sad, sleepy, wilting, or dying state exists, at any level, in any state of the app.

### Distinctness note (the human asked for "Groot as inspiration")
Pushback, plainly: Groot is a Marvel (Disney) character, and his name, face, body design, and the "I am ..." line are protected trademark and copyright. This is a public app. We take only the generic idea (a friendly walking tree) and do not copy, trace, or imitate the character. Rules for the designer and for review:
1. Do not use the name "Groot", the catchphrase, or any reference to the franchise in code, copy, alt text, file names, comments, or PR text.
2. Do not trace or reference-image the character. Draw from this spec and the mockup only.
3. What makes Sprig different, all of which must stay true:
   - Body: smooth, rounded bean with no bark texture, no knots, no twig-hair, no angular or carved edges. Groot is a tall, rough-barked, humanoid figure with long limbs.
   - Proportions: wide, short, chibi (head and body are one shape); arms are short stubs ending in leaves, legs are two tiny root pads. Not humanoid limbs.
   - Face: a cream face patch, round glossy dot eyes with a highlight, a small curved smile, pink cheeks. No brow ridge, no large dark oval eyes sunk in bark.
   - Color: Lagoon teal leaves with warm mid-brown body and gold or green accents (coins, fruit, star). The leaf crown is the identity, not the trunk.
   - Silhouette growth is level-driven (leaves, friends, fruit, conifers, star), not a single character at one size.
4. No legal review is possible in this environment. Because this is a trademark risk and not only a taste choice, a human must look at the final art once before release (open question 1).

## Per-level design
Character stays recognizable; each level adds one clear change. Ids must match `LEVELS` in `src/utils/learnLevels.ts`; the four new ids are added with the `learn-stages` levels (`grove`, `orchard`, `forest`, `evergreen`).

| # | id | Name | XP | What changes visually |
|---|---|---|---|---|
| 1 | `sprout` | Sprout | 0 | Tiny seed-body, one short stem, two leaves, eyes and smile. No arms. |
| 2 | `seedling` | Seedling | 20 | Taller body, three leaves (two angled, one upright). No arms. |
| 3 | `sapling` | Sapling | 60 | Leafy cloud crown with a leaf sprout on top (a nod to level 1), tiny leaf-tipped arms. |
| 4 | `young_tree` | Young tree | 105 | Bigger crown with highlight, longer arms with a small twig leaf, pink blossoms. |
| 5 | `money_tree` | Money tree | 135 | Gold coins in the crown and a green bill in one hand. Coins stay visible at every size. |
| 6 | `grove` | Grove | 215 | Sapling-sized buddy with two small seedling friends beside it. |
| 7 | `orchard` | Orchard | 300 | Coral fruit in the crown and in one hand, and a woven basket with fruit at its feet. |
| 8 | `forest` | Forest | 380 | Taller double crown, dark conifers on both sides, tiny fireflies and a mushroom. |
| 9 | `evergreen` | Evergreen | 480 | Crown becomes three conifer tiers topped by a gold star, soft gold glow, sparkles. |

Money and coins are drawn only as a friendly accent of the "Money tree" name; no dollar amounts, no currency symbols, no wealth ranking language.

## Scope
- Redraw `LevelIcon` for all 9 level ids as one consistent set. Frontend only.
- Sizes: callers keep their current sizes (96 hero, 52 results, 28 ladder, 26 lead, 18 badge); the design is checked at 18, 44, and 112.
- Size and legibility rules:
  - viewBox stays `0 0 64 64`, one outline weight (about 1.1 to 1.2 units on leaves and body), same light direction (top left) and the same ground shadow ellipse on every level.
  - Below 32px the icon is a face-less silhouette: no eyes, smile, cheeks, face patch, arms, blossoms, sparkles, or the held bill or fruit. It keeps the body, crown, roots, and each level's signature accent (coins, fruit and basket, friends, conifers, star). Rule key: `size < 32`.
  - At 32px and above the full face and arms show.
  - A 44px render must still be told apart level by level by silhouette alone.
- Color tokens (CSS custom properties or Tailwind `dark:` variants; one set per theme; every fill is a two or three stop gradient). Contrast is against the card background (light `#ffffff`, dark `#0f1b23`) and uses the WCAG 1.4.11 3:1 bar for graphics. The edge color carries any fill that is lighter than 3:1.

  | Token | Light | Dark | Contrast vs card |
  |---|---|---|---|
  | Leaf gradient | `#7be3d3` to `#1fa2b8` to `#14879c` | `#86ecdc` to `#27b4ca` to `#1690a6` | light mid 3.0:1 (edge `#0f6a7c` 6.2:1); dark mid 6.7:1 |
  | Leaf edge | `#0f6a7c` | `#0c6577` | light 6.2:1 |
  | Body gradient | `#b57a45` to `#7a4a24` | `#cf9a63` to `#a06a3a` | light 4.1 to 7.4:1; dark about 4.2:1 |
  | Body edge | `#4a2a12` | `#2a160a` | n/a, edge on fill |
  | Face patch | `#f6e2c0` | `#f0d6ac` | eyes `#3b2412` on patch about 11:1 |
  | Gold (coins, star) | `#ffe58a` to `#f2b705` | `#fff0b0` to `#fbbf24` | light fill 1.8:1, so edge `#a16207` 4.9:1 is required; dark fill 10.5:1 |
  | Bill | fill `#7ad9a0`, edge `#17653f` | fill `#5ee09a`, edge `#0f5a35` | light edge 7.1:1; dark fill about 10:1 |
  | Fruit | fill `#f06a55`, edge `#a1301f` | fill `#ff7b66`, edge `#8a2a1c` | light edge 7.1:1; dark fill 6.9:1 |
  | Conifer backdrop | `#0f6a7c` | `#167f93` | light 6.2:1; dark 3.7:1 |

  Figures above were computed by hand with the WCAG formula and must be rechecked by QA from the rendered screenshots.
- Idle motion (optional, see open question 2): a slow sway of at most 1.6 degrees around the base, 5 seconds, only under `prefers-reduced-motion: no-preference` (Tailwind `motion-safe:`), only at 64px and larger (the hero and results), never at the 18px badge or the ladder, never looping elsewhere. Under reduced motion there is no animation at all.
- Accessibility: icons are decorative (`aria-hidden="true"`, `focusable="false"`, no `role="img"`, no `<title>`); the level name is always text. The account badge currently takes its accessible name from the icon, so the badge wrapper in `AccountMenu.tsx` gains visually hidden text with the level name (one small caller change; see Risks).
- Implementation notes: change only `src/components/LevelIcon/LevelIcon.tsx` (plus its test, and the one `AccountMenu.tsx` sr-only span). Inline SVG built in React with Tailwind and CSS variables only; no new dependency, no image files, no external fonts or network. Gradient `id`s must be unique per instance (use `useId`) so two icons on one page do not collide. Keep the exported API (`levelId`, `size`, `className`) and the 64x64 box so no layout changes. Add the four new `LearnLevel` ids to the type with the `learn-stages` work (or in this change if it lands first). Because gradients and idle motion need CSS, one `@keyframes` rule may go in the global stylesheet; that is styling, not a new dependency. No `console.log`, no `any`.

## Non-goals
- No new level logic, thresholds, XP, copy, or layout change; no new component or prop beyond what is stated.
- No illustration of loss: no wilting, no sad or sleeping face, no greyed or locked future icons, no streak flame.
- No character name in the UI, no mascot speech, no sound, no confetti, no animation tied to leveling up.
- No raster or SVG files in the repo, no third-party icon pack.
- No change to the Money tree level name or threshold.

## Acceptance criteria
V = Vitest and Testing Library; P = screenshot (light, dark); M = manual.
1. (V) For each id in `LEVELS` (all 9 when `learn-stages` has landed), `render(<LevelIcon levelId=... />)` yields exactly one `svg` with `aria-hidden="true"`, `focusable="false"`, no `role`, no `<title>`, and a `viewBox` of `0 0 64 64`.
2. (V) The ids tested are derived from `LEVELS` (not a hand-written list); a level id with no drawing fails the test, and every id in the table above exists in `LEVELS`.
3. (V) The markup differs for every level id (no two levels render identical output).
4. (V) `size` sets `width` and `height`; sizes 18, 44, and 112 each render for every level; default stays 48; `className` is applied to the svg.
5. (V) Below 32px the markup contains no face elements (no eye or smile element, selected by a stable `data-part` attribute); at 32px and above it contains eyes and a smile; coins (money_tree), fruit (orchard), and the star (evergreen) are present at both 18 and 44.
6. (V) No `<image>`, no `href` or `url(` pointing outside the document (only `url(#...)` fragment references), no `<script>`, no `<foreignObject>`; rendering makes no network request.
7. (V) Two icons rendered on one page do not share gradient ids.
8. (V) Reduced motion: with `prefers-reduced-motion: reduce` the sway class is not applied (class check, as in the Learn spec); at sizes below 64 the sway class is never applied.
9. (V) The level name is present as text next to the hero icon, each ladder step, and the results card; the `AccountMenu` badge exposes the level name as visually hidden text; no icon carries the name as an aria-label.
10. (V) The existing `LevelIcon.test.tsx` is updated to match (it currently queries `role="img"` by name); coverage in `LevelIcon.tsx` does not drop.
11. (P) Light and dark screenshots at 18, 44, and 112 for all 9 levels, attached to the PR. In every one the face (at 32px and above) is a calm smile; no state shows a sad face.
12. (P, M) Graphics contrast: leaf, body, and accent edges meet 3:1 against the card in light and dark; face eyes on the patch meet 4.5:1; check recorded in the PR from the screenshots.
13. (M) At 44px a reviewer can name each of the 9 levels from the silhouette alone; at 18px a reviewer can tell levels 1, 3, 5, 6, 7, 8, and 9 apart on the account badge.
14. (M) Distinctness check: a human reviewer confirms the art matches the "What makes Sprig different" list and does not resemble any franchise character; no franchise name appears anywhere in the diff (`grep -ri` for the character name returns nothing).
15. (V) Repo checks pass (`npm run lint`, `npx tsc -b`, `npm test`, `npm run build`); only `LevelIcon.tsx`, its test, and the one `AccountMenu` span change; no dependency, `fetch`, `localStorage`, or `any` added.
16. (M) Copy check: no em-dashes, no loss, guilt, or urgency wording anywhere near the icons.

## Risks
- Human gates: none. No migration, dependency, auth code, env var, deploy config, Plaid, or financial data is touched. If implementation seems to need an image file or a package, stop and ask.
- Trademark and copyright: the "Groot as inspiration" request is the main risk. Mitigated by the distinctness rules above, an original design, no name or catchphrase, and a required human look at final art. Residual: similarity is a judgment call and nobody here can give legal clearance. A friendly walking tree is a generic idea, but a face on a trunk with leaf arms can still be called similar by someone; if the human is uneasy, the safe fallback is to drop arms and keep the face-and-leaf design (a sprout-with-face) for all levels.
- Accessibility regression: moving the icon from a named image to decorative removes the badge's current accessible name. Mitigated by criterion 9; a missed caller would leave the badge unnamed.
- Legibility: eyes and smile are about 2px at 26 to 28px, so they are dropped below 32px by rule; a bad threshold would show a blob. Checked in criteria 5 and 13.
- Visual weight: gradients and more detail may look heavy next to flat UI in the ladder. Screenshots decide; the fallback is flat fills at small sizes.
- Motion: even slow sway can bother some users; it is off under reduced motion and optional (open question 2).
- Existing callers use sizes 96, 52, 28, 26, and 18 (not 112 and 44); the design works across that range but 44 and 112 were the review sizes requested.

## Open questions
1. Human: does the final art look original enough for a public app? Recommendation: yes, but a human reviews the screenshots once before release; no legal review is available here. Fallback is the arm-less version described under Risks.
2. Idle sway: ship it (hero and results only, motion-safe) or skip it for the first release? Recommendation: ship it only on the hero, since it needs a small global `@keyframes` rule and gives little value elsewhere; skipping is also fine.
3. Should the character name "Sprig" ever appear in the UI (for example a greeting)? Recommendation: no; keep it an internal design name so nothing implies a mascot or speech.
4. For engineering (needs `researcher`): which other places render `LevelIcon` with assumptions about its accessible name (tests, Playwright, visual harness)? Grep shows `AccountMenu`, `LearnYouTab`, `LessonResults`, and `DashboardLearn`.
