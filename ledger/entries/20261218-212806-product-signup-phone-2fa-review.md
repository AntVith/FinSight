# product: signup-phone-2fa-review

- Role: product
- Task: Review branch agent/signup-phone-2fa (HEAD a18018da) against docs/specs/signup-phone-2fa.md. Verdict: APPROVE
- Branch: agent/signup-phone-2fa
- Commit SHA(s): 763176b (ledger committed by CEO)
- Status: done

## Files changed
```
ledger/entries/20261218-212806-product-signup-phone-2fa-review.md (this entry only; no product code edited)
```

## Commands run
```
none (no Bash; read-only review with Read/Grep/Glob). Test results below are from implementer ledger claims, not re-run by me.
```

## Criteria walk (human decisions applied as authoritative)
- 1 met: backend/db/repository/phone_profile_test.go TestMigration006RerunsAndKeepsLegacyRowsValid; 006_phone_profile.sql is IF NOT EXISTS throughout.
- 2 met: api/auth_phone_test.go TestRegisterReturnsPendingChallengeAndNeverLeaksPII; internal/auth/phone_test.go TestRegisterPendingSendsOneCodeAndReturnsNoTokens.
- 3 met: TestRegisterValidationCreatesNothingAndSendsNothing; phone.go:285-292 (terms, blank first/last).
- 4 met: auth_handlers.go:124 exact text; auth_phone_test.go:172; validation precedes CreateUserPending (phone.go:299-318).
- 5 met: internal/phone/e164_test.go:21-33 (7-digit, abc, empty, 16-digit, spaced, dashed); TestRegisterNormalizesPhoneFormatsToOneNumber.
- 6 met: phone_profile_test.go TestPhoneIsNotUnique; TestRegisterDuplicateEmailConflictsAndSharedPhoneIsAllowed.
- 7 partly: DOB date column, no bracket column, DOB absent from logs (TestAuthFlowLogsContainNoCodesDOBOrFullPhone) and tokens (TestAccessTokenCarriesNoDOBOrPhone) are covered. age_test.go has boundary cases at the 18th birthday and per-age bracket mapping, but no 25th-birthday date case and no explicit "no bracket column" schema assertion. Nonblocking.
- 8 met: TestVerifyPhoneIssuesTokensOnceAndMarksVerified, TestVerifyPhoneIssuesTokensOnceWithGenericFailures.
- 9 met: TestCodeExpiresAfterTenMinutes, TestSixthAttemptFailsEvenWithCorrectCode, TestResendCooldownAndInvalidation.
- 10 met: TestResendCooldownAndPerChallengeLimit, TestSixthSendToOnePhoneIsRejectedAcrossAccounts.
- 11 met: TestCodeIsStoredHashedNeverPlaintext, TestSensitiveValuesNeverAppearInLogsOrErrors.
- 12 met: TestLoginChallengeFlow, TestLoginWithoutVerifiedPhoneVariants, TestLoginFailuresAreIndistinguishable.
- 13 met: profile_handlers_test.go TestProfileRoutesRequireAuth, TestPutProfileValidationStoresNothing.
- 14 partly/untestable here: openapi documents register, verify-phone, resend-code, login, login/verify, profile, profile/phone, profile/phone/verify. README mentions phone/SMS_PROVIDER. Build, vet, gofmt, coverage not re-run by me.
- 15 met: Register.test.tsx:105,151; Register.tsx validateAccount/validateAboutYou, progressbar at :263.
- 16 met: Register.test.tsx:174,198; Register.tsx:144-145 default false.
- 17 met: Register.test.tsx:144.
- 18 partly: modal skippable in one action, fields disabled until consent, PUT /api/profile with loading and error (FinishProfileModal.test.tsx:68,99,173,185). "Does not reappear after second skip" is enforced server-side (MaxProfilePromptSkips = 2, TestPutProfileSkipCountCapsAndStoresNothingElse), not in a Vitest. "Once after first dashboard load following signup" is implemented as server-driven show_profile_prompt, so it can show on any dashboard load until answered or skipped twice.
- 19 met: PhoneCodeStep.test.tsx:42,51,66,89.
- 20 met: Login.test.tsx:176,185.
- 21 untestable by me: no fetch/localStorage tokens found in new code (client.ts axios instances pre-exist; localStorage use is theme and sync hints only). Lint, tsc, tests rely on implementer claims (step10: 64 files, 477 tests pass).

## Copy and consent checks
- 18+ gate text exact in backend and Register.tsx:81. No em-dashes in new files (only a pre-existing one at backend/api/http.go:351).
- Consents unticked by default; marketing and personalization separate from terms.
- Required step 1: first, last, email, password, terms. Step 2: DOB, phone; consents optional. No SSN, address, country or state field.
- Reasons shown beside email, password, DOB, phone; not beside names (acceptable).

## Not done / skipped
- Terms and privacy are plain text, not links (human-deferred). Terms version recorded as v1-sandbox.
- Consent settings page, phone change, forgot password, recovery codes, TOTP (Phase 3).

## Research used
- none

## Risks and open questions
- Added beyond spec (human approved): GET /api/profile, /api/profile/phone endpoints, legacy add-phone banner. Also unrequested: demo accounts bypass 2FA, stale unverified signup purge, VoIP warning, profile_prompt_skip_count column, goals capped at 5, GET profile returns derived age and bracket to owner.
- Wrong-code copy varies across screens ("not correct" in Login and API, "not right" in Register.tsx:109, "wrong" in AddPhonePrompt.tsx:109). Login credential failure copy is "Email or password is incorrect" (Login.tsx:54) vs spec "Invalid email or password"; both generic.
- Phone reason text lacks terminal period (Register.tsx:414).

## Suggested next step
- APPROVE. Hand to QA; optionally add a 25th-birthday bracket boundary test and unify wrong-code copy.
