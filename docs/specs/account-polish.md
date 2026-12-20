# Spec: Account polish (linked banks accordion and profile data)

- Slug: account-polish
- Status: draft
- Branch: agent/account-fixes
- Builds on: `account-settings.md`, `signup-profile.md`
- Mockups: `docs/specs/mockups/account-polish/` (see its README)

## Problem
The Account Linked banks tab prints each institution as a small uppercase label over a stack of cards; with several banks it is a long page with no way to scan totals. The General tab shows profile answers as read-only text with the note "updated from the Finish your profile prompt", and the Security tab says only "not available yet". The account area works but does not yet read like a credible personal finance product: little to see, little to control, and no plain statements of what is protected.

## User value
- Scan all banks in one screen (bank, account count, net balance), open only what you need.
- See and edit what FinSight knows about you, and see plainly what it never asks for.
- Trust signals that are true, not decoration.

## Current state (from code)
- `AccountBanks.tsx` groups `GET /api/accounts` rows by `institution_name`, with an account-type filter, a "Link institution" link to `/connect`, and `AccountCard` rows (name, mask, subtype badge, available or current balance).
- The `Account` type has no last-sync time and no Plaid item status; `finsight.plaid_items` stores a sync cursor and `created_at`, neither exposed. There is no unlink, reconnect or per-bank action anywhere in the app.
- Stored on `finsight.users` (migration 007): phone, date of birth (shown only as age bracket), personalization and marketing consents, terms version and time, employment status, income range (bucketed), referral source, goals, prompt skip count. `GET` and `PUT /api/profile` already read and write all of these except the terms time, which the response does not return.
- `AccountGeneral` edits first name, last name and phone; profile answers are read-only text. `AccountSecurity` has Log out only. No export, delete, password change, sessions, last sign-in, time zone, display name or notification preferences exist. `finsight.refresh_tokens` exists (migration 002) with no device label.

## Scope

### Part 1: Linked banks accordion (display only, no behavior change)
- One collapsible group per institution on the Linked banks tab. The group heading is an `h3` that contains a single `button` (ARIA disclosure pattern).
- Collapsed row: monogram tile (first letter, decorative), bank name (truncates with ellipsis, full name in the `title` and repeated inside the panel), "N accounts" ("1 account" singular), and net balance on the right labeled "Net balance", chevron. Row height at least 64px, full row is the hit target (at least 44px), visible focus ring.
- Net balance = sum of depository and investment balances minus credit and loan balances, using the same field choice per account as `AccountCard` today; negative values show a minus sign and the red-ish token, never color alone. A null balance counts as zero and the row still renders. If this definition is not accepted see Open question 2.
- Expanded panel: the existing `AccountCard` content per account (name, official name when different, mask, subtype badge, balance and its label), and a footer line "Read-only link through Plaid. FinSight cannot move money." Panel is a `role="region"` labelled by the button.
- Multiple groups may be open at once. Default: the first bank open, others closed. With 3 or more banks, an "Expand all / Collapse all" text button appears above the list.
- Keep: the account-type filter pills (when more than one type exists), "Link institution", and the three existing states (loading text becomes skeleton rows with the same `role="status"`, error with Retry, empty with "Connect bank"). Filters hide non-matching accounts; a bank with no matching account is hidden, and counts and net balance reflect visible accounts only.
- Link status and last sync: not drawn as fact. Shown ("Connected", "Synced today") only if the API supplies the field; otherwise the footer shows only the read-only line. Adding the field is a Plaid and data gate, see Risks.
- Actions: only "Link institution" exists today and it stays page-level. No per-bank unlink or reconnect is drawn because neither exists; they are listed as future.
- Light and dark use existing `brand-*` utilities; no new dependency.

### Part 2: Profile data proposal (ranked)
Ranking = trust and personalization value divided by the gates and liability it carries. "UI only" means no new storage or endpoint. Every row marked GATE needs human approval before any build.

| # | Item | Why it helps | Sensitivity | Optional | Validation | Edit and delete | Where | Gate |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | Edit existing profile answers inline (employment, income range, goals, referral) | Fixes read-only dead end; keeps personalization accurate | Light financial (bucketed) | Yes | Same enums as `profileLabels` | Edit, or choose "Not set" to clear; clearing sends null via existing `PUT` | General, "About your finances" | None. UI only (confirm `PUT` accepts clearing, Open question 6) |
| 2 | Trust panel: how we protect data, Plaid read-only, what we never ask for, links to Terms and Privacy | Honest trust signal at zero storage | None | n/a | n/a | n/a | Privacy and Security tabs | None. Copy must be true and reviewed by engineering |
| 3 | Save bar only when the form is dirty | Removes a button that looks broken | None | n/a | n/a | n/a | General | None. UI only |
| 4 | Terms accepted date | Shows consent record honestly | Low | n/a | n/a | read-only | Privacy | Backend adds an existing column to the `GET /api/profile` response and openapi; no migration. Not a listed gate, flagged for visibility |
| 5 | Download my data (JSON: profile, consents, Learn progress; no transactions or bank data) | Real data-rights feature; strongest "legit" signal | PII | n/a | Authenticated, rate-limited, own data only | n/a | Privacy | HUMAN GATE: new endpoint, openapi |
| 6 | Display name and avatar color (initials on a color from a fixed palette) | Warmer UI, cheap personalization | Low PII | Yes | 1 to 40 chars, trimmed, no URLs or HTML; palette is an enum | Edit or clear | General | HUMAN GATE: migration and endpoint fields |
| 7 | Time zone (auto-detected, editable) | Correct "today", month boundaries and sync times | Low | Yes, defaults to detected | Must be a valid IANA name from a fixed list | Edit | General, "Region" | HUMAN GATE: migration |
| 8 | Last sign-in time and device label | Standard security signal | Low PII | n/a | Server-set, never client-set | Cleared with account delete | Security | HUMAN GATE: migration and auth code |
| 9 | Change password | Table stakes security | Credential | n/a | Existing password rules, current password required | n/a | Security | HUMAN GATE: auth code |
| 10 | Signed-in devices and sign out of all other devices | Security control | Low PII (no IP address) | n/a | Own sessions only | Sign out one or all | Security | HUMAN GATE: auth code, token handling, migration for a device label |
| 11 | Delete my account and data (type DELETE to confirm) | Data-rights feature | Everything | n/a | Typed confirmation, re-auth | n/a | Privacy | HUMAN GATE: migration or cascade review, production data |
| 12 | Household size | Slightly better budget tips | Low | Yes | Enum Just me, 2, 3, 4 or more | Edit or clear | General | HUMAN GATE: migration. Recommend defer: small value |
| 13 | Fiscal month start day (1, 15, 25) | Real budgeting use for paydays | Low | Yes | Enum | Edit | General, "Region" | HUMAN GATE: migration plus budget logic. Recommend defer |
| 14 | Currency and locale | Format and multi-currency | Low | Yes | Fixed list | Edit | General | HUMAN GATE: migration. Not recommended: all data is USD sandbox |
| 15 | Weekly insight digest and budget alert preferences | Looks complete | Low | Yes | Booleans | Toggle | Privacy | HUMAN GATE: migration. Recommend against until something is sent; a toggle with no effect looks fake (the existing "Product emails" row already says nothing is sent) |

Already stored and kept as is: name, phone (optional, US and Canada, unverified), age bracket derived from date of birth (the date is never shown), consents, terms version.

Never collect (state this on the Security tab): bank usernames or passwords (Plaid only), Social Security or tax ID numbers, government ID or photo ID, full street address, exact income or employer name, credit score, a profile photo upload, security questions, or sensitive demographics (gender, race, marital status). Reasons: each one adds liability and storage duties the sandbox cannot meet, none improves a spending insight, and fewer fields is the credible signal. Phone verification by SMS is also out: nothing is sent.

### Part 3: Placement by tab

| Tab | Added | Source |
| --- | --- | --- |
| General | Avatar and display name (6), "About your finances" editable (1), Region with time zone (7), household and fiscal month later (12, 13), dirty-only Save bar (3) | Mixed, see gates |
| Linked banks | Accordion (Part 1) | Existing data |
| Appearance | No change | n/a |
| Privacy | Consents (existing), terms date (4), Your data: download (5) and delete (11), "How we protect your data" (2) | Mixed |
| Security | Never-ask list and read-only Plaid line (2), last sign-in (8), password (9), devices (10), Log out (existing) | Mixed |

### Recommended slices
- Slice A (no gates, ship first): Part 1 accordion without status or last sync; items 1, 2 and 3. Visible changes: banks accordion, editable answers, no misleading Save button, trust copy. Needs the one Plaid-area acknowledgement below because it re-renders financial account data (no logic or token change).
- Slice B (one approval bundle, one migration): display name and avatar color (6), time zone (7), terms date response field (4), download my data (5). One additive migration, two profile fields, one endpoint.
- Slice C (separate auth approval): last sign-in, password change, devices, sign out everywhere (8, 9, 10).
- Slice D (separate production-data approval): delete account (11).
- Not recommended: 12 to 15 until a feature uses them.

## Non-goals
- No Plaid code, token handling, or link flow changes; no unlink or reconnect built here.
- No email, SMS or notification is sent; no real legal text; no avatar upload; no third-party UI kit, dependency or env var.
- No collection of anything in the "Never collect" list.

## Acceptance criteria
1. Given accounts from two or more institutions, the Linked banks tab renders one `h3` per institution containing one `button` with `aria-expanded` and `aria-controls` pointing at a `role="region"` panel labelled by that button (Vitest, `getByRole`).
2. The collapsed row shows the bank name, "N accounts" (singular "1 account"), and the net balance defined above, using fake fixtures including a credit account, so the sign is checked (Vitest).
3. Enter and Space on a group button toggle it; two groups can be open at once; the first group is open on load; "Expand all" and "Collapse all" appear only with 3 or more banks and set every group (Vitest with `userEvent`).
4. The group button and the Expand all button have a visible focus style and a computed minimum height of 44px class (`min-h-11` or larger) (Vitest class assertion; manual 390px check).
5. A 90-character bank name and a 55-character account name truncate without breaking layout at 390px, and the full name is available through `title` and in the open panel (manual check plus a Vitest title assertion).
6. Loading shows skeleton rows with `role="status"` and an accessible name; error shows "We could not load your linked banks." with a working Retry; empty shows "No banks linked yet" copy with a Connect bank link to `/connect` (Vitest).
7. Applying an account-type filter updates visible accounts, the per-bank count and the net balance, and hides a bank with no match (Vitest).
8. No link status or last-sync text renders unless the accounts response includes that field; with the current response the footer shows only the read-only line (Vitest with fixtures).
9. No per-bank action buttons exist; "Link institution" remains the only action (Vitest).
10. General: profile answers are editable, "Not set" clears an answer through the existing `PUT /api/profile`, and a failed save shows an error without losing the user's edit (Vitest with mocked client).
11. The Save changes button is not in the DOM when the form is pristine, appears after any edit, and disappears after a successful save or Discard (Vitest). Demo account shows no editable controls and the read-only note.
12. Privacy and Security tabs show the "How we protect your data" and "What FinSight never asks for" copy; every claim in it is true against the code, verified by engineering in the PR description (manual review).
13. Every item marked GATE is absent from the build until the human approves it in writing; Slice A introduces no change under `backend/db/migrations/`, `backend/internal/auth`, `frontend/src/auth`, `package.json`, `go.mod`, env files or deploy config (`git diff --stat` check).
14. Light and dark both pass a manual contrast and focus pass on every new surface; no em-dashes; no `any`; all HTTP via `src/api/client.ts` (lint, `tsc -b`, `npm test`).
15. If any API field is added in a later slice, `backend/openapi.yaml` and `README.md` are updated in the same change.

## Risks
Human gates (nothing built without approval):
- Plaid and financial data gate: Part 1 changes how existing account data is displayed. No Plaid, token or sync code changes, but `CLAUDE.md` says code that reads financial data needs explicit approval. Needs a yes before Slice A. Exposing link status or last sync adds a backend field from `plaid_items` and is a separate approval.
- Migrations: items 6, 7, 8, 12, 13, 14, 15, 11 (`backend/db/migrations/`). Append-only, idempotent, additive; deletion is also a production-data gate.
- Auth code and token handling: items 8, 9, 10 (`backend/internal/auth`, `AuthContext`, refresh token revocation).
- New endpoints: download my data (5), delete (11), sessions (10).
- Dependencies, env vars, deploy config: none proposed. A mail provider would be required only if notifications were ever really sent; not in scope.
Other risks:
- A feature shown but not wired looks fake and harms trust more than omission; hence item 15 and the Later tags.
- Over-collection raises liability for no product gain; every field must have a stated use in the UI.
- Display name and avatar are free text and a palette: reject URLs and markup to avoid injection into the header.
- Net balance mixes asset and liability signs; wrong sign handling would misstate money, so criterion 2 tests it.
- The trust copy ("never sees your bank login") must stay accurate; engineering must verify before it ships.
- Terms and Privacy text remain placeholders; the demo banner stays.

## Open questions
1. Approve Slice A (including the Plaid-area acknowledgement for the accordion display change)?
2. Collapsed-row total: net balance (assets minus debts, recommended) or total of available cash only? Net is honest for a mixed bank; the label says "Net balance".
3. Is a link status or last-sync line wanted enough to approve a backend field from `plaid_items` (Plaid gate)? Without it the footer shows only the read-only line.
4. Default open state: first bank open (recommended) or all closed?
5. After Slice A, which of Slices B, C, D does the human want, in what order? Recommendation: B, then C, then D.
6. For engineering (researcher): does `PUT /api/profile` accept null or empty to clear a single profile answer, or only the personalization-off wipe? If not, item 1 needs a backend change. Also confirm the exact option labels in `profileLabels.ts` (the mockup uses example bucket labels).
7. Contact route for data requests until delete and export exist: a mailbox, or "not available in this demo"?
8. For engineering: confirm the statements in the trust copy against the code (session token in `sessionStorage`, Plaid read-only scope) before they appear on screen.
