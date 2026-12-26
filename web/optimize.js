function nearestRisk(r) {
  return frontier.reduce(
    (best, p, k) => (Math.abs(p.risk - r) < Math.abs(frontier[best].risk - r) ? k : best),
    0,
  )
}
function pickFrontier(el, e) {
  const box = el.getBoundingClientRect()
  chosen = nearestRisk(((((e.clientX - box.left) / box.width) * 760 - 54) / 678) * limitRisk())
  opt.goal = 'custom'
  refreshOpt()
}
function limitRisk() {
  return Math.max(1, Math.ceil((Math.max(base.risk, dots.at(-1).risk) * 1.05) / 2) * 2)
}
function drawFrontier(map = false) {
  const lim = limitRisk(),
    x = (p) => 54 + (p.risk * 678) / lim
  const max = Math.ceil(Math.max(base.r, ...dots.map((p) => p.r))) + 1,
    min = Math.floor(Math.min(base.r, ...dots.map((p) => p.r))) - 1
  const y = (p) => 18 + ((max - p.r) * 224) / (max - min),
    point = frontier[chosen]
  const bottom = map ? 133 : 242
  let content = ''
  for (let j = 0; j <= 5; j++) {
    const v = 18 + ((bottom - 18) * j) / 5,
      u = 54 + (678 * j) / 5
    content +=
      '<path d="M54 ' +
      v +
      'H732 M' +
      u +
      ' 18V' +
      bottom +
      '" stroke="#ffffff16" stroke-dasharray="3 5"/><text x="43" y="' +
      (v + 4) +
      '" text-anchor="end">' +
      (map ? 100 - j * 20 : +(max - ((max - min) * j) / 5).toFixed(1)) +
      '%</text><text x="' +
      u +
      '" y="' +
      (bottom + 21) +
      '" text-anchor="middle">' +
      +((lim * j) / 5).toFixed(1) +
      '%</text>'
  }
  if (map) {
    const stack = (p, k) => 133 - 1.15 * p.w.slice(0, k).reduce((a, b) => a + b, 0)
    account.symbols.forEach((s, k) => {
      const col = ink(s)
      if (frontier.length === 1) {
        content +=
          '<rect x="' +
          (x(point) - 10) +
          '" y="' +
          stack(point, k + 1) +
          '" width="20" height="' +
          1.15 * point.w[k] +
          '" fill="' +
          col +
          '"/>'
        return
      }
      const pts = frontier
        .map((p) => [x(p), stack(p, k)])
        .concat([...frontier].reverse().map((p) => [x(p), stack(p, k + 1)]))
      content += '<polygon points="' + pts.join(' ') + '" fill="' + col + '" opacity=".88"/>'
    })
    content +=
      '<path d="M' +
      x(point) +
      ' 12V133" stroke="white" stroke-width="2"/><circle cx="' +
      x(point) +
      '" cy="12" r="4" fill="white"/>'
  } else {
    content += dots
      .filter((_, j) => j % Math.max(1, Math.ceil(dots.length / 900)) === 0)
      .map(
        (p) =>
          '<circle cx="' +
          x(p).toFixed(1) +
          '" cy="' +
          y(p).toFixed(1) +
          '" r="1.6" fill="#83a2c9" opacity=".32"/>',
      )
      .join('')
    content +=
      '<polyline points="' +
      frontier.map((p) => [x(p), y(p)]).join(' ') +
      '" stroke="#60f3b4" stroke-width="3" stroke-linejoin="round" fill="none"/>'
    content +=
      '<path d="M54 ' +
      y(point) +
      'H' +
      x(point) +
      'V242" fill="none" stroke="#60f3b480" stroke-dasharray="4 4"/>'
    for (const [p, c, label] of [
      [base, '#ffbe68', 'วันนี้'],
      [point, '#60f3b4', 'ทดลอง'],
    ]) {
      const tx = x(p) > 610 ? x(p) - 13 : x(p) + 13
      content +=
        '<circle cx="' +
        x(p) +
        '" cy="' +
        y(p) +
        '" r="12" fill="' +
        c +
        '30"/><circle cx="' +
        x(p) +
        '" cy="' +
        y(p) +
        '" r="6" fill="' +
        c +
        '" stroke="#101720" stroke-width="2"/><text x="' +
        tx +
        '" y="' +
        (y(p) + (p === base ? 19 : -10)) +
        '" text-anchor="' +
        (tx < x(p) ? 'end' : 'start') +
        '" style="fill:' +
        c +
        ';font-weight:bold;paint-order:stroke;stroke:#101720;stroke-width:4">' +
        label +
        '</text>'
    }
  }
  return `<svg class="front" viewBox="0 0 760 ${bottom + 54}" role="img" aria-label="${map ? 'สัดส่วนสินทรัพย์' : 'ผลตอบแทนเฉลี่ย'}ตามความผันผวน" onclick="pickFrontier(this,event)">${content}<text x="395" y="${bottom + 47}" text-anchor="middle">ความผันผวนต่อปี (σ)</text></svg>`
}
function optPanel() {
  const p = frontier[chosen]
  return `<div class="row between"><h2>${opt.res ? 'Resampled' : 'Efficient'} Frontier</h2><small>ผลตอบแทนเฉลี่ยต่อปี ↑</small></div>
 ${drawFrontier()}
 <div class="row between"><small>ความเสี่ยงต่ำสุด</small><small>ผลตอบแทนสูงสุด</small></div>
 <input type="range" aria-label="เลือกจุดบนเส้น" min="0" max="${frontier.length - 1}" value="${chosen}" ${frontier.length === 1 ? 'disabled' : ''} oninput="chosen=+this.value;opt.goal='custom';refreshOpt(this)">
 <div class="row between maphead"><h2>Allocation Transition</h2><div class="row">${account.symbols.map((_, k) => holdingName(k)).join('')}</div></div>
 ${drawFrontier(true)}`
}
function optSummary() {
  const p = frontier[chosen],
    { weights, total, symbols } = account
  const delta = p.w.map((v, k) => ((v - weights[k]) * total) / 100)
  const fmt = (v, k) => (v == null ? '—' : v.toFixed(2) + (k === 'sharpe' ? '' : '%'))
  return `<h2>เทียบกับพอร์ตวันนี้</h2><small>คำนวณทั้งสองแบบด้วยมูลค่า ${baht(total)}</small>
 <div class="tabular"><div>เฉลี่ยต่อปี</div><div class="gold">วันนี้</div><div class="green">ทดลอง</div>
 ${[
   ['ผลตอบแทน', 'r'],
   ['ความผันผวน', 'risk'],
   ['Sharpe', 'sharpe'],
 ]
   .map(([l, k]) => `<div>${l}</div><div>${fmt(base[k], k)}</div><div class="green">${fmt(p[k], k)}</div>`)
   .join('')}</div>
 <h3>สัดส่วนวันนี้ → ทดลอง</h3>${holdingBar(p.w)}
 ${symbols.map((s, k) => `<div class="weightDiff"><div>${holdingName(k)}<small>${baht(account.by[s].value)}</small></div><span>${weights[k].toFixed(2)}% → <b>${+p.w[k].toFixed(2)}%</b></span><span class="${delta[k] < 0 ? 'gold' : 'green'}">${Math.abs(delta[k]) < 0.005 ? '฿0.00' : signed(delta[k])}</span></div>`).join('')}
 <p class="dim">มูลค่าที่ต้องย้าย ${baht(sumValues(delta.map(Math.abs)) / 2)} ก่อนค่าธรรมเนียม</p>
 <button class="cta" onclick="sendOpt(1)">เทียบผลย้อนหลัง →</button><button onclick="sendOpt(2)">แก้สัดส่วนในพอร์ตทดลอง</button><small>การทดลองไม่เปลี่ยนรายการซื้อใน CSV</small>`
}
function sendOpt(j) {
  buyMode = false
  draft = roundAllocation(frontier[chosen].w)
  source = 'both'
  go(j)
}
function refreshOpt(slider) {
  const panel = byId('optChart')
  if (slider) {
    panel.querySelectorAll('svg').forEach((el, k) => (el.outerHTML = drawFrontier(k === 1)))
  } else panel.innerHTML = optPanel()
  byId('optValues').innerHTML = optSummary()
  document
    .querySelectorAll('[data-goal]')
    .forEach((b) => b.setAttribute('aria-pressed', b.dataset.goal === opt.goal))
}
function optimizer() {
  const title = '<h2>Portfolio Optimization</h2>',
    block = portfolioBlock()
  if (block) return title + block
  const h = recentHistory(),
    n = account.symbols.length
  const heading = `<div class="row between top">${title}<span class="tag">พอร์ตวันนี้ · ${n} สินทรัพย์ · ${model.fills.length} รายการซื้อ</span></div>${syncInfo()}`
  if (n < 2 || !h || h.changes.length < 20)
    return (
      heading +
      '<article><h2>สัดส่วนวันนี้</h2>' +
      currentHoldings() +
      '<p>' +
      (n < 2
        ? 'ต้องมีอย่างน้อย 2 สินทรัพย์เพื่อเปรียบเทียบสัดส่วน'
        : 'มีผลตอบแทนร่วมกัน ' +
          (h?.changes.length || 0) +
          ' วัน ต้องมีอย่างน้อย 20 วันเพื่อประมาณความเสี่ยง') +
      '</p><button onclick="buyMode=true;go(2)">จัดการรายการซื้อ</button></article>'
    )
  if (!frontier.length) solve()
  return `<div class="opt">${heading}
 <div class="row between tools"><div class="row">${[
   ['min', 'เสี่ยงต่ำสุด'],
   ['sharpe', 'Sharpe สูงสุด'],
   ['max', 'ผลตอบแทนสูงสุด'],
 ]
   .map(
     ([k, l]) =>
       `<button data-goal="${k}" aria-pressed="${opt.goal === k}" onclick="choose('${k}');refreshOpt()">${l}</button>`,
   )
   .join('')}</div>
 <label>เพดานต่อสินทรัพย์ <select onchange="opt.cap=+this.value;solve();refreshOpt()">${[
   40, 50, 60, 70, 80, 90, 100,
 ]
   .filter((v) => v * n >= 100)
   .map((v) => `<option value="${v}" ${v === opt.cap ? 'selected' : ''}>${v}%</option>`)
   .join('')}</select></label>
 <select aria-label="วิธีคำนวณ" onchange="opt.res=this.selectedIndex===1;solve();refreshOpt()"><option>Mean–Variance</option><option ${opt.res ? 'selected' : ''}>Resampled</option></select></div>
 <p class="periodNote">ประมาณจากราคาย้อนหลัง ${stamp(h.first)} – ${stamp(h.last)} · ${h.changes.length} ช่วงผลตอบแทน · THB · อัตราไร้ความเสี่ยงสมมติ ${opt.rf}% ต่อปี</p>
 <div class="optgrid"><article id="optChart">${optPanel()}</article><aside id="optValues" aria-live="polite">${optSummary()}</aside></div>
 <p class="note">เลือกจุดบนกราฟเพื่อทดลองเปลี่ยนสัดส่วน · จุดวันนี้ใช้สัดส่วนตามมูลค่าตลาดของหน้าแรก ไม่รวมเงินปันผลที่จ่ายออกมา · ตัวเลขรายปีเป็นค่าประมาณจากประวัติราคา ไม่ใช่กำไรขาดทุนตั้งแต่ซื้อ</p>
 <details><summary>ข้อมูลและวิธีคำนวณ</summary><p>ใช้ราคาปิดและค่าเงินชุดเดียวกับหน้าแรก ย้อนหลังสูงสุด 1 ปี รวมปันผลขั้นต้นในผลตอบแทนวันที่ขึ้น XD ใช้เฉพาะวันที่มีราคาของทุกตัว ประมาณค่าเฉลี่ยเลขคณิตและความแปรปรวนร่วมจากผลตอบแทนรายวัน คูณด้วย ${h.annual} เพื่อแสดงเป็นรายปี</p>
 <p>Sharpe ใช้อัตราไร้ความเสี่ยงสมมติ ${opt.rf}% ต่อปี แสดงขีดเมื่อไม่มีความผันผวน พอร์ตทดลองลงทุนเต็ม 100% ไม่ขายชอร์ต ${n <= 3 ? 'ลองสัดส่วนทีละ 1 จุดเปอร์เซ็นต์' : 'ใช้ชุดตัวอย่างสัดส่วนและหาค่าประมาณด้วยวิธี projected gradient'} รวมสัดส่วนปัจจุบันหากอยู่ในเพดาน เกณฑ์สูงสุดและต่ำสุดใช้เฉพาะชุดที่แสดง</p>
 <p>Resampled สุ่มวันจากประวัติร่วมแบบใส่คืน 64 รอบเพื่อประมาณค่าเฉลี่ยใหม่ คงความแปรปรวนร่วมเดิม แล้วเฉลี่ยสัดส่วนในแต่ละระดับความเสี่ยง ผลจำลองไม่รับประกันผลในอนาคต</p></details></div>`
}
