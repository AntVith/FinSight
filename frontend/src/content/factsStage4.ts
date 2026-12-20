import type { KeyFact } from '../types'

// Confirmed 2026-12-20 on irs.gov/taxtopics/tc456, which describes interest paid in tax year 2025.
// The income limit for this deduction is set annually and is not stated on that page, so it is deliberately not a fact here.
const STUDENT_LOAN_INTEREST_SOURCE = 'https://www.irs.gov/taxtopics/tc456'

export const factsStage4: Record<string, KeyFact> = {
  student_loan_interest_max: {
    label: 'Student loan interest deduction, maximum',
    value: 'the lesser of $2,500 or the interest actually paid during the year',
    taxYear: 2025,
    sourceUrl: STUDENT_LOAN_INTEREST_SOURCE,
  },
  student_loan_interest_form: {
    label: 'Statement of student loan interest paid',
    value: 'Form 1098-E',
    taxYear: 2025,
    sourceUrl: STUDENT_LOAN_INTEREST_SOURCE,
  },
}
