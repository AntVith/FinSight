# account-polish mockups (spec: `docs/specs/account-polish.md`)

Static HTML, no server, no network, system fonts, inline CSS and JS. Fake data only. Lagoon teal tokens as in `../README.md`. Every state is drawn in a light and a dark frame.

- `linked-banks.html`: desktop. The Account "Linked banks" accordion: three banks with the first open, single bank, long names, eight banks with Expand all, loading, error, nothing linked (seven states, each light then dark). Click a bank row, or Tab to it and press Enter or Space. Multiple banks can be open. Per-bank actions are not drawn because none exist today; the dashed chip marks the link status line that needs an API field.
- `linked-banks-mobile.html`: 390 wide. The same accordion on a phone (three banks, long name, loading, nothing linked), light and dark.
- `profile-tabs.html`: General, Privacy and Security with the proposed fields. Desktop frames: General empty, General edited (the Save changes bar appears only when dirty), Privacy default, Privacy delete confirmation, Security with sessions, Security empty. Then 390 frames for General edited, Privacy and Security. Tags: "UI only" (ships in the first slice), "GATE" (needs human approval first), "Later" (drawn so you can reject it). The page is very tall by design: it is a gallery of 18 frames (12 desktop, 6 phone), each in light and dark, stacked and wrapped, not a single screen. Scroll, or look at one frame at a time.

Appearance is unchanged and not redrawn.

## How to verify visually
Open each file directly in a browser. Check focus rings with Tab, the 44px row heights, long-name truncation, and both color schemes.
