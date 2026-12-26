const assert = require('node:assert/strict'),
  fs = require('fs')
const { simulate, schedule, assets } = new Function(
  ['pricing', 'portfolio-state', 'weather-engine']
    .map((x) => fs.readFileSync(__dirname + '/../web/' + x + '.js', 'utf8'))
    .join('\n') + ';return {simulate:weatherSimulation,schedule:weatherSchedule,assets:weatherAssets}',
)()
const first = '2026-09-04',
  next = '2026-09-08',
  end = '2026-09-09'
const plan = {
  end,
  rebalance: 'none',
  monthly: 0,
  day: 1,
  rows: [
    { date: first, amount: 1000 },
    { date: '2026-09-05', amount: 900 },
    { date: next, amount: 100 },
  ],
}
const path = (a, b, c) => ({ close: { [first]: a, [next]: b, [end]: c } })
const prices = Object.fromEntries(assets.map(([s]) => [s, path(100, 90, 99)]))
prices.FX = path(1, 1, 1)
const near = (x, y) => assert.ok(Math.abs(x - y) < 1e-7, x + ' vs ' + y)
let r = simulate(plan, prices)
assert.equal(r.transactions[1].filled, next)
near(r.last.capital, 2000)
near(r.last.value, 2090)
near(r.last.twr, -1)
near(r.maxDD, -10)
near(r.profit, 90)
for (const [s] of assets) prices[s].div = { [first]: 100, [next]: 10 }
r = simulate(plan, prices)
near(r.income, 100)
near(r.points[1].twr, 0)
near(r.points[1].value, 2000)
near(r.maxDD, 0)
assert.throws(() => simulate({ ...plan, end: '2026-09-07' }, prices))
assert.throws(() => simulate({ ...plan, rows: [{ date: first, amount: 0 }] }, prices))
assert.deepEqual(
  schedule({
    ...plan,
    rows: [{ date: '2024-01-30', amount: 100 }],
    end: '2024-04-30',
    monthly: 10,
    day: 31,
  }).map((x) => x.date),
  ['2024-01-30', '2024-02-29', '2024-03-31', '2024-04-30'],
)
console.log('All Weather schedule, distributions, deposit-neutral drawdown and return tests passed')
