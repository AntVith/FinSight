# Spec: Signup profile fields and post-signup profile modal (no SMS, no 2FA)

- Slug: signup-profile
- Status: draft
- Supersedes: the earlier SMS spec (kept only on the closed agent/signup-phone-2fa branch)
- Branch: agent/signup-profile, base SHA 9005ab2d2b0e34c9e79886f513e5af5d6e62a901

## Problem
Signup collects only email, password, and optional names, so FinSight knows nothing about its users and cannot personalize insights or decide what to build. The earlier spec added SMS verification and 2FA, but the human dropped all SMS and Twilio after learning the real-world barriers (US carrier registration for 10DLC or toll-free verification, trial limits, per-message cost). This spec keeps the profile and consent work and removes everything that needed a text-message provider.

## User value
- Users get a signup that asks only what is needed, explains why, and lets them skip optional questions.
- The team gets a consented, coarse demographic signal (age derived from date of birth, optional goals and answers) to tailor insights and prioritize features.

## Decisions (authoritative, from the human)
- No SMS verification, no 2FA, no code step, no add-phone flow, no `SMS_PROVIDER`, no phone library.
- Signup returns a session immediately, as it does today. Login stays password-only.
- Email is the only unique identifier (existing `UNIQUE` on `finsight.users.email`). Phone is optional, unverified, non-unique, and never texted.
- First and last name are both required. Terms checkbox is required (plain text; pages deferred).
- DOB is required, stored as a date, 18+ enforced server-side. Age and bracket (18-24, 25-34, 35-44, 45-54, 55-64, 65+) are derived at read time; no bracket column.

## Scope

### Backend
- Migration `007_phone_profile.sql` on `finsight.users` (renumbered from 006 because PR #30 took 006_learn): `phone_e164` nullable with no unique index; `date_of_birth date`; `age_consent_personalization boolean not null default false`; `marketing_consent boolean not null default false`; `terms_accepted_version` and `terms_accepted_at`; nullable `employment_status`, `income_range`, `referral_source`, `financial_goals text[]`; a skip counter for the profile prompt. Append-only and idempotent; existing rows stay valid.
- Register extended with first name, last name, DOB, optional phone, both consent flags, and terms acceptance. It returns tokens immediately (same response shape as today). Gated by `REGISTRATION_ENABLED` as today.
- Phone validation: optional; if present it must be a US or Canada number (NANP format), normalized to E.164 using plain Go code (no library). Not unique, never verified, never sent anything.
- Login is unchanged (email and password, tokens returned).
- `GET /api/profile` and authenticated `PUT /api/profile`. GET response fields: `first_name`, `last_name`, `email`, `phone`, `age`, `age_bracket`, `age_consent_personalization`, `marketing_consent`, `employment_status`, `income_range`, `referral_source`, `financial_goals` (the profile answers, flat fields, null or empty when unset), `profile_prompt_skip_count`, `profile_completed`, `show_profile_prompt`. PUT accepts the approved enum values only for employment status, income range, goals (max 5), and how heard; it also records a skip when the client reports one.
- `show_profile_prompt` is true when `profile_prompt_skip_count < 2` and no answers are stored. The demo account is unchanged and never sees the modal.
- `backend/openapi.yaml` and `README.md` updated for the changed register route and the new profile routes.

### Frontend
- Register becomes two screens with a progress indicator. Screen 1 "Account": email, password, first name, last name, terms checkbox. Screen 2 "About you": date of birth, optional phone with helper copy, personalization consent and marketing consent (both unticked).
- Phone helper copy states it is optional, is not verified, and will not be texted.
- "Finish your profile" modal shown after signup when `show_profile_prompt` is true: employment status, income range, goals (max 5), how heard. Answers are saved only with personalization consent ticked; the fields stay disabled until it is. Skip is one action, counted server-side; the modal does not reopen on remount within the same page load.
- `AuthContext` simplified back to a direct session on signup (no pending or challenge state). Types in `src/types/index.ts`; HTTP via `src/api/client.ts`.

## Non-goals and deferred
- SMS or any phone verification; any carrier-dependent feature.
- 2FA of any kind. Recommended future option: an authenticator-app TOTP second factor, which needs no carrier or registration. Not specified now.
- Terms and privacy pages (checkbox is plain text for now).
- Encrypting DOB at rest.
- Password reset.
- Phone change, add-phone flow, phone uniqueness or phone-as-identity.
- SSN, address, country or state, government ID, selfie, exact income figure.
- Sending any marketing (only the consent flag is stored). No Plaid changes; no use of transaction data to infer demographics.

## Third-party and real-world constraints
This scope uses no third-party service, adds no new env vars, adds no new dependencies, and touches no human-gate item other than migration 007 and the auth handler changes (register handler and `AuthContext` simplification).

Checklist for any future feature that depends on an external service. Answer every line BEFORE planning, and put the answers in the spec:
1. Trial or sandbox limits and expiry: what can the free or test tier do, what are the caps, when does it end?
2. Carrier or regulatory registration: is any registration, verification, or approval needed (for example SMS carrier registration, KYC, app review), and how long does it take?
3. Per-unit cost: price per message, call, or request, and a monthly estimate at expected volume.
4. Test or sandbox mode: can the full flow be exercised end to end without real recipients or real money, including in CI?
5. Credentials needed: which keys or secrets, who creates them, where they live (never `VITE_*`), and whether they are a human gate.

## Acceptance criteria
Each must be testable by a command, a test, or a concrete manual check. 1 to 12 are backend; 13 to 20 are frontend.
1. Migration `007` applies on a database at `006`, is safe to run twice, and existing `finsight.users` rows stay valid with null phone, DOB, and profile fields (Go DB test).
2. Registering with valid fake fields (adult DOB, first and last name, accepted terms) returns 200 or 201 with access and refresh tokens immediately, and no verification step exists (Go test). No SMS sender, `SMS_PROVIDER`, or phone library appears in code or `go.mod`.
3. Registering without accepted terms, or with a blank first or last name, returns 400 and creates no user (Go test).
4. An under-18 DOB returns 400 with the exact message "You must be 18 or older to create an account", and no user row is created (Go test, including the day before and the day of an 18th birthday).
5. Phone is optional: registering without it succeeds. `5550100`, `abc`, and a 16-digit number are rejected with 400; a non-US/CA country code is rejected; `+12125550100` and spaced or dashed US/CA forms normalize to one stored E.164 value (table-driven Go test).
6. Two accounts with different emails may register with the same phone; the same email twice returns 409 (Go DB test).
7. DOB is stored as a `date`; no bracket column exists on `finsight.users`; the derived-age helper returns the right age and bracket across boundary dates (for example the day before and the day of a 25th birthday) (Go test).
8. A test asserts DOB and phone never appear in captured logs from register, login, and profile calls, and DOB is not in token claims (Go test).
9. Login with email and password returns tokens directly; wrong email and wrong password return identical status and body (Go test).
10. `GET /api/profile` requires auth (401 without) and returns exactly the fields `first_name`, `last_name`, `email`, `phone`, `age`, `age_bracket`, `age_consent_personalization`, `marketing_consent`, `employment_status`, `income_range`, `referral_source`, `financial_goals` (the profile answers, flat fields, null or empty when unset), `profile_prompt_skip_count`, `profile_completed`, `show_profile_prompt`; it never returns the raw DOB (Go test).
11. `PUT /api/profile` accepts only the approved enum values, rejects others and more than 5 goals with 400, requires auth, stores nothing from a failed request, and rejects answers when personalization consent is not given (Go test). A reported skip increments `profile_prompt_skip_count` server-side.
12. `show_profile_prompt` is true only when skip count is below 2 and no answers are stored; false after 2 skips or after answers are saved (Go test). The demo account is excluded by a frontend guard (the modal makes no profile request for a demo session), covered by a Vitest. `backend/openapi.yaml` documents the changed and new routes; `cd backend && go build ./... && go vet ./... && gofmt -l .` prints nothing, `go test ./...` passes, and coverage in touched packages does not drop.
13. Register shows two screens (Account, About you) with a progress indicator, and blocks advancing on invalid email, short password, blank first or last name, or unchecked terms, with plain field-level messages (Vitest).
14. Screen 2 blocks submit on a missing or under-18 DOB and on an invalid phone when one is entered, and allows submit with phone blank (Vitest).
15. Phone field helper copy says the number is optional, is not verified, and will not be texted (Vitest text assertion).
16. Personalization and marketing consent checkboxes render unchecked, and registering without ticking them sends both flags as `false` (Vitest).
17. Register contains no field for SSN, address, or country or state, and no code-entry step (Vitest query assertion).
18. After signup the user lands on `/dashboard` with a session and no intermediate step; login navigates to `/dashboard` on tokens (Vitest).
19. The "Finish your profile" modal appears when `show_profile_prompt` is true, keeps fields disabled until personalization consent is ticked, limits goals to 5, submits through `PUT /api/profile` with loading and error states, and is skippable with one action. After a skip it does not reopen on remount in the same page load, and it never appears for the demo account (Vitest).
20. `cd frontend && npm run lint && npx tsc -b && npm test` pass; no `fetch`, no new axios instance, no auth tokens in `localStorage`; no em-dashes in new copy.

## Risks
Human gates (ask the human before implementation):
- DB migration: `backend/db/migrations/007_phone_profile.sql`. Safe to renumber from 006 because the old file was never merged or applied in any environment.
- Auth code: register handler in `backend/api/auth_handlers.go`, `backend/internal/auth` if touched, and `AuthContext` simplification.
- No env vars, dependencies, deploy config, or Plaid changes are expected. If implementation seems to need one, stop and ask.
Other risks:
- DOB, phone, employment, and income range are new PII: minimal fields, never logged, DOB never returned raw, never placed in tokens.
- Unverified phone is untrusted data and must not be used for recovery, login, or identity.
- Register request shape changes: backend and frontend must reach `dev` together.
- Reverting the SMS work on this branch must remove all Twilio, challenge, and verification code, tests, and openapi entries so none is left as dead code.
- Adding any skipped sensitive field (SSN, address) later is a separate decision with compliance impact.

## Open questions
1. The approved enum values for employment status, income range, goals, and how heard are not restated in the old spec text; engineering must copy them from the approved list into `openapi.yaml` and tests. Needs confirmation of the source (CEO or researcher).
2. Needs researcher: which components read `first_name` and `last_name`, and what `AuthContext` currently holds from the SMS work that must be removed.
3. Whether the profile prompt skip counter lives as a column on `finsight.users` or a separate table (engineering decision, noted for the plan; default: a column).
4. Where users change consent or answers later (settings page is deferred); default: nowhere in this scope.
