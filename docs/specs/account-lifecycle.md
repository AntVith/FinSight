# Spec: Change password, sign out everywhere, delete account

- Slug: account-lifecycle
- Status: draft
- Branch: agent/feature-backlog-specs, base SHA f454116
- Builds on: `account-settings.md` (v1.1 follow-ups), `account-polish.md` (slices C and D)

## Problem
Users can create an account and sign out, but cannot change their password, end sessions on other devices, or delete their account. The Security tab says these are not available yet.

## User value
- Users can manage their own credentials and sessions.
- Users can leave, and take all their data with them.

## Scope
- Change password, with the current password required.
- Sign out of all devices.
- Delete account and all of its data, including removing each bank connection at Plaid.
- The shared demo account is refused by the server for all three.
- Update the in-app terms and privacy wording about data requests, with a new version string, so it matches what users can now do.

## UX details

### Entry points
- Account > Security (`/account/security`): "Password" section, "Sessions" section, then the existing "Log out".
- Account > Privacy (`/account/privacy`): "Delete account" section at the bottom.
- The line "Password change and signing out of all devices are not available yet." is removed.

### Change password
- Fields: "Current password", "New password", "Confirm new password". Helper: "Use at least 10 characters."
- Button: "Change password". Disabled until all three are filled. While working: "Changing password…".
- Field errors: "Enter your current password.", "Your current password is not correct.", "Use at least 10 characters.", "Passwords do not match.", "Choose a password different from your current one."
- General error: "We could not change your password. Try again." Too many attempts: "Too many attempts. Try again in a few minutes."
- Success: fields clear and a status line reads "Password changed. Other devices will be signed out within 15 minutes."
- No confirmation dialog.

### Sign out of all devices
- Section text: "Ends your session on every device, including this one."
- Button: "Sign out of all devices".
- Dialog title: "Sign out of all devices?" Body: "You will need to sign in again. Other devices may stay signed in for up to 15 minutes." Buttons: "Cancel" (default focus), "Sign out everywhere". While working: "Signing out…".
- Success: this device goes to `/login` with "You have signed out of all devices."
- Failure: "We could not sign you out of all devices. Try again." The user stays signed in.

### Delete account
- Section text: "Permanently delete your account and all of its data."
- Button: "Delete account" (destructive style).
- Dialog title: "Delete your account?"
- Body: "This permanently deletes your profile, linked bank connections, accounts, transactions, budgets, AI insights and Learn progress. It cannot be undone."
- Fields: "Password" and "Type DELETE to confirm".
- Buttons: "Cancel" (default focus), "Delete my account", disabled until the password is filled and the text is exactly DELETE.
- While working: "Deleting your account…". The dialog cannot be dismissed.
- Errors: "Your password is not correct."; "We could not remove one of your bank connections, so your account was not deleted. Try again."; "We could not delete your account. Try again."
- Success: the session is cleared and the user lands on `/` with "Your account and data have been deleted." The message is shown once.

### What happens to open sessions
| Action | This device | Other devices and tabs |
| --- | --- | --- |
| Change password | Stays signed in | Cannot renew their session; signed out within 15 minutes |
| Sign out of all devices | Signed out at once | Cannot renew their session; signed out within 15 minutes |
| Delete account | Signed out at once | Every request is refused from the moment of deletion; they land on the sign in page |

### Demo account
- Security and Privacy tabs show the three sections with controls disabled and the note "The demo account is read-only."
- The server rejects all three requests from the demo account, whatever the client sends.

## Proposed API behavior (user point of view)
Names are proposals; engineering decides the final shapes and updates `backend/openapi.yaml`.

| Request | Behavior |
| --- | --- |
| `PUT /api/account/password` with current and new password | On success the old password stops working, other sessions are ended, and the caller receives a fresh session. A wrong current password is a form error (not a `401`, so the app does not treat it as an expired session). Repeated attempts are limited. |
| `POST /api/auth/logout-all` | Ends every session for the caller. `204`. |
| `DELETE /api/account` with password | Removes every bank connection at Plaid, then deletes the account and all its data. `204`. A wrong password is a form error. If a connection cannot be removed for a temporary reason, the account is kept. A connection Plaid reports as already gone does not block deletion. |

All three answer `403` for the demo account and require a signed in user.

## Non-goals
- No password reset by email and no "Forgot password" (there is no email provider).
- No email change, two-factor sign in, device list, or sign out of one selected device.
- No data export, grace period, soft delete, or account recovery.
- No confirmation email.

## Acceptance criteria
1. Given a signed in user, when they enter the correct current password and a valid new one, then sign in with the new password works, sign in with the old one fails, and the success status appears.
2. Given a wrong current password, when submitted, then nothing changes, "Your current password is not correct." appears, and the user stays signed in.
3. Given a new password under 10 characters, a mismatched confirmation, or one equal to the current password, when submitted, then the matching field error appears and the password is unchanged.
4. Given two signed in devices, when the password is changed on one, then that one keeps working and the other cannot renew its session.
5. Given two signed in devices, when the user confirms "Sign out everywhere", then this device reaches `/login` with the message and neither device can renew its session.
6. Given the sign out dialog, when the user presses "Cancel" or Escape, then no request is sent.
7. Given the delete dialog, when the password is empty or the text is not exactly DELETE, then "Delete my account" is disabled.
8. Given a wrong password in the delete dialog, when submitted, then nothing is deleted and no bank connection is removed.
9. Given a user with linked banks, budgets, insights and Learn data, when deletion succeeds, then each connection is removed at Plaid and no rows for that user remain in any FinSight table (database-backed Go test with fake data and a fake Plaid server).
10. Given a temporary Plaid failure, when deletion is attempted, then the account can still sign in and the bank connection message appears.
11. Given Plaid reports a connection as already gone, when deletion is attempted, then it completes.
12. Given deletion succeeded, when the user lands on `/`, then the confirmation appears once and stored session values are cleared.
13. Given another tab of a deleted account, when it makes any request, then the request is refused and the tab reaches the sign in page.
14. Given a deleted account's email, when someone registers with it, then a new empty account is created.
15. Given the demo account, when the tabs render, then the controls are disabled with the note, and all three requests are rejected with `403`.
16. Given deletion of one user, when it completes, then other users' data is unchanged.
17. Given the terms and privacy pages, when read after release, then they describe self-serve deletion and password change, carry a new version and date, and signup records that version.
18. Given the three flows, when run, then server logs contain no passwords or tokens, and each dialog is keyboard operable, traps focus and restores it, in light and dark themes at 390px.

## Risks
Human gates (approval required before implementation):
- Auth code and token handling: password change, ending sessions, issuing a fresh session, `AuthContext` changes.
- Plaid integration and financial data: connection removal during deletion (shared with `bank-unlink-reconnect.md`; build that removal once).
- Production data: deletion is permanent in the live database.
- Migrations: none expected, since user-owned tables already cascade on delete. Engineering to confirm; any change is a new gate. Immediate (not 15 minute) sign out of other devices would likely need one.
- Dependencies, env vars, deploy config: none expected.

Other risks:
- With no email recovery, a user who forgets a password cannot get back in. This is unchanged by this spec.
- Legal wording remains a demo draft, not legal advice.

## Open questions
1. Is sign out within 15 minutes on other devices acceptable (proposed), or must it be immediate, at the cost of more auth work?
2. If Plaid stays unavailable, should deletion keep blocking (proposed) or proceed and leave the connection to be cleaned up by hand?
3. Delete account placement: Privacy tab (proposed, matches `account-polish.md`) or Security tab?
4. Should sign out of all devices keep this device signed in instead? Proposed: no, "all" includes this one.

## Engineering design

Line references are at base SHA f454116.

### Spec notes and corrections
- `POST /api/auth/logout-all` should be `POST /api/account/logout-all`. The client interceptor matches paths containing `/api/auth/logout` as public and non-refreshing (`frontend/src/api/client.ts:70-74`, `:124`), which the proposed name would match.
- Migrations: confirmed none. `items`, `transactions`, `insights`, `refresh_tokens`, `accounts`, `budgets`, `learn_progress` and `learn_profile` all reference `users` with `ON DELETE CASCADE` (migrations `001`-`004`, `006`).
- Criterion 13 needs `BearerMiddleware` to confirm the subject user still exists; a signature and expiry check alone cannot satisfy it.
- The field error list needs one more entry for passwords over 72 bytes (the bcrypt input limit).
- Deletion depends on `bank-unlink-reconnect.md` slices B1 (status column, migration 008) and B2 (connection removal).

### Current state
| Area | Where |
| --- | --- |
| Public auth routes | `backend/api/http.go:73-85` |
| Auth service, password rules, middleware, refresh, logout | `backend/internal/auth/service.go:23`, `:92`, `:154`, `:192`, `:230`, `:253` |
| Password hashing | `backend/internal/auth/password.go:9-20` |
| Refresh token repository (revoke all exists) | `backend/db/repository/refreshtokens.go:61-72` |
| Terms version | `backend/internal/auth/register.go:15`, `frontend/src/content/legal.ts:7` |
| Security tab | `frontend/src/views/AccountSecurity.tsx:5-33` |
| Privacy tab | `frontend/src/views/AccountPrivacy.tsx:49-178` |
| Session context, token store | `frontend/src/context/AuthContext.tsx:45-132`, `frontend/src/auth/tokenStore.ts` |

### Architecture
- `internal/auth`: `ChangePassword`, `LogoutAll`, `VerifyPassword`; the middleware gains a user existence check.
- `internal/account` (new): `Delete` orchestrates password check, connection removal through `internal/banks`, then user deletion.
- `db/repository`: `ChangePasswordAndRotate` (one transaction: update hash, revoke all, insert the new refresh token), `UserExists`, `DeleteUser`.
- `api`: `backend/api/account_handlers.go`, inside the `BearerMiddleware` group, using the shared `rejectDemoUser` helper and per-user limiters.
- Frontend: `AuthContext` gains `applyRenewedSession` and `endSessionLocally`; components never touch the token store. All calls go through `client.ts`.

```mermaid
sequenceDiagram
  participant UI
  participant API
  participant Acct as internal/account
  participant Plaid
  participant DB
  UI->>API: DELETE /api/account {password}
  API->>Acct: Delete(userID, password)
  Acct->>DB: verify password
  loop each linked bank
    Acct->>Plaid: /item/remove
  end
  alt all removed or already gone
    Acct->>DB: DELETE user (cascades everything)
    API-->>UI: 204
  else temporary failure
    Acct->>DB: mark removed banks relink_required
    API-->>UI: 502 bank_removal_failed
  end
```

### API contract
All require a bearer token, answer `403 demo_read_only` for the demo account, and return errors as `{"error": string, "code": string}`. A wrong password is `400`, never `401`.

| Method and path | Request | Success | Errors |
| --- | --- | --- | --- |
| `PUT /api/account/password` | `{current_password, new_password}` | `200 {access_token, refresh_token, token_type, expires_in}` | `400 invalid_current_password`, `password_too_short`, `password_too_long`, `password_unchanged`; `401`, `403`, `429`, `500` |
| `POST /api/account/logout-all` | none | `204` | `401`, `403`, `500` |
| `DELETE /api/account` | `{password}` | `204` | `400 invalid_current_password`; `401`, `403`, `429`, `502 bank_removal_failed`, `500` |

- Password change and deletion are limited per authenticated user (proposed 5 attempts per 15 minutes, shared) with `Retry-After`.
- "Confirm new password" and the typed `DELETE` are client checks.
- Both handlers cap the request body, including on `DELETE`.

### Data model
No migration and no new tables.

### Edge cases and failure ordering
- Password change is atomic: hash update, revocation and the new refresh token commit together or not at all. Revocation and refresh rotation serialise on the user row, so no session issued concurrently survives a revoke-all.
- If the success response is lost, the password has changed and the user signs in again.
- Deletion order: password, then every Plaid removal, then the database delete. A wrong password makes no Plaid call. The sequence is detached from client cancellation (`context.WithoutCancel` plus timeouts).
- Partial Plaid failure: the account and data stay. Banks already removed are marked `relink_required`; a retry treats them as gone.
- Database delete failure after removals: same marking, `500`, retry completes.
- A bank linked while deletion runs: the insert fails on the foreign key and the exchange path removes the new Item (slice B5).
- Background insight generation for a deleted user fails on the foreign key and only logs.
- The middleware answers `401` when the user is gone and `500` when the lookup fails, so an outage does not sign users out. The other tab then fails to refresh and reaches `/login` through the existing interceptor.
- Email reuse works because the row is removed, not flagged.
- Frontend: after logout-all, navigate to `/login` with router state, then clear the context (same ordering as `AccountSecurity.tsx:10-14`). After deletion, navigate to `/` with router state, clear the session, `finsight.last_synced_at`, `finsight_last_sync` and the last-visit entry, and replace the state so the message shows once.

### Security and logging requirements
- Require the current password for password change and deletion; compare with bcrypt.
- Derive the user from the token only; no user id in any path or body.
- Enforce the demo refusal on the server for all three routes.
- Logs hold the user id, operation and outcome. Passwords, hashes, tokens and request bodies are never logged or echoed.
- Tokens stay in `sessionStorage`; requests use the existing axios instance.

### Implementation slices
| Slice | Size | Criteria | Depends on | Gates |
| --- | --- | --- | --- | --- |
| L1 password and logout-all API | M | 1-5, 15, 18 | none | auth, token handling |
| L2 existing-user check in middleware | S | 13 | none | auth |
| L3 delete account API | M | 8-11, 13-16, 18 | B1, B2, L2 | auth, Plaid, financial data deletion, production data |
| L4 Security tab UI | M | 1-6, 15, 18 | L1, P0 | auth (`AuthContext`) |
| L5 delete account UI | M | 7, 8, 10, 12, 15, 18 | L3, P0 | auth (`AuthContext`), production data |
| L6 terms and privacy wording | S | 17 | L1, L3, L4, L5 | auth code (`termsVersion`) |

- **L1** Files: `backend/internal/auth/{service.go,password.go}`, `backend/db/repository/{users.go,refreshtokens.go}`, `backend/api/{account_handlers.go,demo_policy.go,http.go}`, `backend/openapi.yaml`, `README.md`. Tests: old password fails and new works; each field error; other refresh tokens rejected and the new one accepted; concurrent refresh and revoke; demo `403`; `429`.
- **L2** Files: `backend/internal/auth/service.go`, `backend/db/repository/users.go`. Tests: deleted user `401`, lookup error `500`, existing user passes; update sqlmock expectations in existing API tests.
- **L3** Files: `backend/internal/account/delete.go`, `backend/db/repository/{users.go,items.go}`, `backend/api/{account_handlers.go,http.go}`, `openapi.yaml`, `README.md`. Tests: database-backed seed of two fake users and every user table, fake Plaid; zero rows remain for one, the other is unchanged; wrong password makes no Plaid call; temporary failure keeps the account; already gone completes; email can register again.
- **L4** Files: `frontend/src/views/AccountSecurity.tsx`, `frontend/src/components/ChangePasswordForm/ChangePasswordForm.tsx`, `components/SignOutEverywhere/SignOutEverywhere.tsx`, `context/AuthContext.tsx`, `api/client.ts`, `types/index.ts`, `utils/apiError.ts`, `views/Login.tsx` (status line). Tests: field errors, disabled button, cancel and Escape send nothing, success paths, demo disabled, `429` copy.
- **L5** Files: `frontend/src/views/{AccountPrivacy.tsx,Landing.tsx}`, `components/DeleteAccount/DeleteAccount.tsx`, `context/AuthContext.tsx`, `api/client.ts`, `types/index.ts`. Tests: button gating, non-dismissible while working, each error, storage cleared, message once.
- **L6** Files: `frontend/src/content/legal.ts`, `backend/internal/auth/register.go`, and the tests that assert the version (`register_test.go`, `signup_test.go`, `Terms.test.tsx`, `AccountPrivacy.test.tsx`). Proposed version `v2-sandbox`, with `LEGAL_LAST_UPDATED` set to the release date. Tests: signup records the new version.

L1 and L2 both edit `service.go` and `users.go`; build them in sequence.

### Rollout
- No migration, env var or dependency change. Deploy backend and frontend from the same promotion; new routes are additive.
- Release L6 with or after L3 and L5 so the wording never runs ahead of the feature.
- Exercise deletion only with throwaway fake accounts.

### Open questions (designed to product's proposed default)
1. Other devices end within the access token lifetime (15 minutes by default). Immediate sign-out would need a session version column and a migration.
2. A temporary Plaid failure keeps blocking deletion; there is no manual override.
3. Delete account sits on the Privacy tab.
4. Sign out of all devices includes this one.
5. Existing users are not asked to accept the new terms version; is that acceptable? The Privacy tab shows the current constant, not the stored accepted version.
