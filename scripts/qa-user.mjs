// Existing reader regressions represent returning users in the writing surface.
// Home Sanctuary and first-visit flows have their own dedicated QA suites.
export async function returningUser(page) {
  await page.evaluateOnNewDocument(() => {
    try {
      localStorage.setItem('scripture-scribe-introduction-v1', 'seen')
      sessionStorage.setItem('scripture-scribe-view', 'writing')
    } catch { /* Storage-failure tests remain valid. */ }
  })
}
