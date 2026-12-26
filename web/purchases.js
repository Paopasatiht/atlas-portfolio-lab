const instruments = [
  ['JEPQ', 'Nasdaq Equity Premium Income', 'หุ้นสหรัฐฯ'],
  ['SGOV', '0–3 Month Treasury', 'ตั๋วเงินคลังสหรัฐฯ'],
  ['GLD', 'Gold Shares', 'ทองคำ'],
  ['NVDA', 'NVIDIA', 'หุ้น'],
  ['AAPL', 'Apple', 'หุ้น'],
  ['GOOGL', 'Alphabet Google', 'หุ้น'],
  ['MSFT', 'Microsoft', 'หุ้น'],
  ['AMZN', 'Amazon', 'หุ้น'],
  ['META', 'Meta Platforms', 'หุ้น'],
  ['TSLA', 'Tesla', 'หุ้น'],
  ['AMD', 'Advanced Micro Devices', 'หุ้น'],
  ['BRK.B', 'Berkshire Hathaway', 'หุ้น'],
  ['IBM', 'IBM', 'หุ้น'],
  ['SPY', 'S&P 500', 'ETF'],
  ['VOO', 'Vanguard S&P 500', 'ETF'],
  ['QQQ', 'Nasdaq 100', 'ETF'],
  ['QQQM', 'Nasdaq 100 Mini', 'ETF'],
  ['VTI', 'Total Stock Market', 'ETF'],
  ['VT', 'Total World Stock', 'ETF'],
  ['VXUS', 'International Stock', 'ETF'],
  ['SCHD', 'US Dividend Equity', 'ETF'],
  ['JEPI', 'Equity Premium Income', 'ETF'],
  ['TLT', '20+ Year Treasury', 'ETF'],
  ['BND', 'Total Bond Market', 'ETF'],
  ['IEF', '7–10 Year Treasury', 'ETF'],
  ['IAU', 'Gold Trust ทองคำ', 'ETF'],
  ['BTC', 'Bitcoin บิตคอยน์', 'คริปโต'],
  ['ETH', 'Ethereum', 'คริปโต'],
  ['URTH', 'iShares MSCI World', 'หุ้นโลก'],
  ['BCI', 'Bloomberg All Commodity Strategy', 'สินค้าโภคภัณฑ์'],
]
const palette = [...colors, '#f391b1', '#4ed5cb', '#e0db77', '#fb9169', '#7d99ff']
document.addEventListener('click', (e) => {
  const hits = byId('hits')
  if (hits && e.target.id !== 'findBuy') hits.hidden = true
})
const cutoff = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Bangkok' }).format(new Date()),
  byId = (id) => document.getElementById(id)
function goodDate(d) {
  return (
    typeof d === 'string' &&
    /^\d{4}-\d{2}-\d{2}$/.test(d) &&
    d >= '1900-01-01' &&
    d <= cutoff &&
    Number.isFinite(Date.parse(d)) &&
    new Date(d).toISOString().slice(0, 10) === d
  )
}
function goodLot(l) {
  return (
    !!l &&
    Number.isInteger(l.id) &&
    !!instruments[l.id] &&
    goodDate(l.date) &&
    Number.isFinite(l.amount) &&
    l.amount > 0 &&
    l.amount <= 1e12
  )
}
let lots = [],
  buyMode = true,
  viewBuys = false,
  prevLots = null
function summarize() {
  const sorted = lots.filter(goodLot).sort((a, b) => a.date.localeCompare(b.date)),
    agg = new Map()
  for (const l of sorted) agg.set(l.id, (agg.get(l.id) || 0) + l.amount)
  const total = sorted.reduce((a, b) => a + b.amount, 0)
  return {
    sorted,
    total,
    items: [...agg].map(([id, amount], k) => ({
      ticker: instruments[id][0],
      amount,
      p: (amount * 100) / total,
      c: palette[k % palette.length],
    })),
  }
}
function stamp(s) {
  return new Date(s).toLocaleDateString('th-TH-u-ca-gregory', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  })
}
function buySummary() {
  const { sorted, total, items } = summarize()
  if (!sorted.length) return '<p>เพิ่มรายการซื้อเพื่อดูสัดส่วน</p>'
  let at = 0
  return `<small>เงินลงทุนสะสม</small><h2 class="total">${money(total)}</h2><small>${items.length} สินทรัพย์ · ${sorted.length} รายการ · เริ่ม ${stamp(sorted[0].date)}</small><div class="wheel"><svg viewBox="0 0 220 220" role="img" aria-label="สัดส่วนตามเงินที่ซื้อ">${items
    .map((a) => {
      const pos = at
      at += a.p
      return (
        '<circle cx="110" cy="110" r="85" pathLength="100" fill="none" stroke-width="39" stroke="' +
        a.c +
        '" stroke-dasharray="' +
        (a.p === 100 ? 100 : a.p * 0.992) +
        ' 100" stroke-dashoffset="-' +
        pos +
        '" transform="rotate(-90 110 110)"/>'
      )
    })
    .join(
      '',
    )}<text x="110" y="112" fill="white" text-anchor="middle" font-size="27">${items.length}</text><text x="110" y="132" fill="#9ba4ac" text-anchor="middle" font-size="13">สินทรัพย์</text></svg></div><div>${items.map((a) => `<div class="mixrow"><i style="background:${a.c}"></i><b>${a.ticker}</b><span>${a.p.toFixed(1)}%　${money(a.amount)}</span></div>`).join('')}</div>`
}
function historyBuys() {
  const { sorted, total } = summarize()
  if (!total) return '<p>ยังไม่มีรายการซื้อ</p>'
  const grouped = new Map()
  for (const l of sorted) grouped.set(l.date, (grouped.get(l.date) || 0) + l.amount)
  const a = [...grouped],
    start = Date.parse(a[0][0]),
    duration = Date.parse(cutoff) - start || 1
  let y = 156,
    path = 'M20 156',
    marks = ''
  for (const [date, amount] of a) {
    let x = 20 + (580 * (Date.parse(date) - start)) / duration
    y -= (amount / total) * 125
    path += 'H' + x + 'V' + y
    marks +=
      '<circle cx="' +
      x +
      '" cy="' +
      y +
      '" r="5" fill="#60f3b4"><title>' +
      stamp(date) +
      ' · +' +
      money(amount) +
      '</title></circle>'
  }
  return `<h2>เงินสะสมตามวันที่ซื้อ</h2><small>รวมเฉพาะเงินที่ใส่เข้าไป ไม่รวมกำไรขาดทุน</small><svg viewBox="0 0 620 185" role="img" aria-label="เงินสะสม ${money(total)}"><path d="${path}H600V156H20Z" fill="#60f3b416"/><path d="${path}H600" stroke="#60f3b4" stroke-width="3" fill="none"/>${marks}<g fill="#adbbc8" font-size="14"><text x="15" y="180">${stamp(a[0][0])}</text><text x="605" text-anchor="end" y="180">${stamp(cutoff)}</text><text x="605" y="19" text-anchor="end">${money(total)}</text></g></svg>`
}
function searchItems(q) {
  const needle = q.trim().toLowerCase()
  return instruments
    .map((v, id) => ({ v, id }))
    .filter(({ v }) => v.join(' ').toLowerCase().includes(needle))
    .sort(
      (a, b) =>
        Number(b.v[0].toLowerCase().startsWith(needle)) - Number(a.v[0].toLowerCase().startsWith(needle)),
    )
    .slice(0, 7)
}
function searchBuys() {
  const result = searchItems(byId('findBuy').value)
  byId('hits').hidden = false
  byId('hits').innerHTML =
    result
      .map(
        ({ v, id }) =>
          `<button type="button" onclick="pickBuy(${id})"><b>${v[0]}</b>　${v[1]} <small>${v[2]}</small></button>`,
      )
      .join('') || '<p>ไม่พบในชุดตัวอย่าง ลองค้นด้วยชื่อย่ออื่น</p>'
}
function pickBuy(id) {
  byId('findBuy').value = instruments[id][0]
  byId('hits').hidden = true
  byId('buyCash').focus()
}
function redrawBuys(keepInputs = false) {
  if (!keepInputs)
    byId('buyList').innerHTML =
      lots
        .map(
          (l, k) =>
            `<div class="lot"><select aria-label="สินทรัพย์รายการ ${k + 1}" onchange="editBuy(${k},this,'id')">${instruments.map(([t], id) => '<option value="' + id + '" ' + (id === l.id ? 'selected' : '') + '>' + t + '</option>').join('')}</select><input aria-label="วันที่ซื้อ ${instruments[l.id][0]} รายการ ${k + 1}" type="date" min="1900-01-01" max="${cutoff}" value="${l.date}" onchange="editBuy(${k},this,'date')"><input aria-label="เงินลงทุนรายการ ${k + 1}" type="number" min="0.01" max="1000000000000" step="0.01" value="${l.amount}" onchange="editBuy(${k},this,'amount')"><input type="number" step="any" min="0.000000000001" max="1000000000000" value="${l.units ?? ''}" aria-label="หน่วยรายการ ${k + 1}" placeholder="ประมาณ" onchange="editBuy(${k},this,'units')"><button aria-label="ลบรายการ ${k + 1}" onclick="dropBuy(${k})">×</button></div>`,
        )
        .join('') || '<small>ยังไม่มีรายการ</small>'
  byId('buyMix').innerHTML = buySummary()
  byId('buyHistory').innerHTML = historyBuys()
  byId('undoBuy').hidden = !prevLots
}
function editBuy(k, input, field) {
  const v =
    field === 'id'
      ? +input.value
      : field === 'date'
        ? input.value
        : field === 'units' && !input.value
          ? null
          : input.valueAsNumber
  if (v === lots[k][field]) return
  if (!input.validity.valid || !goodLot({ ...lots[k], [field]: v })) {
    input.value = lots[k][field]
    byId('saved').textContent = 'ตรวจวันที่และจำนวนเงินอีกครั้ง คืนค่าเดิมแล้ว'
    return
  }
  prevLots = lots.slice()
  lots[k] = { ...lots[k], [field]: v }
  if (field === 'id') lots[k].units = null
  saveBuys()
  redrawBuys(field !== 'id')
}
function dropBuy(k) {
  prevLots = lots.slice()
  lots.splice(k, 1)
  saveBuys()
  redrawBuys()
}
function addBuy() {
  const raw = byId('findBuy').value.trim().toUpperCase(),
    id = instruments.findIndex((v) => v[0] === raw)
  if (id < 0) {
    searchBuys()
    byId('saved').textContent = 'เลือกสินทรัพย์จากผลค้นหาก่อน'
    return
  }
  const l = {
    id,
    units: byId('units').valueAsNumber || null,
    date: byId('buyDate').value,
    amount: byId('buyCash').valueAsNumber,
  }
  if (!goodLot(l)) return
  prevLots = lots.slice()
  lots.push(l)
  byId('hits').hidden = true
  byId('buyCash').value = ''
  saveBuys()
  focusTicker = 'Portfolio'
  windowDays = 0
  go(0)
}
function plan() {
  const tabs = `<div class="row between top"><h2>จัดสินทรัพย์</h2><span class="tag">รายการซื้อจาก CSV · ${stamp(cutoff)}</span></div><div class="row tools"><button aria-pressed="${buyMode}" onclick="buyMode=true;go(2)">รายการซื้อ</button><button aria-pressed="${!buyMode}" onclick="buyMode=false;go(2)">ปรับสัดส่วนทดลอง</button></div>`
  if (!buyMode)
    return tabs + '<p class="gold">สำเนาจากมูลค่าพอร์ตวันนี้ · ไม่มีการแก้รายการซื้อ</p>' + weightPlan()
  return (
    tabs +
    `<div class="optgrid purchases"><div><article><h2>เพิ่มรายการซื้อ</h2><p class="dim">ค้นจาก ${instruments.length} สินทรัพย์ · ซื้อซ้ำได้แม้เป็นวันเดียวกัน · เว้นหน่วยว่างเพื่อประมาณจากราคาปิด หากแตกหุ้นให้ใส่หน่วยหลังปรับแล้ว</p>
 <form onsubmit="addBuy();return false"><label>ชื่อหรือสัญลักษณ์<input type="search" placeholder="ค้นหา เช่น NVDA, Apple" autocomplete="off" id="findBuy" required onfocus="this.select();searchBuys()" oninput="searchBuys()" onkeydown="if(event.key==='Escape')byId('hits').hidden=true;if(event.key==='Enter'){event.preventDefault();const hit=searchItems(this.value)[0];if(hit)pickBuy(hit.id)}"></label>
 <label>วันที่ซื้อ<input id="buyDate" type="date" required min="1900-01-01" max="${cutoff}" value="${cutoff}"></label>
 <label>จำนวนเงิน (บาท)<input id="buyCash" required type="number" min="0.01" step="0.01" max="1000000000000" placeholder="10,000"></label><label>หน่วยที่ถือ (ถ้าทราบ)<input id="units" type="number" min="0.000000000001" max="1000000000000" step="any" placeholder="อิงราคาปิด"></label><button class="cta">เพิ่มและดูพอร์ต ↗</button><div id="hits" hidden></div></form>
 <div class="row between line"><h3>รายการซื้อของฉัน</h3><button id="undoBuy" hidden onclick="lots=prevLots;prevLots=null;saveBuys();redrawBuys()">ย้อนกลับ 1 ครั้ง</button></div><div class="lot headings"><small>สินทรัพย์</small><small>วันที่ซื้อ</small><small>เงินลงทุน (฿)</small><small>หน่วย</small></div><div id="buyList"></div><small id="saved" role="status">แก้สินทรัพย์ วัน และยอดเงินได้โดยตรง · เปลี่ยนสินทรัพย์แล้วกรอกหน่วยใหม่หากทราบ</small></article>
 <article id="buyHistory"></article></div><aside class="mix"><div id="buyMix"></div><p class="dim">สัดส่วนตามต้นทุน · ดูมูลค่าตลาดในหน้าพอร์ตวันนี้</p><button onclick="go(0)">ดูในหน้าพอร์ตวันนี้ ↗</button></aside></div>`
  )
}
