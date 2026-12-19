# Spec: Signup and login redesign with profile fields, SMS verification, and 2FA

- Slug: signup-phone-2fa
- Status: superseded by docs/specs/signup-profile.md (SMS and 2FA were dropped; kept as history)

## Problem
Signup today collects only email, password, and optional first and last name, and `POST /api/auth/register` returns tokens immediately. Login is password only, so one leaked password exposes a product that displays financial data. FinSight also knows nothing about its users (age, goals), so it cannot personalize insights or decide what to build. The human wants a richer, industry-standard signup that includes date of birth and phone number, with SMS verification and two-factor login.

## User value
- Users get a second factor protecting linked-bank data and a signup flow that resembles the finance apps they already trust.
- The team gets a consented, coarse demographic signal (age derived from date of birth, optional goals and profile answers) to tailor insights and prioritize features.

## Scope decision recorded
Email stays the only unique identifier (existing `UNIQUE` on `finsight.users.email`). Phone is a verified contact and second factor, not an identity. Multiple accounts may share a number; per-phone rate limits still apply. Why not use phone for uniqueness: numbers are recycled by carriers, shared by families, and swappable via SIM swap, so a uniqueness rule would wrongly block legitimate users while adding little real protection, and it would leak which numbers are registered.

## Current state (read, not changed)
- `backend/api/auth_handlers.go`: register and login return `tokenResponseEnvelope` (access JWT, rotated refresh token, user id, email). Register gated by `REGISTRATION_ENABLED`. Per-IP limiters on register, login, refresh in `backend/api/http.go` (keys: IP or user id only).
- `backend/internal/auth/service.go`: `Register`, `Login`, `Refresh`, `LogoutRevoke`, `BearerMiddleware`; password minimum 10 characters.
- `backend/db/migrations/001_initial_schema.sql`: `users(email UNIQUE, first_name, last_name, ...)`; latest migration is `005`.
- Frontend: `src/views/Register.tsx` and `Login.tsx` call `signUpWithCredentials` and `signInWithCredentials` in `AuthContext`, then navigate to `/dashboard`. A demo shortcut (`enterDemoSandboxSession`) skips signup.

## Industry research: what financial apps ask for

Evidence and limits: a web search confirmed the regulatory baseline but did not surface the signup policies of Chase, Robinhood, Cash App, Credit Karma, Monarch, or YNAB. Per-app attributions in the table are from general product knowledge and are NOT verified; confirm against each app's help center before quoting them externally. Confirmed baseline: US institutions that open accounts must collect name, date of birth, address, and an identification number (Bank Secrecy Act and the CIP rule); fintechs commonly verify only SSN last four first and may escalate to ID document or selfie checks. Those duties attach to opening accounts and moving money. FinSight is a sandbox budgeting and insights app with no money movement and read-only Plaid linking, so it belongs with the lighter budgeting tier, plus the DOB and phone the human asked for.

Two tiers:
- Regulated tier (banks such as Chase, brokerages, Robinhood, Cash App, Wealthfront): legal name, DOB, address, SSN or last four, phone, employment and income range, ID document. Reason: KYC, anti-money-laundering, tax reporting, suitability rules (legal, not personalization).
- Budgeting and aggregator tier (Mint-style, Monarch-style, YNAB-style; Credit Karma adds address and SSN last four because it pulls credit reports): email, password, name, phone for 2FA, optional goals. Reason: security and personalization.

### Field-by-field table
| Field | Who asks | Why | Does FinSight need it | Recommendation |
|---|---|---|---|---|
| Legal first and last name | Chase, Robinhood, Cash App, brokerages (legal name, must match ID); budgeting apps ask a display name | KYC in regulated tier; greeting elsewhere | greeting only, no KYC | First and last name both required (human decision); labels say "First name" and "Last name", not "legal name" |
| Email | everyone | account identifier, notices | yes, the unique identity | Required (exists) |
| Password | everyone | credential | yes | Required (exists, 10+ characters; add strength hint, allow paste and password managers) |
| Date of birth | Chase, Robinhood, Cash App, brokerages, Credit Karma | KYC age and identity; here: age gate and demographic | age gate and age-based demographics | Required; store the date of birth (human decision), derive age and bracket at read time |
| Phone number | most apps (Chase, Robinhood, Cash App, budgeting apps for 2FA) | 2FA, recovery, fraud signals | yes, for SMS 2FA | Required at signup, verified by SMS (see workflow) |
| Home address | Chase, Robinhood, brokerages, Credit Karma | KYC, statements, credit file match | no (no mail, no credit pull) | Skip |
| Country or state | regulated tier | licensing, tax, product availability | no; country only matters for the SMS allowlist, which uses the phone country code | Skip |
| SSN or last four | Chase, Robinhood, Cash App, brokerages, Credit Karma | tax reporting, identity match, credit pull | no, and it is the most sensitive field | Skip, do not collect. No FinSight feature needs it, and holding it adds breach liability and compliance duties. Revisit only if FinSight ever moves money or pulls credit, and then through a KYC vendor so FinSight never stores it |
| Government ID, selfie | brokerages, neobanks | document KYC | no | Skip |
| Employment status | brokerages, lenders; some budgeting apps in onboarding | suitability, credit decisions; personalization | could tailor insights | Optional, in the post-signup "Finish your profile" modal, answers saved only with personalization consent |
| Income range | brokerages, lenders; some budgeting apps | suitability; budgeting defaults | could tailor insights | Optional (range only, never an exact figure), same step and consent |
| Financial goals | Wealthfront, Monarch-style and YNAB-style apps | personalization | yes, the strongest signal for what services users want | Optional, same step, multi-select chips |
| How they heard about us | many consumer apps | growth analytics | marginal | Optional, same step, single select |
| Marketing consent | most consumer apps | email and SMS marketing | not needed now | Optional, unticked, separate checkbox, never bundled with terms; no marketing is sent in this work |
| ToS and privacy consent | everyone | legal | yes | Required checkbox with links; store version and timestamp |
| Personalization consent | privacy-forward apps | consent to use demographics | yes, requested by the human | Optional, unticked, separate from terms and marketing |

Fields industry collects that FinSight should skip: home address, country or state, SSN or last four, government ID and selfie. They exist for KYC, anti-money-laundering, tax, and credit reporting duties that do not apply to a no-money-movement sandbox app, and every extra sensitive field raises breach impact without feeding any feature.

## Recommended workflow

### Signup: progressive profiling
1. Account: email, password, first name, last name (both required, human decision), ToS and privacy checkbox. Show a reason next to each field.
2. About you: date of birth, phone number (country selector, normalized to E.164), unticked personalization consent, unticked marketing consent. Submitting sends the SMS code.
3. Verify phone: 6-digit code (`autocomplete="one-time-code"`). On success the account is active and tokens are issued; no tokens before verification.
4. "Finish your profile" modal (human decision, not a signup step): shown once after the user first lands on the dashboard following verified signup; skippable with one action and never blocks; re-offered at most once more after a skip, then only from settings. Fields: employment status, income range, goals, how they heard about us. If personalization consent was not given at signup, the modal opens with the unticked consent checkbox and the fields stay disabled until it is ticked; skipping saves nothing.
Rationale: lead with the minimum, state the reason beside each sensitive field, finish with verification, defer optional questions until the user has seen value.

### Phone required at signup or prompted after?
Default: required at signup, because the human wants SMS confirmation and 2FA and a later prompt leaves an unprotected window. Alternative if conversion matters: collect after first login (Monarch-style and YNAB-style apps treat 2FA as a setting). Open question 2.

### Login with 2FA
1. Email and password. If the account has a verified phone, the server returns a short-lived challenge (no tokens) and sends a code to the masked number (for example `***-***-1234`).
2. Code entry; on success tokens are issued as today.
3. Generic copy: "Invalid email or password"; "That code is not correct or has expired."
4. Accounts without a phone (legacy, demo) log in directly; real legacy users are prompted after login to add and verify a phone.
"Remember this device" (30 days) is standard but blocked by the `localStorage` token rule; default is to omit in v1 (open question 5).

### Resend, expiry, attempts
- 6-digit random code, stored hashed, single use, valid 10 minutes.
- Resend after a 30-second cooldown with a visible countdown; max 5 sends per phone per hour and 10 per IP per hour (per-phone limits apply even though phones are not unique).
- Max 5 wrong attempts per challenge, then it is invalidated; a new send invalidates the previous code.

### Recovery
- Forgot password (Phase 3): email link, then SMS code before the new password is set.
- Lost phone: no self-serve bypass in v1; documented manual support path. Recovery codes and optional TOTP in Phase 3.
- Phone change (Phase 3): current password plus a code sent to the new number, email notice, old number stays active until the new one verifies.

### SMS versus other factors
SMS is the requested factor and accepted practice, but NIST SP 800-63B-4 classifies it as a "restricted" authenticator (SIM swap and interception risk; section numbers unconfirmed). Email plus password is always still required, so SMS adds a factor and never replaces one. Model the factor type as a field so TOTP and passkeys can follow.

### Age: minimum, date of birth storage, consent
- Minimum 18+: linked bank accounts are for adults; avoids COPPA and minor-consent handling. Under-18 is rejected with plain copy and nothing is stored.
- Collect DOB, enforce the 18+ gate on the server, and store the date of birth (human decision). Derive age and bracket (18-24, 25-34, 35-44, 45-54, 55-64, 65+) at read time; do not store a bracket, since it goes stale. Guardrails: DOB is never logged, never placed in tokens, returned only to the owning user's session, never used as a recovery or verification question, and aggregate analysis uses brackets, not exact dates.
- Consent: using the date of birth to operate the product is disclosed at the field; using it and the optional profile answers to personalize insights is a separate unticked opt-in, withdrawable in settings, never required to use the account.
- Inference limits: "services they would likely want" comes only from age (derived from DOB) and opt-in profile answers, via simple explainable rules and aggregate analysis. Not from the phone number or Plaid transaction content; using financial data for this is a Plaid and financial-data gate needing human approval.

## Scope
Default: Phases 1 and 2 together (the register response shape changes), Phase 3 later.

### Phase 1: backend
- Migration `006` (append-only, idempotent) on `finsight.users`: nullable `phone_e164` (no unique index), `phone_verified_at`, `date_of_birth date`, `age_consent_personalization boolean not null default false`, `marketing_consent boolean not null default false`, `terms_accepted_version`, `terms_accepted_at`, nullable `employment_status`, `income_range`, `referral_source`, `financial_goals text[]`; new `finsight.phone_verifications` (hashed code, expiry, attempts, send counts).
- `SMSSender` interface in `backend/internal/` with a Twilio Verify implementation and a fake for tests and local dev.
- Routes in `backend/openapi.yaml`: register (extended, returns pending-verification), `POST /api/auth/verify-phone`, `POST /api/auth/resend-code`, login returning tokens or a challenge, `POST /api/auth/login/verify`, and an authenticated `PUT /api/profile` for the optional fields (allowed values are enums, rejected otherwise). Per-IP limiters on each auth route.
- README and openapi updated; no codes or PII in logs.

### Phase 2: frontend
- Register in steps with a progress indicator, Login code step, resend countdown, masked phone, "Finish your profile" modal (mounted once in the authenticated layout, built with Tailwind only), legacy-user phone prompt, loading and error states, types in `src/types/index.ts`, HTTP via `src/api/client.ts`, `AuthContext` extended for the challenge.

### Phase 3
- Phone change, forgot password, recovery codes, TOTP, consent settings page.

## Non-goals
- No SSN, address, country or state, government ID, selfie collection.
- No phone uniqueness or phone-as-identity logic.
- No exact income figure; ranges only.
- No marketing messages sent; only the consent flag is stored.
- No Plaid changes; no use of transaction data to infer demographics.
- No real SMS, real phone numbers, or production provider credentials.
- No stored age bracket column; age and bracket are derived from the stored date of birth.

## Acceptance criteria
Each must be testable by a command, a test, or a concrete manual check. 1 to 14 are Phase 1; 15 to 21 are Phase 2.
1. Migration `006` applies on a database at `005`, is safe to run twice, and existing `finsight.users` rows stay valid with null phone, age, and profile fields (Go DB test).
2. Registering with valid fake fields (adult DOB, E.164 phone, accepted terms) returns a pending-verification response with no tokens, and the fake sender records exactly one send (Go test).
3. Registering without accepted terms, or with a blank first or last name, returns 400 and creates nothing (Go test).
4. An under-18 DOB returns 400 "You must be 18 or older to create an account", with no user row, verification row, or SMS send (Go test).
5. `5550100`, `abc`, empty, and a 16-digit number are rejected with 400; `+12125550100` and spaced or dashed forms with a country code normalize to one stored E.164 value (table-driven Go test).
6. Two accounts with different emails may register and verify the same phone number; the same email twice still returns 409 (Go DB test).
7. The date of birth is stored as a date, no bracket column exists, a derived-age helper returns the right bracket across boundary dates (for example the day before and the day of a 25th birthday), and a test asserts DOB never appears in captured logs or in token claims (Go test).
8. A correct code at `POST /api/auth/verify-phone` sets `phone_verified_at` and returns tokens; the same code cannot be reused (Go test).
9. Codes older than 10 minutes fail; the 6th attempt on a challenge fails even if correct; a new send invalidates the old code (Go tests, injectable clock).
10. Resend within 30 seconds returns 429; the 6th send to one phone in an hour returns 429 even across different accounts (Go test).
11. Stored code never equals the plaintext code; captured logs from the auth flow contain neither the code nor the full phone number (Go test).
12. Login for a verified-phone account returns a challenge and no tokens, and `POST /api/auth/login/verify` with the correct code returns tokens; login for a no-phone account (legacy, demo) still returns tokens directly; wrong email and wrong password return identical status and body (Go tests).
13. `PUT /api/profile` accepts only allowed enum values for employment status, income range, referral source, and goals, rejects others with 400, requires auth (401 without), and stores nothing from a request that fails validation (Go test). Optional fields can be omitted entirely at register.
14. `backend/openapi.yaml` documents all new or changed routes; `cd backend && go build ./... && go vet ./... && gofmt -l .` prints nothing, `go test ./...` passes, and coverage in touched packages does not drop.
15. Register shows steps with a progress indicator and blocks advancing on invalid email, short password, blank first or last name, unchecked terms, invalid phone, or under-18 DOB, with plain field-level messages (Vitest).
16. Personalization and marketing consent checkboxes render unchecked, and registering without ticking them sends both flags as `false` (Vitest).
17. Register contains no field for SSN, address, or country or state (Vitest query assertion).
18. The "Finish your profile" modal appears once after first dashboard load following signup, can be skipped with one action, does not reappear after a second skip, keeps its fields disabled until personalization consent is ticked, and submits through `PUT /api/profile` with loading and error states (Vitest).
19. Code step has `autocomplete="one-time-code"`, Resend disabled with a visible 30-second countdown, and loading and error states (Vitest fake timers).
20. Login moves to the code step on a challenge, shows only the masked phone, and navigates to `/dashboard` only after tokens arrive (Vitest).
21. `cd frontend && npm run lint && npx tsc -b && npm test` pass; no `fetch`, no new axios instance, no auth tokens in `localStorage`.

## Risks
Human gates (ask the human before implementation):
- DB migration: new columns and table in `backend/db/migrations/`.
- Auth code: `backend/internal/auth`, `backend/api/auth_handlers.go`, `frontend/src/auth`, `AuthContext`, token handling.
- New env vars and secrets: SMS provider credentials (for Twilio Verify: account SID, auth token, verify service SID) and a switch for the fake sender. None exist in `.env`; surface the gap, never hardcode, provider test mode only, never `VITE_*`.
- Dependencies: possibly a Twilio SDK (avoidable with plain HTTP), a Go phone-number library, a frontend phone input package.
- Deploy config: env vars must be set on Railway; no `vercel.json`, `Dockerfile`, or workflow change expected.
- Not a Plaid gate as written; using transaction data to infer demographics would be.
Other risks:
- Sandbox: no real PII. Tests and demos use fictional numbers (`+1555555xxxx` style) and fake birthdays; CI never calls a real provider.
- Age, phone, employment, and income range are new PII: hashed codes, minimal fields, no logging.
- SMS pumping and toll fraud: per-phone and per-IP limits, country allowlist, provider fraud guard. Shared phones mean one number's limits are shared across accounts.
- Lost phone means lockout until Phase 3 recovery.
- Register response shape changes: backend and frontend must reach `dev` together.
- Per-phone rate limiting needs a new limiter key (current keys are IP and user id).
- Adding any skipped field (SSN, address) later is a separate decision with compliance impact.

## Open questions
Each has a recommended default.
1. Phasing: Phases 1 and 2 together, Phase 3 later? Default: yes.
2. Phone required at signup, or prompted after first login? Decided by the human: required at signup.
3. Optional profile fields (employment status, income range, goals, how heard): include all in v1, or only goals? Decided by the human: all four are asked in a post-signup "Finish your profile" modal, not during signup. Enum values are proposed by engineering and approved by the human.
4. Twilio Verify via plain HTTP or SDK; add a Go phone library? Default: plain HTTP client behind `SMSSender`; add one vetted phone library.
5. "Remember this device" for 30 days? Decided by the human: omit in v1; an HttpOnly cookie design needs an RFC given the `localStorage` rule.
6. Allowed countries? Decided by the human: US and Canada only for now.
7. Block VoIP and landline numbers? Default: block landlines, warn on VoIP.
8. Confirm 18+ and the bracket list used for derived age. Decided by the human: store the date of birth, not a bracket.
9. Is the personalization opt-in ever required? Default: no.
10. Last name required? Decided by the human: yes, first and last name are both required.
11. Terms and privacy documents: who writes them? Default: placeholder pages marked sandbox, flagged for the human.
12. Email verification as well as phone? Default: not now.
13. Needs researcher: how `AuthContext.signUpWithCredentials` and the axios single-flight 401 interceptor handle a non-token challenge response; whether `ratelimit` can key on phone; which components read `first_name` and `last_name`.
