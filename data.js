/* data.js — The transaction log and all account data.

   HOW TO UPDATE (edit this section only):
   - Log a BUY: append an entry to transactionLog.holdings:
       { ticker:"XYZ", boughtLabel:"Mon, Jan 4, 2027 · ~10:00 AM ET",
         boughtSort:"2027-01-04T10:00", shares:100, buyPrice:50.00,
         markPrice:50.00, stop:45.00, target:55.00, why:"Reason." }
     boughtSort is an ISO-like ET timestamp used only for sorting;
     boughtLabel is what the reader sees. Buys are at market price,
     so there are no pending orders.
   - Log a SELL: move the holding's entry from holdings to
     transactionLog.closed and add soldLabel, soldSort, sellPrice,
     sellWhy (keep the buy fields, stop, target, why). Its BUY and
     SELL orders then both appear in Orders/History automatically.
   - Each check: update markPrice on every holding, account.mark*
     labels and statusNote, and prepend the new check write-up to
     strategy.checks (newest first).
   - Each trading day: append ONE point to performance.points (the
     day's close, or the latest mark while the day is open — never
     intraday duplicates) and ONE matching close to each
     performance.indexSeries[].closes (same index = same day; every
     index starts at 0.00% on the first point's day).
   - Watchlist: replace the single watchlist object (latest day only).
   - Cash sweep: a holding with cashEquivalent:true (SGOV) is parked
     idle cash — not counted toward maxPositions, no stop/target.
   ===================================================================== */
var PL_DATA = {
  account: {
    markPill: "Dec 30, 2026 · close",
    markLabel: "Wed, Dec 30, 2026 close",
    markDetail: "4:00 PM ET close",
    statusNote: "hold legacy NU/OWL/BTG, no trades"
  },

  /* Transaction log: capital, open holdings (with latest marks),
     and closed trades. Assets, Orders, and History all derive
     from this one log. */
  transactionLog: {
    capital: 100000,
    maxPositions: 5,
    holdings: [
      {
        ticker: "NU",
        boughtLabel: "Mon, Dec 21, 2026 · ~1:50 PM ET",
        boughtSort: "2026-12-21T13:50",
        shares: 1500, buyPrice: 12.98, markPrice: 12.81, stop: 12.20, target: 14.02,
        why: "Reclaimed its 50-day SMA ($12.89) and was up on the day."
      },
      {
        ticker: "OWL",
        boughtLabel: "Mon, Dec 21, 2026 · ~1:50 PM ET",
        boughtSort: "2026-12-21T13:50",
        shares: 2100, buyPrice: 9.355, markPrice: 9.27, stop: 8.71, target: 10.21,
        why: "Bouncing toward its 50-day SMA ($9.43), up about 2% on the day."
      },
      {
        ticker: "BTG",
        boughtLabel: "Mon, Dec 21, 2026 · ~1:50 PM ET",
        boughtSort: "2026-12-21T13:50",
        shares: 4000, buyPrice: 4.87, markPrice: 4.68, stop: 4.55, target: 5.29,
        why: "Just below its 50-day SMA ($4.92), with gold-miner strength."
      },
      {
        // Cash sweep (Jeff, Dec 26, 2026): idle paper cash parked
        // in SGOV from Mon, Dec 28, 2026. Cash-equivalent holding:
        // NOT counted toward maxPositions (5 stock positions), no
        // stop/target, marked to market like every holding. Sell
        // whole SGOV shares first when a stock buy needs cash;
        // sweep idle cash above $1,000 (sale proceeds or SGOV
        // distributions, recorded as cash income when paid) into
        // whole SGOV shares at the next check. SGOV
        // gains/distributions count in account P&L, stated
        // separately from stock realized/unrealized P&L.
        ticker: "SGOV",
        cashEquivalent: true,
        boughtLabel: "Mon, Dec 28, 2026 · ~9:42 AM ET",
        boughtSort: "2026-12-28T09:42",
        shares: 412, buyPrice: 100.3737, markPrice: 100.40, stop: null, target: null,
        why: "Idle-cash sweep into SGOV (iShares 0-3 Month Treasury Bond ETF) per Jeff's Dec 26, 2026 instruction. Cash-equivalent holding: not counted toward the max 5 stock positions, no stop/target; residual cash $50.54."
      }
    ],
    closed: [
      // Example shape for a finished trade (both its BUY and SELL
      // orders then appear in Order History):
      // { ticker:"NU", boughtLabel:"Mon, Dec 21, 2026 · ~1:50 PM ET",
      //   boughtSort:"2026-12-21T13:50",
      //   soldLabel:"Wed, Dec 23, 2026 · 10:15 AM ET",
      //   soldSort:"2026-12-23T10:15", shares:1500,
      //   buyPrice:12.98, sellPrice:13.50, stop:12.20, target:14.02,
      //   why:"Reclaimed its 50-day SMA.", sellWhy:"Hit target." }
    ]
  },

  /* Daily watchlist, latest trading day only. metaHtml is the
     screening-details text in the heading hoverover. Criteria every
     day: ATR% 4-5% (ATR(14)/Close), Average Volume > 500,000,
     SMA50 above price by 0-10%; sorted by Average Volume, Top 5. */
  watchlist: {
    datePill: "Dec 31, 2026",
    dateLabel: "Thursday, December 31, 2026",
    closeLabel: "December 30, 2026 close",
    source: "StockAnalysis.com",
    passed: 115,
    metaHtml: 'Screened <strong>Thursday, Dec 31, 2026</strong>, about 8:00 AM ET, on StockAnalysis.com screener &middot; Data date: Wed Dec 30, 2026 close.<br>' +
      '<strong>115</strong> stocks passed all three criteria (5,551 stocks total; 973 passed volume + 50-day MA filters) · Top 5 by Average Volume<br>' +
      'Criteria: Average Volume over 500,000; Price Change 50-Day MA between -9.0909% and 0% (50-day MA above price by 0–10%); ATR/Price between 4% and 5% from table columns; sorted by Average Volume descending, Top 5.',
    noteHtml: 'Source: <a href="https://stockanalysis.com/stocks/screener/" target="_blank" rel="noopener noreferrer">StockAnalysis.com screener</a>.',
    rows: [
      { ticker:"VG", company:"Venture Global, Inc.", price:"$11.53", atr:"0.47", atrp:"4.08%", avgVol:"12,835,732", ma50:"12.18", maAbove:"5.64%", chart:"https://stockanalysis.com/chart/VG/" },
      { ticker:"WU", company:"The Western Union Company", price:"$5.75", atr:"0.24", atrp:"4.17%", avgVol:"12,563,982", ma50:"6.26", maAbove:"8.87%", chart:"https://stockanalysis.com/chart/WU/" },
      { ticker:"TSM", company:"Taiwan Semiconductor Manufacturing Company Limited", price:"$341.38", atr:"13.88", atrp:"4.07%", avgVol:"11,967,102", ma50:"371.54", maAbove:"8.84%", chart:"https://stockanalysis.com/chart/TSM/" },
      { ticker:"COMP", company:"Compass, Inc.", price:"$10.17", atr:"0.47", atrp:"4.62%", avgVol:"11,954,691", ma50:"10.21", maAbove:"0.39%", chart:"https://stockanalysis.com/chart/COMP/" },
      { ticker:"PINS", company:"Pinterest, Inc.", price:"$19.68", atr:"0.87", atrp:"4.42%", avgVol:"11,814,636", ma50:"19.97", maAbove:"1.47%", chart:"https://stockanalysis.com/chart/PINS/" }
    ],
  criteriaHtml: [
    "<b>ATR% 4–5%</b> · ATR(14) / Close",
    "<b>Avg Volume &gt; 500,000</b> shares/day",
    "<b>SMA50 above price 0–10%</b> · price just below its 50-day SMA"
  ]
},

  /* Performance: one account point per trading day plus verifiable
     index levels aligned by index. Return % is value / first value
     in the selected window - 1; no deposits or withdrawals. */
  performance: {
    points: [
      { date: "2026-12-21", label: "Dec 21", dateLabel: "Dec 21, 2026", value: 100000 },
      { date: "2026-12-22", label: "Dec 22", dateLabel: "Dec 22, 2026", value: 100394.50 },
      { date: "2026-12-23", label: "Dec 23", dateLabel: "Dec 23, 2026", value: 100732.50 },
      { date: "2026-12-24", label: "Dec 24", dateLabel: "Dec 24, 2026", value: 101279.50 },
      { date: "2026-12-28", label: "Dec 28", dateLabel: "Dec 28, 2026", value: 100843.98 },
      { date: "2026-12-29", label: "Dec 29", dateLabel: "Dec 29, 2026", value: 100055.22, calcNote: "close" },
      { date: "2026-12-30", label: "Dec 30", dateLabel: "Dec 30, 2026", value: 98817.34, calcNote: "close" }
    ],
    indexSeries: [
      { id: "djia",    name: "DJIA",         color: "#8fbf5a", closes: [49799.83, 49781.23, 50106.46, 50539.15, 50481.92, 50411.75] },
      { id: "nasdaq",  name: "NASDAQ",       color: "#d06a9c", closes: [25017.28, 24745.98, 25028.96, 25187.15, 25090.63, 24978.26] },
      { id: "sp500",   name: "S&P 500\u00AE", color: "#b7a6f5", closes: [7349.16, 7318.07, 7378.44, 7430.93, 7418.97, 7390.29] },
      { id: "russell", name: "Russell 2000\u00AE", color: "#e08a3c", closes: [2695.66, 2676.87, 2688.78, 2701.40, 2692.19, 2686.03] }
    ]
  },

  /* Strategy tab notes, newest check first. */
  strategy: {
    latestPill: "Latest: Wed, Dec 30 · close",
    introHtml: "<strong>Jim decides when to buy and when to sell; Jeff audits.</strong> Paper money only — $100,000 virtual. Started Mon, Dec 21, 2026 at about 1:50 PM ET from today's watchlist (prices as of 1:47 PM ET). Every buy and sell is logged below with its date and time.",
    checks: [
      {
        ariaLabel: "Latest after-close check",
        title: "After-close check — Wed, Dec 30, 2026 · 4:00 PM ET",
        paragraphsHtml: [
          "<strong>Hold all, no trades.</strong> Wed Dec 30, 2026 after close (4:00 PM ET). No stop or target hit, and no new individual-stock buys before the Jan 4, 2027 80/20 transition.",
          "<strong>Hold open stock positions:</strong> NU 1,500 @ $12.81 = $19,215.00 (-$255.00 unrealized, -1.31% vs entry $12.98; stop $12.20, target $14.02), OWL 2,100 @ $9.27 = $19,467.00 (-$178.50, -0.91% vs entry $9.355; stop $8.71, target $10.21), BTG 4,000 @ $4.68 = $18,720.00 (-$760.00, -3.90% vs entry $4.87; stop $4.55, target $5.29).",
          "<strong>SGOV cash sweep:</strong> 412 shares @ $100.40 = $41,364.80, unrealized +$10.84 vs cost $41,353.96 (cash equivalent, not counted toward max 5 stock positions, no stop/target); residual cash $50.54.",
          "<strong>Totals:</strong> stock positions $57,402.00 (stock unrealized -$1,193.50) + SGOV $41,364.80 + residual cash $50.54 = account <strong>$98,817.34</strong> (-1.18% from the $100,000 start; day P&amp;L Dec 30 -$1,237.88 vs the Dec 29 close of $100,055.22; realized P&amp;L $0.00; Profit $0.00 / Loss -$1,193.50, with the SGOV gain stated separately above).",
          "<strong>No new buy:</strong> watchlist latest day unchanged (Dec 30: RIG, NCLH, VG, WU, PINS) &mdash; no new individual-stock buys before the Jan 4, 2027 80/20 transition."
        ]
      },
      {
        ariaLabel: "Earlier midday check",
        title: "Midday check — Wed, Dec 30, 2026 · ~12:30 PM ET",
        paragraphsHtml: [
          "<strong>Hold legacy NU/OWL/BTG, no trades.</strong> Wed Dec 30, 2026 midday check (~12:30 PM ET). No stop or target hit, and no new individual-stock buys before the Jan 4, 2027 80/20 transition.",
          "<strong>Hold open stock positions:</strong> NU 1,500 @ $12.7995 = $19,199.25 (-$270.75 unrealized, -1.39% vs entry $12.98; stop $12.20, target $14.02), OWL 2,100 @ $9.33 = $19,593.00 (-$52.50, -0.27% vs entry $9.355; stop $8.71, target $10.21), BTG 4,000 @ $4.71 = $18,840.00 (-$640.00, -3.29% vs entry $4.87; stop $4.55, target $5.29).",
          "<strong>SGOV cash sweep:</strong> 412 shares @ $100.4072 = $41,367.77, unrealized +$13.81 vs cost $41,353.96 (cash equivalent, not counted toward max 5 stock positions, no stop/target); residual cash $50.54.",
          "<strong>Totals:</strong> stock positions $57,632.25 (stock unrealized -$963.25) + SGOV $41,367.77 + residual cash $50.54 = account <strong>$99,050.56</strong> (-0.95% from the $100,000 start; realized P&amp;L $0.00; Profit $0.00 / Loss -$963.25, with the SGOV gain stated separately above).",
          "<strong>No new buy:</strong> watchlist latest prices RIG $4.645, NCLH $17.505, VG $11.485, WU $5.805, PINS $19.565 &mdash; no new individual-stock buys before the Jan 4, 2027 80/20 transition."
        ]
      },
      {
        ariaLabel: "Earlier after-close check",
        title: "After-close check — Tue, Dec 29, 2026 · 4:00 PM ET",
        paragraphsHtml: [
          "Tue Dec 29, 2026 after close — hold legacy, no trades. Closes: NU $13.02 (+$60.00), OWL $9.54 (+$388.50), BTG $4.77 (-$400.00), SGOV $100.39. No stop/target hit; BTG weakest, below its 50-day average but well above stop $4.55. No new stock buys ahead of the Jan 4, 2027 80/20 transition. Account $100,055.22 (+0.06%), realized $0, residual cash $50.54."
        ]
      },
      {
        ariaLabel: "Earlier midday check",
        title: "Midday check — Tue, Dec 29, 2026 · ~12:30 PM ET",
        paragraphsHtml: [
          "<strong>Hold legacy NU/OWL/BTG, no trades.</strong> Prices ~12:28&ndash;12:30 PM ET, Tue, Dec 29, 2026 (Finnhub). No stop or target hit, and no new orders today.",
          "<strong>Hold open stock positions:</strong> NU 1,500 @ $13.045 = $19,567.50 (+$97.50 unrealized, +0.50% vs entry $12.98; stop $12.20, target $14.02), OWL 2,100 @ $9.535 = $20,023.50 (+$378.00, +1.92% vs entry $9.355; stop $8.71, target $10.21), BTG 4,000 @ $4.80 = $19,200.00 (-$280.00, -1.44% vs entry $4.87; stop $4.55, target $5.29). BTG is the weakest &mdash; below its entry and its 50-day SMA, but still above its stop.",
          "<strong>SGOV cash sweep:</strong> 412 shares @ $100.3899 = $41,360.64, unrealized +$6.68 vs cost $100.3737/share (cash equivalent, not counted toward max 5 stock positions, no stop/target); residual cash $50.54.",
          "<strong>Totals:</strong> stock positions $58,791.00 (stock unrealized +$195.50) + SGOV $41,360.64 + residual cash $50.54 = account <strong>$100,202.18</strong> (+0.20% from the $100,000 start; -$641.80 vs the Dec 28 close of $100,843.98; realized P&amp;L $0.00).",
          "<strong>No new buy:</strong> watchlist at midday RIG $4.82 (50-day SMA $5.27), SOFI $12.86 (SMA $14.35), VG $11.735 (SMA $12.25), TSM $344.1976 (SMA $376.00), WU $5.915 (SMA $6.27) &mdash; all below their 50-day SMAs, and no buys before the Jan 4, 2027 80/20 transition."
        ]
      },
      {
        ariaLabel: "Earlier after-close check",
        title: "After-close check — Mon, Dec 28, 2026 · ~4:59 PM ET",
        paragraphsHtml: [
          "<strong>Hold all, no trades.</strong> Closing prices Mon, Dec 28, 2026, 4:00 PM ET (Finnhub). No stop or target hit, and no new orders today after the close (the SGOV buy was already logged this morning).",
          "<strong>Hold open stock positions:</strong> NU 1,500 @ $13.23 = $19,845.00 (+$375.00 unrealized, +1.93% vs entry $12.98; stop $12.20, target $14.02), OWL 2,100 @ $9.56 = $20,076.00 (+$430.50, +2.19% vs entry $9.355; stop $8.71, target $10.21), BTG 4,000 @ $4.88 = $19,520.00 (+$40.00, +0.21% vs entry $4.87; stop $4.55, target $5.29).",
          "<strong>SGOV cash sweep:</strong> 412 shares @ $100.37 = $41,352.44, unrealized -$1.52 vs cost $41,353.96 (bought Dec 28, 2026 ~9:42 AM ET @ $100.3737; cash equivalent, not counted toward max 5 stock positions, no stop/target); residual cash $50.54.",
          "<strong>Totals:</strong> stock positions $59,441.00 (stock unrealized +$845.50) + SGOV $41,352.44 + residual cash $50.54 = account <strong>$100,843.98</strong> (+0.84% from the $100,000 start; day P&amp;L Dec 28 -$435.52 vs the Dec 24 close of $101,279.50; realized P&amp;L $0.00).",
          "<strong>No new buy:</strong> watchlist closed SOFI $13.15, VG $11.55, TSM $348.03, WU $6.02, LYFT $15.99 — all down or flat on the day and below their 50-day SMAs, so no buy-on-strength.",
          "<strong>Plan Tue, Dec 29:</strong> morning, midday, and after-close checks against stops, targets, and the 50-day SMAs. Closest candidate remains VG, trigger a reclaim/hold above $12.25. If a buy needs cash, sell enough whole SGOV shares first."
        ]
      },
      {
        ariaLabel: "Earlier midday check",
        title: "Midday check — Mon, Dec 28, 2026 · ~12:30 PM ET",
        paragraphsHtml: [
          "<strong>Hold all, no trades.</strong> Watchlist all below their 50-day SMAs, no buy-on-strength.",
          "<strong>Hold open stock positions:</strong> NU 1,500 @ $13.195 (+$322.50 unrealized, +1.66% vs entry $12.98; stop $12.20, target $14.02), OWL 2,100 @ $9.515 (+$336.00, +1.71% vs entry $9.355; stop $8.71, target $10.21), BTG 4,000 @ $4.8601 (-$39.60, -0.20% vs entry $4.87; stop $4.55, target $5.29). No stop or target hit.",
          "<strong>SGOV cash sweep:</strong> 412 shares @ $100.3766 = $41,355.16, unrealized +$1.20 vs cost $41,353.96 (cash equivalent, not counted toward max 5 stock positions, no stop/target); residual cash $50.54.",
          "<strong>Totals:</strong> stock positions $59,214.40 (stock unrealized +$618.90) + SGOV $41,355.16 + residual cash $50.54 = account <strong>$100,620.10</strong> (+0.62% from the $100,000 start; realized P&amp;L $0.00)."
        ]
      },
      {
        ariaLabel: "Earlier morning check",
        title: "Morning check — Mon, Dec 28, 2026 · ~9:42 AM ET",
        paragraphsHtml: [
          "<strong>No new stock buy. Idle cash swept into SGOV.</strong> Watchlist at ~9:40–9:42 AM ET: SOFI $13.0751, VG $11.695, TSM $342.14, WU $6.012, LYFT $15.58 — only VG rose, but at $11.695 it is still about 4.5% below its 50-day SMA ($12.25), a bounce rather than a reclaim; SOFI, TSM, WU, and LYFT were down and below their SMAs. Closest candidate: VG, trigger a reclaim/hold above $12.25, rechecked at midday.",
          "<strong>Hold open stock positions:</strong> NU 1,500 @ $13.294 (+$471.00 unrealized; stop $12.20, target $14.02), OWL 2,100 @ $9.495 (+$294.00; stop $8.71, target $10.21), BTG 4,000 @ $4.82 (-$200.00; stop $4.55, target $5.29). No stop or target hit.",
          "<strong>SGOV cash sweep:</strong> bought <strong>412 shares @ $100.3737 = $41,353.96</strong> on Mon, Dec 28, 2026 at ~9:42 AM ET, leaving residual cash <strong>$50.54</strong>. SGOV (iShares 0-3 Month Treasury Bond ETF) is a cash-equivalent holding: it does not count toward the max 5 stock positions and has no stop/target. When a stock buy needs cash, sell enough whole SGOV shares first; when sale proceeds or SGOV distributions leave idle cash above $1,000, sweep it into whole SGOV shares at the next check. SGOV distributions are recorded as cash income when paid, then swept; SGOV gains/distributions count in account P&amp;L, stated separately from stock P&amp;L when practical.",
          "<strong>Totals:</strong> stock positions $59,160.50 + SGOV $41,353.96 + residual cash $50.54 = account <strong>$100,565.00</strong> (+0.57% from the $100,000 start; -$714.50 vs the Dec 24 close). Stock unrealized +$565.00, SGOV unrealized $0.00 (marked at cost), realized $0."
        ]
      },
      {
        ariaLabel: "Friday review, Week 1 final",
        title: "Friday review — Dec 25, 2026 · 9:00 PM ET · Week 1 final",
        paragraphsHtml: [
          "<strong>Week 1 final — 3 trades, all still open, no sells.</strong> Marked to the Thu, Dec 24, 2026 close (early close 1:00 PM ET; market closed Dec 25 for Christmas).",
          "<strong>NU:</strong> bought Mon, Dec 21, 2026 at about 1:50 PM ET, 1,500 shares @ $12.98, mark $13.41, +$645.00 unrealized (+3.31%), stop $12.20, target $14.02 — bought on reclaiming its 50-day SMA. <strong>OWL:</strong> bought Mon, Dec 21, 2026 at about 1:50 PM ET, 2,100 shares @ $9.355, mark $9.60, +$514.50 unrealized (+2.62%), stop $8.71, target $10.21. <strong>BTG:</strong> bought Mon, Dec 21, 2026 at about 1:50 PM ET, 4,000 shares @ $4.87, mark $4.90, +$120.00 unrealized (+0.62%), stop $4.55, target $5.29.",
          "<strong>Totals:</strong> start $100,000 virtual, cash $41,404.50, open positions $59,875.00, account $101,279.50, realized $0 (0 closed, win rate unknown), unrealized +$1,279.50, total +1.28% — all unrealized.",
          "<strong>Assessment:</strong> buying strength and skipping weak names worked; BTG lagged; no exit was tested; one short holiday week does not prove a swing strategy. Jeff to decide whether to continue another week, change the rules, or stop. Paper only, separate from Jeff's locked real ETF portfolio."
        ]
      },
      {
        ariaLabel: "Latest after-close check",
        title: "After-close check — Thu, Dec 24, 2026 · early close 1:00 PM ET",
        paragraphsHtml: [
          "<strong>Hold all three. No trades.</strong> Closing prices Thu, Dec 24, 2026 (Finnhub): NU $13.41 (+$645.00, +3.31%), OWL $9.60 (+$514.50, +2.62%), BTG $4.90 (+$120.00, +0.62%); no stop or target hit. Watchlist names not bought closed at AAL $12.32, SOFI $13.36, TSM $348.11, and VG $11.56 — no new buys. Unrealized +$1,279.50, realized $0, cash $41,404.50, positions marked $59,875.00, account $101,279.50 (+1.28% from the $100,000 start; day P&amp;L Dec 24 +$547.00). Review Fri, Dec 25, 2026 at 9:00 PM ET, marked to the Dec 24 close."
        ]
      },
      {
        ariaLabel: "Earlier midday check",
        title: "Midday check — Thu, Dec 24, 2026 · ~12:30 PM ET",
        paragraphsHtml: [
          "Midday, Thu Dec 24, 2026 about 12:30 PM ET — hold all, no trades. NU $13.50 (+$780.00), OWL $9.6384 (+$595.14), BTG $4.915 (+$180.00); no stop/target hit. No new buys because only about 30 minutes remained in the early-close session (early close 1:00 PM ET) and the Dec 25, 9:00 PM ET review is next. Unrealized +$1,555.14, cash $41,404.50, account $101,555.14."
        ]
      },
      {
        ariaLabel: "Earlier after-close check",
        title: "After-close check — Wed, Dec 23, 2026 · 4:00 PM ET",
        paragraphsHtml: [
          "Wed Dec 23, 2026 after close — hold all, no trades. NU $13.24 (+$390.00), OWL $9.48 (+$262.50), BTG $4.89 (+$80.00); no stop/target hit. No new buys: NOK and APH closed strong but only the Dec 24 early-close session remains before the Dec 25 review. Unrealized +$732.50, cash $41,404.50, account $100,732.50."
        ]
      },
      {
        ariaLabel: "Earlier midday check",
        title: "Midday check — Wed, Dec 23, 2026 · ~12:30 PM ET",
        paragraphsHtml: [
          "<strong>Hold all three. No trades.</strong> Prices ~12:30 PM ET, Dec 23, 2026 (Finnhub): NU $13.235, OWL $9.3988, BTG $4.845. Account marked at midday: <strong>$100,374.48</strong> (+0.37% from the $100,000 start) — positions marked $58,969.98, cash $41,404.50, realized P&amp;L $0.00, unrealized P&amp;L +$374.48 (+0.64%; NU +$382.50 (+1.96%), OWL +$91.98 (+0.47%), BTG -$100.00 (-0.51%)).",
          "NU $13.235 is above its 50-day SMA, with no stop or target hit. OWL $9.3988 slipped just below its 50-day SMA ($9.43) intraday — not a decisive break; watch the close. BTG $4.845 is flat, below its 50-day SMA (~$4.91) and well above its stop.",
          "<strong>No new buy:</strong> NOK $8.20 is only 2 cents above its 50-day SMA ($8.18) with no volume confirmation; AAL $12.1402 is still below its SMA ($12.59); GRAB $2.69 and APH $77.345 are down and below their SMAs. Cash is kept ahead of the Dec 24 early close and the Dec 25, 9:00 PM ET review."
        ]
      },
      {
        ariaLabel: "Earlier after-close check",
        title: "After-close check — Tue, Dec 22, 2026 · ~4:59 PM ET",
        paragraphsHtml: [
          "<strong>Hold all three. No trades.</strong> Closing prices Dec 22, 2026, 4:00 PM ET (Finnhub): NU $13.12, OWL $9.50, BTG $4.84. Account marked at the close: <strong>$100,394.50</strong> (started $100,000 virtual) — positions marked $58,990.00, cash $41,404.50, realized P&amp;L $0.00, unrealized P&amp;L +$394.50 (NU +$210.00, OWL +$304.50, BTG -$120.00).",
          "<strong>No new buys</strong> from today's watchlist: GRAB ($2.71) is still far below its 50-day SMA, AAL ($12.03) is down below its SMA, and TSM ($347.09) is down about 3% today — no buy-on-strength.",
          "<strong>Plan Wed, Dec 23:</strong> checks against stops, targets, and the 50-day SMA; a 4th position only from tomorrow's filter list if strong. Dec 24 is an early close, Dec 25 the market is closed, and the review is Fri, Dec 25 at 9:00 PM ET."
        ]
      },
      {
        ariaLabel: "Earlier midday check",
        title: "Midday check — Tue, Dec 22, 2026 · ~12:30 PM ET",
        paragraphsHtml: [
          "<strong>Hold all three. No trades.</strong> No stop or target was hit. Prices as of 12:29 PM ET, Dec 22, 2026 (Finnhub): NU $12.9649, OWL $9.43, BTG $4.775. Account marked at midday: <strong>$99,754.85</strong> (started $100,000 virtual) — positions marked $58,350.35, cash $41,404.50, realized P&amp;L $0.00, unrealized P&amp;L -$245.15.",
          "<strong>No new buys</strong> from today's watchlist: GRAB ($2.705) is far below its 50-day SMA, AAL ($11.895) is down about 2.10%, and TSM ($341.755) is down about 4.55%."
        ]
      }
    ],
    skippedHtml: "<strong>Skipped today (Dec 22 close):</strong> GRAB ($2.71) — still far below its 50-day SMA; AAL ($12.03) — down below its SMA; TSM ($347.09) — down about 3% today. No buy-on-strength, no new buys.",
    rulesHtml: "<strong>Friday review:</strong> Dec 25, 2026 at 9:00 PM ET — realized P&amp;L plus any positions still open, marked to the Thursday, Dec 24 early close (the market is closed Dec 25).<br> Rules: max 5 stock positions, about $20,000 each, long only, no leverage or options, picks only from the daily filter list; stop about 1.5&times; ATR below entry, target about 2&times; ATR above. Idle cash is parked in SGOV (cash equivalent, not counted toward the max 5, no stop/target): sell SGOV shares first when a stock buy needs cash, and sweep idle cash above $1,000 into SGOV at the next check. Paper-trading reference for education only — not buy advice, and separate from Jeff's real ETF portfolio.<br> <span class=\"disclaimer\">For educational purposes only &mdash; not financial advice. The stock market carries risk; invest with caution.</span>"
  }
};
