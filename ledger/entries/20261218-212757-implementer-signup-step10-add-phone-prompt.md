# implementer signup-step10-add-phone-prompt

- Role: impl
- Branch: agent/signup-phone-2fa
- Start SHA: 31f65e671ac3a5521a22159bfb4d7a1bb8cf8e57
- Commit: e45b09a

## Summary
Step 10: AddPhonePrompt non-modal banner on Dashboard for accounts with phone_verified false. Hidden for demo session (isDemoSession, no fetch). Add phone, Not now, US/CA number form, shared PhoneCodeStep, 409 hides, 400/429 plain copy, masked phone only. Dashboard.test count of profile fetches updated 1 to 2 (modal plus banner).

## Files changed
 .../AddPhonePrompt/AddPhonePrompt.test.tsx         | 183 +++++++++++++++++
 .../components/AddPhonePrompt/AddPhonePrompt.tsx   | 216 +++++++++++++++++++++
 frontend/src/views/Dashboard.test.tsx              |   3 +-
 frontend/src/views/Dashboard.tsx                   |   2 +
 4 files changed, 403 insertions(+), 1 deletion(-)

## Commands run
- cd frontend && npx tsc -b: pass
- npm run lint: pass
- npm test: pass, 64 files, 477 tests
- npm run build: pass
- npm run test:coverage: pass, all files 94.54 stmts; AddPhonePrompt 88.31; Dashboard 98.44

## Deferred
None.
