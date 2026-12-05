// Keyboard and accessible-name audit of every screen of the player app (mock, 360x740, no throttling).
// node kbd.mjs <baseUrl>
import puppeteer from 'puppeteer-core'

const base = process.argv[2]
const browser = await puppeteer.launch({ executablePath: process.env.CHROME_PATH ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', args: ['--no-sandbox'] })
const ctx = await browser.createBrowserContext()
const page = await ctx.newPage()
await page.setViewport({ width: 360, height: 740, deviceScaleFactor: 2, isMobile: true, hasTouch: true })
const errors = []
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
page.on('pageerror', (e) => errors.push(String(e)))

const report = {}

async function audit(name) {
  // 1. Everything that can take a click or a key, by the accessibility tree
  const tree = await page.accessibility.snapshot({ interestingOnly: true })
  const controls = []
  const roles = new Set(['button', 'link', 'textbox', 'checkbox', 'radio', 'combobox', 'switch', 'slider', 'tab', 'menuitem', 'spinbutton'])
  ;(function walk(n) {
    if (!n) return
    if (roles.has(n.role)) controls.push({ role: n.role, name: n.name, disabled: !!n.disabled, focused: !!n.focused })
    for (const c of n.children ?? []) walk(c)
  })(tree)
  // 2. Tab through the page: what gets focus, in which order, is it visible, has it a focus indicator
  await page.evaluate(() => { document.activeElement?.blur?.(); window.scrollTo(0, 0) })
  const stops = []
  for (let i = 0; i < 14; i++) {
    await page.keyboard.press('Tab')
    const info = await page.evaluate(() => {
      const el = document.activeElement
      if (!el || el === document.body) return { body: true }
      const r = el.getBoundingClientRect()
      const cs = getComputedStyle(el)
      return { tag: el.tagName.toLowerCase(), text: (el.innerText || el.value || '').trim().slice(0, 40), id: el.id, w: Math.round(r.width), h: Math.round(r.height), outline: cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) > 0, boxShadow: cs.boxShadow !== 'none', inView: r.bottom > 0 && r.top < innerHeight }
    })
    if (info.body) break
    if (stops.length && JSON.stringify(stops[0]) === JSON.stringify(info)) break
    stops.push(info)
  }
  const headings = await page.evaluate(() => [...document.querySelectorAll('h1,h2,h3')].map((h) => h.tagName + ':' + h.innerText.trim().slice(0, 40)))
  const focusedAfterChange = await page.evaluate(() => { const e = document.activeElement; return e ? e.tagName.toLowerCase() + (e.innerText ? ':' + e.innerText.trim().slice(0, 30) : '') : null })
  report[name] = { headings, controls, tabOrder: stops.map((s) => `${s.tag}${s.id ? '#' + s.id : ''} "${s.text}" ${s.w}x${s.h}${s.outline || s.boxShadow ? '' : ' NO-FOCUS-INDICATOR'}${s.inView ? '' : ' (below fold)'}${s.h < 44 || s.w < 44 ? ' SMALL-TARGET' : ''}`) }
  void focusedAfterChange
}

await page.goto(`${base}/?mock=1`, { waitUntil: 'networkidle0' })
await audit('welcome')

await page.goto(`${base}/scan?code=booth&mock=1`, { waitUntil: 'networkidle0' })
await page.waitForSelector('#username')
// empty submit -> error state
await page.click('button[type=submit]')
await page.waitForSelector('#username-error')
report.registerErrorFocus = await page.evaluate(() => document.activeElement?.id || document.activeElement?.tagName)
await audit('register (with error)')
await page.type('#username', 'kbdbot' + Math.floor(Math.random() * 1000))
await page.keyboard.press('Enter')
await page.waitForFunction(() => document.querySelector('.app-countdown'), { timeout: 20000 })
report.joinFocus = await page.evaluate(() => document.activeElement?.tagName + ':' + (document.activeElement?.innerText || '').slice(0, 30))
await audit('join')
await page.waitForSelector('.battle-question__choices button', { timeout: 30000 })
await new Promise((r) => setTimeout(r, 400))
report.battleFocus = await page.evaluate(() => document.activeElement?.tagName + '.' + (document.activeElement?.className || ''))
report.sliveRegions = await page.evaluate(() => [...document.querySelectorAll('[aria-live]')].map((e) => e.className + '=' + e.getAttribute('aria-live')))
await audit('battle')
// leave confirm panel
const leave = await page.$$('.battle > button, .battle > .bb-button')
if (leave.length) { await leave[leave.length - 1].focus(); await page.keyboard.press('Enter'); await new Promise((r) => setTimeout(r, 200)); await audit('battle (leave confirm)'); await page.keyboard.press('Tab'); await page.keyboard.press('Tab'); await page.keyboard.press('Enter') }
await new Promise((r) => setTimeout(r, 300))
// answer correctly with the keyboard
const choice = await page.evaluate(() => window.bbMock?.correctChoice?.())
if (choice !== undefined && choice !== null && await page.$('.battle-question__choices button')) {
  const buttons = await page.$$('.battle-question__choices button')
  await buttons[choice].focus()
  await page.keyboard.press('Enter')
  await new Promise((r) => setTimeout(r, 500))
  report.afterAnswerFocus = await page.evaluate(() => document.activeElement?.tagName + '.' + (document.activeElement?.className || ''))
  report.chosenButtonPressed = await page.evaluate(() => [...document.querySelectorAll('.battle-question__choices button')].map((b) => b.getAttribute('aria-pressed') + '/' + b.disabled))
}
// finish fight by answering correctly until result
for (let i = 0; i < 40; i++) {
  if (await page.$('.result, .bb-panel .result__stats')) break
  const c = await page.evaluate(() => window.bbMock?.correctChoice?.())
  const bs = await page.$$('.battle-question__choices button:not([disabled])')
  if (bs.length && c !== undefined && c !== null && bs[c]) await bs[c].click()
  await new Promise((r) => setTimeout(r, 450))
}
await page.waitForSelector('.result__stats', { timeout: 20000 }).catch(() => {})
await new Promise((r) => setTimeout(r, 600))
report.resultFocus = await page.evaluate(() => document.activeElement?.tagName + ':' + (document.activeElement?.innerText || '').slice(0, 30))
await audit('result')
await page.keyboard.press('Tab'); // continue is last; click by text
await page.evaluate(() => [...document.querySelectorAll('button')].find((b) => /Continue/.test(b.innerText))?.click())
await new Promise((r) => setTimeout(r, 800))
report.afterContinueFocus = await page.evaluate(() => document.activeElement?.tagName + ':' + (document.activeElement?.innerText || '').slice(0, 30))
await audit('email-or-profile')
// email form error
const emailInput = await page.$('#email')
if (emailInput) {
  await page.click('button[type=submit]')
  await new Promise((r) => setTimeout(r, 300))
  report.emailErrorFocus = await page.evaluate(() => document.activeElement?.id || document.activeElement?.tagName)
}
report.consoleErrors = errors
console.log(JSON.stringify(report, null, 1))
await browser.close()
