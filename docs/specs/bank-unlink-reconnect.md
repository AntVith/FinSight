# Spec: Unlink and reconnect banks

- Slug: bank-unlink-reconnect
- Status: draft
- Branch: agent/feature-backlog-specs, base SHA f454116
- Builds on: `account-settings.md` (unlink listed as later), `account-polish.md` (no per-bank actions yet)

## Problem
A linked bank cannot be removed or repaired. When an update fails, the dashboard says to use Connect bank, which adds a second connection and leaves the failing one in place. One failing bank stops the update for every bank after it, and each connection counts toward the limit of 3.

## User value
- Users stay in control of which banks FinSight holds data for, and can remove one at any time.
- A bank that needs a new sign-in can be repaired in place, keeping its history.
- Healthy banks keep updating while another one needs attention.

## Scope
- Unlink one bank from Account > Linked banks. The connection is removed at Plaid, and that bank's accounts and transactions are deleted from FinSight.
- Past AI insights are kept (final product decision).
- Reconnect a bank through Plaid Link update mode.
- Per-bank update results, so one failing bank does not block the others.
- Protection against linking the same accounts twice.
- A dashboard notice that points to the bank that needs attention.

## UX details

### Entry points
- Account > Linked banks (`/account/banks`): each bank heading has its actions.
- Dashboard: the reconnect notice links to `/account/banks`.
- Connect bank (`/connect`): duplicate and limit messages.

### Linked banks tab
- Every linked bank is listed, including one with no accounts yet, with its name and "Linked {date}".
- A healthy bank shows one action, "Unlink".
- A bank that needs attention shows a badge "Needs reconnect" (text, not color alone), the line "{Bank} needs you to sign in again. Balances and transactions may be out of date.", and the actions "Reconnect" and "Unlink".
- If the connection cannot be repaired, the line reads "This connection can no longer be repaired. Unlink it, then connect the bank again." and only "Unlink" is offered.
- The account type filter does not hide a bank's actions while the bank is shown. With no filter active, every bank is shown.
- Loading and error states keep today's copy: "Loading your banks…", "We could not load your linked banks.", "Retry". The empty state keeps "No banks linked yet" and "Connect bank".

### Unlink confirmation dialog
- Title: "Unlink {Bank}?"
- Body: "This removes the connection and deletes this bank's accounts and transactions from FinSight. Spending totals, charts and budgets will update to match. This cannot be undone."
- Second paragraph: "Your past AI insights are kept. They may still mention spending from this bank. New insights use only the banks you still have linked."
- Extra line when it is the last bank: "This is your only linked bank, so your dashboard will be empty until you connect another."
- Buttons: "Cancel" (default focus) and "Unlink bank" (destructive style).
- While working: the button reads "Unlinking…", both buttons are disabled, and Escape does nothing.
- Success: the dialog closes, the bank disappears, and a status line reads "{Bank} was unlinked. Your past AI insights were kept."
- Failure: the dialog stays open with "We could not unlink this bank. Nothing was removed. Try again."
- The dialog traps focus and returns it on close.

### Reconnect
- "Reconnect" opens Plaid Link in update mode for that bank only. The button reads "Opening Plaid…" while preparing.
- On success: the badge clears, that bank updates, and the status line reads "{Bank} is reconnected."
- If the user closes Plaid Link, nothing changes and no error is shown.
- On failure: "We could not reconnect {Bank}. Try again."
- Reconnected but the update failed: "{Bank} is reconnected, but we could not update it yet. Try Update data later."

### Dashboard after Update data
- All banks updated: no change from today.
- Some banks need reconnect: updated data is shown, plus the notice "Some banks were updated. {Bank} needs you to sign in again." with the link "Fix in Linked banks". With two or more: "Some banks were updated. {n} banks need you to sign in again."
- All banks need reconnect: "Your bank needs you to sign in again before we can update." with "Fix in Linked banks".
- Temporary failure for some banks: "Some banks were updated. We could not reach {Bank}. Try again later."
- Temporary failure for all banks: "Update failed. Try again later."
- The text "try reconnecting via Connect bank" is removed.
- The cooldown message is unchanged.

### Connecting a bank that is already linked
- Accounts already linked (same institution and at least one matching account: last digits, type and subtype): nothing is added. Message: "You already linked {Bank}. No duplicate was added." with the link "Go to Linked banks".
- Same institution with entirely different accounts (for example a second login): the new connection is added.
- At the limit of 3: "You can link up to 3 banks. Unlink one to add another." with the link "Go to Linked banks". This is shown before Plaid Link opens.

### Demo account
- The bank list is visible. Unlink and Reconnect are not shown. A note reads "The demo account is read-only."
- The server rejects unlink and reconnect requests from the demo account.

## Proposed API behavior (user point of view)
Names are proposals; engineering decides the final shapes and updates `backend/openapi.yaml`.

| Request | Behavior |
| --- | --- |
| `GET /api/items` | Lists the caller's banks with id, institution name, linked date, and connection status (`ok`, `reconnect_required`, `relink_required`). |
| `DELETE /api/items/{id}` | Removes the connection at Plaid, then deletes the bank's data. `204` on success. `404` for a bank that is not the caller's. `403` for the demo account. A temporary Plaid failure returns an error and removes nothing. If Plaid reports the connection is already gone, the unlink completes. |
| `POST /api/items/{id}/link-token` | Returns an update mode link token for the caller's bank. `404` and `403` as above. |
| `POST /api/items/{id}/reconnected` | Confirms the repair, clears the status and updates that bank, even during the general update cooldown. |
| `POST /api/transactions/sync` | Tries every bank. Reports a result per bank. Succeeds if at least one bank updated. Returns `409 reconnect_required` when none updated and at least one needs reconnect. |
| `POST /api/plaid/exchange-token` | Returns `409` with a distinct code for "already linked" and for "limit reached", and leaves no extra connection behind at Plaid. |

## Non-goals
- No renaming banks, hiding single accounts, or unlinking a single account within a bank.
- No export or archive of an unlinked bank's data, and no undo.
- No change to past insight text or history.
- No Plaid webhooks, scheduled updates, or emails about broken connections.
- No change to the limit of 3 banks.

## Acceptance criteria
1. Given a user with two banks, when they open Linked banks, then both are listed with an "Unlink" action, including a bank that has no accounts.
2. Given a user clicks "Unlink", when the dialog opens, then it shows the title, the deletion text and the kept insights text above, and nothing is removed until "Unlink bank" is pressed.
3. Given the dialog for the user's only bank, when it opens, then the empty dashboard line is shown, and it is not shown when other banks remain.
4. Given the user confirms, when the request succeeds, then the connection is removed at Plaid, the bank's accounts and transactions are deleted, the other banks' data is unchanged, and the success status line appears (Go test with a fake Plaid server, plus Vitest).
5. Given past insights exist, when a bank is unlinked, then insight history returns the same entries with the same content.
6. Given a bank was unlinked, when the user opens Overview, Transactions and Budgets, then totals exclude its transactions and budgets themselves are unchanged.
7. Given Plaid is temporarily unavailable, when the user confirms unlink, then no data is deleted and the failure message is shown.
8. Given Plaid reports the connection no longer exists, when the user confirms unlink, then the bank and its data are removed.
9. Given a bank id that belongs to another user, when unlink or reconnect is requested, then the server answers `404` and changes nothing.
10. Given an update finds a bank needing sign-in, when the user reloads or returns later, then Linked banks still shows "Needs reconnect" for that bank only.
11. Given banks A, B and C where B fails, when the user presses "Update data", then A and C update and the notice names B.
12. Given every bank needs sign-in, when the user presses "Update data", then the all-banks notice and the "Fix in Linked banks" link appear, and the update cooldown is not consumed.
13. Given a bank needs reconnect, when the user completes Plaid update mode, then the same bank entry remains, its earlier transactions are kept without duplicates, the badge clears, and the number of linked banks is unchanged.
14. Given the user closes Plaid Link during reconnect, when the dialog closes, then the status is unchanged and no error appears.
15. Given a connection that update mode cannot repair, when Linked banks renders, then "Reconnect" is not offered and the unlink guidance is shown.
16. Given a bank is already linked, when the user links the same accounts again, then no bank, account or transaction is added and the "already linked" message is shown.
17. Given a user with a login at an institution, when they link a different login with entirely different accounts at the same institution and are under the limit, then it is added.
18. Given 3 linked banks, when the user opens Connect bank, then the limit message is shown; after one unlink they can link again.
19. Given the demo account, when Linked banks renders, then there is no Unlink or Reconnect action, and the server rejects both requests with `403`.
20. Given the new controls, when used by keyboard at 390px in light and dark themes, then all actions are reachable, focus is visible, and the dialog traps and restores focus.

## Risks
Human gates (approval required before implementation):
- Plaid integration and bank-linking flows: connection removal, update mode, duplicate handling, and a surgical change to `usePlaidLink`.
- Financial data handling: permanent deletion of accounts and transactions, and changes to how updates read and store data.
- Database migration: showing "Needs reconnect" after a reload most likely needs a stored status on linked banks. Reliable duplicate detection may also need the Plaid institution identifier stored. Both are schema changes.
- Production data: unlink deletes real rows in the live (sandbox) database.
- Auth code, dependencies, env vars, deploy config: none expected.

Other risks:
- Kept insights can mention a bank the user removed. The dialog says so before the user confirms.
- A matching rule that is too strict blocks a legitimate second login; too loose allows duplicates.
- Plaid sandbox must be used to reproduce a sign-in failure in tests; no real data.

## Open questions
1. Duplicate rule: is blocking on matching accounts (proposed) right, or should the user be offered "Link anyway"?
2. May engineering add a migration for connection status (and institution identifier)? Without it, the badge lasts only for the current page session.
3. Should "Delete past insights" be offered anywhere as a separate, opt-in action? Proposed: not now; the decision to keep insights on unlink stands.
4. For engineering (researcher): where is insight history shown, and does it remain reachable when no bank is linked? Kept insights should stay viewable in that state.
