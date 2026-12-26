from datetime import date
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest

from demo import prices
from server import Ledger, validate


class DemoTests(unittest.TestCase):
    def test_demo_and_live_never_share_files(self):
        with TemporaryDirectory() as tmp:
            demo = Ledger(Path(tmp), True)
            live = Ledger(Path(tmp), False)
            sample = demo.read()
            self.assertEqual(len(sample['rows']), 4)
            self.assertEqual(live.read()['rows'], [])
            self.assertNotEqual(demo.file, live.file)
            changed = demo.store(sample['rows'][:1])
            self.assertNotEqual(changed['version'], sample['version'])
            self.assertEqual(live.read()['rows'], [])
            with self.assertRaises(ValueError):
                validate(sample['rows'] * 2)

    def test_identical_prices_across_lookback_windows(self):
        day = date(2025, 4, 1)
        for ticker in ['SPY', 'TLT', 'IEF', 'GLD', 'BCI', 'URTH', 'FX']:
            short = prices(ticker, '2y', day)
            long = prices(ticker, '5y', day)
            self.assertTrue(short['demo'])
            self.assertGreater(len(short['close']), 500)
            for d, v in short['close'].items():
                self.assertGreater(v, 0)
                self.assertEqual(v, long['close'][d])
