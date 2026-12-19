import { vi } from 'vitest'

import type { LearnContextValue } from '../context/LearnContext'
import { levelForXp } from '../utils/learnLevels'

/** Builds a LearnContext value with fake data and mock actions for tests. */
export const makeLearnValue = (overrides: Partial<LearnContextValue> = {}): LearnContextValue => ({
  status: 'ready',
  completedLessonIds: [],
  profile: { monthly_income_band: null, has_children: null, has_student_loans: null },
  xp: 0,
  levelProgress: levelForXp(0),
  saveError: null,
  completeLesson: vi.fn().mockResolvedValue(undefined),
  resetProgress: vi.fn().mockResolvedValue(undefined),
  updateProfile: vi.fn().mockResolvedValue(undefined),
  clearProfile: vi.fn().mockResolvedValue(undefined),
  reload: vi.fn(),
  ...overrides,
})
