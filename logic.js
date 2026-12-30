/* logic.js — LOGIC ONLY. Pure calculations over PL_DATA. No DOM, no rendering: every
   function takes data in and returns values out, so the numbers can
   be checked without a browser.
   ===================================================================== */
var PL_LOGIC = (function(){
  /* Money foots at the cent level as displayed: base cost and
     market value are rounded to cents first, and P&L / totals are
     sums of those rounded figures, so rows always add to footers. */
  function cents(v){ return Math.round(v * 100) / 100; }

  function fmtUSD(v){
    return "$" + v.toLocaleString('en-US', {minimumFractionDigits:2, maximumFractionDigits:2});
  }
  function fmtSignedUSD(v){
    if (Math.round(v * 100) === 0) return "$0.00";
    return (v > 0 ? "+" : "-") + fmtUSD(Math.abs(v));
  }
  function fmtPrice(v){
    // Keep up to 4 decimals (e.g. a $9.355 buy), at least 2;
    // trim trailing zeros beyond that.
    var s = v.toFixed(4);
    while (s.length > 0 && s.charAt(s.length - 1) === "0" &&
           s.length - s.indexOf(".") - 1 > 2) s = s.slice(0, -1);
    return "$" + s;
  }
  /* Signed % at 2 decimals, half-up with a tiny epsilon so a value
     stored just below a .xx5 boundary in binary still rounds up. */
  function roundPct2(v){
    return Math.sign(v) * Math.round((Math.abs(v) + 1e-9) * 100) / 100;
  }
  function fmtPct(v){
    var rounded = roundPct2(v);
    if (rounded === 0) return "0.00%";
    return (rounded > 0 ? "+" : "-") + Math.abs(rounded).toFixed(2) + "%";
  }
  function pnlClass(v){
    if (Math.round(v * 100) === 0) return "zero";
    return v > 0 ? "pos" : "neg";
  }
  /* P&L % vs base cost as text, e.g. "(+0.31%)"; "" with no base.
     Rounding is checked first so a tiny loss never shows (-0.00%). */
  function pnlPctText(pnl, baseCost){
    if (!baseCost) return "";
    var rounded = roundPct2(pnl / baseCost * 100);
    var sign = rounded > 0 ? "+" : (rounded < 0 ? "-" : "");
    return "(" + sign + Math.abs(rounded).toFixed(2) + "%)";
  }
  function escapeAttr(s){
    return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;")
      .replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }

  var MONTH_NAMES = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
  function parseDate(iso){
    var parts = iso.split("-");
    return new Date(Date.UTC(+parts[0], +parts[1] - 1, +parts[2]));
  }
  function fmtDate(d){
    return MONTH_NAMES[d.getUTCMonth()] + " " + d.getUTCDate() + ", " + d.getUTCFullYear();
  }

  /* Account computation from the transaction log. Stock P&L and
     cash-sweep (SGOV) P&L are tracked separately: invested /
     unrealized / positionsValue are stock-only; the sweep holding
     has its own base cost, market value, and unrealized P&L;
     residual cash is what is left after both. */
  function computeAccount(log){
    var invested = 0, unrealized = 0, realized = 0;
    var sweepInvested = 0, sweepUnrealized = 0;
    var positionsValue = 0, sweepValue = 0, sweepTicker = null;
    var rows = log.holdings.map(function(p){
      var mark = (typeof p.markPrice === "number") ? p.markPrice : p.buyPrice;
      var baseCost = cents(p.shares * p.buyPrice);
      var marketValue = cents(p.shares * mark);
      var pnl = marketValue - baseCost;
      if (p.cashEquivalent) {
        sweepInvested += baseCost;
        sweepUnrealized += pnl;
        sweepValue += marketValue;
        sweepTicker = p.ticker;
      } else {
        invested += baseCost;
        unrealized += pnl;
        positionsValue += marketValue;
      }
      return { position: p, mark: mark, baseCost: baseCost,
               marketValue: marketValue, pnl: pnl };
    });
    log.closed.forEach(function(t){
      realized += cents(t.shares * t.sellPrice) - cents(t.shares * t.buyPrice);
    });
    var cash = log.capital - invested - sweepInvested + realized;
    var accountValue = log.capital + realized + unrealized + sweepUnrealized;
    var returnPct = log.capital ? (accountValue / log.capital - 1) * 100 : 0;
    return {
      rows: rows,
      invested: invested, unrealized: unrealized, realized: realized,
      sweepInvested: sweepInvested, sweepUnrealized: sweepUnrealized,
      sweepValue: sweepValue, sweepTicker: sweepTicker,
      positionsValue: positionsValue,
      cash: cash, accountValue: accountValue,
      returnPct: returnPct, returnPctRounded: roundPct2(returnPct)
    };
  }
  function pctOfAccount(account, v){
    return account.accountValue
      ? (v / account.accountValue * 100).toFixed(2) + "%" : "—";
  }

  /* Profit / Loss summary: open stock winners vs losers (the cash
     sweep is excluded; its P&L shows in its Assets row). */
  function profitLoss(account){
    var profit = 0, loss = 0, winners = [], losers = [];
    account.rows.forEach(function(r){
      if (r.position.cashEquivalent) return;
      if (Math.round(r.pnl * 100) > 0) { profit += r.pnl; winners.push(r.position.ticker); }
      else if (Math.round(r.pnl * 100) < 0) { loss += r.pnl; losers.push(r.position.ticker); }
    });
    return { profit: profit, loss: loss, winners: winners, losers: losers };
  }

  /* Orders from the transaction log, newest first: a BUY for every
     holding and every closed trade, plus a SELL for every closed
     trade. Orders placed at the same time keep their listed order. */
  function buildOrders(log){
    var orders = [];
    log.holdings.forEach(function(p){
      orders.push({
        sort: p.boughtSort || "", seq: orders.length, side: "BUY",
        when: p.boughtLabel, ticker: p.ticker, shares: p.shares,
        price: p.buyPrice, stop: p.stop, target: p.target,
        status: "Bought", statusClass: "bought", executed: true, why: p.why
      });
    });
    log.closed.forEach(function(t){
      orders.push({
        sort: t.boughtSort || "", seq: orders.length, side: "BUY",
        when: t.boughtLabel, ticker: t.ticker, shares: t.shares,
        price: t.buyPrice, stop: t.stop, target: t.target,
        status: "Bought", statusClass: "bought", executed: true, why: t.why
      });
      orders.push({
        sort: t.soldSort || "", seq: orders.length, side: "SELL",
        when: t.soldLabel, ticker: t.ticker, shares: t.shares,
        price: t.sellPrice, stop: null, target: null,
        status: "Sold", statusClass: "sold", executed: true, why: t.sellWhy,
        pnl: t.shares * (t.sellPrice - t.buyPrice)
      });
    });
    orders.sort(function(a, b){
      if (a.sort !== b.sort) return a.sort < b.sort ? 1 : -1;
      return a.seq - b.seq;
    });
    return orders;
  }
  /* Order History filter: "all" / "bought" / "sold" (no "open" —
     market-price buys, no pending orders). */
  function filterOrders(orders, filter){
    return orders.filter(function(o){
      if (filter === "bought") return o.side === "BUY";
      if (filter === "sold") return o.side === "SELL";
      return true;
    });
  }
  /* Transaction History: every executed order, oldest first. */
  function chronologicalTransactions(orders){
    return orders.filter(function(o){ return o.executed === true; })
      .sort(function(a, b){
        if (a.sort !== b.sort) return a.sort < b.sort ? -1 : 1;
        return a.seq - b.seq;
      });
  }

  /* Time-range windows (3M / 1Y / 2025 / YTD / Max), anchored to
     the latest account point. A window with no points stays empty —
     no invented history. */
  function rangeWindow(points, range){
    var latest = parseDate(points[points.length - 1].date);
    var start, end = latest;
    if (range === "3M") {
      start = new Date(Date.UTC(latest.getUTCFullYear(), latest.getUTCMonth() - 3, latest.getUTCDate()));
    } else if (range === "1Y") {
      start = new Date(Date.UTC(latest.getUTCFullYear() - 1, latest.getUTCMonth(), latest.getUTCDate()));
    } else if (range === "2025") {
      start = new Date(Date.UTC(2025, 0, 1));
      end = new Date(Date.UTC(2025, 11, 31));
    } else if (range === "YTD") {
      start = new Date(Date.UTC(latest.getUTCFullYear(), 0, 1));
    } else { // Max
      start = parseDate(points[0].date);
    }
    return { start: start, end: end };
  }

  /* Return series for a range: account and each index rebased to
     0% at the first point inside the window (today that first
     point is the account's first day, so every index starts at
     0.00% on the same origin as the account line). Index closes
     align with points by index; a missing level is null, never
     interpolated or invented. */
  function returnSeries(performance, range){
    var allPoints = performance.points;
    var win = rangeWindow(allPoints, range);
    var idx = [];
    allPoints.forEach(function(pt, i){
      var d = parseDate(pt.date);
      if (d >= win.start && d <= win.end) idx.push(i);
    });
    var points = idx.map(function(i){ return allPoints[i]; });
    var accountStartLabel = allPoints[0].dateLabel;
    if (!points.length) {
      return { empty: true, points: [], accountPct: [],
               indexPct: performance.indexSeries.map(function(){ return []; }),
               lastPct: null, accountStartLabel: accountStartLabel };
    }
    var baseValue = points[0].value;
    var accountPct = points.map(function(pt){
      return (pt.value / baseValue - 1) * 100;
    });
    var indexPct = performance.indexSeries.map(function(series){
      var base = null;
      return idx.map(function(i){
        var close = series.closes[i];
        if (typeof close !== "number") return null;
        if (base === null) base = close;
        return (close / base - 1) * 100;
      });
    });
    return { empty: false, points: points, accountPct: accountPct,
             indexPct: indexPct,
             lastPct: accountPct[accountPct.length - 1],
             accountStartLabel: accountStartLabel };
  }
  function indexLastPcts(indexPct){
    return indexPct.map(function(pcts){
      var known = pcts.filter(function(v){ return v !== null; });
      return known.length ? known[known.length - 1] : null;
    });
  }
  /* Chart y-domain from the data (account + visible indexes + 0%),
     padded, ticks every 0.5% (wider step if the range grows). */
  function chartDomain(accountPct, indexPct, indexSeries, visible){
    var values = accountPct.concat([0]);
    indexSeries.forEach(function(series, si){
      if (!visible[series.id]) return;
      indexPct[si].forEach(function(v){ if (v !== null) values.push(v); });
    });
    var minV = Math.min.apply(null, values), maxV = Math.max.apply(null, values);
    var step = 0.5;
    while ((maxV - minV) / step > 6) step *= 2;
    var yMin = Math.floor((minV - step * 0.4) / step) * step;
    var yMax = Math.ceil((maxV + step * 0.4) / step) * step;
    if (yMax === yMin) { yMax += step; yMin -= step; }
    return { step: step, yMin: yMin, yMax: yMax };
  }
  /* Latest day change from the performance points. */
  function dayChange(points){
    if (points.length < 2) return null;
    var last = points[points.length - 1], prev = points[points.length - 2];
    return { amount: last.value - prev.value, last: last, prev: prev };
  }

  return {
    cents: cents, fmtUSD: fmtUSD, fmtSignedUSD: fmtSignedUSD,
    fmtPrice: fmtPrice, fmtPct: fmtPct, roundPct2: roundPct2,
    pnlClass: pnlClass, pnlPctText: pnlPctText, escapeAttr: escapeAttr,
    MONTH_NAMES: MONTH_NAMES, parseDate: parseDate, fmtDate: fmtDate,
    computeAccount: computeAccount, pctOfAccount: pctOfAccount,
    profitLoss: profitLoss,
    buildOrders: buildOrders, filterOrders: filterOrders,
    chronologicalTransactions: chronologicalTransactions,
    rangeWindow: rangeWindow, returnSeries: returnSeries,
    indexLastPcts: indexLastPcts, chartDomain: chartDomain,
    dayChange: dayChange
  };
})();
