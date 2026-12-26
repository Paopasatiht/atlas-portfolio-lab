// One market-value snapshot for the dashboard, optimizer and what-if pages.
let account = null,
  historyYears = 1,
  historyRequest = 0,
  historyError = '',
  historyLoading = false
const sumValues = (xs) => xs.reduce((a, b) => a + b, 0)
const dotProduct = (x, y) => x.reduce((a, v, k) => a + v * y[k], 0)
function snapshotOf(m, quotes) {
  if (!m?.latest) return null
  const { symbols, latest } = m,
    total = latest.by.Portfolio.value
  const weights = symbols.map((s) => (100 * latest.by[s].value) / total)
  return { symbols, weights, total, quotes, end: latest.d, by: latest.by, history: null }
}
function adoptSnapshot(quotes) {
  const next = snapshotOf(model, quotes)
  historyRequest++
  historyLoading = false
  historyError = ''
  historyYears = 1
  const changed =
    next?.symbols.join('|') !== account?.symbols.join('|') ||
    next?.total !== account?.total ||
    next?.weights.some((v, k) => v !== account?.weights[k])
  account = next
  if (changed) {
    draft = next ? roundAllocation(next.weights) : []
    source = 'now'
  }
  frontier = []
  dots = []
  base = null
}
function portfolioBlock() {
  if (!lots.length)
    return '<article>ยังไม่มีรายการซื้อ <button onclick="buyMode=true;go(2)">เพิ่มสินทรัพย์</button></article>'
  if (!model) return '<article role="status">กำลังโหลดพอร์ตและราคาปิด…</article>'
  if (!account || model.missing.length)
    return (
      pendingRows() +
      '<article>รอราคาครบทุกรายการก่อนเปรียบเทียบพอร์ต <button onclick="syncLedger(true)">โหลดราคาอีกครั้ง</button></article>'
    )
  return ''
}
function syncInfo() {
  const p = account.by.Portfolio
  return (
    `<div class="syncInfo"><div><small>มูลค่าตลาด · ${stamp(account.end)}</small><strong>${baht(account.total)}</strong></div><div><small>ต้นทุนสะสม</small><b>${baht(p.cost)}</b></div><div><small>กำไรขาดทุนรวมปันผลโดยประมาณ</small><b class="${tone(p.pnl)}">${signed(p.pnl)} · ${pct(p.pct)}</b></div><button onclick="go(0)">ดูพอร์ตวันนี้ ↗</button></div>` +
    (cached ? '<p class="gold">กำลังใช้ราคาที่เก็บไว้</p>' : '') +
    (account.symbols.some((s) => daysBetween(account.by[s].asof, cutoff) > 5)
      ? '<p class="gold">มีราคาล่าสุดเกิน 5 วัน โปรดตรวจสอบที่หน้าพอร์ตวันนี้</p>'
      : '')
  )
}
function holdingName(k) {
  const s = account.symbols[k]
  return '<b><i class="dot" style="background:' + ink(s) + '"></i>' + s + '</b>'
}
function holdingBar(w) {
  return (
    '<div class="bar">' +
    w
      .map((x, k) => '<span style="width:' + x + '%;background:' + ink(account.symbols[k]) + '"></span>')
      .join('') +
    '</div>'
  )
}
function currentHoldings() {
  return (
    holdingBar(account.weights) +
    account.symbols
      .map(
        (s, k) =>
          `<div class="row between line">${holdingName(k)}<span>${account.weights[k].toFixed(2)}%　${baht(account.by[s].value)}</span></div>`,
      )
      .join('')
  )
}
// Reuse quote alignment, dividend credits and FX conversion used by valueLedger.
// The synthetic unit series are for estimating scenarios only, never posted to CSV.
function commonHistory(a, years, quotes = a.quotes) {
  const { symbols, end } = a
  const cutoffDate = new Date(Date.parse(end))
  cutoffDate.setUTCFullYear(cutoffDate.getUTCFullYear() - years)
  const from = cutoffDate.toISOString().slice(0, 10)
  const dates = Object.keys(quotes[symbols[0]].close)
    .sort()
    .filter((d) => d >= from && d <= end && symbols.every((s) => quotes[s]?.close[d] > 0))
  if (dates.length < 2) return null
  const units = symbols.map((ticker) => ({ ticker, date: dates[0], amount: 1, units: 1 }))
  const series = valueLedger(units, quotes),
    common = new Set(dates)
  const rows = series.points.filter((p) => common.has(p.d) && symbols.every((s) => p.by[s]?.asof === p.d))
  if (rows.length < 2) return null
  const changes = rows.slice(1).map((p, j) =>
    symbols.map((s) => {
      const v = p.by[s],
        u = rows[j].by[s]
      return (v.value - u.value + v.income - u.income) / u.value
    }),
  )
  const annual = symbols.every((s) => s === 'BTC' || s === 'ETH') ? 365 : 252
  return {
    rows,
    changes,
    annual,
    first: rows[0].d,
    last: rows.at(-1).d,
    short: daysBetween(from, rows[0].d) > 7,
  }
}
function recentHistory() {
  return (account.history ??= commonHistory(account, 1))
}
function moments(h) {
  const n = h.changes.length
  const means = h.changes[0].map((_, k) => sumValues(h.changes.map((row) => row[k])) / n)
  const cov = means.map((m, j) =>
    means.map(
      (u, k) => (h.annual * 10000 * sumValues(h.changes.map((row) => (row[j] - m) * (row[k] - u)))) / (n - 1),
    ),
  )
  return { mu: means.map((v) => v * 100 * h.annual), cov }
}
