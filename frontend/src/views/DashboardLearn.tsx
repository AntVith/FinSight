import { useEffect } from 'react'
import { useLocation, useSearchParams } from 'react-router-dom'

import { LearnTabs } from '../components/LearnTabs/LearnTabs'
import type { LearnTabItem } from '../components/LearnTabs/LearnTabs'
import { LearnTrackTab } from '../components/LearnTrackTab/LearnTrackTab'
import { LearnYouTab } from '../components/LearnYouTab/LearnYouTab'
import { LevelIcon } from '../components/LevelIcon/LevelIcon'
import { ProgressRing } from '../components/ProgressRing/ProgressRing'
import { lessons, tracks } from '../content'
import { useLearn } from '../context/LearnContext'
import { YOU_TAB, panelId, resolveTab, tabId, trackSlug } from '../utils/learnTabs'

/** DashboardLearn is the Learn page: a You tab plus one tab per track, with the tab kept in the URL. */
export const DashboardLearn = () => {
  const { status, completedLessonIds, levelProgress } = useLearn()
  const [searchParams, setSearchParams] = useSearchParams()
  const { hash } = useLocation()
  const selected = resolveTab(searchParams.get('tab'))
  const loading = status === 'loading'

  const select = (slug: string) => {
    if (slug === selected) return
    // Replace so Back leaves Learn instead of stepping through tabs.
    setSearchParams({ tab: slug }, { replace: true })
  }

  // The anchor target only exists once the You tab has progress loaded, so scroll after that.
  useEffect(() => {
    if (loading || !hash || selected !== YOU_TAB) return
    document.getElementById(hash.slice(1))?.scrollIntoView()
  }, [loading, hash, selected])

  const tabs: LearnTabItem[] = [
    {
      slug: YOU_TAB,
      label: 'You',
      lead: <LevelIcon levelId={levelProgress.level.id} size={26} />,
      trail: loading ? null : (
        <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-600 dark:bg-gray-800 dark:text-gray-300">
          {levelProgress.level.name}
        </span>
      ),
    },
    ...tracks.map((track) => {
      const trackLessons = lessons.filter((lesson) => lesson.track === track.id)
      const done = trackLessons.filter((lesson) => completedLessonIds.includes(lesson.id)).length
      return {
        slug: trackSlug(track.id),
        label: track.title,
        lead: <ProgressRing done={loading ? 0 : done} total={trackLessons.length} />,
        trail: loading ? null : (
          <span aria-hidden="true" className="text-xs text-slate-500 dark:text-gray-400">
            {done}/{trackLessons.length}
          </span>
        ),
        srText: loading ? undefined : `${done} of ${trackLessons.length} completed`,
      }
    }),
  ]

  return (
    <div className="min-w-0 max-w-full space-y-6">
      <LearnTabs tabs={tabs} selected={selected} onSelect={select} />
      {tabs.map((tab) => {
        const active = tab.slug === selected
        const track = tracks.find((candidate) => trackSlug(candidate.id) === tab.slug)
        return (
          <div
            key={tab.slug}
            role="tabpanel"
            id={panelId(tab.slug)}
            aria-labelledby={tabId(tab.slug)}
            tabIndex={0}
            hidden={!active}
            className="focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-emerald-500"
          >
            {active && (track ? <LearnTrackTab track={track} /> : <LearnYouTab />)}
          </div>
        )
      })}
    </div>
  )
}
