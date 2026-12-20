import { useEffect } from 'react'
import type { ReactNode } from 'react'
import { Link, useLocation } from 'react-router-dom'

import { LandingAccountsFlow } from '../components/LandingAccountsFlow/LandingAccountsFlow'
import { LandingCta } from '../components/LandingCta/LandingCta'
import { LandingHeroSubhead } from '../components/LandingHeroSubhead/LandingHeroSubhead'
import { LandingProductShot } from '../components/LandingProductShot/LandingProductShot'
import { LandingTour } from '../components/LandingTour/LandingTour'
import { RevealOnScroll } from '../components/RevealOnScroll/RevealOnScroll'
import { usePrefersReducedMotion } from '../hooks/usePrefersReducedMotion'

const SOURCE_REPOSITORY_URL = 'https://github.com/AntVith/FinSight'
const ENGINEER_LINKEDIN_URL = 'https://www.linkedin.com/in/anthony-vithayathil-2256bb136/'

const SECTION_HEADLINE =
  'text-[36px] leading-[1.08] font-bold tracking-[-0.03em] md:text-[64px] md:leading-[1.05]'

const SECURITY_POINTS = [
  { title: 'Read-only', body: 'FinSight reads balances and transactions. It cannot move money.' },
  { title: 'Encrypted tokens', body: 'Access tokens are stored encrypted and never shown in logs.' },
  { title: 'Plain summaries', body: 'Insights describe your own data in everyday words.' },
]

const QUESTIONS = [
  { question: 'Can I try it first?', answer: 'Yes. The demo opens a ready-made account, no signup needed.' },
  { question: 'Is this financial advice?', answer: 'No. Summaries describe your own data.' },
  {
    question: 'Which banks work?',
    answer: "Banks supported by Plaid. Today FinSight runs against Plaid's test banks.",
  },
]

interface ColumnsProps {
  items: { heading: string; body: string }[]
  className?: string
}

const Columns = ({ items, className }: ColumnsProps) => (
  <div
    className={[
      'mx-auto grid max-w-[1000px] gap-8 text-left md:grid-cols-3 md:gap-12',
      className,
    ]
      .filter(Boolean)
      .join(' ')}
  >
    {items.map((item) => (
      <div key={item.heading}>
        <h3 className="text-[19px] font-semibold tracking-tight text-gray-900 md:text-2xl dark:text-white">
          {item.heading}
        </h3>
        <p className="mt-1 text-base text-gray-600 md:mt-2 md:text-[17px] dark:text-gray-400">{item.body}</p>
      </div>
    ))}
  </div>
)

interface SectionProps {
  id?: string
  soft?: boolean
  children: ReactNode
  className?: string
}

const Section = ({ id, soft = false, children, className }: SectionProps) => (
  <section
    id={id}
    className={[
      'scroll-mt-20 px-5 py-[88px] text-center md:px-6 md:py-40',
      soft ? 'bg-gray-100 dark:bg-gray-900/40' : '',
      className,
    ]
      .filter(Boolean)
      .join(' ')}
  >
    {children}
  </section>
)

/** Scrolls to the element named by the URL hash, which the router does not do on its own. */
const useHashScroll = () => {
  const { hash, key } = useLocation()
  const reducedMotion = usePrefersReducedMotion()
  useEffect(() => {
    if (!hash) return
    const target = document.getElementById(decodeURIComponent(hash.slice(1)))
    if (target && typeof target.scrollIntoView === 'function') {
      target.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth', block: 'start' })
    }
  }, [hash, key, reducedMotion])
}

export const Landing = () => {
  useHashScroll()

  return (
    <main className="bg-white text-gray-900 dark:bg-gray-950 dark:text-white">
      <section className="px-5 pt-14 text-center md:px-6 md:pt-24">
        <RevealOnScroll>
          <h1 className="mx-auto max-w-[960px] text-[44px] leading-[1.04] font-bold tracking-[-0.035em] md:text-[88px] md:leading-[1.02]">
            Personal finance, simplified.
          </h1>
        </RevealOnScroll>
        <RevealOnScroll className="mt-6 md:mt-9">
          <LandingHeroSubhead />
        </RevealOnScroll>
        <RevealOnScroll className="mt-6 md:mt-8">
          <LandingCta />
        </RevealOnScroll>
        <RevealOnScroll className="mt-10 md:mt-20">
          <LandingAccountsFlow />
        </RevealOnScroll>
        <RevealOnScroll className="mt-10 md:mt-[72px]">
          <div className="mx-auto max-w-[1120px] md:px-6">
            <LandingProductShot />
          </div>
        </RevealOnScroll>
      </section>

      <Section className="pt-[88px] md:pt-[200px]">
        <RevealOnScroll>
          <h2 className={`mx-auto max-w-[880px] ${SECTION_HEADLINE}`}>
            Money is simpler when it is all in one place.
          </h2>
        </RevealOnScroll>
        <RevealOnScroll>
          <p className="mx-auto mt-3.5 max-w-[640px] text-lg text-gray-600 md:mt-5 md:text-2xl dark:text-gray-400">
            Connect your accounts once. Update here, see where you stand, and plan the month.
          </p>
        </RevealOnScroll>
      </Section>

      <div id="what-it-does" className="scroll-mt-20">
        <LandingTour />
      </div>

      <Section id="security">
        <RevealOnScroll>
          <p className="mb-2 text-[15px] font-semibold text-brand-700 md:mb-3 md:text-[17px] dark:text-brand-300">
            Security
          </p>
          <h2 className={`mx-auto max-w-[880px] ${SECTION_HEADLINE}`}>Connected, never in control.</h2>
          <p className="mx-auto mt-3.5 max-w-[640px] text-lg text-gray-600 md:mt-5 md:text-2xl dark:text-gray-400">
            Accounts link through Plaid. FinSight gets read-only access and never sees your bank password.
          </p>
        </RevealOnScroll>
        <RevealOnScroll className="mt-10 md:mt-[72px]">
          <Columns items={SECURITY_POINTS.map((point) => ({ heading: point.title, body: point.body }))} />
        </RevealOnScroll>
      </Section>

      <Section id="questions" soft>
        <RevealOnScroll>
          <h2 className={`mx-auto max-w-[880px] ${SECTION_HEADLINE}`}>Questions</h2>
        </RevealOnScroll>
        <RevealOnScroll className="mt-7 md:mt-14">
          <Columns items={QUESTIONS.map((entry) => ({ heading: entry.question, body: entry.answer }))} />
        </RevealOnScroll>
      </Section>

      <section className="bg-black px-5 py-24 text-center text-white md:px-6 md:py-[180px]">
        <RevealOnScroll>
          <h2 className={`mx-auto max-w-[880px] ${SECTION_HEADLINE}`}>Start with a clear picture.</h2>
          <p className="mx-auto mt-3.5 text-lg text-gray-400 md:mt-4 md:text-2xl">
            Link your accounts and you know where you stand.
          </p>
        </RevealOnScroll>
        <RevealOnScroll className="mt-8 md:mt-10">
          <LandingCta tone="dark" />
        </RevealOnScroll>
      </section>

      <footer className="flex flex-col gap-2 bg-gray-100 px-5 py-6 text-xs text-gray-600 md:flex-row md:flex-wrap md:justify-between md:gap-6 md:px-[max(24px,calc(50%-540px))] md:py-7 dark:bg-gray-900 dark:text-gray-400">
        <span>&copy; {new Date().getFullYear()} FinSight</span>
        <span className="flex gap-4">
          <Link to="/terms" className="hover:underline">
            Terms
          </Link>
          <Link to="/privacy" className="hover:underline">
            Privacy
          </Link>
          <a href={SOURCE_REPOSITORY_URL} target="_blank" rel="noreferrer noopener" className="hover:underline">
            View source
          </a>
          <a href={ENGINEER_LINKEDIN_URL} target="_blank" rel="noreferrer noopener" className="hover:underline">
            Talk to the engineer
          </a>
        </span>
        <span>Currently connected to Plaid&apos;s test banks. No real accounts are used.</span>
      </footer>
    </main>
  )
}
