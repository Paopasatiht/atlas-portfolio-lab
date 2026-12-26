# Atlas architecture

## Runtime

Run the repository root with Python. The HTTP server listens on IPv4 loopback. It serves individual scripts and CSS directly from `web/`. The order of classic scripts in `web/index.html` matters. All share one global lexical scope. Top-level declarations must be unique. There is no bundler, build artifact, hosted database or broker connection.

| Area | Files | Responsibility |
| --- | --- | --- |
| Runtime | `server.py` | Serve frontend, validate purchases, atomically replace CSV under a write lock, reject stale writes |
| Prices | `demo.py`, `market.py` | Seeded simulation or Yahoo chart data, split-adjusted USD close, distributions and USD/THB |
| Navigation | `web/config.js`, `web/app.js` | Route IDs, hash links, view initialization |
| Data flow | `web/ledger.js`, `web/purchases.js` | Fetch, save queue, cross-tab notifications, polling, ticker catalog and lot editing |
| Valuation | `web/pricing.js` | Price each purchase, aggregate quantities, cash distributions, flows and TWR |
| Dashboard | `web/live.js`, `web/atlas.css` | SVG lines, entry dates, time windows, allocation and holdings table |
| Scenarios | `web/portfolio-state.js`, `web/scenarios.js` | Shared market-value snapshot, common quote dates and hypothetical allocations |
| Optimization | `web/solver.js`, `web/optimize.js` | Sample covariance, constrained allocation search, resampling and frontier charts |
| Strategy lab | `web/weather-engine.js`, `web/weather.js` | Dated deposits, recurring contributions, rebalancing, performance series and controls |

## Contract

- GET `/ledger` returns `{demo, version, rows}`. Each row contains `uid, ticker, date, amount, units`. Amount is THB, units may be null. The version is the hash of the CSV bytes.
- POST `/ledger` accepts that same JSON envelope with a complete updated list. HTTP 409 means another tab changed the ledger. HTTP 412 means the data mode changed. Reload before retrying. HTTP 422 means the input is invalid.
- GET `/price/{symbol}/{period}` supports the allowlist in `market.py` and periods `2y`, `5y`, `10y`, `max`. Keys in `close` and `div` are ISO calendar dates. FX is THB per USD. Use split-adjusted close plus cash distributions to avoid double counting dividends.
- The browser values lots with `valueLedger`. Its points contain `by.Portfolio` and individual symbol snapshots. The chart starts on the first valuation in the selected range. A later purchase has no exposure before its fill. The optimizer uses current securities market value, excluding dividend cash. The strategy comparison includes cash on both sides and requires matching flows and dates.
- A stale asynchronous response must never supersede a newer edit. Keep the epoch and version checks in the ledger. Backtest state is transient and separate from actual lots.

## Extension patterns

For a new allocation strategy, parameterize the basket passed to the engine and derive the legend, symbols to fetch and table rows from that basket. The existing All Weather engine calculates one-unit valuations for each fund and then buys fractions at each common close. Credit cash to old units before applying contributions. Test dates without quotes and rebalance days that coincide with deposits.

For a new symbol, update the market allowlist and the instrument list in purchases together. Include provider aliases where needed. Verify its trading calendar, price currency and split treatment. The current model assumes USD instruments. Thai funds quoted in THB need separate currency handling.
