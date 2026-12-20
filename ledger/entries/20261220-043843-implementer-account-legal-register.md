# impl: account-legal-register

- Role: impl
- Task: Step 6, legal pages and single-checkbox Register
- Branch: agent/account-settings
- Commit SHA(s): 24a8d9d
- Status: done

## Files changed
```
 frontend/src/content/legal.ts             | 59 +++++++++++++++++++++++++++++++
 frontend/src/views/Landing.tsx            |  8 ++++-
 frontend/src/views/PrivacyPolicy.test.tsx | 29 +++++++++++++++
 frontend/src/views/PrivacyPolicy.tsx      | 31 +++++++++++++++-
 frontend/src/views/Register.test.tsx      | 34 +++++++-----------
 frontend/src/views/Register.tsx           | 37 ++++++-------------
 frontend/src/views/Terms.test.tsx         | 21 +++++++++++
 frontend/src/views/Terms.tsx              | 31 +++++++++++++++-
 8 files changed, 199 insertions(+), 51 deletions(-)
```

## Commands run
```
npm run lint -> pass
npx tsc -b -> pass
npm test -> fail (1 of 639 per run; sibling-owned App/Dashboard tests, e.g. App.test /account/privacy heading)
vitest Register/Terms/PrivacyPolicy/Landing -> pass
```

## Not done / skipped
- Full-suite green blocked by sibling in-progress work (not my files).

## Research used
- none

## Risks and open questions
- Register submits age_consent_personalization true silently; terms checkbox links open in a new tab.

## Suggested next step
- Re-run full suite after sibling steps land.
