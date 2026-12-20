# Learn stages mockups

Standalone HTML, fake data, no network. Open in a browser. Each page has a Dark toggle (light and dark). Spec: `docs/specs/learn-stages.md`. Assumes `learn-ui-polish` has landed (no visible page title or "Dashboard" label).

- `you-tab.html`: You tab at desktop 1280 with the resume card, the new "Your journey" stage timeline (7 stages, Phase B rows dashed), the 8-level ladder, About you, and Picked for you with an age-based tag. Tab strip with six stage tabs plus You.
- `stage-tab.html`: a stage tab (Stage 3) with "Stage k of N" and "What you will learn", plus a Stage 7 variant showing the professional-help note.
- `picked-for-you.html`: side by side, the no-consent default (nothing age-based) and a 65+ user with consent (Stage 7 suggestion, "Suggested for your age range").
- `levels.html`: new level thresholds (0, 20, 60, 105, 135, 215, 300, 380, and 480 in Phase B), gaps, and an XP line with stage ends.
- `mobile.html`: 390 width, You tab and a stage tab, with the horizontally scrolling tab strip, 44px or taller targets, and the single-column order.

Notes: the plant icons are placeholders in the same style as `learn-tabs/`; final icons for levels 6 to 9 need design. Dark mode uses the same tokens as `learn-tabs/`. "Suggested for you" is purple text on a tinted chip with words, never color alone.
