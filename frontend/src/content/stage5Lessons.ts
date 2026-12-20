import type { Lesson, Track } from '../types'

export const stage5Track: Track = {
  id: 'goals_and_investing',
  title: 'Goals and investing',
  summary: 'Saving for goals, a first home, investing basics, and retirement accounts.',
  learnLine: 'How to save toward a goal and the basics of investing and retirement accounts.',
  order: 5,
}

const REVIEWED_ON = '2026-12-20'
const RETIREMENT_SOURCE = {
  label: 'IRS: 401(k) and IRA limits for 2026',
  url: 'https://www.irs.gov/newsroom/401k-limit-increases-to-24500-for-2026-ira-limit-increases-to-7500',
}

export const stage5Lessons: Lesson[] = [
  {
    id: 'sinking-funds',
    title: 'Saving for a goal: sinking funds',
    track: 'goals_and_investing',
    xp: 15,
    factIds: [],
    sources: [{ label: 'CFPB: Budgeting and saving', url: 'https://www.consumerfinance.gov/consumer-tools/budgeting/' }],
    claims: 'evergreen',
    lastReviewed: REVIEWED_ON,
    body: [
      'A sinking fund is money set aside a little at a time for a cost you already know is coming. Car repairs, holiday gifts, an annual insurance bill, a trip, or a laptop are common examples. Instead of one large hit to your budget, the cost is spread across the months before it is due.',
      'The math is simple. Take the total you expect to need, then divide it by the number of months until you need it. That result is the monthly amount for that goal. If it feels too big, there are two levers: give the goal more time, or lower the target.',
      'Many people keep each goal in its own labeled savings bucket or sub-account, so a vacation fund is not quietly spent on groceries. Naming the goal makes the money easier to leave alone, and seeing a balance grow can make saving feel more concrete.',
      'A sinking fund is different from an emergency fund. An emergency fund covers surprises you cannot predict. A sinking fund covers expenses you can predict, even if you cannot say the exact amount. Keeping them separate helps you tell whether a withdrawal is a planned cost or a true emergency.',
      'Goals also differ in how long they take. Money needed within a short time is often kept somewhere that does not swing in value, while goals many years away are a different conversation, covered in the investing lessons. Questions to ask yourself: what is the goal, what is the date, and how much must go in each month to get there?',
    ],
    quiz: [
      {
        prompt: 'What is a sinking fund?',
        options: [
          'Money set aside gradually for a known future cost',
          'A fund that holds only emergency money',
          'A loan used to pay a large bill',
        ],
        correctIndex: 0,
        explanation: 'A sinking fund spreads a known cost across the months before it is due.',
      },
      {
        prompt: 'How do you find the monthly amount for a goal?',
        options: [
          'Divide the target total by the number of months until the date',
          'Multiply the target total by the number of months',
          'Wait and see what is left each month',
        ],
        correctIndex: 0,
        explanation: 'Total needed divided by months available gives the monthly amount to set aside.',
      },
      {
        prompt: 'How does a sinking fund differ from an emergency fund?',
        options: [
          'There is no difference',
          'A sinking fund covers predictable costs; an emergency fund covers surprises',
          'A sinking fund must be invested',
        ],
        correctIndex: 1,
        explanation: 'Keeping the two apart makes it clear whether a withdrawal is planned or a true emergency.',
      },
    ],
  },
  {
    id: 'first-home-costs',
    title: 'First home: costs beyond the price',
    track: 'goals_and_investing',
    xp: 15,
    factIds: [],
    sources: [
      { label: 'CFPB: Buying a house', url: 'https://www.consumerfinance.gov/owning-a-home/' },
      { label: 'HUD: Buying a home', url: 'https://www.hud.gov/topics/buying_a_home' },
    ],
    claims: 'evergreen',
    lastReviewed: REVIEWED_ON,
    body: [
      'The listing price of a home is only part of what it costs. Planning for the full picture helps avoid surprises, and it is a good reason to start a savings goal early.',
      'Upfront costs usually include a down payment, which is the share of the price you pay in cash at purchase. They also include closing costs, a bundle of fees paid at the end of the deal, such as lender fees, title and appraisal charges, and prepaid items. Moving costs and basic furnishing add to the total.',
      'Ongoing costs come after you move in. The monthly mortgage payment covers the loan, and it often includes property taxes and homeowners insurance paid through an escrow account. If the down payment is small, lenders may add mortgage insurance. Some communities add homeowners association dues.',
      'Then there is upkeep. Roofs, water heaters, appliances, and yards all need repair or replacement eventually. Many owners set aside a maintenance fund, which works like a sinking fund for the house. A renter usually does not pay these costs directly, so comparing rent to a mortgage payment alone leaves things out.',
      'Credit and income matter too. Lenders look at your credit history, your debts compared with your income, and how much you have saved. Some people check these well before they start looking at listings.',
      'Questions to ask: what is the full monthly cost, not just the loan payment? How much cash is needed on closing day? What is left in savings afterward? Housing counselors approved by the government can walk through these questions, often at low or no cost.',
    ],
    quiz: [
      {
        prompt: 'What are closing costs?',
        options: [
          'Fees paid at the end of the purchase, such as lender and title charges',
          'The monthly mortgage payment',
          'The price of repairs after moving in',
        ],
        correctIndex: 0,
        explanation: 'Closing costs are a bundle of fees paid when the purchase is finalized, separate from the down payment.',
      },
      {
        prompt: 'Which cost is easy to miss when comparing rent to a mortgage payment?',
        options: ['The down payment amount only', 'Maintenance and repairs', 'The name of the lender'],
        correctIndex: 1,
        explanation: 'Owners pay for upkeep directly, so a loan payment alone understates the monthly cost of owning.',
      },
      {
        prompt: 'What does an escrow account commonly cover?',
        options: [
          'Moving costs',
          'Property taxes and homeowners insurance paid with the monthly payment',
          'Furniture',
        ],
        correctIndex: 1,
        explanation: 'Lenders often collect taxes and insurance monthly and pay those bills on the owner\'s behalf.',
      },
    ],
  },
  {
    id: 'investing-basics',
    title: 'Investing basics: risk, time, diversification',
    track: 'goals_and_investing',
    xp: 15,
    factIds: [],
    sources: [{ label: 'Investor.gov: Introduction to investing', url: 'https://www.investor.gov/introduction-investing' }],
    claims: 'evergreen',
    lastReviewed: REVIEWED_ON,
    body: [
      'Investing means putting money into assets, such as company shares or bonds, with the hope that they grow in value over time. Unlike a savings account, investments can lose value, and no return is promised. That uncertainty is called risk.',
      'Risk and potential reward tend to move together. Assets that can grow more usually swing more along the way. Savings accounts are steadier, but their growth may not keep up with rising prices over long periods. Neither choice is free of tradeoffs.',
      'Time changes how risk feels. Money needed soon has little room to recover from a drop, which is why short-term goals are often kept in steadier places. Money that will not be touched for many years has more time to ride out ups and downs, although past results do not predict future ones.',
      'Diversification means spreading money across many different investments instead of relying on one. If one company struggles, a broad mix is less affected than a single holding. Diversification does not remove risk or prevent losses, but it can reduce the damage from any one bad outcome.',
      'Two more ideas help. Your risk tolerance is how much of a drop you could stomach without panic. Your risk capacity is how much loss your finances can absorb. They are not always the same, and both matter.',
      'Questions to ask: When will I need this money? How would I feel if the value fell sharply? What fees am I paying? For personal guidance, a fiduciary advisor, who is legally bound to act in a client\'s interest, can help.',
    ],
    quiz: [
      {
        prompt: 'What does diversification mean?',
        options: [
          'Putting all money in the best performing asset',
          'Spreading money across many different investments',
          'Moving money out of investments entirely',
        ],
        correctIndex: 1,
        explanation: 'A broad mix reduces the impact of any single investment doing poorly, though it does not remove risk.',
      },
      {
        prompt: 'Why are short-term goals often kept in steadier places than investments?',
        options: [
          'Investments are illegal for short goals',
          'There is little time to recover if the value drops',
          'Savings accounts always earn more',
        ],
        correctIndex: 1,
        explanation: 'A longer time horizon gives more room to recover from drops; a short one does not.',
      },
      {
        prompt: 'Which statement about investing is accurate?',
        options: [
          'Investments can lose value and returns are not promised',
          'Higher potential reward comes with no added risk',
          'Past results predict future results',
        ],
        correctIndex: 0,
        explanation: 'Risk and potential reward tend to move together, and past results do not predict future ones.',
      },
    ],
  },
  {
    id: 'index-funds-fees',
    title: 'Index funds and fees',
    track: 'goals_and_investing',
    xp: 15,
    factIds: [],
    sources: [
      { label: 'Investor.gov: Index funds', url: 'https://www.investor.gov/introduction-investing/investing-basics/investment-products/mutual-funds-and-exchange-traded-funds-etfs' },
      { label: 'FINRA: Mutual fund fees', url: 'https://www.finra.org/investors/investing/investment-products/mutual-funds' },
    ],
    claims: 'evergreen',
    lastReviewed: REVIEWED_ON,
    body: [
      'A fund pools money from many people and uses it to buy a basket of investments. One purchase can give you a small piece of many companies or bonds at once, which is a simple route to diversification.',
      'An index fund is a fund built to follow a market index, which is a published list of investments such as a group of large companies. It does not try to pick winners. It holds what the index holds. An actively managed fund, by contrast, has managers choosing investments in an attempt to beat the market, which usually costs more.',
      'Fees matter because they are charged every year whether the fund gains or loses. The expense ratio is the yearly fee, shown as a share of the money invested. A small difference in that fee can add up over decades, because less money stays invested to grow. Some funds also charge sales commissions, called loads, or trading costs.',
      'Index funds often have lower fees than actively managed funds, but not every one is cheap, and a low fee does not make a fund safe. An index fund still rises and falls with the market it follows. Different index funds hold very different things, so the name alone does not tell you the risk.',
      'Exchange-traded funds and mutual funds are two common ways funds are packaged. They differ in how they are bought and sold, and either can follow an index.',
      'Questions to ask: What index does this fund follow? What is the expense ratio? Are there sales charges? What does it hold? The fund\'s prospectus lists these details.',
    ],
    quiz: [
      {
        prompt: 'What is an index fund?',
        options: [
          'A fund that follows a published market index instead of picking investments',
          'A savings account with a fixed rate',
          'A fund that avoids all risk',
        ],
        correctIndex: 0,
        explanation: 'An index fund holds what its index holds, without managers trying to beat the market.',
      },
      {
        prompt: 'What is an expense ratio?',
        options: [
          'A one-time sign-up bonus',
          'The yearly fee charged by a fund, as a share of the money invested',
          'The tax owed on gains',
        ],
        correctIndex: 1,
        explanation: 'The fee comes out every year, so small differences can add up over a long time.',
      },
      {
        prompt: 'Does a low-fee index fund remove investment risk?',
        options: ['Yes, low fees mean low risk', 'No, it still rises and falls with its market', 'Only during the first year'],
        correctIndex: 1,
        explanation: 'Fees and risk are separate. An index fund moves with the market it follows.',
      },
    ],
  },
  {
    id: 'employer-plan-match',
    title: 'Employer plans and the 401(k) match',
    track: 'goals_and_investing',
    xp: 20,
    factIds: ['k401_employee_limit', 'k401_catch_up_limit'],
    sources: [RETIREMENT_SOURCE, { label: 'IRS: 401(k) plans', url: 'https://www.irs.gov/retirement-plans/401k-plans' }],
    claims: 'irs-confirmed',
    taxYear: 2026,
    lastReviewed: REVIEWED_ON,
    professionalNote: 'qualified_professional',
    body: [
      'A 401(k) is a retirement savings plan offered through an employer. Contributions come out of your paycheck and go into investments chosen from the plan\'s menu. Plans may be traditional, where contributions are generally made before income tax and taxed when withdrawn, or Roth, where contributions are made after tax and qualified withdrawals can be tax-free. Not every plan offers both.',
      'Many employers offer a match. A match means the employer adds money to your account based on what you contribute, up to a limit the plan sets. The formula varies by employer, so the plan documents spell it out. Some employers use vesting, which means you earn full ownership of the matched money over time, so leaving early can mean giving up part of it.',
      'For this tax year, the IRS limit on employee contributions to a 401(k) is {{fact:k401_employee_limit}}. People age 50 and over can add a catch-up amount of {{fact:k401_catch_up_limit}}. The match from your employer does not count toward the employee limit, though a separate overall limit applies to all contributions combined.',
      'Withdrawals before retirement age can come with income tax and an additional tax, with some exceptions. Plans can also limit loans and withdrawals.',
      'Tradeoffs to weigh include how much cash you need now, how the match works, what investment choices the plan offers, and what fees it charges. Questions to ask your plan administrator: What is the match formula? What is the vesting schedule? Is there a Roth option? What are the fees?',
    ],
    quiz: [
      {
        prompt: 'What is an employer match?',
        options: [
          'Money the employer adds to your account based on your contributions, under the plan rules',
          'A loan from your employer',
          'A tax refund on contributions',
        ],
        correctIndex: 0,
        explanation: 'The match formula and any limit are set by the employer\'s plan, so they differ from one plan to the next.',
      },
      {
        prompt: 'What does vesting mean?',
        options: [
          'The date the account must be closed',
          'Earning full ownership of employer contributions over time',
          'The fee charged on investments',
        ],
        correctIndex: 1,
        explanation: 'Leaving before you are fully vested can mean giving up part of the matched money.',
      },
      {
        prompt: 'Who can tell you the match formula and vesting schedule for your plan?',
        options: ['The plan documents and plan administrator', 'Any social media post', 'The IRS tax calendar'],
        correctIndex: 0,
        explanation: 'Match and vesting are set plan by plan, so the plan documents are the source.',
      },
    ],
  },
  {
    id: 'traditional-vs-roth-ira',
    title: 'Traditional vs Roth IRA',
    track: 'goals_and_investing',
    xp: 20,
    factIds: ['ira_contribution_limit', 'ira_catch_up_limit', 'roth_ira_phase_out_single', 'roth_ira_phase_out_joint'],
    sources: [RETIREMENT_SOURCE, { label: 'IRS: Individual retirement arrangements', url: 'https://www.irs.gov/retirement-plans/individual-retirement-arrangements-iras' }],
    claims: 'irs-confirmed',
    taxYear: 2026,
    lastReviewed: REVIEWED_ON,
    professionalNote: 'qualified_professional',
    body: [
      'An individual retirement account, or IRA, is a retirement account you open yourself, separate from an employer plan. The two common kinds differ mainly in when you pay tax.',
      'With a traditional IRA, contributions may be deductible, depending on income and whether you or a spouse has a workplace plan. Growth is not taxed along the way, and withdrawals in retirement are generally taxed as income. With a Roth IRA, contributions are made with money already taxed, growth is not taxed, and qualified withdrawals are tax-free.',
      'For this tax year, the IRS limit on total IRA contributions is {{fact:ira_contribution_limit}}, with an extra {{fact:ira_catch_up_limit}} allowed for people age 50 and over. The limit applies across all your IRAs combined, not to each one. You also need earned income to contribute.',
      'Roth IRAs add an income rule. For this tax year, the ability to contribute phases out between {{fact:roth_ira_phase_out_single}} for single filers and heads of household, and {{fact:roth_ira_phase_out_joint}} for married couples filing jointly. Within a range, the allowed amount shrinks; above it, direct Roth contributions are not allowed.',
      'The tradeoff is roughly this: a traditional IRA may lower taxes now and tax withdrawals later, while a Roth IRA gives no deduction now but can mean tax-free withdrawals later. Which fits depends on how your tax rate today compares with your expected rate in retirement, which no one can know for certain.',
      'Questions to ask: Is my contribution deductible? Does my income affect Roth eligibility? What are the rules for early withdrawals? A tax professional can answer these for your situation.',
    ],
    quiz: [
      {
        prompt: 'What is the main difference between a traditional and a Roth IRA?',
        options: [
          'When the money is taxed',
          'Only Roth accounts can hold investments',
          'Traditional accounts have no limit',
        ],
        correctIndex: 0,
        explanation: 'Traditional contributions may be deductible with taxed withdrawals; Roth contributions are taxed first, with qualified withdrawals tax-free.',
      },
      {
        prompt: 'Does the IRA limit apply to each IRA separately?',
        options: ['Yes, each account has its own limit', 'No, it applies across all your IRAs combined', 'Only for Roth accounts'],
        correctIndex: 1,
        explanation: 'The limit is a combined total across traditional and Roth IRAs.',
      },
      {
        prompt: 'What can affect whether you may contribute to a Roth IRA directly?',
        options: ['Your income', 'The month you open it', 'The brand of your bank'],
        correctIndex: 0,
        explanation: 'Roth contributions phase out as income rises through the published range.',
      },
    ],
  },
]
