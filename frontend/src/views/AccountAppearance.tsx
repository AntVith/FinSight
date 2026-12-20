import { useTheme } from '../context/ThemeContext'

const optionClassResolver = (isSelected: boolean): string =>
  [
    'min-h-11 md:min-h-9 px-4 rounded-xl text-sm font-medium border transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-700 dark:focus-visible:ring-brand-300',
    isSelected
      ? 'border-brand-600 bg-brand-600/10 text-brand-700 dark:text-white dark:border-brand-400'
      : 'border-gray-200 dark:border-white/10 text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-white/10',
  ].join(' ')

/** Account tab with the single theme control; persistence stays in ThemeContext. */
export const AccountAppearance = () => {
  const { isDark, toggleDark } = useTheme()

  const choose = (wantsDark: boolean) => {
    if (wantsDark !== isDark) toggleDark()
  }

  return (
    <div>
      <h2 className="text-lg font-semibold text-gray-950 dark:text-white">Appearance</h2>
      <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">Choose how FinSight looks on this device.</p>
      <div role="group" aria-label="Theme" className="mt-4 flex gap-2">
        <button type="button" aria-pressed={!isDark} onClick={() => choose(false)} className={optionClassResolver(!isDark)}>
          Light
        </button>
        <button type="button" aria-pressed={isDark} onClick={() => choose(true)} className={optionClassResolver(isDark)}>
          Dark
        </button>
      </div>
    </div>
  )
}
