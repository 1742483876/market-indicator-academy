/* 📊 多标的 MACD 回测汇总（老大 2026-12-23：把这两天的回测都做进 App 与网页）
   数据：macd_backtest.json（美股 10 只 + A股 15 只 ETF，各取复利前 8 的组合，2023-01 起样本内、未扣费）
   结论前置：样本外检验未通过，只能当参考。 */
(function () {
  const A = window.__APP;
  const { app, esc, FAIL, DISC, getJSON } = A;
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  if (!document.getElementById("mb-css")) {
    const st = document.createElement("style"); st.id = "mb-css";
    st.textContent = `
.mb-v{background:var(--card);border:1px solid var(--line);border-left:5px solid #d97706;border-radius:var(--r);padding:12px 14px;margin:0 0 12px}
.mb-v b.w{display:block;font-size:17px;font-weight:800;margin-bottom:4px}
.mb-v p{margin:5px 0;font-size:13.5px;line-height:1.7}
.mb-tabs{display:flex;gap:6px;margin:0 0 10px}
.mb-tabs button{flex:1;text-align:center;font-size:13.5px;font-weight:700;padding:8px 0;border-radius:9px;background:var(--soft);color:var(--sub);border:0;cursor:pointer}
.mb-tabs button.on{background:var(--brand);color:#fff}
.mb-wrap{overflow-x:auto;-webkit-overflow-scrolling:touch;border:1px solid var(--line);border-radius:10px;background:var(--card);margin-bottom:12px}
.mb-tb{border-collapse:collapse;font-size:12.5px;min-width:640px;width:100%}
.mb-tb th,.mb-tb td{padding:6px 8px;border-bottom:1px solid var(--line);text-align:right;white-space:nowrap;font-variant-numeric:tabular-nums}
.mb-tb th:first-child,.mb-tb td:first-child{text-align:left;position:sticky;left:0;background:var(--card);font-weight:700}
.mb-tb th{font-size:11.5px;color:var(--sub);background:var(--soft)}
.mb-up{color:var(--up,#d93a3a)}.mb-dn{color:var(--down,#1f9d55)}
.mb-h{font-size:15px;font-weight:800;margin:14px 0 4px}
`;
    document.head.appendChild(st);
  }
  function page() {
    document.title = "多标的 MACD 回测 · 小七投研";
    app.innerHTML = `<h1>📊 多标的 MACD 回测</h1>${A.LOADING()}`;
    getJSON("macd_backtest.json", true).then((J) => {
      if (!J) { app.innerHTML = `<h1>📊 多标的 MACD 回测</h1>${FAIL()}`; return; }
      const draw = (mkt) => {
        const list = J[mkt] || [];
        const rows = list.map((s) => {
          const its = (s.items || []).slice(0, 3).map((it) => `<tr><td>${esc(it.tf)} · ${esc(it.strat)}</td><td>${it.n}</td><td>${it.win}%</td><td class="${it.avg >= 0 ? "mb-up" : "mb-dn"}">${it.avg >= 0 ? "+" : ""}${it.avg.toFixed(2)}%</td><td class="${it.cum >= 0 ? "mb-up" : "mb-dn"}">${it.cum >= 0 ? "+" : ""}${Math.round(it.cum)}%</td><td>${it.mdd}%</td></tr>`).join("");
          return `<div class="mb-h">${esc(s.name)}</div><div class="mb-wrap"><table class="mb-tb"><thead><tr><th>周期 · 信号</th><th>笔数</th><th>胜率</th><th>每笔均值</th><th>复利</th><th>回撤</th></tr></thead><tbody>${its}</tbody></table></div>`;
        }).join("");
        return `<div class="mb-v"><b class="w">结论：样本外检验没通过，回测数字只能参考：</b><p>把 5 种日线 MACD 规则在 4,976 只 A 股上跑，再用「2024 年底前选规则 → 2025 年起验证」：前期表现好的组后段平均 +1.17%，前期表现差的组 +1.43%，几乎没有差别。下面这些「复利最高」的组合，都是把 2023-2026 全部数据算完挑出来的，不能当成能照着做的列表。</p></div>`
          + `<div class="mb-tabs"><button data-m="us" class="${mkt === "us" ? "on" : ""}">美股（10 只）</button><button data-m="cn" class="${mkt === "cn" ? "on" : ""}">A股 ETF（15 只）</button></div>` + rows;
      };
      app.innerHTML = `<h1>📊 多标的 MACD 回测 <a class="h2a" href="#/">首页 ›</a></h1>
        <p class="muted" style="font-size:12px">美股 10 只 + A股 15 只 ETF · 2023-01 起 · 样本内未扣费 · ${esc(J.built || "")}</p>
        <div id="mbbody"></div>${DISC}`;
      const body = $("#mbbody");
      body.innerHTML = draw("us");
      $$(".mb-tabs button").forEach((b) => b.addEventListener("click", () => { body.innerHTML = draw(b.dataset.m); bind(); }));
      function bind() { $$(".mb-tabs button").forEach((b) => b.addEventListener("click", () => { body.innerHTML = draw(b.dataset.m); bind(); })); }
      bind();
    }).catch(() => { app.innerHTML = `<h1>📊 多标的 MACD 回测</h1>${FAIL()}`; });
  }
  window.__mod_macdbt = { page };
})();
