import type { KeyFact } from '../types'

// Only figures confirmed on a primary source (irs.gov) belong here. Review each January.
// Unconfirmed: the exact irs.gov page path for the Trump account facts must be re-checked.
const TRUMP_ACCOUNT_SOURCE = 'https://www.irs.gov/trumpaccounts'

export const facts: Record<string, KeyFact> = {
  trump_seed_eligibility: {
    label: 'Government seed deposit',
    value: 'available for children born from 2025 through 2028 who have a Social Security number',
    taxYear: 2026,
    sourceUrl: TRUMP_ACCOUNT_SOURCE,
  },
  trump_annual_limit: {
    label: 'Annual contribution limit',
    value: '$5,000',
    taxYear: 2026,
    sourceUrl: TRUMP_ACCOUNT_SOURCE,
  },
  trump_form: {
    label: 'Form used to set up an account',
    value: 'Form 4547',
    taxYear: 2026,
    sourceUrl: TRUMP_ACCOUNT_SOURCE,
  },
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
