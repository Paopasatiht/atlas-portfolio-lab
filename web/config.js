// Stable route IDs used by inline event handlers across the five views.
const routes = [
  [0, 'พอร์ตวันนี้', 'portfolio'],
  [4, 'Portfolio Optimization', 'optimization'],
  [5, 'Backtesting', 'backtesting'],
  [1, 'เทียบสัดส่วน', 'compare'],
  [2, 'จัดสินทรัพย์', 'assets'],
]
const colors = ['#72baff', '#c099ff', '#ffbe68']
const money = (n) => '฿' + Math.round(n).toLocaleString('en-US')
const pct = (n) => (n > 0 ? '+' : '') + n.toFixed(2) + '%'
let i = 0,
  draft = [],
  source = 'now',
  demo = true
