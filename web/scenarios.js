function valid() {
  return (
    draft.length === account?.symbols.length &&
    draft.every((x) => Number.isFinite(x) && x >= 0 && x <= 100) &&
    Math.abs(sumValues(draft) - 100) < 1e-6
  )
}
function weightPlan() {
  const block = portfolioBlock()
  if (block) return block
  return `<h2>ปรับสัดส่วนทดลอง</h2>${syncInfo()}<div class="grid"><article><h2>สำเนาสำหรับทดลอง</h2>${account.symbols.map((n, k) => `<label class="row between line">${holdingName(k)}<span>เดิม ${account.weights[k].toFixed(2)}%　<input type="number" min="0" max="100" step="any" value="${draft[k] ?? ''}" oninput="draft[${k}]=this.valueAsNumber;update()"> %</span></label>`).join('')}<div id="sum" aria-live="polite"></div><br><div class="row"><button onclick="draft=roundAllocation(account.weights);go(2)">คืนค่าเดิม</button><button id="test" class="cta" onclick="source='both';go(1)">เทียบผลย้อนหลัง →</button></div></article><aside><h2>พอร์ตวันนี้</h2>${currentHoldings()}<br><small>ปรับสัดส่วนสำเนาให้รวมกันได้ 100% พอร์ตวันนี้ยังคงเดิม</small></aside></div>`
}
function update() {
  if (!byId('test')) return
  const s = sumValues(draft)
  byId('test').disabled = !valid()
  byId('sum').innerHTML = valid()
    ? holdingBar(draft) +
      draft
        .map(
          (x, k) =>
            account.symbols[k] +
            '　' +
            baht((x * account.total) / 100) +
            '　(' +
            signed(((x - account.weights[k]) * account.total) / 100) +
            ')',
        )
        .join('<br>')
    : '<p>รวม ' + (isFinite(s) ? +s.toFixed(3) : '—') + '% · กรอก 0–100 ให้รวมได้ 100%</p>'
}
async function setYears(years) {
  const a = account,
    id = ++historyRequest
  historyError = ''
  historyYears = years
  historyLoading = years > 1 && !a.longHistory
  if (historyLoading) {
    renderLive()
    try {
      const quotes = {}
      await Promise.all(
        ['FX', ...a.symbols].map(async (s) => {
          const path = '/price/' + s + '/5y'
          if (!cacheQuotes.has(path)) cacheQuotes.set(path, request(path))
          try {
            quotes[s] = await cacheQuotes.get(path)
          } catch (e) {
            cacheQuotes.delete(path)
            throw e
          }
        }),
      )
      if (account !== a || id !== historyRequest) return
      a.longHistory = quotes
    } catch {
      if (account !== a || id !== historyRequest) return
      historyError = 'โหลดประวัติระยะยาวไม่ได้ ลองเลือกช่วง 1 ปี'
    }
  }
  historyLoading = false
  if (i === 1) renderLive()
}
// Annual rebalance with dividends held in baht cash until the next rebalance.
function scenarioValue(w, h, total) {
  const rows = h.rows
  let anchor = rows[0],
    basis = total,
    value = total
  for (const row of rows.slice(1)) {
    value =
      basis *
      sumValues(
        account.symbols.map((s, k) => {
          const v = row.by[s],
            u = anchor.by[s]
          return ((w[k] / 100) * (v.value + v.income - u.income)) / u.value
        }),
      )
    if (row.d.slice(0, 4) !== anchor.d.slice(0, 4)) {
      anchor = row
      basis = value
    }
  }
  return value
}
function past() {
  const block = portfolioBlock()
  if (block) return '<h2>ลองย้อนหลัง</h2>' + block
  const both = source === 'both' && valid(),
    { total, weights, symbols } = account
  const heading = `<div class="row between"><h2>ลองย้อนหลังด้วยสัดส่วนวันนี้</h2><select aria-label="ช่วงจำลอง" onchange="setYears(+this.value)">${[1, 2, 3].map((n) => '<option value="' + n + '" ' + (historyYears === n ? 'selected' : '') + '>' + n + ' ปี</option>').join('')}</select></div>${syncInfo()}`
  if (historyLoading || historyError)
    return heading + '<article role="status">' + (historyError || 'กำลังโหลดราคาย้อนหลัง…') + '</article>'
  const h = historyYears === 1 ? recentHistory() : commonHistory(account, historyYears, account.longHistory)
  if (!h) return heading + '<article>ข้อมูลราคาที่ตรงกันไม่เพียงพอ</article>'
  const calc = (w) => scenarioValue(w, h, total)
  const card = (title, w) =>
    `<article><h2>${title}</h2>${holdingBar(w)}${w.map((x, k) => symbols[k] + ' ' + x.toFixed(2) + '%').join(' · ')}<br><br><small>มูลค่าปลายงวดจำลอง</small><h1>${baht(calc(w))}</h1>ผลสะสม ${pct(100 * (calc(w) / total - 1))}</article>`
  return (
    heading +
    `<p>เริ่มจำลองด้วยเงิน ${baht(total)} · ${stamp(h.first)} – ${stamp(h.last)} ${h.short ? '· ใช้ประวัติเท่าที่มีร่วมกัน' : ''}</p>
 <div class="options">${card('ใช้สัดส่วนวันนี้', weights)}${both ? card('ใช้สัดส่วนทดลอง', draft) : '<aside><h2>เปรียบเทียบสัดส่วน</h2><button onclick="go(4)">Portfolio Optimization →</button></aside>'}</div><br>
 ${both ? '<p>ส่วนต่างเทียบกับสัดส่วนวันนี้　<b>' + signed(calc(draft) - calc(weights)) + '</b></p>' : ''}
 <button onclick="buyMode=false;go(2)">แก้สัดส่วน</button> <button onclick="go(0)">กลับพอร์ตวันนี้</button>
 <p class="note">จำลองย้อนหลังด้วยสัดส่วนที่เลือกวันนี้ ราคาปิดเป็นเงินบาท เก็บปันผลขั้นต้นเป็นเงินสด ปรับสัดส่วนที่ราคาปิดวันแรกที่มีราคาร่วมกันในแต่ละปี ไม่มีเงินเข้าออก ค่าธรรมเนียมหรือภาษี ผลอาจมีอคติจากการเลือกสัดส่วนด้วยข้อมูลในช่วงที่ทดสอบ</p>`
  )
}
