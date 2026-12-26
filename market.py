import json,time,math,threading,os
from pathlib import Path
from urllib.request import Request,urlopen
from datetime import datetime,timezone,timedelta
from zoneinfo import ZoneInfo
ROOT=Path(__file__).resolve().parent
DATA=ROOT/'data'
CACHE=DATA/'live'/'prices'
symbols='JEPQ SGOV GLD NVDA AAPL GOOGL MSFT AMZN META TSLA AMD BRK.B IBM SPY VOO QQQ QQQM VTI VT VXUS SCHD JEPI TLT BND IEF IAU BTC ETH URTH BCI'.split()
aliases={'BRK.B':'BRK-B','BTC':'BTC-USD','ETH':'ETH-USD','FX':'THB=X'}
locks={s:threading.Lock() for s in symbols+['FX']}
limit=threading.BoundedSemaphore(5)
def prices(symbol,period='2y'):
    CACHE.mkdir(exist_ok=True,parents=True)
    assert symbol in locks and period in ('2y','5y','10y','max')
    key=aliases.get(symbol,symbol)
    path=CACHE/f'{symbol}-{period}.json'
    with locks[symbol]:
        old=json.loads(path.read_text()) if path.exists() else None
        if old and time.time()-old['fetched']<3600:return old
        url=f'https://query1.finance.yahoo.com/v8/finance/chart/{key}?interval=1d&range={period}&events=div%2Csplits'
        try:
            with limit,urlopen(Request(url,headers={'User-Agent':'Mozilla/5.0'}),timeout=18) as res:
                obj=json.load(res)['chart']['result'][0]
            meta=obj['meta']
            if meta['symbol'].upper()!=key or meta['currency']!=('THB' if symbol=='FX' else 'USD'): raise ValueError('Currency or ticker mismatch')
            zone=ZoneInfo(meta['exchangeTimezoneName'])
            now=datetime.now(zone)
            def day(t):return datetime.fromtimestamp(t,zone).date().isoformat()
            output={}
            for t,c in zip(obj['timestamp'],obj['indicators']['quote'][0]['close']):
                date=day(t)
                if not c or not math.isfinite(c) or c<=0:continue
                if date>now.date().isoformat():continue
                if date==now.date().isoformat() and (symbol in ('BTC','ETH','FX') or now.hour<17):continue
                output[date]=round(c,7)
            if not output: raise ValueError('No prices')
            div={}
            for d in obj.get('events',{}).get('dividends',{}).values():
                date=day(d['date'])
                if date in output:div[date]=div.get(date,0)+d['amount']
            data=dict(close=output,div=div,fetched=int(time.time()),symbol=key,zone=str(zone))
            tmp=path.with_suffix('.tmp')
            tmp.write_text(json.dumps(data,allow_nan=False))
            os.replace(tmp,path)
            return data
        except Exception as exc:
            print(symbol,repr(exc),flush=True)
            if old:return dict(old,stale=True)
            raise
