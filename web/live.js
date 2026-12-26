const baht = (v) => '฿' + v.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
  signed = (v) => (v < 0 ? '−' : '+') + baht(Math.abs(v)),
  tone = (v) => (v < 0 ? 'loss' : 'green')
const ink = (s) => (s === 'Portfolio' ? '#60f3b4' : palette[model.symbols.indexOf(s) % palette.length])
const homeTop = () =>
  `<div class="row between top"><div><h2>พอร์ตของฉัน</h2><small>${demo ? 'ราคาจำลอง' : 'Yahoo Finance'} · ราคาปิดรายวัน · THB</small></div><div class="row"><button onclick="syncLedger(true)">↻ โหลด CSV และราคา</button><button onclick="buyMode=true;go(2)">จัดการรายการซื้อ</button><button class="cta" onclick="buyMode=true;go(2);byId('findBuy').focus()">+ เพิ่มสินทรัพย์</button></div></div>`
function selectTicker(s) {
  focusTicker = s === focusTicker ? 'Portfolio' : s
  byId('view').innerHTML = home()
}
function selectPeriod(v) {
  windowDays = v
  byId('view').innerHTML = home()
}
let plotDays = [],
  plotNames = [],
  chartMode = 'pct',
  axisStart
const chartModes = {
  twr: ['ผลตอบแทน TWR', 'ตัดผลของเงินเติมออก · นับปันผลเป็นเงินสดในพอร์ต'],
  pct: ['กำไรรวม / ต้นทุน', 'กำไรขาดทุนรวมปันผล ÷ เงินลงทุนสะสม ณ วันนั้น'],
  pricePct: ['ไม่รวมปันผล', 'กำไรขาดทุนจากราคาและค่าเงิน ÷ เงินลงทุนสะสม ณ วันนั้น'],
}
function selectChartMode(key) {
  chartMode = key
  renderLive()
  byId('mode-' + key)?.focus({ preventScroll: true })
}
function modeBar() {
  return (
    '<div class="modeBar" role="group" aria-label="วิธีคำนวณกราฟ">' +
    Object.entries(chartModes)
      .map(
        ([key, [name]]) =>
          '<button id="mode-' +
          key +
          '" aria-pressed="' +
          (key === chartMode) +
          '" onclick="selectChartMode(\'' +
          key +
          '\')">' +
          name +
          '</button>',
      )
      .join('') +
    '</div>'
  )
}
function liveChart() {
  const end = model.latest.d
  // Trim to the selected range, then anchor the axis to the first valuation.
  plotDays = windowDays ? model.points.filter((p) => daysBetween(p.d, end) <= windowDays) : model.points
  axisStart = plotDays[0].d
  plotNames = focusTicker === 'Portfolio' ? [...model.symbols, 'Portfolio'] : [focusTicker, 'Portfolio']
  const w = innerWidth < 650 ? 400 : 760,
    left = 10,
    right = w - 60,
    top = 34,
    bottom = 244
  const span = daysBetween(axisStart, end)
  const position = (n) => left + (right - left) * (span ? n / span : 0)
  const x = (k) => position(daysBetween(axisStart, plotDays[k].d))
  let lo = 0,
    hi = 0
  plotDays.forEach((p) =>
    plotNames.forEach((s) => {
      const v = p.by[s]?.[chartMode]
      if (Number.isFinite(v)) {
        lo = Math.min(lo, v)
        hi = Math.max(hi, v)
      }
    }),
  )
  const raw = Math.max(0.01, (hi - lo) / 5),
    base = 10 ** Math.floor(Math.log10(raw))
  const step = [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10].find((n) => n * base >= raw) * base
  const minTick = Math.floor(lo / step),
    maxTick = Math.max(minTick + 1, Math.ceil(hi / step))
  const y = (v) => bottom - ((v / step - minTick) * (bottom - top)) / (maxTick - minTick)
  let svg = ''
  for (let k = minTick; k <= maxTick; k++) {
    const v = step * k
    svg +=
      '<path d="M10 ' +
      y(v) +
      'H' +
      right +
      '" stroke="' +
      (k === 0 ? '#697c88' : '#ffffff19') +
      '" stroke-dasharray="3 4"/><text x="' +
      (w - 1) +
      '" y="' +
      (y(v) + 4) +
      '" text-anchor="end">' +
      +v.toFixed(3) +
      '%</text>'
  }
  const events = new Map(),
    idx = new Map(plotDays.map((p, k) => [p.d, k]))
  for (const l of model.fills) {
    if (!plotNames.includes(l.ticker) || !idx.has(l.filled)) continue
    const k = idx.get(l.filled)
    if (!events.has(k)) events.set(k, new Set())
    events.get(k).add(l.ticker)
  }
  let occupied = -Infinity
  const dots = new Map()
  for (const [k, set] of events) {
    const names = [...set],
      d = plotDays[k].d,
      px = x(k)
    const label =
      (names.length <= (w === 400 ? 2 : 3) ? names.join(' + ') : names.length + ' สินทรัพย์') +
      '  ·  ' +
      stamp(d)
    const width = label.length * 6.6,
      anchor = Math.min(px, right - width)
    const color = names.length === 1 ? ink(names[0]) : '#cfdeeb'
    svg +=
      '<g data-entry="' +
      d +
      '"><title>' +
      label +
      '</title><path d="M' +
      px +
      ' 24V' +
      bottom +
      '" stroke="' +
      color +
      '" stroke-opacity=".46" stroke-dasharray="4 4"/>'
    if (anchor > occupied) {
      svg += '<text x="' + anchor + '" y="15" style="fill:' + color + ';font-weight:600">' + label + '</text>'
      occupied = anchor + width + 10
    }
    svg += '</g>'
    for (const s of names) {
      const py = y(plotDays[k].by[s][chartMode]),
        key = k + '_' + py.toFixed(1)
      if (!dots.has(key)) dots.set(key, { px, py, names: [] })
      dots.get(key).names.push(s)
    }
  }
  for (const s of plotNames) {
    const pts = plotDays.map((p, k) => (p.by[s] ? [x(k), y(p.by[s][chartMode])] : null)).filter(Boolean)
    if (!pts.length) continue
    const port = s === 'Portfolio',
      last = pts.at(-1)
    svg +=
      '<polyline data-series="' +
      s +
      '" points="' +
      pts.join(' ') +
      '" stroke="' +
      ink(s) +
      '" fill="none" stroke-width="' +
      (port ? 3.6 : 1.8) +
      '" opacity="' +
      (port || focusTicker === s ? 1 : 0.73) +
      '" stroke-linejoin="round"/><circle cx="' +
      last[0] +
      '" cy="' +
      last[1] +
      '" r="4" fill="' +
      ink(s) +
      '"/>'
  }
  for (const { px, py, names } of dots.values()) {
    const n = names.length
    names.forEach((s, j) => {
      svg +=
        '<circle cx="' +
        px +
        '" cy="' +
        py +
        '" r="5.5" stroke="' +
        ink(s) +
        '" stroke-width="3" fill="none" pathLength="100" stroke-dasharray="' +
        100 / n +
        ' 100" stroke-dashoffset="' +
        (-100 * j) / n +
        '"><title>' +
        s +
        '</title></circle>'
    })
  }
  const steps = Math.min(span, w === 400 ? 2 : 4)
  // Reserve space for exact entry dates before adding regular calendar ticks.
  const ticks = new Set([0, span])
  function addTick(n) {
    if ([...ticks].every((t) => Math.abs(position(t) - position(n)) > (t === 0 || t === span ? 114 : 90)))
      ticks.add(n)
  }
  for (const k of events.keys()) addTick(daysBetween(axisStart, plotDays[k].d))
  for (let j = 1; j < steps; j++) addTick(Math.round((j * span) / steps))
  for (const offset of [...ticks].sort((a, b) => a - b)) {
    const day = new Date(Date.parse(axisStart) + offset * dayMs).toISOString().slice(0, 10)
    svg +=
      '<text x="' +
      position(offset) +
      '" y="268" text-anchor="' +
      (offset === 0 ? 'start' : offset === span ? 'end' : 'middle') +
      '">' +
      stamp(day) +
      '</text>'
  }
  svg +=
    '<path class="crosshair" d="M0 24V' +
    bottom +
    '" stroke="#b9c9d7" stroke-dasharray="2 2" visibility="hidden"/>'
  return (
    '<div class="graph livegraph" onpointermove="inspectDay(this,event,' +
    w +
    ')" onpointerleave="hideDay(this)"><svg viewBox="0 0 ' +
    w +
    ' 275" role="img" aria-label="' +
    chartModes[chartMode][0] +
    ' สะสมตั้งแต่ซื้อ · ' +
    stamp(plotDays[0].d) +
    ' ถึง ' +
    stamp(end) +
    '">' +
    svg +
    '</svg><div class="tip" hidden></div></div>'
  )
}
function hideDay(el) {
  el.lastElementChild.hidden = true
  el.querySelector('.crosshair').setAttribute('visibility', 'hidden')
}
function inspectDay(el, e, w) {
  const bounds = el.firstElementChild.getBoundingClientRect()
  const f = Math.min(1, Math.max(0, (((e.clientX - bounds.left) * w) / bounds.width - 10) / (w - 70)))
  const start = Date.parse(axisStart),
    duration = Date.parse(plotDays.at(-1).d) - start
  const time = start + f * duration
  const hoverDate = new Date(start + Math.round((time - start) / dayMs) * dayMs).toISOString().slice(0, 10)
  let p = plotDays[0]
  for (const v of plotDays) {
    if (v.d > hoverDate) break
    p = v
  }
  const bar = el.querySelector('.crosshair')
  bar.setAttribute(
    'transform',
    'translate(' + (10 + (w - 70) * (duration ? (Date.parse(p.d) - start) / duration : 0)) + ')',
  )
  bar.setAttribute('visibility', 'visible')
  const tip = el.lastElementChild
  tip.hidden = false
  tip.style.left = f > 0.5 ? '3%' : 'auto'
  tip.style.right = f > 0.5 ? 'auto' : '3%'
  tip.innerHTML =
    '<b>' +
    stamp(p.d) +
    '</b> · ' +
    chartModes[chartMode][0] +
    [...plotNames]
      .reverse()
      .map((s) => {
        const a = p.by[s]
        return (
          '<div style="color:' +
          ink(s) +
          '">' +
          s +
          '　' +
          (a
            ? pct(a[chartMode]) +
              (chartMode === 'twr' ? '' : ' · ' + signed(chartMode === 'pricePct' ? a.unrealized : a.pnl))
            : 'ยังไม่ได้ซื้อ') +
          '</div>'
        )
      })
      .join('') +
    model.fills
      .filter((l) => l.filled === p.d)
      .map((l) => '<div>ซื้อ ' + l.ticker + ' · ' + baht(l.amount) + '</div>')
      .join('')
}
function liveMix() {
  const b = model.latest.by,
    total = b.Portfolio.value
  let pos = 0
  const arcs = model.symbols
    .map((s) => {
      const v = (100 * b[s].value) / total,
        start = pos
      pos += v
      return (
        '<circle cx="110" cy="110" r="84" fill="none" stroke="' +
        ink(s) +
        '" stroke-width="42" pathLength="100" stroke-dasharray="' +
        (v === 100 ? 100 : v * 0.99) +
        ' 100" stroke-dashoffset="-' +
        start +
        '" transform="rotate(-90 110 110)"/>'
      )
    })
    .join('')
  return `<h2>Asset Allocation</h2><small>ตามมูลค่าตลาด · ไม่รวมปันผล</small><div class="wheel"><svg viewBox="0 0 220 220" role="img" aria-label="สัดส่วนตามมูลค่าตลาด">${arcs}<text x="110" y="109" fill="white" text-anchor="middle" font-size="28">${model.symbols.length}</text><text x="110" y="132" text-anchor="middle" fill="#a0afb9" font-size="13">สินทรัพย์</text></svg></div><div>${model.symbols.map((s) => `<button class="mixrow" onclick="selectTicker('${s}')"><i style="background:${ink(s)}"></i><b>${s}</b><span>${((100 * b[s].value) / total).toFixed(2)}%<br><small>${baht(b[s].value)}</small></span></button>`).join('')}</div>`
}
function home() {
  if (!lots.length) return homeTop() + '<article>เริ่มด้วยการเพิ่มรายการซื้อครั้งแรก</article>'
  if (!model)
    return (
      homeTop() +
      '<article role="status">กำลังโหลดราคาปิดและ USD/THB · ' +
      [...new Set(lots.map(symbolOf))].join(' · ') +
      '</article>'
    )
  const { latest, missing, symbols, fills } = model
  const warning =
    pendingRows() + (cached ? '<p class="gold">แหล่งราคาไม่ตอบสนอง กำลังใช้ข้อมูลที่เก็บไว้</p>' : '')
  if (!latest) return homeTop() + warning
  const { by: b, d, f } = latest,
    a = b.Portfolio,
    v = b[focusTicker],
    old = symbols.filter((s) => daysBetween(b[s].asof, cutoff) > 5)
  const metrics = [
    ['ต้นทุนสะสม', baht(v.cost)],
    ['กำไร/ขาดทุนที่ยังไม่ขาย', signed(v.unrealized)],
    ['ปันผลขั้นต้นโดยประมาณ', baht(v.income)],
    ['กำไร/ขาดทุนรวม', signed(v.pnl)],
  ]
  return (
    homeTop() +
    warning +
    (old.length ? '<p class="gold">ราคาล่าสุดเกิน 5 วัน · ' + old.join(', ') + '</p>' : '') +
    `
 <div class="overview"><article class="hero"><div class="heroTop"><div><small>มูลค่าตลาด${missing.length ? 'เฉพาะที่มีราคา' : ''} · ${stamp(d)}</small><h1 class="num">${baht(a.value)}</h1><div class="gainLines"><span class="${tone(a.unrealized)}">${signed(a.unrealized)} · ${pct(a.pricePct)} <small>ไม่รวมปันผล</small></span><span class="${tone(a.pnl)}">${signed(a.pnl)} · ${pct(a.pct)} <small>รวมปันผลโดยประมาณ</small></span></div></div><div class="right"><div class="times">${[30, 90, 180, 365, 0].map((n, k) => `<button class="${windowDays === n ? 'active' : ''}" onclick="selectPeriod(${n})">${['1M', '3M', '6M', '1Y', 'ทั้งหมด'][k]}</button>`).join('')}</div>
 <div class="method">${modeBar()}<small>เริ่มซื้อ ${stamp(fills[0].date)} · THB</small></div>
 <div class="key">${['Portfolio', ...symbols].map((s) => `<button style="--ink:${ink(s)}" onclick="selectTicker('${s}')" aria-pressed="${focusTicker === s}"><span><i style="background:${ink(s)}"></i>${s}</span><b style="color:${ink(s)}">${pct(b[s][chartMode])}</b></button>`).join('')}</div></div></div>
 ${liveChart()}${dateStrip()}<small>${chartModes[chartMode][1]} · วงกลมแสดงวันที่ใช้ราคาซื้อ</small>
 <div class="row between" style="margin-top:12px"><b style="color:${ink(focusTicker)}">${focusTicker}</b><small>${focusTicker === 'Portfolio' ? 'เริ่ม ' + stamp(model.points[0].d) : 'ใช้ราคาแรก ' + stamp(v.first) + ' · ' + v.qty.toFixed(6) + ' หน่วย'}</small></div><div class="metrics" style="--ink:${ink(focusTicker)}">${metrics.map(([k, value]) => '<div><small>' + k + '</small><strong class="' + (value.startsWith('−') ? 'loss' : '') + '">' + value + '</strong></div>').join('')}</div></article><aside class="mix liveMix">${liveMix()}</aside></div>
 <article class="book"><div class="row between"><h2>กำไรขาดทุนแยกสินทรัพย์</h2><small>1 USD = ${f.price.toFixed(4)} THB · ${stamp(f.date)}</small></div><div class="tablewrap"><table><thead><tr><th>สินทรัพย์</th><th>วันปิดตลาด</th><th>ปิด USD</th><th>ต้นทุน ฿</th><th>มูลค่า ฿</th><th>ยังไม่ขาย ฿</th><th>ปันผล ฿</th><th>รวม ฿</th><th>รวม %</th></tr></thead><tbody>
 ${[...symbols, 'Portfolio']
   .map((s) => {
     const r = b[s]
     return `<tr><td><b style="color:${ink(s)}">${s}</b></td><td>${r.asof ? stamp(r.asof) : '—'}</td><td>${r.usd?.toFixed(2) || '—'}</td><td>${baht(r.cost)}</td><td>${baht(r.value)}</td><td class="${tone(r.unrealized)}">${signed(r.unrealized)}</td><td>${baht(r.income)}</td><td class="${tone(r.pnl)}">${signed(r.pnl)}</td><td class="${tone(r.pnl)}">${pct(r.pct)}</td></tr>`
   })
   .join('')}</tbody></table></div>
 <details><summary>ราคาวันซื้อและหน่วยที่ใช้คำนวณ · ${fills.length} รายการ</summary><div class="tablewrap"><table><thead><tr><th>รายการ</th><th>วันระบุ</th><th>วันใช้ราคา</th><th>ปิด USD</th><th>USD/THB</th><th>ต้นทุน</th><th>หน่วย</th></tr></thead><tbody>${fills.map((l) => `<tr><td>${l.ticker}</td><td>${stamp(l.date)}</td><td>${stamp(l.filled)}</td><td>${l.entry.toFixed(4)}</td><td>${l.fx.toFixed(4)}</td><td>${baht(l.amount)}</td><td>${l.qty.toFixed(6)} ${l.units ? 'กรอกเอง' : 'ประมาณ'}</td></tr>`).join('')}</tbody></table></div></details></article>
 <p class="note">ใช้ยอดซื้อใน CSV  · แคชราคา 1 ชั่วโมง · ถ้าไม่กรอกหน่วย จะประมาณจากราคาปิดปรับแตกหุ้นและ FX วันซื้อ หรือวันซื้อขายถัดไปภายใน 7 วัน ใช้ FX ล่าสุดที่มีไม่เกิน 7 วัน · รวมปันผลขั้นต้นตามวันขึ้น XD หลังวันซื้อ แปลงด้วย FX วันนั้น ไม่ลงทุนซ้ำ ไม่หักภาษีหรือค่าธรรมเนียมเพิ่ม</p>`
  )
}

function pendingRows() {
  const missing = model.missing
  return missing.length
    ? '<article class="warn"><b>ยังไม่รวม ' +
        missing.length +
        ' รายการในยอดและกราฟ</b>' +
        missing
          .map(
            (l) =>
              '<div>' +
              l.ticker +
              ' · ' +
              stamp(l.date) +
              ' · ' +
              baht(l.amount) +
              ' — ' +
              l.issue +
              '</div>',
          )
          .join('') +
        '</article>'
    : ''
}
function dateStrip() {
  const list = model.fills.filter((l) => plotNames.includes(l.ticker))
  return (
    '<div class="buyDates">' +
    list
      .map(
        (l) =>
          '<span><b style="color:' +
          ink(l.ticker) +
          '">' +
          l.ticker +
          '</b> ' +
          stamp(l.date) +
          (l.date === l.filled ? '' : ' → ใช้ราคา ' + stamp(l.filled)) +
          '</span>',
      )
      .join('') +
    '</div>'
  )
}
