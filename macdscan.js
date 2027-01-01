/* 📡 MACD 全市场扫描（老大 2026-12-23：「全市场看一遍、优选今天适合买什么」→ 做进 App 与网页）
   数据：macd_scan.py → macd_scan.json（全市场 A 股日线 5 种 MACD 规则 + 样本外检验 + 今日名单）。
   #/macdscan：结论卡（样本外检验是否成立）→ 今日名单 → 规则说明 → 样本外对比表。 */
(function () {
  const A = window.__APP;
  const { app, esc, FAIL, DISC, getJSON } = A;
  const $ = (s, r) => (r || document).querySelector(s);
  if (!document.getElementById("ms-css")) {
    const st = document.createElement("style"); st.id = "ms-css";
    st.textContent = `
.ms-v{background:var(--card);border:1px solid var(--line);border-left:5px solid #d97706;border-radius:var(--r);padding:12px 14px;margin:0 0 12px}
.ms-v b.w{display:block;font-size:17px;font-weight:800;margin-bottom:4px}
.ms-v p{margin:5px 0;font-size:13.5px;line-height:1.7}
.ms-warn{background:#fffbeb;border:1px solid #fcd34d;border-radius:10px;padding:10px 12px;font-size:13px;line-height:1.7;margin:0 0 12px}
.ms-wrap{overflow-x:auto;-webkit-overflow-scrolling:touch;border:1px solid var(--line);border-radius:10px;background:var(--card);margin-bottom:12px}
.ms-tb{border-collapse:collapse;font-size:12.5px;min-width:620px;width:100%}
.ms-tb th,.ms-tb td{padding:7px 8px;border-bottom:1px solid var(--line);text-align:right;white-space:nowrap;font-variant-numeric:tabular-nums}
.ms-tb th:first-child,.ms-tb td:first-child{text-align:left;position:sticky;left:0;background:var(--card)}
.ms-tb th{font-size:11.5px;color:var(--sub);font-weight:700;background:var(--soft)}
.ms-up{color:var(--up,#d93a3a)}.ms-dn{color:var(--down,#1f9d55)}
.ms-rules{display:flex;gap:6px;flex-wrap:wrap}
.ms-r{display:inline-block;font-size:11.5px;font-weight:700;padding:1px 6px;border-radius:5px;background:rgba(217,58,58,.10);color:var(--up,#d93a3a);margin:1px 0}
.ms-r small{font-weight:400;color:var(--sub);margin-left:3px}
`;
    document.head.appendChild(st);
  }
  const pc = (x) => (x == null ? "—" : (x > 0 ? "+" : "") + Number(x).toFixed(2) + "%");

  function page() {
    document.title = "MACD 全市场扫描 · 小七投研";
    app.innerHTML = `<h1>📡 MACD 全市场扫描</h1>${A.LOADING()}`;
    getJSON("macd_scan.json", true).then((J) => {
      if (!J) { app.innerHTML = `<h1>📡 MACD 全市场扫描</h1>${FAIL()}`; return; }
      const c = J.compare || {};
      const good = c.pos_out != null && c.neg_out != null && c.pos_out > c.neg_out + 0.5;
      const rows = (J.today || []).map((t) => {
        const rs = (t.rules || []).map((r) => `<span class="ms-r">${esc(r.rule)}<small>后段 ${pc(r.avg_out)} · ${r.n_out}笔</small></span>`).join(" ");
        return `<tr><td>${A.stockLink ? A.stockLink(t.sym, t.name || t.sym) : esc(t.name || t.sym)}<small style="display:block;color:var(--sub2);font-size:11px">${esc(t.sym)}</small></td><td>${t.close != null ? t.close.toFixed(2) : "—"}</td><td>${t.dif != null ? t.dif.toFixed(3) : "—"}</td><td>${t.dea != null ? t.dea.toFixed(3) : "—"}</td><td style="text-align:left;white-space:normal"><div class="ms-rules">${rs}</div></td></tr>`;
      }).join("");
      const cmp = (c.rows || []).map((r) => `<tr><td>${esc(r.rule)}</td><td>${r.n}</td><td>${r.pos_n}</td><td class="${(r.pos_out || 0) >= 0 ? "ms-up" : "ms-dn"}">${pc(r.pos_out)}</td><td>${r.neg_n}</td><td class="${(r.neg_out || 0) >= 0 ? "ms-up" : "ms-dn"}">${pc(r.neg_out)}</td></tr>`).join("");
      app.innerHTML = `<h1>📡 MACD 全市场扫描 <a class="h2a" href="#/">首页 ›</a></h1>
        <div class="ms-v"><b class="w">${good ? "样本外检验：前期灵不灵，后段确实更好" : "结论：样本外检验没通过 —— 名单只能看，不能当买入依据"}</b>
          <p>把 5 种日线 MACD 规则在 <b>${J.n_stocks} 只 A 股</b>上跑了一遍（${J.n_rows} 个组合，已扣 ${J.fee}% 双边费），再用「${J.split} 以前选规则 → 之后验证」做真正的样本外检验：</p>
          <p>前期表现好的组，后段平均 <b class="${(c.pos_out || 0) >= 0 ? "ms-up" : "ms-dn"}">${pc(c.pos_out)}</b>；前期表现差的组，后段平均 <b class="${(c.neg_out || 0) >= 0 ? "ms-up" : "ms-dn"}">${pc(c.neg_out)}</b>。${good ? "两者有差距，规则可能有用。" : "两者几乎一样 —— <b>前期灵不灵，对后段没有预测力</b>。"}</p>
          <p style="color:var(--sub);font-size:12px">数据 ${esc(J.built)} · 日线到 ${esc((J.today && J.today[0] && J.today[0].date) || "")} 收盘 · 只是历史统计，不是买入建议</p></div>
        <div class="ms-warn">⚠️ 这份名单是「今天（${esc(J.built.slice(0, 10))}）刚触发金叉 / 上穿 0 轴 且 前期>0、后段>0」的股票，只作观察池。样本外检验没通过，<b>不等于该买</b>；盘中金叉要等收盘确认。</div>
        <h2>📋 今日触发名单（${J.n_today} 只）</h2>
        <div class="ms-wrap"><table class="ms-tb"><thead><tr><th>股票</th><th>收盘</th><th>DIF</th><th>DEA</th><th style="text-align:left">触发规则（后段均值 · 笔数）</th></tr></thead><tbody>${rows || '<tr><td colspan="5" style="text-align:left;color:var(--sub)">今天没有同时满足条件的股票</td></tr>'}</tbody></table></div>
        <h2>🔬 样本外对比：前期>0 组 vs 前期≤0 组 在后段的均值</h2>
        <div class="ms-wrap"><table class="ms-tb"><thead><tr><th>规则</th><th>组合</th><th>前期>0 组</th><th>后段均值</th><th>前期≤0 组</th><th>后段均值</th></tr></thead><tbody>${cmp}</tbody></table></div>
        <h2>📖 规则说明</h2>
        <div class="card" style="font-size:13px;line-height:1.8">
          <div><b>金叉→死叉</b>：DIF 上穿 DEA 买入，下穿卖出（平均拿 10~12 个交易日）</div>
          <div><b>金叉→8% 移动</b>：DIF 金叉买入，从买入后最高价回撤 8% 卖出</div>
          <div><b>水下金叉→8% 移动</b>：DIF、DEA 都在零轴下方时金叉买入，8% 移动止损</div>
          <div><b>上穿 0→下穿 0</b>：DIF 上穿零轴买入，下穿零轴卖出（平均拿 25 个交易日）</div>
          <div><b>上穿 0→8% 移动</b>：DIF 上穿零轴买入，8% 移动止损</div>
          <div style="color:var(--sub);margin-top:6px">成交口径：信号以该根 K 线收盘确认，下一根开盘价成交；扣 0.1% 双边费。数据：本地全市场日线缓存（腾讯前复权）。</div>
        </div>${DISC}`;
    }).catch(() => { app.innerHTML = `<h1>📡 MACD 全市场扫描</h1>${FAIL()}`; });
  }
  window.__mod_macdscan = { page };
})();
