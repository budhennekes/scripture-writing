import { useMemo, useRef, useState } from 'react'
import {
  type BibleProgressSummary,
  type PlanId,
  type ProgressBible,
  type ProgressPosition,
  type ProgressState,
  NT_BOOK_IDS,
  findNextUnwrittenPosition,
  formatPercent,
  isChapterComplete,
  parseVerseRanges,
} from './progress'
import { type ResolvedTopicPath, type TopicId } from './topics'
import { LearnMoreChevron, SubtleNumber, SuccessCheck, useSlidingTabPill } from './Transitions'

export type ProgressTab = 'journey' | 'topics' | 'plans' | 'map'
type MapFilter = 'all' | 'ot' | 'nt'

const NT_SET = new Set<string>(NT_BOOK_IDS)
const CUSTOM_GOALS = [0, 10, 15, 25, 40, 60] as const

type ProgressModalProps = {
  open: boolean
  bible: ProgressBible
  progress: ProgressState
  summary: BibleProgressSummary
  topics: ResolvedTopicPath[]
  activeTopic: ResolvedTopicPath | null
  homePosition: ProgressPosition
  homeReference: string
  initialTab: ProgressTab
  onClose: () => void
  onSelectPlan: (planId: PlanId) => void
  onSetCustomGoal: (goal: number) => void
  onSelectTopic: (topicId: TopicId | null) => void
  onStartTopicStop: (topicId: TopicId, position: ProgressPosition) => void
  onJumpTo: (position: ProgressPosition) => void
  onToggleChapter: (bookIndex: number, chapterIndex: number) => void
  onToggleBook: (bookIndex: number, markWritten: boolean) => void
  onMarkUpToHome: () => void
}

function getRef(bible: ProgressBible, p: ProgressPosition): string {
  const b = bible.books[p.book]
  const c = b.chapters[p.chapter]
  return `${b.name} ${c.number}:${c.verses[p.verse].number}`
}

export function ProgressModal({
  open,
  bible,
  progress,
  summary,
  topics,
  activeTopic,
  homePosition,
  homeReference,
  initialTab,
  onClose,
  onSelectPlan,
  onSetCustomGoal,
  onSelectTopic,
  onStartTopicStop,
  onJumpTo,
  onToggleChapter,
  onToggleBook,
  onMarkUpToHome,
}: ProgressModalProps) {
  const [tab, setTab] = useState<ProgressTab>(initialTab)
  const tabsBarRef = useRef<HTMLDivElement>(null)
  const [mapFilter, setMapFilter] = useState<MapFilter>('all')
  const [selectedBookIndex, setSelectedBookIndex] = useState<number | null>(null)
  const [expandedTopicId, setExpandedTopicId] = useState<TopicId | null>(progress.activeTopicId)

  useSlidingTabPill(tabsBarRef, tab)

  const activePlanNext = useMemo(
    () => findNextUnwrittenPosition(bible, progress.written, summary.activePlan.definition.bookIds),
    [bible, progress.written, summary.activePlan.definition.bookIds],
  )

  const homeBook = bible.books[homePosition.book]
  const canMarkEarlierInHomeBook = useMemo(() => {
    if (!homeBook) return false
    if (homePosition.chapter === 0 && homePosition.verse === 0) return false
    for (let ci = 0; ci < homePosition.chapter; ci++) {
      if (!isChapterComplete(progress.written, homeBook.id, homeBook.chapters[ci])) return true
    }
    if (homePosition.verse > 0) {
      const ch = homeBook.chapters[homePosition.chapter]
      const writtenSet = parseVerseRanges(progress.written[`${homeBook.id}.${ch.number}`])
      for (let vi = 0; vi < homePosition.verse; vi++) {
        if (!writtenSet.has(ch.verses[vi].number)) return true
      }
    }
    return false
  }, [homeBook, homePosition, progress.written])

  const filteredBooks = useMemo(() => {
    return summary.books.filter(bp => {
      if (mapFilter === 'nt') return NT_SET.has(bp.bookId)
      if (mapFilter === 'ot') return !NT_SET.has(bp.bookId)
      return true
    })
  }, [summary.books, mapFilter])

  const selectedBook = selectedBookIndex !== null ? bible.books[selectedBookIndex] : null
  const selectedBookProgress = selectedBookIndex !== null ? summary.books[selectedBookIndex] : null
  const expandedTopic = expandedTopicId ? topics.find(t => t.def.id === expandedTopicId) ?? null : null

  const ringRadius = 26
  const ringCircumference = 2 * Math.PI * ringRadius
  const ringOffset = ringCircumference * (1 - summary.todayPercent / 100)

  const tabIndex = tab === 'journey' ? 0 : tab === 'topics' ? 1 : tab === 'plans' ? 2 : 3

  return (
    <section
      className="settings-dialog progress-dialog"
      role={open ? 'dialog' : undefined}
      aria-modal={open ? true : undefined}
      aria-labelledby="progress-title"
      onMouseDown={event => event.stopPropagation()}
    >
      <div className="dialog-heading">
        <div>
          <h1 id="progress-title">Your manuscript.</h1>
        </div>
        <button type="button" className="close-button" onClick={onClose} aria-label="Close progress and plans">×</button>
      </div>

      <div ref={tabsBarRef} className="progress-tabs four-tabs t-tabs" data-selection={tabIndex} role="tablist" aria-label="Progress sections">
        <span className="t-tabs-pill" aria-hidden="true" />
        <button type="button" role="tab" aria-selected={tab === 'journey'} className={`t-tab${tab === 'journey' ? ' selected' : ''}`} onClick={() => setTab('journey')}>Journey</button>
        <button type="button" role="tab" aria-selected={tab === 'topics'} className={`t-tab${tab === 'topics' ? ' selected' : ''}`} onClick={() => setTab('topics')}>Topics</button>
        <button type="button" role="tab" aria-selected={tab === 'plans'} className={`t-tab${tab === 'plans' ? ' selected' : ''}`} onClick={() => setTab('plans')}>Plans</button>
        <button type="button" role="tab" aria-selected={tab === 'map'} className={`t-tab${tab === 'map' ? ' selected' : ''}`} onClick={() => setTab('map')}>Book map</button>
      </div>

      {tab === 'journey' && (
        <div className="progress-panel-body" role="tabpanel" aria-label="Journey overview">
          <div className="progress-hero-card">
            <div className="progress-hero-left">
              <div className="progress-hero-ring" aria-hidden="true">
                <svg viewBox="0 0 64 64">
                  <circle className="ring-track" cx="32" cy="32" r={ringRadius} />
                  <circle
                    className={`ring-fill${summary.todayGoalMet && summary.dailyGoal > 0 ? ' met' : ''}`}
                    cx="32"
                    cy="32"
                    r={ringRadius}
                    strokeDasharray={ringCircumference}
                    strokeDashoffset={ringOffset}
                  />
                </svg>
                <span className="ring-label">
                  {summary.todayGoalMet && summary.dailyGoal > 0 ? <SuccessCheck show size={18} /> : <SubtleNumber value={summary.todayCount} />}
                </span>
              </div>
              <div className="progress-hero-copy">
                <p className="progress-hero-eyebrow">
                  {summary.dailyGoal > 0
                    ? summary.todayGoalMet
                      ? 'Today’s portion complete'
                      : `${summary.todayCount} of ${summary.dailyGoal} verses today`
                    : `${summary.todayCount} ${summary.todayCount === 1 ? 'verse' : 'verses'} written today`}
                </p>
                <h2>{activeTopic ? `${activeTopic.def.title} · Mini-lesson` : summary.activePlan.definition.name}</h2>
                <p className="progress-hero-sub">
                  {activeTopic
                    ? `${activeTopic.completedStops} of ${activeTopic.totalStops} lessons (${formatPercent(activeTopic.percent)}) · ${activeTopic.writtenVerses} of ${activeTopic.totalVerses} verses`
                    : `${summary.activePlan.writtenVerses.toLocaleString()} of ${summary.activePlan.totalVerses.toLocaleString()} verses (${formatPercent(summary.activePlan.percent)})${summary.activePlan.estimatedFinish && summary.activePlan.remainingVerses > 0 ? ` · Est. ${summary.activePlan.estimatedFinish}` : ''}`}
                </p>
              </div>
            </div>
            <div className="progress-hero-bar" aria-hidden="true">
              <span
                style={{
                  width: `${
                    activeTopic
                      ? Math.max(activeTopic.percent, activeTopic.writtenVerses > 0 ? 1.5 : 0)
                      : Math.max(summary.activePlan.percent, summary.activePlan.writtenVerses > 0 ? 1.5 : 0)
                  }%`,
                }}
              />
            </div>
            <div className="progress-hero-actions">
              {activeTopic && activeTopic.nextStop?.startPosition ? (
                <button
                  type="button"
                  className="primary-button"
                  onClick={() => onStartTopicStop(activeTopic.def.id, activeTopic.nextStop!.startPosition!)}
                >
                  {activeTopic.completed ? `Revisit ${activeTopic.def.shortTitle}` : `Write ${activeTopic.nextStop.reference}`}
                </button>
              ) : (
                <button type="button" className="primary-button" onClick={() => onJumpTo(homePosition)}>
                  Continue at {homeReference}
                </button>
              )}
              <button type="button" className="progress-ghost-btn" onClick={() => setTab(activeTopic ? 'topics' : 'plans')}>
                {activeTopic ? 'All topics' : progress.planChosen ? 'Change plan' : 'Choose a plan'}
              </button>
            </div>
          </div>

          <div className="progress-stats-grid">
            <div className="progress-stat">
              <strong>{summary.writtenVerses.toLocaleString()}</strong>
              <span>Verses written</span>
              <small>{formatPercent(summary.percent)} of Bible</small>
            </div>
            <div className="progress-stat">
              <strong>{summary.completedChapters.toLocaleString()}</strong>
              <span>Chapters done</span>
              <small>of {summary.totalChapters.toLocaleString()}</small>
            </div>
            <div className="progress-stat">
              <strong>{summary.completedBooks}</strong>
              <span>Books finished</span>
              <small>{summary.startedBooks > 0 ? `${summary.startedBooks} in progress` : `of ${summary.totalBooks}`}</small>
            </div>
            <div className="progress-stat">
              <strong>{summary.activeRhythmDays > 1 ? `${summary.activeRhythmDays}d` : `${summary.daysThisWeek}/7`}</strong>
              <span>{summary.activeRhythmDays > 1 ? 'Day rhythm' : 'Days this week'}</span>
              <small>{summary.totalDaysWritten === 0 ? 'Start today' : `${summary.totalDaysWritten} total ${summary.totalDaysWritten === 1 ? 'day' : 'days'}`}</small>
            </div>
          </div>

          <section className="rhythm-section" aria-label="14-day writing rhythm">
            <div className="rhythm-heading">
              <h3>Recent rhythm</h3>
              <span>{summary.daysThisWeek} of 7 days this week</span>
            </div>
            <div className="rhythm-strip">
              {summary.rhythm14.map(day => (
                <div
                  key={day.dateKey}
                  className={`rhythm-day${day.count > 0 ? ' active' : ''}${day.metGoal ? ' met' : ''}${day.isToday ? ' today' : ''}`}
                  title={`${day.label}: ${day.count} ${day.count === 1 ? 'verse' : 'verses'}`}
                >
                  <span className="rhythm-dot" aria-hidden="true" />
                  <span className="rhythm-weekday">{day.weekday}</span>
                </div>
              ))}
            </div>
            <p className="rhythm-note">
              Every verse you advance past while writing is logged automatically. Missed days never erase what you’ve copied.
            </p>
          </section>
        </div>
      )}

      {tab === 'topics' && (
        <div className="progress-panel-body" role="tabpanel" aria-label="Topic mini-lessons">
          <p className="plans-intro">
            Short guided mini-lessons on a single theme — ideal if you want to sit with one subject rather than a full-Bible schedule. Every verse you copy still counts toward your whole Bible.
          </p>

          <div className="topic-detail-reveal" data-open={expandedTopic ? 'true' : 'false'}>
            <div>
              {expandedTopic && (
                <section className="topic-detail" aria-label={`${expandedTopic.def.title} lessons`}>
                  <div className="topic-detail-head">
                    <div>
                      <h3>{expandedTopic.def.title}</h3>
                      <p>{expandedTopic.def.description}</p>
                    </div>
                    <div className="topic-detail-controls">
                      <button
                        type="button"
                        className={`topic-follow-btn${progress.activeTopicId === expandedTopic.def.id ? ' active' : ''}`}
                        aria-pressed={progress.activeTopicId === expandedTopic.def.id}
                        onClick={() => onSelectTopic(progress.activeTopicId === expandedTopic.def.id ? null : expandedTopic.def.id)}
                      >
                        {progress.activeTopicId === expandedTopic.def.id ? '✓ On Home' : 'Follow on Home'}
                      </button>
                      <button type="button" className="book-inspector-close" onClick={() => setExpandedTopicId(null)} aria-label={`Close ${expandedTopic.def.title} lessons`}>Done</button>
                    </div>
                  </div>

                  <div className="topic-stops-list">
                    {expandedTopic.stops.map(stop => (
                      <div key={stop.def.id} className={`topic-stop${stop.completed ? ' done' : ''}`}>
                        <span className="topic-stop-num" aria-hidden="true">
                          {stop.completed ? <SuccessCheck show size={12} /> : stop.index + 1}
                        </span>
                        <div className="topic-stop-copy">
                          <div className="topic-stop-title-row">
                            <strong>{stop.def.title}</strong>
                            <span className="topic-stop-ref">{stop.reference}</span>
                          </div>
                          <p>{stop.def.reflection}</p>
                        </div>
                        {stop.startPosition && (
                          <button
                            type="button"
                            className="topic-stop-write t-learn"
                            onClick={() => onStartTopicStop(expandedTopic.def.id, stop.startPosition!)}
                          >
                            <span>{stop.completed ? 'Revisit' : 'Write'}</span>
                            <LearnMoreChevron />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </section>
              )}
            </div>
          </div>

          <div className="topics-grid">
            {topics.map(topic => {
              const isExpanded = expandedTopicId === topic.def.id
              const isFollowing = progress.activeTopicId === topic.def.id
              return (
                <button
                  key={topic.def.id}
                  type="button"
                  className={`topic-card${isExpanded ? ' expanded' : ''}${isFollowing ? ' following' : ''}${topic.completed ? ' complete' : ''}`}
                  aria-expanded={isExpanded}
                  onClick={() => setExpandedTopicId(isExpanded ? null : topic.def.id)}
                >
                  <div className="topic-card-top">
                    <strong>{topic.def.title}</strong>
                    <span className="topic-count">
                      {topic.completed ? '✓ Done' : `${topic.completedStops}/${topic.totalStops}`}
                    </span>
                  </div>
                  <p className="topic-card-tagline">{topic.def.tagline}</p>
                  <div className="topic-card-foot">
                    <span>{topic.totalStops} lessons · {topic.totalVerses} verses</span>
                    {isFollowing && <span className="topic-following-badge">On Home</span>}
                  </div>
                  <span className="topic-card-bar" aria-hidden="true">
                    <span style={{ width: `${Math.max(topic.percent, topic.writtenVerses > 0 ? 4 : 0)}%` }} />
                  </span>
                </button>
              )
            })}
          </div>
        </div>
      )}

      {tab === 'plans' && (
        <div className="progress-panel-body" role="tabpanel" aria-label="Writing plans">
          <div className="plans-intro-row">
            <p className="plans-intro">
              Pick a pace that fits your life. Switching plans keeps every verse you’ve already written.
            </p>
            <button type="button" className="plans-topics-nudge t-learn" onClick={() => setTab('topics')}>
              Prefer a short topic study (Forgiveness, Peace, Courage…)? <span className="inline-learn-cta">Browse topics <LearnMoreChevron /></span>
            </button>
          </div>
          <div className="plans-list">
            {summary.allPlans.map(plan => {
              const selected = !progress.activeTopicId && progress.planId === plan.definition.id && (progress.planChosen || plan.definition.id !== 'open')
              const isOpen = plan.definition.id === 'open'
              const nextInPlan = findNextUnwrittenPosition(bible, progress.written, plan.definition.bookIds)
              return (
                <div key={plan.definition.id} className={`plan-card${selected ? ' selected' : ''}`}>
                  <button
                    type="button"
                    className="plan-card-select"
                    aria-pressed={selected}
                    onClick={() => onSelectPlan(plan.definition.id)}
                  >
                    <div className="plan-card-head">
                      <strong>{plan.definition.name}</strong>
                      <span className="plan-pace-badge">
                        {plan.dailyGoal > 0 ? `${plan.dailyGoal} verses / day` : 'No daily target'}
                      </span>
                    </div>
                    <p className="plan-card-subtitle">{plan.definition.subtitle}</p>
                    <div className="plan-card-meta">
                      <span>{plan.definition.cadenceNote}</span>
                      {plan.estimatedFinish && plan.dailyGoal > 0 && (
                        <span>Est. {plan.estimatedFinish}</span>
                      )}
                    </div>
                    {plan.writtenVerses > 0 && (
                      <div className="plan-card-progress">
                        <div className="plan-card-bar" aria-hidden="true">
                          <span style={{ width: `${Math.max(plan.percent, 1.5)}%` }} />
                        </div>
                        <span>{formatPercent(plan.percent)} complete · {plan.writtenVerses.toLocaleString()} / {plan.totalVerses.toLocaleString()}</span>
                      </div>
                    )}
                  </button>

                  {isOpen && progress.planId === 'open' && !progress.activeTopicId && (
                    <div className="custom-goal-picker">
                      <span className="custom-goal-label">Daily target</span>
                      <div className="custom-goal-pills" role="group" aria-label="Custom daily verse target">
                        {CUSTOM_GOALS.map(goal => (
                          <button
                            key={goal}
                            type="button"
                            className={progress.customDailyGoal === goal ? 'selected' : ''}
                            aria-pressed={progress.customDailyGoal === goal}
                            onClick={() => onSetCustomGoal(goal)}
                          >
                            {goal === 0 ? 'Off' : `${goal}/day`}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {selected && (
                    <div className="plan-card-footer">
                      <span className="plan-active-label">Active plan</span>
                      <button type="button" className="plan-start-link t-learn" onClick={() => onJumpTo(nextInPlan)}>
                        <span>Write at {getRef(bible, nextInPlan)}</span>
                        <LearnMoreChevron />
                      </button>
                    </div>
                  )}
                </div>
              )
            })}
          </div>
          {progress.planChosen && !progress.activeTopicId && (
            <button type="button" className="primary-button plans-done-btn" onClick={() => onJumpTo(activePlanNext)}>
              Continue writing · {getRef(bible, activePlanNext)}
            </button>
          )}
        </div>
      )}

      {tab === 'map' && (
        <div className="progress-panel-body" role="tabpanel" aria-label="Manuscript book map">
          <div className="map-header-row">
            <div className="map-filter-pills" role="group" aria-label="Filter books">
              <button type="button" className={mapFilter === 'all' ? 'selected' : ''} aria-pressed={mapFilter === 'all'} onClick={() => { setMapFilter('all'); setSelectedBookIndex(null) }}>All ({summary.totalBooks})</button>
              <button type="button" className={mapFilter === 'ot' ? 'selected' : ''} aria-pressed={mapFilter === 'ot'} onClick={() => { setMapFilter('ot'); setSelectedBookIndex(null) }}>Old Testament</button>
              <button type="button" className={mapFilter === 'nt' ? 'selected' : ''} aria-pressed={mapFilter === 'nt'} onClick={() => { setMapFilter('nt'); setSelectedBookIndex(null) }}>New Testament</button>
            </div>
            <span className="map-summary-count">{summary.completedBooks} finished · {summary.startedBooks} started</span>
          </div>

          {canMarkEarlierInHomeBook && homeBook && (
            <div className="catchup-banner">
              <div>
                <strong>Already writing in a notebook?</strong>
                <p>Mark earlier verses in {homeBook.name} before {homeReference} as written.</p>
              </div>
              <button type="button" className="catchup-button" onClick={onMarkUpToHome}>
                Mark up to here
              </button>
            </div>
          )}

          <div className="book-inspector-reveal" data-open={selectedBook && selectedBookProgress ? 'true' : 'false'}>
            <div>
              {selectedBook && selectedBookProgress && (
                <div className="book-inspector">
                  <div className="book-inspector-head">
                    <div>
                      <h3>{selectedBook.name}</h3>
                      <p>{selectedBookProgress.writtenVerses.toLocaleString()} of {selectedBookProgress.totalVerses.toLocaleString()} verses · {selectedBookProgress.completedChapters} of {selectedBookProgress.totalChapters} chapters</p>
                    </div>
                    <button type="button" className="book-inspector-close" onClick={() => setSelectedBookIndex(null)} aria-label={`Close ${selectedBook.name} details`}>Done</button>
                  </div>
                  <div className="book-inspector-actions">
                    <button
                      type="button"
                      className="book-inspector-jump t-learn"
                      onClick={() => onJumpTo(findNextUnwrittenPosition(bible, progress.written, [selectedBook.id]))}
                    >
                      <span>Write {getRef(bible, findNextUnwrittenPosition(bible, progress.written, [selectedBook.id]))}</span>
                      <LearnMoreChevron />
                    </button>
                    {selectedBookProgress.status !== 'complete' ? (
                      <button type="button" className="book-inspector-toggle" onClick={() => onToggleBook(selectedBookProgress.bookIndex, true)}>
                        Mark book written
                      </button>
                    ) : (
                      <button type="button" className="book-inspector-toggle" onClick={() => onToggleBook(selectedBookProgress.bookIndex, false)}>
                        Clear book
                      </button>
                    )}
                  </div>
                  <p className="book-inspector-hint">Tap any chapter to toggle it as already written in your notebook.</p>
                  <div className="book-inspector-chapters">
                    {selectedBook.chapters.map((chapter, ci) => {
                      const done = isChapterComplete(progress.written, selectedBook.id, chapter)
                      return (
                        <button
                          key={chapter.number}
                          type="button"
                          className={`t-check${done ? ' chapter-done' : ''}`}
                          aria-pressed={done}
                          aria-label={`${selectedBook.name} chapter ${chapter.number}${done ? ', written' : ', not written'}`}
                          onClick={() => onToggleChapter(selectedBookProgress.bookIndex, ci)}
                        >
                          <span>{chapter.number}</span>
                          <svg className="t-check-mark" viewBox="0 0 10.1668 10.1668" aria-hidden="true">
                            <path d="M1 5.52L3.92 9.17L9.17 1" />
                          </svg>
                        </button>
                      )
                    })}
                  </div>
                </div>
              )}
            </div>
          </div>

          <div className="book-map-grid">
            {filteredBooks.map(bp => (
              <button
                key={bp.bookId}
                type="button"
                className={`book-map-tile status-${bp.status}${selectedBookIndex === bp.bookIndex ? ' selected' : ''}`}
                aria-expanded={selectedBookIndex === bp.bookIndex}
                onClick={() => setSelectedBookIndex(selectedBookIndex === bp.bookIndex ? null : bp.bookIndex)}
              >
                <span className="book-map-name">{bp.name}</span>
                <span className="book-map-meta">
                  {bp.status === 'complete'
                    ? '✓ Complete'
                    : bp.status === 'started'
                      ? `${bp.completedChapters}/${bp.totalChapters} ch`
                      : `${bp.totalChapters} ch`}
                </span>
                <span className="book-map-bar" aria-hidden="true">
                  <span style={{ width: `${Math.max(bp.percent, bp.writtenVerses > 0 ? 4 : 0)}%` }} />
                </span>
              </button>
            ))}
          </div>
        </div>
      )}
    </section>
  )
}
