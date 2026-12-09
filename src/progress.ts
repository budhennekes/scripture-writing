import { type TopicId, isTopicId } from './topics'

export type ProgressVerse = { number: number; text: string }
export type ProgressChapter = { number: number; verses: ProgressVerse[] }
export type ProgressBook = { id: string; name: string; chapters: ProgressChapter[] }
export type ProgressBible = { books: ProgressBook[] }
export type ProgressPosition = { book: number; chapter: number; verse: number }

export type PlanId =
  | 'open'
  | 'whole-1y'
  | 'whole-3y'
  | 'whole-5y'
  | 'nt-1y'
  | 'gospels-6m'
  | 'wisdom-6m'

export type ProgressState = {
  /** Compact canonical verse ranges per chapter, e.g. { "JHN.3": "1-16,18" } */
  written: Record<string, string>
  /** Local date ('YYYY-MM-DD') -> unique newly written verses logged that day */
  dailyLog: Record<string, number>
  /** Selected writing plan */
  planId: PlanId
  /** True once the user has explicitly selected or customized a plan */
  planChosen: boolean
  /** Daily verse goal when planId === 'open' (0 = no daily target) */
  customDailyGoal: number
  /** Active topic mini-lesson being followed, if any */
  activeTopicId: TopicId | null
}

export type WritingPlanDefinition = {
  id: PlanId
  name: string
  shortName: string
  subtitle: string
  cadenceNote: string
  targetDays: number | null
  scope: 'all' | 'nt' | 'gospels' | 'wisdom'
  bookIds?: readonly string[]
}

export const NT_BOOK_IDS = [
  'MAT', 'MRK', 'LUK', 'JHN', 'ACT',
  'ROM', '1CO', '2CO', 'GAL', 'EPH', 'PHP', 'COL',
  '1TH', '2TH', '1TI', '2TI', 'TIT', 'PHM', 'HEB',
  'JAS', '1PE', '2PE', '1JN', '2JN', '3JN', 'JUD', 'REV',
] as const

export const GOSPEL_BOOK_IDS = ['MAT', 'MRK', 'LUK', 'JHN'] as const
export const WISDOM_BOOK_IDS = ['PSA', 'PRO'] as const

export const WRITING_PLANS: readonly WritingPlanDefinition[] = [
  {
    id: 'whole-1y',
    name: 'Whole Bible · 1 Year',
    shortName: 'Bible in 1 Year',
    subtitle: 'Copy every book of Scripture in 365 days',
    cadenceNote: '~3 chapters a day · dedicated daily practice',
    targetDays: 365,
    scope: 'all',
  },
  {
    id: 'whole-3y',
    name: 'Whole Bible · 3 Years',
    shortName: 'Bible in 3 Years',
    subtitle: 'The classic steady pace for a full handwritten Bible',
    cadenceNote: '~1 chapter a day · ~25–35 min',
    targetDays: 1095,
    scope: 'all',
  },
  {
    id: 'whole-5y',
    name: 'Whole Bible · 5 Years',
    shortName: 'Bible in 5 Years',
    subtitle: 'An unhurried, lifelong practice through every book',
    cadenceNote: '~15–20 min a day · gentle rhythm',
    targetDays: 1825,
    scope: 'all',
  },
  {
    id: 'nt-1y',
    name: 'New Testament · 1 Year',
    shortName: 'New Testament · 1 Yr',
    subtitle: 'Matthew through Revelation at a calm daily pace',
    cadenceNote: '~20–25 min a day · great first year',
    targetDays: 365,
    scope: 'nt',
    bookIds: NT_BOOK_IDS,
  },
  {
    id: 'gospels-6m',
    name: 'The Four Gospels · 6 Months',
    shortName: 'Gospels · 6 Mo',
    subtitle: 'Matthew, Mark, Luke, and John in 180 days',
    cadenceNote: '~20 min a day · focused milestone',
    targetDays: 180,
    scope: 'gospels',
    bookIds: GOSPEL_BOOK_IDS,
  },
  {
    id: 'wisdom-6m',
    name: 'Psalms & Proverbs · 6 Months',
    shortName: 'Psalms & Proverbs',
    subtitle: 'Daily prayer, poetry, and wisdom in 180 days',
    cadenceNote: '~15–20 min a day · devotional pace',
    targetDays: 180,
    scope: 'wisdom',
    bookIds: WISDOM_BOOK_IDS,
  },
  {
    id: 'open',
    name: 'At your own pace',
    shortName: 'Own pace',
    subtitle: 'Write any book with your own daily verse target or none',
    cadenceNote: 'Flexible · no deadline',
    targetDays: null,
    scope: 'all',
  },
]

export const PROGRESS_STORAGE_KEY = 'scripture-scribe-progress-v1'
export const DEFAULT_CUSTOM_GOAL = 15

const VALID_PLAN_IDS = new Set<PlanId>(WRITING_PLANS.map(p => p.id))

export function getLocalDateKey(date: Date = new Date()): string {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

export function chapterKey(bookId: string, chapterNumber: number): string {
  return `${bookId}.${chapterNumber}`
}

export function parseVerseRanges(encoded?: string): Set<number> {
  const result = new Set<number>()
  if (!encoded) return result
  for (const part of encoded.split(',')) {
    const trimmed = part.trim()
    if (!trimmed) continue
    const dash = trimmed.indexOf('-')
    if (dash === -1) {
      const n = Number(trimmed)
      if (Number.isInteger(n) && n > 0) result.add(n)
    } else {
      const start = Number(trimmed.slice(0, dash))
      const end = Number(trimmed.slice(dash + 1))
      if (Number.isInteger(start) && Number.isInteger(end) && start > 0 && end >= start && end - start <= 500) {
        for (let v = start; v <= end; v++) result.add(v)
      }
    }
  }
  return result
}

export function encodeVerseRanges(verses: Iterable<number>): string {
  const sorted = Array.from(new Set(verses))
    .filter(n => Number.isInteger(n) && n > 0)
    .sort((a, b) => a - b)
  if (!sorted.length) return ''
  const parts: string[] = []
  let start = sorted[0]
  let prev = sorted[0]
  for (let i = 1; i < sorted.length; i++) {
    const current = sorted[i]
    if (current === prev + 1) {
      prev = current
    } else {
      parts.push(start === prev ? `${start}` : `${start}-${prev}`)
      start = current
      prev = current
    }
  }
  parts.push(start === prev ? `${start}` : `${start}-${prev}`)
  return parts.join(',')
}

export function defaultProgressState(): ProgressState {
  return {
    written: {},
    dailyLog: {},
    planId: 'open',
    planChosen: false,
    customDailyGoal: DEFAULT_CUSTOM_GOAL,
    activeTopicId: null,
  }
}

export function sanitizeProgressState(raw: unknown): ProgressState {
  const fallback = defaultProgressState()
  if (!raw || typeof raw !== 'object') return fallback
  const obj = raw as Record<string, unknown>

  const written: Record<string, string> = {}
  if (obj.written && typeof obj.written === 'object' && !Array.isArray(obj.written)) {
    for (const [key, value] of Object.entries(obj.written as Record<string, unknown>)) {
      if (typeof value === 'string' && /^[A-Z0-9]{2,6}\.\d{1,3}$/.test(key)) {
        const cleaned = encodeVerseRanges(parseVerseRanges(value))
        if (cleaned) written[key] = cleaned
      }
    }
  }

  const dailyLog: Record<string, number> = {}
  if (obj.dailyLog && typeof obj.dailyLog === 'object' && !Array.isArray(obj.dailyLog)) {
    for (const [day, count] of Object.entries(obj.dailyLog as Record<string, unknown>)) {
      if (/^\d{4}-\d{2}-\d{2}$/.test(day) && typeof count === 'number' && Number.isFinite(count) && count > 0) {
        dailyLog[day] = Math.min(2000, Math.round(count))
      }
    }
  }

  const planId = typeof obj.planId === 'string' && VALID_PLAN_IDS.has(obj.planId as PlanId)
    ? (obj.planId as PlanId)
    : 'open'

  const planChosen = typeof obj.planChosen === 'boolean' ? obj.planChosen : planId !== 'open'

  const customDailyGoal = typeof obj.customDailyGoal === 'number' && Number.isFinite(obj.customDailyGoal)
    ? Math.max(0, Math.min(200, Math.round(obj.customDailyGoal)))
    : DEFAULT_CUSTOM_GOAL

  const activeTopicId = isTopicId(obj.activeTopicId) ? obj.activeTopicId : null

  return { written, dailyLog, planId, planChosen, customDailyGoal, activeTopicId }
}

export function loadProgressState(): ProgressState {
  try {
    const raw = localStorage.getItem(PROGRESS_STORAGE_KEY)
    return raw ? sanitizeProgressState(JSON.parse(raw)) : defaultProgressState()
  } catch {
    return defaultProgressState()
  }
}

export function saveProgressState(state: ProgressState): boolean {
  try {
    localStorage.setItem(PROGRESS_STORAGE_KEY, JSON.stringify(state))
    return true
  } catch {
    return false
  }
}

export function recordWrittenVerses(
  state: ProgressState,
  entries: { bookId: string; chapter: number; verse: number }[],
  dateKey: string = getLocalDateKey(),
): { next: ProgressState; newlyAdded: number } {
  if (!entries.length) return { next: state, newlyAdded: 0 }
  let writtenCopy: Record<string, string> | null = null
  let newlyAdded = 0

  const byChapter = new Map<string, number[]>()
  for (const entry of entries) {
    const key = chapterKey(entry.bookId, entry.chapter)
    const list = byChapter.get(key)
    if (list) list.push(entry.verse)
    else byChapter.set(key, [entry.verse])
  }

  for (const [key, verseNumbers] of byChapter) {
    const existing = parseVerseRanges(state.written[key])
    let chapterAdded = 0
    for (const v of verseNumbers) {
      if (!existing.has(v)) {
        existing.add(v)
        chapterAdded += 1
      }
    }
    if (chapterAdded > 0) {
      if (!writtenCopy) writtenCopy = { ...state.written }
      writtenCopy[key] = encodeVerseRanges(existing)
      newlyAdded += chapterAdded
    }
  }

  if (!writtenCopy || newlyAdded === 0) {
    return { next: state, newlyAdded: 0 }
  }

  return {
    newlyAdded,
    next: {
      ...state,
      written: writtenCopy,
      dailyLog: {
        ...state.dailyLog,
        [dateKey]: (state.dailyLog[dateKey] ?? 0) + newlyAdded,
      },
    },
  }
}

export function setChapterWritten(
  state: ProgressState,
  bookId: string,
  chapter: ProgressChapter,
  markWritten: boolean,
): ProgressState {
  const key = chapterKey(bookId, chapter.number)
  const written = { ...state.written }
  if (markWritten) {
    written[key] = encodeVerseRanges(chapter.verses.map(v => v.number))
  } else {
    delete written[key]
  }
  return { ...state, written }
}

export function setBookWritten(
  state: ProgressState,
  book: ProgressBook,
  markWritten: boolean,
): ProgressState {
  const written = { ...state.written }
  for (const chapter of book.chapters) {
    const key = chapterKey(book.id, chapter.number)
    if (markWritten) {
      written[key] = encodeVerseRanges(chapter.verses.map(v => v.number))
    } else {
      delete written[key]
    }
  }
  return { ...state, written }
}

export function markBookUpToPosition(
  state: ProgressState,
  book: ProgressBook,
  chapterIndex: number,
  verseIndex: number,
): ProgressState {
  const written = { ...state.written }
  for (let ci = 0; ci <= chapterIndex; ci++) {
    const chapter = book.chapters[ci]
    if (!chapter) continue
    const key = chapterKey(book.id, chapter.number)
    if (ci < chapterIndex) {
      written[key] = encodeVerseRanges(chapter.verses.map(v => v.number))
    } else if (verseIndex > 0) {
      const existing = parseVerseRanges(written[key])
      for (let vi = 0; vi < verseIndex; vi++) {
        existing.add(chapter.verses[vi].number)
      }
      written[key] = encodeVerseRanges(existing)
    }
  }
  return { ...state, written }
}

export type BookProgress = {
  bookIndex: number
  bookId: string
  name: string
  totalVerses: number
  writtenVerses: number
  totalChapters: number
  completedChapters: number
  percent: number
  status: 'unread' | 'started' | 'complete'
}

export type RhythmDay = {
  dateKey: string
  weekday: string
  label: string
  count: number
  isToday: boolean
  metGoal: boolean
}

export type PlanSummary = {
  definition: WritingPlanDefinition
  totalVerses: number
  writtenVerses: number
  remainingVerses: number
  percent: number
  dailyGoal: number
  completedBooks: number
  totalBooks: number
  estimatedFinish: string | null
}

export type BibleProgressSummary = {
  totalVerses: number
  writtenVerses: number
  percent: number
  totalChapters: number
  completedChapters: number
  totalBooks: number
  completedBooks: number
  startedBooks: number
  books: BookProgress[]
  bookMap: Map<string, BookProgress>
  todayKey: string
  todayCount: number
  dailyGoal: number
  todayGoalMet: boolean
  todayPercent: number
  activePlan: PlanSummary
  allPlans: PlanSummary[]
  rhythm7: RhythmDay[]
  rhythm14: RhythmDay[]
  daysThisWeek: number
  activeRhythmDays: number
  totalDaysWritten: number
}

export function getPlanDefinition(planId: PlanId): WritingPlanDefinition {
  return WRITING_PLANS.find(p => p.id === planId) ?? WRITING_PLANS[WRITING_PLANS.length - 1]
}

export function getBooksForPlan(bible: ProgressBible, plan: WritingPlanDefinition): ProgressBook[] {
  if (!plan.bookIds) return bible.books
  const allowed = new Set(plan.bookIds)
  const filtered = bible.books.filter(b => allowed.has(b.id))
  return filtered.length ? filtered : bible.books
}

export function formatEstimatedFinish(remainingVerses: number, dailyGoal: number, now: Date = new Date()): string | null {
  if (remainingVerses <= 0) return 'Complete'
  if (dailyGoal <= 0) return null
  const days = Math.ceil(remainingVerses / dailyGoal)
  const target = new Date(now.getFullYear(), now.getMonth(), now.getDate() + days)
  return target.toLocaleDateString('en-US', { month: 'short', year: 'numeric' })
}

export function computeBibleProgress(
  bible: ProgressBible,
  state: ProgressState,
  now: Date = new Date(),
): BibleProgressSummary {
  let totalVerses = 0
  let writtenVerses = 0
  let totalChapters = 0
  let completedChapters = 0
  let completedBooks = 0
  let startedBooks = 0

  const books: BookProgress[] = []
  const bookMap = new Map<string, BookProgress>()

  for (let bi = 0; bi < bible.books.length; bi++) {
    const book = bible.books[bi]
    let bookTotal = 0
    let bookWritten = 0
    let bookCompletedCh = 0

    for (const chapter of book.chapters) {
      const chTotal = chapter.verses.length
      bookTotal += chTotal
      totalChapters += 1

      const encoded = state.written[chapterKey(book.id, chapter.number)]
      if (encoded) {
        const set = parseVerseRanges(encoded)
        let chWritten = 0
        for (const v of chapter.verses) {
          if (set.has(v.number)) chWritten += 1
        }
        bookWritten += chWritten
        if (chTotal > 0 && chWritten >= chTotal) {
          bookCompletedCh += 1
          completedChapters += 1
        }
      }
    }

    totalVerses += bookTotal
    writtenVerses += bookWritten

    const status: BookProgress['status'] = bookTotal > 0 && bookWritten >= bookTotal
      ? 'complete'
      : bookWritten > 0
        ? 'started'
        : 'unread'

    if (status === 'complete') completedBooks += 1
    else if (status === 'started') startedBooks += 1

    const bp: BookProgress = {
      bookIndex: bi,
      bookId: book.id,
      name: book.name,
      totalVerses: bookTotal,
      writtenVerses: bookWritten,
      totalChapters: book.chapters.length,
      completedChapters: bookCompletedCh,
      percent: bookTotal > 0 ? (bookWritten / bookTotal) * 100 : 0,
      status,
    }
    books.push(bp)
    bookMap.set(book.id, bp)
  }

  const buildPlanSummary = (definition: WritingPlanDefinition): PlanSummary => {
    const scopeBooks = getBooksForPlan(bible, definition)
    let pTotal = 0
    let pWritten = 0
    let pDoneBooks = 0
    for (const b of scopeBooks) {
      const bp = bookMap.get(b.id)
      if (bp) {
        pTotal += bp.totalVerses
        pWritten += bp.writtenVerses
        if (bp.status === 'complete') pDoneBooks += 1
      }
    }
    const remaining = Math.max(0, pTotal - pWritten)
    const dailyGoal = definition.targetDays
      ? Math.max(1, Math.ceil(pTotal / definition.targetDays))
      : state.customDailyGoal
    return {
      definition,
      totalVerses: pTotal,
      writtenVerses: pWritten,
      remainingVerses: remaining,
      percent: pTotal > 0 ? (pWritten / pTotal) * 100 : 0,
      dailyGoal,
      completedBooks: pDoneBooks,
      totalBooks: scopeBooks.length,
      estimatedFinish: formatEstimatedFinish(remaining, dailyGoal, now),
    }
  }

  const allPlans = WRITING_PLANS.map(buildPlanSummary)
  const activePlan = allPlans.find(p => p.definition.id === state.planId) ?? allPlans[allPlans.length - 1]

  const todayKey = getLocalDateKey(now)
  const todayCount = state.dailyLog[todayKey] ?? 0
  const dailyGoal = activePlan.dailyGoal
  const todayGoalMet = dailyGoal > 0 ? todayCount >= dailyGoal : todayCount > 0
  const todayPercent = dailyGoal > 0 ? Math.min(100, (todayCount / dailyGoal) * 100) : (todayCount > 0 ? 100 : 0)

  const buildRhythm = (days: number): RhythmDay[] => {
    const out: RhythmDay[] = []
    for (let offset = days - 1; offset >= 0; offset--) {
      const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - offset)
      const key = getLocalDateKey(d)
      const count = state.dailyLog[key] ?? 0
      out.push({
        dateKey: key,
        weekday: d.toLocaleDateString('en-US', { weekday: 'narrow' }),
        label: d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' }),
        count,
        isToday: offset === 0,
        metGoal: dailyGoal > 0 ? count >= dailyGoal : count > 0,
      })
    }
    return out
  }

  const rhythm14 = buildRhythm(14)
  const rhythm7 = rhythm14.slice(-7)
  const daysThisWeek = rhythm7.filter(d => d.count > 0).length

  // Consecutive writing days ending today (or yesterday if today hasn't started yet)
  let activeRhythmDays = 0
  const startOffset = todayCount > 0 ? 0 : 1
  for (let offset = startOffset; offset < 3650; offset++) {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - offset)
    const count = state.dailyLog[getLocalDateKey(d)] ?? 0
    if (count > 0) activeRhythmDays += 1
    else break
  }

  const totalDaysWritten = Object.values(state.dailyLog).filter(c => c > 0).length

  return {
    totalVerses,
    writtenVerses,
    percent: totalVerses > 0 ? (writtenVerses / totalVerses) * 100 : 0,
    totalChapters,
    completedChapters,
    totalBooks: bible.books.length,
    completedBooks,
    startedBooks,
    books,
    bookMap,
    todayKey,
    todayCount,
    dailyGoal,
    todayGoalMet,
    todayPercent,
    activePlan,
    allPlans,
    rhythm7,
    rhythm14,
    daysThisWeek,
    activeRhythmDays,
    totalDaysWritten,
  }
}

export function findNextUnwrittenPosition(
  bible: ProgressBible,
  written: Record<string, string>,
  bookIds?: readonly string[],
): ProgressPosition {
  const allowed = bookIds ? new Set(bookIds) : null
  let firstInScope: ProgressPosition | null = null

  for (let bi = 0; bi < bible.books.length; bi++) {
    const book = bible.books[bi]
    if (allowed && !allowed.has(book.id)) continue
    if (!firstInScope) firstInScope = { book: bi, chapter: 0, verse: 0 }

    for (let ci = 0; ci < book.chapters.length; ci++) {
      const chapter = book.chapters[ci]
      const set = parseVerseRanges(written[chapterKey(book.id, chapter.number)])
      for (let vi = 0; vi < chapter.verses.length; vi++) {
        if (!set.has(chapter.verses[vi].number)) {
          return { book: bi, chapter: ci, verse: vi }
        }
      }
    }
  }
  return firstInScope ?? { book: 0, chapter: 0, verse: 0 }
}

export function isChapterComplete(
  written: Record<string, string>,
  bookId: string,
  chapter: ProgressChapter,
): boolean {
  const encoded = written[chapterKey(bookId, chapter.number)]
  if (!encoded || !chapter.verses.length) return false
  const set = parseVerseRanges(encoded)
  return chapter.verses.every(v => set.has(v.number))
}

export function formatPercent(value: number): string {
  if (value <= 0) return '0%'
  if (value < 0.1) return '<0.1%'
  if (value < 10) return `${value.toFixed(1)}%`
  return `${Math.round(value)}%`
}
