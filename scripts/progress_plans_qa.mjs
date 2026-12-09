import assert from 'node:assert/strict'
import puppeteer from 'puppeteer-core'

const url = process.env.QA_URL || 'http://127.0.0.1:4173/'
const browser = await puppeteer.launch({
  executablePath: process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  headless: true,
})
const wait = ms => new Promise(resolve => setTimeout(resolve, ms))

try {
  // Desktop flow: Home progress card -> choose plan -> write verses -> no double count -> reload -> book map catch-up
  {
    const ctx = await browser.createBrowserContext()
    const page = await ctx.newPage()
    const errors = []
    page.on('pageerror', e => errors.push(e.message))
    await page.evaluateOnNewDocument(() => {
      localStorage.setItem('scripture-scribe-introduction-v1', 'seen')
      localStorage.setItem('scripture-scribe-state-v2', JSON.stringify({
        position: { book: 42, chapter: 2, verse: 15 },
        handedness: 'right',
        fontSize: 36,
        theme: 'paper',
      }))
    })
    await page.setViewport({ width: 1440, height: 900 })
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60000 })
    await page.waitForSelector('.home-progress-card')
    await page.evaluate(() => document.fonts.ready)

    // Home card visible, fits viewport cleanly, invites plan selection before choosing
    const homeMetrics = await page.evaluate(() => {
      const card = document.querySelector('.home-progress-card').getBoundingClientRect()
      const footer = document.querySelector('.home-footer').getBoundingClientRect()
      return {
        overflowX: document.documentElement.scrollWidth > innerWidth,
        cardVisible: card.width > 200 && card.height > 60,
        cardAboveFooter: card.bottom <= footer.top + 4,
        ctaText: document.querySelector('.home-progress-cta')?.textContent?.trim(),
      }
    })
    assert.equal(homeMetrics.overflowX, false, 'Home horizontal overflow')
    assert.equal(homeMetrics.cardVisible, true, 'Home progress card missing')
    assert.equal(homeMetrics.cardAboveFooter, true, 'Home progress card collides with footer')
    assert.equal(homeMetrics.ctaText, 'Plans & topics →')

    // Click card -> opens directly to Plans tab when no plan chosen yet
    await page.click('.home-progress-card')
    await page.waitForSelector('.progress-dialog .plans-list')
    const planCount = await page.$$eval('.plan-card', els => els.length)
    assert.equal(planCount, 7, 'Expected 7 writing plans')

    // Select New Testament · 1 Year
    await page.evaluate(() => {
      const btn = [...document.querySelectorAll('.plan-card-select')].find(b => b.textContent?.includes('New Testament · 1 Year'))
      btn?.click()
    })
    await page.waitForSelector('.plan-card.selected .plan-start-link')
    assert.match(await page.$eval('.plan-card.selected .plan-start-link', e => e.textContent), /Matthew 1:1/)

    // Jump straight into Matthew 1:1
    await page.click('.plan-card.selected .plan-start-link')
    await page.waitForSelector('.view-writing .verse.active')
    assert.match(await page.$eval('.writing-today-pill', e => e.textContent), /0 \/ 22 today/)

    // Advance 3 verses -> logs 3 unique verses
    await page.keyboard.press('d')
    await page.waitForFunction(() => document.querySelector('.verse.active sup')?.textContent === '2')
    await page.keyboard.press('d')
    await page.waitForFunction(() => document.querySelector('.verse.active sup')?.textContent === '3')
    await page.keyboard.press('d')
    await page.waitForFunction(() => document.querySelector('.verse.active sup')?.textContent === '4')
    assert.match(await page.$eval('.writing-today-pill', e => e.textContent), /3 \/ 22 today/)

    // Going Back and Forward over verse 3 must NOT double-count
    await page.keyboard.press('a')
    await page.waitForFunction(() => document.querySelector('.verse.active sup')?.textContent === '3')
    await page.keyboard.press('d')
    await page.waitForFunction(() => document.querySelector('.verse.active sup')?.textContent === '4')
    assert.match(await page.$eval('.writing-today-pill', e => e.textContent), /3 \/ 22 today/)

    // Return home via × -> card immediately reflects 3 / 22 and active Today dot
    await page.click('.home-exit-button')
    await page.waitForSelector('.home-progress-card')
    assert.match(await page.$eval('.home-progress-copy strong', e => e.textContent), /3 \/ 22 verses today/)
    assert.ok(await page.$('.home-progress-rhythm .hp-day.today.active'), 'Today rhythm dot should be active')
    assert.match(await page.$eval('.home-progress-meta', e => e.textContent), /3 of 7,953 verses/)

    // Reload fresh tab -> progress & plan persist
    await page.evaluate(() => sessionStorage.clear())
    await page.reload({ waitUntil: 'domcontentloaded', timeout: 60000 })
    await page.waitForSelector('.home-progress-card')
    assert.match(await page.$eval('.home-progress-copy strong', e => e.textContent), /3 \/ 22 verses today/)
    assert.equal(await page.$eval('.home-progress-cta', e => e.textContent?.trim()), 'Plans & map →')

    // Re-opening modal now lands on Journey tab, then switch to Book map and mark Matthew Ch 1 written
    await page.click('.home-progress-card')
    await page.waitForSelector('.progress-dialog .progress-stats-grid')
    await page.evaluate(() => {
      const tab = [...document.querySelectorAll('.progress-tabs button')].find(b => b.textContent === 'Book map')
      tab?.click()
    })
    await page.waitForSelector('.book-map-grid')
    await page.evaluate(() => {
      const tile = [...document.querySelectorAll('.book-map-tile')].find(b => b.querySelector('.book-map-name')?.textContent === 'Matthew')
      tile?.click()
    })
    await page.waitForSelector('.book-inspector-chapters')
    await page.click('.book-inspector-chapters button:first-child')
    await wait(100)
    // Matthew chapter 1 has 25 verses; manual catch-up adds verses without inflating today's count (still 3)
    const persisted = await page.evaluate(() => JSON.parse(localStorage.getItem('scripture-scribe-progress-v1') || '{}'))
    assert.equal(persisted.written['MAT.1'], '1-25')
    const todayVal = Object.values(persisted.dailyLog)[0]
    assert.equal(todayVal, 3, 'Manual chapter catch-up must not inflate today count')

    // Switch plan to Whole Bible · 1 Year -> written verses preserved
    await page.evaluate(() => {
      const tab = [...document.querySelectorAll('.progress-tabs button')].find(b => b.textContent === 'Plans')
      tab?.click()
    })
    await page.waitForSelector('.plans-list')
    await page.evaluate(() => {
      const btn = [...document.querySelectorAll('.plan-card-select')].find(b => b.textContent?.includes('Whole Bible · 1 Year'))
      btn?.click()
    })
    await page.keyboard.press('Escape')
    await page.waitForSelector('.home-progress-card')
    assert.match(await page.$eval('.home-progress-copy strong', e => e.textContent), /3 \/ 86 verses today/)
    assert.match(await page.$eval('.home-progress-meta', e => e.textContent), /25 of 31,098 verses/)

    // Topic Mini-Lessons flow: Forgiveness -> Lesson 1 (Eph 4:31-32) -> complete -> jump to Lesson 2 -> return Home
    await page.click('.home-progress-card')
    await page.waitForSelector('.progress-tabs')
    await page.evaluate(() => {
      const tab = [...document.querySelectorAll('.progress-tabs button')].find(b => b.textContent === 'Topics')
      tab?.click()
    })
    await page.waitForSelector('.topics-grid')
    const topicCount = await page.$$eval('.topic-card', els => els.length)
    assert.equal(topicCount, 6, 'Expected 6 curated topic mini-lessons')
    await page.evaluate(() => {
      const card = [...document.querySelectorAll('.topic-card')].find(b => b.textContent?.includes('Forgiveness'))
      card?.click()
    })
    await page.waitForSelector('.topic-detail .topic-stops-list')
    const forgStops = await page.$$eval('.topic-stop', els => els.length)
    assert.equal(forgStops, 7, 'Expected 7 lessons in Forgiveness')

    // Start Lesson 1 (Ephesians 4:31-32)
    await page.click('.topic-stop:first-child .topic-stop-write')
    await page.waitForSelector('.view-writing .topic-lesson-note')
    assert.match(await page.$eval('.reference-picker', e => e.textContent), /Ephesians 4:31/)
    assert.match(await page.$eval('.topic-lesson-note', e => e.textContent), /Forgiveness · 1\/7/)

    // Advance past verses 31 and 32 -> footer offers Next lesson jump
    await page.keyboard.press('d')
    await page.waitForFunction(() => document.querySelector('.verse.active sup')?.textContent === '32')
    await page.keyboard.press('d')
    await page.waitForFunction(() => document.querySelector('.writing-today-pill')?.textContent?.includes('Lesson 1 done'))
    assert.match(await page.$eval('.writing-today-pill', e => e.textContent), /Next: Psalms 103:8/)

    // Click footer prompt -> jumps straight to Lesson 2 (Psalms 103:8)
    await page.click('.writing-today-pill')
    await page.waitForFunction(() => document.querySelector('.reference-picker')?.textContent?.includes('Psalms 103:8'))
    assert.match(await page.$eval('.topic-lesson-note', e => e.textContent), /Forgiveness · 2\/7/)

    // Return Home -> card reflects Forgiveness 1 of 7 lessons
    await page.click('.home-exit-button')
    await page.waitForSelector('.home-progress-card')
    assert.match(await page.$eval('.home-progress-copy span', e => e.textContent), /Forgiveness · 1 of 7 lessons/)
    assert.match(await page.$eval('.home-progress-meta', e => e.textContent), /1 of 7 lessons/)

    assert.deepEqual(errors, [])
    await ctx.close()
  }

  // Mobile check: Home card + Writing footer pill collision check
  {
    const ctx = await browser.createBrowserContext()
    const page = await ctx.newPage()
    await page.evaluateOnNewDocument(() => {
      localStorage.setItem('scripture-scribe-introduction-v1', 'seen')
      localStorage.setItem('scripture-scribe-state-v2', JSON.stringify({
        position: { book: 21, chapter: 0, verse: 0 }, // Song of Solomon 1:1 (long book name)
        handedness: 'right',
        fontSize: 36,
        theme: 'paper',
      }))
    })
    await page.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true })
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60000 })
    await page.waitForSelector('.home-progress-card')
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false, 'Mobile Home overflow')

    await page.click('.home-continue-button')
    await page.waitForSelector('.writing-today-pill')
    const collision = await page.evaluate(() => {
      const pill = document.querySelector('.writing-today-pill').getBoundingClientRect()
      return {
        overflowX: document.documentElement.scrollWidth > innerWidth,
        pillInBounds: pill.right <= innerWidth && pill.bottom <= innerHeight,
      }
    })
    assert.equal(collision.overflowX, false, 'Mobile Writing overflow')
    assert.equal(collision.pillInBounds, true, 'Mobile today pill clipped')
    await ctx.close()
  }

  console.log('PASS: Home Quiet Progress Card, 7 Writing Plans, 6 Topic Mini-Lessons, unique canonical verse logging, no double-counting, persistence, Book Map catch-up, and mobile layout.')
} finally {
  await browser.close()
}
