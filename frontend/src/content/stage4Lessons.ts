import type { Lesson, Track } from '../types'

export const stage4Track: Track = {
  id: 'debt_and_student_loans',
  title: 'Debt and student loans',
  summary: 'What borrowing costs, ways to pay debt down, and student loan basics.',
  learnLine: 'What borrowing really costs, how to order debt payoff, and how student loans work.',
  order: 4,
}

const STAGE4_REVIEWED_ON = '2026-12-20'

export const stage4Lessons: Lesson[] = [
  {
    id: 'what-borrowing-costs',
    title: 'What borrowing really costs: APR',
    track: 'debt_and_student_loans',
    xp: 15,
    factIds: [],
    sources: [
      { label: 'CFPB: What is APR', url: 'https://www.consumerfinance.gov/ask-cfpb/what-is-the-difference-between-a-credit-cards-interest-rate-and-its-apr-en-47/' },
      { label: 'CFPB: Loans and credit', url: 'https://www.consumerfinance.gov/consumer-tools/' },
    ],
    claims: 'evergreen',
    lastReviewed: STAGE4_REVIEWED_ON,
    body: [
      'When you borrow, you pay back more than you took. The extra is the cost of borrowing, and the clearest way to compare it is the annual percentage rate, or APR. APR expresses the yearly cost of a loan as a rate, and it can include some fees as well as interest, so it is usually a fairer comparison than the interest rate alone.',
      'A lower APR means a cheaper loan, all else equal. Two loans for the same amount can cost very different totals because of their APRs and how long they last. A longer term usually means a smaller monthly payment but more interest paid overall, because the balance stays outstanding for more months.',
      'Interest is charged on the balance you still owe. Paying only the minimum on a card keeps most of the balance in place, so interest keeps being charged on nearly the same amount month after month. Some debts compound, meaning unpaid interest is added to the balance and then earns interest itself.',
      'Fees matter too. Origination fees, late fees, and annual fees raise the real cost, and a loan with a low advertised rate can still cost more than a plain loan with a slightly higher one. Lenders in the United States must show the APR before you sign, which makes side by side comparison possible.',
      'Questions worth asking before borrowing: What is the APR, and is it fixed or variable? What fees apply? What is the total I will have paid by the end? What happens if a payment is late? The answers turn a monthly payment into a full price.',
    ],
    quiz: [
      {
        prompt: 'What does APR express?',
        options: ['The yearly cost of borrowing as a rate', 'The monthly payment amount', 'The size of the loan'],
        correctIndex: 0,
        explanation: 'APR states the yearly cost of a loan as a rate and can include some fees, which makes loans easier to compare.',
      },
      {
        prompt: 'What is the usual tradeoff of a longer loan term?',
        options: ['A larger payment and less interest', 'A smaller payment and more interest overall', 'No change in total cost'],
        correctIndex: 1,
        explanation: 'A longer term spreads payments out, but the balance is outstanding longer, so more interest builds up.',
      },
      {
        prompt: 'Why does paying only the minimum on a card keep costs high?',
        options: ['Interest is charged on a balance that barely shrinks', 'The card cancels interest', 'Minimums are always larger than the interest'],
        correctIndex: 0,
        explanation: 'Because most of the balance stays, interest keeps being charged on almost the same amount each month.',
      },
    ],
  },
  {
    id: 'debt-payoff-order',
    title: 'Paying down debt: avalanche vs snowball',
    track: 'debt_and_student_loans',
    xp: 15,
    factIds: [],
    sources: [
      { label: 'CFPB: Ways to pay down debt', url: 'https://www.consumerfinance.gov/consumer-tools/debt-collection/' },
      { label: 'FTC: Managing debt', url: 'https://consumer.ftc.gov/articles/managing-debt' },
    ],
    claims: 'evergreen',
    lastReviewed: STAGE4_REVIEWED_ON,
    body: [
      'With more than one debt, a common question is which to pay extra on first. Two well known orders exist, and both start the same way: pay at least the minimum on every debt, then put any extra money toward one chosen debt.',
      'The avalanche order targets the debt with the highest interest rate first. Because the costliest debt shrinks first, avalanche usually results in the least total interest paid and often the shortest time to be debt free.',
      'The snowball order targets the smallest balance first, whatever its rate. Clearing a small debt quickly removes a payment and gives a visible win, which some people find easier to stick with. It can cost more in interest than avalanche, but a plan that is followed can beat a cheaper plan that is dropped.',
      'In both orders, when a debt is cleared, the money that was going to it rolls into the next target. That rolling step is what speeds things up over time.',
      'Neither order is right for everyone. Rates, balances, and how motivated someone feels all matter. Trying small made-up numbers under both orders shows the months and interest side by side.',
      'Before extra payments, it helps to check each debt for prepayment penalties and to keep a small cash cushion so one surprise bill does not push a payment late.',
    ],
    quiz: [
      {
        prompt: 'Which debt does the avalanche order target first?',
        options: ['The smallest balance', 'The highest interest rate', 'The oldest debt'],
        correctIndex: 1,
        explanation: 'Avalanche goes after the highest rate first, which usually minimizes total interest.',
      },
      {
        prompt: 'What is a common reason people choose the snowball order?',
        options: ['It always costs the least interest', 'Clearing small debts early can keep motivation up', 'It ignores minimum payments'],
        correctIndex: 1,
        explanation: 'Quick wins from clearing small balances can help people keep going, even if the total interest is higher.',
      },
      {
        prompt: 'What happens to a cleared debt payment in both orders?',
        options: ['It is spent elsewhere', 'It rolls into the next target debt', 'It is paused'],
        correctIndex: 1,
        explanation: 'Rolling freed-up payments into the next debt is what speeds up payoff.',
      },
    ],
  },
  {
    id: 'student-loans-basics',
    title: 'Student loans: federal vs private basics',
    track: 'debt_and_student_loans',
    xp: 20,
    factIds: [],
    sources: [
      { label: 'Federal Student Aid: Types of loans', url: 'https://studentaid.gov/understand-aid/types/loans' },
      { label: 'CFPB: Student loans', url: 'https://www.consumerfinance.gov/consumer-tools/student-loans/' },
    ],
    claims: 'evergreen',
    lastReviewed: STAGE4_REVIEWED_ON,
    professionalNote: 'qualified_professional',
    body: [
      'Student loans come in two broad kinds. Federal loans are made by the government under rules set by law. Private loans are made by banks, credit unions, or other lenders under the terms of a contract.',
      'Federal loans usually have rates set by law, and many do not require a credit check for most borrowers. They also come with features such as income-driven repayment options, deferment or forbearance in some situations, and certain forgiveness programs. The details of these programs change over time, so the official site is the place to check what applies now.',
      'Private loans vary by lender. Rates can be fixed or variable, and approval and rate often depend on credit history, or on a co-signer who agrees to repay if the borrower does not. Private loans generally offer fewer protections and fewer options if payments become hard.',
      'Common vocabulary: the servicer is the company that collects payments and answers questions; principal is the amount borrowed; interest may accrue while a borrower is in school, depending on the loan type; capitalization means unpaid interest is added to the principal.',
      'Questions to ask: Is this loan federal or private? Is the rate fixed or variable? Does interest accrue during school? What happens if payments become hard to make? Who is the servicer, and how do I reach them?',
      'Rules differ by loan type and date of origination, so for a specific loan, the servicer or an official student aid resource can confirm what applies.',
    ],
    quiz: [
      {
        prompt: 'Who makes federal student loans?',
        options: ['Private banks only', 'The government', 'Credit bureaus'],
        correctIndex: 1,
        explanation: 'Federal student loans are made by the government under rules set by law.',
      },
      {
        prompt: 'What is a servicer?',
        options: ['The company that collects payments and answers questions', 'The school that was attended', 'A loan co-signer'],
        correctIndex: 0,
        explanation: 'A servicer handles billing and borrower questions for a loan.',
      },
      {
        prompt: 'What does capitalization mean for a loan?',
        options: ['Interest is waived', 'Unpaid interest is added to the principal', 'The loan is moved to a new lender'],
        correctIndex: 1,
        explanation: 'When unpaid interest is capitalized, it joins the principal, so later interest is charged on a larger amount.',
      },
    ],
  },
  {
    id: 'student-loan-interest-deduction',
    title: 'Student loan interest deduction and tax-time help',
    track: 'debt_and_student_loans',
    xp: 20,
    factIds: ['student_loan_interest_max', 'student_loan_interest_form'],
    sources: [
      { label: 'IRS: Student loan interest deduction', url: 'https://www.irs.gov/taxtopics/tc456' },
      { label: 'IRS: Free tax help', url: 'https://www.irs.gov/filing/free-tax-return-preparation-for-qualifying-taxpayers' },
    ],
    claims: 'irs-confirmed',
    taxYear: 2025,
    lastReviewed: STAGE4_REVIEWED_ON,
    body: [
      'Paying interest on a student loan can sometimes lower the income that is taxed. The IRS describes a deduction for student loan interest, which reduces taxable income rather than the tax bill itself. It applies to interest, not to the amount borrowed.',
      'According to the IRS, the amount that can be deducted is {{fact:student_loan_interest_max}}. The deduction can be claimed without itemizing, which means it is available even to people who take the standard deduction.',
      'Not everyone can claim it. The IRS says a person who files as married filing separately cannot, and neither can someone who is claimed as a dependent on another return. An income limit also applies, and the IRS sets it each year, so the current figure is found in the IRS publication for the year in question rather than in this lesson.',
      'The loan itself must be a qualified student loan, meaning it was taken out solely to pay qualified higher education costs for the borrower, a spouse, or a dependent. Interest on other kinds of debt does not count.',
      'Lenders and servicers report interest paid on {{fact:student_loan_interest_form}}, which is generally sent to borrowers who paid enough interest in the year. Having it on hand makes filing simpler, and its figure can be compared with the loan account records.',
      'Tax questions can be hard to sort out alone. The IRS lists free tax preparation help for people who qualify, and a qualified tax professional can say whether the deduction fits a particular return.',
    ],
    quiz: [
      {
        prompt: 'What does a deduction for student loan interest reduce?',
        options: ['The income that is taxed', 'The loan principal', 'The interest rate'],
        correctIndex: 0,
        explanation: 'A deduction lowers taxable income; it does not change the loan itself.',
      },
      {
        prompt: 'Which form reports student loan interest paid?',
        options: ['Form 1098-E', 'Form W-4', 'Form 4547'],
        correctIndex: 0,
        explanation: 'Form 1098-E is the Student Loan Interest Statement sent by the lender or servicer.',
      },
      {
        prompt: 'Who generally cannot claim the deduction?',
        options: ['Anyone who pays interest', 'Someone claimed as a dependent on another return', 'Anyone with a federal loan'],
        correctIndex: 1,
        explanation: 'The IRS says a person claimed as a dependent on someone else\'s return cannot claim it, and neither can married filing separately filers.',
      },
    ],
  },
]
