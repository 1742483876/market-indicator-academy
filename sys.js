/* 🎯 SOXL/SOXS 交易系统 · 练盘 + 实时盯盘 #/sys（2026-12-04 老大：「我需要有一套交易系统……做成训练工具，给我真实的，
   可以切换分时线 1 分 5 分，我去实战演练；把你测出来最有用的指标给我；也做一套实时监控，真的有信号就弹消息通知我」）
   系统（system_lab.py 回测：SOXL+SOXS 2023–2026，54~56 次，每笔 +1.2%~+1.4%，胜率 52%~59%）：
     ① 开盘跳空 ≥3%  ② 9:30–10:00 又涨 ≥1%  ③ 10:00 时 15/30/60 分钟 MACD 的 DIF 都 >0
     → 10:00 买；止损 = 9:30–10:00 最低价（挂条件单）；15:55 前卖；中间不止盈、不因「冲不过」「死叉」卖。
   练盘：随机真实交易日（1 分钟线，可切 1 分 / 5 分），逐根推进；系统检查表实时打勾；收盘对照「系统这一天」和你的操作，
         自动记「系统外交易 / 卖早 / 跌破止损还拿着」三种错。
   实时：腾讯五日分时（1 分钟）同一套检查；页面开着时弹系统通知。离开页面也要提醒 → 本机 sys_monitor.py 推微信（PushPlus）。 */
(function () {
  const A = window.__APP;
  const { esc, getJSON, mk } = A;
  const sg = (v, d = 2) => (v == null || isNaN(v) ? "—" : (v > 0 ? "+" : v < 0 ? "−" : "") + Math.abs(v).toFixed(d) + "%");
  const cls = (v) => (v == null || isNaN(v) || Math.abs(v) < 0.005 ? "" : v > 0 ? "up" : "dn");
  const KEY = "xq_sys_v1";
  const FEE = 0.0006;
  const UP = "#e5484d", DN = "#1f9d55";
  const PANELS = ["MACD", "KDJ", "RSI", "CR", "ADX"];
  const LIVE = [["SOXL", "usSOXL.AM", "三倍做多半导体"], ["SOXS", "usSOXS.AM", "三倍做空半导体"]];
  let META = null, ROOT = null, chart = null, TIMER = null;
  const st = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } };
  const sv = (S) => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* 忽略 */ } };
  const hm = (m) => { const t = 570 + m; return `${String(Math.floor(t / 60)).padStart(2, "0")}:${String(t % 60).padStart(2, "0")}`; };
  const bj = () => new Date(Date.now() + 8 * 3600000).toISOString().slice(0, 10);

  if (!document.getElementById("sy-css")) {
    const el = document.createElement("style"); el.id = "sy-css";
    el.textContent = `.sy{max-width:980px}
.sy .modes{display:flex;flex-wrap:wrap;gap:6px;margin:2px 0 8px}
.sy .modes a{flex:none;border:1px solid var(--line);background:var(--card);border-radius:999px;padding:6px 12px;font-size:14px;color:var(--text);white-space:nowrap}
.sy .modes a.on{background:#1f2328;color:#fff;border-color:#1f2328}
.sy .hd{display:flex;align-items:flex-end;justify-content:space-between;gap:8px;margin:4px 2px}
.sy .big{font-size:32px;font-weight:900;line-height:1.05;font-variant-numeric:tabular-nums}.sy .big small{display:block;font-size:12px;font-weight:600;color:var(--sub);margin-top:2px}
.sy .hs{font-size:13px;color:var(--sub);text-align:right;line-height:1.45;font-variant-numeric:tabular-nums}.sy .hs b{color:var(--text)}
.sy .up{color:var(--up)}.sy .dn{color:var(--dn)}
.sy .tfs{display:inline-flex;border:1px solid var(--line);border-radius:9px;overflow:hidden;margin:2px 0 6px}
.sy .tfs button{border:0;background:var(--card);padding:6px 14px;font-size:14px;cursor:pointer;color:var(--text)}.sy .tfs button.on{background:#1f2328;color:#fff;font-weight:700}
.sy .ch{width:100%;height:400px;background:var(--card);border:1px solid var(--line);border-radius:12px}
@media (max-width:600px){.sy .ch{height:310px}.sy .big{font-size:27px}}
.sy .ck{background:var(--card);border:1px solid var(--line);border-radius:12px;padding:8px 12px;margin:8px 0}
.sy .ck .r{display:flex;justify-content:space-between;gap:8px;font-size:14px;padding:5px 0;border-bottom:1px dashed var(--line);line-height:1.5}.sy .ck .r:last-of-type{border-bottom:0}
.sy .ck .r b{font-variant-numeric:tabular-nums;white-space:nowrap}
.sy .vd{border-radius:10px;padding:9px 12px;margin:8px 0 2px;font-size:15px;font-weight:700;line-height:1.5}
.sy .vd small{display:block;font-weight:500;font-size:13px;margin-top:2px;opacity:.9}
.sy .vd.g{background:#e8f7ee;color:#11603a}.sy .vd.w{background:#f3f4f6;color:#374151}.sy .vd.y{background:#fff7e0;color:#7a5a00}.sy .vd.r{background:#fde8e8;color:#9b1c1c}
.sy .btns{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;margin:8px 0}
.sy .btns button{min-height:52px;border-radius:12px;border:0;font-size:16px;font-weight:800;cursor:pointer;color:#fff;touch-action:manipulation}
.sy .btns button small{display:block;font-size:11.5px;font-weight:600;opacity:.9}
.sy .btns .b{background:var(--up)}.sy .btns .s{background:var(--dn)}.sy .btns .n{background:#1f2328}.sy .btns .g{background:#eef0f3;color:var(--text)}
.sy .btns button:disabled{opacity:.35;cursor:default}
.sy .toast{font-size:13.5px;color:var(--sub);min-height:20px;margin:2px;line-height:1.5}
.sy .res{background:var(--card);border:1px solid var(--line);border-radius:14px;padding:12px 14px;margin:8px 0}.sy .res h3{margin:0 0 6px;font-size:17px}
.sy .kv{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;margin:8px 0}
.sy .kv div{background:var(--soft);border-radius:10px;padding:8px 10px}.sy .kv b{display:block;font-size:19px;font-variant-numeric:tabular-nums}.sy .kv span{font-size:12px;color:var(--sub)}
@media (max-width:430px){.sy .kv{grid-template-columns:repeat(2,minmax(0,1fr))}}
.sy .card2{background:var(--card);border:1px solid var(--line);border-left:5px solid #0ea5a4;border-radius:12px;padding:10px 14px;margin:8px 0}
.sy .card2 h4{margin:0 0 4px;font-size:15.5px}.sy .card2 p,.sy .card2 li{font-size:13.5px;line-height:1.7}.sy .card2 ol,.sy .card2 ul{margin:4px 0;padding-left:20px}
.sy .tbl{width:100%;border-collapse:collapse;font-size:13px;margin:6px 0}
.sy .tbl th,.sy .tbl td{border-bottom:1px solid var(--line);padding:5px 4px;text-align:right}.sy .tbl th:first-child,.sy .tbl td:first-child{text-align:left}.sy .tbl th{color:var(--sub);font-weight:600}
.sy .err{font-size:13.5px;line-height:1.7;margin:4px 0}
.sy .pill{display:inline-block;border-radius:999px;padding:1px 8px;font-size:12px;font-weight:700;margin-left:4px}
.sy .pill.ok{background:#e8f7ee;color:#11603a}.sy .pill.no{background:#fde8e8;color:#9b1c1c}.sy .pill.wait{background:#eef0f3;color:#4b5563}`;
    document.head.appendChild(el);
  }

  // ---------------------------------------------------------------- 指标
  function ema(x, n) { const o = new Array(x.length), a = 2 / (n + 1); o[0] = x[0]; for (let i = 1; i < x.length; i++) o[i] = o[i - 1] + (x[i] - o[i - 1]) * a; return o; }
  function sma(x, n) { const o = new Array(x.length); let s = 0; for (let i = 0; i < x.length; i++) { s += x[i]; if (i >= n) s -= x[i - n]; o[i] = s / Math.min(i + 1, n); } return o; }
  function kdj(B, n = 9) {
    const K = [], D = [], J = []; let k = 50, d = 50;
    for (let i = 0; i < B.length; i++) {
      let hi = -1e18, lo = 1e18;
      for (let j = Math.max(0, i - n + 1); j <= i; j++) { hi = Math.max(hi, B[j].h); lo = Math.min(lo, B[j].l); }
      const rsv = hi > lo ? (B[i].c - lo) / (hi - lo) * 100 : 50;
      k = (k * 2 + rsv) / 3; d = (d * 2 + k) / 3; K.push(k); D.push(d); J.push(3 * k - 2 * d);
    }
    return { K, D, J };
  }
  function rsi(c, n) {
    const out = []; let up = 0, dn = 0;
    for (let i = 0; i < c.length; i++) {
      const ch = i ? c[i] - c[i - 1] : 0, u = Math.max(ch, 0), v = Math.max(-ch, 0);
      up = i ? (up * (n - 1) + u) / n : u; dn = i ? (dn * (n - 1) + v) / n : v;
      out.push(100 - 100 / (1 + up / Math.max(1e-12, dn)));
    }
    return out;
  }
  function crv(B, n = 26) {
    const out = [];
    for (let i = 0; i < B.length; i++) {
      let cu = 0, cd = 0;
      for (let j = Math.max(0, i - n + 1); j <= i; j++) {
        const pm = j ? (B[j - 1].h + B[j - 1].l) / 2 : (B[j].h + B[j].l) / 2;
        cu += Math.max(0, B[j].h - pm); cd += Math.max(0, pm - B[j].l);
      }
      out.push(100 * cu / Math.max(1e-9, cd));
    }
    return out;
  }
  function adxv(B, n = 14) {
    const adx = [], pdi = [], ndi = [];
    let atr = 0, su = 0, sd = 0, ad = 0; const dxs = [];
    for (let i = 0; i < B.length; i++) {
      const pc = i ? B[i - 1].c : B[i].o, ph = i ? B[i - 1].h : B[i].h, pl = i ? B[i - 1].l : B[i].l;
      const tr = Math.max(B[i].h - B[i].l, Math.abs(B[i].h - pc), Math.abs(B[i].l - pc));
      const um = B[i].h - ph, dm = pl - B[i].l;
      const pdm = um > dm && um > 0 ? um : 0, ndm = dm > um && dm > 0 ? dm : 0;
      atr = (atr * (n - 1) + tr) / n; su = (su * (n - 1) + pdm) / n; sd = (sd * (n - 1) + ndm) / n;
      const p = 100 * su / Math.max(1e-9, atr), m = 100 * sd / Math.max(1e-9, atr);
      pdi.push(p); ndi.push(m);
      const dx = 100 * Math.abs(p - m) / Math.max(1e-9, p + m);
      dxs.push(dx); ad = i ? (ad * (n - 1) + dx) / n : dx; adx.push(ad);
    }
    return { adx, pdi, ndi };
  }
  function macd(c) { const e12 = ema(c, 12), e26 = ema(c, 26), dif = c.map((_, i) => e12[i] - e26[i]), dea = ema(dif, 9); return { dif, dea, hist: dif.map((v, i) => v - dea[i]) }; }
  // 1 分钟 → tf 分钟（按天、按开盘后分钟数切块，和回测 bars() 一样）；e = 这一块最后一根 1 分钟的下标
  function agg(M, tf, upto) {
    const out = [];
    let cur = null;
    for (let i = 0; i <= upto; i++) {
      const x = M[i], g = x.day + "|" + Math.floor(x.m / tf), ri = x.ri == null ? i : x.ri;
      if (!cur || cur.g !== g) { cur = { g, o: x.o, h: x.h, l: x.l, c: x.c, v: x.v, m: Math.floor(x.m / tf) * tf, day: x.day, e: ri, s: ri, ext: !!x.ext }; out.push(cur); }
      else { cur.h = Math.max(cur.h, x.h); cur.l = Math.min(cur.l, x.l); cur.c = x.c; cur.v += x.v; if (ri >= 0) { if (cur.s < 0) cur.s = ri; cur.e = ri; } }
    }
    return out;
  }
  // 常规 + 盘前盘后合并到 cut（[day, m]，不含）为止
  function merged(q, upto, cut) {
    const R = q.M.slice(0, upto + 1);
    const X = (q.XM || []).filter((x) => x.day < cut[0] || (x.day === cut[0] && x.m < cut[1]));
    return R.concat(X).sort((a, b) => a.day - b.day || a.m - b.m);
  }
  // 1 分钟下标 i 时刻：tf 分钟 DIF>0 吗（只用已经走完的块：这一块在 i 时刻已到最后一分钟才算）
  function difUp(M, tf, i) {
    const B = agg(M, tf, M.length - 1);       // 用完整块的边界判断「走完没有」
    const done = B.filter((b) => b.e <= i && blockEnd(M, b, tf) <= i);
    if (done.length < 30) return null;
    const c = done.map((b) => b.c), d = macd(c);
    return d.dif[d.dif.length - 1] > 0;
  }
  function blockEnd(M, b, tf) {
    // 这一块理论上的最后一分钟（块末 m = 块首 m + tf − 1，收盘前截断）对应的下标；数据缺就用实际末尾
    const endM = Math.min(b.m + tf - 1, 389);
    let j = b.s; while (j + 1 < M.length && M[j + 1].day === b.day && M[j + 1].m <= endM) j++;
    return M[j].m >= endM || (j + 1 < M.length && M[j + 1].day !== b.day) ? j : 1e9;
  }

  // 预计能到多少（targets_lab.py：系统 A 55 笔；止损前最大涨幅中位 +3.0%；先到 +5% 34%、+8% 15%、+10% 9%；
  // 2×ATR 目标 58% 到达、3×ATR 42%；ATR 越大实际涨得越多：ATR 推算的远近三档，实际中位涨幅 1.8% / 1.9% / 5.0%）
  function atr5(M, i) {
    const B = agg(M, 5, i).filter((b) => !b.ext).slice(-15);
    if (B.length < 3) return null;
    let s = 0; for (let k = 1; k < B.length; k++) s += Math.max(B[k].h - B[k].l, Math.abs(B[k].h - B[k - 1].c), Math.abs(B[k].l - B[k - 1].c));
    return s / (B.length - 1);
  }
  function targetHTML(px, a, unit) {
    const f = (v) => (unit ? "$" + (v * unit).toFixed(2) : v.toFixed(2));
    const pct = (v) => sg((v / px - 1) * 100);
    const rows = [["第一目标 · 入场 + 2×ATR", px + 2 * a, "58%"], ["第二目标 · 入场 + 3×ATR", px + 3 * a, "42%"], ["+5%", px * 1.05, "34%"], ["+8%", px * 1.08, "15%"], ["+10%", px * 1.10, "9%"]];
    return `<div class="ck" style="border-left:5px solid #7c3aed"><div class="r"><span><b>🎯 预计能到多少</b>（5 分钟 ATR ${(a / px * 100).toFixed(2)}%）</span><b>历史到达率</b></div>
      ${rows.map(([n, v, p]) => `<div class="r"><span>${n}</span><b>${f(v)}（${pct(v)}）· ${p}</b></div>`).join("")}
      <div class="r"><span class="muted" style="font-size:12.5px">规则仍是拿到 15:55（每笔 +1.3%）。到了第一目标想落袋，最多先卖一半；全卖在第一目标，回测每笔只剩约 +0.2%。</span></div></div>`;
  }

  // 系统检查（today 起点 k0；i = 当前 1 分钟下标）
  function check(q, i, mask) {
    const k0 = q.k0, M = q.M, op = M[k0].o, pc = 100;
    const gap = (op / pc - 1) * 100;
    const ex = q.ext || {};
    const r = { gap, ok1: gap >= 3, at10: i >= k0 + 29, up30: null, ok2: null, mt: [null, null, null], ok3: null, sig: false, stop: null, ex, fade: !!(gap >= 3 && ex.pm != null && ex.pm <= -1) };
    if (i >= k0) {
      const j = Math.min(i, k0 + 29);
      r.up30 = (M[j].c / op - 1) * 100;
      const mk2 = mask ? mask[j - k0] : null;
      if (mk2 != null) r.mt = [!!(mk2 & 1), !!(mk2 & 2), !!(mk2 & 4)];
      let lo = 1e9; for (let k = k0; k <= j; k++) lo = Math.min(lo, M[k].l); r.stop = lo;
    }
    if (r.at10) {
      r.ok2 = r.up30 >= 1;
      r.ok3 = r.mt.every((x) => x === true);
      r.sig = r.ok1 && r.ok2 && r.ok3 && !r.fade;
    }
    return r;
  }

  // ---------------------------------------------------------------- 图
  function draw(el, M, upto, tf, o) {
    o = o || {};
    const PANEL = o.panel || "MACD";
    o = o || {};
    const L = o.full || M.slice(0, upto + 1);
    const B = agg(L, tf, L.length - 1), n = B.length;
    // MACD 只用常规时段算（ext_lab：把盘前盘后算进去，系统每笔从 +1.5% 掉到 +0.6%），盘前盘后那几根不画
    const RB = agg(M.slice(0, upto + 1), tf, upto);
    const rc_ = RB.map((b) => b.c);
    const rd = macd(rc_); const kj = kdj(RB); const r6 = rsi(rc_, 6), r12 = rsi(rc_, 12), r24 = rsi(rc_, 24);
    const crr = crv(RB); const ax_ = adxv(RB);
    const ma5 = sma(rc_, 5), ma20 = sma(rc_, 20), ma60 = sma(rc_, 60);
    const sd20 = rc_.map((_, i) => { const s = rc_.slice(Math.max(0, i - 19), i + 1), m = s.reduce((a, b) => a + b, 0) / s.length; return Math.sqrt(s.reduce((a, b) => a + (b - m) ** 2, 0) / s.length); });
    const mp_ = {};
    RB.forEach((b, k) => (mp_[b.g] = k));
    const d = { dif: B.map((b) => (b.ext ? null : rd.dif[mp_[b.g]])), dea: B.map((b) => (b.ext ? null : rd.dea[mp_[b.g]])), hist: B.map((b) => (b.ext ? null : rd.hist[mp_[b.g]])) };
    const lab = B.map((b) => (o.reveal ? "" : "") + hm(b.m));
    const ser = [{ name: "K", type: "candlestick", data: B.map((b) => (b.ext ? { value: [b.o, b.c, b.l, b.h], itemStyle: { color: "#c9cdd4", color0: "#9aa1ab", borderColor: "#b0b6bf", borderColor0: "#8a919b" } } : [b.o, b.c, b.l, b.h])), xAxisIndex: 0, yAxisIndex: 0, barMaxWidth: 8,
      itemStyle: { color: UP, color0: DN, borderColor: UP, borderColor0: DN },
      markLine: { symbol: "none", silent: true, data: [], label: { fontSize: 9 } }, markPoint: { data: [], symbolSize: 22, label: { fontSize: 10, fontWeight: 700, color: "#fff" } } }];
    // 主图均线 / 布林（盘前盘后那几根不画，避免指标被低流动性时段拉歪）
    const m5 = B.map((b) => (b.ext ? null : ma5[mp_[b.g]]));
    const m20 = B.map((b) => (b.ext ? null : ma20[mp_[b.g]]));
    const m60 = B.map((b) => (b.ext ? null : ma60[mp_[b.g]]));
    const bbU = B.map((b, k) => (b.ext ? null : ma20[mp_[b.g]] + 2 * sd20[mp_[b.g]]));
    const bbL = B.map((b, k) => (b.ext ? null : ma20[mp_[b.g]] - 2 * sd20[mp_[b.g]]));
    if (o.ma !== false) {
      [[m5, "#f0a020", 1], [m20, "#a855f7", 1.2], [m60, "#0891b2", 1.2]].forEach(([d_, col, w]) =>
        ser.push({ name: "MA", type: "line", data: d_, showSymbol: false, connectNulls: true, lineStyle: { width: w, color: col }, xAxisIndex: 0, yAxisIndex: 0, silent: true }));
      if (o.boll) ['上轨', '下轨'].forEach((nm, j) => ser.push({ name: nm, type: "line", data: j ? bbL : bbU, showSymbol: false, connectNulls: true,
        lineStyle: { width: 0.9, color: "#94a3b8", type: "dashed" }, xAxisIndex: 0, yAxisIndex: 0, silent: true }));
    }
    ser.push({ name: "量", type: "bar", data: B.map((b) => ({ value: b.v, itemStyle: { color: b.ext ? "#c9cdd4" : b.c >= b.o ? UP : DN, opacity: .6 } })), xAxisIndex: 1, yAxisIndex: 1, barMaxWidth: 7, silent: true });
    // 副图：MACD / KDJ / RSI / CR / ADX / EMV 任选
    const at = (arr) => B.map((b) => (b.ext ? null : arr[mp_[b.g]]));
    const line = (nm, data, col, w = 1) => ser.push({ name: nm, type: "line", data: data.map((v) => (v == null ? null : +v.toFixed(3))), connectNulls: true,
      showSymbol: false, lineStyle: { width: w, color: col }, xAxisIndex: 2, yAxisIndex: 2, silent: true });
    const zero = { data: [{ yAxis: 0 }], symbol: "none", silent: true, lineStyle: { color: "#9aa1ab", width: .8 }, label: { show: false } };
    if (PANEL === "KDJ") {
      line("K", at(kj.K), "#1f2328", 1.2); line("D", at(kj.D), "#f0a020", 1.2); line("J", at(kj.J), "#a855f7", 1);
      const lastK = () => ser.filter((x) => x.xAxisIndex === 2).slice(-1)[0];
      lastK().markLine = { symbol: "none", silent: true, data: [{ yAxis: 80 }, { yAxis: 20 }], lineStyle: { color: "#d9d9d9", type: "dashed", width: .8 }, label: { fontSize: 8, color: "#9aa1ab" } };
    } else if (PANEL === "RSI") {
      line("RSI6", at(r6), "#1f2328", 1.2); line("RSI12", at(r12), "#f0a020", 1); line("RSI24", at(r24), "#0891b2", 1);
      ser[ser.length - 1].markLine = { symbol: "none", silent: true, data: [{ yAxis: 70 }, { yAxis: 30 }], lineStyle: { color: "#d9d9d9", type: "dashed", width: .8 }, label: { fontSize: 8, color: "#9aa1ab" } };
    } else if (PANEL === "CR") {
      line("CR", at(crr), "#7c3aed", 1.2);
      ser[ser.length - 1].markLine = { symbol: "none", silent: true, data: [{ yAxis: 100 }, { yAxis: 150 }], lineStyle: { color: "#d9d9d9", type: "dashed", width: .8 }, label: { fontSize: 8, color: "#9aa1ab" } };
    } else if (PANEL === "ADX") {
      line("ADX", at(ax_.adx), "#1f2328", 1.4); line("+DI", at(ax_.pdi), UP, 1); line("−DI", at(ax_.ndi), DN, 1);
      ser[ser.length - 1].markLine = { symbol: "none", silent: true, data: [{ yAxis: 25 }], lineStyle: { color: "#d9d9d9", type: "dashed", width: .8 }, label: { fontSize: 8, color: "#9aa1ab" } };
    } else {
      ser.push({ name: "柱", type: "bar", data: d.hist.map((v) => (v == null ? null : { value: +v.toFixed(3), itemStyle: { color: v >= 0 ? UP : DN } })), xAxisIndex: 2, yAxisIndex: 2, barMaxWidth: 4, silent: true, markLine: zero });
      line("DIF", d.dif, "#1f2328", 1); line("DEA", d.dea, "#f0a020", 1);
    }
    const ml = ser[0].markLine.data, mp = ser[0].markPoint.data;
    if (o.markNight !== false) {
      for (let k = 1; k < B.length; k++) {
        if (B[k].ext || B[k - 1].ext) continue;
        if (B[k].day !== B[k - 1].day) mp.push({ coord: [k, B[k].l], value: "🌙夜盘跳空", symbol: "rect", symbolSize: [46, 14], symbolOffset: [0, 16],
          itemStyle: { color: "#6366f1" }, label: { fontSize: 8, color: "#fff" } });
      }
    }
    if (o.pc != null) ml.push({ yAxis: o.pc, lineStyle: { color: "#9aa1ab", type: "dotted" }, label: { formatter: "昨收", color: "#6b7280" } });
    if (o.stop != null) ml.push({ yAxis: o.stop, lineStyle: { color: "#d97706", type: "dashed" }, label: { formatter: "止损", color: "#b45309" } });
    const bi = (i1) => B.findIndex((b) => !b.ext && b.s <= i1 && b.e >= i1);
    (o.fills || []).forEach((f) => { const k = bi(f.i); if (k < 0) return; const b = f.side === "b";
      mp.push({ coord: [k, b ? B[k].l : B[k].h], value: b ? "买" : "卖", symbol: "pin", symbolRotate: b ? 180 : 0, symbolOffset: [0, b ? 12 : -12], itemStyle: { color: b ? UP : DN } }); });
    if (o.sys) { const k = bi(o.sys); if (k >= 0) mp.push({ coord: [k, B[k].l], value: "系", symbol: "circle", symbolSize: 16, symbolOffset: [0, 16], itemStyle: { color: "#0ea5a4" } }); }
    const span = o.span || (tf === 1 ? 120 : 90);
    const ax = (gi, show) => ({ type: "category", gridIndex: gi, data: lab, axisLine: { lineStyle: { color: "#e7e9ee" } }, axisTick: { show: false }, axisLabel: { show, color: "#9aa1ab", fontSize: 10, hideOverlap: true } });
    const yx = (gi, k) => ({ scale: true, gridIndex: gi, splitNumber: k, position: "right", axisLabel: { color: "#9aa1ab", fontSize: 10 }, splitLine: { lineStyle: { color: "#eef0f3" } } });
    const opt = { animation: false, grid: [{ left: 4, right: 46, top: 8, height: "52%" }, { left: 4, right: 46, top: "61%", height: "13%" }, { left: 4, right: 46, top: "77%", height: "18%" }],
      xAxis: [ax(0, false), ax(1, false), ax(2, true)], yAxis: [yx(0, 4), yx(1, 1), yx(2, 2)],
      graphic: [{ type: "text", left: 8, top: "59.5%", style: { text: "量（股）", fill: "#9aa1ab", fontSize: 10 } },
        { type: "text", left: 8, top: "75.5%", style: { text: PANEL, fill: "#9aa1ab", fontSize: 10, fontWeight: "bold" } },
        { type: "text", left: 8, top: 6, style: { text: "MA5 / MA20 / MA60" + (o.boll ? " · 布林" : ""), fill: "#9aa1ab", fontSize: 10 } }],
      dataZoom: [{ type: "inside", xAxisIndex: [0, 1, 2], startValue: Math.max(0, n - span), endValue: n - 1, minValueSpan: 10 }],
      tooltip: { trigger: "axis", axisPointer: { type: "cross" }, confine: true, textStyle: { fontSize: 11 },
        formatter: (ps) => { const p = ps.find((x) => x.seriesName === "K"); if (!p) return ""; const b = B[p.dataIndex];
          const seg = b.m < 0 ? "盘前 " : b.m >= 390 ? "盘后 " : "";
          return `${seg}${hm(b.m)}<br>开 ${b.o.toFixed(2)} 收 ${b.c.toFixed(2)}<br>高 ${b.h.toFixed(2)} 低 ${b.l.toFixed(2)}<br>较昨收 ${sg((b.c / (o.pc || 100) - 1) * 100)}`; } },
      series: ser };
    if (!chart || chart.isDisposed && chart.isDisposed()) chart = mk(el);
    chart.setOption(opt, true);
  }

  // ---------------------------------------------------------------- 检查表 HTML
  function checkHTML(r, phase, extra) {
    const p = (ok) => (ok == null ? '<span class="pill wait">待定</span>' : ok ? '<span class="pill ok">✓</span>' : '<span class="pill no">✗</span>');
    const mt = r.mt.map((v, j) => `${["15", "30", "60"][j]}分${v == null ? "—" : v ? "✓" : "✗"}`).join(" ");
    let vd;
    if (phase === "pre") vd = `<div class="vd w">还没开盘</div>`;
    else if (!r.ok1) vd = `<div class="vd w">⚪ 今天不是系统日：跳空不到 3%<small>系统今天什么都不做。看到拉升想追？回测里「追拉升」501 次每笔 +0.25%、最差一笔 −18%、浮亏超 8% 的占 7%。</small></div>`;
    else if (!r.at10) vd = `<div class="vd y">🟡 候选日：高开 ${r.gap.toFixed(1)}%，等到 10:00 再判断<small>开盘前 30 分钟不要动，大涨日最低点一般在 9:36 左右。</small></div>`;
    else if (r.sig) vd = `<div class="vd g">🟢 买入信号：10:00 买，止损 ${r.stop.toFixed(2)}（${sg((r.stop / extra.px - 1) * 100)}），拿到 15:55<small>中间不止盈、不因为冲不过或 MACD 死叉卖。</small></div>`;
    else vd = `<div class="vd w">⚪ 10:00 检查没通过，今天不做<small>${!r.ok2 ? "开盘后 30 分钟没继续涨（高开但没人接）" : "大级别 MACD 还没站上零轴（多半是隔夜消息，开完就散）"}。看到后面拉起来也不追。</small></div>`;
    const ex = r.ex || {};
    const exRow = ex.ah == null && ex.on == null ? "" : `<div class="r"><span>🌙 昨夜到今早：盘后 ${sg(ex.ah)} · 夜盘 ${ex.on == null ? "—" : sg(ex.on)} · 盘前 ${ex.pm == null ? "—" : sg(ex.pm)}</span><b>${r.fade ? '<span class="pill no">盘前回落 ✗</span>' : ex.pm != null && r.ok1 ? '<span class="pill ok">盘前没回落 ✓</span>' : ""}</b></div>`;
    if (r.fade && phase !== "pre") vd = `<div class="vd r">⛔ 高开但盘前在回落（盘前段 ${sg(ex.pm)}），今天不做<small>回测：高开 ≥3% 而盘前回落 ≥1% 的 25 次，开盘买拿到收盘每笔 −4.2%，胜率 28%。跳空是昨晚盘后/夜盘造的，盘前已经在跑。</small></div>`;
    return `<div class="ck">${exRow}<div class="r"><span>① 开盘跳空 ≥3%</span><b>${phase === "pre" ? "—" : sg(r.gap)} ${p(phase === "pre" ? null : r.ok1)}</b></div>
      <div class="r"><span>② 9:30–10:00 又涨 ≥1%</span><b>${r.up30 == null ? "—" : sg(r.up30)} ${p(r.ok2)}</b></div>
      <div class="r"><span>③ 15/30/60 分钟 DIF 都在零轴上</span><b>${mt} ${p(r.ok3)}</b></div>
      ${vd}</div>`;
  }

  // ---------------------------------------------------------------- 练盘
  function prep(q) {
    if (q.M) return q;
    q.M = q.o.map((_, i) => ({ o: q.o[i] / 100, h: q.h[i] / 100, l: q.l[i] / 100, c: q.c[i] / 100, v: q.v[i], m: q.m[i], day: q.dd[i], ri: i }));
    const X = q.X || { m: [] };
    q.XM = X.m.map((_, i) => ({ o: X.o[i] / 100, h: X.h[i] / 100, l: X.l[i] / 100, c: X.c[i] / 100, v: X.v[i], m: X.m[i], day: X.dd[i], ri: -1, ext: 1 }));
    q.info = JSON.parse(decodeURIComponent(escape(atob(q.x))));
    return q;
  }

  function playView(root, q, mode) {
    const M = q.M, k0 = q.k0, END = M.length - 1, LAST = END - 5;      // 15:55 那一分钟
    const S0 = st();
    const G = { panel: S0.panel || "MACD", ext: S0.ext !== false, i: k0 - 1, tf: S0.tf || 5, cash: 1, sh: 0, cost: 0, fills: [], trips: [], cur: null, autostop: S0.autostop !== false, stopPx: null,
      err: { outside: 0, early: 0, nostop: 0 }, msg: "", sysBuy: null, flagged: {} };
    const eqv = (i) => G.cash + G.sh * M[i].c;
    function fill(side, frac, t, price) {
      const p = price != null ? price : M[t].o, e0 = G.cash + G.sh * p;
      if (side === "b") {
        const want = e0 * frac - G.sh * p; if (want <= e0 * 0.01) return false;
        const amt = Math.min(want, G.cash), sh = amt / (p * (1 + FEE));
        G.cost = (G.cost * G.sh + amt) / (G.sh + sh); G.sh += sh; G.cash -= amt;
        if (!G.cur) G.cur = { i: t, inv: 0, out: 0 }; G.cur.inv += amt;
        const r = check(q, t - 1, q.mask);
        if (!(r.sig && t <= k0 + 40)) { G.err.outside++; G.msg = "⚠️ 这是系统外交易：系统现在没有买入信号。"; }
        if (G.autostop) { let lo = 1e9; for (let k = k0; k < t; k++) lo = Math.min(lo, M[k].l); G.stopPx = r.sig ? r.stop : lo; }
      } else {
        if (G.sh <= 0) return false;
        const sh = frac >= 1 ? G.sh : G.sh * frac, got = sh * p * (1 - FEE);
        G.sh -= sh; G.cash += got; G.cur.out += got;
        const r = check(q, t - 1, q.mask);
        if (r.sig && t < LAST && M[t].o > (G.stopPx || 0) && !G.flagged.early) { G.err.early++; G.flagged.early = 1; G.msg = "⚠️ 系统信号日没到 15:55 就卖了——大涨日最高点 72% 在 14:00 以后。"; }
        if (G.sh < 1e-9) { G.sh = 0; G.trips.push({ pnl: G.cur.out / G.cur.inv - 1 }); G.cur = null; G.cost = 0; G.stopPx = null; }
      }
      G.fills.push({ i: t, side, frac });
      return true;
    }
    function advance(to) {
      while (G.i < to && G.i < END) {
        const t = G.i + 1;
        G.i = t;
        if (G.sh > 0 && G.stopPx != null && M[t].l <= G.stopPx) {
          if (G.autostop) { fill("s", 1, t, Math.min(M[t].o, G.stopPx)); G.msg = `🛡 止损单成交 ${G.stopPx ? "" : ""}（${M[t].l.toFixed(2)} 碰到止损）`; return; }
          else if (!G.flagged.nostop) { G.flagged.nostop = 1; G.err.nostop++; G.msg = "🔴 跌破止损了！没挂止损单，要你自己卖。"; return; }
        }
        if (t >= LAST && G.sh > 0) { fill("s", 1, t); G.msg = "🔔 15:55 自动平仓（三倍 ETF 不隔夜）"; }
        if (t === k0 + 29) { const r = check(q, t, q.mask); G.msg = r.sig ? "🟢 10:00 了：系统买入信号出现！" : r.ok1 ? "⚪ 10:00 检查没通过，今天不做" : G.msg; return; }
      }
    }
    const nextStop = () => { if (G.tf === 1) return G.i + 1; const m = M[G.i + 1] ? M[G.i + 1].m : 390; let j = G.i + 1; while (j < END && M[j + 1].day === M[G.i + 1].day && Math.floor(M[j + 1].m / 5) === Math.floor(m / 5)) j++; return j; };

    function render() {
      const i = Math.max(G.i, k0 - 1);
      const phase = G.i < k0 ? "pre" : "in";
      const r = check(q, i, q.mask);
      const eq = eqv(i), ret = (eq - 1) * 100;
      root.querySelector("#sbig").innerHTML = `<span class="${cls(ret)}">${sg(ret)}</span><small>这一局</small>`;
      root.querySelector("#shs").innerHTML = phase === "pre" ? `开盘前 · ${G.ext ? "灰色是盘后和今早盘前" : "可以打开「盘前盘后」看昨夜到今早"}` :
        `<b>${hm(M[i].m)}</b> · 较昨收 <b class="${cls(M[i].c - 100)}">${sg(M[i].c - 100)}</b><br>${G.sh > 0 ? `持仓 · 浮盈 <b class="${cls(M[i].c / G.cost - 1)}">${sg((M[i].c / G.cost - 1) * 100)}</b>${G.stopPx ? ` · 止损 ${G.stopPx.toFixed(2)}` : " · <b class='dn'>没挂止损</b>"}` : "空仓"}`;
      if (phase === "pre" && !G._night) { G._night = 1; overnightHTML(q.info.sym, 100).then((h) => { const e = root.querySelector("#snight"); if (e) e.innerHTML = h; }); }
      root.querySelector("#sck").innerHTML = checkHTML(r, phase, { px: M[Math.min(END, k0 + 30)].o }) +
        (r.sig && G.i >= k0 + 29 ? (() => { const px = M[Math.min(END, k0 + 30)].o, a = atr5(M, k0 + 29); return a ? targetHTML(px, a) : ""; })() : "");
      root.querySelector("#stf").innerHTML = [1, 5].map((t) => `<button data-tf="${t}" class="${G.tf === t ? "on" : ""}">${t} 分钟</button>`).join("") +
        `<button data-ext="1" class="${G.ext ? "on" : ""}" style="border-left:1px solid var(--line)">${G.ext ? "✓ " : ""}盘前盘后</button>`;
      root.querySelectorAll("[data-ext]").forEach((b) => b.addEventListener("click", () => { G.ext = !G.ext; const S = st(); S.ext = G.ext; sv(S); render(); }));
      root.querySelector("#spanel").innerHTML = PANELS.map((p) => `<button data-panel="${p}" class="${G.panel === p ? "on" : ""}">${p}</button>`).join("");
      root.querySelectorAll("[data-panel]").forEach((b) => b.addEventListener("click", () => { G.panel = b.dataset.panel; const S = st(); S.panel = G.panel; sv(S); render(); }));
      root.querySelectorAll("[data-tf]").forEach((b) => b.addEventListener("click", () => { G.tf = +b.dataset.tf; const S = st(); S.tf = G.tf; sv(S); render(); }));
      root.querySelector("#smsg").textContent = G.msg || (phase === "pre" ? "点「开盘 ▶」开始。" : "");
      G.msg = "";
      const up_ = Math.max(i, k0 - 1), today = M[k0].day;
      const cut = G.i < k0 ? [today, -0.5] : [M[up_].day, M[up_].m];
      const full = G.ext ? merged(q, up_, cut) : null;
      const extN = full ? full.length - (up_ + 1) : 0;
      draw(root.querySelector("#sch"), M, up_, G.tf, { panel: G.panel, boll: G.panel === "BOLL", full, fills: G.fills, pc: 100, stop: G.sh > 0 ? G.stopPx : (r.sig ? r.stop : null),
        span: (G.tf === 1 ? Math.max(60, i - k0 + 30) : Math.max(40, Math.floor((i - k0) / 5) + 30)) + (G.ext ? (G.tf === 1 ? 160 : 40) : 0) });
      const done = G.i >= END, has = G.sh > 0;
      if (done) { root.querySelector("#sctl").innerHTML = ""; settle(); return; }
      root.querySelector("#sctl").innerHTML = phase === "pre" ? `<div class="btns" style="grid-template-columns:1fr"><button class="n" data-o="open">开盘 ▶<small>9:30</small></button></div>` :
        `<div class="btns">
        <button class="b" data-o="b1" ${has ? "disabled" : ""}>买入<small>下一分钟开盘价</small></button>
        <button class="n" data-o="next">下一根 ▶<small>${G.tf} 分钟</small></button>
        <button class="s" data-o="s1" ${has ? "" : "disabled"}>全卖</button>
        <button class="g" data-o="t10" ${G.i >= k0 + 29 ? "disabled" : ""}>跳到 10:00</button>
        <button class="g" data-o="j30">跳 30 分钟 ⏩</button>
        <button class="g" data-o="end">快进到收盘 ⏭<small>止损会照常触发</small></button></div>
        <label style="font-size:13.5px;display:flex;gap:6px;align-items:center;margin:2px 2px 6px"><input type="checkbox" id="sas" ${G.autostop ? "checked" : ""}> 买入时自动挂止损单（9:30 以来最低价）——建议一直打开</label>`;
      const as = root.querySelector("#sas"); if (as) as.addEventListener("change", () => { G.autostop = as.checked; const S = st(); S.autostop = as.checked; sv(S); if (!as.checked) G.stopPx = G.stopPx; });
      root.querySelectorAll("[data-o]").forEach((b) => b.addEventListener("click", () => {
        const o = b.dataset.o;
        if (o === "open") G.i = k0;
        else if (o === "next") advance(nextStop());
        else if (o === "t10") advance(k0 + 29);
        else if (o === "j30") advance(G.i + 30);
        else if (o === "end") { const before = G.fills.length; advance(END); if (G.fills.length > before && G.i < END) {} }
        else if (o === "b1" || o === "s1") { const t = G.i + 1; if (t <= END) { fill(o[0], 1, t); G.i = t; } }
        render();
      }));
    }

    function settle() {
      const ret = (eqv(END) - 1) * 100, bh = (M[END].c / M[k0].o - 1) * 100;
      const sys = q.sys, sysR = sys ? sys.ret : 0;
      const n = G.trips.length, w = G.trips.filter((t) => t.pnl > 0).length;
      const good = q.typ === "A" ? (G.fills.some((f) => f.side === "b" && f.i <= k0 + 40) && !G.err.early && !G.err.nostop) : n === 0;
      const rec = { t: Date.now(), d: bj(), sym: q.info.sym, date: q.info.date, typ: q.typ, ret: +ret.toFixed(2), sys: +sysR.toFixed(2), bh: +bh.toFixed(2), n, w, err: G.err, good };
      const S = st(); (S.games = S.games || []).push(rec); sv(S);
      draw(root.querySelector("#sch"), M, END, G.tf, { panel: G.panel, full: G.ext ? merged(q, END, [M[k0].day, 9999]) : null, fills: G.fills, pc: 100, stop: sys ? sys.stop : null, sys: sys ? k0 + 30 : null, span: G.tf === 1 ? 640 : 140 });
      const errs = [];
      if (q.typ === "A" && !G.fills.some((f) => f.side === "b" && f.i <= k0 + 40)) errs.push("🟠 信号日没买：10:00 三项全过时就该按规则买。");
      if (G.err.outside) errs.push(`🟠 系统外交易 ${G.err.outside} 次：系统没有信号时买入。`);
      if (G.err.early) errs.push("🟠 卖早：信号日没拿到 15:55。大涨日最高点 72% 在 14:00 以后。");
      if (G.err.nostop) errs.push("🔴 跌破止损还拿着：这是最伤的错，务必挂条件单。");
      const typTxt = { A: "🟢 系统信号日", G: q.ext && q.ext.fade ? "⛔ 高开但盘前回落" : "🟡 高开但 10:00 没通过", C: "⚠️ 会诱惑你追拉升的日子", N: "⚪ 普通日子" }[q.typ];
      root.querySelector("#sres").innerHTML = `<div class="res"><h3>${good ? "✅ 守住纪律了" : "❌ 没按系统做"} · ${typTxt}</h3>
        <p style="font-size:14.5px;line-height:1.6;margin:4px 0">揭晓：<b>${esc(q.info.n)}</b> · <b>${esc(q.info.date)}</b> · 当天收盘 ${sg(q.info.ret)}</p>
        <div class="kv"><div><b class="${cls(ret)}">${sg(ret)}</b><span>你这一局</span></div>
          <div><b class="${cls(sysR)}">${sys ? sg(sysR) : "不做"}</b><span>系统这一天</span></div>
          <div><b class="${cls(bh)}">${sg(bh)}</b><span>开盘买拿到收盘</span></div></div>
        ${sys ? `<p class="err">系统：10:00 买 ${sys.pi.toFixed(2)}，止损 ${sys.stop.toFixed(2)}，${sys.mins >= 345 ? "拿到 15:55" : `第 ${sys.mins} 分钟止损出局`}，${sg(sysR)}。</p>` : '<p class="err">系统这一天不做——<b>大多数日子不做，就是这套系统的样子</b>（一年大约 15 次）。</p>'}
        ${errs.length ? errs.map((e) => `<p class="err">${e}</p>`).join("") : '<p class="err">没有犯错 👍</p>'}
        <div class="btns" style="grid-template-columns:1fr 1fr"><button class="n" id="sagain">再来一天 ▶</button><button class="g" id="sme">看我的成绩</button></div>
        <p class="muted small">价格换算成「昨收 = 100」，涨跌幅和真实一致。图上青色「系」是系统入场点，橙色虚线是系统止损。</p></div>`;
      root.querySelector("#sagain").addEventListener("click", () => go("play".startsWith(mode) ? mode : mode));
      root.querySelector("#sme").addEventListener("click", () => { location.hash = "#/sys/me"; });
    }

    root.innerHTML = `<div class="hd"><div class="big" id="sbig"></div><div class="hs" id="shs"></div></div>
      <div class="tfs" id="stf"></div>
      <div class="tfs" id="spanel"></div>
      <div id="snight"></div>
      <div class="ch" id="sch"></div>
      <div id="sck"></div>
      <div class="toast" id="smsg"></div>
      <div id="sctl"></div><div id="sres"></div>`;
    render();
  }

  // ---------------------------------------------------------------- 夜盘
  // 2026-12-04 老大：「你也没有给夜盘的数据，现在应该一直在跳吧」。
  // 事实：个股的夜盘（美东 20:00–次日 4:00，Blue Ocean ATS）免费源都拿不到（CNBC/新浪/腾讯/东财/Nasdaq/Webull/富途 都只到 20:00）。
  // 能给的是 24 小时都在跳的两样：纳指期货 NQ、标普期货 ES（新浪 hf_ 实时），以及个股「盘后最后一价 → 现在」的净变化。
  // 数据由本机 night_snap.py 每分钟抓新浪期货写成 nightsnap.json（浏览器直接抓新浪/东财/Yahoo 都被 CORS 挡，已实测）。
  async function overnightHTML(sym, pc) {
    let d = null;
    try { const r = await fetch("nightsnap.json?" + Date.now(), { cache: "no-store" }); d = await r.json(); } catch (e) { d = null; }
    if (!d) return `<div class="ck" style="border-left:5px solid #6366f1"><div class="r"><span><b>🌙 夜盘</b></span><b>取不到</b></div>
      <div class="r"><span class="muted" style="font-size:12.5px">夜盘由本机 night_snap.py 抓新浪期货写成 nightsnap.json；没抓到就说明 Mac 没在跑或还没发布。</span></div></div>`;
    const rows = (d.fut || []).map((f) => `<div class="r"><span>${esc(f.name)}（24 小时在跳）</span><b class="${cls(f.chg)}">${f.px.toFixed(1)} ${sg(f.chg)}</b></div>`).join("");
    const rf = d.ref || {};
    const soxl = rf["SOXL"] || {};
    const est = soxl.px ? soxl.px * (1 + ((d.fut || []).find((x) => x.code === "NQ") || { chg: 0 }).chg * 1.5 / 100) : null;
    return `<div class="ck" style="border-left:5px solid #6366f1"><div class="r"><span><b>🌙 夜盘${(d.session || "").includes("夜盘") ? "" : " · " + esc(d.session || "")}</b>（美东 ${esc((d.et || "").slice(11))}）</span><b>${esc((d.at || "").slice(11))} 北京</b></div>
      ${rows}
      ${soxl.px ? `<div class="r"><span>${esc(sym)} 20:00 最后一价（个股夜盘无免费数据）</span><b>$${soxl.px.toFixed(2)}</b></div>` : ""}
      ${est ? `<div class="r"><span>按纳指期货 ${sg((d.fut || []).find((x) => x.code === "NQ").chg)} × 1.5 倍粗估今晚</span><b class="${cls(est - (soxl.px || est))}">$${est.toFixed(2)}</b></div>` : ""}
      <div class="r"><span class="muted" style="font-size:12.5px">个股夜盘（美东 20:00–次日 4:00，Blue Ocean）免费渠道都没有分钟线：CNBC / 新浪 / 腾讯 / 东方财富 / Nasdaq / Webull / 富途全试过，只到 20:00。方向看期货就够，SOXL 和纳指同向、波动约为 1.5 倍。</span></div></div>`;
  }

  // ---------------------------------------------------------------- 实时
  async function liveMin(code) {
    const u = `https://web.ifzq.gtimg.cn/appstock/app/dayus/query?code=${encodeURIComponent(code)}&_=${Date.now()}`;
    const r = await fetch(u, { cache: "no-store" });
    const days = ((await r.json()).data[code].data || []).slice().reverse();
    const M = [];
    days.forEach((dd, di) => {
      let prev = 0;
      (dd.data || []).forEach((s) => {
        const p = s.split(" "), hhmm = +p[0], px = +p[1], cv = +p[2];
        const m = Math.floor(hhmm / 100) * 60 + (hhmm % 100) - 570;
        if (m < 0 || m >= 390 || !(px > 0)) return;
        M.push({ o: px, h: px, l: px, c: px, v: Math.max(0, cv - prev), m, day: di, date: dd.date }); prev = cv;
      });
    });
    // 腾讯分时只有每分钟一个价：用相邻两分钟补出高低，避免影线全为 0
    for (let i = 1; i < M.length; i++) if (M[i].day === M[i - 1].day) { M[i].o = M[i - 1].c; M[i].h = Math.max(M[i].o, M[i].c); M[i].l = Math.min(M[i].o, M[i].c); }
    return M;
  }
  function liveCheck(M) {
    const last = M[M.length - 1].day, k0 = M.findIndex((x) => x.day === last);
    const pcIdx = k0 - 1;
    if (pcIdx < 0) return null;
    const pc = M[pcIdx].c, i = M.length - 1;
    const N = M.map((x) => ({ ...x, o: x.o / pc * 100, h: x.h / pc * 100, l: x.l / pc * 100, c: x.c / pc * 100 }));
    const mask = [];
    for (let j = k0; j <= Math.min(i, k0 + 29); j++) {
      if (j === Math.min(i, k0 + 29)) { let v = 0; [15, 30, 60].forEach((tf, b) => { if (difUp(N, tf, j)) v |= 1 << b; }); mask[j - k0] = v; }
    }
    const q = { M: N, k0 };
    return { q, r: check(q, i, mask), pc, i, k0, N, date: M[i].date };
  }
  const nyNow = () => { const s = new Date().toLocaleString("en-US", { timeZone: "America/New_York", hour12: false }); const d = new Date(s); return { h: d.getHours(), m: d.getMinutes(), wd: d.getDay(), min: d.getHours() * 60 + d.getMinutes() - 570 }; };

  async function liveView(root, sym) {
    sym = sym || "SOXL";
    const code = LIVE.find((x) => x[0] === sym)[1];
    const S0 = st();
    root.innerHTML = `<div class="tfs">${LIVE.map(([k, , n]) => `<button onclick="location.hash='#/sys/live/${k}'" class="${k === sym ? "on" : ""}">${esc(n)}</button>`).join("")}</div>
      <div class="tfs" id="lpanel">${PANELS.map((p) => `<button data-panel="${p}" class="${(st().panel || "MACD") === p ? "on" : ""}">${p}</button>`).join("")}</div>
      <div class="tfs" id="ltf">${[1, 5].map((t) => `<button data-tf="${t}" class="${(S0.tf || 5) === t ? "on" : ""}">${t} 分钟</button>`).join("")}</div>
      <div id="lnight">${A.LOADING("正在取夜盘…")}</div>
      <div id="lbox">${A.LOADING("正在取最新分时…")}</div>
      <div class="card2" style="border-left-color:#64748b"><h4>📱 提醒怎么到你手机上</h4>
        <p><b>页面开着</b>：每 30 秒检查一次，出信号 / 碰止损 / 15:50 都会弹系统通知（先点下面按钮授权）。</p>
        <p><b>页面没开</b>：我在你的 Mac 上装了一个每分钟检查一次的小程序（sys_monitor.py），美股开盘时段出信号就<b>推微信</b>（和每天报告同一个 PushPlus 通道）。Mac 要开着、不休眠。</p>
        <div class="btns" style="grid-template-columns:1fr 1fr"><button class="g" id="lnt">开系统通知</button><button class="g" id="lpos">我已买入（记录止损）</button></div></div>`;
    let tf = S0.tf || 5, sent = {};
    root.querySelectorAll("#lpanel [data-panel]").forEach((b) => b.addEventListener("click", () => {
      const S = st(); S.panel = b.dataset.panel; sv(S);
      root.querySelectorAll("#lpanel button").forEach((x) => x.classList.toggle("on", x.dataset.panel === S.panel)); tick();
    }));
    root.querySelectorAll("#ltf [data-tf]").forEach((b) => b.addEventListener("click", () => { tf = +b.dataset.tf; const S = st(); S.tf = tf; sv(S); root.querySelectorAll("#ltf button").forEach((x) => x.classList.toggle("on", +x.dataset.tf === tf)); tick(); }));
    root.querySelector("#lnt").addEventListener("click", async () => {
      if (!("Notification" in window)) return alert("这个浏览器不支持系统通知，用 Safari / Chrome 加到桌面后再试。");
      const p = await Notification.requestPermission(); alert(p === "granted" ? "已开启：页面开着时出信号会弹通知。" : "没有授权，只能在页面里看。");
    });
    root.querySelector("#lpos").addEventListener("click", () => {
      const px = prompt(`${sym} 你的买入价（美元）？`); if (!px) return;
      const stp = prompt("止损价（默认用系统给的 9:30–10:00 最低价，直接回车即可）", (window.__sysStop || "").toString());
      const S = st(); S.pos = { sym, date: bj(), px: +px, stop: stp ? +stp : null }; sv(S); alert("已记录：碰到止损或 15:50 会提醒你。"); tick();
    });
    const box = root.querySelector("#lbox"), nbox = root.querySelector("#lnight");
    try { await A.need("lib"); } catch (e) { box.innerHTML = A.FAIL("图表库加载失败"); return; }
    async function night() { try { nbox.innerHTML = await overnightHTML(sym, 0); } catch (e) { nbox.innerHTML = ""; } }
    night();
    const notify = (k, title, body) => { if (sent[k]) return; sent[k] = 1; try { if (Notification.permission === "granted") new Notification(title, { body, tag: "sys-" + k }); } catch (e) { /* 忽略 */ } };
    async function tick() {
      try {
        const M = await liveMin(code);
        if (M.length < 400) throw new Error("分时数据不够");
        const L = liveCheck(M);
        const { r, pc, i, k0, N } = L;
        const px = M[i].c, now = nyNow();
        window.__sysStop = r.stop != null ? +(r.stop * pc / 100).toFixed(2) : "";
        const S = st(), pos = S.pos && S.pos.sym === sym ? S.pos : null;
        let posHTML = "";
        if (pos) {
          const stopUsd = pos.stop || window.__sysStop;
          const pnl = (px / pos.px - 1) * 100;
          const hit = stopUsd && px <= stopUsd;
          posHTML = `<div class="vd ${hit ? "r" : "g"}">${hit ? "🔴 已跌破止损，按规则卖出" : "持仓中：拿到 15:55"} · 买入 $${pos.px} · 现价 $${px.toFixed(2)}（${sg(pnl)}）· 止损 $${stopUsd || "—"}
            <small><a href="javascript:void(0)" id="lclr">清除持仓记录</a></small></div>`;
          if (hit) notify("stop-" + sym, `🔴 ${sym} 跌破止损 $${stopUsd}`, "按规则卖出，不要等。");
          if (now.min >= 380 && now.min < 390) notify("close-" + sym, `🔔 ${sym} 15:50 了`, "收盘前平仓，三倍 ETF 不隔夜。");
        }
        box.innerHTML = `<div class="hd"><div class="big"><span class="${cls(N[i].c - 100)}">${sg(N[i].c - 100)}</span><small>${esc(sym)} $${px.toFixed(2)} · 较昨收</small></div>
          <div class="hs">${esc(L.date)} ${hm(M[i].m)}（美东）<br>昨收 $${pc.toFixed(2)}</div></div>
          ${posHTML}${checkHTML(r, "in", { px: (k0 + 30 < N.length ? N[k0 + 30].o : N[i].c) })}
          ${r.sig ? (() => { const px0 = N[Math.min(i, k0 + 30)].o, a = atr5(N, Math.min(i, k0 + 29)); return a ? targetHTML(px0, a, pc / 100) : ""; })() : ""}
          ${r.sig ? `<p class="err">建议：$${(N[Math.min(i, k0 + 30)].o * pc / 100).toFixed(2)} 附近买；止损 <b>$${window.__sysStop}</b>（挂条件单）；15:55 前卖。仓位按「碰到止损最多亏总资金 1%」算。</p>` : ""}
          <div class="ch" id="lch"></div>`;
        const lc = box.querySelector("#lclr"); if (lc) lc.addEventListener("click", () => { const S2 = st(); delete S2.pos; sv(S2); tick(); });
        chart = null;
        draw(box.querySelector("#lch"), N, i, tf, { panel: st().panel || "MACD", pc: 100, stop: r.at10 && r.sig ? r.stop : null, span: tf === 1 ? 150 : 90 });
        if (r.ok1 && !r.at10) notify("cand-" + sym + L.date, `🟡 ${sym} 高开 ${r.gap.toFixed(1)}%`, "系统候选日，10:00 再看三项检查。");
        if (r.sig) notify("sig-" + sym + L.date, `🟢 ${sym} 买入信号`, `10:00 买，止损 $${window.__sysStop}，拿到 15:55。`);
      } catch (e) {
        box.innerHTML = `<div class="res">取不到分时（可能美股休市或网络问题）。<a href="javascript:void(0)" id="lrf">重试</a><br><small class="muted">${esc(String(e && e.message || e))}</small></div>`;
        const b = box.querySelector("#lrf"); if (b) b.addEventListener("click", tick);
      }
    }
    tick();
    clearInterval(TIMER); TIMER = setInterval(() => { tick(); night(); }, 30000);
  }

  // ---------------------------------------------------------------- 成绩
  function meView(root) {
    const gs = (st().games || []).slice();
    if (!gs.length) { root.innerHTML = `<div class="res"><h3>还没有成绩</h3><p class="muted">先去 <a href="#/sys/play">练一天</a>。</p></div>`; return; }
    const n = gs.length, avg = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0);
    const good = gs.filter((g) => g.good).length;
    const ret = avg(gs.map((g) => g.ret)), sys = avg(gs.map((g) => g.sys));
    const e = gs.reduce((a, g) => ({ outside: a.outside + (g.err.outside || 0), early: a.early + (g.err.early || 0), nostop: a.nostop + (g.err.nostop || 0) }), { outside: 0, early: 0, nostop: 0 });
    const A_ = gs.filter((g) => g.typ === "A"), notA = gs.filter((g) => g.typ !== "A");
    root.innerHTML = `<div class="res"><h3>📋 我的系统练盘（${n} 天）</h3>
      <div class="kv"><div><b>${Math.round(good / n * 100)}%</b><span>守纪律的天数（${good}/${n}）</span></div>
        <div><b class="${cls(ret)}">${sg(ret)}</b><span>我平均每天</span></div><div><b class="${cls(sys)}">${sg(sys)}</b><span>系统平均每天</span></div>
        <div><b>${e.outside}</b><span>系统外交易</span></div><div><b>${e.early}</b><span>卖早</span></div><div><b class="dn">${e.nostop}</b><span>跌破止损还拿着</span></div></div>
      <p style="font-size:14px;line-height:1.7">信号日 ${A_.length} 天，按系统做到的 ${A_.filter((g) => g.good).length} 天；非信号日 ${notA.length} 天，忍住没动的 ${notA.filter((g) => g.good).length} 天。</p>
      <p style="font-size:13.5px;line-height:1.7;color:var(--sub)">目标：守纪律 ≥90% 连续 30 天再上真钱。${e.nostop ? "先把「跌破止损还拿着」练到 0——打开「自动挂止损单」。" : ""}</p></div>
      <div class="res">${gs.slice(-15).reverse().map((g) => `<div style="display:flex;justify-content:space-between;font-size:13.5px;padding:5px 0;border-bottom:1px solid var(--line)"><span>${g.good ? "✅" : "❌"} ${esc(g.d.slice(5))} ${esc(g.sym)} ${{ A: "信号日", G: "高开未过", C: "诱惑日", N: "普通" }[g.typ]}</span><span><b class="${cls(g.ret)}">${sg(g.ret)}</b> <small class="muted">系统 ${g.typ === "A" ? sg(g.sys) : "不做"}</small></span></div>`).join("")}
      <p class="muted small" style="margin-top:6px"><a href="javascript:void(0)" id="sclr">清空成绩</a></p></div>`;
    root.querySelector("#sclr").addEventListener("click", () => { if (confirm("清空这台设备上的全部成绩？")) { const S = st(); S.games = []; sv(S); meView(root); } });
  }

  // ---------------------------------------------------------------- 规则卡
  function ruleView(root) {
    const bt = META.bt || {}, a = bt["A 高开确认"] || {}, c = bt["C 追拉升（现在的做法）"] || {};
    const row = (k, v) => v ? `<tr><td>${k}</td><td>${v.n}</td><td>${v.win.toFixed(0)}%</td><td class="${cls(v.avg)}">${sg(v.avg)}</td><td>${sg(v.avg_win)} / ${sg(v.avg_loss)}</td><td class="dn">${v.worst.toFixed(1)}%</td><td>${v.streak}</td></tr>` : "";
    root.innerHTML = `<div class="card2" style="border-left-color:#1f9d55"><h4>📌 系统三句话</h4>
      <ol><li><b>什么时候进</b>：开盘跳空 ≥3%，9:30–10:00 又涨 ≥1%，10:00 时 15/30/60 分钟 MACD 的 DIF 都在零轴上 → <b>10:00 买</b>。三条缺一条就不做。<br><b>否决</b>：高开但盘前（4:00→9:30）回落 ≥1%，不做。<br><b>MACD 用常规时段算</b>（看软件分时时把「盘前盘后」关掉再看 MACD）。</li>
        <li><b>什么时候认错</b>：止损 = 9:30–10:00 的最低价，<b>买入同时挂条件单</b>，碰到就走，不商量。</li>
        <li><b>什么时候出来</b>：<b>15:55 前卖</b>。中间不止盈，不因为「冲了几次没过」「MACD 死叉」「红柱缩短」卖。</li></ol>
      <p>SOXL 和 SOXS 同一套规则，哪只满足做哪只。<b>一年大约 15 次，大多数日子什么都不做。</b></p></div>
      <div class="card2"><h4>📊 回测：系统 vs 你现在的做法（2023–2026，SOXL+SOXS，扣成本）</h4>
      <table class="tbl"><tr><th>做法</th><th>次数</th><th>胜率</th><th>每笔</th><th>赚时 / 亏时</th><th>最差</th><th>最长连亏</th></tr>
        ${row("系统 · 硬止损 + 拿到收盘", a["硬止损=入场前当天最低"])}${row("系统 · 不止损拿到收盘", a["拿到收盘（不止损）"])}${row("系统 · +2% 就卖（卖早）", a["卖早：+2% 就走"])}
        ${row("追拉升（MACD 大柱冲进去）· 不止损", c["拿到收盘（不止损）"])}${row("追拉升 · 固定止损 −3%", c["固定止损 −3%"])}${row("追拉升 · +2% 就卖", c["卖早：+2% 就走"])}</table>
      <p><b>读法</b>：① 追拉升一年 136 次、胜率一半一半、每笔接近 0，最差一笔 −18%——这就是你现在的感觉；② 系统一年 15 次，每笔 +1.2%；③ <b>卖早</b>把系统的 +1.4% 砍到 +0.2%：胜率最高（61%），但赚的时候只赚 1.8%、亏的时候亏 2.4%。</p></div>
      <div class="card2"><h4>🔎 最有用的指标（按重要性）</h4><ol>
        <li><b>开盘跳空</b>：跳空 ≥6% 的日子 46% 最后收涨 ≥10%；跳空 0~3% 只有 2.9%。</li>
        <li><b>开盘后 30 分钟有没有继续涨</b>：高开 + 继续涨 ≥1%，收涨 ≥10% 的概率 41%；高开后回落只有 17%。</li>
        <li><b>15/30/60 分钟 MACD 的 DIF 是否在零轴上</b>：同样高开站稳，60 分钟在零轴上每笔 +1.5%，在零轴下反而 −0.2%。</li>
        <li><b>长上影 + 放量</b>（只作提醒，不当卖点）：之后 30 分钟急跌概率 17.6%（平时 12.4%）。</li></ol>
        <p class="muted">没用的：单看 5 分钟 MACD 上穿零轴（平淡日 90% 也会上穿）；「冲了几次没过」（之后反而更常涨）；CR 冲高拐头；MACD 柱突然变大就追。</p></div>
      <div class="card2" style="border-left-color:#0ea5a4"><h4>🧰 两套站得住的系统（其他的都测过，扣成本后不赚钱）</h4>
        <table class="tbl"><tr><th>系统</th><th>频率</th><th>每笔</th><th>先到 +5% / +8% / +10%</th><th>一般能涨到（中位）</th></tr>
          <tr><td><b>A 高开日 10:00</b>（本页）</td><td>约 1 次/月</td><td class="up">+1.30%</td><td>34% / 15% / 9%</td><td>+3.0%</td></tr>
          <tr><td><b>B 日常浪型突破</b>（<a href="#/wave">浪型练盘</a>）</td><td>约 1 次/周</td><td class="up">+0.14%</td><td>9% / 1.5% / 0.5%</td><td>+1.3%</td></tr></table>
        <p><b>B 的规则</b>：5 分钟出现一浪、二浪回调 30%~80%，突破一浪高点买；同时 MACD 两线在零轴上且 DIF>DEA、ADX>25、EMV>0，<b>15/30/60 分钟都是多头</b>（收盘在 20 均线上、20 均线向上）。止损二浪低点（中位约 −1%），目标 = 二浪低点 + 一浪长度（等长推算，62% 能到，中位 +0.9%），30 分钟不创新高撤，15:55 平。</p>
        <p class="muted">「连续上涨 5%」在日常里很少见：随便一根 5 分钟 K 线买进去，先涨 5% 再跌 2.5% 的概率是 8.5%，+8% 是 2.3%，+10% 是 1.1%。想天天抓 5% 以上不现实，能稳定抓到的只有系统 A 的那种日子。</p></div>
      <div class="card2" style="border-left-color:#64748b"><h4>🔬 117 个指标全扫了一遍（KDJ、CR、RSI、MACD、各级均线、布林、ADX、EMV、OBV、VR、WR、CCI、BIAS、PSY、TRIX、ROC、DMA、MFI、VWAP、15/30/60 分钟、日线……）</h4>
        <p><b>能看出「接下来会不会大波动」</b>（不分涨跌）：5 分钟 ATR（区分能力 0.75）、布林带宽（0.71）、时间越早越大（9:30–10:30 最大）、ADX、量比。</p>
        <p><b>能看出「往上还是往下」的：几乎没有</b>。最好的是趋势类（价格在各级均线上方、MACD DIF>0、RSI12>50），和之后 60 分钟涨跌的相关只有 +0.03~+0.06。拿 117 个指标训练模型，样本外方向相关 −0.001。</p>
        <p>写成规则全天去做（扣成本、两段都看）：顺势回踩均线 −0.15%、顺势突破新高 −0.02%、顺势 KDJ 低位金叉 −0.22%、顺势 CR 上穿 100 −0.28%、顺势 RSI 回 50 −0.12%、布林收口突破 +0.00%、均线多头刚排列 −0.04%、追拉升 −0.16%。<b>没有一条是正的</b>，换成 ATR 止盈止损、均线跟踪、目标价止盈也一样。<a href="#/report/20261204_1600">报告 ›</a></p></div>
      <div class="card2" style="border-left-color:#7c3aed"><h4>🌙 加上盘前、盘后、夜盘一起测（2026-12-04）</h4>
        <p><b>为什么感觉每天都在大涨</b>：4:00–20:00 连续分时上，从低点涨超 10% 的拉升每只一年约 <b>80 次</b>（SOXL+SOXS 一周约 3 次）。但在「刚涨 3%、看着要拉」那一刻，只有 <b>27.8%</b> 后来真涨到 +10%，其余先跌回起涨点——要不亏需要 30% 左右。</p>
        <p>所有指标在那一刻都分不出真假（区分能力 0.48~0.54，0.5 = 瞎猜）：5 分钟 MACD 柱创新高（你现在的买点）命中 25.8%、每笔 −0.20%；15/30/60 DIF 都 >0 命中 30%、每笔 +0.08%；放量反而更差（−0.48%）。<b>所以盘中、盘前、盘后看到拉起来去追，在全时段上也不成立。</b></p>
        <p><b>盘前盘后真正有用的</b>：① 高开但盘前回落 ≥1% → 开盘买拿到收盘每笔 −4.2%（25 次，前后两段都 −4%）；② 高开是夜盘造的（不是盘后/盘前）最差，每笔 −0.67%；③ 大涨日（收 ≥10%）别拿过夜：次日开盘平均 −1.2%，最差一次 −50%；④ 系统信号拿到盘后 20:00 比 15:55 多 +0.17%，不显著，不改规则。</p>
        <p class="muted">夜盘（20:00–4:00）免费渠道拿不到分钟线，这里用「20:00 最后一价 → 4:00 第一价」代表夜盘净涨跌。<a href="#/report/20261204_1400">报告 ›</a></p></div>
      <div class="card2" style="border-left-color:#d97706"><h4>⚠️ 上真钱之前</h4><ul>
        <li>样本只有 56 次，t 2.1，刚过门槛；这次比了十几种组合，有运气成分。</li>
        <li>仓位：止损通常在入场价下方 2%~6%，<b>按碰到止损最多亏总资金 1% 算股数</b>。例：总资金 ¥30 万、止损距离 4% → 最多买 ¥7.5 万。</li>
        <li>先在这里练：守纪律 ≥90% 连续 30 天，再上小仓位。</li></ul>
        <p class="muted"><a href="#/report/20261204_1150">大涨日共性报告 ›</a> · <a href="#/report/20261204_1300">交易系统报告 ›</a></p></div>`;
  }

  // ---------------------------------------------------------------- 路由
  const MODES = [["play", "🎯 练一天"], ["sig", "🟢 只练信号日"], ["live", "📡 实时盯盘"], ["me", "📋 我的成绩"], ["rule", "📖 系统规则"]];
  function go(m, c) { const h = "#/sys/" + m + (c ? "/" + c : ""); if (location.hash === h) render(m, c); else location.hash = h; }
  function pick(onlyA) {
    const S = st(), seen = new Set(S.seen || []);
    let L = META.cat.filter((r) => (onlyA ? r[1] === "A" : true) && !seen.has(r[0]));
    if (!L.length) L = META.cat.filter((r) => (onlyA ? r[1] === "A" : true));
    return L[Math.floor(Math.random() * L.length)][0];
  }
  function render(m, c) {
    const root = ROOT; if (!root) return;
    const tok = A.tok(); chart = null; clearInterval(TIMER);
    root.innerHTML = `<div class="modes">${MODES.map(([k, t]) => `<a href="#/sys/${k}" class="${k === m ? "on" : ""}">${t}</a>`).join("")}</div><div id="sbody">${A.LOADING()}</div>`;
    const body = root.querySelector("#sbody");
    if (m === "me") return meView(body);
    if (m === "rule") return ruleView(body);
    if (m === "live") return liveView(body, c);
    const id = pick(m === "sig");
    getJSON("syslab/q/" + id + ".json").then((q) => {
      if (!A.alive(tok)) return;
      prep(q);
      const S = st(); S.seen = [...new Set([...(S.seen || []), id])].slice(-300); sv(S);
      A.need("lib").then(() => { if (A.alive(tok)) playView(body, q, m); }).catch(() => { if (A.alive(tok)) body.innerHTML = A.FAIL("图表库加载失败"); });
    }).catch(() => { if (A.alive(tok)) body.innerHTML = A.FAIL("题库加载失败"); });
  }

  window.__mod_sys = {
    page(m, c) {
      document.title = "SOXL 交易系统 · 小七投研";
      A.app.innerHTML = `<div class="sy"><h1 style="margin-bottom:4px">🎯 SOXL/SOXS 交易系统</h1><div id="sroot">${A.LOADING()}</div></div>${A.DISC}`;
      const tok = A.tok();
      getJSON("syslab/index.json").then((M) => {
        if (!A.alive(tok)) return;
        META = M; ROOT = document.getElementById("sroot");
        render(MODES.some(([k]) => k === m) ? m : "rule", c);
      }).catch(() => { if (A.alive(tok)) document.getElementById("sroot").innerHTML = A.FAIL(); });
    },
  };
  window.addEventListener("hashchange", () => clearInterval(TIMER));
})();
