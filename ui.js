/* ui.js — UI ONLY. DOM rendering and event wiring only. Reads PL_DATA, computes
   through PL_LOGIC, draws. No account data and no math of its own
   beyond chart geometry.
   ===================================================================== */
(function(){
  var DATA = PL_DATA, L = PL_LOGIC;
  var log = DATA.transactionLog;
  var account = L.computeAccount(log);
  var allOrders = L.buildOrders(log);
  var orderFilter = "all";
  var selectedRange = "Max";
  var indexVisible = {};
  DATA.performance.indexSeries.forEach(function(s){ indexVisible[s.id] = true; });

  function el(id){ return document.getElementById(id); }
  function pnlPctSpan(pnl, baseCost){
    var text = L.pnlPctText(pnl, baseCost);
    return text ? '<span class="pnl-pct">' + text + '</span>' : "";
  }
  /* Reason hoverover marker: the sentence itself is not printed in
     the tables; hovering/focusing/tapping the marker shows it in
     the shared tooltip (wired below). */
  function reasonBtn(ticker, side, why){
    if (!why) return "";
    var label = "Why " + ticker + " was " + (side === "SELL" ? "sold" : "bought") + ": " + why;
    return '<button type="button" class="reason-btn" data-reason="' + L.escapeAttr(why) +
      '" aria-label="' + L.escapeAttr(label) + '" aria-expanded="false" ' +
      'aria-describedby="reasonTip">&#9432;</button>';
  }

  /* ---- View switching: each top tab shows only its own section.
     Elements declare their views with data-views="performance ...";
     setView hides everything not in the current view. Default on
     load: Assets. ---- */
  var topTabs = document.querySelectorAll('.top-tabs .tab');
  function setView(view){
    document.body.setAttribute('data-view', view);
    document.querySelectorAll('[data-views]').forEach(function(elm){
      elm.hidden = elm.getAttribute('data-views').split(/\s+/).indexOf(view) === -1;
    });
    topTabs.forEach(function(t){
      var isActive = t.getAttribute('data-view-btn') === view;
      t.classList.toggle('active', isActive);
      if (isActive) t.setAttribute('aria-current','page');
      else t.removeAttribute('aria-current');
    });
    // Leaving Orders resets its Show dropdown to All.
    if (view !== 'orders') {
      var orderFilterSel = el('orderFilter');
      if (orderFilterSel && orderFilterSel.value !== 'all') {
        orderFilterSel.value = 'all';
        orderFilterSel.dispatchEvent(new Event('change'));
      }
    }
    window.scrollTo(0, 0);
  }
  document.querySelectorAll('[data-view-btn]').forEach(function(b){
    b.addEventListener('click', function(){ setView(b.getAttribute('data-view-btn')); });
  });

  /* ---- Assets + Performance summary (from the computed account) ---- */
  function renderAccountSummary(){
    var a = DATA.account;
    // Account Total on top of Assets, % = total return vs capital.
    el('accountTotalTopValue').textContent = L.fmtUSD(account.accountValue);
    var pctEl = el('accountTotalTopPct');
    pctEl.textContent = '(' +
      (account.returnPctRounded < 0 ? '-' : '+') +
      Math.abs(account.returnPctRounded).toFixed(2) + '%)';
    pctEl.className = 'pct ' + (account.returnPctRounded < 0 ? 'neg' : 'pos');
    el('holdingsDatePill').textContent = a.markPill;
    el('holdingsMeta').innerHTML =
      'Marked <strong>' + a.markLabel + '</strong> (' + a.markDetail + ')' +
      ' &middot; ' + a.statusNote + '. Stock positions ' +
      L.fmtUSD(account.positionsValue) +
      (account.sweepTicker
        ? ' + <strong>' + account.sweepTicker + '</strong> ' +
          L.fmtUSD(account.sweepValue) +
          ' (cash equivalent, not counted toward max ' + log.maxPositions +
          ' stock positions, no stop/target)'
        : '') +
      ' + residual cash ' + L.fmtUSD(account.cash) +
      ' = account ' + L.fmtUSD(account.accountValue) + '.';

    // Profit / Loss: open stock winners vs losers, % of capital.
    var pl = L.profitLoss(account);
    function summaryValue(v){
      return L.fmtSignedUSD(v) + ' <span class="pct ' +
        (Math.round(v * 100) === 0 ? 'zero' : (v > 0 ? 'pos' : 'neg')) + '">(' +
        L.fmtPct(log.capital ? v / log.capital * 100 : 0) + ')</span>';
    }
    var profitEl = el('profitValue'), lossEl = el('lossValue');
    profitEl.innerHTML = summaryValue(pl.profit);
    profitEl.className = 'value ' + (pl.profit > 0 ? 'profit' : 'zero');
    lossEl.innerHTML = summaryValue(pl.loss);
    lossEl.className = 'value ' + (pl.loss < 0 ? 'loss' : 'zero');
    el('profitSub').textContent = pl.winners.length
      ? 'Open winner' + (pl.winners.length === 1 ? '' : 's') + ': ' + pl.winners.join(' + ')
      : 'No open winners';
    el('lossSub').textContent = pl.losers.length
      ? 'Open loser' + (pl.losers.length === 1 ? '' : 's') + ': ' + pl.losers.join(' + ')
      : 'No open losers';

    var day = L.dayChange(DATA.performance.points);
    el('summaryNote').innerHTML =
      '<strong>Paper swing trial</strong> · marked to market <strong>' +
      a.markLabel + '</strong> · ' + a.statusNote +
      (day
        ? ' · day P&amp;L ' + day.last.label + ' vs ' + day.prev.label +
          ' close <strong>' + L.fmtSignedUSD(day.amount) + '</strong>'
        : '') +
      ' · stock unrealized <strong>' + L.fmtSignedUSD(account.unrealized) + '</strong>' +
      (account.sweepTicker
        ? ', ' + account.sweepTicker + ' unrealized ' +
          L.fmtSignedUSD(account.sweepUnrealized)
        : '') +
      ', realized ' + L.fmtUSD(account.realized) +
      ' · account <strong>' + L.fmtUSD(account.accountValue) + '</strong> (' +
      L.fmtPct(account.returnPct) + ') from a ' +
      L.fmtUSD(log.capital).replace(/\.00$/, '') + ' start.';
  }

  /* ---- Assets: Currently Holding table + footer ---- */
  function renderHoldings(){
    var html = '<table class="pt-table holdings-table"><caption>Currently holding, marked ' +
      DATA.account.markLabel + '</caption>' +
      '<thead><tr><th scope="col">Ticker</th><th scope="col">Shares</th>' +
      '<th scope="col">Base<br>Cost</th><th scope="col">Current Price</th>' +
      '<th scope="col">Market<br>Value</th><th scope="col">Unrealized P&amp;L</th>' +
      '<th scope="col" title="Percent of total account">%</th></tr></thead><tbody>';
    if (!account.rows.length) {
      html += '<tr><td class="empty-note" colspan="7">No holdings right now — the account is all cash.</td></tr>';
    }
    account.rows.forEach(function(r){
      var p = r.position;
      // Stop/Target is the ticker hoverover, not a column; the cash
      // sweep explains itself instead.
      var tip = p.cashEquivalent
        ? 'Cash equivalent (idle-cash sweep) — not counted toward max ' +
          log.maxPositions + ' stock positions; no stop/target.'
        : 'Stop <span class="stop">' + L.fmtPrice(p.stop) +
          '</span> / Target <span class="target">' + L.fmtPrice(p.target) + '</span>';
      var tipLabel = p.cashEquivalent
        ? p.ticker + ': cash equivalent, not counted toward max ' +
          log.maxPositions + ' stock positions, no stop or target'
        : p.ticker + ': Stop ' + L.fmtPrice(p.stop) +
          ', Target ' + L.fmtPrice(p.target);
      html += '<tr>' +
        '<td class="ticker"><button type="button" class="ticker-btn" data-tip-html="' +
          L.escapeAttr(tip) + '" aria-label="' + L.escapeAttr(tipLabel) +
          '" aria-expanded="false" aria-describedby="reasonTip">' + p.ticker + '</button>' +
          (p.cashEquivalent ? '<span class="ticker-note">Cash equivalent</span>' : '') + '</td>' +
        '<td class="shares" data-label="Shares">' + p.shares.toLocaleString('en-US') + '</td>' +
        '<td class="base-cost" data-label="Base Cost">' + L.fmtUSD(r.baseCost) + '</td>' +
        '<td class="close" data-label="Current Price">' + L.fmtPrice(r.mark) + '</td>' +
        '<td class="market" data-label="Market value">' + L.fmtUSD(r.marketValue) + '</td>' +
        '<td class="pnl ' + L.pnlClass(r.pnl) + '" data-label="Unrealized P&amp;L">' +
          L.fmtSignedUSD(r.pnl) + pnlPctSpan(r.pnl, r.baseCost) + '</td>' +
        '<td class="pct-of-account" data-label="% of account" title="Percent of total account">' +
          L.pctOfAccount(account, r.marketValue) + '</td>' +
        '</tr>';
    });
    // Footer: stock positions total, residual cash, account total,
    // each % of total account aligned in the % column. (The sweep
    // row in the body carries its own market value and P&L, so
    // stock total + sweep + residual cash = account total.)
    html += '</tbody><tfoot><tr class="positions-total">' +
      '<td class="total-label no-label" colspan="4">Stock positions total</td>' +
      '<td class="market" data-label="Market value">' + L.fmtUSD(account.positionsValue) + '</td>' +
      '<td class="pnl ' + L.pnlClass(account.unrealized) + '" data-label="Unrealized P&amp;L">' +
        L.fmtSignedUSD(account.unrealized) + pnlPctSpan(account.unrealized, account.invested) + '</td>' +
      '<td class="pct-of-account" data-label="% of account" title="Percent of total account">' +
        L.pctOfAccount(account, account.positionsValue) + '</td>' +
      '</tr><tr class="cash-row">' +
      '<td class="total-label no-label" colspan="4">Residual cash</td>' +
      '<td class="market" data-label="Market value">' + L.fmtUSD(account.cash) + '</td>' +
      '<td class="pnl zero" data-label="Unrealized P&amp;L">&mdash;</td>' +
      '<td class="pct-of-account" data-label="% of account" title="Percent of total account">' +
        L.pctOfAccount(account, account.cash) + '</td>' +
      '</tr><tr class="account-total">' +
      '<td class="total-label no-label" colspan="4">Account total</td>' +
      '<td class="market" data-label="Market value">' + L.fmtUSD(account.accountValue) + '</td>' +
      '<td class="pnl zero" data-label="Unrealized P&amp;L">&mdash;</td>' +
      '<td class="pct-of-account" data-label="% of account" title="Percent of total account">' +
        L.pctOfAccount(account, account.accountValue) + '</td>' +
      '</tr></tfoot></table>';
    el('holdingsTable').innerHTML = html;
    el('ordersTab').textContent = 'Orders(' + allOrders.length + ')';
  }

  /* ---- Orders: count line + table for the current filter ---- */
  function renderOrders(){
    var orders = L.filterOrders(allOrders, orderFilter);
    var buyCount = orders.filter(function(o){ return o.side === "BUY"; }).length;
    var sellCount = orders.length - buyCount;
    var countLabel = orderFilter === "sold"
      ? orders.length + ' sold stock' + (orders.length === 1 ? "" : "s")
      : orders.length + ' ' +
        (orderFilter === "all" ? "" : orderFilter + " ") +
        'order' + (orders.length === 1 ? "" : "s");
    el('orderHistoryMeta').innerHTML =
      '<strong>' + countLabel + '</strong>' +
      (orderFilter === "sold"
        ? (orders.length
            ? ' · newest first.'
            : ' — <strong>no sells yet</strong>.')
        : (orderFilter === "all" ? "" : ' of ' + allOrders.length + ' total') + ' · ' +
            buyCount + ' buy' + (buyCount === 1 ? "" : "s") + ', ' +
            sellCount + ' sell' + (sellCount === 1 ? "" : "s") +
            (orderFilter === "all" && sellCount === 0
              ? ' — <strong>no sells yet</strong>' : '') +
            ' · newest first.');

    // Sold view: its own sold-stocks table (headers always shown,
    // with a clear empty row while there are no sells).
    if (orderFilter === "sold") {
      var soldHtml = '<table class="pt-table sold-table"><caption>Sold stocks, newest first</caption>' +
        '<thead><tr><th scope="col">Ticker</th><th scope="col">Shares</th>' +
        '<th scope="col">Sell Price</th><th scope="col">Amount</th>' +
        '<th scope="col" class="when">Date &amp; time (ET)</th>' +
        '<th scope="col">P&amp;L</th></tr></thead><tbody>';
      if (!orders.length) {
        soldHtml += '<tr><td class="empty-note" colspan="6"><strong>No sold stocks yet</strong> — no sells yet, every bought position is still held. Sold stocks will appear here with their sell price, amount, date/time, and P&amp;L.</td></tr>';
      }
      orders.forEach(function(o){
        soldHtml += '<tr>' +
          '<td class="ticker">' + o.ticker + reasonBtn(o.ticker, o.side, o.why) + '</td>' +
          '<td class="shares" data-label="Shares">' + o.shares.toLocaleString('en-US') + '</td>' +
          '<td class="price" data-label="Sell Price">' + L.fmtPrice(o.price) + '</td>' +
          '<td class="amount" data-label="Amount">' + L.fmtUSD(o.shares * o.price) + '</td>' +
          '<td class="when" data-label="Date &amp; time (ET)">' + o.when + '</td>' +
          '<td class="sold-pnl ' + (typeof o.pnl === "number" ? L.pnlClass(o.pnl) : "zero") +
            '" data-label="P&amp;L">' +
            (typeof o.pnl === "number" ? L.fmtSignedUSD(o.pnl) : '—') + '</td>' +
          '</tr>';
      });
      el('orderHistory').innerHTML = soldHtml + '</tbody></table>';
      return;
    }

    // Bought view: its own table with a labeled Bought Price column.
    if (orderFilter === "bought") {
      var boughtHtml = '<table class="pt-table bought-table"><caption>Bought stocks — every buy with its bought price, newest first</caption>' +
        '<thead><tr><th scope="col">Ticker</th><th scope="col">Shares</th>' +
        '<th scope="col">Bought Price</th><th scope="col">Amount</th>' +
        '<th scope="col" class="when">Date &amp; time (ET)</th>' +
        '<th scope="col">Status</th></tr></thead><tbody>';
      if (!orders.length) {
        boughtHtml += '<tr><td class="empty-note" colspan="6">No bought stocks yet.</td></tr>';
      }
      orders.forEach(function(o){
        boughtHtml += '<tr>' +
          '<td class="ticker">' + o.ticker +
            '<br><span class="side-badge ' + o.side.toLowerCase() + '">' + o.side + '</span></td>' +
          '<td class="shares" data-label="Shares">' + o.shares.toLocaleString('en-US') + '</td>' +
          '<td class="bought-price" data-label="Bought Price">' + L.fmtPrice(o.price) + '</td>' +
          '<td class="amount" data-label="Amount">' + L.fmtUSD(o.shares * o.price) + '</td>' +
          '<td class="when" data-label="Date &amp; time (ET)">' + o.when + '</td>' +
          '<td class="reason" data-label="Status"><span class="status bought">Bought</span>' +
            (typeof o.pnl === "number"
              ? ' · P&amp;L <span class="pnl ' + L.pnlClass(o.pnl) + '">' + L.fmtSignedUSD(o.pnl) + '</span>'
              : '') +
            ' ' + reasonBtn(o.ticker, o.side, o.why) + '</td>' +
          '</tr>';
      });
      el('orderHistory').innerHTML = boughtHtml + '</tbody></table>';
      return;
    }

    var orderHtml = '<table class="pt-table order-table"><caption>Paper swing order history, newest first</caption>' +
      '<thead><tr><th scope="col" class="when">Date &amp; time (ET)</th>' +
      '<th scope="col">Buy/Sell</th><th scope="col">Ticker</th>' +
      '<th scope="col">Shares</th><th scope="col">Price</th>' +
      '<th scope="col">Amount</th><th scope="col">Stop / Target</th>' +
      '<th scope="col">Reason / Status</th></tr></thead><tbody>';
    if (!orders.length) {
      orderHtml += '<tr><td class="empty-note" colspan="8">No orders yet — each buy and sell will be logged here with its date, time, price, and reason.</td></tr>';
    }
    orders.forEach(function(o){
      var stopTarget = (typeof o.stop === "number" && typeof o.target === "number")
        ? '<span class="stop">' + L.fmtPrice(o.stop) + '</span> / <span class="target">' + L.fmtPrice(o.target) + '</span>'
        : '—';
      var reason =
        '<span class="status ' + o.statusClass + '">' + o.status + '</span>' +
        (typeof o.pnl === "number"
          ? ' · P&amp;L <span class="pnl ' + L.pnlClass(o.pnl) + '">' + L.fmtSignedUSD(o.pnl) + '</span>'
          : '') +
        ' ' + reasonBtn(o.ticker, o.side, o.why);
      orderHtml += '<tr>' +
        '<td class="when" data-label="Date &amp; time (ET)">' + o.when + '</td>' +
        '<td class="side" data-label="Buy/Sell"><span class="side-badge ' + o.side.toLowerCase() + '">' + o.side + '</span></td>' +
        '<td class="ticker">' + o.ticker + '</td>' +
        '<td class="shares" data-label="Shares">' + o.shares.toLocaleString('en-US') + '</td>' +
        '<td class="price" data-label="Price">' + L.fmtPrice(o.price) + '</td>' +
        '<td class="amount" data-label="Amount">' + L.fmtUSD(o.shares * o.price) + '</td>' +
        '<td class="stop-target" data-label="Stop / Target">' + stopTarget + '</td>' +
        '<td class="reason" data-label="Reason / Status">' + reason + '</td>' +
        '</tr>';
    });
    el('orderHistory').innerHTML = orderHtml + '</tbody></table>';
  }

  /* ---- History: one transactions list, oldest first ---- */
  function renderTransactions(){
    var txs = L.chronologicalTransactions(allOrders);
    var buys = txs.filter(function(o){ return o.side === "BUY"; });
    var sells = txs.filter(function(o){ return o.side === "SELL"; });
    el('transactionMeta').innerHTML =
      '<strong>' + txs.length + ' transaction' + (txs.length === 1 ? "" : "s") +
      '</strong> · ' + buys.length + ' buy' + (buys.length === 1 ? "" : "s") +
      ', ' + sells.length + ' sell' + (sells.length === 1 ? "" : "s") +
      (sells.length === 0 ? ' — <strong>no sells yet</strong>, every bought position is still held' : '') +
      ' · chronological, oldest first.';

    var txHtml = '<table class="pt-table order-table tx-table"><caption>All transaction history, chronological</caption>' +
      '<thead><tr><th scope="col" class="when">Date &amp; time (ET)</th>' +
      '<th scope="col">Ticker</th>' +
      '<th scope="col">Shares</th><th scope="col">Price</th>' +
      '<th scope="col">Amount</th><th scope="col">Status</th>' +
      '<th scope="col">P&amp;L</th></tr></thead><tbody>';
    if (!txs.length) {
      txHtml += '<tr><td class="empty-note" colspan="7">No transactions yet — each buy and sell will be logged here with its date, time, price, and status.</td></tr>';
    }
    txs.forEach(function(o){
      txHtml += '<tr>' +
        '<td class="when" data-label="Date &amp; time (ET)">' + o.when + '</td>' +
        '<td class="ticker">' + o.ticker + '</td>' +
        '<td class="shares" data-label="Shares">' + o.shares.toLocaleString('en-US') + '</td>' +
        '<td class="price" data-label="Price">' + L.fmtPrice(o.price) + '</td>' +
        '<td class="amount" data-label="Amount">' + L.fmtUSD(o.shares * o.price) + '</td>' +
        '<td class="status-cell" data-label="Status"><span class="status ' + o.statusClass + '">' + o.status + '</span> ' +
          reasonBtn(o.ticker, o.side, o.why) + '</td>' +
        '<td class="tx-pnl ' + (typeof o.pnl === "number" ? L.pnlClass(o.pnl) : "zero") +
          '" data-label="P&amp;L">' +
          (typeof o.pnl === "number" ? L.fmtSignedUSD(o.pnl) : '—') + '</td>' +
        '</tr>';
    });
    el('transactionHistory').innerHTML = txHtml + '</tbody></table>';
  }

  /* ---- Watchlist (latest day only) ---- */
  function renderWatchlist(){
    var day = DATA.watchlist;
    el('watchlistDate').textContent = day.datePill;
    el('watchlistTip').innerHTML = day.metaHtml ||
      ('Screened <strong>' + day.dateLabel + '</strong> morning from <strong>' +
      day.closeLabel + '</strong> · ' + day.source + ' · <strong>' + day.passed +
      '</strong> stocks passed all three criteria · Top 5 by Average Volume');
    el('watchlistCriteria').innerHTML =
      (day.criteriaHtml || []).map(function(c){ return '<span>' + c + '</span>'; }).join('');
    if (day.noteHtml) el('watchlistNote').innerHTML = day.noteHtml;
    var html = '<table class="wl-table"><caption>Top 5 watchlist for ' + day.dateLabel + '</caption>' +
      '<thead><tr>' +
      '<th scope="col">Ticker</th><th scope="col">Price</th><th scope="col">ATR</th>' +
      '<th scope="col">ATR%</th><th scope="col">Avg Volume</th><th scope="col">50-Day MA</th>' +
      '<th scope="col">MA above price</th><th scope="col">Chart</th>' +
      '</tr></thead><tbody>';
    day.rows.forEach(function(r, i){
      html += '<tr>' +
        '<td class="ticker"><span class="rank">' + (i+1) + '</span>' + r.ticker +
        (r.company ? '<span class="company">' + r.company + '</span>' : '') + '</td>' +
        '<td class="price" data-label="Price">' + r.price + '</td>' +
        '<td data-label="ATR">' + r.atr + '</td>' +
        '<td class="atrp" data-label="ATR%">' + r.atrp + '</td>' +
        '<td data-label="Avg Volume">' + r.avgVol + '</td>' +
        '<td data-label="50-Day MA">' + r.ma50 + '</td>' +
        '<td data-label="MA above price">' + r.maAbove + '</td>' +
        '<td class="chart" data-label="Chart"><a href="' + r.chart + '" target="_blank" rel="noopener noreferrer" aria-label="' + r.ticker + ' chart on StockAnalysis.com">Chart &#8599;</a></td>' +
        '</tr>';
    });
    el('latestWatchlist').innerHTML = html + '</tbody></table>';
  }

  /* ---- Strategy notes ---- */
  function renderStrategy(){
    var s = DATA.strategy;
    var html =
      '<div class="paper-head">' +
      '<h2 id="paperTitle">Paper Swing Trades</h2>' +
      '<span class="review-pill">' + s.latestPill + '</span></div>' +
      '<p class="paper-meta">' + s.introHtml + '</p>';
    s.checks.forEach(function(check){
      html += '<div class="paper-status" aria-label="' + L.escapeAttr(check.ariaLabel) + '">' +
        '<h3>' + check.title + '</h3>' +
        check.paragraphsHtml.map(function(p){ return '<p>' + p + '</p>'; }).join('') +
        '</div>';
    });
    if (s.skippedHtml) html += '<p class="paper-note">' + s.skippedHtml + '</p>';
    el('strategyContent').innerHTML = html;
    el('strategyRules').innerHTML = s.rulesHtml || '';
  }

  /* ---- Rate of return: heading, calc text, chart, chips.
     Series math is PL_LOGIC.returnSeries; this draws it. One node
     per day, tooltip-only exact values, index lines all drawn the
     same way from the shared 0.00% origin with endpoint dots. ---- */
  function renderCalcText(){
    var pts = DATA.performance.points;
    var list = pts.map(function(pt, i){
      var pct = log.capital ? (pt.value / log.capital - 1) * 100 : 0;
      return (i === 0 ? pt.dateLabel : pt.label) + ' ' + L.fmtUSD(pt.value) +
        ' (' + L.fmtPct(pct) + (pt.calcNote ? ', ' + pt.calcNote : '') + ')';
    }).join(', ');
    el('rorCalcText').textContent =
      'Cumulative return = account value ÷ ' +
      L.fmtUSD(log.capital).replace(/\.00$/, '') +
      ' starting capital − 1, one point per trading day: ' + list + '. ' +
      'Each index line starts at 0.00% on ' + pts[0].dateLabel +
      ', the same origin as the account line, and each later daily ' +
      'point is its % change from its ' + pts[0].dateLabel + ' close. ' +
      'No deposits or withdrawals, so no cash-flow adjustment is ' +
      'needed. Use 3M / 1Y / 2025 / YTD / Max to select a time ' +
      'range: the account and each index are rebased to 0% at the ' +
      'first point inside the selected window. The account started ' +
      pts[0].dateLabel + ', so there is no account data before that ' +
      'date. Hover, tap, or drag in the chart to see each visible ' +
      "line's value at a date. Tap a chip below to show or hide an index.";
  }

  function renderReturnChips(accountLastPct, indexLastPcts){
    var chips = '<span class="ror-chip" aria-label="Your account, always shown">' +
      '<span class="dot-swatch" style="background:#3f8cff"></span>Your account ' +
      '<span class="chip-pct">' +
      (accountLastPct === null ? '—' : L.fmtPct(accountLastPct)) + '</span></span>';
    DATA.performance.indexSeries.forEach(function(series, si){
      var latest = indexLastPcts[si];
      chips += '<button type="button" class="ror-chip" data-index-chip="' + series.id + '" ' +
        'aria-pressed="' + (indexVisible[series.id] ? 'true' : 'false') + '" ' +
        'aria-label="Toggle ' + series.name + ' line">' +
        '<span class="dot-swatch" style="background:' + series.color + '"></span>' + series.name +
        ' <span class="chip-pct">' + (latest === null ? '—' : L.fmtPct(latest)) + '</span>' +
        '</button>';
    });
    el('rorChips').innerHTML = chips;
    document.querySelectorAll('[data-index-chip]').forEach(function(chip){
      chip.addEventListener('click', function(){
        var id = chip.getAttribute('data-index-chip');
        indexVisible[id] = !indexVisible[id];
        renderReturnChart();
      });
    });
  }

  function renderReturnChart(){
    document.querySelectorAll('[data-range]').forEach(function(btn){
      btn.setAttribute('aria-pressed',
        btn.getAttribute('data-range') === selectedRange ? 'true' : 'false');
    });
    var series = L.returnSeries(DATA.performance, selectedRange);
    var points = series.points, accountPct = series.accountPct,
        indexPct = series.indexPct, lastPct = series.lastPct;

    // Empty window: no line, no invented history.
    if (series.empty) {
      var emptyValue = el('rorHeadingValue');
      emptyValue.textContent = '—';
      emptyValue.className = 'ror-heading-value none';
      el('rorTitleTip').textContent =
        'Your account had no data in ' + selectedRange +
        ' — it started ' + series.accountStartLabel + '.';
      el('rorRangeNote').textContent =
        selectedRange + ' · account started ' + series.accountStartLabel + '.';
      el('rorHoverHint').hidden = true;
      el('rorChart').innerHTML =
        '<div class="ror-empty"><strong>No account data in ' +
        selectedRange + '.</strong><br>Account started ' +
        series.accountStartLabel + '.</div>';
      renderReturnChips(null, DATA.performance.indexSeries.map(function(){ return null; }));
      return;
    }

    var headingValue = el('rorHeadingValue');
    headingValue.textContent = L.fmtPct(lastPct);
    headingValue.className = 'ror-heading-value' + (lastPct < 0 ? ' neg' : '');
    el('rorTitleTip').innerHTML =
      'Your account had a cumulative rate of return of ' +
      '<span class="ror-value' + (lastPct < 0 ? ' neg' : '') + '">' +
      L.fmtPct(lastPct) + '</span> from ' + points[0].dateLabel +
      ' to ' + points[points.length - 1].dateLabel + '.';
    el('rorRangeNote').textContent =
      selectedRange === 'Max'
        ? 'Max · since ' + series.accountStartLabel + '.'
        : selectedRange + ' · data from ' +
          L.fmtDate(L.parseDate(points[0].date)) + '.';

    // Plot geometry (SVG viewBox units; scales to container width).
    var W = 520, H = 250, left = 14, right = 58, top = 18, bottom = 34;
    var plotW = W - left - right, plotH = H - top - bottom;
    var n = points.length;
    function xAt(i){ return left + (n === 1 ? plotW / 2 : plotW * i / (n - 1)); }
    var domain = L.chartDomain(accountPct, indexPct,
                               DATA.performance.indexSeries, indexVisible);
    var step = domain.step, yMin = domain.yMin, yMax = domain.yMax;
    function yAt(v){ return top + plotH * (yMax - v) / (yMax - yMin); }

    var svg = '<svg class="ror-chart" viewBox="0 0 ' + W + ' ' + H + '" role="img" ' +
      'aria-label="Cumulative rate of return chart, ' + selectedRange + ' range: your account ' +
      accountPct.map(function(v, i){ return points[i].label + ' ' + L.fmtPct(v); }).join(', ') +
      '. Indexes start at 0% at the first point in the selected range.">';
    for (var tick = yMin; tick <= yMax + 1e-9; tick += step) {
      var y = yAt(tick), isZero = Math.abs(tick) < 1e-9;
      svg += '<line x1="' + left + '" x2="' + (left + plotW) + '" y1="' + y + '" y2="' + y + '" ' +
        'stroke="' + (isZero ? 'rgba(255,255,255,.55)' : 'rgba(255,255,255,.10)') + '" stroke-width="1"' +
        (isZero ? ' stroke-dasharray="2 4"' : '') + '/>' +
        '<text x="' + (left + plotW + 8) + '" y="' + (y + 4) + '" font-size="12" fill="#8b96ad">' +
        (Math.round(tick * 100) === 0 ? '0%' : (tick > 0 ? '+' : '') + tick.toFixed(step < 1 ? 1 : 0) + '%') +
        '</text>';
    }
    // Date axis: at most five labels, always first and last.
    var dateStep = Math.max(1, Math.ceil((n - 1) / 4));
    points.forEach(function(pt, i){
      if (i % dateStep !== 0 && i !== n - 1) return;
      var anchor = i === 0 ? 'start' : (i === n - 1 ? 'end' : 'middle');
      var d = L.parseDate(pt.date);
      svg += '<text x="' + xAt(i) + '" y="' + (H - 10) + '" font-size="12" fill="#8b96ad" ' +
        'text-anchor="' + anchor + '">' +
        L.MONTH_NAMES[d.getUTCMonth()] + ' ' + d.getUTCDate() + '</text>';
    });
    // One polyline per series; gaps (null) break the line.
    function seriesSvg(pcts, color, width, id){
      var out = '', segment = [];
      function flush(){
        if (segment.length > 1) {
          out += '<polyline data-series="' + id + '" fill="none" stroke="' + color + '" stroke-width="' + width + '" ' +
            'stroke-linejoin="round" stroke-linecap="round" points="' + segment.join(' ') + '"/>';
        }
        segment = [];
      }
      pcts.forEach(function(v, i){
        if (v === null) { flush(); return; }
        segment.push(xAt(i).toFixed(1) + ',' + yAt(v).toFixed(1));
      });
      flush();
      return out;
    }
    DATA.performance.indexSeries.forEach(function(s, si){
      if (indexVisible[s.id]) svg += seriesSvg(indexPct[si], s.color, 2.1, s.id);
    });
    svg += seriesSvg(accountPct, '#3f8cff', 2.6, 'account');
    // Shared origin ring: account and all indexes start at 0.00%.
    svg += '<circle data-series-origin="all" cx="' + xAt(0).toFixed(1) + '" cy="' + yAt(0).toFixed(1) +
      '" r="4.5" fill="#0a1120" stroke="#ffffff" stroke-width="2"/>';
    DATA.performance.indexSeries.forEach(function(s, si){
      if (!indexVisible[s.id]) return;
      var lastI = -1;
      indexPct[si].forEach(function(v, i){ if (v !== null) lastI = i; });
      if (lastI < 0) return;
      svg += '<circle data-series-end="' + s.id + '" cx="' + xAt(lastI).toFixed(1) +
        '" cy="' + yAt(indexPct[si][lastI]).toFixed(1) + '" r="4" fill="' + s.color +
        '" stroke="#0a1120" stroke-width="1.5"/>';
    });
    // Only the account line's latest value is labeled, above-left
    // of its end point (below it sit the lower index endpoints).
    var labelY = yAt(lastPct) - 12;
    if (labelY < top + 12) labelY = yAt(lastPct) + 26;
    svg += '<circle data-series-end="account" cx="' + xAt(n - 1).toFixed(1) + '" cy="' + yAt(lastPct).toFixed(1) +
      '" r="4" fill="#3f8cff" stroke="#0a1120" stroke-width="1.5"/>' +
      '<text x="' + (xAt(n - 1) - 8) + '" y="' + labelY + '" font-size="13" ' +
      'font-weight="800" fill="#7db8ff" text-anchor="end">' + L.fmtPct(lastPct) + '</text>';
    // Hover guide: vertical line + a dot on each visible line,
    // snapping to the nearest date; the HTML tooltip lists every
    // visible line's exact % there. Hidden until hover/tap/drag.
    svg += '<rect x="0" y="0" width="' + W + '" height="' + H + '" fill="transparent"/>';
    svg += '<g class="ror-guide" visibility="hidden" pointer-events="none">' +
      '<line class="ror-guide-line" y1="' + top + '" y2="' + (top + plotH) + '" ' +
      'stroke="rgba(255,255,255,.65)" stroke-width="1" stroke-dasharray="3 3"/>';
    DATA.performance.indexSeries.forEach(function(s){
      if (!indexVisible[s.id]) return;
      svg += '<circle class="ror-guide-dot" data-guide-dot="' + s.id + '" r="5" ' +
        'fill="' + s.color + '" stroke="#0a1120" stroke-width="2"/>';
    });
    svg += '<circle class="ror-guide-dot" data-guide-dot="account" r="5.5" ' +
      'fill="#3f8cff" stroke="#0a1120" stroke-width="2"/></g>';
    svg += '</svg>';
    el('rorHoverHint').hidden = false;
    el('rorChart').innerHTML =
      '<div class="ror-chart-wrap" tabindex="0" ' +
      'aria-label="Rate of return chart. Hover, tap, drag, or use the arrow keys to see each line value at a date.">' +
      svg + '<div class="ror-tip" role="tooltip"></div></div>';

    (function wireChartHover(){
      var wrap = document.querySelector('#rorChart .ror-chart-wrap');
      var chartSvg = wrap.querySelector('.ror-chart');
      var tip = wrap.querySelector('.ror-tip');
      var guide = wrap.querySelector('.ror-guide');
      var guideLine = wrap.querySelector('.ror-guide-line');
      var activeIndex = -1;
      function showPoint(i){
        activeIndex = i;
        var x = xAt(i);
        guide.setAttribute('visibility', 'visible');
        guideLine.setAttribute('x1', x);
        guideLine.setAttribute('x2', x);
        wrap.querySelectorAll('[data-guide-dot]').forEach(function(dot){
          var id = dot.getAttribute('data-guide-dot');
          var v = null;
          if (id === 'account') {
            v = accountPct[i];
          } else {
            DATA.performance.indexSeries.forEach(function(s, si){
              if (s.id === id) v = indexPct[si][i];
            });
          }
          if (v === null) {
            dot.setAttribute('visibility', 'hidden');
          } else {
            dot.setAttribute('visibility', 'visible');
            dot.setAttribute('cx', x);
            dot.setAttribute('cy', yAt(v));
          }
        });
        function valClass(v){
          return v === null ? '' : (v < 0 ? ' neg' : ' pos');
        }
        var rows = '<div class="ror-tip-date">' + points[i].dateLabel + '</div>' +
          '<div class="ror-tip-row account">' +
          '<span class="dot-swatch" style="background:#3f8cff"></span>' +
          '<span class="ror-tip-name">Your account</span>' +
          '<span class="ror-tip-val' + valClass(accountPct[i]) + '">' +
          L.fmtPct(accountPct[i]) + '</span></div>';
        DATA.performance.indexSeries.forEach(function(s, si){
          if (!indexVisible[s.id]) return;
          var v = indexPct[si][i];
          rows += '<div class="ror-tip-row">' +
            '<span class="dot-swatch" style="background:' + s.color + '"></span>' +
            '<span class="ror-tip-name">' + s.name + '</span>' +
            '<span class="ror-tip-val' + valClass(v) + '">' +
            (v === null ? '—' : L.fmtPct(v)) + '</span></div>';
        });
        tip.innerHTML = rows;
        tip.classList.add('show');
        var wrapW = wrap.clientWidth;
        var tipW = tip.offsetWidth;
        var xPx = x / W * wrapW;
        var leftPx = xPx < wrapW / 2 ? xPx + 14 : xPx - tipW - 14;
        leftPx = Math.max(4, Math.min(leftPx, wrapW - tipW - 4));
        tip.style.left = leftPx + 'px';
      }
      function hidePoint(){
        activeIndex = -1;
        guide.setAttribute('visibility', 'hidden');
        tip.classList.remove('show');
      }
      function showAtClientX(clientX){
        var rect = chartSvg.getBoundingClientRect();
        if (!rect.width) return;
        var xSvg = (clientX - rect.left) / rect.width * W;
        var nearest = 0, best = Infinity;
        points.forEach(function(pt, i){
          var d = Math.abs(xAt(i) - xSvg);
          if (d < best) { best = d; nearest = i; }
        });
        showPoint(nearest);
      }
      wrap.addEventListener('pointermove', function(e){ showAtClientX(e.clientX); });
      wrap.addEventListener('pointerdown', function(e){ showAtClientX(e.clientX); });
      wrap.addEventListener('pointerleave', function(e){
        if (e.pointerType === 'mouse') hidePoint();
      });
      wrap.addEventListener('pointercancel', hidePoint);
      document.addEventListener('pointerdown', function onDocDown(e){
        if (!wrap.isConnected) {
          document.removeEventListener('pointerdown', onDocDown);
          return;
        }
        if (!wrap.contains(e.target)) hidePoint();
      });
      wrap.addEventListener('focus', function(){
        if (wrap.matches(':focus-visible')) showPoint(n - 1);
      });
      wrap.addEventListener('blur', hidePoint);
      wrap.addEventListener('keydown', function(e){
        if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
          e.preventDefault();
          var next = activeIndex < 0 ? n - 1 :
            activeIndex + (e.key === 'ArrowRight' ? 1 : -1);
          showPoint(Math.max(0, Math.min(n - 1, next)));
        } else if (e.key === 'Escape') {
          hidePoint();
        }
      });
    })();

    renderReturnChips(lastPct, L.indexLastPcts(indexPct));
  }

  /* ---- Heading hoverovers (Watchlist, Rate of return): hover and
     keyboard focus show via CSS; tap toggles .open; explicit close
     (.closed) wins over hover/focus until re-armed. ---- */
  (function(){
    var wraps = document.querySelectorAll('.wl-tip-wrap');
    function setOpen(wrap, open, suppress){
      wrap.classList.toggle('open', open);
      wrap.classList.toggle('closed', !!suppress && !open);
      var btn = wrap.querySelector('.wl-tip-btn');
      btn.setAttribute('aria-expanded', open ? 'true' : 'false');
      if (suppress && !open && wrap.contains(document.activeElement)) {
        document.activeElement.blur();
      }
    }
    wraps.forEach(function(wrap){
      var btn = wrap.querySelector('.wl-tip-btn');
      wrap.addEventListener('mouseleave', function(){
        wrap.classList.remove('closed');
      });
      btn.addEventListener('focus', function(){
        wrap.classList.remove('closed');
      });
      btn.addEventListener('click', function(){
        var open = !wrap.classList.contains('open');
        wraps.forEach(function(w){ if (w !== wrap) setOpen(w, false, true); });
        setOpen(wrap, open, !open);
      });
    });
    document.addEventListener('click', function(e){
      wraps.forEach(function(wrap){
        if (!wrap.contains(e.target) &&
            (wrap.classList.contains('open') ||
             wrap.contains(document.activeElement))) {
          setOpen(wrap, false, true);
        }
      });
    });
    document.addEventListener('keydown', function(e){
      if (e.key === 'Escape') {
        wraps.forEach(function(w){ setOpen(w, false, true); });
      }
    });
  })();

  /* ---- Shared tooltip for reason markers and Assets tickers:
     hover/focus shows, tap pins, tap elsewhere/Escape closes.
     Positioned fixed and clamped inside the viewport. ---- */
  (function(){
    var tip = el('reasonTip');
    var activeBtn = null;
    var pinnedBtn = null;
    function positionTip(){
      if (!activeBtn || tip.hidden) return;
      if (activeBtn.classList.contains('ticker-btn')) {
        tip.style.width = 'max-content';
        tip.style.maxWidth = (window.innerWidth - 24) + 'px';
      } else {
        tip.style.width = Math.min(340, window.innerWidth - 24) + 'px';
        tip.style.maxWidth = '';
      }
      var width = tip.offsetWidth;
      var r = activeBtn.getBoundingClientRect();
      var left = Math.max(12, Math.min(r.left, window.innerWidth - width - 12));
      var top = r.bottom + 8;
      if (top + tip.offsetHeight > window.innerHeight - 12) {
        top = r.top - tip.offsetHeight - 8;
      }
      if (top < 12) top = 12;
      tip.style.left = left + 'px';
      tip.style.top = top + 'px';
    }
    function showTip(btn){
      if (activeBtn && activeBtn !== btn) activeBtn.setAttribute('aria-expanded', 'false');
      activeBtn = btn;
      var tipHtml = btn.getAttribute('data-tip-html');
      if (tipHtml) tip.innerHTML = tipHtml;
      else tip.textContent = btn.getAttribute('data-reason') || '';
      tip.hidden = false;
      btn.setAttribute('aria-expanded', 'true');
      positionTip();
    }
    function hideTip(){
      if (activeBtn) activeBtn.setAttribute('aria-expanded', 'false');
      activeBtn = null;
      pinnedBtn = null;
      tip.hidden = true;
    }
    function btnFromEvent(e){
      return e.target && e.target.closest ? e.target.closest('.reason-btn, .ticker-btn') : null;
    }
    document.addEventListener('mouseover', function(e){
      var btn = btnFromEvent(e);
      if (btn && !pinnedBtn) showTip(btn);
    });
    document.addEventListener('mouseout', function(e){
      var btn = btnFromEvent(e);
      if (btn && btn === activeBtn && !pinnedBtn) hideTip();
    });
    document.addEventListener('focusin', function(e){
      var btn = btnFromEvent(e);
      if (btn && !pinnedBtn) showTip(btn);
    });
    document.addEventListener('focusout', function(e){
      var btn = btnFromEvent(e);
      if (btn && btn === activeBtn && !pinnedBtn) hideTip();
    });
    document.addEventListener('click', function(e){
      var btn = btnFromEvent(e);
      if (btn) {
        if (pinnedBtn === btn) hideTip();
        else { pinnedBtn = btn; showTip(btn); }
      } else if (pinnedBtn || activeBtn) {
        hideTip();
      }
    });
    document.addEventListener('keydown', function(e){
      if (e.key === 'Escape') hideTip();
    });
    window.addEventListener('resize', positionTip);
    window.addEventListener('scroll', positionTip, true);
  })();

  /* ---- Controls + initial render ---- */
  document.querySelectorAll('[data-range]').forEach(function(btn){
    btn.addEventListener('click', function(){
      selectedRange = btn.getAttribute('data-range');
      renderReturnChart();
    });
  });
  el('orderFilter').addEventListener('change', function(){
    orderFilter = this.value;
    renderOrders();
  });

  renderAccountSummary();
  renderHoldings();
  renderOrders();
  renderTransactions();
  renderWatchlist();
  renderStrategy();
  renderCalcText();
  renderReturnChart();
  setView('assets');
})();
