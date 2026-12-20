# Spec: Account settings area

- Slug: account-settings
- Status: draft
- Branch: agent/account-settings, base SHA cb9895cd222d571237a6713ab7694b71ee74d1f4
- Builds on: `signup-profile.md` (consent and profile fields already exist; that spec deferred the settings page and the terms pages)

## Problem
The user icon opens a dropdown with only an email and "Log out". Linked bank accounts sit in the main dashboard sub-nav (`/dashboard/accounts`), the theme toggle lives in the navbar, and users cannot see or change their name, consents, or profile answers after signup. Register step 2 shows two consent checkboxes (personalization, marketing) that add friction, and "Terms of Service" and "privacy policy" are plain text with no pages behind them.

## User value
- One predictable place for everything about "me": profile, linked banks, appearance, privacy.
- A shorter signup (account step plus date of birth, terms only).
- Dashboard nav focused on analysis (Overview, Transactions, Budgets, Learn).
- Readable terms and privacy pages that state plainly what this sandbox does and does not do.

## Current state (from code)
- `AccountMenu` (components/AccountMenu): button with menu containing email and Log out.
- Route `/dashboard/accounts` renders `DashboardAccounts`; nav entry in `Navbar.tsx` line 90 and `DashboardSubNav`.
- `ThemeContext` exposes `isDark` and `toggleDark`; toggle rendered in `Navbar.tsx`, `Dashboard.tsx`, `DashboardSubNav`, `MobileNavSheet`.
- Consents that exist today: `age_consent_personalization` and `marketing_consent` (booleans on `finsight.users`, default false), plus `terms_accepted`, `terms_accepted_version`, `terms_accepted_at`. `GET` and `PUT /api/profile` already read and write both consents, profile answers, names, and withdraw clears answers.
- No account delete, data export, password change, or session management endpoints exist.

## Scope

### Information architecture
Route `/account` (protected), tabs as nested routes with deep links. Clicking the user icon goes to `/account` (the dropdown is replaced; see UX notes for the small menu decision). Default tab is General.

| Tab | Route | v1 content |
| --- | --- | --- |
| General | `/account` | Read-only email; editable first and last name; phone (optional, unverified helper copy as at signup); age bracket display (never raw DOB); optional profile answers (employment status, income range, goals, how heard) shown only while personalization is on; Save with loading, success, error states. |
| Linked banks | `/account/banks` | The current `DashboardAccounts` content moved here unchanged in behavior (institution, account list, balances, last sync), plus the existing "Connect a bank" entry that routes to `/connect`. |
| Appearance | `/account/appearance` | Theme control: Light, Dark (v1). "System" option is optional; see Open questions. |
| Privacy and consents | `/account/privacy` | Toggles for personalization and marketing (see Consents), each with one plain sentence of what it does; terms acceptance (version and date, read-only) with links to Terms and Privacy pages. |
| Security | `/account/security` | v1: "Log out" button only, and a note that sign-out-everywhere and password change are coming. Hidden or disabled items are not shown as dead buttons. |

Dashboard disposition: remove "Accounts" from the dashboard sub-nav, mobile nav sheet, and Navbar link list. The net worth card (if any) and per-account filters in Overview and Transactions stay where they are; only the dedicated accounts list view moves. Remove the theme toggle from navbar, dashboard, sub-nav, and mobile sheet; the Appearance tab is the single control. `ThemeContext` itself is unchanged (persistence behavior stays).

Redirect: `/dashboard/accounts` redirects (replace) to `/account/banks`.

### Signup change
- Register keeps the Terms of service checkbox (required). Label links to `/terms` and `/privacy`.
- The personalization and marketing checkboxes are removed from Register step 2; signup sends consent values per the decision in Open question 1.
- Date of birth (18+) and optional phone remain as today.

### Terms of service and Privacy policy pages
- Public routes `/terms` and `/privacy`, reachable without login, linked from Register, the landing footer if one exists, and the Privacy tab.
- Content is written as honest placeholder text by the product and engineering agents, not legal advice, headed by a visible banner: "FinSight is a demo. These terms are a plain-language draft, not legal advice, and no real money or real bank data is involved." Each page carries a version string and "Last updated" date. The version string is what `terms_accepted_version` stores.
- Topics: what the app is (sandbox, Plaid sandbox data only); no real PII should be entered; what is stored (email, names, optional phone, DOB-derived age, profile answers, consents); AI insights processed by Claude on fake data; no marketing is sent today; how to turn consents off; deletion is not yet self-serve (contact route is an open question); no warranty.
- A real legal review is required before any non-sandbox use. This is stated on the page and in Risks.

### Consents
- Two toggles in v1: "Personalized insights" (existing `age_consent_personalization`) and "Product emails" (existing `marketing_consent`). Both use the existing `PUT /api/profile`; no new endpoint is needed for the toggles.
- Turning personalization off clears stored profile answers (existing backend behavior). The UI must warn before this: "Turning this off deletes your saved profile answers."
- Changes save immediately with optimistic UI and rollback plus an error message on failure.
- Existing users are not silently flipped to on. Defaults apply only at new registration.

### Phasing
- v1 (this spec): `/account` shell with the five tabs above; moves (accounts, theme); signup consent removal; terms and privacy pages; consent toggles; name and phone edit; redirect.
- v1.1 follow-up: password change (auth gate), sign out of all sessions (auth gate, needs refresh token revocation), export my data (JSON download of profile and consents; not transactions), delete account (migration or cascade review, human gate), notification preferences (only when something is actually sent), "System" theme.
- Later: unlink a single bank from the Linked banks tab (Plaid gate), 2FA via authenticator app, email change with verification.

## Non-goals
- No new profile data collection beyond what exists (no SSN, address, ID, exact income).
- No Plaid code or bank-linking behavior changes; Linked banks reuses the existing view and existing `GET /api/accounts`.
- No password reset, email change, 2FA, or SMS.
- No sending of any email or notification.
- No real legal text, no cookie banner, no analytics tool.
- No new UI kit or state library (CLAUDE.md rules apply).

## UX notes
- Desktop: left vertical rail (about 220px) listing tabs with the active tab highlighted, content on the right. Tabs are links (`NavLink`) so browser back and deep links work; `aria-current="page"` on the active tab.
- Mobile (below `md`): rail becomes a stacked list of tabs on `/account`; choosing a tab opens its page with a "Back to account" link at the top. Touch targets at least 44px.
- Header of the page shows the user's name and email; heading hierarchy is one `h1` ("Account") and `h2` per tab.
- Loading: skeleton or "Loading your profile…" text per tab that fetches. Error: inline message with a Retry button. Empty: Linked banks with no banks shows "No banks linked yet" and a Connect button.
- Demo account: it can view all tabs, but profile edits and consent changes are disabled with the note "The demo account is read-only." (the modal already skips demo; same guard principle). Confirmed behavior is an open question for engineering.
- Dropdown: replace the dropdown with a direct link to `/account`. Log out moves to the Security tab and stays reachable from the navbar via a visible "Log out" item; recommendation is to keep a minimal menu with "Account" and "Log out" so logging out remains one click. The icon gets `aria-label="Account"` if it becomes a plain link, or stays "Account menu" if the menu remains.
- Copy: sentence case, plain, no em-dashes.
- Unsaved edits: General tab warns on leaving only if the form is dirty (simple confirm is acceptable).

## Acceptance criteria
Each must be testable by a command, a test, or a concrete manual check.
1. Given a signed-in user, when they activate the user icon, then they reach `/account` (General) or, if the minimal menu is kept, a menu item "Account" navigates there (Vitest on `Navbar` and `AccountMenu`).
2. `/account` and each of `/account/banks`, `/account/appearance`, `/account/privacy`, `/account/security` render the matching tab content when loaded directly, and unauthenticated visitors are redirected to login using the existing route boundary (Vitest).
3. The active tab has `aria-current="page"`; tabs are keyboard reachable; on a narrow viewport the tab list renders stacked with a back link on tab pages (Vitest with class or role assertions; manual check at 375px).
4. Visiting `/dashboard/accounts` redirects to `/account/banks` (Vitest with `MemoryRouter`).
5. The dashboard sub-nav, mobile nav sheet, and Navbar no longer contain an "Accounts" link or a theme toggle; existing tests are updated accordingly (Vitest).
6. The Linked banks tab shows the same accounts data as before, with loading, error, and empty states ("No banks linked yet" with a Connect action), using fake account fixtures (Vitest).
7. The Appearance tab toggles Light and Dark through `ThemeContext`, the choice persists across reload exactly as before, and no other component renders a theme toggle (Vitest).
8. The General tab loads from `GET /api/profile`, displays email read-only, never shows or requests a raw date of birth, saves name and phone through `PUT /api/profile` with loading, success, and error states, and shows an invalid phone message for a bad number (Vitest with mocked client).
9. Register shows only one consent control, the Terms of service checkbox; no personalization or marketing control exists; submitting without terms shows the existing error; the terms label links to `/terms` and `/privacy` (Vitest).
10. Register sends consent values equal to the confirmed decision (Open question 1) in the request body; a Go test confirms the register handler stores them and records `terms_accepted_version` and `terms_accepted_at`.
11. The Privacy tab shows both toggles reflecting `GET /api/profile`; flipping one calls `PUT /api/profile` with only that flag, rolls back and shows an error if the call fails, and shows the deletion warning before turning personalization off (Vitest).
12. After personalization is turned off, a profile re-fetch returns empty answers (existing Go test is kept; add one if absent). Existing users' stored consent values are unchanged by deployment (Go test or migration review; no data-changing statement in any migration).
13. `/terms` and `/privacy` are reachable logged out, show the demo-not-legal-advice banner, a version string, and a last-updated date, and the version string equals what the register request sends as the accepted terms version (Vitest).
14. The demo session cannot save profile or consent changes from the account pages, and no profile write request is made for it (Vitest).
15. `backend/openapi.yaml` is updated only for routes or fields that change; if none change, the spec's PR states so. `README.md` updated if routes in user-facing docs change.
16. `cd frontend && npm run lint && npx tsc -b && npm test` pass; `cd backend && go build ./... && go vet ./... && gofmt -l . && go test ./...` pass; coverage in touched areas does not drop; no `fetch`, no second axios instance, no tokens in `localStorage`, no em-dashes, no `any`.

## QA expectations
- Fake data only (names like "Test User", emails at example.com, fake account fixtures); no real Plaid tokens or financial data in tests, ledger entries, or the PR.
- Vitest: one test file per new view or component (AccountLayout, each tab, Terms, Privacy); update Navbar, DashboardSubNav, MobileNavSheet, Dashboard, ThemeContext, and Register tests for removed controls and links.
- Go: register consent handling and terms version storage; profile consent round trip; no sensitive fields in logs for the new flows.
- Manual: tab deep links, refresh on each tab, back button, 375px layout, dark mode on every tab, keyboard-only pass, logout still reachable in two actions or fewer, old `/dashboard/accounts` bookmark.
- Regression: dashboard Overview and Transactions still filter by account; Connect flow still returns to a sensible route (decide target in Open question 5).

## Risks
Human gates:
- Possible DB migration: none expected in v1, because consent, terms version, and profile columns already exist. If a terms-version constant needs storage changes, or if notification prefs, export, or delete are pulled in, a migration in `backend/db/migrations/` needs approval first. Delete account is a migration and production data gate.
- Auth code: v1.1 password change and sign out everywhere touch `backend/internal/auth`, `AuthContext`, and token handling (human gate). v1 should not: Log out uses the existing function. If the register handler default for consents changes, that touches the auth handler (`backend/api/auth_handlers.go`) and needs approval.
- Plaid and financial data gate: the Linked banks tab reads financial account data via the existing view. v1 should move the view with no behavior change; any change to `usePlaid` link flows, token handling, or a new unlink feature requires explicit human approval. Connect route return target changes touch the bank-linking flow and should be confirmed.
- Env vars, dependencies, deploy config: none expected. Deleting more than 5 files is not expected; accounts view moves and nav edits only. If a router or form dependency is proposed, stop and ask.
- `openapi.yaml` and `README.md` must be updated if any contract changes.
Other risks:
- Default-on consent is legally a grey area. Under GDPR, ePrivacy, and CASL, consent must be freely given, specific, and an affirmative act; pre-ticked or silently defaulted boxes do not count, and CCPA is opt-out for sale or sharing but still requires clear notice. Marketing email consent defaulted on is the weakest case. FinSight sends no marketing and holds only fake data, so exposure today is low, but the pattern would be wrong if the app ever went real.
- Existing users have stored consent values; silently changing them would be a worse violation than the new default.
- Removing the signup consents means personalization answers on the Finish your profile modal (which requires personalization consent) must still work; the modal's consent checkbox becomes redundant when consent is already on and needs a follow-up change in `FinishProfileModal`.
- Terms and privacy text are placeholders; the banner must stay until a lawyer reviews real text.
- Moving the nav entry breaks bookmarks unless the redirect lands.
- Theme toggle removal from many places means several existing tests change; keep that in one commit.

## Open questions
1. Consent defaults at signup. Human wants personalization and marketing default ON and removed from the form. My recommendation, disagreeing in part: default personalization ON (it is how the product delivers insights, disclosed in Terms and Privacy and visible in settings), but default marketing OFF, because FinSight sends no marketing anyway and ON-by-default marketing is the clearest compliance miss for no benefit. If the human still wants both ON, accept it for the sandbox, record that decision in the spec, and keep the legal banner. Decision needed.
2. Existing users: leave current consent values as is (recommended) or reset them? Recommend leave.
3. Terms and privacy text: recommend short placeholder text drafted by the agents with the demo banner and version `2026-12-v1`, later replaced by reviewed text. Confirm, and name the contact route for data requests (a mailbox, or "not available in this demo").
4. Dropdown: replace outright with a link to `/account` (the human's request) or keep a two-item menu (Account, Log out)? Recommend the two-item menu so logout stays one click away; the icon then still opens the Account page via the first item. Confirm.
5. After connecting a bank, where should the user land: `/account/banks` (recommended) or the dashboard? This touches the Connect flow, a Plaid gate.
6. Theme: add a "System" option in v1 or keep Light and Dark only? Recommend Light and Dark only in v1.
7. Which v1.1 items does the human want next, in order? Recommend export my data, then password change and sign out everywhere (both auth gates), then delete account.
8. For engineering (researcher): confirm the `/accounts` data hook and Connect route targets, where the net worth card currently renders, and which profile fields `PUT /api/profile` accepts for first name, last name, and phone (the spec assumes it supports them; if not, a backend change and openapi update are needed).
