import type { Lesson } from '../types'
import { resolveFacts } from './facts'

export { facts, resolveFacts } from './facts'
export { lessons, tracks, REVIEWED_ON } from './lessons'

export const LEARN_DISCLAIMER = 'General education, not tax or legal advice'

/** Lesson body paragraphs with fact tokens replaced by current fact values. */
export const renderLessonBody = (lesson: Lesson): string[] =>
  lesson.body.map((paragraph) => resolveFacts(paragraph))

/** Stamp shown on every lesson, for example "Tax year 2026, last reviewed 2026-12-18". */
export const lessonStamp = (lesson: Lesson): string =>
  `Tax year ${lesson.taxYear}, last reviewed ${lesson.lastReviewed}`
