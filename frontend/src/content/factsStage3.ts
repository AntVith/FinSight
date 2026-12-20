import type { KeyFact } from '../types'

// Confirmed 2026-12-20 on irs.gov (Tax Topic 751, About Form W-4, Tax Withholding Estimator). Review each January.
const FICA_SOURCE = 'https://www.irs.gov/taxtopics/tc751'
const W4_SOURCE = 'https://www.irs.gov/forms-pubs/about-form-w-4'
const ESTIMATOR_SOURCE = 'https://www.irs.gov/individuals/tax-withholding-estimator'

export const factsStage3: Record<string, KeyFact> = {
  fica_social_security_rate: {
    label: 'Social Security tax rate, employee share',
    value: '6.2% of wages, matched by the employer',
    taxYear: 2027,
    sourceUrl: FICA_SOURCE,
  },
  fica_medicare_rate: {
    label: 'Medicare tax rate, employee share',
    value: '1.45% of wages, matched by the employer',
    taxYear: 2027,
    sourceUrl: FICA_SOURCE,
  },
  fica_wage_base: {
    label: 'Social Security wage base',
    value: '$192,300',
    taxYear: 2027,
    sourceUrl: FICA_SOURCE,
  },
  fica_additional_medicare: {
    label: 'Additional Medicare Tax withholding',
    value: '0.9% on wages above $200,000, with no employer match',
    taxYear: 2027,
    sourceUrl: FICA_SOURCE,
  },
  w4_purpose: {
    label: 'What Form W-4 is for',
    value: 'so that your employer can withhold the correct federal income tax from your pay',
    taxYear: 2027,
    sourceUrl: W4_SOURCE,
  },
  w4_revisit_timing: {
    label: 'When to revisit your W-4',
    value: 'each year and when your personal or financial situation changes',
    taxYear: 2027,
    sourceUrl: W4_SOURCE,
  },
  withholding_estimator: {
    label: 'IRS withholding tool',
    value: 'the Tax Withholding Estimator, which can produce a pre-filled Form W-4 for you to give to your employer',
    taxYear: 2027,
    sourceUrl: ESTIMATOR_SOURCE,
  },
}
