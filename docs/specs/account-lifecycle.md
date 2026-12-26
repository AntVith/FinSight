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
