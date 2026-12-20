import type { KeyFact } from '../types'
import { factsStage3 } from './factsStage3'
import { factsStage4 } from './factsStage4'
import { factsStage5 } from './factsStage5'

// Only figures confirmed on a primary source (irs.gov) belong here. Review each January.
// Confirmed 2026-12-18 on irs.gov/trumpaccounts, trumpaccounts.gov, the Form 4547 page, and the IRS 2026 inflation adjustments release.
const TRUMP_ACCOUNT_SOURCE = 'https://www.irs.gov/trumpaccounts'
const TAX_INFLATION_SOURCE =
  'https://www.irs.gov/newsroom/irs-releases-tax-inflation-adjustments-for-tax-year-2026-including-amendments-from-the-one-big-beautiful-bill'

export const facts: Record<string, KeyFact> = {
  trump_seed_eligibility: {
    label: 'Government seed deposit',
    value:
      'a one-time $1,000 federal contribution for eligible children who are U.S. citizens, born January 1, 2025 through December 31, 2028, with a valid Social Security number',
    taxYear: 2026,
    sourceUrl: TRUMP_ACCOUNT_SOURCE,
  },
  trump_annual_limit: {
    label: 'Annual contribution limit',
    value: 'up to $5,000 per child per year from family and friends once the account is claimed',
    taxYear: 2026,
    sourceUrl: TRUMP_ACCOUNT_SOURCE,
  },
  trump_form: {
    label: 'Form for electing the pilot contribution and opening an account',
    value: 'Form 4547',
    taxYear: 2026,
    sourceUrl: 'https://www.irs.gov/forms-pubs/about-form-4547',
  },
  standard_deduction_single: {
    label: 'Standard deduction, single or married filing separately',
    value: '$16,100',
    taxYear: 2026,
    sourceUrl: TAX_INFLATION_SOURCE,
  },
  standard_deduction_joint: {
    label: 'Standard deduction, married filing jointly',
    value: '$32,200',
    taxYear: 2026,
    sourceUrl: TAX_INFLATION_SOURCE,
  },
  standard_deduction_head_of_household: {
    label: 'Standard deduction, head of household',
    value: '$24,150',
    taxYear: 2026,
    sourceUrl: TAX_INFLATION_SOURCE,
  },
  ...factsStage3,
  ...factsStage4,
  ...factsStage5,
}

/** Replaces `{{fact:<id>}}` tokens with fact values; throws on an unknown id. */
export const resolveFacts = (text: string, source: Record<string, KeyFact> = facts): string =>
  text.replace(/\{\{fact:([a-z0-9_]+)\}\}/g, (_match, factId: string) => {
    const fact = source[factId]
    if (!fact) {
      throw new Error(`content: unknown fact id ${factId}`)
    }
    return fact.value
  })
