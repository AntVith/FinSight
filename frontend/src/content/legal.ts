export interface LegalSection {
  heading: string
  paragraphs: string[]
}

// Must match the backend termsVersion constant; changing it is an auth-code change.
export const LEGAL_VERSION = 'v1-sandbox'
export const LEGAL_LAST_UPDATED = 'December 20, 2026'
export const LEGAL_BANNER = 'This is a demo, not legal advice. FinSight is a sandbox project.'
export const DATA_REQUEST_CONTACT =
  'Data requests are not available in this demo; no real personal data is held.'

export const TERMS_SECTIONS: LegalSection[] = [
  {
    heading: 'About this demo',
    paragraphs: [
      'FinSight is a sandbox project that shows how a personal finance analyzer works. It is not a real financial service.',
    ],
  },
  {
    heading: 'Use of the service',
    paragraphs: [
      'Use the demo for exploring and testing only. Do not enter real bank credentials, real account numbers, or other real personal data.',
      'Banks are connected through Plaid test institutions, so no real accounts or money are involved.',
    ],
  },
  {
    heading: 'No financial advice',
    paragraphs: [
      'Insights are generated automatically for demonstration. They are not financial, tax, or legal advice.',
    ],
  },
  {
    heading: 'No warranty',
    paragraphs: [
      'The demo is provided as is. It may change, reset, or go offline at any time without notice.',
    ],
  },
]

export const PRIVACY_SECTIONS: LegalSection[] = [
  {
    heading: 'What this demo holds',
    paragraphs: [
      'Sign-up asks for a name, email, date of birth, and an optional phone number. Use fake details; none of it needs to be real.',
      'Transactions come from Plaid test banks and contain no real financial data.',
    ],
  },
  {
    heading: 'How data is used',
    paragraphs: [
      'Your details are used to run the demo and to generate sample insights. Product news and personalization preferences can be changed in your account settings under Privacy.',
    ],
  },
  {
    heading: 'Data requests',
    paragraphs: [DATA_REQUEST_CONTACT],
  },
]
