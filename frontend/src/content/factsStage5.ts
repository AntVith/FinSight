import type { KeyFact } from '../types'

// Confirmed 2026-12-20 on the IRS news release for the 2026 retirement plan limits (irs.gov).
const RETIREMENT_LIMITS_SOURCE = 'https://www.irs.gov/newsroom/401k-limit-increases-to-24500-for-2026-ira-limit-increases-to-7500'

export const factsStage5: Record<string, KeyFact> = {
  k401_employee_limit: {
    label: '401(k) employee deferral limit',
    value: '$24,500',
    taxYear: 2026,
    sourceUrl: RETIREMENT_LIMITS_SOURCE,
  },
  k401_catch_up_limit: {
    label: '401(k) catch-up limit, age 50 and over',
    value: '$8,000',
    taxYear: 2026,
    sourceUrl: RETIREMENT_LIMITS_SOURCE,
  },
  ira_contribution_limit: {
    label: 'IRA contribution limit',
    value: '$7,500',
    taxYear: 2026,
    sourceUrl: RETIREMENT_LIMITS_SOURCE,
  },
  ira_catch_up_limit: {
    label: 'IRA catch-up limit, age 50 and over',
    value: '$1,100',
    taxYear: 2026,
    sourceUrl: RETIREMENT_LIMITS_SOURCE,
  },
  roth_ira_phase_out_single: {
    label: 'Roth IRA income phase-out range, single or head of household',
    value: '$153,000 to $168,000',
    taxYear: 2026,
    sourceUrl: RETIREMENT_LIMITS_SOURCE,
  },
  roth_ira_phase_out_joint: {
    label: 'Roth IRA income phase-out range, married filing jointly',
    value: '$242,000 to $252,000',
    taxYear: 2026,
    sourceUrl: RETIREMENT_LIMITS_SOURCE,
  },
}
