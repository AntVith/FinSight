import type { Lesson, Track } from '../types'
import { stage3Lessons, stage3Track } from './stage3Lessons'
import { stage4Lessons, stage4Track } from './stage4Lessons'
import { stage5Lessons, stage5Track } from './stage5Lessons'

export const REVIEWED_ON = '2026-12-18'
const TAX_YEAR = 2026

const TRUMP_SOURCE = { label: 'IRS: Trump accounts', url: 'https://www.irs.gov/trumpaccounts' }

const stageOneAndTwoLessons: Lesson[] = [
  {
    id: 'debit-vs-credit',
    title: 'Debit cards vs credit cards',
    track: 'money_foundations',
    xp: 10,
    factIds: [],
    sources: [{ label: 'CFPB: Credit cards', url: 'https://www.consumerfinance.gov/consumer-tools/credit-cards/' }],
    claims: 'evergreen',
    lastReviewed: REVIEWED_ON,
    body: [
      'A debit card spends money you already have. Each purchase pulls cash straight from your checking account, so you cannot spend more than the balance unless your bank allows an overdraft, which often costs a fee.',
      'A credit card spends the bank\'s money, which you repay later. If you pay the full statement balance by the due date, you usually pay no interest. If you carry a balance, interest is added, and credit card rates are typically much higher than rates on savings accounts.',
      'Credit cards also build a credit history. Paying on time and keeping your balance well below your limit helps your credit score, which can affect loan rates, renting, and some jobs. Debit cards do not build credit.',
      'Fraud protection differs too. With a credit card, a disputed charge is the bank\'s money while it is investigated. With a debit card, the money has already left your account, so it can take time to get back.',
      'A simple habit: treat a credit card like a debit card. Only charge what you could pay today, and set the card to pay the full balance automatically each month.',
    ],
    quiz: [
      {
        prompt: 'Where does the money come from when you pay with a debit card?',
        options: ['The bank\'s credit line', 'Your checking account', 'A future paycheck'],
        correctIndex: 1,
        explanation: 'Debit purchases pull from the cash already in your checking account.',
      },
      {
        prompt: 'What usually avoids credit card interest?',
        options: ['Paying only the minimum', 'Paying the full statement balance by the due date', 'Using the card less than once a week'],
        correctIndex: 1,
        explanation: 'Paying the full statement balance on time normally means no interest is charged on purchases.',
      },
      {
        prompt: 'Which card helps build a credit history?',
        options: ['Debit card', 'Credit card used and paid on time', 'Neither'],
        correctIndex: 1,
        explanation: 'Credit cards report payment behavior to credit bureaus. Debit cards do not.',
      },
    ],
  },
  {
    id: 'account-types',
    title: 'Checking, savings, and other account types',
    track: 'money_foundations',
    xp: 10,
    factIds: [],
    sources: [{ label: 'FDIC: Deposit insurance', url: 'https://www.fdic.gov/resources/deposit-insurance/' }],
    claims: 'evergreen',
    lastReviewed: REVIEWED_ON,
    body: [
      'A checking account is for everyday spending. It connects to your debit card, bill payments, and direct deposit. It usually earns little or no interest, so keep only what you expect to spend soon.',
      'A savings account is for money you do not plan to spend right away. It typically pays more interest than checking and makes you think twice before spending, because moving the money takes a step. High-yield savings accounts, often at online banks, usually pay more than traditional ones.',
      'Other deposit accounts include certificates of deposit, which lock your money for a set time in exchange for a fixed rate, and money market accounts, which mix savings-style interest with limited check writing.',
      'Retirement accounts and brokerage accounts are different. They hold investments, which can rise or fall in value, and they are not the same as bank deposits.',
      'Deposits at insured banks and credit unions are protected up to a limit per depositor, per institution, per ownership category. Check that your bank or credit union is covered before you open an account.',
      'A common setup is one checking account for bills and spending, plus one savings account for your emergency fund and short-term goals.',
    ],
    quiz: [
      {
        prompt: 'Which account is best for day-to-day bills and spending?',
        options: ['Checking', 'Certificate of deposit', 'Brokerage'],
        correctIndex: 0,
        explanation: 'Checking is built for frequent deposits, payments, and debit card use.',
      },
      {
        prompt: 'What is the tradeoff of a certificate of deposit?',
        options: ['It has no interest', 'Your money is locked for a set time', 'It is never insured'],
        correctIndex: 1,
        explanation: 'You agree to leave the money in place for a term in exchange for a fixed rate.',
      },
      {
        prompt: 'Which statement is true about investment accounts?',
        options: ['They can lose value', 'They are the same as savings', 'They never change in value'],
        correctIndex: 0,
        explanation: 'Investments can rise or fall in value, unlike insured bank deposits.',
      },
    ],
  },
  {
    id: 'budget-50-30-20',
    title: 'Budgeting with the 50/30/20 rule',
    track: 'money_foundations',
    xp: 15,
    factIds: [],
    sources: [{ label: 'CFPB: Budgeting', url: 'https://www.consumerfinance.gov/consumer-tools/budgeting/' }],
    claims: 'evergreen',
    lastReviewed: REVIEWED_ON,
    body: [
      'The 50/30/20 rule is a simple way to split your take-home pay, which is what lands in your account after taxes. Half goes to needs, thirty percent to wants, and twenty percent to saving and paying down debt.',
      'Needs are costs you cannot easily skip: rent, groceries, utilities, transportation to work, insurance, and minimum debt payments. Wants are things you choose: dining out, subscriptions, hobbies, and trips.',
      'Say you take home 1,000 dollars a month. The rule suggests about 500 for needs, 300 for wants, and 200 for savings. Those are targets, not laws. In an expensive city, needs may take more, and that is fine.',
      'If needs are above half of your pay, look for the biggest lever first, usually housing or transportation. If you cannot save twenty percent, start with whatever you can. Even a small, steady amount builds the habit.',
      'Review your spending once a month. Compare what you planned with what happened, then adjust. A budget is a tool you revise, not a test you pass or fail.',
    ],
    quiz: [
      {
        prompt: 'In the 50/30/20 rule, what does the 50 cover?',
        options: ['Wants', 'Needs', 'Savings'],
        correctIndex: 1,
        explanation: 'Fifty percent is the target for needs such as rent, groceries, and utilities.',
      },
      {
        prompt: 'With 1,000 dollars of take-home pay, about how much is the savings target?',
        options: ['100 dollars', '200 dollars', '500 dollars'],
        correctIndex: 1,
        explanation: 'Twenty percent of 1,000 dollars is 200 dollars.',
      },
      {
        prompt: 'What should you do if your needs are above 50 percent?',
        options: ['Give up on budgeting', 'Look for the biggest lever and adjust', 'Stop saving'],
        correctIndex: 1,
        explanation: 'The percentages are targets. Adjust the largest cost first and keep saving what you can.',
      },
    ],
  },
  {
    id: 'emergency-fund',
    title: 'Build your emergency fund',
    track: 'money_foundations',
    xp: 15,
    factIds: [],
    sources: [{ label: 'CFPB: Emergency savings', url: 'https://www.consumerfinance.gov/an-essential-guide-to-building-an-emergency-fund/' }],
    claims: 'evergreen',
    lastReviewed: REVIEWED_ON,
    body: [
      'An emergency fund is cash set aside for surprises: a car repair, a medical bill, or a gap between jobs. Its job is to keep one bad week from turning into debt.',
      'Start small. A first goal of a few hundred dollars covers many common surprises. Then work toward a larger target, often three to six months of essential expenses. Essential expenses are needs only, not wants.',
      'To find your target, add up one month of needs: housing, food, utilities, insurance, transportation, and minimum debt payments. Multiply by the number of months you want covered.',
      'Keep the fund in a savings account that is easy to reach but separate from your spending. Automatic transfers on payday work well, even at 10 or 25 dollars each time.',
      'Use it only for real emergencies, and refill it afterward. A sale or a trip is not an emergency. When the balance is low, rebuilding it is your next savings goal.',
    ],
    quiz: [
      {
        prompt: 'What is an emergency fund for?',
        options: ['Unexpected costs', 'Planned vacations', 'Daily spending'],
        correctIndex: 0,
        explanation: 'It covers surprises so they do not become debt.',
      },
      {
        prompt: 'What expenses count toward your target?',
        options: ['Needs only', 'Needs and wants', 'Only rent'],
        correctIndex: 0,
        explanation: 'The target is based on essential expenses, not wants.',
      },
      {
        prompt: 'What should you do after using the fund?',
        options: ['Forget it', 'Refill it over time', 'Close the account'],
        correctIndex: 1,
        explanation: 'Rebuilding the balance keeps you protected against the next surprise.',
      },
    ],
  },
  {
    id: 'spot-scams',
    title: 'Spot scams and protect your accounts',
    track: 'money_foundations',
    xp: 15,
    factIds: [],
    sources: [{ label: 'FTC: Scams', url: 'https://consumer.ftc.gov/scams' }],
    claims: 'evergreen',
    lastReviewed: REVIEWED_ON,
    body: [
      'Most scams try to rush you. A message says your account is locked, a package is stuck, or a relative needs money now. The goal is to make you act before you think.',
      'Common red flags: pressure to act immediately, requests for payment by gift card, wire, or crypto, a prize you never entered for, and links or phone numbers you did not ask for.',
      'Real banks and agencies will not ask for your password, one-time codes, or full Social Security number by text or email. If you get an unexpected message, do not click. Contact the organization using the number on your card or its official website.',
      'Protect your accounts with a unique password for each one, ideally stored in a password manager, and turn on two-factor authentication. Never share one-time codes with anyone, even someone who says they work for your bank.',
      'Check statements and account alerts regularly. If you see a charge you do not recognize, tell your bank right away. Reporting quickly improves your chances of getting money back.',
    ],
    quiz: [
      {
        prompt: 'Which is a common scam red flag?',
        options: ['Pressure to act right now', 'A letter from your own bank at its listed address', 'A statement with correct charges'],
        correctIndex: 0,
        explanation: 'Urgency is the main tool scammers use to stop you from checking.',
      },
      {
        prompt: 'A caller says they are your bank and asks for a one-time code. What do you do?',
        options: ['Read the code', 'Hang up and call the number on your card', 'Send a text back'],
        correctIndex: 1,
        explanation: 'Never share one-time codes. Contact the bank through a number you trust.',
      },
      {
        prompt: 'What helps protect your accounts?',
        options: ['One password everywhere', 'Unique passwords and two-factor authentication', 'Sharing codes with support'],
        correctIndex: 1,
        explanation: 'Unique passwords and a second factor limit the damage if one is exposed.',
      },
    ],
  },
  {
    id: 'compound-interest',
    title: 'How compound interest works',
    track: 'money_foundations',
    xp: 15,
    factIds: [],
    sources: [{ label: 'Investor.gov: Compound interest', url: 'https://www.investor.gov/financial-tools-calculators/calculators/compound-interest-calculator' }],
    claims: 'evergreen',
    lastReviewed: REVIEWED_ON,
    body: [
      'Simple interest pays only on the money you put in. Compound interest pays on your money and on the interest already earned. Over time, that second part snowballs.',
      'Picture a balance of 100 dollars earning 5 percent a year. After year one you have 105. In year two, the 5 percent applies to 105, not 100, so you earn a little more. The gap between simple and compound grows each year.',
      'Time matters more than size. Someone who saves a small amount for many years can end up with more than someone who saves more for fewer years, because the early money has longer to compound.',
      'Compounding works against you on debt. A credit card balance that is not paid off grows with interest on interest, which is why high-rate debt is so costly.',
      'Putting it to work is simple: start early, even with a small amount, add regularly, and leave the money alone. Returns on investments are not guaranteed, so treat any example as an illustration, not a promise.',
    ],
    quiz: [
      {
        prompt: 'What makes interest compound?',
        options: ['It is earned on prior interest too', 'It is paid only on deposits', 'It is taxed less'],
        correctIndex: 0,
        explanation: 'Compounding means earned interest also earns interest.',
      },
      {
        prompt: 'Why does starting early help?',
        options: ['Banks pay bonuses', 'Money has more time to compound', 'Fees disappear'],
        correctIndex: 1,
        explanation: 'More time lets the snowball effect grow.',
      },
      {
        prompt: 'How does compounding affect unpaid credit card debt?',
        options: ['It helps you', 'It makes the balance grow faster', 'It has no effect'],
        correctIndex: 1,
        explanation: 'Interest is added to the balance, and then that larger balance earns more interest.',
      },
    ],
  },
  {
    id: 'trump-account-basics',
    title: 'What a Trump account is',
    track: 'taxes_and_programs',
    xp: 20,
    factIds: ['trump_form'],
    sources: [TRUMP_SOURCE],
    claims: 'irs-confirmed',
    taxYear: TAX_YEAR,
    lastReviewed: REVIEWED_ON,
    body: [
      'A Trump account is a federal program for children, created in recent law and described by the IRS. It is a type of account where money can be set aside for a child over time.',
      'Programs like this can change as the IRS publishes more guidance, so this lesson covers only the basics that are confirmed and leaves out details that are still being finalized.',
      'The IRS uses {{fact:trump_form}} to elect to open an initial Trump account and to elect the one-time pilot contribution. If Treasury already opened an account automatically, the form is not needed to open it. Using the official form and the official IRS pages is the safest way to take part, because they show the current rules.',
      'You do not need to be in a hurry. Nothing about a program like this should pressure you to act today. Read the IRS information first, and ignore any message that asks for money or personal details to sign up on your behalf.',
      'Scams often follow new programs. Be wary of anyone who asks for payment or your Social Security number by text or email. Go to the official site directly instead of clicking links.',
      'This tab does not decide whether your family qualifies. Eligibility depends on the rules the IRS publishes, so check the source below. If you are unsure, a qualified tax professional can help.',
    ],
    quiz: [
      {
        prompt: 'Where should you look for the current rules on Trump accounts?',
        options: ['Official IRS pages', 'A social media post', 'A text message link'],
        correctIndex: 0,
        explanation: 'The IRS publishes the current rules, and secondhand sources can be wrong or out of date.',
      },
      {
        prompt: 'Which form does this lesson mention for electing to open an account?',
        options: ['Form 4547', 'Form 1040 only', 'No form is used'],
        correctIndex: 0,
        explanation: 'The IRS form named in the lesson is used to elect to open an account and to elect the pilot contribution.',
      },
      {
        prompt: 'What should you do if a message asks for money to enroll your child?',
        options: ['Pay quickly', 'Ignore it and go to the official site', 'Share your Social Security number'],
        correctIndex: 1,
        explanation: 'Enrollment does not require paying a stranger. Use the official IRS site directly.',
      },
    ],
  },
  {
    id: 'trump-account-children',
    title: 'Trump accounts for children: seed money and contribution limit',
    track: 'taxes_and_programs',
    xp: 20,
    factIds: ['trump_seed_eligibility', 'trump_annual_limit', 'trump_form'],
    sources: [TRUMP_SOURCE],
    claims: 'irs-confirmed',
    taxYear: TAX_YEAR,
    lastReviewed: REVIEWED_ON,
    body: [
      'This lesson covers three confirmed details about Trump accounts for children. Everything else is outside this lesson, so read the official IRS pages for the full picture.',
      'First, the government seed deposit. According to the IRS, the seed is {{fact:trump_seed_eligibility}}. A Social Security number matters here, so it helps to know where your child\'s card is.',
      'Second, the contribution limit. The IRS lists a limit of {{fact:trump_annual_limit}}. That limit is a ceiling, not a target. Contribute only what fits your budget after your emergency fund and bills are covered.',
      'Third, the paperwork. You must elect the one-time contribution by submitting {{fact:trump_form}}, even if Treasury automatically opened the account. A child does not need to qualify for the contribution to have an account. Keep a copy of anything you file, and keep the confirmation in a safe place.',
      'A good first step is to gather your child\'s Social Security number and read the IRS page linked below. If you have children, you can tell us in the About you section and we will show these lessons first. That choice does not say whether you qualify for anything.',
      'Rules and limits can be updated, so check the date on this lesson and the source before you act.',
    ],
    quiz: [
      {
        prompt: 'Which detail does the seed deposit depend on, according to this lesson?',
        options: ['A Social Security number and the birth year range', 'Your credit score', 'Your bank balance'],
        correctIndex: 0,
        explanation: 'The lesson names the birth year range and a Social Security number.',
      },
      {
        prompt: 'How should you treat the annual limit?',
        options: ['As a ceiling, not a target', 'As a required amount', 'As a minimum'],
        correctIndex: 0,
        explanation: 'The limit is the most you may contribute, not what you must contribute.',
      },
      {
        prompt: 'Which form is named for electing the pilot contribution?',
        options: ['Form 4547', 'Form W-2', 'Form 1099'],
        correctIndex: 0,
        explanation: 'The IRS form named in this lesson is the one used to elect the pilot contribution.',
      },
    ],
  },
  {
    id: 'tax-year-checklist',
    title: 'Your tax-year checklist: what to gather',
    track: 'taxes_and_programs',
    xp: 15,
    factIds: [],
    sources: [{ label: 'IRS: Get ready to file', url: 'https://www.irs.gov/filing' }],
    claims: 'evergreen',
    lastReviewed: REVIEWED_ON,
    body: [
      'Filing goes faster and with fewer mistakes when you gather your documents first. Start a folder, on paper or on your device, and add to it through the year.',
      'Identity and basics: your Social Security number, plus the numbers for a spouse or children you will list. Last year\'s return is useful for comparison. Keep bank details handy if you want a direct deposit refund.',
      'Income documents: a W-2 from each employer, 1099 forms for freelance work, interest, or other payments, and any records of income that did not come with a form. Employers and banks usually send these by late winter, so wait for all of them before you file.',
      'Records for possible deductions and credits: receipts for deductible costs, education forms, retirement account statements, and health coverage forms. You only benefit if you can show what you paid.',
      'Check every number against the form, especially names and Social Security numbers. A mismatch can delay your refund.',
      'Use official IRS tools to file. Be cautious of anyone who promises a bigger refund for a fee based on a percentage. This lesson is a checklist, not a calculation of what you owe.',
    ],
    quiz: [
      {
        prompt: 'Which document reports wages from an employer?',
        options: ['W-2', 'A bank statement only', 'A receipt'],
        correctIndex: 0,
        explanation: 'Employers send a W-2 showing wages and taxes withheld.',
      },
      {
        prompt: 'When should you file?',
        options: ['After you have all your forms', 'Before any forms arrive', 'Only in the last hour'],
        correctIndex: 0,
        explanation: 'Waiting for every form helps you avoid errors and amended returns.',
      },
      {
        prompt: 'What is a good habit during the year?',
        options: ['Throw away receipts', 'Keep a folder of records', 'Skip documents'],
        correctIndex: 1,
        explanation: 'Organized records make it easier to claim only what you can support.',
      },
    ],
  },
  {
    id: 'deductions-vs-credits',
    title: 'Deductions vs credits: the common ones',
    track: 'taxes_and_programs',
    xp: 15,
    factIds: ['standard_deduction_single', 'standard_deduction_joint', 'standard_deduction_head_of_household'],
    sources: [
      { label: 'IRS: Credits and deductions for individuals', url: 'https://www.irs.gov/credits-deductions-for-individuals' },
      {
        label: 'IRS: 2026 tax inflation adjustments',
        url: 'https://www.irs.gov/newsroom/irs-releases-tax-inflation-adjustments-for-tax-year-2026-including-amendments-from-the-one-big-beautiful-bill',
      },
      {
        label: 'IRS: Saver\'s credit',
        url: 'https://www.irs.gov/retirement-plans/plan-participant-employee/retirement-savings-contributions-savers-credit',
      },
      { label: 'IRS: Student loan interest deduction', url: 'https://www.irs.gov/taxtopics/tc456' },
    ],
    claims: 'irs-confirmed',
    taxYear: TAX_YEAR,
    lastReviewed: REVIEWED_ON,
    body: [
      'Deductions and credits both lower what you owe, but in different ways. A deduction lowers the income you are taxed on. A credit lowers your tax bill directly, dollar for dollar, so a credit is usually worth more than a deduction of the same amount.',
      'Most filers choose between the standard deduction, a flat amount that depends on your filing status, and itemizing, where you add up eligible costs yourself. You generally pick whichever is larger. For this tax year the standard deduction is {{fact:standard_deduction_single}} for single filers or married filing separately, {{fact:standard_deduction_joint}} for married filing jointly, and {{fact:standard_deduction_head_of_household}} for head of household.',
      'Some credits are refundable, meaning they can increase your refund even if you owe nothing. Others only reduce tax down to zero. The IRS pages list which is which.',
      'A few commonly discussed ones: a credit for saving toward retirement, which depends on income and filing status; a deduction for student loan interest; and credits for education costs. Each has income rules and limits, so read the IRS page before assuming you qualify.',
      'Never claim something just because a friend did. Claims you cannot support can lead to penalties. Keep records for everything you claim.',
      'This lesson explains the difference, not what you can claim. For your own situation, use official IRS guidance or a qualified tax professional.',
    ],
    quiz: [
      {
        prompt: 'What does a tax credit do?',
        options: ['Lowers the tax bill directly', 'Raises your income', 'Does nothing'],
        correctIndex: 0,
        explanation: 'A credit reduces tax owed dollar for dollar.',
      },
      {
        prompt: 'What does a deduction do?',
        options: ['Lowers the income you are taxed on', 'Lowers your tax dollar for dollar', 'Adds to your refund'],
        correctIndex: 0,
        explanation: 'A deduction reduces taxable income, so the savings depend on your tax rate.',
      },
      {
        prompt: 'What is a good rule before claiming one?',
        options: ['Read the IRS rules and keep records', 'Copy a friend', 'Guess'],
        correctIndex: 0,
        explanation: 'Each has income rules and limits, and you need records to support it.',
      },
    ],
  },
]

export const lessons: Lesson[] = [
  ...stageOneAndTwoLessons,
  ...stage3Lessons,
  ...stage4Lessons,
  ...stage5Lessons,
]

const stageOneTwoTracks: Track[] = [
  {
    id: 'money_foundations',
    title: 'Money foundations',
    summary: 'Accounts, cards, budgets, safety nets, scams, and compound interest.',
    learnLine: 'How everyday accounts and cards work, and how to build a budget and a safety net.',
    order: 1,
  },
  {
    id: 'taxes_and_programs',
    title: 'Taxes and programs',
    summary: 'Trump accounts and the basics of getting ready for tax season.',
    learnLine: 'What a Trump account is and how to get ready for tax season.',
    order: 2,
  },
]

// Stages with no lessons are dropped so an unfinished stage never shows as an empty tab.
export const tracks: Track[] = [
  ...stageOneTwoTracks,
  stage3Track,
  stage4Track,
  stage5Track,
].filter((track) => lessons.some((lesson) => lesson.track === track.id))
