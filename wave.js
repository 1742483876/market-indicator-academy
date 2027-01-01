/* 🌊 浪型练盘 + 实时盯盘 #/wave（2026-12-03 老大：「这些都做到 app 和网页中了吗？我想自己进行训练，也希望这些提醒可以选择打开」）
   把美股三倍 ETF 日内那几轮检验（soxl_wave_lab / soxl_ind_lab / top_signal_lab / mtf_lab）变成可以自己练的工具：
     练盘：随机一个真实交易日（SOXL / SOXS / TQQQ / SQQQ），名称和日期先藏起来，5 分钟 K 线逐根推进，自己买卖；
           每一步右侧按「你打开的提醒」给出提示（大级别方向、浪型就绪、入场齐了、长上影/下影+放量、MACD 掉到零轴下……）；
           收盘揭晓，并对照「按回测规则这一天怎么做」。
     实时盯盘：腾讯五日分时（5 分钟合成），同一套信号实时算；页面开着就提醒，可开系统通知。
     提醒设置：每条单独开关，存在本机 localStorage（xq_wave_v1）。
   信号计算全在 wavecore.js（练盘和实时共用一份，已和 Python 回测对齐）。
   成绩：每局收益 / 一直拿着 / 按规则 / 犯的错，存本机；满 10 局出一次小结。 */
(function () {
  const A = window.__APP;
  const { esc, sg, getJSON, mk } = A;
  const cls = (v) => (v == null || isNaN(v) || Math.abs(v) < 0.005 ? "" : v > 0 ? "up" : "dn");
  const KEY = "xq_wave_v1";
  const FEE = 0.0006;              // 每边成本：1 美分滑点 + $1.99/7000 手续费 ≈ 0.06%
  const RMIN = 0.3;                // 二浪回调幅度下限（和回测一致）
  const MKT = { semi: "三倍半导体", ndx: "三倍纳指" };
  const LIVE_SYM = [["SOXL", "usSOXL.AM", "三倍做多半导体"], ["SOXS", "usSOXS.AM", "三倍做空半导体"], ["TQQQ", "usTQQQ.OQ", "三倍做多纳指"], ["SQQQ", "usSQQQ.OQ", "三倍做空纳指"]];
  const TX = Object.fromEntries(LIVE_SYM.map(([k, c]) => [k, c]));
  const NAME = Object.fromEntries(LIVE_SYM.map(([k, , n]) => [k, n]));
  const UP = "#e5484d", DN = "#1f9d55";
  let META = null, ROOT = null, chart = null, TIMER = null;

  const st = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } };
  const sv = (S) => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* 忽略 */ } };
  const cfg = () => { const S = st(); const c = Object.assign({}, S.cfg || {}); WaveCore.ALERTS.forEach(([k, , , d]) => { if (c[k] == null) c[k] = !!d; }); return c; };
  const mm = (s) => { const m = 570 + s * 5; return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`; };
  const bj = () => new Date(Date.now() + 8 * 3600000).toISOString().slice(0, 10);

  if (!document.getElementById("wv-css")) {
    const el = document.createElement("style"); el.id = "wv-css";
    el.textContent = `.wv{max-width:980px}
.wv .modes{display:flex;gap:6px;overflow-x:auto;margin:2px 0 8px;padding-bottom:2px;scrollbar-width:none}.wv .modes::-webkit-scrollbar{display:none}
.wv .modes a{flex:none;border:1px solid var(--line);background:var(--card);border-radius:999px;padding:6px 12px;font-size:14px;color:var(--text);white-space:nowrap}
.wv .modes a.on{background:#1f2328;color:#fff;border-color:#1f2328}
.wv .hd{display:flex;align-items:flex-end;justify-content:space-between;gap:8px;margin:4px 2px}
.wv .big{font-size:34px;font-weight:900;line-height:1.05;letter-spacing:-.5px;font-variant-numeric:tabular-nums}
.wv .big small{display:block;font-size:12px;font-weight:600;color:var(--sub);margin-top:2px;letter-spacing:0}
.wv .hs{font-size:13px;color:var(--sub);text-align:right;line-height:1.45;font-variant-numeric:tabular-nums}.wv .hs b{color:var(--text)}
.wv .up{color:var(--up)}.wv .dn{color:var(--dn)}
.wv .ch{width:100%;height:400px;background:var(--card);border:1px solid var(--line);border-radius:12px}
@media (max-width:600px){.wv .ch{height:300px}.wv .big{font-size:29px}.wv .btns button{min-height:52px}}
.wv .al{background:#fffdf5;border:1px solid #f0e2b6;border-radius:12px;padding:8px 12px;margin:8px 0}
.wv .al .a{font-size:13.5px;line-height:1.55;margin:4px 0;display:flex;gap:6px}
.wv .al .a i{font-style:normal;flex:none}
.wv .al .none{font-size:13px;color:var(--sub)}
.wv .al h4{margin:2px 0 4px;font-size:13px;color:#8a6d1f;font-weight:700}
.wv .btns{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;margin:8px 0}
.wv .btns button{min-height:54px;border-radius:12px;border:0;font-size:17px;font-weight:800;cursor:pointer;color:#fff;touch-action:manipulation}
.wv .btns button small{display:block;font-size:11.5px;font-weight:600;opacity:.9}
.wv .btns .b{background:var(--up)}.wv .btns .s{background:var(--dn)}.wv .btns .n{background:#1f2328}.wv .btns .g{background:#eef0f3;color:var(--text)}
.wv .btns button:disabled{opacity:.35;cursor:default}
.wv .toast{font-size:13.5px;color:var(--sub);min-height:20px;margin:2px 2px 6px;line-height:1.5}
.wv .res{background:var(--card);border:1px solid var(--line);border-radius:14px;padding:12px 14px;margin:8px 0}
.wv .res h3{margin:0 0 6px;font-size:17px}
.wv .kv{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;margin:8px 0}
.wv .kv div{background:var(--soft);border-radius:10px;padding:8px 10px}.wv .kv b{display:block;font-size:19px;font-variant-numeric:tabular-nums}.wv .kv span{font-size:12px;color:var(--sub)}
@media (max-width:430px){.wv .kv{grid-template-columns:repeat(2,minmax(0,1fr))}}
.wv .wvsw{display:grid;grid-template-columns:1fr 52px;align-items:center;gap:12px;padding:10px 0;border-bottom:1px solid var(--line)}
.wv .wvsw:last-child{border-bottom:0}
.wv .wvsw .wvtx{font-size:14px;line-height:1.5;min-width:0}
.wv .wvsw .wvtx b{display:block;font-weight:700}
.wv .wvsw .wvtx em{display:block;font-style:normal;font-size:12.5px;color:var(--sub);margin-top:2px}
.wv .wvtg{width:52px;height:30px;border-radius:999px;background:#d7dbe0;border:0;position:relative;cursor:pointer;transition:.15s;padding:0}
.wv .wvtg:after{content:"";position:absolute;top:3px;left:3px;width:24px;height:24px;border-radius:50%;background:#fff;transition:.15s}
.wv .wvtg.on{background:#1f9d55}.wv .wvtg.on:after{left:25px}
.wv .live{display:flex;flex-wrap:wrap;gap:6px;margin:4px 0 8px}
.wv .live a{border:1px solid var(--line);border-radius:8px;padding:5px 10px;font-size:13.5px;background:var(--card);color:var(--text)}
.wv .live a.on{border-color:#1f2328;background:#1f2328;color:#fff;font-weight:700}
.wv .lst{background:var(--card);border:1px solid var(--line);border-radius:12px;padding:2px 12px}
.wv .lst .r{display:flex;justify-content:space-between;gap:8px;padding:7px 0;border-bottom:1px solid var(--line);font-size:13.5px;line-height:1.5}.wv .lst .r:last-child{border-bottom:0}
.wv .lst .r span:last-child{white-space:nowrap;text-align:right;font-variant-numeric:tabular-nums}
.wv details.f{margin:10px 0}.wv details.f>summary{cursor:pointer;color:var(--brand);font-size:14px;list-style:none;padding:4px 0}
.wv details.f>summary::-webkit-details-marker{display:none}
.wv details.f ul,.wv details.f ol{margin:4px 0 0;padding-left:20px;font-size:13.5px;line-height:1.75}
.wv .card2{background:var(--card);border:1px solid var(--line);border-left:5px solid #0ea5a4;border-radius:12px;padding:10px 14px;margin:8px 0}
.wv .card2 h4{margin:0 0 4px;font-size:15.5px}.wv .card2 p{margin:4px 0;font-size:13.5px;line-height:1.65}
.wv .tbl{width:100%;border-collapse:collapse;font-size:13px;margin:6px 0}
.wv .tbl th,.wv .tbl td{border-bottom:1px solid var(--line);padding:5px 4px;text-align:right}.wv .tbl th:first-child,.wv .tbl td:first-child{text-align:left}
.wv .tbl th{color:var(--sub);font-weight:600}`;
    document.head.appendChild(el);
  }

  // ---------------------------------------------------------------- 数据
  function prep(q) {
    if (q._b) return q;
    const n = q.o.length, B = [], K = [];
    for (let i = 0; i < n; i++) B.push({ o: q.o[i] / 100, h: q.h[i] / 100, l: q.l[i] / 100, c: q.c[i] / 100, v: q.v[i], day: q.dd[i], slot: q.s[i] });
    q.B = B;
    q.info = JSON.parse(decodeURIComponent(escape(atob(q.x))));   // 题库里是 UTF-8 的 base64
    q.K5 = q.k0;
    return (q._b = 1);
  }
  function barsFor(q, upto) {
    // 只把 0..upto 交给指标；大级别由 wavecore 内部按天/时段合并
    const B = q.B.slice(0, upto + 1);
    const I = WaveCore.ind(B);
    const H = { 15: WaveCore.higher(B, B, 15), 30: WaveCore.higher(B, B, 30), 60: WaveCore.higher(B, B, 60) };
    const W = WaveCore.waves(B, RMIN);
    return { B, I, H, W };
  }
  function stateAt(q, upto, on) {
    const X = barsFor(q, upto), i = X.B.length - 1;
    const s = WaveCore.stateAt(X.I, X.W, X.B, i, on);
    s.mt = ["15", "30", "60"].map((g) => (X.H[g].trend[i] == null ? null : X.H[g].trend[i] ? 1 : 0));
    s.mz = ["15", "30", "60"].map((g) => X.H[g].mz[i]);
    s.atr = X.I.atr[i];
    return withEntry(s, X.B[i].c);
  }
  // 2026-12-04：入场改为「浪型突破 + MACD 两线零轴上 + ADX>25 + EMV>0 + 15/30/60 都多头」（去掉 DIF>DEA；
  // 三级都多头时每笔 +0.14% vs 不满足 +0.04%），并给出预计能到多少（targets_lab：等长目标 62% 到达，2×ATR 45%）
  function withEntry(s, px) {
    const allBull = s.mt.every((v) => v === 1);
    s.entry = !!(s.wave.ready && s.wave.broke && s.macdUp && s.difDea && s.adx > 25 && s.emv > 0 && allBull);
    s.alerts = s.alerts.filter(([k]) => k !== "entry");
    if (s.entry && cfg().entry !== false) {
      const a = s.atr || 0, p = (v) => sg((v / px - 1) * 100, 2) + "%";
      const t1 = s.wave.tgt, t2 = px + 2 * a;
      s.alerts.unshift(["entry", `✅ 系统 B 买点：浪型突破 + MACD 零轴上且 DIF>DEA + ADX>25 + EMV>0 + 15/30/60 都多头。止损 ${s.wave.stop.toFixed(2)}（${p(s.wave.stop)}）；目标① 等长 ${t1.toFixed(2)}（${p(t1)}，62% 能到）② 2×ATR ${t2.toFixed(2)}（${p(t2)}，45%）；30 分钟不创新高就撤`]);
    } else if (s.wave.ready && s.wave.broke && s.macdUp && s.difDea && s.adx > 25 && s.emv > 0 && !allBull && cfg().entry !== false) {
      s.alerts.unshift(["entry", "⚠️ 浪型突破了，但 15/30/60 分钟没有全是多头——系统 B 不做（不满足时每笔只有 +0.04%）"]);
    }
    return s;
  }

  // ---------------------------------------------------------------- 图
  function draw(el, q, upto, o) {
    o = o || {};
    const B = q.B.slice(0, upto + 1), n = B.length;
    const cls2 = (v, d) => (B[d].c >= B[d - 1].c ? UP : DN);
    const idx = []; for (let i = 0; i < n; i++) idx.push(i);
    const ma = (p) => idx.map((i) => (i >= p - 1 ? idx.slice(i - p + 1, i + 1).reduce((a, j) => a + B[j].c, 0) / p : null));
    const I = wavecoreIndCached(q, B);
    const ser = [{ name: "K", type: "candlestick", data: idx.map((i) => [B[i].o, B[i].c, B[i].l, B[i].h]), xAxisIndex: 0, yAxisIndex: 0, barMaxWidth: 9,
      itemStyle: { color: UP, color0: DN, borderColor: UP, borderColor0: DN }, markPoint: { data: [], symbolSize: 24, label: { fontSize: 10, fontWeight: 700 } }, markLine: { data: [], symbol: "none", silent: true } }];
    [[5, "#f0a020"], [20, "#a855f7"]].forEach(([p, col]) => ser.push({ name: "MA" + p, type: "line", data: ma(p), showSymbol: false, lineStyle: { width: 1.1, color: col }, xAxisIndex: 0, yAxisIndex: 0, silent: true }));
    ser.push({ name: "量", type: "bar", data: idx.map((i) => ({ value: B[i].v, itemStyle: { color: B[i].c >= B[i].o ? UP : DN, opacity: .65 } })), xAxisIndex: 1, yAxisIndex: 1, barMaxWidth: 8, silent: true });
    ser.push({ name: "MACD", type: "bar", data: idx.map((i) => ({ value: +(I.hist[i] || 0).toFixed(3), itemStyle: { color: (I.hist[i] || 0) >= 0 ? UP : DN } })), xAxisIndex: 2, yAxisIndex: 2, barMaxWidth: 5, silent: true,
      markLine: { data: [{ yAxis: 0 }], symbol: "none", silent: true, lineStyle: { color: "#9aa1ab", width: .8 }, label: { show: false } } });
    ser.push({ name: "DIF", type: "line", data: idx.map((i) => +(I.dif[i] || 0).toFixed(3)), showSymbol: false, lineStyle: { width: 1, color: "#1f2328" }, xAxisIndex: 2, yAxisIndex: 2, silent: true });
    ser.push({ name: "DEA", type: "line", data: idx.map((i) => +(I.dea[i] || 0).toFixed(3)), showSymbol: false, lineStyle: { width: 1, color: "#f0a020" }, xAxisIndex: 2, yAxisIndex: 2, silent: true });
    const mp = ser[0].markPoint.data, ml = ser[0].markLine.data;
    (o.fills || []).forEach((f) => {
      const b = f.side === "b";
      mp.push({ coord: [f.i, b ? B[f.i].l : B[f.i].h], value: b ? "买" : "卖", symbol: "pin", symbolRotate: b ? 180 : 0, symbolOffset: [0, b ? 13 : -13], itemStyle: { color: b ? UP : DN }, label: { color: "#fff" } });
    });
    (o.lines || []).forEach((y, k) => { if (y != null) ml.push({ yAxis: y, lineStyle: { color: ["#d97706", "#7c3aed", "#0ea5a4"][k % 3], type: "dashed", width: 1 }, label: { formatter: ["止损", "目标", "开盘"][k % 3], fontSize: 9, color: ["#b45309", "#7c3aed", "#0e7490"][k % 3] } }); });
    if (o.rule) o.rule.forEach((r) => { mp.push({ coord: [r.bi, B[r.bi] ? B[r.bi].l : null], value: "规", symbol: "circle", symbolSize: 9, itemStyle: { color: "#0ea5a4" }, label: { show: false } }); });
    const span = o.span || (window.innerWidth < 600 ? 54 : 90);
    // 横轴：当天的根标成 1..78（和「第几根」一致），前面预热的那几天标时间，方便对上
    const k0 = q.k0 || 0;
    const axLab = B.map((b, i) => (i >= k0 ? String(i - k0 + 1) : (o.reveal ? mm(b.slot) : "·" + mm(b.slot))));
    const ax = (gi, show) => ({ type: "category", gridIndex: gi, boundaryGap: true, data: axLab,
      axisLine: { lineStyle: { color: "#e7e9ee" } }, axisTick: { show: false }, axisLabel: { show, color: "#9aa1ab", fontSize: 10, hideOverlap: true }, splitLine: { show: false } });
    const yx = (gi, k) => ({ scale: true, gridIndex: gi, splitNumber: k, position: "right", axisLabel: { color: "#9aa1ab", fontSize: 10 }, splitLine: { lineStyle: { color: "#eef0f3" } }, axisLine: { show: false } });
    const opt = { animation: false, grid: [{ left: 4, right: 46, top: 8, height: "56%" }, { left: 4, right: 46, top: "64%", height: "10%" }, { left: 4, right: 46, top: "77%", height: "17%" }],
      xAxis: [ax(0, false), ax(1, false), ax(2, true)], yAxis: [yx(0, 4), yx(1, 1), yx(2, 2)],
      dataZoom: [{ type: "inside", xAxisIndex: [0, 1, 2], startValue: Math.max(0, n - span), endValue: n - 1, minValueSpan: 15 }],
      tooltip: { trigger: "axis", axisPointer: { type: "cross" }, confine: true, textStyle: { fontSize: 11 },
        formatter: (ps) => { const p = ps.find((x) => x.seriesName === "K"); if (!p) return ""; const b = B[p.dataIndex];
          return `${o.reveal ? q.info.date + " " : "第 " + (b.slot + 1) + " 根 "}${mm(b.slot)}<br>开 ${b.o.toFixed(2)} 收 ${b.c.toFixed(2)}<br>高 ${b.h.toFixed(2)} 低 ${b.l.toFixed(2)}`; } },
      series: ser };
    if (!chart) chart = mk(el);
    chart.setOption(opt, true);
  }
  const CACHE = new WeakMap();
  function wavecoreIndCached(q, B) { return WaveCore.ind(B); }

  // ---------------------------------------------------------------- 练盘
  function game(q) {
    const G = { i: q.k0, cash: 1, sh: 0, cost: 0, fills: [], eq: [], trips: [], cur: null, hh: 0, hhi: q.k0, log: [], err: {}, msgs: [] };
    const px = (i) => q.B[i].c;
    const eqv = (i) => G.cash + G.sh * px(i);
    const pos = (i) => (G.sh * px(i)) / eqv(i);
    function fill(side, frac, i) {
      const p = q.B[i].o;
      const e0 = G.cash + G.sh * p;
      if (side === "b") {
        const want = e0 * frac - G.sh * p;
        if (want <= e0 * 0.01) return false;
        const amt = Math.min(want, G.cash), sh = amt / (p * (1 + FEE));
        G.cost = (G.cost * G.sh + amt) / (G.sh + sh); G.sh += sh; G.cash -= amt;
        if (!G.cur) G.cur = { i, inv: 0, out: 0 };
        G.cur.inv += amt;
        const ma20 = q.B[Math.max(0, i - 20)].c;
        if (q.B[i - 1] && ma20 && q.B[i - 1].c > ma20 * 2) G.err.chase = (G.err.chase || 0) + 1;
      } else {
        if (G.sh <= 0) return false;
        const sh = frac >= 1 ? G.sh : G.sh * frac, got = sh * p * (1 - FEE);
        G.sh -= sh; G.cash += got; G.cur.out += got;
        if (G.sh < 1e-9) { G.sh = 0; G.trips.push({ pnl: G.cur.out / G.cur.inv - 1, hold: i - G.cur.i }); G.cur = null; G.cost = 0; }
      }
      G.fills.push({ i, side, frac });
      return true;
    }
    return { G, eqv, pos, fill, END: q.B.length - 1 };
  }

  function playView(root, q, on, mode) {
    const g = game(q), G = g.G;
    let justDone = null;
    const step = (order) => {
      if (G.i >= g.END) return;
      const t = G.i + 1;
      let m = "";
      if (order) m = g.fill(order[0], order[1], t) ? `已按 ${q.B[t].o.toFixed(2)} ${order[0] === "b" ? (order[1] >= 1 ? "加到全仓" : "加半仓") : order[1] >= 1 ? "全部卖出" : "卖出一半"}` : (order[0] === "b" ? "已经满仓" : "没有持仓");
      G.i = t;
      G.eq.push(g.eqv(t));
      const s = stateAt(q, t, on);
      if (G.sh > 0) { if (q.B[t].h > G.hh) { G.hh = q.B[t].h; G.hhi = t; } else if (t - G.hhi >= 6) m += (m ? " · " : "") + "⚠️ 已 " + (t - G.hhi) * 5 + " 分钟没创新高"; }
      // 收盘前平仓 / 横盘提醒
      const last = t >= g.END;
      if (last && G.sh > 0) { G.sh && g.fill("s", 1, t); }
      G.msgs = s.alerts.map(([k, text]) => ({ k, text }));
      G.msg = m;
      return s;
    };
    function render() {
      const s = stateAt(q, G.i, on);
      const eq = g.eqv(G.i), r = (eq - 1) * 100, bh = (q.B[G.i].c / q.B[q.k0].o - 1) * 100;
      root.querySelector("#wbig").innerHTML = `<span class="${cls(r)}">${sg(r)}</span><small>这一局</small>`;
      const pf = G.sh > 0 ? g.pos(G.i) : 0;
      root.querySelector("#whs").innerHTML = `第 <b>${G.i - q.k0 + 1}</b> / ${g.END - q.k0 + 1} 根 <b>${mm(q.B[G.i].slot)}</b><br>仓位 <b>${pf > .95 ? "全仓" : pf > .05 ? Math.round(pf * 100) + "%" : "空仓"}</b>` + (G.sh > 0 ? ` · 浮盈 <b class="${cls((q.B[G.i].c / G.cost - 1) * 100)}">${sg((q.B[G.i].c / G.cost - 1) * 100, 1)}</b>` : ` · 一直拿着 <b class="${cls(bh)}">${sg(bh, 1)}</b>`);
      const al = root.querySelector("#wal");
      const rows = s.alerts.map(([k, t]) => `<div class="a"><i>${t.slice(0, 2)}</i><span>${esc(t.slice(2))}</span></div>`);
      const t15 = s.mt.map((v, j) => `<span style="color:${v ? "#1f9d55" : "#e5484d"}">${["15", "30", "60"][j]}分钟 ${v == null ? "—" : v ? "多头" : "非多头"}</span>`).join(" · ");
      al.innerHTML = `<h4>这一刻的信号（按你开着的提醒）</h4>
        <div class="a"><i>🧭</i><span>${t15}<br>ADX ${s.adx.toFixed(0)} · EMV ${s.emv > 0 ? "正" : "负"} · CR ${s.cr.toFixed(0)} · 量比 ${s.vr.toFixed(1)}</span></div>
        ${rows.length ? rows.join("") : '<div class="none">这一刻没有触发提醒。</div>'}`;
      root.querySelector("#wmsg").textContent = G.msg || `第 ${G.i - q.k0 + 1} 根：收 ${q.B[G.i].c.toFixed(2)}`;
      draw(root.querySelector("#wch"), q, G.i, { fills: G.fills, lines: s.wave.ready && !s.wave.broke ? [s.wave.stop, s.wave.tgt] : null, span: Math.max(30, Math.min(78, G.i - q.k0 + 3)) });
      const done = G.i >= g.END, has = G.sh > 0, full = has && g.pos(G.i) > .95;
      if (done) { root.querySelector("#wctl").innerHTML = ""; return; }
      root.querySelector("#wctl").innerHTML = `<div class="btns">
        <button class="b" data-o="b0.5" ${full ? "disabled" : ""}>买半仓<small>按下一根开盘</small></button>
        <button class="n" data-o="next">下一根 ▶<small>观望</small></button>
        <button class="s" data-o="s0.5" ${has ? "" : "disabled"}>卖一半</button>
        <button class="b" data-o="b1" ${full ? "disabled" : ""}>买全仓</button>
        <button class="g" data-o="j5">跳 5 根 ⏩<small>不操作</small></button>
        <button class="s" data-o="s1" ${has ? "" : "disabled"}>全卖</button></div>`;
      root.querySelectorAll("[data-o]").forEach((b) => b.addEventListener("click", () => {
        const o = b.dataset.o;
        if (o === "next") step(null);
        else if (o === "j5") { for (let k = 0; k < 5 && G.i < g.END; k++) step(null); }
        else step([o[0], +o.slice(1)]);
        render();
        if (G.i >= g.END) settle();
      }));
    }

    function settle() {
      if (G.sh > 0) { G.trips.push({ pnl: (G.cur.out + G.sh * q.B[g.END].c * (1 - FEE)) / G.cur.inv - 1, hold: g.END - G.cur.i + 1, open: 1 }); }
      const ret = (g.eqv(g.END) - 1) * 100, bh = (q.B[g.END].c / q.B[q.k0].o - 1) * 100;
      let pk = 1, mdd = 0; G.eq.forEach((v) => { pk = Math.max(pk, v); mdd = Math.min(mdd, v / pk - 1); });
      const n = G.trips.length, w = G.trips.filter((t) => t.pnl > 0).length;
      const ruleNet = q.rule.reduce((a, r) => a * (1 + r.net / 100), 1) - 1;
      const rec = { t: Date.now(), d: bj(), sym: q.info.sym, date: q.info.date, ret: +ret.toFixed(2), bh: +bh.toFixed(2), rule: +(ruleNet * 100).toFixed(2), n, w, mdd: +(mdd * 100).toFixed(2) };
      const S = st(); (S.games = S.games || []).push(rec); sv(S);
      draw(root.querySelector("#wch"), q, g.END, { fills: G.fills, reveal: true, rule: q.rule, span: 78 });
      const beats = ret - bh;
      root.querySelector("#wres").innerHTML = `<div class="res"><h3>结算 · 比一直拿着 ${beats >= 0 ? "多" : "少"} ${Math.abs(beats).toFixed(2)} 个百分点</h3>
        <p style="font-size:14.5px;line-height:1.6;margin:6px 0">揭晓：<b>${esc(q.info.n)}</b> · <b>${esc(q.info.date)}</b> · 日线 20 日线${q.d20 ? "向上" : "没往上"} · 当天振幅门槛 ${(q.th * 100).toFixed(1)}%</p>
        <div class="kv"><div><b class="${cls(ret)}">${sg(ret)}</b><span>这一局</span></div><div><b class="${cls(bh)}">${sg(bh)}</b><span>一直拿着</span></div>
          <div><b class="${cls(ruleNet * 100)}">${sg(ruleNet * 100)}</b><span>按规则这一天（${q.rule.length} 笔）</span></div>
          <div><b>${n}</b><span>你的交易笔数</span></div><div><b>${n ? Math.round(w / n * 100) + "%" : "—"}</b><span>胜率</span></div><div><b class="${cls(mdd * 100)}">${sg(mdd * 100)}</b><span>最大回撤</span></div></div>
        ${q.rule.length ? `<p style="font-size:13.5px;line-height:1.7;margin:6px 0">规则在这个品种、这段时间上一共 ${META.sym[q.info.sym].ntr} 笔，每笔平均 ${sg(META.sym[q.info.sym].avg, 3)}、胜率 ${META.sym[q.info.sym].win}%。这一天的几笔：${q.rule.map((r) => `${r.ti} 买 ${r.pi} → ${r.to} 卖 ${r.po}（${sg(r.net, 2)}）`).join("；")}</p>` : '<p style="font-size:13.5px;color:var(--sub);margin:6px 0">按规则这一天一笔都没做——规则只做「浪型就绪 + 突破 + MACD 零轴上 + ADX>25 + EMV>0」，没有就不做。</p>'}
        <div class="btns" style="grid-template-columns:1fr 1fr"><button class="n" id="wagain">再来一天 ▶</button><button class="g" id="wme">看我的成绩</button></div>
        <p class="muted small">图上红「买」绿「卖」是你的操作，青色圆点是规则在这一天的入场。价格换算成「上一个交易日收盘 = 100」，涨跌幅和真实一致。</p></div>`;
      root.querySelector("#wagain").addEventListener("click", () => go("play", mode));
      root.querySelector("#wme").addEventListener("click", () => { location.hash = "#/wave/me"; });
      root.querySelector("#wmsg").textContent = "收盘了，结算如下 👇";
    }

    root.innerHTML = `<div class="hd"><div class="big" id="wbig"></div><div class="hs" id="whs"></div></div>
      <div class="ch" id="wch"></div>
      <div class="al" id="wal"></div>
      <div class="toast" id="wmsg"></div>
      <div id="wctl"></div><div id="wres"></div>
      <details class="f"><summary>这些提醒是什么意思（点开）</summary><ul>
        <li><b>大级别方向</b>：15 / 30 / 60 分钟都是多头才做（收盘在 20 均线上、20 均线比 5 根前高）。回测里三级都多头时每笔 +0.140%，不满足只有 +0.040%。</li>
        <li><b>浪型就绪</b>：一浪低点→高点、回调出二浪，回调幅度在 30%~80% 之间；突破一浪高点买，止损二浪低点，目标 = 二浪低点 + 一浪长度。</li>
        <li><b>入场齐了（系统 B）</b>：浪型突破 + MACD 两线在零轴上 + ADX>25 + EMV>0 + 15/30/60 分钟都是多头。会同时给出止损和两个目标价（等长目标 62% 能到、2×ATR 45%）。</li>
        <li><b>长上影 + 放量</b>：冲高那根上影线占一半以上又放量，之后 30 分钟急跌概率 17.6%（平时 12.4%），先减一半。</li>
        <li><b>长下影 + 放量</b>：之后 30 分钟急涨概率 18.5%（平时 12.9%）；MACD 还在零轴上时，这种回调更容易被接住。</li>
        <li><b>MACD 掉到零轴下</b>：回调更容易变成下跌，别抄底。</li>
        <li>提醒可以在 <a href="#/wave/set">⚙️ 提醒设置</a> 里逐条关掉，练的时候默认按你的设置给提示。</li></ul></details>`;
    render();
  }

  // ---------------------------------------------------------------- 实时盯盘
  async function liveBars(sym) {
    const u = `https://web.ifzq.gtimg.cn/appstock/app/dayus/query?code=${encodeURIComponent(TX[sym])}&_=${Date.now()}`;
    const r = await fetch(u, { cache: "no-store" });
    const d = (await r.json()).data[TX[sym]].data || [];
    const out = [];
    d.slice().reverse().forEach((day) => {           // 腾讯给的是新→旧，反过来
      const pts = (day.data || []).map((s) => { const p = s.split(" "); return { m: +p[0], p: +p[1], cv: +p[2] }; });
      let prevCum = 0;
      for (let i = 0; i < pts.length; i += 5) {
        const g = pts.slice(i, i + 5).filter((x) => x.p > 0);
        if (!g.length) continue;
        const vol = g[g.length - 1].cv - prevCum; prevCum = g[g.length - 1].cv;
        out.push({ day: day.date, slot: Math.round((g[0].m - 930) / 5), o: g[0].p, h: Math.max(...g.map((x) => x.p)), l: Math.min(...g.map((x) => x.p)), c: g[g.length - 1].p, v: Math.max(0, vol) });
      }
    });
    return out;
  }

  async function liveView(root, sym) {
    sym = sym || "SOXL";
    root.innerHTML = `<div class="live">${LIVE_SYM.map(([k, , n]) => `<a href="#/wave/live/${k}" class="${k === sym ? "on" : ""}">${esc(n)}</a>`).join("")}</div>
      <div id="wlv">${A.LOADING("正在取最新分时…")}</div>
      <p class="muted small" style="margin-top:10px">数据：腾讯五日分时（1 分钟合成 5 分钟），只含常规时段；<b>页面开着才会提醒</b>。美股三倍 ETF 不隔夜，收盘前记得平。</p>`;
    const box = root.querySelector("#wlv");
    let prevKeys = null;
    try { await A.need("lib"); } catch (e) { box.innerHTML = A.FAIL("图表库加载失败"); return; }
    async function tick() {
      try {
        const B = await liveBars(sym);
        if (!B.length) throw new Error("没数据");
        const I = WaveCore.ind(B), W = WaveCore.waves(B, RMIN);
        const H = { 15: WaveCore.higher(B, B, 15), 30: WaveCore.higher(B, B, 30), 60: WaveCore.higher(B, B, 60) };
        const i = B.length - 1, on = cfg();
        const s = WaveCore.stateAt(I, W, B, i, on);
        const mt = ["15", "30", "60"].map((g) => (H[g].trend[i] == null ? null : H[g].trend[i]));
        s.mt = mt.map((v) => (v == null ? null : v ? 1 : 0)); s.atr = I.atr[i]; withEntry(s, B[i].c);
        const lastDay = B[i].day, dn = B.filter((b) => b.day === lastDay);
        const op = dn.length ? dn[0].o : B[i].o, hi = Math.max(...dn.map((b) => b.h)), lo = Math.min(...dn.map((b) => b.l));
        const chg = (B[i].c / op - 1) * 100;
        const all = mt.every((v) => v === true), none = mt.every((v) => v === false);
        const dirTxt = all ? '<b style="color:#1f9d55">三个级别都是多头</b>' : none ? '<b style="color:#e5484d">三个级别都是空头</b>' : '<b style="color:#b45309">级别之间不一致</b>';
        box.innerHTML = `<div class="hd"><div class="big"><span class="${cls(chg)}">${sg(chg)}</span><small>今日（${esc(NAME[sym])} ${B[i].c.toFixed(2)}）</small></div>
            <div class="hs">${esc(lastDay)} ${mm(B[i].slot)}<br>高 ${hi.toFixed(2)} 低 ${lo.toFixed(2)}</div></div>
          <div class="card2" style="border-left-color:${all ? "#1f9d55" : none ? "#e5484d" : "#d97706"}">
            <h4>${dirTxt}</h4>
            <p>15 分钟 ${mt[0] == null ? "—" : mt[0] ? "多头" : "非多头"} · 30 分钟 ${mt[1] == null ? "—" : mt[1] ? "多头" : "非多头"} · 60 分钟 ${mt[2] == null ? "—" : mt[2] ? "多头" : "非多头"}<br>
            ADX ${s.adx.toFixed(0)} · EMV ${s.emv > 0 ? "正" : "负"} · CR ${s.cr.toFixed(0)} · 量比 ${s.vr.toFixed(1)} · MACD ${s.macdUp ? "两线在零轴上" : "不在零轴上"}${s.difDea ? "、DIF 在 DEA 上" : "、DIF 在 DEA 下"}</p></div>
          <div class="al"><h4>现在的提醒</h4>${s.alerts.length ? s.alerts.map(([k, t]) => `<div class="a"><i>${t.slice(0, 2)}</i><span>${esc(t.slice(2))}</span></div>`).join("") : '<div class="none">这一刻没有触发提醒。</div>'}</div>
          <div class="ch" id="wlvch"></div>`;
        const dayIx = []; let dcur = -1; B.forEach((b, k) => { if (!k || b.day !== B[k - 1].day) dcur++; dayIx.push(dcur); });
        draw(box.querySelector("#wlvch"), { B, dd: dayIx, k0: 0, info: { date: lastDay } }, B.length - 1, { reveal: true, span: 54 });
        // 新提醒 → 系统通知
        const keys = s.alerts.map(([k]) => k).sort().join(",");
        if (prevKeys != null && keys !== prevKeys && keys && window.__wvNotify) {
          const fresh = s.alerts.filter(([k]) => !prevKeys.split(",").includes(k));
          fresh.forEach(([k, t]) => { try { new Notification(`${NAME[sym]} · ${t.slice(0, 2)}`, { body: t.slice(2), tag: "wave-" + k }); } catch (e) { /* 忽略 */ } });
        }
        prevKeys = keys;
      } catch (e) {
        console.warn("[wave] live", e);
        box.innerHTML = `<div class="res">取不到分时数据（可能是美股休市或网络问题）。<a href="javascript:void(0)" id="wrf">重试</a><br><small class="muted">${esc(String(e && e.message || e))}</small></div>`;
        const b = box.querySelector("#wrf"); if (b) b.addEventListener("click", tick);
      }
    }
    tick();
    clearInterval(TIMER); TIMER = setInterval(tick, 30000);
    root.insertAdjacentHTML("beforeend", "");
  }

  // ---------------------------------------------------------------- 提醒设置
  function setView(root) {
    const c = cfg();
    root.innerHTML = `<div class="res"><h3>⚙️ 提醒设置</h3>
        <p class="muted" style="font-size:13px;line-height:1.6;margin:4px 0">打开的在练盘每一步和实时盯盘里都会提示；关掉的就不出现。改完立刻生效，存在这台设备。</p></div>
      <div class="card2" style="border-left-color:#0ea5a4;padding:2px 14px">${WaveCore.ALERTS.map(([k, n, d]) => `<div class="wvsw"><div class="wvtx"><b>${esc(n)}</b><em>${esc(d)}</em></div><button class="wvtg ${c[k] ? "on" : ""}" data-k="${k}" aria-label="${esc(n)}" role="switch"></button></div>`).join("")}</div>
      <div style="display:flex;gap:8px;margin:10px 0;flex-wrap:wrap">
        <button id="wall" style="border:1px solid var(--line);background:var(--card);border-radius:10px;padding:9px 14px;font-size:14px;cursor:pointer">全部打开</button>
        <button id="wno" style="border:1px solid var(--line);background:var(--card);border-radius:10px;padding:9px 14px;font-size:14px;cursor:pointer">全部关掉</button>
        <button id="wnt" style="border:1px solid var(--line);background:var(--card);border-radius:10px;padding:9px 14px;font-size:14px;cursor:pointer">开系统通知</button></div>
      <div class="card2" style="border-left-color:#64748b"><h4>📱 关于手机提醒</h4>
        <p>网页版有两种：<b>页面里提示</b>（练盘和盯盘都实时显示）和<b>系统通知</b>（需要你在这里授权，而且页面得开着或留在后台）。</p>
        <p>真正「App 关掉也能弹」的推送要先做成原生 App 再接推送服务，这个还没做。目前最实用的用法：开盘后开着「实时盯盘」页，手机放旁边，触发就弹通知。</p></div>`;
    root.querySelectorAll(".wvtg").forEach((b) => b.addEventListener("click", () => {
      const S = st(); S.cfg = Object.assign(cfg(), {}); S.cfg[b.dataset.k] = !S.cfg[b.dataset.k]; sv(S);
      b.classList.toggle("on", !!S.cfg[b.dataset.k]);
    }));
    root.querySelector("#wall").addEventListener("click", () => { const S = st(); S.cfg = {}; WaveCore.ALERTS.forEach(([k]) => (S.cfg[k] = true)); sv(S); setView(root); });
    root.querySelector("#wno").addEventListener("click", () => { const S = st(); S.cfg = {}; WaveCore.ALERTS.forEach(([k]) => (S.cfg[k] = false)); sv(S); setView(root); });
    root.querySelector("#wnt").addEventListener("click", async () => {
      if (!("Notification" in window)) return alert("这个浏览器不支持系统通知，用 Chrome / Safari 加到桌面后再试。");
      const p = await Notification.requestPermission();
      window.__wvNotify = p === "granted";
      alert(p === "granted" ? "已开启：盯盘时出现新提醒会弹通知。" : "没有授权，只能在页面里提示。");
    });
  }

  // ---------------------------------------------------------------- 我的成绩
  function meView(root) {
    const S = st(), gs = (S.games || []).slice();
    if (!gs.length) { root.innerHTML = `<div class="res"><h3>还没有成绩</h3><p class="muted">先去 <a href="#/wave/play">练一天</a>。成绩只存在这台设备的浏览器里。</p></div>`; return; }
    const n = gs.length, avg = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0);
    const ret = avg(gs.map((g) => g.ret)), bh = avg(gs.map((g) => g.bh)), rule = avg(gs.map((g) => g.rule));
    const beat = gs.filter((g) => g.ret > g.bh).length, beatR = gs.filter((g) => g.ret > g.rule).length;
    const trades = gs.reduce((a, g) => a + g.n, 0), wins = gs.reduce((a, g) => a + g.w, 0);
    const idle = gs.filter((g) => !g.n).length;
    const last = gs.slice(-10), la = avg(last.map((g) => g.ret)), lb = avg(last.map((g) => g.bh)), lr = avg(last.map((g) => g.rule));
    root.innerHTML = `<div class="res"><h3>📋 我的浪型练盘（${n} 天）</h3>
        <div class="kv"><div><b class="${cls(ret)}">${sg(ret, 2)}</b><span>平均每天</span></div><div><b class="${cls(bh)}">${sg(bh, 2)}</b><span>一直拿着</span></div>
          <div><b class="${cls(rule)}">${sg(rule, 2)}</b><span>按规则</span></div><div><b>${Math.round(beat / n * 100)}%</b><span>跑赢一直拿着（${beat}/${n}）</span></div>
          <div><b>${Math.round(beatR / n * 100)}%</b><span>跑赢规则（${beatR}/${n}）</span></div><div><b>${trades ? Math.round(wins / trades * 100) + "%" : "—"}</b><span>胜率（${trades} 笔）</span></div></div>
        <p style="font-size:14px;line-height:1.7">最近 10 天：你 ${sg(la, 2)} / 一直拿着 ${sg(lb, 2)} / 按规则 ${sg(lr, 2)}。${idle ? `有 ${idle} 天一笔没做（规则没机会时空仓也对）。` : ""}</p>
        <p style="font-size:13.5px;line-height:1.7;color:var(--sub)">${ret > bh ? "你整体跑赢了一直拿着。" : "你整体还没跑赢一直拿着——三倍 ETF 日内做不好，不如直接拿着。"} ${ret > rule ? "你也跑赢了按规则走，说明这几天的手感不错（样本还小，别当结论）。" : "还没跑赢按规则走，说明照规则做更省心，先练到能稳定接近规则。"}</p></div>
      <h2 style="font-size:16px;margin:14px 0 6px">最近 12 天</h2><div class="lst">${gs.slice(-12).reverse().map((g) => `<div class="r"><span>${esc(g.d.slice(5))} ${esc(g.sym)} · ${g.n} 笔</span><span><b class="${cls(g.ret)}">${sg(g.ret, 1)}</b> <small class="muted">拿着 ${sg(g.bh, 1)} · 规则 ${sg(g.rule, 1)}</small></span></div>`).join("")}</div>
      <p class="muted small" style="margin-top:8px">成绩只存在这台设备的浏览器里。<a href="javascript:void(0)" id="wclr">清空成绩</a></p>`;
    root.querySelector("#wclr").addEventListener("click", () => { if (confirm("清空这台设备上的全部练盘成绩？")) { const S2 = st(); S2.games = []; sv(S2); meView(root); } });
  }

  // ---------------------------------------------------------------- 规则卡
  function ruleView(root) {
    const S = META.sym;
    root.innerHTML = `<div class="res" style="border-left:5px solid #0ea5a4"><h3>📖 这套规则哪来的、靠谱到什么程度</h3>
      <p style="font-size:14px;line-height:1.7">都是拿 SOXL / SOXS / TQQQ / SQQQ 的 1 分钟线（2023 起）严格测出来的，练盘和盯盘的提示和你看到的研究报告用的是同一套算法。</p></div>
      <div class="card2"><h4>1. 大级别方向：15 / 30 / 60 分钟都多头才做</h4>
        <p>多头 = 这个级别收盘在 20 均线上、20 均线比 5 根前高。回测：三级都多头时三倍半导体每笔 <b>+0.140%</b>（206 笔，胜率 62%），不满足只有 +0.040%；三倍纳指 −0.020% vs −0.171%。</p>
        <p class="muted">压力位没用：冲高碰到 15/30/60 分钟前高之后 30 分钟急跌概率 9.8%~11%，比平时 12.4% 还低。<a href="#/report/20261203_1240">完整报告 ›</a></p></div>
      <div class="card2"><h4>2. 入场：浪型突破 + MACD 零轴上 + ADX>25 + EMV>0</h4>
        <p>突破一浪高点买（挂突破单），止损二浪低点，目标 = 二浪低点 + 一浪长度；入场后 30 分钟不创新高就撤；收盘前必平。</p>
        <table class="tbl"><tr><th>品种</th><th>笔数</th><th>每笔</th><th>胜率</th></tr>
          ${Object.entries(S).map(([k, v]) => `<tr><td>${esc(v.name)}</td><td>${v.ntr}</td><td class="${cls(v.avg)}">${sg(v.avg, 3)}</td><td>${v.win}%</td></tr>`).join("")}</table>
        <p class="muted">三倍纳指（TQQQ/SQQQ）这套是亏的，练它可以，别拿它真做。</p></div>
      <div class="card2"><h4>3. 出场：长上影 + 放量先减一半</h4>
        <p>冲高那根上影线占一半以上又放量，之后 30 分钟急跌概率 <b>17.6%</b>（平时 12.4%），平均再跌 0.08%——这是所有指标里最准的一个。反过来「长下影 + 放量」之后急涨概率 18.5%。</p>
        <p class="muted">CR 冲到 150 / 200 以上拐头<b>不是卖点</b>（急跌概率 8.9%，比平时还低）；MACD 红柱缩短就走会走太早。等这些信号出来时价格通常已回吐 0.8%~1.8%，所以你感觉「指标滞后」是对的。<a href="#/report/20261203_0935">完整报告 ›</a></p></div>
      <div class="card2" style="border-left-color:#64748b"><h4>4. 成本与提醒</h4>
        <p>练盘每边按 0.06% 扣（1 美分滑点 + $1.99/7000 手续费）。提醒可逐条开关，在 <a href="#/wave/set">⚙️ 提醒设置</a>。</p>
        <p class="muted">提醒只是把回测里有效的条件摆在你眼前，不替你判断；历史有效不代表以后有效。</p></div>`;
  }

  // ---------------------------------------------------------------- 路由
  const MODES = [["play", "🎯 练一天"], ["rule", "🎓 有规则的那天"], ["live", "📡 实时盯盘"], ["set", "⚙️ 提醒设置"], ["me", "📋 我的成绩"], ["cards", "📖 规则卡"]];
  function go(m, c) { const h = "#/wave/" + m + (c ? "/" + c : ""); if (location.hash === h) render(m, c); else location.hash = h; }
  function pick(withRule) {
    const S = st(), seen = new Set(S.seen || []);
    let L = META.cat.filter((r) => (withRule ? r[2] === 1 : true) && !seen.has(r[0]));
    if (!L.length) L = META.cat.filter((r) => !!r[2] === !!withRule);
    return L[Math.floor(Math.random() * L.length)][0];
  }
  function render(m, c) {
    const root = ROOT; if (!root) return;
    const tok = A.tok(); chart = null; clearInterval(TIMER);
    root.innerHTML = `<div class="modes">${MODES.map(([k, t]) => `<a href="#/wave/${k}" class="${k === m ? "on" : ""}">${t}</a>`).join("")}</div><div id="wbody">${A.LOADING()}</div>`;
    const body = root.querySelector("#wbody");
    if (m === "set") { setView(body); return; }
    if (m === "me") { meView(body); return; }
    if (m === "cards") { ruleView(body); return; }
    if (m === "live") { liveView(body, c); return; }
    const id = pick(m === "rule");
    getJSON("wavelab/q/" + id + ".json").then((q) => {
      if (!A.alive(tok)) return;
      prep(q); q.id = id;
      const S = st(); S.seen = [...new Set([...(S.seen || []), id])].slice(-300); sv(S);
      A.need("lib").then(() => { if (A.alive(tok)) playView(body, q, cfg(), m); }).catch(() => { if (A.alive(tok)) body.innerHTML = A.FAIL("图表库加载失败"); });
    }).catch(() => { if (A.alive(tok)) body.innerHTML = A.FAIL("题库加载失败"); });
  }

  window.__mod_wave = {
    page(m, c) {
      document.title = "浪型练盘 · 小七投研";
      A.app.innerHTML = `<div class="wv"><h1 style="margin-bottom:4px">🌊 浪型练盘 · 三倍 ETF 日内</h1><div id="wroot">${A.LOADING()}</div></div>${A.DISC}`;
      ROOT = null;
      const tok = A.tok();
      getJSON("wavelab/index.json").then((M) => {
        if (!A.alive(tok)) return;
        META = M; ROOT = document.getElementById("wroot");
        render(MODES.some(([k]) => k === m) || !m ? m || "play" : m, c);
      }).catch(() => { if (A.alive(tok)) document.getElementById("wroot").innerHTML = A.FAIL(); });
    },
  };
  window.addEventListener("hashchange", () => clearInterval(TIMER));
})();
