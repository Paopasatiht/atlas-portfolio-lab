// The five ETF proxies and target weights come from the All Weather experiment.
const weatherAssets = [
  ['URTH', 'หุ้นโลก · MSCI World', 30, '#63efba'],
  ['TLT', 'พันธบัตรสหรัฐฯ 20 ปีขึ้นไป', 40, '#77b7ff'],
  ['IEF', 'พันธบัตรสหรัฐฯ 7–10 ปี', 15, '#b69aff'],
  ['GLD', 'ทองคำ', 7.5, '#ffc06a'],
  ['BCI', 'สินค้าโภคภัณฑ์', 7.5, '#ff8e99'],
]
function weatherSchedule(plan) {
  const ok = (d) =>
    typeof d === 'string' &&
    /^\d{4}-\d\d-\d\d$/.test(d) &&
    Number.isFinite(Date.parse(d)) &&
    new Date(d).toISOString().slice(0, 10) === d
  if (!ok(plan.end) || !plan.rows.length) throw Error('ระบุวันสิ้นสุดและรายการลงทุนอย่างน้อย 1 รายการ')
  const rows = plan.rows
    .map(({ date, amount }) => {
      if (!ok(date) || date > plan.end) throw Error('ตรวจวันที่ลงทุน ต้องไม่เกินวันสิ้นสุด')
      if (!Number.isFinite(amount) || amount <= 0 || amount > 1e12)
        throw Error('กรอกเงินลงทุนมากกว่า 0 บาทให้ครบทุกแถว')
      return { date, amount }
    })
    .sort((a, b) => a.date.localeCompare(b.date))
  if (
    !Number.isFinite(plan.monthly) ||
    plan.monthly < 0 ||
    plan.monthly > 1e12 ||
    !Number.isInteger(plan.day) ||
    plan.day < 1 ||
    plan.day > 31
  )
    throw Error('ตรวจยอดรายเดือนและวันที่ 1–31')
  if (plan.monthly) {
    const first = new Date(rows[0].date)
    const cursor = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 1))
    while (cursor <= new Date(plan.end)) {
      const d = new Date(cursor)
      cursor.setUTCMonth(cursor.getUTCMonth() + 1)
      d.setUTCDate(Math.min(plan.day, new Date(cursor - dayMs).getUTCDate()))
      const date = d.toISOString().slice(0, 10)
      if (date <= plan.end) rows.push({ date, amount: plan.monthly, recurring: true })
    }
  }
  return rows.sort((a, b) => a.date.localeCompare(b.date))
}
function weatherSimulation(plan, quotes) {
  const schedule = weatherSchedule(plan)
  const names = weatherAssets.map((r) => r[0]),
    weights = weatherAssets.map((r) => r[2] / 100)
  const start = schedule[0].date
  const common = Object.keys(quotes[names[0]].close)
    .sort()
    .filter((d) => d <= plan.end && names.every((s) => quotes[s].close[d] > 0))
  if (!common.length) throw Error('ไม่มีราคาที่ตรงกันทั้ง 5 กองในช่วงนี้ ลองเลื่อนวันสิ้นสุด')
  if (start < common[0] && daysBetween(start, common[0]) > 7)
    throw Error('ราคา 5 กองมีร่วมกันตั้งแต่ ' + common[0] + ' กรุณาเลื่อนวันเริ่มลงทุน')
  const dates = common.filter((d) => d >= start)
  if (!dates.length) throw Error('ยังไม่มีราคาปิดครบทั้ง 5 กองหลังวันลงทุนในช่วงที่เลือก')
  const index = new Set(dates)
  // Per-unit portfolio valuations share the dashboard’s THB conversion and dividend logic.
  const ledger = valueLedger(
    names.map((ticker) => ({ ticker, date: dates[0], amount: 1, units: 1 })),
    quotes,
  )
  const history = ledger.points.filter((p) => index.has(p.d))
  if (history.length !== dates.length || ledger.missing.length)
    throw Error('อัตราแลกเปลี่ยนหรือราคาปิดไม่ครบในช่วงที่เลือก')
  const flows = new Map(),
    transactions = []
  for (const row of schedule) {
    const d = dates.find((d) => d >= row.date)
    if (!d || daysBetween(row.date, d) > 7)
      throw Error(
        'ไม่มีวันซื้อขายร่วมหลัง ' + row.date + ' ภายในช่วงที่เลือก ตรวจวันสิ้นสุดหรือวันที่เติมเงิน',
      )
    flows.set(d, (flows.get(d) || 0) + row.amount)
    transactions.push({ ...row, filled: d })
  }
  const bucket = (d) =>
    plan.rebalance === 'year'
      ? d.slice(0, 4)
      : plan.rebalance === 'quarter'
        ? d.slice(0, 4) + 'Q' + Math.floor((Number(d.slice(5, 7)) - 1) / 3)
        : 'none'
  const qty = weights.map(() => 0),
    points = []
  let capital = 0,
    cash = 0,
    income = 0,
    factor = 1,
    peak = 1,
    maxDD = 0,
    rebalances = 0
  for (const [j, p] of history.entries()) {
    const prev = history[j - 1],
      flow = flows.get(p.d) || 0
    if (prev && daysBetween(prev.d, p.d) > 7) throw Error('ข้อมูลราคาขาดช่วงหลัง ' + prev.d)
    const prices = names.map((s) => p.by[s].value)
    // Old units earn distributions. New money enters after today's market movement.
    if (prev) {
      const pay = names.reduce((a, s, k) => a + qty[k] * (p.by[s].income - prev.by[s].income), 0)
      cash += pay
      income += pay
      const pre = cash + dotProduct(qty, prices)
      factor *= pre / points.at(-1).value
    }
    const rebalance = !!prev && bucket(prev.d) !== bucket(p.d)
    capital += flow
    if (rebalance) {
      const wealth = dotProduct(qty, prices) + cash + flow
      weights.forEach((w, k) => (qty[k] = (wealth * w) / prices[k]))
      cash = 0
      rebalances++
    } else if (flow) weights.forEach((w, k) => (qty[k] += (flow * w) / prices[k]))
    const holdings = qty.map((v, k) => v * prices[k]),
      value = sumValues(holdings) + cash
    peak = Math.max(peak, factor)
    const dd = 100 * (factor / peak - 1)
    maxDD = Math.min(maxDD, dd)
    points.push({ d: p.d, capital, value, flow, holdings, rebalance, cash, dd, twr: 100 * (factor - 1) })
  }
  const last = points.at(-1),
    profit = last.value - capital
  return {
    points,
    transactions,
    last,
    income,
    rebalances,
    profit,
    roi: (profit / capital) * 100,
    maxDD,
    stale: Object.values(quotes).some((q) => q.stale),
  }
}
