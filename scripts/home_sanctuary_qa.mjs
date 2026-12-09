import assert from 'node:assert/strict'
import puppeteer from 'puppeteer-core'

const url = process.env.QA_URL || 'http://127.0.0.1:4173/'
const browser = await puppeteer.launch({
  executablePath: process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  headless: true,
})
const wait = ms => new Promise(resolve => setTimeout(resolve, ms))

try {
  // Desktop returning user lands on Home Sanctuary (no sessionStorage override)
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
    await page.goto(url, { waitUntil: 'networkidle0' })
    await page.waitForSelector('.home-sanctuary')
    await page.evaluate(() => document.fonts.ready)

    assert.equal(await page.$eval('.home-reference', e => e.textContent?.trim()), 'John 3:16')
    assert.ok(await page.$eval('.chapel-scene img', img => img.complete && img.naturalWidth > 0 && getComputedStyle(img.closest('.chapel-scene')).visibility === 'visible'), 'Home scene image missing')
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))

    // Enter writing via Continue button
    await page.click('.home-continue-button')
    await page.waitForSelector('.view-writing .verse.active')
    await wait(320)
    assert.equal(await page.$eval('.chapel-scene', e => getComputedStyle(e).visibility), 'hidden', 'Photo must stay hidden while writing')
    assert.equal(await page.$eval('.verse.active sup', e => e.textContent), '16')

    // Advance verse and return home via × button
    await page.keyboard.press('d')
    await page.waitForFunction(() => document.querySelector('.verse.active sup')?.textContent === '17')
    await page.click('.home-exit-button')
    await page.waitForSelector('.home-sanctuary')
    assert.equal(await page.$eval('.home-reference', e => e.textContent?.trim()), 'John 3:17')

    // Enter via keyboard Enter on Home, exit via Escape
    await page.keyboard.press('Enter')
    await page.waitForSelector('.view-writing .verse.active')
    await page.keyboard.press('Escape')
    await page.waitForSelector('.home-sanctuary')

    // Scene switching in Settings (including None)
    await page.click('.home-settings-button')
    await page.waitForSelector('.scene-options')
    await page.evaluate(() => {
      const btn = [...document.querySelectorAll('.scene-options button')].find(b => b.textContent === 'None')
      btn?.click()
    })
    await page.keyboard.press('Escape')
    await page.waitForSelector('.home-sanctuary.on-plain')
    assert.equal(await page.$('.chapel-scene img'), null)

    // Random verse from Home enters Writing without overwriting saved place
    await page.click('.home-secondary-actions button:nth-child(2)')
    await page.waitForSelector('.view-writing .verse.active')
    await page.click('.home-exit-button')
    await page.waitForSelector('.home-sanctuary')
    assert.equal(await page.$eval('.home-reference', e => e.textContent?.trim()), 'John 3:17')

    assert.deepEqual(errors, [])
    await ctx.close()
  }

  // Mobile returning user Home Sanctuary check
  {
    const ctx = await browser.createBrowserContext()
    const page = await ctx.newPage()
    await page.evaluateOnNewDocument(() => {
      localStorage.setItem('scripture-scribe-introduction-v1', 'seen')
      localStorage.setItem('scripture-scribe-state-v2', JSON.stringify({
        position: { book: 42, chapter: 2, verse: 15 },
        handedness: 'right',
        fontSize: 36,
        theme: 'paper',
      }))
    })
    await page.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true })
    await page.goto(url, { waitUntil: 'networkidle0' })
    await page.waitForSelector('.home-sanctuary')
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
    await page.click('.home-continue-button')
    await page.waitForSelector('.view-writing .verse.active')
    await page.click('.home-exit-button')
    await page.waitForSelector('.home-sanctuary')
    await ctx.close()
  }

  console.log('PASS: Home Sanctuary landing, full-bleed photography, Enter/Continue into photo-free Writing, ×/Esc return with updated verse, Random protection, Scene switching, and mobile Home.')
} finally {
  await browser.close()
}
