# Learn icons mockups

Standalone HTML, fake data, no network. Open in a browser. Spec: `docs/specs/learn-icons.md`.

- `index.html`: the nine level icons (Sprout, Seedling, Sapling, Young tree, Money tree, then planned Grove, Orchard, Forest, Evergreen) at 112, 44 and 18 px in light and dark side by side; the You tab hero card; the level ladder strip; the AccountMenu avatar badge at 18px; and the size rule (face at 32px and above, silhouette below).

Notes: icons are inline SVG drawn from one shared kit at the top of the file; a small script only stamps `<use>` references into the page, the icons themselves need no script. The idle sway is motion-safe only (check by enabling "reduce motion" in the OS) and is not applied at 18px. The drawing is a design reference; the shipped version lives in `LevelIcon.tsx`.
