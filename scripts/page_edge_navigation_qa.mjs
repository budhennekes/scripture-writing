import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import puppeteer from 'puppeteer-core'
import { returningUser } from './qa-user.mjs'

const url = process.env.QA_URL || 'http://127.0.0.1:4173/'
const out = process.env.QA_OUT || 'artifacts/page-edge-nav-qa'
const browser = await puppeteer.launch({ executablePath: process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true })
const wait = ms => new Promise(resolve => setTimeout(resolve, ms))

const scenarios = [
  { name: 'wide-right-hand-controls-left', width: 1440, height: 900, hand: 'right', expectedSide: 'left' },
  { name: 'wide-left-hand-controls-right', width: 1440, height: 900, hand: 'left', expectedSide: 'right' },
  { name: 'medium-right-hand-controls-left-largest-type', width: 820, height: 900, hand: 'right', expectedSide: 'left', fontSize: 52 },
  { name: 'medium-left-hand-controls-right-largest-type', width: 820, height: 900, hand: 'left', expectedSide: 'right', fontSize: 52 },
  { name: 'phone-right-hand-lower-edge-320', width: 320, height: 720, hand: 'right', mobile: true, expectedSide: 'bottom' },
  { name: 'phone-left-hand-lower-edge-320', width: 320, height: 720, hand: 'left', mobile: true, expectedSide: 'bottom' },
  { name: 'phone-landscape-right-hand', width: 844, height: 390, hand: 'right', mobile: true, expectedSide: 'bottom' },
  { name: 'phone-landscape-left-hand', width: 844, height: 390, hand: 'left', mobile: true, expectedSide: 'bottom' },
]

function angleFromTransform(value) {
  if (!value || value === 'none') return 0
  const match = value.match(/matrix\(([^)]+)\)/)
  if (!match) return 0
  const [a, b] = match[1].split(',').map(Number)
  return Math.round(Math.atan2(b, a) * 180 / Math.PI)
}

async function openReturning(options) {
  const page = await (await browser.createBrowserContext()).newPage()
  await returningUser(page)
  await page.evaluateOnNewDocument((handedness, fontSize) => {
    localStorage.setItem('scripture-scribe-state-v2', JSON.stringify({ handedness, fontSize, theme: 'paper', lineGuide: false }))
  }, options.hand, options.fontSize || 36)
  await page.setViewport({ width: options.width, height: options.height, isMobile: Boolean(options.mobile), hasTouch: Boolean(options.mobile), deviceScaleFactor: options.mobile ? 2 : 1 })
  if (options.reducedMotion) await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }])
  await page.goto(url, { waitUntil: 'networkidle0' })
  await page.waitForSelector('.verse.active p')
  await page.evaluate(() => document.fonts.ready)
  return page
}

async function openNavigator(page) {
  if (!await page.$('[name="reference"]')) await page.click('.reference-picker')
  await page.waitForSelector('[name="reference"]')
}

async function goToReference(page, reference) {
  await openNavigator(page)
  await page.click('[name="reference"]')
  await page.keyboard.down(process.platform === 'darwin' ? 'Meta' : 'Control')
  await page.keyboard.press('A')
  await page.keyboard.up(process.platform === 'darwin' ? 'Meta' : 'Control')
  await page.type('[name="reference"]', reference)
  await page.keyboard.press('Enter')
  await page.waitForFunction(expected => document.querySelector('.reference-picker')?.textContent?.includes(expected), {}, reference.replace(/\s+/, ' '))
  await page.waitForFunction(() => !document.querySelector('.dialog-backdrop'))
  await page.waitForSelector('.verse.active p')
}

async function metrics(page) {
  return page.evaluate(() => {
    const rect = element => {
      const r = element.getBoundingClientRect()
      return { x: r.x, y: r.y, width: r.width, height: r.height, top: r.top, right: r.right, bottom: r.bottom, left: r.left }
    }
    const next = document.querySelector('.next-button')
    const previous = document.querySelector('.previous-button')
    const label = next.querySelector('span')
    const nextIcon = next.querySelector('svg')
    const previousIcon = previous.querySelector('svg')
    const scripture = document.querySelector('.scripture')
    const active = document.querySelector('.verse.active p')
    const rail = document.querySelector('.control-rail')
    const stack = document.querySelector('.control-stack')
    const focusedBefore = document.activeElement?.className || document.activeElement?.tagName
    next.focus()
    const focusOutline = getComputedStyle(next).outlineStyle
    const focusOffset = getComputedStyle(next).outlineOffset
    return {
      viewport: { width: innerWidth, height: innerHeight },
      shellClasses: document.querySelector('.app-shell').className,
      focusedBefore,
      focusOutline,
      focusOffset,
      next: rect(next),
      previous: rect(previous),
      label: rect(label),
      nextIcon: rect(nextIcon),
      previousIcon: rect(previousIcon),
      scripture: rect(scripture),
      active: rect(active),
      rail: rect(rail),
      stack: rect(stack),
      text: next.textContent.trim(),
      nextAria: next.getAttribute('aria-label'),
      previousAria: previous.getAttribute('aria-label'),
      nextDisabled: next.disabled,
      previousDisabled: previous.disabled,
      railBorderLeft: getComputedStyle(rail).borderLeftWidth,
      railBorderTop: getComputedStyle(rail).borderTopWidth,
      railBackground: getComputedStyle(rail).backgroundImage,
      nextBeforeContent: getComputedStyle(next, '::before').content,
      nextFlexDirection: getComputedStyle(next).flexDirection,
      nextJustify: getComputedStyle(next).justifyContent,
      nextTransform: getComputedStyle(nextIcon).transform,
      previousTransform: getComputedStyle(previousIcon).transform,
      previousVisibleText: getComputedStyle(previous).fontSize,
    }
  })
}

function assertGeometry(result, scenario) {
  const m = result.metrics
  assert.equal(m.text, 'Next verse', `${scenario.name}: Next label should be explicit`)
  assert.equal(m.nextAria, 'Next verse', `${scenario.name}: Next accessible label`)
  assert.equal(m.previousAria, 'Previous verse', `${scenario.name}: Back accessible label`)
  assert.equal(m.nextFlexDirection, 'row', `${scenario.name}: label and arrow stay in one horizontal unit`)
  assert.ok(Math.abs((m.label.top + m.label.height / 2) - (m.nextIcon.top + m.nextIcon.height / 2)) <= 2, `${scenario.name}: label and arrow vertical centers differ`)
  assert.ok(Math.abs((m.next.top + m.next.height / 2) - (m.label.top + m.label.height / 2)) <= 4, `${scenario.name}: label group not vertically centered in tab`)
  assert.equal(m.nextBeforeContent, 'none', `${scenario.name}: no inherited divider/pseudo rail line beside tab`)
  assert.equal(m.railBorderLeft, '0px', `${scenario.name}: rail left border removed`)
  assert.equal(m.railBorderTop, '0px', `${scenario.name}: rail top border removed`)
  assert.notEqual(m.focusOutline, 'none', `${scenario.name}: keyboard focus remains visible`)
  assert.ok(parseFloat(m.focusOffset) >= 3, `${scenario.name}: focus ring has breathing room`)

  if (scenario.expectedSide === 'left') {
    assert.ok(m.next.left <= 1, `${scenario.name}: tab attaches to left page edge`)
    assert.ok(m.scripture.left >= m.next.right + 12, `${scenario.name}: Scripture clears left tab at largest/medium widths`)
    assert.equal(angleFromTransform(m.nextTransform), -90, `${scenario.name}: Next arrow points into page from left edge`)
    assert.equal(angleFromTransform(m.previousTransform), -90, `${scenario.name}: Back arrow points backward from left edge`)
  } else if (scenario.expectedSide === 'right') {
    assert.ok(Math.abs(m.next.right - m.viewport.width) <= 1, `${scenario.name}: tab attaches to right page edge`)
    assert.ok(m.scripture.right <= m.next.left - 12, `${scenario.name}: Scripture clears right tab at largest/medium widths`)
    assert.equal(angleFromTransform(m.nextTransform), 90, `${scenario.name}: Next arrow points into page from right edge`)
    assert.equal(angleFromTransform(m.previousTransform), 90, `${scenario.name}: Back arrow points backward from right edge`)
  } else {
    assert.ok(m.next.bottom >= m.viewport.height - 12, `${scenario.name}: phone tab sits on lower page edge`)
    assert.ok(m.active.bottom <= m.stack.top - 2, `${scenario.name}: phone Scripture clears lower navigation`)
    assert.equal(angleFromTransform(m.nextTransform), 0, `${scenario.name}: phone Next arrow points down/forward`)
    assert.equal(angleFromTransform(m.previousTransform), 0, `${scenario.name}: phone Back arrow points up/previous, not down`)
  }
}

const results = []
try {
  await mkdir(out, { recursive: true })

  for (const scenario of scenarios) {
    const page = await openReturning(scenario)
    await goToReference(page, 'John 3:16')
    await wait(80)
    const data = { name: scenario.name, metrics: await metrics(page) }
    assertGeometry(data, scenario)
    const screenshot = `${out}/${scenario.name}.png`
    await page.screenshot({ path: screenshot, fullPage: false })
    data.screenshot = screenshot
    results.push(data)
    await page.close()
  }

  for (const hand of ['right', 'left']) {
    const page = await openReturning({ name: `reduced-motion-${hand}`, width: 390, height: 844, hand, mobile: true, expectedSide: 'bottom', reducedMotion: true })
    await goToReference(page, 'John 3:16')
    const data = { name: `reduced-motion-${hand}`, metrics: await metrics(page) }
    assert.equal(angleFromTransform(data.metrics.nextTransform), 0, `${data.name}: reduced motion keeps phone Next direction`)
    assert.equal(angleFromTransform(data.metrics.previousTransform), 0, `${data.name}: reduced motion keeps phone Back direction`)
    assertGeometry(data, { name: data.name, expectedSide: 'bottom' })
    const screenshot = `${out}/${data.name}.png`
    await page.screenshot({ path: screenshot, fullPage: false })
    data.screenshot = screenshot
    results.push(data)
    await page.close()
  }

  {
    const page = await openReturning({ name: 'disabled-start', width: 390, height: 844, hand: 'right', mobile: true })
    const data = { name: 'disabled-start', metrics: await metrics(page) }
    assert.equal(data.metrics.previousDisabled, true, 'Genesis 1:1 disables Back')
    assert.equal(data.metrics.nextDisabled, false, 'Genesis 1:1 leaves Next enabled')
    await page.screenshot({ path: `${out}/disabled-start.png`, fullPage: false })
    results.push(data)
    await page.close()
  }

  await writeFile(`${out}/qa-results.json`, JSON.stringify(results, null, 2))
  console.log(results.map(result => `PASS ${result.name}: ${result.screenshot || 'checked'}`).join('\n'))
  console.log(`PASS: ${results.length} page-edge navigation geometry, direction, focus, reduced-motion and disabled-state checks.`)
} finally {
  await browser.close()
}
