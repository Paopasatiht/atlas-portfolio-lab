const opt = { cap: 80, rf: 2, res: false, goal: 'sharpe' }
let frontier = [],
  dots = [],
  chosen,
  base
function evaluateWeights(w) {
  const r = dotProduct(w, opt.mu) / 100
  const risk =
    Math.sqrt(
      Math.max(
        0,
        dotProduct(
          w,
          opt.cov.map((row) => dotProduct(row, w)),
        ),
      ),
    ) / 100
  return { w, r, risk, sharpe: risk > 1e-9 ? (r - opt.rf) / risk : null }
}
function efficient(list) {
  let best = -Infinity
  return list
    .sort((a, b) => a.risk - b.risk || b.r - a.r)
    .filter((p) => {
      if (p.r <= best + 1e-8) return false
      best = p.r
      return true
    })
}
function seeded(seed) {
  return () => (seed = (seed * 16807) % 2147483647) / 2147483647
}
function simulateMeans() {
  const random = seeded(237),
    h = recentHistory()
  const sums = Array.from({ length: 101 }, () => opt.mu.map(() => 0))
  const min = dots[0].risk,
    max = dots.at(-1).risk
  for (let trial = 0; trial < 64; trial++) {
    const m = opt.mu.map(() => 0)
    for (let i = 0; i < h.changes.length; i++) {
      const row = h.changes[Math.floor(random() * h.changes.length)]
      for (let k = 0; k < m.length; k++) m[k] += row[k]
    }
    let pos = 0,
      best = -Infinity,
      w
    for (let n = 0; n <= 100; n++) {
      while (pos < dots.length && dots[pos].risk <= min + ((max - min) * n) / 100 + 1e-8) {
        const p = dots[pos++],
          r = dotProduct(p.w, m)
        if (r > best) {
          best = r
          w = p.w
        }
      }
      w.forEach((v, k) => (sums[n][k] += v / 64))
    }
  }
  return efficient(sums.map((row) => evaluateWeights(roundAllocation(row))))
}
function roundAllocation(row) {
  const units = row.map((x) => Math.round(x * 1e8) / 1e6),
    rounded = units.map(Math.floor)
  const order = units.map((_, k) => k).sort((a, b) => units[b] - rounded[b] - (units[a] - rounded[a]))
  const remaining = 10000 - sumValues(rounded)
  for (let j = 0; j < remaining; j++) rounded[order[j]]++
  return rounded.map((v) => v / 100)
}
function candidateWeights(n, cap) {
  const list = []
  if (n * cap < 100) throw Error('infeasible cap')
  if (n <= 3) {
    for (let a = 0; a <= cap; a++) {
      if (n === 2) {
        if (100 - a <= cap) list.push([a, 100 - a])
        continue
      }
      for (let b = Math.max(0, 100 - cap - a); b <= Math.min(cap, 100 - a); b++)
        list.push([a, b, 100 - a - b])
    }
    return list
  }
  // Bounded sampling for larger universes. Include corners and projected
  // mean-variance solutions so sparse allocations remain attainable.
  const random = seeded(401),
    keys = Array.from({ length: n }, (_, i) => i)
  const project = (v) => {
    let low = Math.min(...v) - cap,
      high = Math.max(...v)
    for (let j = 0; j < 44; j++) {
      const mid = (low + high) / 2
      let sum = 0
      for (const x of v) sum += Math.min(cap, Math.max(0, x - mid))
      if (sum > 100) low = mid
      else high = mid
    }
    return v.map((x) => Math.min(cap, Math.max(0, x - high)))
  }
  list.push(roundAllocation(keys.map(() => 100 / n)))
  const corner = (order) => {
    let rem = 100,
      w = keys.map(() => 0)
    for (const k of order) {
      w[k] = Math.min(cap, rem)
      rem -= w[k]
    }
    list.push(w)
  }
  corner([...keys].sort((a, b) => opt.mu[b] - opt.mu[a]))
  for (let j = 0; j < 2400; j++) {
    const raw = keys.map(() => -Math.log(random())),
      total = sumValues(raw)
    if (j % 4 === 0) corner([...keys].sort((a, b) => raw[b] - raw[a]))
    else list.push(roundAllocation(project(raw.map((x) => (100 * x) / total))))
  }
  const scale = Math.max(1, ...opt.cov.map((row) => sumValues(row.map(Math.abs))))
  const retScale = Math.max(1, ...opt.mu.map(Math.abs))
  let w = keys.map(() => 100 / n)
  for (let j = 0; j <= 80; j++) {
    const bias = j ? 10 ** (-3 + j / 16) : 0
    for (let t = 0; t < 60; t++) {
      const next = project(
        w.map((v, k) => v - dotProduct(opt.cov[k], w) / scale + (100 * bias * opt.mu[k]) / retScale),
      )
      const stop = next.every((v, k) => Math.abs(v - w[k]) < 1e-6)
      w = next
      if (stop) break
    }
    list.push(roundAllocation(w))
  }
  return list
}
function solve() {
  Object.assign(opt, moments(recentHistory()))
  const w = account.weights
  if (w.length * opt.cap < 100) opt.cap = 80
  base = evaluateWeights(w)
  const pool = candidateWeights(w.length, opt.cap)
  if (w.every((x) => x <= opt.cap)) pool.push(w.slice())
  dots = pool.map(evaluateWeights)
  frontier = efficient(dots)
  if (opt.res) frontier = simulateMeans()
  choose(opt.goal === 'custom' ? 'sharpe' : opt.goal)
}
function choose(goal) {
  opt.goal = goal
  chosen =
    goal === 'min'
      ? 0
      : goal === 'max'
        ? frontier.length - 1
        : frontier.reduce(
            (best, p, k) => ((p.sharpe ?? -Infinity) > (frontier[best].sharpe ?? -Infinity) ? k : best),
            0,
          )
}
