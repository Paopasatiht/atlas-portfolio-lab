const assert = require('node:assert/strict'),
  fs = require('fs')
const calc = new Function(fs.readFileSync(__dirname + '/../web/pricing.js', 'utf8') + ';return valueLedger')()
const a = '2026-01-01',
  b = '2026-01-02',
  c = '2026-01-05',
  fx = { close: { [a]: 30, [b]: 30, [c]: 31 } }
const p = {
  FX: fx,
  A: { close: { [a]: 100, [b]: 99, [c]: 100 }, div: { [b]: 1 } },
  B: { close: { [b]: 50, [c]: 49 } },
}
const lot = (ticker, date, amount) => ({ ticker, date, amount })
const m = calc([lot('A', a, 3000), lot('B', b, 1500), lot('A', b, 2970), lot('A', '2026-01-06', 1200)], p)
assert.equal(m.points[0].by.B, undefined)
assert.equal(m.points[1].by.Portfolio.pnl, 0)
assert.equal(m.latest.by.A.qty, 2)
assert.equal(m.latest.by.Portfolio.income, 30)
assert.equal(m.latest.by.Portfolio.pnl, (200 + 49) * 31 + 30 - 7470)
assert.equal(m.missing.length, 1)
assert.equal(calc([lot('A', '2026-01-04', 3100)], p).fills[0].filled, c)
assert.equal(calc([lot('A', a, 3000)], { A: p.A }).missing.length, 1)
assert.equal(calc([{ ...lot('A', a, 3000), units: 1.5 }], p).latest.by.A.value, 4650)
console.log('Ledger and valuation checks passed')

const near = (actual, expected) => assert.ok(Math.abs(actual - expected) < 1e-8, actual + ' vs ' + expected)
const prices = {
  FX: { close: { [a]: 1, [b]: 1, [c]: 1 } },
  A: { close: { [a]: 100, [b]: 120, [c]: 120 } },
  B: { close: { [a]: 200, [b]: 100, [c]: 110 } },
}
const run = (d, s = 'B') => calc([lot('A', a, 100), lot(s, d, 100)], prices)
const delayed = run(b)
near(delayed.points[1].by.Portfolio.twr, 20)
near(delayed.points[1].by.Portfolio.pct, 10)
near(delayed.latest.by.Portfolio.twr, 100 * ((1.2 * 230) / 220 - 1))
near(delayed.latest.by.Portfolio.pct, 15)
near(delayed.latest.by.B.twr, 10)
assert.equal(delayed.points[0].by.B, undefined)
assert.equal(delayed.points[1].by.B.twr, 0)
near(run(a).latest.by.B.twr, -45)
near(run(a).latest.by.Portfolio.twr, -12.5)
near(run(b, 'A').latest.by.A.twr, 20)
near(m.points[1].by.Portfolio.twr, 0)
near(m.points[1].by.A.pricePct, (-100 * 30) / 5970)
near(m.latest.by.Portfolio.twr, m.latest.by.Portfolio.pct)
const explicit = calc([lot('A', a, 100), { ...lot('B', b, 100), units: 1.1 }], prices)
near(explicit.points[1].by.Portfolio.twr, 100 * ((1.2 * 230) / 220 - 1))
near(explicit.points[1].by.B.twr, 10)
console.log('Cash flow, date, repeated purchases, manual units and dividend checks passed')

// No positions or portfolio returns before the common entry date,
// even if all quote histories contain earlier observations.
const start = '2022-09-01',
  before = '2022-08-31',
  after = '2022-09-02'
const sameDate = ['AAA', 'BBB', 'CCC'].map((ticker, i) => lot(ticker, start, i === 2 ? 300 : 700))
const quote = { close: { [before]: 80, [start]: 100, [after]: 105 }, div: { [start]: 3 } }
const common = calc(sameDate, {
  AAA: quote,
  BBB: quote,
  CCC: quote,
  FX: { close: { [before]: 31, [start]: 32, [after]: 32 } },
})
assert.deepEqual(
  common.points.map((p) => p.d),
  [start, after],
)
for (const s of ['AAA', 'BBB', 'CCC', 'Portfolio']) {
  const first = common.points[0].by[s]
  assert.equal(first.pct, 0)
  assert.equal(first.twr, 0)
  assert.equal(first.income, 0)
  near(common.latest.by[s].pct, 5)
}
console.log('Common entry date and no exposure before September checked')

// Exercise the generated SVG, including first data point and first axis label.
const chart = new Function(
  'model',
  'windowDays',
  'innerWidth',
  fs.readFileSync(__dirname + '/../web/pricing.js', 'utf8') +
    '\n' +
    fs.readFileSync(__dirname + '/../web/live.js', 'utf8') +
    "\nconst palette=['blue','purple','orange'],stamp=d=>d,focusTicker='Portfolio';return liveChart()",
)
const timeline = { close: { [before]: 80, [start]: 100, [after]: 105, '2022-12-24': 110 } }
const portfolio = calc(sameDate, { AAA: timeline, BBB: timeline, CCC: timeline, FX: timeline })
for (const width of [448, 1280])
  for (const period of [0, 180, 365, 90, 30]) {
    const svg = chart(portfolio, period, width)
    const first = period && period < 114 ? '2022-12-24' : start
    assert.ok(svg.includes('x="10" y="268" text-anchor="start">' + first + '</text>'))
    assert.equal((svg.match(/<polyline data-series="\w+" points="10,/g) || []).length, 4)
    assert.ok(!svg.includes('ยังไม่ได้ลงทุน'))
  }
const staggered = chart(delayed, 0, 1280)
assert.ok(staggered.includes('data-series="Portfolio" points="10,'))
assert.ok(!staggered.includes('data-series="B" points="10,'))
console.log('Chart starts at the first visible holding, including short histories and single days')
