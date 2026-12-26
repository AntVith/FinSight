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

## Engineering design

Line references are at base SHA f454116.

### Spec notes and corrections
- The exchange route is `POST /api/link/exchange` (`backend/api/http.go:95`), not `/api/plaid/exchange-token`. The link token route is `GET /api/link/token`.
- Open question 4, answered: insight history renders only inside `DashboardOverview` (`frontend/src/views/DashboardOverview.tsx:148`), and that view returns `OverviewEmptyState` when there are no transactions (`:98`). Slice B6 renders history in the empty branch too.
- Criterion 6 needs a frontend change: the Overview spending chart prefers the latest insight's `TopCategories` (`DashboardOverview.tsx:62-71`). Because insights are kept, the chart must derive from the ledger (current month, settled rows; all rows when the month is empty).
- "Nothing was removed" holds when the Plaid call fails. If Plaid removal succeeds and the database delete then fails, the connection is gone while the rows remain. The bank is marked `relink_required` and a retry completes the unlink. Product may want a second message for this rare case.
- "Leaves no extra connection behind" at the limit or on a duplicate means exchanging the public token and then calling `/item/remove`, since the Item already exists at Plaid when Link succeeds.

### Current state
| Area | Where |
| --- | --- |
| Routes (link, sync, items, accounts) | `backend/api/http.go:90-103` |
| Exchange handler: limit, exchange, save, account sync | `backend/api/http.go:256-343` |
| Sync handler: cooldown, loop over items, async insight | `backend/api/http.go:345-437` |
| Items response (`id`, `institution_name`, `linked_at`) | `backend/api/http.go:473-503` |
| Item repository, limit of 3 | `backend/db/repository/items.go:16-154` |
| Plaid wrapper, error classification | `backend/internal/plaid/plaid.go:37-138` |
| Account and transaction sync | `backend/internal/accounts/accounts.go:15`, `backend/internal/transactions/transactions.go:17` |
| Linked banks view (groups accounts by institution name) | `frontend/src/views/AccountBanks.tsx:18-26` |
| Plaid Link hook | `frontend/src/hooks/usePlaidLink.ts:17-77` |
| Update data error copy | `frontend/src/views/Dashboard.tsx:199-219` |
| Cascades: items to accounts and transactions | migrations `001`, `003` |

SDK check (`plaid-go/v20` v20.1.0, module cache): `NewItemRemoveRequest` and `PlaidApi.ItemRemove`; `NewItemGetRequest` and `PlaidApi.ItemGet`; `LinkTokenCreateRequest.SetAccessToken` (update mode, with `products` left unset); `Item.GetInstitutionId`, also reachable through `AccountsGetResponse.GetItem()`. `react-plaid-link` 4.1.1 supports update mode through the same `usePlaidLink({ token, onSuccess, onExit })` with an update mode token; `onExit` receives a `PlaidLinkError` or null.

### Architecture
- `internal/plaid`: add `RemoveItem`, `CreateUpdateLinkToken`, `GetItemError`, and an accounts fetch that also returns the institution id. `ErrorDetails` gains `ConnectionStatus()` and `IsAlreadyRemoved()`.
- `internal/banks` (new): domain logic for unlink, sync-all, reconnect and link admission. Unlink removal is exported for account deletion (`account-lifecycle.md`).
- `db/repository`: all item queries filter by both `id` and `user_id`. A listing function returns no tokens and performs no decryption.
- `api`: thin handlers in a new `backend/api/items_handlers.go`, inside the `BearerMiddleware` group.
- Frontend: `AccountBanks` joins `/api/items` with `/api/accounts` on `item_id` (not institution name).

Status mapping:
| Plaid `error_code` | Sync and reconnect status | On unlink |
| --- | --- | --- |
| `ITEM_LOGIN_REQUIRED` | `reconnect_required` | remove normally |
| `ITEM_NOT_FOUND`, `INVALID_ACCESS_TOKEN` | `relink_required` | treat as already removed |
| anything else, network error | unchanged, outcome `failed` | keep data, `502` |

```mermaid
sequenceDiagram
  participant UI
  participant API
  participant Banks as internal/banks
  participant Plaid
  participant DB
  UI->>API: DELETE /api/items/{id}
  API->>Banks: Unlink(userID, itemID)
  Banks->>DB: load item by id and user_id
  Banks->>Plaid: /item/remove
  alt removed or already gone
    Banks->>DB: DELETE item (cascades accounts, transactions)
    API-->>UI: 204
  else temporary failure
    API-->>UI: 502 bank_unavailable
  end
```

### API contract
All routes require a bearer token. Errors are `{"error": string, "code": string}`. Item routes answer `404 not_found` for an id that is missing or owned by someone else, and `403 demo_read_only` for the demo account.

| Method and path | Request | Success | Errors |
| --- | --- | --- | --- |
| `GET /api/items` | none | `200 [{id, institution_name, linked_at, status}]`, status `ok`, `reconnect_required`, `relink_required` | `401`, `500` |
| `DELETE /api/items/{id}` | none | `204` | `400` bad id, `401`, `403`, `404`, `502 bank_unavailable`, `500` |
| `POST /api/items/{id}/link-token` | none | `200 {link_token}` | `403`, `404`, `409 relink_required`, `429`, `502` |
| `POST /api/items/{id}/reconnected` | none | `200 {status: "ok", updated: bool}` | `403`, `404`, `409 reconnect_required` or `relink_required`, `429`, `502` |
| `POST /api/transactions/sync` | none | `202 {status, results: [{item_id, institution_name, outcome}]}`, outcome `updated`, `reconnect_required`, `relink_required`, `failed` | `400` no banks, `409 reconnect_required` with `results` (none updated, at least one needs sign-in), `429`, `500` with `results` (all temporary) |
| `GET /api/link/token` | none | `200 {link_token}` | adds `409 link_limit_reached` |
| `POST /api/link/exchange` | `{public_token, institution_name}` | `200 {status}` | `409 already_linked` with `institution_name`, `409 link_limit_reached`, `403`, `429`, `502` |

- The sync cooldown is consumed only when at least one bank updates. `reconnected` updates its one bank regardless of the cooldown, under its own per-user limiter (proposed 10 per hour, shared with `link-token`).
- `reconnected` does not trust the client: it confirms through `/item/get` that the Item has no error, clears the status, then syncs. `updated: false` drives "reconnected, but we could not update it yet". Insight regeneration runs in the background as sync does today.
- The `public_token` returned by update mode is discarded and never exchanged.

### Data model and migration
Migration `backend/db/migrations/008_item_status.sql`:

```sql
ALTER TABLE finsight.items
    ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT 'ok'
        CHECK (status IN ('ok', 'reconnect_required', 'relink_required'));

ALTER TABLE finsight.items
    ADD COLUMN IF NOT EXISTS institution_id text;
```

Existing rows start `ok` and get their real status at the next update. `institution_id` is filled for new links and backfilled during sync; until then duplicate detection falls back to a case-insensitive institution name match. No unique index, so a second login at one institution stays possible.

Duplicate rule: same institution, and at least one new account matches an existing one on non-empty mask, type and subtype. The duplicate check runs before the limit check.

### Edge cases and failure ordering
- Unlink: Plaid first, database second. A client disconnect must not abort the pair (`context.WithoutCancel` plus a timeout). A repeat request after success answers `404`; the UI treats that as already unlinked and reloads.
- Unlink during an update: foreign keys reject late writes for the removed item; that bank is dropped from the results without failing the others.
- A stored token that cannot be read gives outcome `failed` for that bank only; listing still works.
- Exchange: exchange, fetch accounts, decide, then save. Any rejection or failure after the exchange calls `/item/remove` on the new Item. The limit of 3 is enforced atomically in the insert transaction (lock the user row, count, insert).
- Reconnect keeps the same item row, cursor and account ids, so upserts on `plaid_transaction_id` add no duplicates.
- Last bank unlinked: insights and history stay readable; budgets are untouched.

### Security and logging requirements
- Every item lookup, update and delete is scoped by the authenticated `user_id`.
- The demo account is refused server-side on unlink, link token, reconnect and linking, through one shared helper (`rejectDemoUser` in `backend/api/demo_policy.go`).
- Access tokens stay encrypted at rest, are decrypted only for the Plaid call, and never appear in responses or logs.
- Logs carry the database item id, the outcome and `plaid.DescribeError` output only; no tokens, account names, masks or transaction data.
- Tests use `internal/plaid/plaidtest` and fake data only.

### Implementation slices
Every slice that changes a route updates `backend/openapi.yaml`. Paths below are relative to the repo root.

| Slice | Size | Criteria | Depends on | Gates |
| --- | --- | --- | --- | --- |
| B1 status storage and listing | M | 1, 10 | none | migration, financial data, Plaid |
| B2 unlink | M | 4, 5, 7, 8, 9, 19 | B1 | Plaid, financial data deletion, production data |
| B3 per-bank update | M | 10, 11, 12 | B1 | Plaid, financial data |
| B4 reconnect API | M | 9, 13, 15, 19 | B1, B3 | Plaid, token handling |
| B5 duplicates and limit | M | 16, 17, 18 | B1 | Plaid, financial data |
| B6 Linked banks and unlink UI | M | 1-6, 19, 20 | B1, B2, P0 (`ConfirmDialog`) | Plaid flows, financial data |
| B7 reconnect UI and notices | M | 10-15, 20 | B3, B4, B6 | Plaid flows, `usePlaidLink` |
| B8 Connect messages | S | 16, 18 | B5, B6 | Plaid flows, `usePlaidLink` |

- **B1** Files: `backend/db/migrations/008_item_status.sql`, `backend/db/repository/items.go`, `backend/api/http.go` (move `getItemsHandler`), `backend/api/items_handlers.go`, `backend/openapi.yaml`, `README.md`. Tests: `items_test.go` (scoping, default status, no decryption in listing), handler test for the response shape, migration applied twice in the database-backed test.
- **B2** Files: `backend/internal/plaid/plaid.go`, `backend/internal/banks/unlink.go`, `backend/db/repository/items.go`, `backend/api/{items_handlers.go,demo_policy.go,http.go}`, `openapi.yaml`. Tests: fake Plaid for success, already gone, temporary failure; other user `404`; demo `403`; database-backed cascade leaving other banks and insights unchanged.
- **B3** Files: `backend/internal/banks/sync.go`, `backend/internal/plaid/plaid.go`, `backend/db/repository/items.go`, `backend/api/http.go`, `openapi.yaml`. Tests: A, B, C with B failing; all needing sign-in (`409`, cooldown free); all temporary; status set and cleared; unreadable token isolated.
- **B4** Files: `backend/internal/plaid/plaid.go`, `backend/internal/banks/reconnect.go`, `backend/api/{items_handlers.go,http.go}`, `openapi.yaml`. Tests: update token request carries the access token and no products; repaired, still broken, sync failed after repair; `404`, `403`, `429`; no duplicate transactions.
- **B5** Files: `backend/internal/banks/link.go`, `backend/internal/plaid/plaid.go`, `backend/db/repository/{items.go,accounts.go}`, `backend/api/http.go`, `openapi.yaml`, `backend/cmd/seeddemo/main.go` if the save signature changes. Tests: duplicate, second login, limit, concurrent saves, `/item/remove` called on every rejection.
- **B6** Files: `frontend/src/views/{AccountBanks.tsx,DashboardOverview.tsx}`, `frontend/src/components/LinkedBankSection/LinkedBankSection.tsx`, `frontend/src/components/OverviewEmptyState/OverviewEmptyState.tsx` (if history is slotted there), `frontend/src/hooks/useLinkedBanks.ts`, `frontend/src/api/client.ts`, `frontend/src/types/index.ts`, `frontend/src/utils/spendingFromTransactions.ts`. Tests: list with an accountless bank, dialog copy, last-bank line, success and failure, demo view, history with an empty ledger, chart ignores removed bank totals.
- **B7** Files: `frontend/src/hooks/usePlaidLink.ts` (add `usePlaidReconnect`; one instance mounted at a time), `LinkedBankSection.tsx`, `views/{AccountBanks.tsx,Dashboard.tsx}`, `components/SyncNotice/SyncNotice.tsx`, `api/client.ts`, `types/index.ts`. Tests: success, exit, failure, partial update; each notice variant; no reconnect button for `relink_required`.
- **B8** Files: `frontend/src/hooks/usePlaidLink.ts` (surface error codes), `components/LinkButton/LinkButton.tsx`, `views/Connect.tsx`. Tests: limit shown before Link opens; already linked message and link.

B2 to B5 share `http.go`, `plaid.go` and `items.go`, so build them in sequence. P0 and B1 can run in parallel.

### Rollout
- Migration is additive and applied at boot; an older binary keeps working against it.
- The sync response only gains fields and keeps `409 reconnect_required`, so backend and frontend can deploy in either order for existing screens.
- Verify in Plaid sandbox only; a sign-in failure can be forced with `/sandbox/item/reset_login`. No new env vars or dependencies.

### Open questions (designed to product's proposed default)
1. Duplicate rule blocks on matching accounts, with no "Link anyway".
2. Migration 008 needs human approval.
3. No "Delete past insights" action.
4. Is treating `INVALID_ACCESS_TOKEN` as already removed acceptable? It can also indicate mismatched Plaid environment credentials.
5. `reconnected` updates one bank synchronously (25 second timeout) so it can report the outcome, as the current update does; it may exceed the one second guideline in `CLAUDE.md`.
