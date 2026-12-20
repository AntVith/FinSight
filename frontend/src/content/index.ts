import type { Lesson, TrackId } from '../types'
import { resolveFacts } from './facts'
import { tracks } from './lessons'

export { facts, resolveFacts } from './facts'
export { lessons, tracks, REVIEWED_ON } from './lessons'

/** Disclaimer for tax lessons; kept as the shared constant for places that are not tied to one lesson. */
export const LEARN_DISCLAIMER = 'General education, not tax or legal advice'

const GENERAL_DISCLAIMER = 'General education, not financial, tax, or legal advice'

const TAX_TRACK_IDS: readonly TrackId[] = ['taxes_and_programs']

const QUALIFIED_PROFESSIONAL_NOTE = 'This is general information. For your own situation, talk to a qualified professional.'
const TRUST_RULES_NOTE = 'Trust rules vary by state and situation. A lawyer can tell you what applies to you.'

/** Disclaimer line for a lesson: tax lessons keep the tax wording, every other lesson uses the broader one. */
export const disclaimerFor = (lesson: Lesson): string =>
  TAX_TRACK_IDS.includes(lesson.track) ? LEARN_DISCLAIMER : GENERAL_DISCLAIMER

/** Extra boundary note for lessons close to personal advice, or null when the lesson has none. */
export const professionalNoteFor = (lesson: Lesson): string | null => {
  if (lesson.professionalNote === 'qualified_professional') return QUALIFIED_PROFESSIONAL_NOTE
  if (lesson.professionalNote === 'trust_rules_vary') return TRUST_RULES_NOTE
  return null
}

/** "Stage 3 of 5" for a stage, counted over the stages that currently have lessons. */
export const stageLabel = (trackId: TrackId): string => {
  const track = tracks.find((candidate) => candidate.id === trackId)
  return track ? `Stage ${track.order} of ${tracks.length}` : ''
}

/** Lesson body paragraphs with fact tokens replaced by current fact values. */
export const renderLessonBody = (lesson: Lesson): string[] =>
  lesson.body.map((paragraph) => resolveFacts(paragraph))

/** Stamp shown on every lesson: "Tax year 2026, last reviewed ..." for IRS lessons, "Last reviewed ..." otherwise. */
export const lessonStamp = (lesson: Lesson): string =>
  lesson.claims === 'irs-confirmed' && lesson.taxYear !== undefined
    ? `Tax year ${lesson.taxYear}, last reviewed ${lesson.lastReviewed}`
    : `Last reviewed ${lesson.lastReviewed}`
