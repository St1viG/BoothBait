// Usage: node flow.mjs <baseUrl> <label>   (see README.md in this folder)
// Measures the player app on a mid-range phone profile: Slow 4G (150 ms, 1.6 Mbit/s down), 4x CPU, 360x740 touch.
// Writes flow-<label>.json (a whole first visit against ?mock=1) and lh-<label>-welcome.json / lh-<label>-battle.json (Lighthouse).
import fs from 'node:fs'
import puppeteer from 'puppeteer-core'
import { startFlow } from 'lighthouse'

const base = process.argv[2]
const label = process.argv[3]
const CHROME = process.env.CHROME_PATH ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe'
const out = { label, base }

const browser = await puppeteer.launch({ executablePath: CHROME, headless: 'new', args: ['--no-sandbox'] })

async function newPage() {
  const ctx = await browser.createBrowserContext()
  const page = await ctx.newPage()
  await page.setViewport({ width: 360, height: 740, deviceScaleFactor: 2, isMobile: true, hasTouch: true })
  const cdp = await page.createCDPSession()
  await cdp.send('Network.enable')
  await cdp.send('Performance.enable')
  await cdp.send('Network.setCacheDisabled', { cacheDisabled: false })
  await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 150, downloadThroughput: (1.6 * 1024 * 1024) / 8, uploadThroughput: (750 * 1024) / 8 })
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 })
  const reqs = new Map()
  cdp.on('Network.requestWillBeSent', (e) => reqs.set(e.requestId, { url: e.request.url, t: e.timestamp, type: e.type }))
  cdp.on('Network.loadingFinished', (e) => { const r = reqs.get(e.requestId); if (r) { r.bytes = e.encodedDataLength; r.end = e.timestamp } })
  await page.evaluateOnNewDocument(() => {
    window.__shifts = []
    window.__lcp = 0
    new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__lcp = Math.round(e.startTime) }).observe({ type: 'largest-contentful-paint', buffered: true })
    new PerformanceObserver((l) => { for (const e of l.getEntries()) if (!e.hadRecentInput) window.__shifts.push({ at: Math.round(e.startTime), v: +e.value.toFixed(4), src: (e.sources || []).map((s) => (s.node ? (s.node.className || s.node.nodeName) : '?') + ' ' + JSON.stringify(s.previousRect) + '->' + JSON.stringify(s.currentRect)).slice(0, 3) }) }).observe({ type: 'layout-shift', buffered: true })
  })
  return { page, cdp, reqs }
}

const summary = (reqs, from = 0) => {
  const list = [...reqs.values()].filter((r) => r.t >= from && !r.url.startsWith('data:'))
  const byType = {}
  for (const r of list) { const k = r.url.includes('/assets/fonts/') ? 'font' : r.url.endsWith('.png') ? 'sprite-png' : r.url.endsWith('.json') ? 'json' : r.url.endsWith('.svg') ? 'svg' : r.url.endsWith('.js') ? 'js' : r.url.endsWith('.css') ? 'css' : 'other'; byType[k] = byType[k] ?? { n: 0, kb: 0 }; byType[k].n++; byType[k].kb += (r.bytes ?? 0) / 1024 }
  for (const v of Object.values(byType)) v.kb = +v.kb.toFixed(1)
  return { requests: list.length, kb: +(list.reduce((s, r) => s + (r.bytes ?? 0), 0) / 1024).toFixed(1), byType, urls: list.map((r) => `${Math.round((r.bytes ?? 0))} ${r.url.replace(base, '')}`) }
}

// --- 1. welcome screen: Lighthouse navigation (mobile, simulated Slow 4G / 4x CPU defaults), all categories
{
  const page = await browser.newPage()
  const flow = await startFlow(page, { config: undefined, flags: { screenEmulation: { mobile: true, width: 360, height: 740, deviceScaleFactor: 2, disabled: false } } })
  await flow.navigate(`${base}/?mock=1`, { name: 'welcome' })
  const lhr = (await flow.createFlowResult()).steps[0].lhr
  fs.writeFileSync(`lh-${label}-welcome.json`, JSON.stringify(lhr))
  await page.close()
}

// --- 2. a whole first visit on the throttled phone: scan -> register -> join -> first question
{
  const { page, cdp, reqs } = await newPage()
  const t = {}
  const t0 = Date.now()
  const mark = (k) => { t[k] = Date.now() - t0 }
  await page.goto(`${base}/scan?code=booth&mock=1`, { waitUntil: 'domcontentloaded' })
  mark('domcontentloaded')
  await page.waitForSelector('#username', { timeout: 60000 })
  mark('registerFormVisible')
  out.afterRegister = summary(reqs)
  const regReq = reqs.size
  await page.type('#username', 'perfbot' + Math.floor(Math.random() * 1e4))
  const tSubmit = Date.now()
  const submitT = [...reqs.values()].at(-1).t
  await page.click('button[type=submit]')
  // join countdown, then battle
  await page.waitForFunction(() => document.body.innerText.match(/Join|Starting|fight starts|seconds|round/i), { timeout: 60000 }).catch(() => {})
  mark('joinScreenVisible')
  await page.waitForSelector('.battle', { timeout: 60000 })
  const tBattle = Date.now()
  mark('battleVisible')
  await page.waitForSelector('.battle-question__choices button', { timeout: 60000 })
  const tQ = Date.now()
  mark('firstQuestionVisible')
  t.battleToQuestion = tQ - tBattle
  t.submitToBattle = tBattle - tSubmit
  // settle: sprites + particles
  await page.waitForFunction(() => document.querySelectorAll('.battle__arena [role=img]').length >= 2, { timeout: 60000 }).catch(() => {})
  mark('spritesVisible')
  t.battleToSprites = Date.now() - tBattle
  await new Promise((r) => setTimeout(r, 1500))
  // main-thread busy time while a question is open and nothing is tapped: 4 s window at 4x CPU slowdown
  const m0 = (await cdp.send('Performance.getMetrics')).metrics
  const get = (m, n) => m.find((x) => x.name === n).value
  await new Promise((r) => setTimeout(r, 4000))
  const m1 = (await cdp.send('Performance.getMetrics')).metrics
  out.busyPercentOpenQuestion = +(((get(m1, 'TaskDuration') - get(m0, 'TaskDuration')) / (get(m1, 'Timestamp') - get(m0, 'Timestamp'))) * 100).toFixed(1)
  out.layoutsPerSecond = +((get(m1, 'LayoutCount') - get(m0, 'LayoutCount')) / (get(m1, 'Timestamp') - get(m0, 'Timestamp'))).toFixed(1)
  out.paints = await page.evaluate(() => Object.fromEntries(performance.getEntriesByType('paint').map((p) => [p.name, Math.round(p.startTime)])))
  out.lcpAtBattle = await page.evaluate(() => window.__lcp)
  out.timings = t
  out.afterBattle = summary(reqs)
  out.shifts = await page.evaluate(() => window.__shifts)
  out.cls = +(out.shifts.reduce((s, e) => s + e.v, 0)).toFixed(4)

  // answer once to make the particle effect load, then snapshot a11y of the battle screen
  const heap = await page.metrics()
  out.jsHeapMB = +(heap.JSHeapUsedSize / 1048576).toFixed(1)
  out.nodes = heap.Nodes
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 })
  const flow = await startFlow(page)
  await flow.snapshot({ name: 'battle' })
  const lhr = (await flow.createFlowResult()).steps[0].lhr
  fs.writeFileSync(`lh-${label}-battle.json`, JSON.stringify(lhr))
  await page.close()
}

fs.writeFileSync(`flow-${label}.json`, JSON.stringify(out, null, 1))
console.log(JSON.stringify({ ...out, afterRegister: { ...out.afterRegister, urls: undefined }, afterBattle: { ...out.afterBattle } }, null, 1))
await browser.close()
