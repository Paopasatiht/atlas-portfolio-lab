"""Run a single-user local dashboard with a versioned CSV ledger."""
import argparse
import csv
import hashlib
import io
import json
import math
import os
import re
import shutil
import threading
from datetime import datetime, date, timedelta, timezone
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit

import demo
import market

ROOT = Path(__file__).resolve().parent
FIELDS = ('purchase_id', 'ticker', 'purchase_date', 'cost_thb', 'units')
TYPES = {'.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript'}
BANGKOK = timezone(timedelta(hours=7))


def today():
    return datetime.now(BANGKOK).date()


def validate(rows):
    if not isinstance(rows, list):
        raise ValueError('Expected a list')
    seen = set()
    for row in rows:
        uid = row['uid']
        if not re.fullmatch('[a-f0-9-]{36}', uid) or uid in seen:
            raise ValueError('Invalid or duplicate purchase ID')
        seen.add(uid)
        if row['ticker'] not in market.symbols:
            raise ValueError('Unsupported ticker')
        d = date.fromisoformat(row['date'])
        if not (date(1900, 1, 1) <= d <= today()) or row['date'] != d.isoformat():
            raise ValueError('Invalid date')
        for n in (row['amount'], row['units'] if row.get('units') is not None else 1):
            if type(n) not in (int, float) or not 0 < n <= 1e12 or not math.isfinite(n):
                raise ValueError('Invalid amount or units')
    return rows


class Ledger:
    def __init__(self, folder, simulated):
        self.demo = simulated
        self.lock = threading.Lock()
        self.file = folder / ('demo' if simulated else 'live') / 'purchases.csv'
        self.file.parent.mkdir(parents=True, exist_ok=True)
        if not self.file.exists():
            if simulated:
                shutil.copyfile(ROOT / 'examples' / 'demo.csv', self.file)
            else:
                self.store([])

    def read(self):
        raw = self.file.read_bytes()
        reader = csv.DictReader(io.StringIO(raw.decode('utf-8-sig')))
        if reader.fieldnames != list(FIELDS):
            raise ValueError('Unexpected CSV header')
        rows = [dict(uid=r['purchase_id'], ticker=r['ticker'], date=r['purchase_date'],
                     amount=float(r['cost_thb']), units=float(r['units']) if r['units'] else None)
                for r in reader]
        return dict(rows=validate(rows), version=hashlib.sha256(raw).hexdigest(), demo=self.demo)

    def store(self, rows):
        validate(rows)
        tmp = self.file.with_suffix('.tmp')
        with tmp.open('w', encoding='utf-8', newline='') as f:
            writer = csv.writer(f)
            writer.writerow(FIELDS)
            for r in rows:
                writer.writerow([r['uid'], r['ticker'], r['date'], r['amount'], r.get('units')])
            f.flush()
            os.fsync(f.fileno())
        os.replace(tmp, self.file)
        return self.read()


class Handler(BaseHTTPRequestHandler):
    def allowed(self):
        host = '127.0.0.1:' + str(self.server.server_port)
        return (self.headers.get('Host') == host and
                self.headers.get('Origin', 'http://' + host) == 'http://' + host)

    def send(self, payload, status=200, mime='application/json'):
        if not isinstance(payload, bytes):
            payload = json.dumps(payload, allow_nan=False).encode()
        self.send_response(status)
        self.send_header('Content-Type', mime + '; charset=utf-8')
        self.send_header('Cache-Control', 'no-store')
        self.send_header('X-Content-Type-Options', 'nosniff')
        self.send_header('Content-Length', str(len(payload)))
        self.end_headers()
        self.wfile.write(payload)

    def do_GET(self):
        if not self.allowed():
            return self.send({}, 403)
        path = urlsplit(self.path).path
        ledger = self.server.ledger
        if path == '/ledger':
            try:
                with ledger.lock:
                    return self.send(ledger.read())
            except (OSError, KeyError, ValueError, TypeError):
                return self.send({}, 422)
        m = re.fullmatch(r'/price/([A-Z.]+)/(2y|5y|10y|max)', path)
        if m and m[1] in market.locks:
            try:
                data = (demo.prices(m[1], m[2], today()) if ledger.demo
                        else market.prices(m[1], m[2]))
                return self.send(data)
            except Exception:
                return self.send({}, 502)
        name = 'index.html' if path == '/' else path[1:]
        if re.fullmatch(r'[a-z-]+\.(html|css|js)', name):
            asset = ROOT / 'web' / name
            if asset.is_file() and not asset.is_symlink():
                return self.send(asset.read_bytes(), mime=TYPES[asset.suffix])
        self.send({}, 404)

    def do_POST(self):
        if not self.allowed() or self.path != '/ledger' or self.headers.get_content_type() != 'application/json':
            return self.send({}, 403)
        ledger = self.server.ledger
        try:
            size = int(self.headers['Content-Length'])
            if not 0 < size <= 2_000_000:
                return self.send({}, 413)
            data = json.loads(self.rfile.read(size))
            with ledger.lock:
                if data['demo'] is not ledger.demo:
                    return self.send({}, 412)
                if data['version'] != ledger.read()['version']:
                    return self.send({}, 409)
                return self.send(ledger.store(data['rows']))
        except (ValueError, KeyError, TypeError, OverflowError, OSError):
            self.send({}, 422)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--live', action='store_true', help='Use separate local holdings and remote Yahoo Finance quotes')
    parser.add_argument('--port', type=int)
    args = parser.parse_args()
    port = args.port or (8791 if args.live else 8790)
    with ThreadingHTTPServer(('127.0.0.1', port), Handler) as http:
        http.ledger = Ledger(ROOT / 'data', not args.live)
        print(f'Atlas {"LIVE" if args.live else "DEMO"}   http://127.0.0.1:{port}/', flush=True)
        http.serve_forever()
