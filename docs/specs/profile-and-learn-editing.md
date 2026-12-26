# Spec: Edit and clear profile answers and Learn data

- Slug: profile-and-learn-editing
- Status: draft
- Branch: agent/feature-backlog-specs, base SHA f454116
- Builds on: `signup-profile.md`, `account-polish.md` (item 1), `financial-literacy-tab.md`

## Problem
Profile answers (employment, income range, how you heard about us, goals) cannot be edited once saved. The General tab points to the Finish your profile prompt, which no longer appears once any answer is saved. Learn can reset progress and remove all Learn answers behind the scenes, but there is no button for either.

## User value
- Users can correct or remove what FinSight knows about them, one answer at a time.
- Users can start Learn over.

## Scope
- Editable profile answers on Account > General, including clearing each one.
- "Reset progress" and "Remove all answers" on the Learn You tab.
- Remove the line "Profile answers are updated from the Finish your profile prompt."

## UX details

### Account > General, "Your profile answers"
- Its own form under the personal details form, with its own save button.
- "Employment status", "Income range" and "How you heard about us" are selects with "Not set" as the first option. Choosing "Not set" clears that answer. Option labels match the Finish your profile prompt.
- "Financial goals" are checkboxes, "Choose up to 5." Unchecking all clears goals.
- Income helper: "Ranges only. We never ask for an exact figure."
- "Save answers" and "Discard changes" appear only when something changed. While saving: "Saving…".
- Success: "Saved." Failure: "We could not save your answers. Try again." Edits stay on screen after a failure.
- Personalization off: the section shows "Turn on personalized insights to add profile answers." with the link "Go to Privacy".
- Loading and error states are the tab's existing ones.

### Learn, You tab
- "About you" keeps its per-answer "Edit" and "Remove".
- When at least one Learn answer is set, "About you" also shows "Remove all answers".
  - Dialog title: "Remove all Learn answers?" Body: "This removes your monthly income range, children and student loan answers from Learn. Your lesson progress stays." Buttons: "Cancel" (default focus), "Remove answers". While working: "Removing…".
  - Success: "Your Learn answers were removed." Failure: "Could not remove your answers. Try again."
- When at least one lesson is complete, a "Reset progress" text button sits below the level card area.
  - Dialog title: "Reset your Learn progress?" Body: "All completed lessons will be cleared. Your XP, level and badges go back to the start. Your Learn answers stay. This cannot be undone." Buttons: "Cancel" (default focus), "Reset progress". While working: "Resetting…".
  - Success: "Your progress was reset." Failure: "Could not reset your progress. Try again."
- Empty states: with no answers or no completed lessons, the matching button is not shown. With a load error, neither is shown.

### Two separate sets of answers
Account profile answers (yearly income range and so on) and Learn answers (monthly income range and so on) are stored separately. Clearing one does not change the other.

### Demo account
- General: answers are read-only, no save button, note "The demo account is read-only."
- Learn: "Reset progress" and "Remove all answers" are not shown.
- The server rejects profile changes, progress reset and Learn answer removal from the demo account.

## Proposed API behavior (user point of view)
| Request | Behavior |
| --- | --- |
| `PUT /api/profile` | An answer sent as `null` is cleared; an answer left out is unchanged; `financial_goals: []` clears goals. Today `null` leaves the answer unchanged, so this is a contract change to record in `backend/openapi.yaml`. `403` for the demo account. |
| `DELETE /api/learn/progress` | Existing. Clears all completed lessons. |
| `DELETE /api/learn/profile` | Existing. Removes all Learn answers. |

## Non-goals
- No new profile or Learn questions, and no changes to option lists.
- No editing of email or date of birth.
- No change to what turning personalization off does.
- No reset of a single lesson.
- No merging of profile and Learn answers.

## Acceptance criteria
1. Given personalization is on and answers are saved, when the user opens General, then each control shows the saved value.
2. Given a changed answer, when the user presses "Save answers", then only changed fields are sent, "Saved." appears, and a reload shows the new value.
3. Given a saved employment status, income range or referral source, when the user picks "Not set" and saves, then that answer is empty after reload and the other answers are unchanged.
4. Given saved goals, when the user unchecks all and saves, then goals are empty after reload.
5. Given 5 goals are checked, when the user looks at the rest, then they are disabled.
6. Given no change, when the section renders, then "Save answers" and "Discard changes" are absent; after "Discard changes" the saved values return.
7. Given the save fails, when the error appears, then the user's edits are still shown.
8. Given personalization is off, when General renders, then the turn-on note and Privacy link show instead of the controls.
9. Given all profile answers were cleared on General, when the user next opens the dashboard, then the Finish your profile prompt does not reappear (see open question 1).
10. Given at least one completed lesson, when the user confirms "Reset progress", then completed lessons are empty, XP and level return to the start, badges are unearned, Learn answers are unchanged, and this survives a reload.
11. Given at least one Learn answer, when the user confirms "Remove all answers", then all three are empty, progress is unchanged, "Picked for you" and "Your numbers" update to match, and this survives a reload.
12. Given either Learn dialog, when the user presses "Cancel" or Escape, then no request is sent.
13. Given a reset or removal fails, when the request returns, then the data on screen is unchanged, the failure message shows, and no success message shows.
14. Given no completed lessons or no Learn answers, when the You tab renders, then the matching button is absent.
15. Given the demo account, when General and Learn render, then controls are as described above and the server rejects the three write requests with `403`.
16. Given keyboard only use at 390px in light and dark themes, when the new controls are used, then every control is labelled and reachable, and dialogs trap and restore focus.

## Risks
Human gates:
- Auth code: none expected. Profile answers are personal data but not financial or Plaid data.
- Migrations: none expected, since clearing uses existing columns. Engineering to confirm.
- Dependencies, env vars, deploy config: none expected.

Other risks:
- The `PUT /api/profile` change must keep existing callers (the prompt, Privacy toggles, name and phone form) behaving as before.
- Reset is irreversible; the dialog says so.

## Open questions
1. After a user clears every answer, should the Finish your profile prompt return? Proposed: no; treat it as dismissed. If reappearing is fine, drop criterion 9.
2. Is "Reset progress" wanted for all users, or is it mainly a testing aid that should be left out of the interface? Proposed: offer it, with the confirmation.
