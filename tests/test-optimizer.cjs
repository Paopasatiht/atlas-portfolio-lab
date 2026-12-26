const assert = require('node:assert/strict'),
  fs = require('fs')
const code = ['pricing', 'portfolio-state', 'solver', 'optimize', 'scenarios']
  .map((n) => fs.readFileSync(__dirname + '/../web/' + n + '.js', 'utf8'))
  .join('\n')
new Function(
  'assert',
  code +
    `
let model,draft,source,lots=[],cached=false,cutoff='2022-12-24'
const ink=s=>'green',stamp=d=>d,baht=x=>'B'+x.toFixed(2),pct=x=>x.toFixed(2)+'%',signed=baht,tone=()=>'green',pendingRows=()=>'missing'
const symbols=['AAA','BBB','CCC','DDD','EEE']
const quote=fn=>({close:Object.fromEntries(Array.from({length:80},(_,j)=>[new Date(Date.UTC(2022,8,1+j)).toISOString().slice(0,10),fn(j)]))})
const prices=Object.fromEntries(symbols.map((s,k)=>[s,quote(j=>100+Math.sin(j*(k+1))+.01*j*k)]))
prices.FX=quote(()=>30)
function test(n){
 lots=symbols.slice(0,n).map((ticker,k)=>({ticker,date:'2022-09-01',amount:1000*(k+1)}))
 lots.push({...lots[0]})
 model=valueLedger(lots,prices);adoptSnapshot(prices)
 const html=optimizer()
 assert.equal(account.symbols.length,n)
 assert.equal(account.total,model.latest.by.Portfolio.value)
 assert.ok(!html.includes('NaN')&&!html.includes('GLD'))
 if(n===1){assert.ok(!html.includes('Efficient Frontier'));return}
 assert.deepEqual(base.w,model.symbols.map(s=>100*model.latest.by[s].value/account.total))
 for(const res of [true,false]){
  opt.res=res;solve()
  assert.ok(frontier.length)
  for(const p of frontier){
   assert.ok(Math.abs(sumValues(p.w)-100)<1e-7)
   assert.ok(p.w.every(v=>v>=0&&v<=opt.cap))
   assert.ok(Number.isFinite(p.risk)&&Number.isFinite(p.r))
  }
  draft=roundAllocation(frontier[chosen].w);source='both'
  assert.ok(valid())
  for(const view of [past(),weightPlan(),optSummary()]){
   assert.ok(!view.includes('NaN')&&!view.includes('GLD'))
   assert.ok(symbols.slice(0,n).every(s=>view.includes(s)))
  }
 }
}
for(const n of [3,1,2,5,4,3])test(n)
opt.cap=40;test(3);test(2)
model=valueLedger(lots,{FX:prices.FX});adoptSnapshot({})
assert.ok(optimizer().includes('missing'))
lots=[];assert.ok(optimizer().includes('ยังไม่มีรายการซื้อ'))
console.log('Snapshot, asset counts, repeated lots, caps, resampling, scenarios and missing prices passed')
`,
)(assert)
