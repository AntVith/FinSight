import { FOCUS_RING } from '../../utils/focusRing'

interface Props {
  completed: boolean
}

const stepBase = `block border-t-4 pt-1.5 text-[13px] ${FOCUS_RING}`
const reached = 'border-brand-600 text-slate-900 dark:border-brand-400 dark:text-white'
const upcoming = 'border-slate-300 text-slate-600 dark:border-gray-600 dark:text-gray-400'

/** LessonProgressSteps shows Read, Quiz and Done; the current step is marked for assistive tech, not by color alone. */
export const LessonProgressSteps = ({ completed }: Props) => (
  <ol aria-label="Lesson progress" className="flex list-none gap-2 p-0">
    <li className="flex-1">
      <a
        href="#read"
        aria-current={completed ? undefined : 'step'}
        className={`${stepBase} ${reached} ${completed ? '' : 'font-semibold'}`}
      >
        1 Read
      </a>
    </li>
    <li className="flex-1">
      <a href="#quiz" className={`${stepBase} ${completed ? reached : upcoming}`}>
        2 Quiz
      </a>
    </li>
    <li className="flex-1">
      {completed ? (
        <a href="#done" aria-current="step" className={`${stepBase} ${reached} font-semibold`}>
          3 Done
        </a>
      ) : (
        <span className={`${stepBase} ${upcoming}`}>3 Done</span>
      )}
    </li>
  </ol>
)
