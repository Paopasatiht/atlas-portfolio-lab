// THB cost lots. Price series are split-adjusted closes, not total-return prices.
const dayMs = 86400000,
  daysBetween = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / dayMs)
function valueLedger(rows, series) {
  const missing = [],
    fills = [],
    fx = series.FX?.close || {},
    fxDates = Object.keys(fx).sort(),
    days = new Set(),
    symbols = []
  function rate(d) {
    let lo = 0,
      hi = fxDates.length
    while (lo < hi) {
      const m = (lo + hi) >> 1
      if (fxDates[m] <= d) lo = m + 1
      else hi = m
    }
    const date = fxDates[lo - 1]
    return date && daysBetween(date, d) <= 7 ? { date, price: fx[date] } : null
  }
  const calendars = {}
  for (const row of [...rows].sort((a, b) => a.date.localeCompare(b.date))) {
    const s = row.ticker,
      q = series[s]
    const dates = (calendars[s] ??= Object.keys(q?.close || {}).sort())
    let d = dates.find((x) => x >= row.date),
      issue
    if (!dates.length) issue = 'โหลดราคาไม่ได้'
    else if (!d) issue = 'รอราคาปิดรอบถัดไป'
    else if (daysBetween(row.date, d) > 7) issue = 'ไม่มีราคาใกล้วันซื้อ'
    else if (!rate(d) || !rate(dates.at(-1))) issue = 'ขาดอัตราแลกเปลี่ยน'
    if (issue) {
      missing.push({ ...row, issue })
      continue
    }
    if (!symbols.includes(s)) {
      symbols.push(s)
      for (const date of dates) if (date >= d) days.add(date)
    }
    fills.push({
      ...row,
      filled: d,
      entry: q.close[d],
      fx: rate(d).price,
      qty: row.units || row.amount / q.close[d] / rate(d).price,
    })
  }
  const book = {},
    points = [],
    dates = [...days].sort()
  let j = 0
  fills.sort((a, b) => a.filled.localeCompare(b.filled))
  for (const d of dates) {
    const f = rate(d)
    if (!f) continue
    for (const [s, a] of Object.entries(book)) {
      const div = series[s].div?.[d] || 0
      a.income += div * a.qty * f.price
    }
    while (j < fills.length && fills[j].filled <= d) {
      const lot = fills[j++],
        a = (book[lot.ticker] ??= { qty: 0, cost: 0, income: 0, first: lot.filled })
      a.qty += lot.qty
      a.cost += lot.amount
    }
    const all = { cost: 0, value: 0, income: 0, beforeFlow: 0 },
      by = { Portfolio: all }
    for (const [s, a] of Object.entries(book)) {
      const c = series[s].close[d]
      if (c) {
        a.usd = c
        a.asof = d
      }
      if (!a.usd) continue
      a.value = a.qty * a.usd * f.price
      const beforeFlow = (points.at(-1)?.by[s]?.qty || 0) * a.usd * f.price + a.income
      by[s] = { ...a, beforeFlow }
      for (const k of ['cost', 'value', 'income', 'beforeFlow']) all[k] += by[s][k]
    }
    for (const [s, a] of Object.entries(by)) {
      a.unrealized = a.value - a.cost
      a.pnl = a.unrealized + a.income
      a.pct = (100 * a.pnl) / a.cost
      a.pricePct = (100 * a.unrealized) / a.cost
      // Value existing holdings just before close-of-day contributions.
      // Dividends stay in the account as THB cash. Explicit unit fills can
      // differ from the close, so link that gain/loss after the deposit.
      const prev = points.at(-1)?.by[s]
      a.flow = a.cost - (prev?.cost || 0)
      a.wealth = a.value + a.income
      if (!prev) a.factor = a.wealth / a.cost
      else {
        const pre = a.beforeFlow
        a.factor = prev.factor * (pre / prev.wealth) * (a.wealth / (pre + a.flow))
      }
      a.twr = 100 * (a.factor - 1)
      for (const field of ['twr', 'pct', 'pricePct']) if (Math.abs(a[field]) < 1e-9) a[field] = 0
    }
    if (all.cost) points.push({ d, f, by })
  }
  return { points, symbols, fills, missing, latest: points.at(-1) }
}
