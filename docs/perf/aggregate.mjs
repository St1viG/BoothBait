// node aggregate.mjs base after  -> medians of the runs `flow-<label><n>.json` and `lh-<label><n>-welcome.json`
// (run flow.mjs three times per label, as `base1`, `base2`, `base3`, `after1`, ...)
import fs from 'node:fs'

const median = (values) => {
  const sorted = values.filter((v) => v !== undefined && v !== null).sort((a, b) => a - b)
  if (sorted.length === 0) return null
  const mid = Math.floor(sorted.length / 2)
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2
}

for (const label of process.argv.slice(2)) {
  const flows = []
  const lhs = []
  for (let i = 1; i <= 3; i++) {
    if (fs.existsSync(`flow-${label}${i}.json`)) flows.push(JSON.parse(fs.readFileSync(`flow-${label}${i}.json`, 'utf8')))
    if (fs.existsSync(`lh-${label}${i}-welcome.json`)) lhs.push(JSON.parse(fs.readFileSync(`lh-${label}${i}-welcome.json`, 'utf8')))
  }
  const a = (lhr, id) => lhr.audits[id]?.numericValue
  const out = {
    label,
    runs: { flow: flows.length, lighthouse: lhs.length },
    welcome: {
      performance: median(lhs.map((l) => Math.round(l.categories.performance.score * 100))),
      accessibility: median(lhs.map((l) => Math.round(l.categories.accessibility.score * 100))),
      FCP_ms: median(lhs.map((l) => Math.round(a(l, 'first-contentful-paint')))),
      LCP_ms: median(lhs.map((l) => Math.round(a(l, 'largest-contentful-paint')))),
      TBT_ms: median(lhs.map((l) => Math.round(a(l, 'total-blocking-time')))),
      CLS: median(lhs.map((l) => +a(l, 'cumulative-layout-shift').toFixed(3))),
      requests: median(lhs.map((l) => l.audits['network-requests'].details.items.length)),
      transfer_kB: median(lhs.map((l) => +(a(l, 'total-byte-weight') / 1024).toFixed(1))),
    },
    firstVisit: {
      FCP_real_ms: median(flows.map((f) => f.paints?.['first-contentful-paint'])),
      registerForm_ms: median(flows.map((f) => f.timings.registerFormVisible)),
      registerForm_requests: median(flows.map((f) => f.afterRegister.requests)),
      registerForm_kB: median(flows.map((f) => f.afterRegister.kb)),
      battleToQuestion_ms: median(flows.map((f) => f.timings.battleToQuestion)),
      battleToSprites_ms: median(flows.map((f) => f.timings.battleToSprites)),
      wholeFlow_requests: median(flows.map((f) => f.afterBattle.requests)),
      wholeFlow_kB: median(flows.map((f) => f.afterBattle.kb)),
      CLS_wholeFlow: median(flows.map((f) => f.cls)),
      busyPercentOpenQuestion: median(flows.map((f) => f.busyPercentOpenQuestion)),
      layoutsPerSecond: median(flows.map((f) => f.layoutsPerSecond)),
      heap_MB: median(flows.map((f) => f.jsHeapMB)),
    },
  }
  console.log(JSON.stringify(out, null, 1))
}
