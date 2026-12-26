# Working on Atlas Portfolio Lab

Read README.md and ARCHITECTURE.md first. Product copy is Thai. Technical identifiers and documentation may be English.

- Start locally with `python3 server.py`. Demo uses synthetic inputs and requires no external API. Avoid live mode unless the user requests market data.
- Run the four test commands in README.md. For UI changes, verify the affected page in a browser, including a narrow viewport. Use a disposable demo ledger for editing tests.
- Keep the dashboard, editable lots and optimizer on the same valuation snapshot. Separate proposed weights and simulated deposits from the saved ledger.
- Preserve the accounting units. Dates are ISO calendar dates, amounts are THB, allocation weights in the UI are percentages, and daily changes used to compute moments are decimal fractions.
- Test purchases on the same date, staggered starts, missing quotes, dividends and cash flows when changing calculations. State any assumptions that affect results.
- Do not commit personal holdings, market data caches, credentials, screenshots or local paths. Only examples/demo.csv contains tracked synthetic holdings. Inspect staged changes before publishing.
- Keep changes focused. No build step is required. If a route or file changes, update the script order and architecture notes.
