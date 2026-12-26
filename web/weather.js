const weather = {
  plan: null,
  link: true,
  mode: 'value',
  seq: 0,
  result: null,
  timer: null,
  quotes: new Map(),
}
function weatherFromBook() {
  const sums = new Map()
  for (const l of lots) sums.set(l.date, (sums.get(l.date) || 0) + l.amount)
  const rows = [...sums]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, amount]) => ({ date, amount: +amount.toFixed(2) }))
  return {
    end: cutoff,
    rebalance: 'year',
    rows: rows.length ? rows : [{ date: cutoff.slice(0, 4) + '-01-01', amount: 100000 }],
    monthly: 0,
    day: 1,
  }
}
function weatherRow(l, k) {
  return `<div class="awRow"><input type="date" required max="${cutoff}" aria-label="วันลงทุนครั้งที่ ${k + 1}" value="${l.date}"><input type="number" min="0.01" max="1000000000000" step=".01" required placeholder="จำนวนบาท" aria-label="เงินลงทุนครั้งที่ ${k + 1}" value="${l.amount || ''}"><button type="button" aria-label="ลบเงินลงทุนครั้งที่ ${k + 1}" onclick="weatherEdit(${k})" ${weather.plan.rows.length === 1 ? 'disabled' : ''}>×</button></div>`
}
function weatherRead() {
  const rows = [...byId('awRows').children].map((el) => ({
    date: el.children[0].value,
    amount: el.children[1].valueAsNumber,
  }))
  weather.plan = {
    rows,
    end: byId('awEnd').value,
    rebalance: byId('awRebalance').value,
    day: byId('awDay').valueAsNumber,
    monthly: byId('awMonthly').valueAsNumber || 0,
  }
}
function weatherDirty() {
  weatherRead()
  weather.link = false
  weather.seq++
  clearTimeout(weather.timer)
  byId('awSource').textContent = 'กำหนดเอง · แยกจากพอร์ตจริง'
  byId('awMore').innerHTML = ''
  byId('awOutput').innerHTML = '<p role="status">กำลังตรวจรายการลงทุน…</p>'
  weather.timer = setTimeout(() => {
    if (i === 5) runWeather()
  }, 450)
}
function weatherEdit(k) {
  weatherRead()
  if (k < 0) {
    const last = weather.plan.rows
      .map((l) => l.date)
      .sort()
      .at(-1)
    const date = weather.result?.last.d
    weather.plan.rows.push({
      date: date && date >= last && date <= weather.plan.end ? date : weather.plan.end,
      amount: 0,
    })
  } else weather.plan.rows.splice(k, 1)
  byId('awRows').innerHTML = weather.plan.rows.map(weatherRow).join('')
  weatherDirty()
  if (k < 0) byId('awRows').lastElementChild.firstElementChild.focus()
}
function weatherReset() {
  weather.link = true
  weather.plan = null
  go(5)
}
function weatherAllocation() {
  let pos = 0
  const arcs = weatherAssets
    .map(([, label, w, c]) => {
      const off = pos
      pos += w
      return `<circle cx="62" cy="62" r="49" pathLength="100" fill="none" stroke="${c}" stroke-width="17" stroke-dasharray="${w - 0.55} 100" stroke-dashoffset="-${off}" transform="rotate(-90 62 62)"><title>${label} ${w}%</title></circle>`
    })
    .join('')
  return `<div class="awMix"><svg viewBox="0 0 124 124" role="img" aria-label="สัดส่วนเป้าหมาย All Weather">${arcs}<text x="62" y="62" text-anchor="middle" fill="white" font-size="22" font-weight="600">100%</text><text x="62" y="79" text-anchor="middle" fill="#aab9c2" font-size="12">5 ETFs</text></svg><div>${weatherAssets.map(([s, label, w, c]) => `<div class="awItem"><i style="background:${c}"></i><b>${s}</b><span>${label}</span><strong>${w}%</strong></div>`).join('')}</div></div>`
}
function weatherPage() {
  if (weather.link || !weather.plan) weather.plan = weatherFromBook()
  const p = weather.plan
  return `<div class="aw"><div class="row between top"><div><small class="awLabel">BACKTESTING　/　01</small><h2>Ray Dalio’s All Weather</h2></div><span class="tag">จำลองเป็นเงินบาท · ไม่แก้พอร์ตจริง</span></div>
 <div class="awLayout"><form id="awForm" oninput="weatherDirty()" onchange="weatherDirty()" onsubmit="event.preventDefault();runWeather()">
 <h3>แผนลงทุน</h3><small id="awSource">${weather.link && lots.length ? 'ใช้วันซื้อและยอดรวมจากพอร์ตวันนี้' : weather.link ? 'แผนตัวอย่าง' : 'กำหนดเอง · แยกจากพอร์ตจริง'}</small>
 <div class="awRow awLegend"><span>วันลงทุน</span><span>จำนวนเงิน (฿)</span></div>
 <div id="awRows">${p.rows.map(weatherRow).join('')}</div>
 <button class="awAdd" type="button" onclick="weatherEdit(-1)">＋ เพิ่มวันลงทุน</button>
 <div class="awPair"><label>เติมทุกเดือน (฿)<input id="awMonthly" type="number" min="0" max="1000000000000" step=".01" value="${p.monthly}" placeholder="0"></label>
 <label>วันที่ของเดือน<input id="awDay" type="number" required min="1" max="31" step="1" value="${p.day}"></label></div>
 <small>เริ่มเติมเดือนถัดจากเงินก้อนแรก · ใส่ 0 เพื่อปิด</small>
 <div class="awPair"><label>วันสิ้นสุด<input type="date" id="awEnd" required max="${cutoff}" value="${p.end}"></label>
 <label>ปรับสัดส่วน<select id="awRebalance">${[
   ['none', 'ไม่ปรับ'],
   ['year', 'ทุกปี'],
   ['quarter', 'ทุกไตรมาส'],
 ]
   .map(
     ([key, name]) =>
       '<option value="' + key + '" ' + (p.rebalance === key ? 'selected' : '') + '>' + name + '</option>',
   )
   .join('')}</select></label></div>
 <button type="submit" class="cta">คำนวณผลย้อนหลัง ↗</button>
 <button type="button" class="awReset" onclick="weatherReset()">↺ ${lots.length ? 'ใช้วันและยอดจากพอร์ตวันนี้' : 'คืนค่าเริ่มต้น'}</button>
 </form><article id="awOutput" aria-live="polite">กำลังโหลดราคาปิด…</article></div>
 <article class="awTargets"><div><h3>สัดส่วนเป้าหมาย</h3><small>เงินทุกก้อนแบ่งซื้อ ETF ตามสูตรนี้</small></div>${weatherAllocation()}</article>
 <div id="awMore"></div>
 <details><summary>วิธีคำนวณและข้อจำกัด</summary><p>ใช้ ETF สหรัฐฯ แทนหมวดสินทรัพย์ตามแนวคิด All Weather เป็นแบบจำลองสัดส่วนคงที่ ผลอาจต่างจากกลยุทธ์ของ Bridgewater</p>
 <p>ใช้${demo ? 'ราคาปิดจำลอง' : 'ราคาปิด Yahoo Finance ที่ปรับการแตกหุ้น'} และ USD/THB ล่าสุดของวันนั้นหรือก่อนหน้าไม่เกิน 7 วัน ซื้อเศษหน่วยได้ วันหยุดเลื่อนไปวันถัดไปที่มีราคาครบภายใน 7 วันและไม่เกินวันสิ้นสุด วันที่เติมรายเดือนที่เกินจำนวนวันในเดือนใช้วันสุดท้ายของเดือนแทน</p>
 <p>นับปันผลขั้นต้นเป็นเงินสดบาทในวัน XD สำหรับหน่วยเดิม เก็บไว้จนถึงวันปรับสัดส่วนที่ราคาปิดวันแรกของปีหรือไตรมาสใหม่ ไม่มีดอกเบี้ยเงินสด ภาษี ค่าซื้อขาย หรือส่วนต่างอัตราแลกเปลี่ยน</p>
 <p>กำไรสะสมคิดเทียบเงินใส่รวม ส่วน TWR เชื่อมผลตอบแทนก่อนเติมเงินในแต่ละวัน Drawdown วัดจากจุดสูงสุดของดัชนี TWR เพื่อไม่ให้เงินเติมกลบช่วงขาดทุน</p></details></div>`
}
async function runWeather() {
  if (i !== 5 || !byId('awForm')) return
  clearTimeout(weather.timer)
  weatherRead()
  const seq = ++weather.seq,
    p = weather.plan,
    output = byId('awOutput')
  byId('awMore').innerHTML = ''
  try {
    if (!byId('awForm').checkValidity())
      throw Error('กรอกวันที่และจำนวนเงินให้ครบ ตรวจว่าวันที่ไม่เกินวันนี้')
    const first = weatherSchedule(p)[0].date
    const range = daysBetween(first, cutoff) < 1790 ? '5y' : '10y'
    output.innerHTML = '<p role="status">โหลดราคาย้อนหลัง 5 ETF และ USD/THB…</p>'
    const q = {}
    await Promise.all(
      [...weatherAssets.map((r) => r[0]), 'FX'].map(async (s) => {
        const path = '/price/' + s + '/' + range
        let item = weather.quotes.get(path)
        if (!item || Date.now() - item.time > 3600000) {
          item = { time: Date.now(), request: request(path) }
          weather.quotes.set(path, item)
        }
        try {
          q[s] = await item.request
        } catch {
          weather.quotes.delete(path)
          throw Error('โหลดราคา ' + s + ' ไม่สำเร็จ ลองคำนวณใหม่อีกครั้ง')
        }
      }),
    )
    if (i !== 5 || seq !== weather.seq) return
    weather.result = weatherSimulation(p, q)
    drawWeather()
  } catch (e) {
    if (i !== 5 || seq !== weather.seq) return
    output.innerHTML = '<h3>ยังคำนวณไม่ได้</h3><p class="gold" role="alert"></p>'
    output.lastElementChild.textContent = e.message
  }
}
function weatherChart(result, mode) {
  const { points, last } = result,
    values = points.map((p) => p[mode]),
    balance = mode === 'value'
  const mobile = innerWidth < 660,
    w = mobile ? 390 : 740,
    h = 246,
    left = 9,
    right = w - (mobile ? 78 : 90),
    bottom = 216
  let low = Math.min(...values, balance ? points[0].capital : 0),
    high = Math.max(...values, balance ? last.capital : 0)
  const extra = (high - low || Math.abs(high) * 0.04 || 1) * 0.11
  low -= extra
  high += extra
  const duration = daysBetween(points[0].d, last.d),
    x = (p) => left + ((right - left) * daysBetween(points[0].d, p.d)) / (duration || 1)
  const y = (v) => bottom - ((bottom - 14) * (v - low)) / (high - low)
  const stroke = mode === 'dd' ? '#ff9398' : '#60f3b4'
  let svg =
    '<defs><linearGradient id="awArea" x1="0" y1="0" x2="0" y2="1"><stop stop-color="' +
    stroke +
    '" stop-opacity=".2"/><stop offset="1" stop-color="' +
    stroke +
    '" stop-opacity=".01"/></linearGradient></defs>'
  for (let k = 0; k <= 4; k++) {
    const n = low + ((high - low) * k) / 4
    svg +=
      '<path d="M' +
      left +
      ' ' +
      y(n) +
      'H' +
      right +
      '" stroke="#ffffff1b" stroke-dasharray="3 4"/><text x="' +
      (w - 1) +
      '" y="' +
      (y(n) + 4) +
      '" text-anchor="end">' +
      (balance ? money(n) : +n.toFixed(2) + '%') +
      '</text>'
  }
  const steps = Math.min(duration, mobile ? 2 : 4)
  for (let k = 0; k <= steps; k++) {
    const d = new Date(Date.parse(points[0].d) + Math.round((duration * k) / (steps || 1)) * dayMs)
      .toISOString()
      .slice(0, 10)
    svg +=
      '<text x="' +
      x({ d }) +
      '" y="240" text-anchor="' +
      (k === 0 ? 'start' : k === steps ? 'end' : 'middle') +
      '">' +
      stamp(d) +
      '</text>'
  }
  const path = points.map((p, k) => (k ? 'L' : 'M') + x(p).toFixed(2) + ' ' + y(p[mode]).toFixed(2)).join('')
  svg += '<path d="' + path + 'V' + (balance ? bottom : y(0)) + 'H' + left + 'Z" fill="url(#awArea)"/>'
  if (balance) {
    let cost = 'M' + left + ' ' + y(points[0].capital)
    for (const p of points.slice(1)) if (p.flow) cost += 'H' + x(p) + 'V' + y(p.capital)
    svg +=
      '<path d="' +
      cost +
      'H' +
      x(last) +
      '" fill="none" stroke="#98bcff" stroke-width="1.7" stroke-dasharray="5 4"/>'
  } else svg += '<path d="M9 ' + y(0) + 'H' + right + '" stroke="#ffffff60"/>'
  svg +=
    '<path d="' + path + '" fill="none" stroke="' + stroke + '" stroke-width="2.4" stroke-linejoin="round"/>'
  for (const p of points)
    if (p.flow)
      svg +=
        '<circle cx="' +
        x(p) +
        '" cy="' +
        y(p[mode]) +
        '" r="' +
        (p === last ? 4 : 3) +
        '" fill="#0f1c23" stroke="' +
        stroke +
        '" stroke-width="2"/>'
  if (!last.flow)
    svg += '<circle cx="' + x(last) + '" cy="' + y(last[mode]) + '" r="4" fill="' + stroke + '"/>'
  svg += '<path id="awCursor" d="M0 10V216" stroke="#fff9" stroke-dasharray="2 3" visibility="hidden"/>'
  return `<div class="graph awGraph" onpointermove="weatherHover(this,event,${w},${right})" onpointerleave="byId('awCursor').setAttribute('visibility','hidden');this.lastElementChild.hidden=true"><svg viewBox="0 0 ${w} ${h}" role="img" aria-label="${balance ? 'มูลค่าพอร์ตเทียบเงินใส่สะสม' : mode === 'dd' ? 'Drawdown' : 'ผลตอบแทน TWR'}">${svg}</svg><div class="tip" hidden></div></div>`
}
function weatherHover(el, event, w, right) {
  const rect = el.firstElementChild.getBoundingClientRect(),
    f = Math.max(0, Math.min(1, (((event.clientX - rect.left) * w) / rect.width - 9) / (right - 9)))
  const { points, last } = weather.result,
    start = Date.parse(points[0].d),
    length = Date.parse(last.d) - start
  const time = start + length * f
  const p = points.reduce((a, b) =>
    Math.abs(Date.parse(b.d) - time) < Math.abs(Date.parse(a.d) - time) ? b : a,
  )
  const bar = byId('awCursor')
  bar.setAttribute(
    'transform',
    'translate(' + (9 + ((right - 9) * (Date.parse(p.d) - start)) / (length || 1)) + ')',
  )
  bar.setAttribute('visibility', 'visible')
  const tip = el.lastElementChild
  tip.hidden = false
  tip.style.left = f > 0.5 ? '2%' : 'auto'
  tip.style.right = f > 0.5 ? 'auto' : '2%'
  tip.innerHTML = `<b>${stamp(p.d)}</b><br>มูลค่า ${baht(p.value)}<br>เงินสะสม ${baht(p.capital)}<br>TWR ${pct(p.twr)} · DD ${pct(p.dd)}${p.flow ? '<br>ลงทุน ' + baht(p.flow) : ''}${p.rebalance ? '<br>ปรับสัดส่วน' : ''}`
}
function weatherComparison() {
  const r = weather.result
  if (!weather.link || !r || !model?.latest || model.missing.length || model.latest.d !== r.last.d) return ''
  const actual = model.latest.by.Portfolio
  const flows = new Map()
  for (const l of model.fills) flows.set(l.filled, (flows.get(l.filled) || 0) + l.amount)
  if (
    Math.abs(actual.cost - r.last.capital) > 0.005 ||
    flows.size !== r.points.filter((p) => p.flow).length ||
    r.points.some((p) => Math.abs((flows.get(p.d) || 0) - p.flow) > 0.005)
  )
    return ''
  const wealth = actual.value + actual.income,
    diff = r.last.value - wealth
  return (
    '<span>พอร์ตวันนี้รวมปันผลขั้นต้น <b>' +
    baht(wealth) +
    '</b></span><span>All Weather เทียบกับพอร์ตวันนี้ <b class="' +
    tone(diff) +
    '">' +
    signed(diff) +
    '</b></span>'
  )
}
function drawWeather() {
  const r = weather.result,
    { last, points, transactions } = r
  const mode = weather.mode
  byId('awOutput').innerHTML =
    `<div class="row between"><small>มูลค่าปลายงวดรวมเงินสด</small><small>${stamp(points[0].d)} – ${stamp(last.d)}</small></div>
 <h1 class="num">${baht(last.value)}</h1>
 <b class="${tone(r.profit)}">${signed(r.profit)}　${pct(r.roi)}</b> <small>เทียบเงินลงทุนรวม</small>
 <div class="awTabs">${[
   ['value', 'มูลค่าพอร์ต'],
   ['twr', 'ผลตอบแทน TWR'],
   ['dd', 'Drawdown'],
 ]
   .map(
     ([key, label]) =>
       `<button type="button" aria-pressed="${mode === key}" onclick="weather.mode='${key}';drawWeather()">${label}</button>`,
   )
   .join('')}</div>
 ${weatherChart(r, mode)}
 <small class="awKeys">${mode === 'value' ? '<span class="green">━ All Weather</span>　<span style="color:#98bcff">┄ เงินลงทุนสะสม</span>' : mode === 'dd' ? 'ลดลงจากจุดสูงสุดของ TWR' : 'ผลตอบแทนสะสมที่ตัดผลเงินเติมออก'}　○ วันลงทุน</small>
 <div class="awStats">${[
   ['เงินลงทุนรวม', baht(last.capital)],
   ['เงินปันผลขั้นต้น', baht(r.income)],
   ['TWR สะสม', pct(last.twr)],
   ['Max Drawdown', pct(r.maxDD)],
 ]
   .map(([label, v]) => '<div><small>' + label + '</small><b>' + v + '</b></div>')
   .join('')}</div>
 <div class="awCompare" id="awCompare">${weatherComparison()}</div>
 ${r.stale || daysBetween(last.d, weather.plan.end) > 5 ? '<p class="gold">ใช้ข้อมูลที่มีถึง ' + stamp(last.d) + ' กรุณาตรวจวันราคาล่าสุด</p>' : ''}`
  byId('awMore').innerHTML =
    `<article><div class="row between"><h3>พอร์ตปลายงวด</h3><small>ปรับสัดส่วน ${r.rebalances} ครั้ง · เงินสด ${baht(last.cash)}</small></div>
 <div class="tablewrap"><table><thead><tr><th>ETF</th><th>เป้าหมาย</th><th>เงินตามแผนทุกก้อน</th><th>มูลค่าปลายงวด</th><th>สัดส่วนปลายงวด</th></tr></thead><tbody>
 ${weatherAssets.map(([s, label, w, c], k) => `<tr><td style="color:${c}">${s}</td><td>${w}%</td><td>${baht((last.capital * w) / 100)}</td><td>${baht(last.holdings[k])}</td><td>${((100 * last.holdings[k]) / last.value).toFixed(2)}%</td></tr>`).join('')}
 <tr><td>เงินสด</td><td>0%</td><td>—</td><td>${baht(last.cash)}</td><td>${((100 * last.cash) / last.value).toFixed(2)}%</td></tr></tbody></table></div></article>
 <details ${transactions.some((t) => t.date !== t.filled) ? 'open' : ''}><summary>รายการลงทุน ${transactions.length} ครั้ง · เลื่อนวันซื้อ ${transactions.filter((t) => t.date !== t.filled).length} ครั้ง</summary><div class="tablewrap"><table><thead><tr><th>รายการ</th><th>วันที่กำหนด</th><th>วันที่ใช้ราคา</th><th>จำนวนเงิน</th></tr></thead><tbody>${transactions.map((t) => `<tr><td>${t.recurring ? 'รายเดือน' : 'เงินก้อน'}</td><td>${stamp(t.date)}</td><td>${stamp(t.filled)}</td><td>${baht(t.amount)}</td></tr>`).join('')}</tbody></table></div></details>`
}
