interface Props {
  className?: string
}

const SUPPORT_LINE = 'Budgets, spending, and net worth, brought together from your linked accounts.'

/** Numbered hero subhead: one shared accent "1" beside three stacked lines. */
export const LandingHeroSubhead = ({ className }: Props) => (
  <div className={['text-center', className].filter(Boolean).join(' ')}>
    <div className="mx-auto flex w-fit items-center text-left">
      <span className="sr-only">1 click update. 1 clear picture. 1 home base.</span>
      <span
        aria-hidden="true"
        className="mr-4 pt-2 text-[96px] leading-[0.78] font-bold tracking-[-0.06em] text-brand-600 tabular-nums md:mr-6 md:text-[156px] dark:text-brand-400"
      >
        1
      </span>
      <span
        aria-hidden="true"
        className="text-2xl leading-[1.14] font-semibold tracking-tight text-gray-900 md:text-[38px] dark:text-white"
      >
        <span className="block">click update.</span>
        <span className="block">clear picture.</span>
        <span className="block">home base.</span>
      </span>
    </div>
    <p className="mx-auto mt-5 max-w-[640px] text-base leading-snug tracking-tight text-gray-600 md:text-[21px] dark:text-gray-400">
      {SUPPORT_LINE}
    </p>
  </div>
)
