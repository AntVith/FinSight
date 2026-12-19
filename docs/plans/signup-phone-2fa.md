# Build plan: signup-phone-2fa

> Superseded: SMS and 2FA were dropped. See docs/specs/signup-profile.md. Kept as history only.

Spec: docs/specs/signup-phone-2fa.md. Base 318b11a. AC = spec acceptance criteria numbers.

## Human approvals needed before step 1 (ask once)
1. Migration 006 on finsight.users plus finsight.phone_verifications. Plan adds one column beyond the spec: `profile_prompt_skip_count smallint not null default 0` (server-side persistence for the "once, re-offer once" modal rule; avoids localStorage).
2. Auth code edits: backend/internal/auth, backend/api/auth_handlers.go, frontend/src/context/AuthContext.tsx (and src/api/client.ts types). No token-store or interceptor change.
3. Env vars (names only; set on Railway and local backend/.env by the human, never VITE_*; add names with empty values to backend/.env.example): SMS_PROVIDER (fake|twilio, default fake), TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_MESSAGING_SERVICE_SID (or TWILIO_VERIFY_SERVICE_SID, see decision A). CI and tests use the fake only.
4. Dependencies: Go phone library candidates: github.com/nyaruka/phonenumbers (recommended, maintained port of libphonenumber, gives type: mobile/fixed/VoIP) or github.com/ttacon/libphonenumber. No Twilio SDK (plain net/http). No frontend dependency: country selector for US/CA only is a plain select, no phone input package.
5. Scope additions not in the spec: GET /api/profile (modal state, DOB-derived age), and authenticated add-phone endpoints for legacy users (POST /api/profile/phone, POST /api/profile/phone/verify). Without these the legacy prompt (spec Login item 4) has no backend.

## Decisions for the human (beyond defaults)
A. Spec conflict: AC 9 and 11 require our own hashed 6-digit codes with attempts and an injectable clock, but the env list names a Twilio Verify service SID (Verify generates and checks codes itself). Plan assumes own codes sent through SMSSender over Twilio Messages API (messaging service SID). If the human prefers Verify, SMSSender becomes Start/Check and AC 9 and 11 are tested against the fake only; step 2 and 3 change.
B. Defaults still in force: first and last name both required (human decision), placeholder terms/privacy pages (flag to human), no email verification, plain-HTTP Twilio client, one phone library, DOB as date, block landline and warn VoIP, US/CA only, no remember-device, Phases 1+2 together. Confirm or override; phase 3 deferred.
C. Modal enum values (employment status, income range, goals, referral source) proposed by implementer in step 5 from the spec; human must approve before step 9.

## Steps
Notation: dep = depends on.

1. Migration and repositories (be). Files: backend/db/migrations/006_phone_profile.sql, backend/db/repository/users.go, backend/db/repository/phoneverifications.go (+ tests beside). Adds columns per spec plus skip count; CreateUserPending, GetByEmail returning phone fields, MarkPhoneVerified, verification row CRUD (hash, expiry, attempts, send counts, invalidate previous), UpdateProfile. No unique index on phone. AC 1, 6 (repo level), 7 (stores date, no bracket column). Tests: testdb integration (apply at 005, run twice, legacy rows null), sqlmock for repo. dep none. Parallel with 2.
2. SMS and phone package (be). Files: backend/internal/sms/{sender.go,fake.go,twilio.go}, backend/internal/phone/{e164.go}, go.mod/go.sum (gated). SMSSender interface, Fake recording sends, Twilio plain-HTTP impl (httptest-tested, no network), Normalize to E.164, US/CA allowlist, landline reject, VoIP warn flag, Mask(). AC 5, 11 (masking). Tests: table-driven normalization (AC 5 cases), allowlist, masking, Twilio via httptest, no secret in errors. dep none. Parallel with 1.
3. Auth service logic (be). Files: backend/internal/auth/{service.go, phone.go, age.go} + tests. Register (terms, 18+, validate, create pending, send code), VerifyPhone, ResendCode (30s cooldown, 5/hour/phone), Login returning tokens or challenge, VerifyLoginChallenge, hashed codes (HMAC or SHA-256 plus per-row salt), 5-attempt cap, 10-minute expiry, injectable clock and code generator, DeriveAge/Bracket helper, factor_type constant. AC 2,3,4,6,7,8,9,10 (service-level limits),11,12. Tests: unit with fakes plus testdb integration; log-capture test for DOB, code, full phone; token claims test. dep 1,2.
4. Handlers, routes, rate limits, contract (be). Files: backend/api/auth_handlers.go, backend/api/http.go, backend/cmd/server main wiring (SMSSender selection from SMS_PROVIDER, fail loud if twilio vars missing), backend/openapi.yaml, README.md, backend/.env.example (names only). Routes: register (pending), verify-phone, resend-code, login (union), login/verify; per-IP limiters (10/h IP on sends) and per-phone limiter via limiter.Allow("phone:"+e164) in handler; identical 401 body for bad email/password. AC 2,3,4,5,10,12,14. Tests: handler tests with sqlmock/testdb and fake sender, 429 cases, status/body equality. dep 3. Commit openapi first so step 6 can start from it.
5. Profile endpoints (be). Files: backend/api/profile_handlers.go, backend/api/http.go (inside BearerMiddleware group; sequential after 4), backend/internal/profile/{enums.go,validate.go}, openapi.yaml, backend/db/repository/users.go (small edit; coordinate, run after 1 merged). GET /api/profile, PUT /api/profile (enum validation, nothing stored on failure, consent gate, skip count), add-phone and verify for legacy users. AC 13, 14. Tests: enum table tests, 401, atomicity, owner-only DOB. dep 1,3,4. Parallel with 6.
6. Frontend types, client, AuthContext (fe). Files: frontend/src/types/index.ts, frontend/src/api/client.ts, frontend/src/context/AuthContext.tsx + tests. Union types for register (pending) and login (tokens | challenge); new calls verifyPhone, resendCode, verifyLoginChallenge, getProfile, updateProfile; signUp/signIn branch instead of throwing in applyAuthenticatedEnvelope; no interceptor change, no fetch. AC 20 (context part), 21. Tests: client and context Vitest with mocked axios. dep 4 (openapi contract). Parallel with 5.
7. Register steps UI and shared code component (fe). Files: frontend/src/views/Register.tsx, frontend/src/components/PhoneCodeStep/PhoneCodeStep.tsx, tests. Three steps with progress indicator, field-level validation, reasons beside fields, unticked consents, DOB 18+ check, US/CA select, no SSN/address/country fields, code step with autocomplete="one-time-code", 30s countdown, loading and error states. AC 15,16,17,19,21. Tests: Vitest with fake timers. dep 6. Parallel with 9.
8. Login code step (fe). Files: frontend/src/views/Login.tsx, tests. Reuses PhoneCodeStep, masked phone only, navigates only after tokens. AC 19,20,21. dep 6,7.
9. Finish your profile modal (fe). Files: frontend/src/components/FinishProfileModal/FinishProfileModal.tsx, frontend/src/views/Dashboard.tsx (mount near Outlet), tests. Tailwind createPortal modal, one-action skip, fields disabled until consent, loading/error, visibility from GET /api/profile (skip count < 2, not completed). AC 18,21. dep 5,6. Parallel with 7.
10. Legacy phone prompt (fe). Files: frontend/src/components/AddPhonePrompt/AddPhonePrompt.tsx, Dashboard.tsx (second mount; after 9 to avoid conflict), tests. Prompts legacy users without phone to add and verify through step 5 endpoints; demo session excluded. AC 21 plus a Vitest for show/hide. dep 5,6,9. Drop if addition 5 is declined.

## Parallel waves (max 3, disjoint files)
A: 1 + 2. B: 3. C: 4. D: 5 + 6. E: 7 + 9. F: 8 + 10.

## Risks and ordering
- Backend and frontend must reach dev together (register response shape changes); PR is one branch.
- http.go touched by 4 and 5, Dashboard.tsx by 9 and 10, users.go by 1 and 5: kept sequential.
- Per-phone limiter is process-local (multi Railway replicas multiply the limit); acceptable in sandbox, note in PR.
- Resend cooldown and 5-per-hour counts live in phone_verifications, so they hold across restarts; IP limits do not.
- go.mod change is a gate; step 2 stops if the library is not approved.
- Enumeration: register for an existing email must still return 409 (spec AC 6); login errors identical.
- Coverage: run both coverage commands per step; flag drops in review.
