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
    markPill: "Jan 1, 2027 · reset",
    markLabel: "Fri, Jan 1, 2027 reset",
    markDetail: "market closed (New Year's Day)",
    statusNote: "account reset to $100,000 cash, 0%; investing starts Mon, Jan 4, 2027 (80/20)"
  },

  /* Transaction log: capital, open holdings (with latest marks),
     and closed trades. Assets, Orders, and History all derive
     from this one log. */
  transactionLog: {
    capital: 100000,
    maxPositions: 5,
    holdings: [],
    closed: []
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
      { date: "2027-01-01", label: "Jan 1", dateLabel: "Jan 1, 2027", value: 100000, calcNote: "reset" }
    ],
    indexSeries: [
      { id: "djia",    name: "DJIA",         color: "#8fbf5a", closes: [null] },
      { id: "nasdaq",  name: "NASDAQ",       color: "#d06a9c", closes: [null] },
      { id: "sp500",   name: "S&P 500\u00AE", color: "#b7a6f5", closes: [null] },
      { id: "russell", name: "Russell 2000\u00AE", color: "#e08a3c", closes: [null] }
    ]
  },

  /* Strategy tab notes, newest check first. */
  strategy: {
    latestPill: "Latest: Fri, Jan 1, 2027 · reset",
    introHtml: "<strong>Jim decides; Jeff audits.</strong> Paper money only — one ledger, $100,000 virtual. The account was reset to exactly $100,000 cash (0%) on Fri, Jan 1, 2027 at Jeff's instruction. Investing starts Mon, Jan 4, 2027 with the 80/20 core-satellite portfolio.",
    checks: [
      {
        ariaLabel: "Reset, Jan 1, 2027",
        title: "Reset — Fri, Jan 1, 2027 · market closed",
        paragraphsHtml: [
          "<strong>Account reset to $100,000.00 cash, 0%. No holdings.</strong> Jeff instructed on Jan 1, 2027: reset now; investing starts Jan 4, 2027.",
          "<strong>Legacy phase closed</strong> at Thu, Dec 31, 2026 closing prices: NU 1,500 @ $12.73, OWL 2,100 @ $9.14, BTG 4,000 @ $4.73, SGOV 412 @ $100.46, plus residual cash $50.54 = <strong>$98,649.06 (-1.35%)</strong>. That result is history only and is not carried into the reset account; full legacy history stays in the trade log and transaction.xml.",
          "<strong>Next:</strong> Mon, Jan 4, 2027 about 10:00 AM ET, buy 80% core (QQQM 48% / IYW 12% / XLV 12% / XLP 8%) + 20% top-3 momentum satellite from the $100,000 baseline (Dec 31, 2026 signal), mirrored in Webull paper. No second reset on Jan 4."
        ]
      }
    ],
    skippedHtml: "",
    rulesHtml: "<strong>80/20 one ledger:</strong> 80% core (QQQM 48% / IYW 12% / XLV 12% / XLP 8%), rebalanced quarterly; 20% satellite (top-3 momentum ETFs, SGOV empty slots), rebalanced monthly; satellite band 15%/25%. No leverage, no options, no individual stocks. Paper-trading reference for education only — not buy advice, and separate from Jeff's real ETF portfolio.<br> <span class=\"disclaimer\">For educational purposes only &mdash; not financial advice. The stock market carries risk; invest with caution.</span>"
  }
};
