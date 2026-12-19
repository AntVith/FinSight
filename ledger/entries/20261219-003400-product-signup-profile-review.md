# product: signup-profile (review)

- Role: product
- Task: Review agent/signup-profile (HEAD 9174f34) against docs/specs/signup-profile.md. Verdict: CHANGES
- Branch: agent/signup-profile
- Commit SHA(s): 27736a3 (ledger committed by CEO)
- Status: done

## Files changed
```
ledger/entries/20261219-003400-product-signup-profile-review.md (new, this entry only; no product code edited)
```

## Commands run
```
none (no Bash; Read/Grep over backend/, frontend/src, openapi.yaml, README.md)
```

## Not done / skipped
- Did not execute tests; judged from test names and code. QA owns execution.

## Research used
- none

## Risks and open questions
Verdict: CHANGES. Blocking items:
1. AC15 not met. frontend/src/views/Register.tsx:354 says "Optional. We do not text this number yet." Spec requires: optional, not verified, will not be texted. "yet" implies texting is planned, which is not honest. Asserted at frontend/src/views/Register.test.tsx:179. Fix copy and test, for example "Optional. We do not verify this number and will not text it."
2. AC10 not met. backend/api/profile_handlers.go:17-33 returns flat employment_status, income_range, referral_source, financial_goals; spec requires an `answers` field. openapi.yaml (around 808, 839) matches the flat shape. Either add `answers` or amend the spec; the CEO decides.
3. AC12 demo part not met. No demo handling in backend/api/profile_handlers.go or internal/profile, so show_profile_prompt is true for the demo user. Only the frontend guard (FinishProfileModal.tsx:112) hides it. Add the backend rule and a Go test, or amend the spec to say frontend-only.

Criteria walk (met / partly / not met / untestable):
1 migration: partly. backend/db/migrations/006_phone_profile.sql is edited 006 with IF NOT EXISTS and nullable/defaulted columns, no unique index; phone_profile_test.go present. Not confirmed the run-twice test.
2 register tokens, no SMS: met (signup_test.go:60, :219 removed routes, :486).
3 terms/blank names 400: met (http_test.go:164-165).
4 under-18 exact message: met (auth_handlers.go:61; signup_test.go:140). Day-before/day-of-birthday boundary is in age_test.go, not confirmed.
5 phone formats: met in part (http_test.go:167, signup_test.go:104); non-US/CA rejection not seen.
6 shared phone / dup email 409: partly (signup_db_test.go; not read in full).
7 DOB date, no bracket column, age helper: met (migration; internal/auth/age.go, age_test.go).
8 logs and claims: partly (signup_test.go:158-173 covers register logs; login and profile logs and token claims not seen).
9 login direct tokens, identical errors: untestable from my evidence; Login.test.tsx and existing tests only.
10 GET profile: not met (item 2). Auth required and no raw DOB are met (signup_test.go:264, :302).
11 PUT enums, 5 goals, consent, skip: met (signup_test.go:358-470).
12 show_profile_prompt: partly (signup_test.go:321; demo missing, item 3). openapi updated.
13 two screens, progress bar, step 1 blocks: met (Register.tsx:73-201; Register.test.tsx:81).
14 screen 2 blocks: met (Register.test.tsx:127, :174).
15: not met (item 1).
16 consents unchecked, false sent: met (Register.test.tsx:150).
17 no SSN/address/country, no code step: met (Register.test.tsx:120). A US/CA country selector exists on the phone input only; it is not residence.
18 dashboard after signup: met (Register.tsx:161; AuthContext.test.tsx:92).
19 modal: met (FinishProfileModal.tsx, 17 tests incl. consent gating, 5-goal cap, one-action skip, no reopen on remount, demo no request).
20 lint/tsc/tests: untestable here; QA. No em-dashes found in new copy; no fetch seen.

Residue check: no Twilio, SMS, code step, add-phone, 2FA or verification in Register, Login, Dashboard, README, openapi or .env.example. Only negative tests remain (signup_test.go:219, :486; phone_profile_test.go:138), which is correct.
Field lists: screen 1 matches spec (first, last, email, password, terms). Screen 2 matches (DOB, optional phone, two unticked consents). Nothing collects address or SSN.
18+ message exact in backend and Register.tsx:79.
Modal: enums and labels read plain and honest; the income helper "Ranges only. We never ask for an exact figure." is good. The modal is mounted in Dashboard.tsx:362.

Beyond spec or silent drops:
- Added: country dropdown (US/CA) beside phone; terms_accepted_version is stored (spec lists it, fine); Escape counts as skip; consent checkbox reappears in the modal if consent was not given at signup (matches spec).
- Dropped: none silent except items 2 and 3.
- Copy nits: the DOB helper "tailor insights to your life stage" is fine. Terms checkbox names Terms of Service and Privacy Policy that do not exist yet (bold text, no links).

Third-party and real-world constraints section: accurate for the final branch. No third-party service, no new env vars (.env.example clean), no new dependencies seen, human gates touched are migration 006 and register/AuthContext only. Caveat: I did not diff go.mod or package.json.

Product gaps for to-do:
- No place to change consent, answers or phone after signup (spec open question 4).
- No Terms or Privacy pages; the checkbox cites documents that do not exist.
- Marketing consent is stored, nothing uses it.
- Login and Register give no "why we ask" for DOB beyond one line; fine for now.
- Authenticator-app TOTP is the future 2FA option.

## Suggested next step
- Fix items 1 to 3 (copy, `answers` shape or spec amendment, demo rule), then re-run review and QA.
