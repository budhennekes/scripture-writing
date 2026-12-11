import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import './App.css'
import './redesign.css'
import './writing-page.css'
import './landscape.css'
import './handwriting.css'
import './chapel.css'
import './book-browser.css'
import './phone.css'
import './polish.css'
import './interactions.css'
import './typography-controls.css'
import './simplify.css'
import './navigation.css'
import './reader-scene.css'
import './final-polish.css'
import './transitions.css'
import { BookChapters } from './interactions'
import { usePanelMotion } from './panel-motion'
import { importInfo, readImport, storeImport } from './local-bible'
import { ProgressModal, type ProgressTab } from './ProgressModal'
import {
  LearnMoreChevron,
  SmoothAccordion,
  SubtleNumber,
  SuccessCheck,
  TextStateSwap,
  useInputClearDissolve,
} from './Transitions'
import {
  type PlanId,
  type ProgressState,
  computeBibleProgress,
  formatPercent,
  isChapterComplete,
  loadProgressState,
  markBookUpToPosition,
  recordWrittenVerses,
  saveProgressState,
  setBookWritten,
  setChapterWritten,
} from './progress'
import {
  type ResolvedTopicStop,
  type TopicId,
  findActiveTopicStopAtPosition,
  resolveTopicPaths,
} from './topics'

type Verse = { number: number; text: string }
type Chapter = { number: number; verses: Verse[] }
type Book = { id: string; name: string; chapters: Chapter[] }
type Bible = {
  translation: { id: string; name: string; source: string; notice: string }
  books: Book[]
}
type Position = { book: number; chapter: number; verse: number }
type SavedPlace = { id: string; position: Position; savedAt: number }
type Handedness = 'right' | 'left'
type Theme = 'paper' | 'gray' | 'sage' | 'night'
type Backdrop = 'daily' | 'architecture' | 'first-light' | 'cloister' | 'shadow' | 'desert' | 'none'
type ViewMode = 'home' | 'writing'
const BACKGROUNDS: { value: Theme; label: string }[] = [
  { value: 'paper', label: 'White' }, { value: 'gray', label: 'Soft gray' },
  { value: 'sage', label: 'Pale sage' }, { value: 'night', label: 'Night' },
]
const SCENES: { id: Exclude<Backdrop, 'daily' | 'none'>; label: string; title: string; file: string }[] = [
  { id: 'architecture', label: 'Architecture', title: 'Sunlit Architecture', file: 'sunlit-architecture.webp' },
  { id: 'first-light', label: 'First Light', title: 'First Light', file: 'first-light.webp' },
  { id: 'cloister', label: 'Cloister', title: 'Sunlit Cloister', file: 'sunlit-cloister.webp' },
  { id: 'shadow', label: 'Olive Shadow', title: 'Morning Shadow', file: 'morning-shadow.webp' },
  { id: 'desert', label: 'Desert', title: 'Dawn Desert', file: 'dawn-desert.webp' },
]
const BACKDROP_OPTIONS: { value: Backdrop; label: string }[] = [
  { value: 'daily', label: 'Daily' },
  { value: 'first-light', label: 'First Light' },
  { value: 'cloister', label: 'Cloister' },
  { value: 'shadow', label: 'Olive Shadow' },
  { value: 'architecture', label: 'Architecture' },
  { value: 'desert', label: 'Desert' },
  { value: 'none', label: 'None' },
]
function dailySceneIndex() {
  const now = new Date()
  const dayNumber = Math.floor(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / 86_400_000)
  return ((dayNumber - 20795) % SCENES.length + SCENES.length) % SCENES.length
}
function initialViewMode(): ViewMode {
  try {
    const params = new URLSearchParams(window.location.search)
    if (params.get('view') === 'home') return 'home'
    if (params.get('view') === 'writing') return 'writing'
    if (sessionStorage.getItem('scripture-scribe-view') === 'writing') return 'writing'
    // First-time visitors open the Welcome dialog over the writing surface so they can start writing immediately.
    if (!localStorage.getItem('scripture-scribe-introduction-v1') && !localStorage.getItem('scripture-scribe-library-v3') && !localStorage.getItem('scripture-scribe-state-v2')) return 'writing'
  } catch { /* Default cleanly to Home Sanctuary. */ }
  return 'home'
}


type CanonicalPosition = { bookId: string; chapter: number; verse: number }
type TranslationState = { position: CanonicalPosition; savedPlaces: { id: string; position: CanonicalPosition; savedAt: number }[] }
type LibraryState = { translation?: string; translations?: Record<string, TranslationState> }
const TRANSLATIONS: Record<string, string> = { WEB: 'bible.json', ASV1901: 'asv1901.json', BSB: 'bsb.json', DRA: 'dra.json' }
const LIBRARY_KEY = 'scripture-scribe-library-v3'
function loadLibrary(): LibraryState {
  try { return JSON.parse(localStorage.getItem(LIBRARY_KEY) || '{}') || {} } catch { return {} }
}
function canonical(bible: Bible, p: Position): CanonicalPosition {
  const b = bible.books[p.book], c = b.chapters[p.chapter]
  return { bookId: b.id, chapter: c.number, verse: c.verses[p.verse].number }
}
function locate(bible: Bible, p?: CanonicalPosition): Position {
  if (!p) return DEFAULT_POSITION
  const book = bible.books.findIndex(b => b.id === p.bookId)
  const chapter = bible.books[book]?.chapters.findIndex(c => c.number === p.chapter) ?? -1
  const verse = bible.books[book]?.chapters[chapter]?.verses.findIndex(v => v.number === p.verse) ?? -1
  return book >= 0 && chapter >= 0 && verse >= 0 ? { book, chapter, verse } : DEFAULT_POSITION
}
function validPosition(bible: Bible, p: Position): boolean {
  return Boolean(p && bible.books[p.book]?.chapters[p.chapter]?.verses[p.verse])
}
const BOOK_GROUPS = [
  { title: 'The Law', note: 'Beginnings and covenant', testament: 0, ids: ['GEN','EXO','LEV','NUM','DEU'] },
  { title: 'History', note: 'The story of Israel', testament: 0, ids: ['JOS','JDG','RUT','1SA','2SA','1KI','2KI','1CH','2CH','EZR','NEH','EST'] },
  { title: 'Poetry & Wisdom', note: 'Prayer, reflection and daily life', testament: 0, ids: ['JOB','PSA','PRO','ECC','SNG'] },
  { title: 'Prophets', note: 'Warnings, hope and restoration', testament: 0, ids: ['ISA','JER','LAM','EZK','DAN','HOS','JOL','AMO','OBA','JON','MIC','NAM','HAB','ZEP','HAG','ZEC','MAL'] },
  { title: 'Deuterocanonical books', note: 'Included in this Catholic edition', testament: 0, ids: ['TOB','JDT','WIS','SIR','BAR','1MA','2MA'] },
  { title: 'Gospels & Acts', note: 'Jesus and the early church', testament: 1, ids: ['MAT','MRK','LUK','JHN','ACT'] },
  { title: 'Letters', note: 'Faith in everyday life', testament: 1, ids: ['ROM','1CO','2CO','GAL','EPH','PHP','COL','1TH','2TH','1TI','2TI','TIT','PHM','HEB','JAS','1PE','2PE','1JN','2JN','3JN','JUD'] },
  { title: 'Revelation', note: 'A vision of hope and renewal', testament: 1, ids: ['REV'] },
]
const STORAGE_KEY = 'scripture-scribe-state-v2'
const LEGACY_STORAGE_KEY = 'scripture-scribe-settings-v1'
const DEFAULT_POSITION: Position = { book: 0, chapter: 0, verse: 0 }

const BOOK_ALIASES: Record<string, string> = {
  ge: 'GEN', gen: 'GEN', ex: 'EXO', exo: 'EXO', exod: 'EXO', lev: 'LEV',
  nu: 'NUM', num: 'NUM', de: 'DEU', deu: 'DEU', deut: 'DEU', jos: 'JOS', josh: 'JOS',
  jdgs: 'JDG', judg: 'JDG', ru: 'RUT', ruth: 'RUT', '1sa': '1SA', '1sam': '1SA',
  '2sa': '2SA', '2sam': '2SA', '1ki': '1KI', '1kgs': '1KI', '2ki': '2KI', '2kgs': '2KI',
  '1ch': '1CH', '1chr': '1CH', '2ch': '2CH', '2chr': '2CH', ezr: 'EZR', neh: 'NEH',
  est: 'EST', job: 'JOB', ps: 'PSA', psa: 'PSA', psalm: 'PSA', psalms: 'PSA',
  pr: 'PRO', pro: 'PRO', prov: 'PRO', ec: 'ECC', ecc: 'ECC', qoheleth: 'ECC',
  song: 'SNG', sos: 'SNG', ss: 'SNG', isa: 'ISA', jer: 'JER', lam: 'LAM',
  eze: 'EZK', ezek: 'EZK', dan: 'DAN', hos: 'HOS', joe: 'JOL', joel: 'JOL',
  amo: 'AMO', ob: 'OBA', oba: 'OBA', jonah: 'JON', mic: 'MIC', nah: 'NAM',
  hab: 'HAB', zeph: 'ZEP', hag: 'HAG', zec: 'ZEC', zech: 'ZEC', mal: 'MAL',
  mt: 'MAT', mat: 'MAT', matt: 'MAT', mk: 'MRK', mar: 'MRK', mark: 'MRK',
  lk: 'LUK', luk: 'LUK', luke: 'LUK', jn: 'JHN', joh: 'JHN', john: 'JHN',
  ac: 'ACT', act: 'ACT', acts: 'ACT', ro: 'ROM', rom: 'ROM', '1co': '1CO',
  '1cor': '1CO', '2co': '2CO', '2cor': '2CO', ga: 'GAL', gal: 'GAL', eph: 'EPH',
  php: 'PHP', phil: 'PHP', col: 'COL', '1th': '1TH', '1thess': '1TH',
  '2th': '2TH', '2thess': '2TH', '1ti': '1TI', '1tim': '1TI', '2ti': '2TI',
  '2tim': '2TI', tit: 'TIT', phm: 'PHM', philem: 'PHM', heb: 'HEB', jas: 'JAS',
  james: 'JAS', '1pe': '1PE', '1pet': '1PE', '2pe': '2PE', '2pet': '2PE',
  '1jn': '1JN', '1john': '1JN', '2jn': '2JN', '2john': '2JN', '3jn': '3JN',
  '3john': '3JN', jude: 'JUD', rev: 'REV', revelation: 'REV',
}

const BookmarkIcon = ({ filled = false }: { filled?: boolean }) => (
  <svg viewBox="0 0 24 24" aria-hidden="true" className={filled ? 'filled-icon' : undefined}>
    <path d="M6.5 4.5A1.5 1.5 0 0 1 8 3h8a1.5 1.5 0 0 1 1.5 1.5V21L12 17.6 6.5 21V4.5Z" />
  </svg>
)

const SearchIcon = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <circle cx="10.8" cy="10.8" r="6.3" />
    <path d="m15.5 15.5 4.2 4.2" />
  </svg>
)

const SettingsIcon = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="M4 7h10M18 7h2M4 17h2M10 17h10M14 5v4M6 15v4" />
  </svg>
)

const ArrowUpIcon = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 14 6-6 6 6" /></svg>
)

const ArrowDownIcon = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 10 6 6 6-6" /></svg>
)

const ChevronDownIcon = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m8 10 4 4 4-4" /></svg>
)

const TrashIcon = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="M4 7h16M9 7V4h6v3M7 7l1 13h8l1-13M10 11v5M14 11v5" />
  </svg>
)

const CloseIcon = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="M6.5 6.5 17.5 17.5M17.5 6.5 6.5 17.5" />
  </svg>
)

function samePosition(a: Position, b: Position) {
  return a.book === b.book && a.chapter === b.chapter && a.verse === b.verse
}

function normalizeBookName(value: string) {
  return value.toLowerCase().replace(/[^a-z0-9]/g, '')
}

type SavedState = {
  position?: Position
  handedness?: Handedness
  fontSize?: number
  theme?: Theme
  backdrop?: Backdrop
  versesPerView?: 1 | 2
  lineGuide?: boolean
  savedPlaces?: SavedPlace[]
}

function isPosition(value: unknown): value is Position {
  return Boolean(value && typeof value === 'object'
    && Number.isInteger((value as Position).book)
    && Number.isInteger((value as Position).chapter)
    && Number.isInteger((value as Position).verse)
    && (value as Position).book >= 0
    && (value as Position).chapter >= 0
    && (value as Position).verse >= 0)
}

function sanitizeSavedState(value: unknown): SavedState {
  if (!value || typeof value !== 'object') return {}
  const raw = value as Record<string, unknown>
  const saved: SavedState = {}
  if (isPosition(raw.position)) saved.position = raw.position
  if (raw.handedness === 'right' || raw.handedness === 'left') saved.handedness = raw.handedness
  if (typeof raw.fontSize === 'number' && Number.isFinite(raw.fontSize)) saved.fontSize = Math.max(26, Math.min(52, raw.fontSize))
  if (typeof raw.theme === 'string' && BACKGROUNDS.some(option => option.value === raw.theme)) saved.theme = raw.theme as Theme
  if (raw.backdrop === 'horizon') saved.backdrop = 'first-light'
  else if (typeof raw.backdrop === 'string' && BACKDROP_OPTIONS.some(option => option.value === raw.backdrop)) saved.backdrop = raw.backdrop as Backdrop
  if (raw.versesPerView === 1 || raw.versesPerView === 2) saved.versesPerView = raw.versesPerView
  if (typeof raw.lineGuide === 'boolean') saved.lineGuide = raw.lineGuide
  if (Array.isArray(raw.savedPlaces)) {
    saved.savedPlaces = raw.savedPlaces.filter((place): place is SavedPlace => Boolean(place && typeof place === 'object'
      && typeof (place as SavedPlace).id === 'string'
      && typeof (place as SavedPlace).savedAt === 'number'
      && isPosition((place as SavedPlace).position)))
  }
  return saved
}

function loadSavedState() {
  try {
    const current = localStorage.getItem(STORAGE_KEY)
    if (current) return sanitizeSavedState(JSON.parse(current))
    const legacy = localStorage.getItem(LEGACY_STORAGE_KEY)
    return legacy ? sanitizeSavedState(JSON.parse(legacy)) : {}
  } catch {
    return {}
  }
}

function getReference(bible: Bible, position: Position) {
  const book = bible.books[position.book]
  const chapter = book.chapters[position.chapter]
  return `${book.name} ${chapter.number}:${chapter.verses[position.verse].number}`
}

function resolveReference(input: string, bible: Bible): Position | null {
  const cleaned = input.trim().replace(/[.]/g, '')
  const match = cleaned.match(/^(.+?)\s*(\d+)\s*(?::|\s)\s*(\d+)?$/)
  if (!match) return null

  const [, rawBook, rawChapter, rawVerse] = match
  const bookQuery = normalizeBookName(rawBook)
  const aliasId = BOOK_ALIASES[bookQuery]
  const exactIndex = bible.books.findIndex((book) => normalizeBookName(book.name) === bookQuery)
  const aliasIndex = aliasId ? bible.books.findIndex((book) => book.id === aliasId) : -1
  const prefixMatches = bible.books
    .map((book, index) => ({ book, index }))
    .filter(({ book }) => normalizeBookName(book.name).startsWith(bookQuery))
  const bookIndex = exactIndex >= 0 ? exactIndex : aliasIndex >= 0 ? aliasIndex : prefixMatches.length === 1 ? prefixMatches[0].index : -1
  if (bookIndex < 0) return null

  const chapterNumber = Number(rawChapter)
  const chapterIndex = bible.books[bookIndex].chapters.findIndex((chapter) => chapter.number === chapterNumber)
  if (chapterIndex < 0) return null

  const verseNumber = rawVerse ? Number(rawVerse) : 1
  const verseIndex = bible.books[bookIndex].chapters[chapterIndex].verses.findIndex((verse) => verse.number === verseNumber)
  if (verseIndex < 0) return null
  return { book: bookIndex, chapter: chapterIndex, verse: verseIndex }
}

function App() {
  const saved = useMemo(() => loadSavedState(), [])
  const initialLibrary = useMemo(loadLibrary, [])
  const [personalBible, setPersonalBible] = useState(importInfo)
  const [importError, setImportError] = useState('')
  const [importBusy, setImportBusy] = useState(false)
  const library = useRef(initialLibrary)
  const [translation, setTranslation] = useState(() => initialLibrary.translation && (TRANSLATIONS[initialLibrary.translation] || initialLibrary.translation === personalBible?.id) ? initialLibrary.translation : 'WEB')
  const carryPosition = useRef<CanonicalPosition | undefined>(undefined)
  const [positionNotice, setPositionNotice] = useState('')
  const [saveError, setSaveError] = useState(false)
  const [focusWriting, setFocusWriting] = useState(false)
  const writingFullscreen = useRef(false)
  const previousButtonRef = useRef<HTMLButtonElement>(null)
  const nextButtonRef = useRef<HTMLButtonElement>(null)
  const bookmarkButtonRef = useRef<HTMLButtonElement>(null)
  const bookmarkPending = useRef(false)
  const [previousHeight, setPreviousHeight] = useState(0)
  const [lineGuide, setLineGuide] = useState(saved.lineGuide ?? false)
  const [guideHeight, setGuideHeight] = useState(54)
  const [guideTop, setGuideTop] = useState<number | null>(null)
  const [bible, setBible] = useState<Bible | null>(null)
  const [loadError, setLoadError] = useState(false)
  const [loadAttempt, setLoadAttempt] = useState(0)
  const [position, setPosition] = useState<Position>(saved.position ?? DEFAULT_POSITION)
  const [randomReturn, setRandomReturn] = useState<Position | null>(null)
  const [draftPosition, setDraftPosition] = useState<Position>(saved.position ?? DEFAULT_POSITION)
  const [handedness, setHandedness] = useState<Handedness>(saved.handedness ?? 'right')
  const [versesPerView, setVersesPerView] = useState<1 | 2>(saved.versesPerView === 2 ? 2 : 1)
  const [fontSize, setFontSize] = useState(saved.fontSize ?? 36)
  const [theme, setTheme] = useState<Theme>(saved.theme ?? 'paper')
  const [backdrop, setBackdrop] = useState<Backdrop>(saved.backdrop ?? 'daily')
  const [view, setView] = useState<ViewMode>(initialViewMode)
  const homePrimaryRef = useRef<HTMLButtonElement>(null)
  const homeCenterRef = useRef<HTMLDivElement>(null)
  const searchWrapRef = useRef<HTMLDivElement>(null)
  const [lineGuideTouched, setLineGuideTouched] = useState(false)
  const [progress, setProgress] = useState<ProgressState>(() => loadProgressState())
  const [progressInitialTab, setProgressInitialTab] = useState<ProgressTab>('journey')
  const [goalJustMet, setGoalJustMet] = useState(false)
  const [lessonCompletePrompt, setLessonCompletePrompt] = useState<{
    topicTitle: string
    stopNumber: number
    nextStop: ResolvedTopicStop | null
  } | null>(null)
  const positionRef = useRef<Position>(position)
  const [savedPlaces, setSavedPlaces] = useState<SavedPlace[]>(saved.savedPlaces ?? [])
  const { panel, shownPanel, setPanel } = usePanelMotion()
  const [bookmarkMessage, setBookmarkMessage] = useState(false)
  const [browseTestament, setBrowseTestament] = useState(0)
  const [expandedBook, setExpandedBook] = useState<number | null>(null)
  const [referenceQuery, setReferenceQuery] = useState('')
  const activeVerseRef = useRef<HTMLElement>(null)
  const searchInputRef = useRef<HTMLInputElement>(null)
  const wakeLockRef = useRef<WakeLockSentinel | null>(null)
  const dissolveClear = useInputClearDissolve(searchWrapRef, searchInputRef)

  useEffect(() => {
    let cancelled = false
    setLoadError(false)
    setBible(null)
    const loading = translation.startsWith('LOCAL_') ? readImport(translation) : fetch(`${import.meta.env.BASE_URL}data/${TRANSLATIONS[translation]}`).then(response => {
      if (!response.ok) throw new Error('Bible text did not load.')
      return response.json() as Promise<Bible>
    })
    loading
      .then((data) => {
        if (cancelled) return
        const stored = library.current.translations?.[translation]
        const savedPosition = saved.position
        const next = stored ? locate(data, stored.position) : translation === 'WEB' && savedPosition && validPosition(data, savedPosition) ? savedPosition : locate(data, carryPosition.current)
        const requested = stored?.position ?? carryPosition.current
        setPositionNotice(requested && JSON.stringify(canonical(data, next)) !== JSON.stringify(requested) ? 'That reference is unavailable in this translation. Showing Genesis 1:1.' : '')
        setRandomReturn(null)
        setPosition(next)
        setDraftPosition(next)
        setSavedPlaces(stored ? stored.savedPlaces.map(place => ({ ...place, position: locate(data, place.position) })) : translation === 'WEB' ? (saved.savedPlaces ?? []).filter((place: SavedPlace) => validPosition(data, place.position)) : [])
        setBible(data)
      })
      .catch(() => { if (!cancelled) setLoadError(true) })
    return () => { cancelled = true }
  }, [translation, saved, loadAttempt])

  useEffect(() => {
    document.documentElement.dataset.theme = theme
    if (!bible || bible.translation.id !== translation) return
    const savedPosition = randomReturn ?? position
    carryPosition.current = canonical(bible, savedPosition)
    library.current = { translation, translations: { ...library.current.translations, [translation]: {
      position: canonical(bible, savedPosition), savedPlaces: savedPlaces.map(place => ({ ...place, position: canonical(bible, place.position) })),
    } } }
    try {
      localStorage.setItem(LIBRARY_KEY, JSON.stringify(library.current))
      // Keep old WEB data intact and old global settings compatible.
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...loadSavedState(), handedness, fontSize, theme, backdrop, versesPerView, lineGuide,
        ...(translation === 'WEB' ? { position: savedPosition, savedPlaces } : {}),
      }))
      setSaveError(false)
      if (bookmarkPending.current) setBookmarkMessage(true)
      if (bookmarkPending.current && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        bookmarkButtonRef.current?.querySelector('svg')?.animate([
          { transform: 'translateY(-3px)' }, { transform: 'translateY(1px)', offset: 0.7 }, { transform: 'none' },
        ], { duration: 200, easing: 'cubic-bezier(.16,1,.3,1)' })
      }
    } catch { setSaveError(true) }
    bookmarkPending.current = false
  }, [bible, translation, position, handedness, fontSize, theme, backdrop, savedPlaces, saved, versesPerView, randomReturn, lineGuide])

  useEffect(() => { if (!bookmarkMessage) return; const timer = window.setTimeout(() => setBookmarkMessage(false), 1600); return () => clearTimeout(timer) }, [bookmarkMessage])
  useEffect(() => { if (!goalJustMet) return; const timer = window.setTimeout(() => setGoalJustMet(false), 4500); return () => clearTimeout(timer) }, [goalJustMet])
  useEffect(() => { if (!lessonCompletePrompt) return; const timer = window.setTimeout(() => setLessonCompletePrompt(null), 14000); return () => clearTimeout(timer) }, [lessonCompletePrompt])
  useEffect(() => { saveProgressState(progress) }, [progress])
  useLayoutEffect(() => { positionRef.current = position }, [position])
  useEffect(() => { setGuideTop(null) }, [position, fontSize, translation])
  useEffect(() => {
    const clear = () => setGuideTop(null)
    window.addEventListener('resize', clear)
    return () => window.removeEventListener('resize', clear)
  }, [])

  useEffect(() => {
    activeVerseRef.current?.scrollIntoView({ behavior: 'instant', block: 'nearest' })
  }, [position])

  useEffect(() => {
    if (view !== 'home' || !bible) return
    const el = homeCenterRef.current
    if (!el) return
    el.classList.remove('is-hiding', 'is-shown')
    void el.offsetHeight
    const frame = requestAnimationFrame(() => el.classList.add('is-shown'))
    return () => cancelAnimationFrame(frame)
  }, [view, bible])

  const restoreReaderFocus = useCallback(() => {
    if (view === 'writing') activeVerseRef.current?.focus({ preventScroll: true })
  }, [view])

  const openWriting = useCallback(() => {
    try { sessionStorage.setItem('scripture-scribe-view', 'writing') } catch { /* Ignore storage restrictions. */ }
    setView('writing')
    requestAnimationFrame(() => activeVerseRef.current?.focus({ preventScroll: true }))
  }, [])

  const returnHome = useCallback(() => {
    try { sessionStorage.setItem('scripture-scribe-view', 'home') } catch { /* Ignore storage restrictions. */ }
    setFocusWriting(false)
    if (writingFullscreen.current && document.fullscreenElement) void document.exitFullscreen().catch(() => {})
    writingFullscreen.current = false
    setLessonCompletePrompt(null)
    setPanel(null)
    setView('home')
  }, [setPanel])

  // A closed dialog must not consume the writer's next key during its exit animation.
  useLayoutEffect(() => { if (!panel && bible) restoreReaderFocus() }, [panel, bible, restoreReaderFocus])

  useEffect(() => {
    if (panel) {
      const timer = window.setTimeout(() => {
        if (document.activeElement?.closest('[role="dialog"]')) return
        if (panel === 'navigate') {
          if (window.matchMedia('(pointer: coarse) and (max-width: 1000px)').matches) document.querySelector<HTMLButtonElement>('[aria-label="Close passage navigator"]')?.focus()
          else searchInputRef.current?.focus()
        }
        else if (panel === 'welcome') document.querySelector<HTMLButtonElement>('[aria-label="Skip introduction"]')?.focus()
        else if (panel === 'progress') document.querySelector<HTMLButtonElement>('[aria-label="Close progress and plans"]')?.focus()
        else document.querySelector<HTMLButtonElement>('[aria-label="Close settings"]')?.focus()
      }, 80)
      return () => { window.clearTimeout(timer); requestAnimationFrame(restoreReaderFocus) }
    }
  }, [panel, bible, restoreReaderFocus])

  const ensureWakeLock = useCallback(async () => {
    try {
      if ('wakeLock' in navigator && !wakeLockRef.current) {
        wakeLockRef.current = await navigator.wakeLock.request('screen')
        wakeLockRef.current.addEventListener('release', () => {
          wakeLockRef.current = null
        })
      }
    } catch {
      // Wake lock support differs by browser. Navigation still works without it.
    }
  }, [])

  const progressSummary = useMemo(
    () => (bible ? computeBibleProgress(bible, progress) : null),
    [bible, progress],
  )

  const resolvedTopics = useMemo(
    () => (bible ? resolveTopicPaths(bible, translation, progress.written) : []),
    [bible, translation, progress.written],
  )

  const activeTopic = useMemo(
    () => (progress.activeTopicId ? resolvedTopics.find(t => t.def.id === progress.activeTopicId) ?? null : null),
    [progress.activeTopicId, resolvedTopics],
  )

  const openProgress = useCallback((tab?: ProgressTab) => {
    setProgressInitialTab(tab ?? (progress.activeTopicId ? 'topics' : progress.planChosen ? 'journey' : 'plans'))
    setPanel('progress')
  }, [progress.activeTopicId, progress.planChosen, setPanel])

  const move = useCallback(
    (direction: 1 | -1) => {
      if (!bible) return
      ensureWakeLock()
      if (direction === 1 && !randomReturn) {
        const cur = positionRef.current
        const curBook = bible.books[cur.book]
        const curChapter = curBook?.chapters[cur.chapter]
        if (curBook && curChapter) {
          const versesFinished = curChapter.verses.slice(cur.verse, cur.verse + versesPerView).map(v => ({
            bookId: curBook.id,
            chapter: curChapter.number,
            verse: v.number,
          }))
          if (activeTopic) {
            const finishedStop = activeTopic.stops.find(
              s => s.bookId === curBook.id && s.chapter === curChapter.number && versesFinished.some(v => v.verse === s.endVerse),
            )
            if (finishedStop) {
              setLessonCompletePrompt({
                topicTitle: activeTopic.def.shortTitle,
                stopNumber: finishedStop.index + 1,
                nextStop: activeTopic.stops[finishedStop.index + 1] ?? null,
              })
            }
          }
          const dailyGoal = progressSummary?.dailyGoal ?? 0
          setProgress(prev => {
            const { next, newlyAdded } = recordWrittenVerses(prev, versesFinished)
            if (newlyAdded > 0 && dailyGoal > 0) {
              const todayKey = progressSummary?.todayKey
              const before = todayKey ? (prev.dailyLog[todayKey] ?? 0) : 0
              const after = todayKey ? (next.dailyLog[todayKey] ?? 0) : 0
              if (before < dailyGoal && after >= dailyGoal) {
                setGoalJustMet(true)
              }
            }
            return next
          })
        }
      }
      setPosition((current) => {
        const next = { ...current }
        const currentChapter = bible.books[current.book].chapters[current.chapter]
        const previousChapter = current.chapter > 0 ? bible.books[current.book].chapters[current.chapter - 1] : current.book > 0 ? bible.books[current.book - 1].chapters.at(-1) : undefined
        const steps = direction === 1 ? Math.min(versesPerView, currentChapter.verses.length - current.verse) : current.verse > 0 ? Math.min(versesPerView, current.verse) : previousChapter ? (previousChapter.verses.length % versesPerView || versesPerView) : 1
        for (let step = 0; step < steps; step++) {
        const chapter = bible.books[next.book].chapters[next.chapter]
        if (direction === 1) {
          if (next.verse < chapter.verses.length - 1) next.verse += 1
          else if (next.chapter < bible.books[next.book].chapters.length - 1) {
            next.chapter += 1
            next.verse = 0
          } else if (next.book < bible.books.length - 1) {
            next.book += 1
            next.chapter = 0
            next.verse = 0
          }
        } else if (next.verse > 0) next.verse -= 1
        else if (next.chapter > 0) {
          next.chapter -= 1
          next.verse = bible.books[next.book].chapters[next.chapter].verses.length - 1
        } else if (next.book > 0) {
          next.book -= 1
          next.chapter = bible.books[next.book].chapters.length - 1
          next.verse = bible.books[next.book].chapters[next.chapter].verses.length - 1
        }
        }
        positionRef.current = next
        return next
      })
    },
    [bible, ensureWakeLock, versesPerView, randomReturn, progressSummary, activeTopic],
  )

  const openNavigator = useCallback(() => {
    setDraftPosition(position)
    setBrowseTestament(BOOK_GROUPS.some(group => group.testament === 1 && group.ids.includes(bible?.books[position.book]?.id ?? '')) ? 1 : 0)
    setExpandedBook(null)
    setReferenceQuery('')
    setPanel('navigate')
  }, [position, bible, setPanel])

  const toggleBookmark = useCallback(() => {
    const existing = savedPlaces.find(place => samePosition(place.position, position))
    bookmarkPending.current = !existing
    setSavedPlaces(places => existing
      ? places.filter(place => place.id !== existing.id)
      : [{ id: crypto.randomUUID(), position: { ...position }, savedAt: Date.now() }, ...places])
  }, [savedPlaces, position])

  const keyboardMove = useCallback((direction: 1 | -1) => {
    const button = direction === 1 ? nextButtonRef.current : previousButtonRef.current
    if (button?.disabled) return
    if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      button?.getAnimations().forEach(animation => animation.cancel())
      button?.animate([{ transform: 'translateY(2px) scale(.98)' }, { transform: 'none' }], { duration: 160, easing: 'ease-out' })
    }
    move(direction)
  }, [move])

  const exitWriting = useCallback(() => {
    setFocusWriting(false)
    if (writingFullscreen.current && document.fullscreenElement) void document.exitFullscreen().catch(() => {})
    writingFullscreen.current = false
    activeVerseRef.current?.focus({ preventScroll: true })
  }, [])

  useEffect(() => {
    const changed = () => {
      if (writingFullscreen.current && !document.fullscreenElement) {
        writingFullscreen.current = false
        setFocusWriting(false)
        activeVerseRef.current?.focus({ preventScroll: true })
      }
    }
    document.addEventListener('fullscreenchange', changed)
    return () => document.removeEventListener('fullscreenchange', changed)
  }, [])

  const enterWriting = () => {
    setPreviousHeight(activeVerseRef.current?.previousElementSibling?.getBoundingClientRect().height ?? 0)
    setFocusWriting(true)
    setPanel(null)
    void ensureWakeLock()
    if (!document.fullscreenElement && document.documentElement.requestFullscreen) {
      writingFullscreen.current = true
      void document.documentElement.requestFullscreen().catch(() => {
        writingFullscreen.current = false // Keep the full-viewport fallback usable.
      })
    }
  }

  useLayoutEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.isComposing || event.ctrlKey || event.metaKey || event.altKey || (event.shiftKey && event.key !== 'Tab') || event.repeat) return
      if (event.key === 'Escape') {
        if (panel) {
          setPanel(null)
          return
        }
        if (focusWriting) {
          exitWriting()
          return
        }
        if (view === 'writing') {
          returnHome()
          return
        }
        return
      }
      if (panel && event.key === 'Tab') {
        const controls = Array.from(document.querySelectorAll<HTMLElement>('[role="dialog"] button, [role="dialog"] input, [role="dialog"] select, [role="dialog"] a, [role="dialog"] summary')).filter(e => !e.hasAttribute('disabled') && e.offsetParent !== null && !e.closest('[inert]'))
        const first = controls[0], last = controls.at(-1)
        if (event.shiftKey && (document.activeElement === first || !controls.includes(document.activeElement as HTMLElement))) { event.preventDefault(); last?.focus() }
        else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus() }
        return
      }
      const target = event.target as HTMLElement
      if (target.closest('select, input, textarea') || target.isContentEditable || panel) return
      if (view === 'home') {
        if (event.key.toLowerCase() === 'g') {
          event.preventDefault()
          openNavigator()
          return
        }
        if (event.key.toLowerCase() === 'p') {
          event.preventDefault()
          openProgress()
          return
        }
        if (!target.closest('button, a') && ['Enter', ' '].includes(event.key)) {
          event.preventDefault()
          openWriting()
        }
        return
      }
      // Native keyboard activation stays intact; arrows work on toolbar buttons.
      if (target.closest('button, a') && [' ', 'Enter'].includes(event.key)) return
      if (event.key.toLowerCase() === 'g') {
        event.preventDefault()
        openNavigator()
        return
      }
      if (event.key.toLowerCase() === 'b') {
        event.preventDefault()
        toggleBookmark()
        return
      }
      if (event.key.toLowerCase() === 'd' || [' ', 'ArrowRight', 'ArrowDown', 'PageDown', 'Enter'].includes(event.key)) {
        event.preventDefault()
        keyboardMove(1)
      }
      if (event.key.toLowerCase() === 'a' || ['ArrowLeft', 'ArrowUp', 'PageUp', 'Backspace'].includes(event.key)) {
        event.preventDefault()
        keyboardMove(-1)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [keyboardMove, openNavigator, openProgress, openWriting, returnHome, panel, focusWriting, view, toggleBookmark, exitWriting, setPanel])

  if (loadError) {
    return (
      <main className="status-screen">
        <p className="wordmark">Scripture, by hand</p>
        <h1>The Bible text could not load.</h1>
        <p>Your place and settings are still saved in this browser. Check your connection, then try again.</p>
        <div className="status-actions">
          <button type="button" onClick={() => setLoadAttempt(attempt => attempt + 1)}>Try again</button>
          {translation !== 'WEB' && <button type="button" onClick={() => setTranslation('WEB')}>Use WEB</button>}
        </div>
      </main>
    )
  }

  if (!bible) {
    return (
      <main className="status-screen" aria-live="polite">
        <p className="wordmark">Scripture, by hand</p>
        <svg className="loading-mark" viewBox="0 0 48 48" aria-hidden="true"><path d="M22 6h4v11h10v4H26v21h-4V21H12v-4h10z" /></svg>
        <p>Preparing your place.</p>
      </main>
    )
  }

  const book = bible.books[position.book]
  const chapter = book.chapters[position.chapter]
  const currentVerse = chapter.verses[position.verse]
  const visibleVerses = chapter.verses.slice(position.verse, position.verse + versesPerView)
  const lastVerseNumber = chapter.verses[chapter.verses.length - 1].number
  const chapterProgress = (currentVerse.number / lastVerseNumber) * 100
  const controlsOnLeft = handedness === 'right'
  const atStart = position.book === 0 && position.chapter === 0 && position.verse === 0
  const finalBook = bible.books.length - 1
  const finalChapter = bible.books[finalBook].chapters.length - 1
  const finalVerse = bible.books[finalBook].chapters[finalChapter].verses.length - 1
  const atEnd = position.book === finalBook && position.chapter === finalChapter && position.verse + visibleVerses.length - 1 === finalVerse
  const currentBookmark = savedPlaces.find((place) => samePosition(place.position, position))
  const parsedReference = referenceQuery ? resolveReference(referenceQuery, bible) : null
  const displayGroups = [...BOOK_GROUPS, { title: 'Other imported books', note: 'From your personal file', testament: 0, ids: bible.books.filter(book => !BOOK_GROUPS.some(group => group.ids.includes(book.id))).map(book => book.id) }]
  const homePosition = randomReturn ?? position
  const draftBook = bible.books[draftPosition.book]
  const draftChapter = draftBook.chapters[draftPosition.chapter]

  const goTo = (nextPosition: Position) => {
    try { sessionStorage.setItem('scripture-scribe-view', 'writing') } catch { /* Ignore storage restrictions. */ }
    setRandomReturn(null)
    setLessonCompletePrompt(null)
    positionRef.current = nextPosition
    setPosition(nextPosition)
    setDraftPosition(nextPosition)
    setReferenceQuery('')
    setPanel(null)
    setView('writing')
  }

  const randomVerse = () => {
    const choices: Position[] = []
    bible.books.forEach((book, bi) => book.chapters.forEach((chapter, ci) => chapter.verses.forEach((_, vi) => {
      const candidate = { book: bi, chapter: ci, verse: vi }
      if (!samePosition(candidate, position)) choices.push(candidate)
    })))
    const next = choices[Math.floor(Math.random() * choices.length)]
    if (!next) return
    try { sessionStorage.setItem('scripture-scribe-view', 'writing') } catch { /* Ignore storage restrictions. */ }
    setLessonCompletePrompt(null)
    setRandomReturn(randomReturn ?? position)
    positionRef.current = next
    setPosition(next)
    setDraftPosition(next)
    setPanel(null)
    setView('writing')
  }

  const handleSelectPlan = (planId: PlanId) => {
    setProgress(prev => ({ ...prev, planId, planChosen: true, activeTopicId: null }))
  }

  const handleSetCustomGoal = (customDailyGoal: number) => {
    setProgress(prev => ({ ...prev, planId: 'open', planChosen: true, customDailyGoal, activeTopicId: null }))
  }

  const handleSelectTopic = (topicId: TopicId | null) => {
    setProgress(prev => ({ ...prev, activeTopicId: topicId }))
  }

  const handleStartTopicStop = (topicId: TopicId, nextPosition: Position) => {
    setProgress(prev => ({ ...prev, activeTopicId: topicId }))
    goTo(nextPosition)
  }

  const handleToggleChapter = (bookIndex: number, chapterIndex: number) => {
    const targetBook = bible.books[bookIndex]
    const targetChapter = targetBook?.chapters[chapterIndex]
    if (!targetBook || !targetChapter) return
    setProgress(prev => {
      const currentlyDone = isChapterComplete(prev.written, targetBook.id, targetChapter)
      return setChapterWritten(prev, targetBook.id, targetChapter, !currentlyDone)
    })
  }

  const handleToggleBook = (bookIndex: number, markWritten: boolean) => {
    const targetBook = bible.books[bookIndex]
    if (!targetBook) return
    setProgress(prev => setBookWritten(prev, targetBook, markWritten))
  }

  const handleMarkUpToHome = () => {
    const targetBook = bible.books[homePosition.book]
    if (!targetBook) return
    setProgress(prev => markBookUpToPosition(prev, targetBook, homePosition.chapter, homePosition.verse))
  }

  const removeSavedPlace = (id: string) => {
    setSavedPlaces((places) => places.filter((place) => place.id !== id))
  }

  const activeScene = backdrop === 'none'
    ? null
    : backdrop === 'daily'
      ? SCENES[dailySceneIndex()]
      : SCENES.find(scene => scene.id === backdrop) ?? SCENES[0]
  const translationShort = translation === 'ASV1901' ? 'ASV' : translation.startsWith('LOCAL_') ? 'Local' : translation
  const homeBook = bible.books[homePosition.book]
  const homeChapter = homeBook.chapters[homePosition.chapter]
  const homeVerse = homeChapter.verses[homePosition.verse]
  const activeTopicStop = findActiveTopicStopAtPosition(activeTopic, bible, position)
  const isHome = view === 'home'

  return (
    <>
      <div className={`chapel-scene sunlit-field${activeScene ? ' has-scene-photo' : ''}${!isHome || focusWriting ? ' scene-hidden' : ''}`} aria-hidden="true">
        {activeScene && <img key={activeScene.id} src={`${import.meta.env.BASE_URL}images/${activeScene.file}`} alt="" width="1344" height="756" decoding="async" />}
      </div>
      <main onClick={event => {
      // Pointer toolbar actions hand Space back to reading; Tab/Space remain native.
      if (event.detail > 0 && view === 'writing' && (event.target as HTMLElement).closest('.writing-tools button, .topbar button, .rail-button, .page-ribbon')) {
        activeVerseRef.current?.focus({ preventScroll: true })
      }
    }} className={`app-shell ${controlsOnLeft ? 'controls-left' : 'controls-right'} ${focusWriting ? 'focus-writing' : ''} ${isHome ? 'view-home' : 'view-writing'}`}>
      {isHome ? (
        <section className={`home-sanctuary${activeScene ? ' on-photo' : ' on-plain'}`} inert={Boolean(panel)} aria-label="Home">
          <header className="home-topbar">
            <span className="home-wordmark">Scripture, by hand</span>
            <button type="button" className="icon-button home-settings-button" onClick={() => setPanel('settings')} aria-label="Open settings"><SettingsIcon /></button>
          </header>

          <div ref={homeCenterRef} className="home-center t-stagger">
            <p className="home-kicker t-stagger-line t-stagger-line--1">Your place · {translationShort}</p>
            <h1 className="home-reference t-stagger-line t-stagger-line--2">{getReference(bible, homePosition)}</h1>
            <p className="home-preview t-stagger-line t-stagger-line--3">“{homeVerse.text.replace(/^[“"]+|[”"]+$/g, '')}”</p>
            <div className="home-primary-row t-stagger-line t-stagger-line--4">
              <button ref={homePrimaryRef} type="button" className="home-continue-button t-learn" onClick={openWriting}>
                <span>{getReference(bible, homePosition) === 'Genesis 1:1' ? 'Start writing' : 'Continue writing'}</span>
                <LearnMoreChevron className="home-continue-arrow" />
              </button>
            </div>
            <div className="home-secondary-actions t-stagger-line t-stagger-line--5">
              <button type="button" className="home-action-link" onClick={openNavigator}>Choose a passage</button>
              <button type="button" className="home-action-link" onClick={randomVerse}>Random verse</button>
              {savedPlaces.length > 0 && (
                <button type="button" className="home-action-link" onClick={openNavigator}>Saved places · {savedPlaces.length}</button>
              )}
            </div>
            {progressSummary && (() => {
              const r = 14
              const circ = 2 * Math.PI * r
              const dashOffset = circ * (1 - progressSummary.todayPercent / 100)
              const activePlan = progressSummary.activePlan
              const todayHeading = progressSummary.dailyGoal > 0
                ? progressSummary.todayGoalMet
                  ? `Today’s portion complete · ${progressSummary.todayCount}`
                  : `${progressSummary.todayCount} / ${progressSummary.dailyGoal} verses today`
                : `${progressSummary.todayCount} ${progressSummary.todayCount === 1 ? 'verse' : 'verses'} today`
              const planSubtitle = activeTopic
                ? `${activeTopic.def.title} · ${activeTopic.completedStops} of ${activeTopic.totalStops} lessons`
                : progress.planChosen
                  ? `${activePlan.definition.shortName}${activePlan.estimatedFinish && activePlan.remainingVerses > 0 ? ` · Est. ${activePlan.estimatedFinish}` : ''}`
                  : '1-yr plans or short topic mini-lessons'
              const barPercent = activeTopic
                ? Math.max(activeTopic.percent, activeTopic.writtenVerses > 0 ? 1.5 : 0)
                : Math.max(activePlan.percent, activePlan.writtenVerses > 0 ? 1.5 : 0)
              const journeyMeta = activeTopic
                ? `${activeTopic.completedStops} of ${activeTopic.totalStops} lessons · ${formatPercent(activeTopic.percent)}`
                : `${activePlan.writtenVerses.toLocaleString()} of ${activePlan.totalVerses.toLocaleString()} verses · ${formatPercent(activePlan.percent)}`
              const cardCta = activeTopic
                ? 'Topics & plans →'
                : progress.planChosen
                  ? 'Plans & map →'
                  : 'Plans & topics →'
              return (
                <button
                  type="button"
                  className="home-progress-card t-stagger-line t-stagger-line--6"
                  onClick={() => openProgress()}
                  aria-label="Open writing progress, plans, and topic mini-lessons"
                >
                  <div className="home-progress-top">
                    <div className="home-progress-today">
                      <span className="home-progress-ring" aria-hidden="true">
                        <svg viewBox="0 0 36 36">
                          <circle className="hp-ring-track" cx="18" cy="18" r={r} />
                          <circle
                            className={`hp-ring-fill${progressSummary.todayGoalMet && progressSummary.dailyGoal > 0 ? ' met' : ''}`}
                            cx="18"
                            cy="18"
                            r={r}
                            strokeDasharray={circ}
                            strokeDashoffset={dashOffset}
                          />
                        </svg>
                        {progressSummary.todayGoalMet && progressSummary.dailyGoal > 0 && (
                          <span className="hp-ring-check"><SuccessCheck show size={13} /></span>
                        )}
                      </span>
                      <span className="home-progress-copy">
                        <strong>{todayHeading}</strong>
                        <span>{planSubtitle}</span>
                      </span>
                    </div>
                    <span className="home-progress-rhythm" aria-label={`${progressSummary.daysThisWeek} of 7 days written this week`}>
                      {progressSummary.rhythm7.map(day => (
                        <span
                          key={day.dateKey}
                          className={`hp-day${day.count > 0 ? ' active' : ''}${day.metGoal ? ' met' : ''}${day.isToday ? ' today' : ''}`}
                        >
                          <span className="hp-day-dot" aria-hidden="true" />
                          <span className="hp-day-letter" aria-hidden="true">{day.weekday}</span>
                        </span>
                      ))}
                    </span>
                  </div>
                  <div className="home-progress-journey">
                    <span className="home-progress-bar" aria-hidden="true">
                      <span style={{ width: `${barPercent}%` }} />
                    </span>
                    <span className="home-progress-meta">
                      <span>{journeyMeta}</span>
                      <span className="home-progress-cta">{cardCta}</span>
                    </span>
                  </div>
                </button>
              )
            })()}
          </div>

          <footer className="home-footer">
            <p className="home-save-note" role={saveError ? 'alert' : undefined}>
              <span aria-hidden="true" />{saveError ? 'Not saved — device storage unavailable' : 'Place saved on this device'}
            </p>
            {activeScene && (
              <button type="button" className="home-scene-caption" onClick={() => setPanel('settings')}>
                {activeScene.title}{backdrop === 'daily' ? ' · Daily' : ''}
              </button>
            )}
          </footer>
        </section>
      ) : (
      <>
      <aside className="control-rail" inert={Boolean(panel)} aria-label="Verse navigation">
        <div className="control-stack">
          <button ref={previousButtonRef} type="button" className="rail-button previous-button" onClick={() => move(-1)} disabled={atStart} aria-label={versesPerView === 2 ? 'Previous verses' : 'Previous verse'}>
            <ArrowUpIcon />
            <span>Back</span>
          </button>
          <button ref={nextButtonRef} type="button" className="rail-button next-button" onClick={() => move(1)} disabled={atEnd} aria-label={versesPerView === 2 ? 'Next verses' : 'Next verse'}>
            <span>{versesPerView === 2 ? 'Next verses' : 'Next verse'}</span>
            <ArrowDownIcon />
          </button>
        </div>
      </aside>

      <section className="reader-panel" inert={Boolean(panel)}>
        <button ref={bookmarkButtonRef} type="button" className={`icon-button bookmark-button page-ribbon ${currentBookmark && !saveError ? 'selected' : ''}`} onClick={toggleBookmark} aria-label={currentBookmark ? 'Remove bookmark' : 'Save this verse'}>
          <span className="t-icon-swap" data-state={currentBookmark && !saveError ? 'b' : 'a'}>
            <span className="t-icon" data-icon="a"><BookmarkIcon filled={false} /></span>
            <span className="t-icon" data-icon="b"><BookmarkIcon filled={true} /></span>
          </span>
          {bookmarkMessage && currentBookmark && !saveError && <span className="bookmark-confirmation" aria-hidden="true">Saved</span>}
        </button>
        <div className="writing-tools">
          <div className="writing-nav-left">
            <button type="button" className="icon-button home-exit-button" onClick={returnHome} aria-label="Return home" title="Return home (Esc)"><CloseIcon /></button>
            <span className="nav-divider" aria-hidden="true" />
            <span className="writing-reference"><button className="reference-picker" type="button" onClick={openNavigator} aria-haspopup="dialog" aria-label="Choose passage or translation"><span className="picker-copy"><span>{getReference(bible, position)} · {translationShort}{randomReturn ? ' · Random' : ''}</span><span className="picker-label">Choose a passage</span></span><ChevronDownIcon /></button></span>
          </div>
          <button type="button" className="writing-mode-button" aria-pressed={focusWriting} onClick={focusWriting ? exitWriting : enterWriting}>{focusWriting ? 'Exit writing mode' : 'Enter writing mode'}</button>
          <button type="button" className="icon-button setup-button" onClick={() => setPanel('settings')} aria-label="Open settings"><SettingsIcon /></button>
          {positionNotice && <span role="status">{positionNotice}</span>}

        </div>
        <div className="scripture-wrap">
          <div className="chapter-label">
            <div className="chapter-kicker">{bible.translation.name} <span>Chapter {chapter.number}</span></div>
            <h1>{book.name}<span className="chapter-number">{String(chapter.number).padStart(2, '0')}</span></h1>
            <div className="chapter-caption"><span>Scripture, by hand.</span><span>Verse {currentVerse.number} of {lastVerseNumber}</span></div>
          </div>
          <div className="scripture" style={{ '--scripture-size': `${fontSize}px`, '--previous-height': `${previousHeight}px` } as React.CSSProperties}>
            <header className="folio-heading" aria-hidden="true">
              <span className="folio-book">{book.name}</span>
              <span className="folio-dot" />
              <span className="folio-chapter">Chapter {chapter.number}</span>
            </header>
            {activeTopic && activeTopicStop && (
              <p className="topic-lesson-note">
                <span>{activeTopic.def.shortTitle} · {activeTopicStop.index + 1}/{activeTopic.totalStops}</span>
                <em>{activeTopicStop.def.reflection}</em>
              </p>
            )}

            {visibleVerses.map((verse) => {
              const isActive = verse.number === currentVerse.number
              return (
                <article tabIndex={isActive ? -1 : undefined} className={isActive ? 'verse active' : verse.number < currentVerse.number ? 'verse previous-context' : 'verse companion'} key={verse.number} ref={isActive ? activeVerseRef : undefined} aria-current={isActive ? 'true' : undefined}>
                  <sup>{verse.number}</sup>
                  <p className={isActive && lineGuide ? 'guided-text' : undefined}
                    tabIndex={isActive && lineGuide ? 0 : undefined}
                    aria-label={isActive && lineGuide ? 'Scripture. Click a line, or use up and down arrows to move the line guide.' : undefined}
                    onClick={event => {
                      if (!isActive || !lineGuide) return
                      const height = parseFloat(getComputedStyle(event.currentTarget).lineHeight)
                      setGuideHeight(height)
                      setGuideTop(Math.floor((event.clientY - event.currentTarget.getBoundingClientRect().top) / height) * height)
                    }}
                    onKeyDown={event => {
                      if (event.ctrlKey || event.metaKey || event.altKey || event.shiftKey || event.repeat || !lineGuide || !isActive || !['ArrowUp', 'ArrowDown'].includes(event.key)) return
                      event.preventDefault(); event.stopPropagation()
                      const height = parseFloat(getComputedStyle(event.currentTarget).lineHeight)
                      setGuideHeight(height)
                      const max = event.currentTarget.offsetHeight - height
                      setGuideTop(top => Math.max(0, Math.min(max, (top ?? 0) + (event.key === 'ArrowDown' ? height : -height))))
                    }}
                    data-line-marked={isActive && lineGuide && guideTop !== null ? true : undefined}
                    style={isActive && lineGuide && guideTop !== null ? { '--guide-top': `${guideTop}px`, '--guide-height': `${guideHeight}px` } as React.CSSProperties : undefined}
                  >{verse.text}</p>
                </article>
              )
            })}
          </div>
        </div>

        <footer className="reader-footer">
          <div className="chapter-position" role="progressbar" aria-label="Chapter position" aria-valuemin={1} aria-valuemax={lastVerseNumber} aria-valuenow={currentVerse.number} aria-valuetext={`${book.name} ${chapter.number} · Verse ${currentVerse.number} of ${lastVerseNumber}`}>
            <div className="chapter-position-line" aria-hidden="true"><span style={{ '--progress': `${chapterProgress}%` } as React.CSSProperties} /></div>
            <p>{book.name} {chapter.number} · Verse {currentVerse.number} of {lastVerseNumber}</p>
          </div>
          {progressSummary && (
            <button
              type="button"
              className={`writing-today-pill${lessonCompletePrompt || (progressSummary.todayGoalMet && progressSummary.dailyGoal > 0) ? ' goal-met' : ''}${lessonCompletePrompt || goalJustMet ? ' just-met' : ''}`}
              onClick={() => {
                if (lessonCompletePrompt) {
                  const next = lessonCompletePrompt.nextStop
                  setLessonCompletePrompt(null)
                  if (next?.startPosition) goTo(next.startPosition)
                  else openProgress('topics')
                } else {
                  openProgress(activeTopic ? 'topics' : 'journey')
                }
              }}
              aria-label={
                lessonCompletePrompt
                  ? lessonCompletePrompt.nextStop
                    ? `Continue to next lesson: ${lessonCompletePrompt.nextStop.reference}`
                    : `View completed ${lessonCompletePrompt.topicTitle} lessons`
                  : 'View writing progress and plans'
              }
            >
              <span className="today-dot" aria-hidden="true" />
              <TextStateSwap
                stateKey={
                  lessonCompletePrompt
                    ? `lesson-${lessonCompletePrompt.stopNumber}`
                    : goalJustMet
                      ? 'goal-just-met'
                      : 'count'
                }
              >
                {lessonCompletePrompt ? (
                  <span>
                    {lessonCompletePrompt.nextStop
                      ? `✓ Lesson ${lessonCompletePrompt.stopNumber} done · Next: ${lessonCompletePrompt.nextStop.reference} →`
                      : `✓ ${lessonCompletePrompt.topicTitle} complete · View topics →`}
                  </span>
                ) : goalJustMet ? (
                  <span>Today’s portion complete · <SubtleNumber value={progressSummary.todayCount} /></span>
                ) : progressSummary.dailyGoal > 0 ? (
                  <span><SubtleNumber value={progressSummary.todayCount} />{' / '}{progressSummary.dailyGoal} today</span>
                ) : (
                  <span><SubtleNumber value={progressSummary.todayCount} /> today</span>
                )}
              </TextStateSwap>
            </button>
          )}
          <p className="keyboard-hint">Space or arrow key to continue</p>
          <p className="saved-status" role={saveError ? 'alert' : undefined}><span aria-hidden="true" />{saveError ? 'Not saved — device storage unavailable' : 'Place saved on this device'}</p>
        </footer>
      </section>
      </>
      )}

      <span className="sr-only" role="status">{bookmarkMessage && currentBookmark && !saveError ? 'Bookmark saved' : ''}</span>
      {shownPanel && (
        <div key={shownPanel} className="dialog-backdrop" data-closing={!panel || undefined} inert={!panel} aria-hidden={!panel || undefined} onMouseDown={() => setPanel(null)}>
          {shownPanel === 'welcome' ? (
            <section className="settings-dialog welcome-dialog" role={panel ? 'dialog' : undefined} aria-modal={panel ? true : undefined} aria-labelledby="welcome-title" onMouseDown={event => event.stopPropagation()}>
              <div className="dialog-heading"><h1 id="welcome-title" tabIndex={-1}>Scripture, in your own handwriting.</h1><button type="button" className="close-button" aria-label="Skip introduction" onClick={() => { setPanel(null); openWriting() }}>×</button></div>
              <p className="welcome-copy">Bring a notebook and a pen. Choose a passage, then use your free hand to move through it.</p>
              <div className="welcome-desk" data-hand={handedness} aria-hidden="true"><span className="desk-control">Next →</span><span className="desk-page"><span>Notebook</span><i/><i/><i/></span></div>
              <div className="settings-group"><div className="setting-copy"><h2>Which hand do you write with?</h2><p>We’ll put the controls on the other side.</p></div><div className="segmented-control hand-choice" data-selection={handedness === 'right' ? 0 : 1} role="group" aria-label="Writing hand"><button type="button" className={handedness === 'right' ? 'selected' : ''} aria-pressed={handedness === 'right'} onClick={() => setHandedness('right')}>Right</button><button type="button" className={handedness === 'left' ? 'selected' : ''} aria-pressed={handedness === 'left'} onClick={() => setHandedness('left')}>Left</button></div></div>
              <button type="button" className="primary-button welcome-start" onClick={openNavigator}>Choose my first passage</button>
              <button type="button" className="welcome-skip" onClick={() => { setPanel(null); openWriting() }}>{getReference(bible, position) === 'Genesis 1:1' ? 'Start with Genesis' : `Continue at ${getReference(bible, position)}`}</button>
              <p className="welcome-privacy">No account needed. Your place stays in this browser.</p>
            </section>
          ) : shownPanel === 'navigate' ? (
            <section className="settings-dialog navigator-dialog" role={panel ? 'dialog' : undefined} aria-modal={panel ? true : undefined} aria-labelledby="navigator-title" onMouseDown={(event) => event.stopPropagation()}>
              <div className="dialog-heading">
                <div>
                  <h1 id="navigator-title">Choose a passage.</h1>
                </div>
                <button type="button" className="close-button" onClick={() => setPanel(null)} aria-label="Close passage navigator">×</button>
              </div>

              <button type="button" className="continue-place" onClick={() => goTo(homePosition)}>Continue at {getReference(bible, homePosition)}<span>Your saved place →</span></button>
              <div className="navigator-utilities">
              <label className="navigator-translation">Bible translation
                <select name="navigator-translation" value={translation} onChange={event => { setPanel(null); setTranslation(event.target.value) }}>
                  {personalBible && <option value={personalBible.id}>{personalBible.name} · Personal import</option>}
                  <option value="WEB">World English Bible</option>
                  <option value="DRA">Douay-Rheims 1899 · Catholic</option>
                  <option value="BSB">Berean Standard Bible</option>
                  <option value="ASV1901">American Standard Version (1901)</option>
                </select>
              </label>
              <div ref={searchWrapRef} className={`reference-search t-clear${referenceQuery ? ' has-value' : ''}`}>
                <SearchIcon />
                <input ref={searchInputRef} name="reference" value={referenceQuery} onChange={(event) => setReferenceQuery(event.target.value)} onKeyDown={(event) => {
                  if (event.key === 'Enter' && parsedReference) goTo(parsedReference)
                }} placeholder="Type a reference, such as John 3:16" aria-label="Bible reference" autoComplete="off" />
                <div className="t-clear-mirror" aria-hidden="true" />
                <div className="t-clear-placeholder" aria-hidden="true">Type a reference, such as John 3:16</div>
                <div className="t-clear-glow" aria-hidden="true" />
                {referenceQuery && <button type="button" className="t-clear-btn" onClick={() => dissolveClear(referenceQuery, () => setReferenceQuery(''))} aria-label="Clear reference">×</button>}
              </div>

              </div>
              {translation === 'DRA' && <p className="edition-note">Catholic edition · Traditional English and Psalm numbering.</p>}
              {referenceQuery && (
                <div className="reference-result" aria-live="polite">
                  {parsedReference ? (
                    <button type="button" onClick={() => goTo(parsedReference)}>
                      <span>Go to</span>
                      <strong>{getReference(bible, parsedReference)}</strong>
                      <ArrowDownIcon />
                    </button>
                  ) : <p>Enter a complete reference with a valid book, chapter, and verse.</p>}
                </div>
              )}

              <section className="starting-points" aria-labelledby="starting-title">
                <h2 id="starting-title">Not sure where to begin?</h2>
                <div>{[{ ref: translation === 'DRA' ? 'Psalms 22:1' : 'Psalms 23:1', label: translation === 'DRA' ? 'Psalm 22' : 'Psalm 23', note: 'Trust and care' }, { ref: 'John 1:1', label: 'John 1', note: 'An introduction to Jesus' }, { ref: 'Matthew 5:1', label: 'Matthew 5', note: 'The Sermon on the Mount' }].filter(item => resolveReference(item.ref, bible)).map(item => <button type="button" key={item.ref} onClick={() => { const target = resolveReference(item.ref, bible); if (target) goTo(target) }}><strong>{item.label}</strong><span>{item.note}</span></button>)}</div>
                <button type="button" className="navigator-topics-link t-learn" onClick={() => openProgress('topics')}>
                  Or write by topic · Forgiveness, Peace, Courage, Gratitude… <span className="inline-learn-cta">Explore <LearnMoreChevron /></span>
                </button>
              </section>
              <div className="discovery-alternative">
              <button type="button" className="restore-hint random-verse" onClick={randomVerse}>Write a random verse</button>
              {randomReturn ? <button type="button" className="restore-hint return-place" onClick={() => goTo(randomReturn)}>Return to saved place · {getReference(bible, randomReturn)}</button> : null}
              <p className="random-note">Your saved place stays put.</p>
              </div>
              <section className="book-browser" aria-labelledby="books-title">
                <h2 id="books-title">Browse the books</h2>
                <div className="testament-tabs" data-selection={browseTestament} role="group" aria-label="Testament">
                  {(['Old Testament', 'New Testament'] as const).map((label, index) => <button key={label} type="button" aria-pressed={browseTestament === index} onClick={() => { setBrowseTestament(index); setExpandedBook(null) }}>{label}</button>)}
                </div>
                {displayGroups.filter(group => group.testament === browseTestament && bible.books.some(book => group.ids.includes(book.id))).map(group => <section className="book-group" key={group.title}>
                  <h3>{group.title}<span>{group.note}</span></h3>
                  <div className="book-grid">{bible.books.map((item, index) => ({item,index})).filter(({item}) => group.ids.includes(item.id)).map(({item,index}) => {
                    const bookProg = progressSummary?.bookMap.get(item.id)
                    const progressNote = bookProg && bookProg.status === 'complete'
                      ? ' · Written'
                      : bookProg && bookProg.writtenVerses > 0
                        ? ` · ${formatPercent(bookProg.percent)}`
                        : ''
                    return (
                    <div className={`book-entry ${expandedBook === index ? 'expanded' : ''}`} key={item.id}>
                    <button type="button" className="book-cover" aria-expanded={expandedBook === index} aria-controls={`chapters-${item.id}`} onClick={() => setExpandedBook(expandedBook === index ? null : index)}>
                      <strong>{item.name}</strong><span>{item.chapters.length} {item.chapters.length === 1 ? 'chapter' : 'chapters'}{progressNote}{homePosition.book === index ? ' · Your place' : ''}</span>
                    </button>
                    <BookChapters open={expandedBook === index} id={`chapters-${item.id}`}><p>Choose a chapter to start writing.</p><div className="chapter-grid">{item.chapters.map((ch, ci) => <button type="button" key={ch.number} aria-label={`${item.name} ${ch.number}${homePosition.book === index && homePosition.chapter === ci ? ' · Your place' : ''}`} aria-current={homePosition.book === index && homePosition.chapter === ci ? 'location' : undefined} onClick={() => goTo({book:index, chapter:ci, verse:0})}>{ch.number}</button>)}</div></BookChapters>
                  </div>
                    )
                  })}</div>
                </section>)}
              </section>
              <details className="specific-passage"><summary>Choose a specific verse</summary>

              <div className="passage-selectors three-up">
                <label>
                  <span>Book</span>
                  <select name="book" value={draftPosition.book} onChange={(event) => setDraftPosition({ book: Number(event.target.value), chapter: 0, verse: 0 })}>
                    {bible.books.map((item, index) => <option value={index} key={item.id}>{item.name}</option>)}
                  </select>
                </label>
                <label>
                  <span>Chapter</span>
                  <select name="chapter" value={draftPosition.chapter} onChange={(event) => setDraftPosition({ ...draftPosition, chapter: Number(event.target.value), verse: 0 })}>
                    {draftBook.chapters.map((item, index) => <option value={index} key={item.number}>{item.number}</option>)}
                  </select>
                </label>
                <label>
                  <span>Verse</span>
                  <select name="verse" value={draftPosition.verse} onChange={(event) => setDraftPosition({ ...draftPosition, verse: Number(event.target.value) })}>
                    {draftChapter.verses.map((item, index) => <option value={index} key={item.number}>{item.number}</option>)}
                  </select>
                </label>
              </div>
              <button type="button" className="primary-button" onClick={() => goTo(draftPosition)}>Go to {getReference(bible, draftPosition)}</button>

              </details>

              <section className="saved-places-section" aria-labelledby="saved-places-title">
                <div className="saved-places-heading">
                  <div>
                    <h2 id="saved-places-title">Saved places</h2>
                    <p>Your place is saved automatically, except during random exploration.</p>
                  </div>
                  <span>{savedPlaces.length}</span>
                </div>
                {savedPlaces.length ? (
                  <div className="saved-places-list">
                    {savedPlaces.map((place) => {
                      const savedBook = bible.books[place.position.book]
                      const savedChapter = savedBook.chapters[place.position.chapter]
                      const savedVerse = savedChapter.verses[place.position.verse]
                      return (
                        <div className="saved-place" key={place.id}>
                          <button type="button" className="saved-place-link" onClick={() => goTo(place.position)}>
                            <strong>{getReference(bible, place.position)}</strong>
                            <span>{savedVerse.text}</span>
                          </button>
                          <button type="button" className="remove-place" onClick={() => removeSavedPlace(place.id)} aria-label={`Remove bookmark for ${getReference(bible, place.position)}`}><TrashIcon /></button>
                        </div>
                      )
                    })}
                  </div>
                ) : <p className="empty-saved-places">Use the bookmark in the reader to keep passages here.</p>}
              </section>
            </section>
          ) : shownPanel === 'progress' && progressSummary ? (
            <ProgressModal
              open={Boolean(panel)}
              bible={bible}
              progress={progress}
              summary={progressSummary}
              topics={resolvedTopics}
              activeTopic={activeTopic}
              homePosition={homePosition}
              homeReference={getReference(bible, homePosition)}
              initialTab={progressInitialTab}
              onClose={() => setPanel(null)}
              onSelectPlan={handleSelectPlan}
              onSetCustomGoal={handleSetCustomGoal}
              onSelectTopic={handleSelectTopic}
              onStartTopicStop={handleStartTopicStop}
              onJumpTo={goTo}
              onToggleChapter={handleToggleChapter}
              onToggleBook={handleToggleBook}
              onMarkUpToHome={handleMarkUpToHome}
            />
          ) : (
            <section className="settings-dialog" role={panel ? 'dialog' : undefined} aria-modal={panel ? true : undefined} aria-labelledby="settings-title" onMouseDown={(event) => event.stopPropagation()}>
              <div className="dialog-heading">
                <div>
                  <h1 id="settings-title">Make it comfortable.</h1>
                </div>
                <button type="button" className="close-button" onClick={() => setPanel(null)} aria-label="Close settings">×</button>
              </div>

              <div className="settings-group">
                <div className="setting-copy">
                  <h2>Writing hand</h2>
                  <p>The main control moves to your free hand.</p>
                </div>
                <div className="segmented-control hand-choice" data-selection={handedness === 'right' ? 0 : 1} role="group" aria-label="Writing hand">
                  <button type="button" className={handedness === 'right' ? 'selected' : ''} aria-pressed={handedness === 'right'} onClick={() => setHandedness('right')}>Right</button>
                  <button type="button" className={handedness === 'left' ? 'selected' : ''} aria-pressed={handedness === 'left'} onClick={() => setHandedness('left')}>Left</button>
                </div>
              </div>

              <div className="settings-group">
                <div className="setting-copy">
                  <h2>Scripture size</h2>
                  <p>Make the text comfortable at arm’s length.</p>
                </div>
                <div className="font-control" role="group" aria-label="Scripture size">
                  <button type="button" disabled={fontSize <= 26} onClick={() => setFontSize(Math.max(26, fontSize - 2))} aria-label="Decrease Scripture size">A<span className="size-sign" aria-hidden="true">−</span></button>
                  <strong>{fontSize}</strong>
                  <button type="button" disabled={fontSize >= 52} onClick={() => setFontSize(Math.min(52, fontSize + 2))} aria-label="Increase Scripture size">A<span className="size-sign" aria-hidden="true">+</span></button>
                </div>
              </div>

              <div className="settings-group">
                <div className="setting-copy">
                  <h2>Background</h2>
                  <p>A comfortable reading surface, saved on this device.</p>
                </div>
                <div className="segmented-control background-options" role="group" aria-label="Background">
                  {BACKGROUNDS.map(option => <button key={option.value} type="button" aria-pressed={theme === option.value} className={theme === option.value ? 'selected' : ''} onClick={() => setTheme(option.value)}>{option.label}</button>)}
                </div>
              </div>

              <div className="settings-group">
                <div className="setting-copy">
                  <h2>Home scene</h2>
                  <p>Calm photography on your home screen. Never shown while writing.</p>
                </div>
                <div className="scene-options" role="group" aria-label="Home scene">
                  {BACKDROP_OPTIONS.map(option => <button key={option.value} type="button" aria-pressed={backdrop === option.value} className={backdrop === option.value ? 'selected' : ''} onClick={() => setBackdrop(option.value)}>{option.label}</button>)}
                </div>
              </div>

              <div className="settings-group">
                <div className="setting-copy"><h2>Line guide</h2><p>Mark the line you are copying.</p></div>
                <button
                  className={`line-guide-button t-toggle${lineGuideTouched ? ' is-init' : ''}`}
                  type="button"
                  aria-label="Line guide"
                  aria-pressed={lineGuide}
                  data-on={lineGuide ? 'true' : 'false'}
                  onClick={() => { setLineGuideTouched(true); setLineGuide(!lineGuide); setGuideTop(null) }}
                >
                  <span className="line-guide-track" aria-hidden="true"><span className="t-toggle-thumb" /></span>
                  <span>{lineGuide ? 'On' : 'Off'}</span>
                </button>
              </div>
              <div className="settings-group"><div className="setting-copy"><h2>Verses in view</h2><p>Next advances past the displayed verses.</p></div><div className="segmented-control verse-choice" data-selection={versesPerView - 1} role="group" aria-label="Verses in view"><button type="button" className={versesPerView === 1 ? 'selected' : ''} aria-pressed={versesPerView === 1} onClick={() => setVersesPerView(1)}>One</button><button type="button" className={versesPerView === 2 ? 'selected' : ''} aria-pressed={versesPerView === 2} onClick={() => setVersesPerView(2)}>Two</button></div></div>
              <SmoothAccordion title="Keyboard shortcuts" className="dialog-note">
                <p>A / D, Space, or arrows move through verses. Press G to choose a passage, B to bookmark, P on home for progress &amp; plans, or Esc to return home.</p>
              </SmoothAccordion>
              <button type="button" className="primary-button" onClick={() => setPanel(null)}>{isHome ? 'Done' : 'Return to writing'}</button>
              <button type="button" className="restore-hint" onClick={() => setPanel('welcome')}>Show introduction</button>
              <details className="personal-import"><summary>Import your own Bible text</summary>
                <p>JSON only, up to 12 MB. Use text you have permission to use. Files stay in this browser; clearing browser data removes them. PDF and EPUB are not supported.</p>
                <a href={`${import.meta.env.BASE_URL}data/import-example.json`} download>Download example format</a>
                <label>Choose Bible JSON<input type="file" accept=".json,application/json" disabled={importBusy} onChange={async event => {
                  const file = event.target.files?.[0]; if (!file) return
                  event.target.value = ''; setImportError(''); setImportBusy(true)
                  try { const info = await storeImport(file); setPersonalBible(info); setTranslation(info.id); setPanel(null) }
                  catch (error) { setImportError(error instanceof Error ? error.message : 'Import failed. Your existing text has not changed.') }
                  finally { setImportBusy(false) }
                }} /></label>
                {importBusy && <p role="status">Checking and saving your file…</p>}{importError && <p role="alert">{importError}</p>}
              </details>
              <p className="copyright-note">{bible.translation.notice} {bible.translation.source && <a href={bible.translation.source} target="_blank" rel="noreferrer">Translation source</a>}</p>
            </section>
          )}
        </div>
      )}
    </main>
    </>
  )
}

export default App
