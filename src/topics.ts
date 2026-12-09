import {
  type ProgressBible,
  type ProgressPosition,
  chapterKey,
  parseVerseRanges,
} from './progress'

export type TopicId =
  | 'forgiveness'
  | 'peace'
  | 'courage'
  | 'gratitude'
  | 'comfort'
  | 'wisdom'

export type TopicStopDef = {
  id: string
  title: string
  reflection: string
  bookId: string
  chapter: number
  startVerse: number
  endVerse: number
  /** Catholic Douay-Rheims (Septuagint/Vulgate) Psalm numbering offset when applicable */
  dra?: { chapter: number; startVerse: number; endVerse: number }
}

export type TopicPathDef = {
  id: TopicId
  title: string
  shortTitle: string
  tagline: string
  description: string
  stops: readonly TopicStopDef[]
}

export const TOPIC_PATHS: readonly TopicPathDef[] = [
  {
    id: 'forgiveness',
    title: 'Forgiveness',
    shortTitle: 'Forgiveness',
    tagline: 'Releasing resentment and receiving mercy',
    description: 'Seven short passages to sit with when letting go feels slow or costly.',
    stops: [
      {
        id: 'forg-1',
        title: 'Softening bitterness',
        reflection: 'Notice how forgiving begins with loosening the grip of anger and sharpness.',
        bookId: 'EPH',
        chapter: 4,
        startVerse: 31,
        endVerse: 32,
      },
      {
        id: 'forg-2',
        title: 'As far as east from west',
        reflection: 'Before forgiving anyone else, linger over how completely mercy is offered to you.',
        bookId: 'PSA',
        chapter: 103,
        startVerse: 8,
        endVerse: 12,
        dra: { chapter: 102, startVerse: 8, endVerse: 12 },
      },
      {
        id: 'forg-3',
        title: 'Mercy received, mercy given',
        reflection: 'Jesus links the healing of our own hearts with the grace we extend outward.',
        bookId: 'MAT',
        chapter: 6,
        startVerse: 14,
        endVerse: 15,
      },
      {
        id: 'forg-4',
        title: 'Bearing with one another',
        reflection: 'Patience and forgiveness are put on one quiet morning at a time.',
        bookId: 'COL',
        chapter: 3,
        startVerse: 12,
        endVerse: 13,
      },
      {
        id: 'forg-5',
        title: 'Putting down the ledger',
        reflection: 'Seventy times seven is not math — it is choosing to stop keeping score.',
        bookId: 'MAT',
        chapter: 18,
        startVerse: 21,
        endVerse: 22,
      },
      {
        id: 'forg-6',
        title: 'Mercy in the hardest hour',
        reflection: 'Even inside real pain, forgiveness refuses to let injury have the last word.',
        bookId: 'LUK',
        chapter: 23,
        startVerse: 33,
        endVerse: 34,
      },
      {
        id: 'forg-7',
        title: 'Overcoming evil with good',
        reflection: 'Handing over the debt leaves room in your life for peace again.',
        bookId: 'ROM',
        chapter: 12,
        startVerse: 17,
        endVerse: 21,
      },
    ],
  },
  {
    id: 'peace',
    title: 'Peace in Anxious Seasons',
    shortTitle: 'Peace & Calm',
    tagline: 'Quieting a racing mind when the future feels uncertain',
    description: 'Seven unhurried passages for trading worry for steady trust.',
    stops: [
      {
        id: 'peace-1',
        title: 'The peace that guards',
        reflection: 'Turn the loop of worry into one plain, honest sentence of prayer.',
        bookId: 'PHP',
        chapter: 4,
        startVerse: 6,
        endVerse: 7,
      },
      {
        id: 'peace-2',
        title: 'Consider the birds',
        reflection: 'Worry asks for tomorrow’s strength today; trust meets the hour in front of you.',
        bookId: 'MAT',
        chapter: 6,
        startVerse: 25,
        endVerse: 27,
      },
      {
        id: 'peace-3',
        title: 'Still waters and valleys',
        reflection: 'Peace is not the absence of valleys — it is walking through them accompanied.',
        bookId: 'PSA',
        chapter: 23,
        startVerse: 1,
        endVerse: 4,
        dra: { chapter: 22, startVerse: 1, endVerse: 4 },
      },
      {
        id: 'peace-4',
        title: 'A steadfast mind',
        reflection: 'Slow your pen on the words “perfect peace” and let them settle.',
        bookId: 'ISA',
        chapter: 26,
        startVerse: 3,
        endVerse: 4,
      },
      {
        id: 'peace-5',
        title: 'Rest for the weary',
        reflection: 'You were never meant to carry what is heavier than your hands can hold.',
        bookId: 'MAT',
        chapter: 11,
        startVerse: 28,
        endVerse: 30,
      },
      {
        id: 'peace-6',
        title: 'Casting your cares',
        reflection: 'Name the weight you have been rehearsing and set it down on paper.',
        bookId: '1PE',
        chapter: 5,
        startVerse: 6,
        endVerse: 7,
      },
      {
        id: 'peace-7',
        title: 'Not as the world gives',
        reflection: 'Receive a calmer kind of peace that does not wait for everything to go smoothly.',
        bookId: 'JHN',
        chapter: 14,
        startVerse: 27,
        endVerse: 27,
      },
    ],
  },
  {
    id: 'courage',
    title: 'Courage & Steadiness',
    shortTitle: 'Courage',
    tagline: 'Quiet resolve when the road ahead feels daunting',
    description: 'Six grounding passages for stepping forward without rushing or shrinking back.',
    stops: [
      {
        id: 'cour-1',
        title: 'Strong and courageous',
        reflection: 'Courage is not feeling fearless; it is moving forward knowing you are not alone.',
        bookId: 'JOS',
        chapter: 1,
        startVerse: 9,
        endVerse: 9,
      },
      {
        id: 'cour-2',
        title: 'Held upright',
        reflection: 'Read the promise once before copying: strength arrives as you need it.',
        bookId: 'ISA',
        chapter: 41,
        startVerse: 10,
        endVerse: 10,
      },
      {
        id: 'cour-3',
        title: 'Light in the dark',
        reflection: 'Steadiness grows in the quiet space between fear and your next step.',
        bookId: 'PSA',
        chapter: 27,
        startVerse: 1,
        endVerse: 1,
        dra: { chapter: 26, startVerse: 1, endVerse: 1 },
      },
      {
        id: 'cour-4',
        title: 'Power, love, and a sound mind',
        reflection: 'Fear narrows your field of view; love and clarity widen it again.',
        bookId: '2TI',
        chapter: 1,
        startVerse: 7,
        endVerse: 7,
      },
      {
        id: 'cour-5',
        title: 'A very present help',
        reflection: 'Even when familiar ground shifts, there is a deeper anchor beneath it.',
        bookId: 'PSA',
        chapter: 46,
        startVerse: 1,
        endVerse: 3,
        dra: { chapter: 45, startVerse: 2, endVerse: 4 },
      },
      {
        id: 'cour-6',
        title: 'Running with endurance',
        reflection: 'Lay down the extra weight and keep your eyes on what lasts.',
        bookId: 'HEB',
        chapter: 12,
        startVerse: 1,
        endVerse: 2,
      },
    ],
  },
  {
    id: 'gratitude',
    title: 'Gratitude & Wonder',
    shortTitle: 'Gratitude',
    tagline: 'Training your eyes to notice everyday goodness',
    description: 'Six bright passages to slow down and give thanks on ordinary days.',
    stops: [
      {
        id: 'grat-1',
        title: 'Enter with thanksgiving',
        reflection: 'Begin with praise before bringing a single request to the page.',
        bookId: 'PSA',
        chapter: 100,
        startVerse: 1,
        endVerse: 5,
        dra: { chapter: 99, startVerse: 1, endVerse: 5 },
      },
      {
        id: 'grat-2',
        title: 'Thanks in every season',
        reflection: 'Gratitude is not pretending things are easy — it is noticing light inside them.',
        bookId: '1TH',
        chapter: 5,
        startVerse: 16,
        endVerse: 18,
      },
      {
        id: 'grat-3',
        title: 'Every good gift',
        reflection: 'Pause after copying and recall one small, unhurried gift from this week.',
        bookId: 'JAS',
        chapter: 1,
        startVerse: 17,
        endVerse: 17,
      },
      {
        id: 'grat-4',
        title: 'This is the day',
        reflection: 'Treat today itself — not only some future milestone — as worthy of attention.',
        bookId: 'PSA',
        chapter: 118,
        startVerse: 24,
        endVerse: 24,
        dra: { chapter: 117, startVerse: 24, endVerse: 24 },
      },
      {
        id: 'grat-5',
        title: 'New every morning',
        reflection: 'Mercy resets at dawn, even after yesterday felt worn thin.',
        bookId: 'LAM',
        chapter: 3,
        startVerse: 22,
        endVerse: 24,
      },
      {
        id: 'grat-6',
        title: 'A thankful heart',
        reflection: 'Let gratitude quietly shape the tone of your words and work today.',
        bookId: 'COL',
        chapter: 3,
        startVerse: 15,
        endVerse: 17,
      },
    ],
  },
  {
    id: 'comfort',
    title: 'Comfort in Grief & Hardship',
    shortTitle: 'Comfort',
    tagline: 'Honest words for sorrow, loss, and heavy days',
    description: 'Six gentle passages that make room for sorrow without rushing past it.',
    stops: [
      {
        id: 'comf-1',
        title: 'Near to the brokenhearted',
        reflection: 'You do not have to tidy up your grief before bringing it to the page.',
        bookId: 'PSA',
        chapter: 34,
        startVerse: 18,
        endVerse: 18,
        dra: { chapter: 33, startVerse: 19, endVerse: 19 },
      },
      {
        id: 'comf-2',
        title: 'Blessed are those who mourn',
        reflection: 'Sorrow is not a failure of faith; it is met with real comfort.',
        bookId: 'MAT',
        chapter: 5,
        startVerse: 4,
        endVerse: 4,
      },
      {
        id: 'comf-3',
        title: 'Honest with your own soul',
        reflection: 'Scripture holds heavy questions right alongside quiet hope.',
        bookId: 'PSA',
        chapter: 42,
        startVerse: 11,
        endVerse: 11,
        dra: { chapter: 41, startVerse: 12, endVerse: 12 },
      },
      {
        id: 'comf-4',
        title: 'The God of all comfort',
        reflection: 'Receive comfort first — there is no hurry to be strong for anyone else.',
        bookId: '2CO',
        chapter: 1,
        startVerse: 3,
        endVerse: 4,
      },
      {
        id: 'comf-5',
        title: 'Nothing can separate',
        reflection: 'Neither grief, nor distance, nor fear can sever love.',
        bookId: 'ROM',
        chapter: 8,
        startVerse: 38,
        endVerse: 39,
      },
      {
        id: 'comf-6',
        title: 'Every tear wiped away',
        reflection: 'Hold onto the promise that loss does not get the final word.',
        bookId: 'REV',
        chapter: 21,
        startVerse: 4,
        endVerse: 4,
      },
    ],
  },
  {
    id: 'wisdom',
    title: 'Wisdom for Everyday Decisions',
    shortTitle: 'Wisdom',
    tagline: 'Clarity, humility, and patience when choosing your next step',
    description: 'Six practical passages for slowing down before big or tangled choices.',
    stops: [
      {
        id: 'wis-1',
        title: 'Asking without hesitation',
        reflection: 'Wisdom begins by admitting you do not have to figure everything out alone.',
        bookId: 'JAS',
        chapter: 1,
        startVerse: 5,
        endVerse: 5,
      },
      {
        id: 'wis-2',
        title: 'Straight paths',
        reflection: 'Release the need to control every outcome before taking the next step.',
        bookId: 'PRO',
        chapter: 3,
        startVerse: 5,
        endVerse: 6,
      },
      {
        id: 'wis-3',
        title: 'Planning with open hands',
        reflection: 'Make thoughtful plans, then hold them lightly enough to be guided.',
        bookId: 'PRO',
        chapter: 16,
        startVerse: 3,
        endVerse: 3,
      },
      {
        id: 'wis-4',
        title: 'What is simple and true',
        reflection: 'When a decision grows noisy, return to justice, mercy, and humility.',
        bookId: 'MIC',
        chapter: 6,
        startVerse: 8,
        endVerse: 8,
      },
      {
        id: 'wis-5',
        title: 'A lamp for your feet',
        reflection: 'A lamp lights the next step, not the whole road — and that is enough.',
        bookId: 'PSA',
        chapter: 119,
        startVerse: 105,
        endVerse: 105,
        dra: { chapter: 118, startVerse: 105, endVerse: 105 },
      },
      {
        id: 'wis-6',
        title: 'What true wisdom feels like',
        reflection: 'Check your choices by their fruit: peaceable, gentle, and open to reason.',
        bookId: 'JAS',
        chapter: 3,
        startVerse: 17,
        endVerse: 17,
      },
    ],
  },
]

const VALID_TOPIC_IDS = new Set<TopicId>(TOPIC_PATHS.map(t => t.id))

export function isTopicId(value: unknown): value is TopicId {
  return typeof value === 'string' && VALID_TOPIC_IDS.has(value as TopicId)
}

export type ResolvedTopicStop = {
  def: TopicStopDef
  index: number
  bookId: string
  chapter: number
  startVerse: number
  endVerse: number
  reference: string
  startPosition: ProgressPosition | null
  verseCount: number
  writtenVerses: number
  completed: boolean
}

export type ResolvedTopicPath = {
  def: TopicPathDef
  stops: ResolvedTopicStop[]
  completedStops: number
  totalStops: number
  writtenVerses: number
  totalVerses: number
  percent: number
  completed: boolean
  nextStop: ResolvedTopicStop | null
}

export function resolveTopicPaths(
  bible: ProgressBible,
  translationId: string,
  written: Record<string, string>,
): ResolvedTopicPath[] {
  const isDra = translationId === 'DRA'
  const bookIndexById = new Map<string, number>()
  bible.books.forEach((b, idx) => bookIndexById.set(b.id, idx))

  return TOPIC_PATHS.map(def => {
    let completedStops = 0
    let totalVerses = 0
    let writtenVerses = 0

    const stops: ResolvedTopicStop[] = def.stops.map((stopDef, index) => {
      const chNum = isDra && stopDef.dra ? stopDef.dra.chapter : stopDef.chapter
      const sv = isDra && stopDef.dra ? stopDef.dra.startVerse : stopDef.startVerse
      const ev = isDra && stopDef.dra ? stopDef.dra.endVerse : stopDef.endVerse

      const bi = bookIndexById.get(stopDef.bookId)
      const book = bi !== undefined ? bible.books[bi] : undefined
      const ci = book ? book.chapters.findIndex(c => c.number === chNum) : -1
      const chapter = ci >= 0 && book ? book.chapters[ci] : undefined
      const vi = chapter ? chapter.verses.findIndex(v => v.number === sv) : -1

      const startPosition: ProgressPosition | null =
        bi !== undefined && ci >= 0 && vi >= 0 ? { book: bi, chapter: ci, verse: vi } : null

      const bookName = book?.name ?? stopDef.bookId
      const reference = sv === ev ? `${bookName} ${chNum}:${sv}` : `${bookName} ${chNum}:${sv}–${ev}`

      const verseNumbers: number[] = []
      for (let v = sv; v <= ev; v++) verseNumbers.push(v)
      const writtenSet = parseVerseRanges(written[chapterKey(stopDef.bookId, chNum)])
      const stopWritten = verseNumbers.filter(v => writtenSet.has(v)).length
      const completed = verseNumbers.length > 0 && stopWritten >= verseNumbers.length

      if (completed) completedStops += 1
      totalVerses += verseNumbers.length
      writtenVerses += stopWritten

      return {
        def: stopDef,
        index,
        bookId: stopDef.bookId,
        chapter: chNum,
        startVerse: sv,
        endVerse: ev,
        reference,
        startPosition,
        verseCount: verseNumbers.length,
        writtenVerses: stopWritten,
        completed,
      }
    })

    const nextStop = stops.find(s => !s.completed && s.startPosition !== null) ?? stops.find(s => s.startPosition !== null) ?? null
    const percent = totalVerses > 0 ? (writtenVerses / totalVerses) * 100 : 0

    return {
      def,
      stops,
      completedStops,
      totalStops: stops.length,
      writtenVerses,
      totalVerses,
      percent,
      completed: stops.length > 0 && completedStops >= stops.length,
      nextStop,
    }
  })
}

export function findActiveTopicStopAtPosition(
  topic: ResolvedTopicPath | null,
  bible: ProgressBible,
  position: ProgressPosition,
): ResolvedTopicStop | null {
  if (!topic) return null
  const book = bible.books[position.book]
  const chapter = book?.chapters[position.chapter]
  const verse = chapter?.verses[position.verse]
  if (!book || !chapter || !verse) return null

  return (
    topic.stops.find(
      s =>
        s.bookId === book.id &&
        s.chapter === chapter.number &&
        verse.number >= s.startVerse &&
        verse.number <= s.endVerse,
    ) ?? null
  )
}
