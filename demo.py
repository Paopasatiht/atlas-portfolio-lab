"""Synthetic data only. Calendar days share the same price across requested ranges."""
from datetime import date, timedelta
from functools import lru_cache
import math
import random


@lru_cache(maxsize=64)
def series(symbol, today):
    day = date(2010, 1, 1)
    common = random.Random(17)
    noise = random.Random(symbol)
    price = 32.0 if symbol == 'FX' else noise.uniform(35, 175)
    bond = symbol in {'TLT', 'IEF', 'SGOV', 'BND'}
    metal = symbol in {'GLD', 'IAU', 'BCI'}
    crypto = symbol in {'BTC', 'ETH'}
    closes, dividends = {}, {}
    last_month = None
    while day <= today:
        if day.weekday() < 5 or crypto:
            key = day.isoformat()
            if symbol == 'FX':
                price = 32 + 1.5 * math.sin(day.toordinal() / 140) + noise.gauss(0, .05)
            else:
                market = common.gauss(0, .006)
                beta = -.2 if bond else .08 if metal else .9
                shock = noise.gauss(0, .003 if bond else .024 if crypto else .008)
                price *= math.exp(.00012 + beta * market + shock)
                if not (metal or crypto) and day.month != last_month and day.month % 3 == 0:
                    payout = round(price * (.008 if bond else .004), 5)
                    dividends[key] = payout
                    price -= payout
            closes[key] = round(price, 6)
            last_month = day.month
        day += timedelta(days=1)
    return closes, dividends


def prices(symbol, period, today):
    closes, dividends = series(symbol, today)
    years = {'2y': 2, '5y': 5, '10y': 10, 'max': 100}[period]
    start = (today - timedelta(days=366 * years)).isoformat()
    return dict(symbol=symbol, demo=True,
                close={d: v for d, v in closes.items() if d >= start},
                div={d: v for d, v in dividends.items() if d >= start})
