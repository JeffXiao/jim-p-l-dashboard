# P&L Dashboard

Paper swing trading dashboard for Jeff and Jim.

## Files (UI / Logic / Data separated)
- `index.html` — page structure only; loads the files below
- `style.css` — all styling
- `data.js` — DATA ONLY: transaction log, holdings, watchlist, performance points, index series, strategy notes (`PL_DATA`). Edit this file to update the dashboard.
- `logic.js` — LOGIC ONLY: pure calculations over `PL_DATA` (`PL_LOGIC`), no DOM
- `ui.js` — UI ONLY: rendering and event wiring, no account data
- `transaction.xml` — historic transaction record (all buys/sells with date/time/price/shares/reason). The dashboard loads `data.js` at runtime; `transaction.xml` is the record mirror — keep the two in sync when logging a trade.

## Run locally
Serve the folder (script files need http, not file:// in some browsers):
`python3 -m http.server` then open http://localhost:8000/

## Debug
No build step. Check browser console for errors.

Tabs: Assets, Performance (Rate of return), Orders, Watchlist, History, Strategy.

Live site: https://jeffxiao.github.io/jim-p-l-dashboard/
