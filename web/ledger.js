const apiURL = '',
  syncKey = 'atlas.csv.version',
  cacheQuotes = new Map()
let version,
  ready = false,
  queue = Promise.resolve(),
  saving = 0,
  failed = '',
  model,
  epoch = 0,
  focusTicker = 'Portfolio',
  windowDays = 0,
  cached = false
let revision = 0,
  reading = 0,
  notice = '',
  busy = false
let quotesChecked = 0
const symbolOf = (l) => instruments[l.id][0],
  serialize = () => lots.map((l) => ({ ...l, ticker: symbolOf(l) }))
async function request(path, opts = {}) {
  const r = await fetch(apiURL + path, { cache: 'no-store', signal: AbortSignal.timeout(32000), ...opts })
  if (r.status === 412) throw Error('โหมดข้อมูลเปลี่ยน กรุณาเปิดหน้าใหม่')
  if (!r.ok)
    throw Error(
      r.status === 409
        ? 'CSV ถูกแก้ในอีกแท็บ โหลดข้อมูลล่าสุดก่อนแก้ต่อ'
        : 'อ่านหรือบันทึกข้อมูลไม่ได้ ตรวจสอบเซิร์ฟเวอร์ Atlas',
    )
  return r.json()
}
function writeLedger(rows) {
  return request('/ledger', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ version, rows, demo }),
  })
}
function report() {
  const el = byId('storageState')
  if (!el) return
  el.textContent =
    failed ||
    (!ready
      ? 'กำลังเปิด CSV…'
      : saving
        ? 'กำลังบันทึก…'
        : notice || (i === 5 ? 'โหมดทดลอง · ไม่บันทึกลง purchases.csv' : '✓ ตรงกับ purchases.csv'))
  if (failed)
    el.insertAdjacentHTML('beforeend', ' <button onclick="location.reload()">โหลด CSV อีกครั้ง</button>')
}
function applyRows(data) {
  const rows = data.rows.map((l) => ({ ...l, id: instruments.findIndex((v) => v[0] === l.ticker) }))
  if (!rows.every(goodLot)) throw Error('ตรวจสอบข้อมูลใน CSV')
  lots = rows
  version = data.version
  prevLots = null
  focusTicker = 'Portfolio'
  windowDays = 0
}
async function boot() {
  try {
    let data = await request('/ledger')
    demo = data.demo
    byId('mode').textContent = demo ? 'DEMO · ข้อมูลจำลอง' : 'Yahoo Finance'
    applyRows(data)
    ready = true
    go(routes.find(([, , slug]) => slug === location.hash.slice(1))?.[0] ?? 0)
    refreshPrices()
  } catch (e) {
    failed = 'เปิด CSV ไม่สำเร็จ · ตรวจสอบ server.py'
    report()
  }
}
async function syncLedger(force = false) {
  if (!ready || failed || saving || busy) return
  const before = revision,
    token = ++reading
  busy = true
  try {
    const data = await request('/ledger')
    if (before !== revision || saving || token !== reading) return
    if (data.demo !== demo) {
      failed = 'โหมดข้อมูลเปลี่ยน กรุณาเปิดหน้าใหม่'
      return
    }
    notice = ''
    const expired = quotesChecked && Date.now() - quotesChecked >= 3600000
    if (data.version !== version) {
      if (i === 2 && document.activeElement?.closest('#buyList')) {
        notice = 'CSV เปลี่ยนในอีกแท็บ กรุณาออกจากช่องแก้ไขเพื่อโหลดข้อมูลล่าสุด'
        return
      }
      applyRows(data)
      if (i === 2 && buyMode) redrawBuys()
      if (i === 5 && weather.link) weatherReset()
      refreshPrices(true)
    } else if (force || expired) refreshPrices(true)
  } catch {
    notice = 'ยังอ่าน CSV ล่าสุดไม่ได้ · กำลังแสดงข้อมูลครั้งก่อน'
  } finally {
    busy = false
    report()
  }
}
function saveBuys() {
  if (!ready || failed) return
  for (const l of lots) if (!l.uid) l.uid = crypto.randomUUID()
  const rows = serialize()
  revision++
  saving++
  notice = ''
  report()
  focusTicker = 'Portfolio'
  windowDays = 0
  queue = queue
    .then(async () => {
      if (failed) return
      const saved = await writeLedger(rows)
      version = saved.version
      try {
        localStorage.setItem(syncKey, version)
      } catch {}
    })
    .catch((e) => {
      failed = e.message
      byId('view').innerHTML = '<article>ยังไม่ได้บันทึกการแก้ไขล่าสุด กรุณาโหลด CSV อีกครั้ง</article>'
    })
    .finally(() => {
      saving--
      report()
    })
  refreshPrices()
}
window.addEventListener('storage', (e) => {
  if (e.key === syncKey && e.newValue !== version) syncLedger()
})
window.addEventListener('focus', () => syncLedger())
window.addEventListener('pageshow', () => syncLedger())
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) syncLedger()
})
setInterval(() => {
  if (!document.hidden) syncLedger()
}, 3500)
window.addEventListener('beforeunload', (e) => {
  if (saving) {
    e.preventDefault()
    e.returnValue = ''
  }
})
function renderLive() {
  if (failed) return
  if (i === 0) byId('view').innerHTML = home()
  if (i === 5 && byId('awCompare')) byId('awCompare').innerHTML = weatherComparison()
  if (i === 4) byId('view').innerHTML = optimizer()
  if (i === 1) byId('view').innerHTML = past()
  if (i === 2 && !buyMode) {
    byId('view').innerHTML = plan()
    update()
  }
  if (i === 2 && buyMode && byId('buyHistory')) {
    byId('buyHistory').innerHTML =
      historyBuys() +
      (!lots.length
        ? ''
        : !model
          ? '<p>กำลังคำนวณผลตอบแทนใหม่…</p>'
          : (model.latest
              ? '<h2 style="margin-top:20px">ผลตอบแทนตามวันซื้อ</h2>' + modeBar() + liveChart() + dateStrip()
              : '') + pendingRows())
  }
}
async function refreshPrices(force = false) {
  const id = ++epoch,
    rows = serialize(),
    series = {}
  model = null
  cached = false
  quotesChecked = 0
  renderLive()
  if (!rows.length) {
    adoptSnapshot({})
    return
  }
  const age = Math.max(...rows.map((l) => daysBetween(l.date, cutoff)))
  const period = age < 705 ? '2y' : age < 1800 ? '5y' : age < 3625 ? '10y' : 'max'
  await Promise.all(
    [...new Set(['FX', ...rows.map((l) => l.ticker)])].map(async (s) => {
      const path = '/price/' + s + '/' + period
      if (force || !cacheQuotes.has(path)) cacheQuotes.set(path, request(path))
      try {
        series[s] = await cacheQuotes.get(path)
      } catch {
        cacheQuotes.delete(path)
      }
    }),
  )
  if (id !== epoch) return
  quotesChecked = Date.now()
  cached = Object.values(series).some((q) => q.stale)
  model = valueLedger(rows, series)
  adoptSnapshot(series)
  if (!model.symbols.includes(focusTicker)) focusTicker = 'Portfolio'
  renderLive()
}
