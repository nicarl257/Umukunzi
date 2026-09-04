import { chromium } from 'playwright'

const BASE = 'http://localhost:5173/'

async function makeTouchSwipe(page) {
  const client = await page.context().newCDPSession(page)
  return async function swipeUp(totalDeltaY, steps = 14, x = 400, startY = 300) {
    let y = startY
    await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] })
    const stepY = totalDeltaY / steps
    for (let i = 0; i < steps; i++) {
      y -= stepY
      await client.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y }] })
      await page.waitForTimeout(16)
    }
    await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    await page.waitForTimeout(100)
  }
}

async function loginAs(page, name) {
  await page.goto(BASE)
  await page.evaluate(() => localStorage.clear())
  await page.goto(BASE)
  const nameInput = page.locator('input[type="text"]').first()
  await nameInput.waitFor({ state: 'visible', timeout: 8000 })
  await nameInput.fill(name)
  await page.locator('button[type="submit"], button:has-text("continue"), button:has-text("enter")').first().tap()
  await page.waitForTimeout(500)
}

async function inViewport(page, selector) {
  return page.evaluate((sel) => {
    const el = document.querySelector(sel)
    if (!el) return null
    const r = el.getBoundingClientRect()
    return { top: r.top, bottom: r.bottom, width: r.width, height: r.height, inView: r.top < window.innerHeight && r.bottom > 0 && r.width > 0 && r.height > 0 }
  }, selector)
}

const browser = await chromium.launch()
const results = {}
try {
  const context = await browser.newContext({
    viewport: { width: 844, height: 390 },
    isMobile: true,
    hasTouch: true,
    deviceScaleFactor: 3,
  })
  const page = await context.newPage()
  const swipeUp = await makeTouchSwipe(page)

  await loginAs(page, 'muyera')
  for (let i = 0; i < 80; i++) {
    const info = await inViewport(page, '.feedback-continue-btn')
    if (info && info.inView) {
      results.continueBtnInfo = info
      break
    }
    await swipeUp(700)
  }

  const styles = await page.evaluate(() => {
    const el = document.querySelector('.feedback-continue-btn')
    if (!el) return null
    const cs = getComputedStyle(el)
    return { border: cs.border, color: cs.color, background: cs.backgroundColor }
  })
  results.computedStyles = styles

  await page.locator('.feedback-continue-btn').tap()
  await page.waitForTimeout(1200)
  results.quizVisibleAfterTap = await inViewport(page, '.letter-sheet--quiz')

  await page.close()
  console.log(JSON.stringify(results, null, 2))
} catch (err) {
  console.error('ERROR', err?.stack || err)
  console.log(JSON.stringify(results, null, 2))
  process.exitCode = 1
} finally {
  await browser.close()
}
