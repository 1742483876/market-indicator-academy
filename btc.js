/* ₿ 比特币（实时行情 · 压力支撑 · 趋势判断）（2026-12-25 老大：点进去就能看大趋势/小趋势、关键位、看多看空到哪）
   数据：btc_lens.py → btc_lens.json（币安 BTCUSDT 现货，北京时间）。方法：交易员江河「关键位+多周期结构」量化改写 + 马马咯多周期结构状态。 */
(function () {
  const A = window.__APP;
  const { app, esc, FAIL, DISC, getJSON } = A;
  if (!document.getElementById("btc-css")) {
    const st = document.createElement("style"); st.id = "btc-css";
    st.textContent = `
.bt-h{display:flex;align-items:flex-end;gap:10px;margin:2px 0 10px}
.bt-p{font-size:34px;font-weight:800;font-variant-numeric:tabular-nums;line-height:1}
.bt-t{font-size:12px;color:var(--sub)}
.bt-card{background:var(--card);border:1px solid var(--line);border-radius:14px;padding:12px 14px;margin:0 0 10px}
.bt-card h3{margin:0 0 8px;font-size:15px}
.bt-row{display:grid;grid-template-columns:1fr;gap:0}
@media(min-width:760px){.bt-row{grid-template-columns:1fr 1fr;gap:10px}}
.bt-card,.bt-h{min-width:0;max-width:100%;box-sizing:border-box;overflow-wrap:anywhere}
.bt-wrap{max-width:100%;overflow-x:hidden}
.bt-k table,.bt-card table{table-layout:fixed;width:100%}
.bt-card td{padding:2px 2px;font-size:12.5px}
.bt-sc div{min-width:0}
.bt-t{min-width:0}
.bt-tag{display:inline-block;font-size:12px;font-weight:700;padding:1px 7px;border-radius:6px;margin-left:4px}
.bt-up{color:#d93a3a;background:rgba(217,58,58,.1)}.bt-dn{color:#1f9d55;background:rgba(31,157,85,.1)}.bt-neu{color:#a06b00;background:rgba(224,138,30,.12)}
.bt-k{font-size:13px;line-height:1.7}
.bt-k b{font-variant-numeric:tabular-nums}
.bt-bar{position:relative;height:10px;background:var(--soft);border-radius:5px;margin:10px 0 4px}
.bt-bar i{position:absolute;top:-3px;width:3px;height:16px;background:var(--ink,#222);border-radius:2px}
.bt-bar em{position:absolute;top:0;height:10px;border-radius:5px;background:rgba(224,138,30,.35)}
.bt-sc{display:grid;grid-template-columns:repeat(3,1fr);text-align:center;gap:6px}
.bt-sc div{background:var(--soft);border-radius:10px;padding:8px 4px}
.bt-sc b{display:block;font-size:17px;font-variant-numeric:tabular-nums}
.bt-sc span{font-size:11px;color:var(--sub)}
.bt-muted{color:var(--sub);font-size:12px;line-height:1.6}
.bt-tb td{padding:3px 2px;font-variant-numeric:tabular-nums}
.bt-tb td:first-child{text-align:left}
.bt-tabs{display:flex;gap:6px;flex-wrap:wrap;margin:0 0 8px}
.bt-tabs button{border:0;border-radius:999px;padding:5px 11px;font-size:12.5px;background:var(--soft);color:var(--sub);cursor:pointer}
.bt-tabs button.on{background:#e8382f;color:#fff;font-weight:700}
.bt-live svg{width:100%;height:250px;display:block;touch-action:pan-y;cursor:grab;user-select:none}
#bt-sub svg{touch-action:pan-y}
.bt-li{display:flex;gap:8px;align-items:baseline;font-variant-numeric:tabular-nums;margin-bottom:4px}
.bt-li b{font-size:19px}
.bt-ov button{padding:3px 9px;font-size:12px}
.bt-li2{font-size:11px;font-variant-numeric:tabular-nums;min-height:15px}
#bt-sub svg{width:100%;height:84px;display:block}
.bt-st{display:grid;grid-template-columns:repeat(3,1fr);gap:6px;margin-top:8px}
.bt-st div{background:var(--soft);border-radius:8px;padding:6px 2px;text-align:center}
.bt-st b{display:block;font-size:13.5px;font-variant-numeric:tabular-nums}
.bt-st span{font-size:10.5px;color:var(--sub)}
`;
    document.head.appendChild(st);
  }
  const f0 = (x) => (x == null ? "—" : Math.round(x).toLocaleString("en-US"));
  const W = { up: "上升", down: "下降", range: "震荡", mixed: "不明确" };
  const cls = (t) => t === "up" ? "bt-up" : (t === "down" ? "bt-dn" : "bt-neu");

  // ---- 实时分时 / K 线 + 压力支撑 + 指标（2026-12-26）----
  const TFS = [["1m", 1440], ["15m", 500], ["1h", 500], ["4h", 500], ["1d", 500]];
  let timer = null, tfIdx = 0, bars = [], IND = null, LV = [], curI = -1;
  let MAIN = localStorage.getItem("btcMain") || "均线", SUB = localStorage.getItem("btcSub") || "MACD";
  const UP = "#d93a3a", DN = "#1f9d55";
  async function fetchBars(iv, n) {
    let out = [], end = null;
    while (n > 0) {
      const lim = Math.min(n, 1000);
      const u = `https://data-api.binance.vision/api/v3/klines?symbol=BTCUSDT&interval=${iv}&limit=${lim}` + (end ? `&endTime=${end}` : "");
      const r = await fetch(u, { cache: "no-store" }); if (!r.ok) break;
      const a = await r.json(); if (!a.length) break;
      out = a.map((x) => ({ t: x[0], o: +x[1], h: +x[2], l: +x[3], c: +x[4], v: +x[5] })).concat(out);
      n -= a.length; if (a.length < lim) break; end = a[0][0] - 1;
    }
    if (iv === "1m") { const g = []; for (let i = 0; i < out.length; i += 2) { const x = out.slice(i, i + 2); g.push({ t: x[0].t, o: x[0].o, h: Math.max(...x.map((y) => y.h)), l: Math.min(...x.map((y) => y.l)), c: x[x.length - 1].c, v: x.reduce((s, y) => s + y.v, 0) }); } out = g; }
    return out;
  }
  function calc(b) {
    const c = b.map((x) => x.c), n = c.length;
    const sma = (x, p) => { const o = Array(x.length).fill(null); let s = 0; for (let i = 0; i < x.length; i++) { s += x[i]; if (i >= p) s -= x[i - p]; if (i >= p - 1) o[i] = s / p; } return o; };
    const ema = (x, p) => { const o = []; const k = 2 / (p + 1); let e = 0; x.forEach((v, i) => { e = i ? e + k * (v - e) : v; o.push(e); }); return o; };
    const I = { ma20: sma(c, 20), ma60: sma(c, 60), vma: sma(b.map((x) => x.v), 20), bu: Array(n).fill(null), bd: Array(n).fill(null) };
    I.bm = I.ma20;
    for (let i = 19; i < n; i++) { const w = c.slice(i - 19, i + 1), m = w.reduce((a, x) => a + x, 0) / 20, sd = Math.sqrt(w.reduce((a, x) => a + (x - m) ** 2, 0) / 20); I.bu[i] = m + 2 * sd; I.bd[i] = m - 2 * sd; }
    const e12 = ema(c, 12), e26 = ema(c, 26); I.dif = e12.map((x, i) => x - e26[i]); I.dea = ema(I.dif, 9); I.hist = I.dif.map((x, i) => 2 * (x - I.dea[i]));
    I.rsi = Array(n).fill(null); let ag = 0, al = 0;
    for (let i = 1; i < n; i++) { const ch = c[i] - c[i - 1], g = Math.max(ch, 0), l = Math.max(-ch, 0);
      if (i <= 14) { ag += g / 14; al += l / 14; if (i === 14) I.rsi[i] = al === 0 ? 100 : 100 - 100 / (1 + ag / al); }
      else { ag = (ag * 13 + g) / 14; al = (al * 13 + l) / 14; I.rsi[i] = al === 0 ? 100 : 100 - 100 / (1 + ag / al); } }
    I.k = []; I.d = []; I.j = []; let pk = 50, pd = 50;
    for (let i = 0; i < n; i++) { const w = b.slice(Math.max(0, i - 8), i + 1), ll = Math.min(...w.map((x) => x.l)), hh = Math.max(...w.map((x) => x.h));
      const rsv = hh > ll ? (c[i] - ll) / (hh - ll) * 100 : 50; pk = pk * 2 / 3 + rsv / 3; pd = pd * 2 / 3 + pk / 3; I.k.push(pk); I.d.push(pd); I.j.push(3 * pk - 2 * pd); }
    return I;
  }
  const fx = (x, d) => (x == null || isNaN(x) ? "—" : Number(x).toFixed(d == null ? 0 : d));
  // 画面窗口：CNT 根，END=-1 贴着最新（12-26 老大：要能左右拖、缩放）
  let CNT = 360, END = -1, SEL = -1;
  const win = () => { const n = bars.length, e = END < 0 ? n : Math.min(Math.max(END, Math.min(CNT, n)), n); return [Math.max(0, e - CNT), e]; };
  function draw() {
    const box = document.getElementById("bt-svg"); if (!box || !bars.length) return;
    const W = 600, H = 250, R = 46, live = tfIdx === 0, I = IND, last = bars[bars.length - 1].c;
    const [s0, e0] = win(), m = Math.max(1, e0 - s0), vb = bars.slice(s0, e0);
    let lo = Math.min(...vb.map((b) => b.l)), hi = Math.max(...vb.map((b) => b.h));
    const span = Math.max(hi - lo, hi * 0.003);
    const shown = LV.filter((l) => l.p > lo - span * 0.5 && l.p < hi + span * 0.5);
    shown.forEach((l) => { lo = Math.min(lo, l.p); hi = Math.max(hi, l.p); });
    if (MAIN === "布林") for (let i = s0; i < e0; i++) if (I.bu[i] != null) { hi = Math.max(hi, I.bu[i]); lo = Math.min(lo, I.bd[i]); }
    const pad = (hi - lo) * 0.06 || 1; lo -= pad; hi += pad;
    const X = (i) => (i - s0 + 0.5) * (W - R) / m, Y = (v) => H - (v - lo) / (hi - lo) * H;
    let g = "";
    for (let k = 0; k <= 3; k++) { const v = lo + (hi - lo) * k / 3; g += `<line x1="0" x2="${W - R}" y1="${Y(v)}" y2="${Y(v)}" stroke="#eee"/><text x="${W - R + 4}" y="${Y(v) + 4}" font-size="11" fill="#999">${Math.round(v)}</text>`; }
    let body = "";
    if (live) {
      const pts = vb.map((b, k) => `${X(k + s0).toFixed(1)},${Y(b.c).toFixed(1)}`).join(" ");
      body = `<polygon points="${X(s0)},${H} ${pts} ${X(e0 - 1)},${H}" fill="rgba(232,56,47,.12)"/><polyline points="${pts}" fill="none" stroke="#e8382f" stroke-width="1.4"/>`;
    } else {
      const w = Math.max(1, (W - R) / m * 0.62);
      body = vb.map((b, k) => { const col = b.c >= b.o ? UP : DN, x = X(k + s0);
        return `<line x1="${x}" x2="${x}" y1="${Y(b.h)}" y2="${Y(b.l)}" stroke="${col}" stroke-width="0.8"/><rect x="${x - w / 2}" y="${Y(Math.max(b.o, b.c))}" width="${w}" height="${Math.max(0.8, Math.abs(Y(b.o) - Y(b.c)))}" fill="${col}"/>`; }).join("");
    }
    const pl = (arr, col) => { const p = []; for (let i = s0; i < e0; i++) { const v = arr[i]; if (v != null && v >= lo && v <= hi) p.push(`${X(i).toFixed(1)},${Y(v).toFixed(1)}`); } return p.length > 1 ? `<polyline points="${p.join(" ")}" fill="none" stroke="${col}" stroke-width="1"/>` : ""; };
    let ov = "";
    if (MAIN === "均线") ov = pl(I.ma20, "#f08c00") + pl(I.ma60, "#8b5cf6");
    else if (MAIN === "布林") ov = pl(I.bu, "#f08c00") + pl(I.bm, "#8b5cf6") + pl(I.bd, "#0ea5a5");
    let prevY = -99, alt = false;
    const lvl = shown.slice().sort((a, b) => b.p - a.p).map((l) => { const up = l.p > last, col = up ? UP : DN, y = Y(l.p);
      alt = (y - prevY < 14) ? !alt : false; prevY = y; const lx = alt ? 180 : 2;
      return `<line x1="0" x2="${W - R}" y1="${y}" y2="${y}" stroke="${col}" stroke-width="1" stroke-dasharray="5 3" opacity=".8"/><rect x="${lx}" y="${y - 13}" width="${(String(Math.round(l.p)).length + l.tag.length) * 7 + 22}" height="12" rx="3" fill="#fff" opacity=".85"/><text x="${lx + 3}" y="${y - 3}" font-size="10" font-weight="700" fill="${col}">${up ? "压" : "撑"} ${l.tag} ${Math.round(l.p)}</text>`; }).join("");
    let hiI = s0, loI = s0; for (let i = s0; i < e0; i++) { if (bars[i].h > bars[hiI].h) hiI = i; if (bars[i].l < bars[loI].l) loI = i; }
    const anchor = (i) => (X(i) > (W - R) * 0.8 ? "end" : (X(i) < 40 ? "start" : "middle"));
    const ext = `<text x="${X(hiI)}" y="${Math.max(10, Y(bars[hiI].h) - 4)}" font-size="10" font-weight="700" fill="${UP}" text-anchor="${anchor(hiI)}">▲ 高 ${Math.round(bars[hiI].h)}</text><text x="${X(loI)}" y="${Math.min(H - 2, Y(bars[loI].l) + 12)}" font-size="10" font-weight="700" fill="${DN}" text-anchor="${anchor(loI)}">▼ 低 ${Math.round(bars[loI].l)}</text>`;
    box.innerHTML = `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none">${g}${body}${ov}${lvl}${ext}<line id="bt-cur" x1="-9" x2="-9" y1="0" y2="${H}" stroke="#888" stroke-dasharray="3 2"/></svg>`;
    drawSub(W, R, X, s0, e0);
    bindGestures(box.querySelector("svg"), W, R, s0, m, X);
    if (SEL >= e0 || SEL < s0) SEL = -1;
    setCur(SEL, X); levelsList();
    const rb = document.getElementById("bt-latest"); if (rb) rb.style.display = END >= 0 ? "" : "none";
  }
  // 手势：鼠标拖 / 单指拖 = 平移；滚轮 / 双指捏合 = 缩放；鼠标悬停或点一下 = 十字线
  function bindGestures(svg, W, R, s0, m, X) {
    if (!svg) return;
    const P = new Map(); let st = null;
    const idxAt = (cx) => { const r = svg.getBoundingClientRect(); return s0 + Math.max(0, Math.min(m - 1, Math.floor((cx - r.left) / r.width * W / ((W - R) / m)))); };
    const pxPerBar = () => svg.getBoundingClientRect().width * (W - R) / W / m;
    svg.onpointerdown = (e) => { svg.setPointerCapture(e.pointerId); P.set(e.pointerId, e.clientX);
      st = { x: e.clientX, end: win()[1], cnt: CNT, moved: false, d0: P.size === 2 ? Math.abs([...P.values()][0] - [...P.values()][1]) : 0 }; };
    svg.onpointermove = (e) => {
      if (!P.has(e.pointerId)) { if (e.pointerType === "mouse") setCur(idxAt(e.clientX), X); return; }
      P.set(e.pointerId, e.clientX);
      if (P.size === 2 && st) { const v = [...P.values()], d = Math.abs(v[0] - v[1]); if (st.d0 > 10) { CNT = Math.max(20, Math.min(bars.length, Math.round(st.cnt * st.d0 / Math.max(d, 1)))); st.moved = true; draw(); } return; }
      if (!st) return; const dx = e.clientX - st.x; if (Math.abs(dx) < 4 && !st.moved) return; st.moved = true;
      const ne = Math.min(Math.max(st.end - Math.round(dx / pxPerBar()), Math.min(CNT, bars.length)), bars.length);
      const nv = ne >= bars.length ? -1 : ne; if (nv !== END) { END = nv; draw(); }
    };
    const up = (e) => { const was = st; P.delete(e.pointerId); if (P.size === 0) { if (was && !was.moved && e.pointerType !== "mouse") { const i = idxAt(e.clientX); SEL = SEL === i ? -1 : i; setCur(SEL, X); } st = null; } };
    svg.onpointerup = up; svg.onpointercancel = (e) => { P.delete(e.pointerId); if (!P.size) st = null; };
    svg.onmouseleave = () => { if (SEL < 0) setCur(-1, X); };
    svg.onwheel = (e) => { e.preventDefault(); CNT = Math.max(20, Math.min(bars.length, Math.round(CNT * (e.deltaY > 0 ? 1.15 : 1 / 1.15)))); draw(); };
  }
  function drawSub(W, R, X, s0, e0) {
    const box = document.getElementById("bt-sub"); if (!box) return;
    const H = 84, I = IND, m = Math.max(1, e0 - s0);
    let series = [], barsH = null, refs = [];
    if (SUB === "量") { barsH = (i) => ({ v: bars[i].v, up: bars[i].c >= bars[i].o }); series = [[I.vma, "#f08c00"]]; }
    else if (SUB === "MACD") { barsH = (i) => ({ v: I.hist[i], up: I.hist[i] >= 0 }); series = [[I.dif, "#333"], [I.dea, "#f08c00"]]; refs = [0]; }
    else if (SUB === "RSI") { series = [[I.rsi, "#8b5cf6"]]; refs = [70, 30]; }
    else { series = [[I.k, "#333"], [I.d, "#f08c00"], [I.j, "#8b5cf6"]]; refs = [80, 20]; }
    const vals = refs.slice();
    for (let i = s0; i < e0; i++) { series.forEach(([a]) => { if (a[i] != null) vals.push(a[i]); }); if (barsH) vals.push(barsH(i).v); }
    let lo = Math.min(...vals), hi = Math.max(...vals); if (SUB === "量") lo = 0; if (hi === lo) hi = lo + 1;
    const Y = (v) => H - 2 - (v - lo) / (hi - lo) * (H - 4);
    let svg = refs.map((r) => `<line x1="0" x2="${W - R}" y1="${Y(r)}" y2="${Y(r)}" stroke="${r === 0 ? "#ddd" : (r > 50 ? UP : DN)}" stroke-dasharray="3 2" opacity=".6"/>`).join("");
    if (barsH) { const w = Math.max(0.6, (W - R) / m * 0.6), z = Y(Math.max(lo, 0)); for (let i = s0; i < e0; i++) { const x = barsH(i); svg += `<rect x="${X(i) - w / 2}" y="${Math.min(z, Y(x.v))}" width="${w}" height="${Math.max(0.5, Math.abs(Y(x.v) - z))}" fill="${x.up ? UP : DN}" opacity=".6"/>`; } }
    svg += series.map(([arr, col]) => { const p = []; for (let i = s0; i < e0; i++) if (arr[i] != null) p.push(`${X(i).toFixed(1)},${Y(arr[i]).toFixed(1)}`); return `<polyline points="${p.join(" ")}" fill="none" stroke="${col}" stroke-width="1"/>`; }).join("");
    const dg = SUB === "MACD" ? 1 : 0;
    svg += `<text x="${W - R + 4}" y="10" font-size="10" fill="#999">${fx(hi, dg)}</text><text x="${W - R + 4}" y="${H - 2}" font-size="10" fill="#999">${fx(lo, dg)}</text>`;
    box.innerHTML = `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none">${svg}<line id="bt-cur2" x1="-9" x2="-9" y1="0" y2="${H}" stroke="#888" stroke-dasharray="3 2"/></svg>`;
  }
  function setCur(i, X) {
    const [s0, e0] = win(); curI = i < 0 ? e0 - 1 : i;
    ["bt-cur", "bt-cur2"].forEach((id) => { const L = document.getElementById(id); if (L) { const x = i < 0 ? -9 : X(i); L.setAttribute("x1", x); L.setAttribute("x2", x); } });
    info(curI);
  }
  function info(i) {
    const el = document.getElementById("bt-li"); if (!el || !bars[i]) return;
    const b = bars[i], live = tfIdx === 0, base = live ? bars[0].o : (i ? bars[i - 1].c : b.o), p = (b.c / base - 1) * 100, I = IND;
    const d = new Date(b.t), t = `${d.getMonth() + 1}-${d.getDate()}` + (tfIdx === 4 ? "" : ` ${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`);
    el.innerHTML = `<b>$${b.c.toFixed(1)}</b><span style="color:${p >= 0 ? UP : DN};font-weight:700">${p >= 0 ? "+" : ""}${p.toFixed(2)}%</span><span class="bt-muted">${live ? "较 24 小时前" : "单根"} · ${t}${live ? "" : ` · 开${Math.round(b.o)} 高${Math.round(b.h)} 低${Math.round(b.l)}`}</span>`;
    const l2 = document.getElementById("bt-li2");
    if (l2) l2.innerHTML = MAIN === "均线" ? `<span style="color:#f08c00">MA20 ${fx(I.ma20[i])}</span>　<span style="color:#8b5cf6">MA60 ${fx(I.ma60[i])}</span>` : (MAIN === "布林" ? `<span style="color:#f08c00">上 ${fx(I.bu[i])}</span>　<span style="color:#8b5cf6">中 ${fx(I.bm[i])}</span>　<span style="color:#0ea5a5">下 ${fx(I.bd[i])}</span>` : "");
    const sl = document.getElementById("bt-sl");
    if (sl) sl.innerHTML = SUB === "MACD" ? `MACD　DIF ${fx(I.dif[i], 1)}　<span style="color:#f08c00">DEA ${fx(I.dea[i], 1)}</span>　<span style="color:${I.hist[i] >= 0 ? UP : DN}">柱 ${fx(I.hist[i], 1)}</span>` :
      SUB === "RSI" ? `<span style="color:#8b5cf6">RSI14 ${fx(I.rsi[i])}</span>　70 以上超买 · 30 以下超卖` :
      SUB === "KDJ" ? `K ${fx(I.k[i])}　<span style="color:#f08c00">D ${fx(I.d[i])}</span>　<span style="color:#8b5cf6">J ${fx(I.j[i])}</span>` :
      `量 ${fx(b.v)} BTC　<span style="color:#f08c00">均量 ${fx(I.vma[i])}</span>`;
    const st = document.getElementById("bt-st"); if (!st) return;
    const r = I.rsi[i], j = I.j[i], gold = I.dif[i] > I.dea[i];
    const boll = (I.bu[i] != null && I.bu[i] > I.bd[i]) ? (b.c > I.bu[i] ? "上轨外" : (b.c < I.bd[i] ? "下轨外" : Math.round((b.c - I.bd[i]) / (I.bu[i] - I.bd[i]) * 100) + "%")) : "—";
    const cell = (k, v, col) => `<div><b style="color:${col || "inherit"}">${v}</b><span>${k}</span></div>`;
    st.innerHTML = cell("RSI14", r == null ? "—" : (r >= 70 ? fx(r) + " 超买" : (r <= 30 ? fx(r) + " 超卖" : fx(r))), r == null ? "" : (r >= 70 ? UP : (r <= 30 ? DN : "")))
      + cell("MACD", (gold ? "金叉" : "死叉") + (I.dif[i] > 0 ? "·0上" : "·0下"), gold ? UP : DN)
      + cell("KDJ J", j > 100 ? fx(j) + " 超买" : (j < 0 ? fx(j) + " 超卖" : fx(j)), j > 100 ? UP : (j < 0 ? DN : ""))
      + cell("距MA20", I.ma20[i] ? ((b.c / I.ma20[i] - 1) * 100 >= 0 ? "+" : "") + ((b.c / I.ma20[i] - 1) * 100).toFixed(2) + "%" : "—", I.ma20[i] ? (b.c >= I.ma20[i] ? UP : DN) : "")
      + cell("布林位置", boll) + cell("量比", I.vma[i] ? (b.v / I.vma[i]).toFixed(1) + " 倍" : "—");
  }
  function levelsList() {
    const el = document.getElementById("bt-lv"); if (!el || !bars.length) return;
    const px = bars[bars.length - 1].c;
    const ups = LV.filter((l) => l.p > px).sort((a, b) => a.p - b.p), dns = LV.filter((l) => l.p <= px).sort((a, b) => b.p - a.p);
    const near = ups[0] && dns[0] ? `<div><b>最近压力 ${Math.round(ups[0].p)}</b>（+${((ups[0].p / px - 1) * 100).toFixed(2)}%）· <b>最近支撑 ${Math.round(dns[0].p)}</b>（${((dns[0].p / px - 1) * 100).toFixed(2)}%）</div>` : "";
    el.innerHTML = near + `<div style="color:${UP}">压力：${ups.map((l) => `${Math.round(l.p)}（${l.tag}）`).join("　") || "—"}</div><div style="color:${DN}">支撑：${dns.map((l) => `${Math.round(l.p)}（${l.tag}）`).join("　") || "—"}</div>`;
  }
  async function refresh() {
    const [iv, n] = TFS[tfIdx];
    try { const b = await fetchBars(iv, n); if (b.length) { bars = b; IND = calc(b); draw(); const u = document.getElementById("bt-upd"); if (u) u.textContent = "更新 " + new Date().toLocaleTimeString(); } }
    catch (e) { const box = document.getElementById("bt-svg"); if (box && !bars.length) box.innerHTML = `<div class="bt-muted" style="height:240px;display:flex;align-items:center;justify-content:center">实时行情暂时取不到</div>`; }
  }
  function mkLevels(J) {
    const K = J.keys || {}, raw = [];
    const add = (a, n, tag) => (a || []).slice(0, n).forEach((x) => raw.push([x.p, tag]));
    add(K.h1_up, 1, "1h"); add(K.h1_dn, 1, "1h"); add(K.h4_up, 2, "4h"); add(K.h4_dn, 2, "4h"); add(K.d1_up, 1, "日线"); add(K.d1_dn, 1, "日线");
    const out = [];
    raw.forEach(([p, t]) => { const o = out.find((x) => Math.abs(x.p - p) / p < 0.0015); if (o) { if (!o.tag.includes(t)) o.tag += "·" + t; } else out.push({ p, tag: t }); });
    return out;
  }
  function markTabs() {
    const ov = document.getElementById("bt-ov"); if (!ov) return;
    ov.querySelectorAll("button").forEach((x) => x.classList.toggle("on", x.dataset.main === MAIN || x.dataset.sub === SUB));
  }
  function startLive(J) {
    LV = mkLevels(J); tfIdx = 0; bars = [];
    const tabs = document.getElementById("bt-tabs");
    if (tabs) tabs.onclick = (e) => { const b = e.target.closest("button[data-tf]"); if (!b) return; tfIdx = +b.dataset.tf; CNT = tfIdx === 0 ? 360 : 100; END = -1; SEL = -1; tabs.querySelectorAll("button").forEach((x) => x.classList.toggle("on", x === b)); bars = []; refresh(); };
    const ov = document.getElementById("bt-ov");
    if (ov) ov.onclick = (e) => { const b = e.target.closest("button"); if (!b) return; if (b.dataset.main) { MAIN = b.dataset.main; localStorage.setItem("btcMain", MAIN); } if (b.dataset.sub) { SUB = b.dataset.sub; localStorage.setItem("btcSub", SUB); } markTabs(); draw(); };
    markTabs();
    const ctl = document.getElementById("bt-ctl");
    if (ctl) ctl.onclick = (e) => { const b = e.target.closest("button[data-z]"); if (!b) return; const z = b.dataset.z, n = bars.length;
      if (z === "out") CNT = Math.min(n, Math.round(CNT * 1.5)); else if (z === "in") CNT = Math.max(20, Math.round(CNT / 1.5)); else if (z === "all") { CNT = n; END = -1; } else { END = -1; SEL = -1; } draw(); };
    CNT = 360; END = -1; SEL = -1;
    if (timer) clearInterval(timer);
    refresh();
    timer = setInterval(() => { if (!document.getElementById("bt-svg")) { clearInterval(timer); timer = null; return; } if (!document.hidden) refresh(); }, 30000);
  }
  function page() {
    document.title = "比特币 · 小七投研";
    app.innerHTML = `<h1>₿ 比特币</h1>${A.LOADING()}`;
    getJSON("btc_lens.json", true).then((J) => {
      if (!J) { app.innerHTML = `<h1>₿ 比特币</h1>${FAIL()}`; return; }
      const v = J.verdict || {}, f = J.frames || {}, sc = J.scenario || {}, cur = sc.cur || {}, st = cur.stat || {};
      const px = J.px;
      const fr = [["1d", "日线"], ["4h", "4小时"], ["1h", "1小时"], ["15m", "15分钟"]].map(([k, nm]) => {
        const x = f[k] || {}; const tr = x.trend || "range";
        return `<tr><td>${nm}</td><td><span class="bt-tag ${cls(tr)}">${W[tr]}</span></td><td>${f0(x.high)}</td><td>${f0(x.low)}</td><td>${f0(x.ma20)}</td></tr>`;
      }).join("");
      const keys = (J.keys || {});
      const list = (arr, sign) => (arr || []).slice(0, 3).map((x) => `<b>${f0(x.p)}</b>`).join(sign);
      // 位置条：下关键位 ~ 上关键位，现价在哪
      const lo = cur.dn_target, hi = cur.up_target;
      const pos = (lo && hi && hi > lo) ? Math.max(0, Math.min(100, (px - lo) / (hi - lo) * 100)) : 50;
      const up1 = (v.up1 || [])[0], dn1 = (v.dn1 || [])[0];   // 数字
      // 结论
      let concl = "";
      if (v.big === "mixed") concl = `大趋势不明确（日线${W[f["1d"] && f["1d"].trend] || ""}、4 小时${W[f["4h"] && f["4h"].trend] || ""} 不同步），小趋势${v.small_word}。按江河的方法：<b>不做方向判断，等结构</b>；超短只看小趋势。`;
      else if (v.big === "up") concl = `大趋势上升、小趋势${v.small_word}：只找做多机会，回踩不破关键位再说。`;
      else if (v.big === "down") concl = `大趋势下降、小趋势${v.small_word}：只找做空机会，反弹到关键位再说。`;
      else concl = `大趋势震荡：区间内高抛低吸，突破区间才谈方向。`;
      const m = J.mamaluo || {};
      const mTxt = m.bg === "long" ? "4小时结构多头" : (m.bg === "short" ? "4小时结构空头" : "4小时结构不明");
      const P = J.plan || {}, BT = J.bt || {};
      const kU = (v.up4 || [])[0] || hi, kD = (v.dn4 || [])[0] || lo;   // 与图上 4h 关键位同口径
      let act, actC;
      if (v.big === "up") { act = `偏多：回踩不破 ${f0(kD)} 可以等机会`; actC = "#d93a3a"; }
      else if (v.big === "down") { act = `偏空：反弹到 ${f0(kU)} 附近不追多`; actC = "#1f9d55"; }
      else { act = `观望：4 小时收盘站上 ${f0(kU)} 再看多，跌破 ${f0(kD)} 再看空`; actC = "#a06b00"; }
      const planTxt = P.side ? ((P.rr || 0) >= 1 ? `江河方案：1 小时收盘${P.side === "多" ? "站上" : "跌破"} <b>${f0(P.trigger)}</b> 做${P.side}，止损 <b>${f0(P.stop)}</b>，目标 <b>${f0(P.target)}</b>（盈亏比 ${(P.rr || 0).toFixed(1)}）`
        : `江河方案：现在不做（离下一个关键位 ${f0(P.target)} 太近，盈亏比 ${(P.rr || 0).toFixed(1)} &lt; 1）`) : "江河方案：4 小时结构不明确，不做";
      const pcs = (x) => (x == null ? "—" : (x > 0 ? "+" : "") + Number(x).toFixed(2) + "%");
      const btRow = (k, nm) => { const b = BT[k]; if (!b || !b.all) return ""; const a = b.all;
        return `<tr><td>${nm}</td><td>${a.n}</td><td>${Math.round(a.win)}%</td><td>${a.plr == null ? "—" : a.plr.toFixed(2)}</td><td style="color:${a.exp >= 0 ? "#d93a3a" : "#1f9d55"}">${pcs(a.exp)}</td><td style="color:${a.total >= 0 ? "#d93a3a" : "#1f9d55"}">${a.total > 0 ? "+" : ""}${Math.round(a.total)}%</td></tr>`; };
      const jj = BT.jianghe || {}, mm = BT.mamaluo || {};
      app.innerHTML = `<div class="bt-wrap"><h1>₿ 比特币 <span class="bt-muted" style="font-size:13px;font-weight:400">$${f0(px)} · 判断 ${esc((J.built || "").slice(5))}</span></h1>
<div class="bt-card"><div style="font-size:16px;font-weight:800;color:${actC};margin-bottom:6px">${act}</div>
  <div><span class="bt-tag ${cls(v.big)}">大趋势 ${W[v.big] || "—"}</span><span class="bt-tag ${cls(v.small)}">小趋势 ${W[v.small] || "—"}</span></div>
  <div class="bt-k" style="margin-top:6px">${planTxt}</div>
  <div class="bt-bar"><em style="left:0;width:100%"></em><i style="left:${(kU > kD ? Math.max(0, Math.min(100, (px - kD) / (kU - kD) * 100)) : 50).toFixed(1)}%"></i></div>
  <div class="bt-muted" style="display:flex;justify-content:space-between"><span style="color:#1f9d55">支撑 ${f0(kD)}</span><span style="color:#d93a3a">压力 ${f0(kU)}</span></div>
</div>
<div class="bt-card bt-live"><div class="bt-tabs" id="bt-tabs">${["分时","15分","1小时","4小时","日线"].map((t,i)=>`<button data-tf="${i}" class="${i===0?"on":""}">${t}</button>`).join("")}</div>
  <div class="bt-li" id="bt-li"></div>
  <div class="bt-tabs bt-ov" id="bt-ov"><span class="bt-muted">主图</span>${["均线","布林","无"].map((t)=>`<button data-main="${t}">${t}</button>`).join("")}<span class="bt-muted" style="margin-left:6px">副图</span>${["量","MACD","RSI","KDJ"].map((t)=>`<button data-sub="${t}">${t}</button>`).join("")}</div>
  <div class="bt-li2 bt-muted" id="bt-li2"></div>
  <div id="bt-svg"><div class="bt-muted" style="height:240px;display:flex;align-items:center;justify-content:center">正在读取实时行情…</div></div>
  <div class="bt-li2 bt-muted" id="bt-sl"></div><div id="bt-sub"></div>
  <div class="bt-tabs bt-ctl" id="bt-ctl" style="margin-top:6px"><button data-z="out">−</button><button data-z="in">+</button><button data-z="all">全部</button><button data-z="latest" id="bt-latest" class="on" style="display:none">回到最新</button><span class="bt-muted">拖动 · 滚轮/双指缩放 · 点按看数</span></div>
  <div class="bt-st" id="bt-st"></div>
  <div id="bt-lv" class="bt-k" style="margin-top:6px"></div>
  <div class="bt-muted">红虚线＝压力 · 绿虚线＝支撑 · 每 30 秒刷新 <span id="bt-upd"></span></div>
</div>
<div class="bt-card"><h3>这套方案过去成绩（比特币）</h3>
  <table class="bt-k bt-tb" style="width:100%;border-collapse:collapse;text-align:right"><tr class="bt-muted"><td style="text-align:left">方案</td><td>笔数</td><td>胜率</td><td>盈亏比</td><td>每笔</td><td>累计</td></tr>
  ${btRow("jianghe", "江河")}${btRow("mamaluo", "马马咯")}</table>
  <div class="bt-muted" style="margin-top:6px">同期一直拿着 ${jj.bh > 0 ? "+" : ""}${Math.round(jj.bh || 0)}%。江河只有 ${(jj.all || {}).n || 0} 笔、最大回撤 ${Math.round((jj.all || {}).mdd || 0)}%，样本太少只能参考；马马咯每笔期望为负（${pcs((mm.all || {}).exp)}），不建议照做。</div>
</div>
<details class="bt-card"><summary style="font-weight:700;cursor:pointer">更多依据：各周期结构、关键位、历史情景</summary>
  <div class="bt-k" style="margin-top:8px"><span class="bt-tag bt-up">看多</span> ${f0(up1)} → ${f0((v.up1 || [])[1])} → ${f0((v.up4 || [])[1])}　<span class="bt-tag bt-dn">看空</span> ${f0(dn1)} → ${f0((v.dn1 || [])[1])} → ${f0((v.dn4 || [])[1])}</div>
  <table class="bt-k" style="width:100%;border-collapse:collapse;margin-top:6px"><tr class="bt-muted"><td></td><td>趋势</td><td>摆动高</td><td>摆动低</td><td>MA20</td></tr>${fr}</table>
  <div class="bt-k" style="margin-top:6px">关键位 4h：上 ${list(keys.h4_up, "/")}　下 ${list(keys.h4_dn, "/")}</div>
  <div class="bt-k">关键位 日线：上 ${list(keys.d1_up, "/")}　下 ${list(keys.d1_dn, "/")}</div>
  <div class="bt-k" style="margin-top:6px">同样状态（4h ${W[cur.h4] || "—"} + 1h ${W[cur.h1] || "—"}）历史 ${st.n || 0} 次：3 天内先到压力 ${st.p_up != null ? st.p_up + "%" : "—"}、先到支撑 ${st.p_dn != null ? st.p_dn + "%" : "—"}，3 天后平均 ${st.r72 != null ? (st.r72 > 0 ? "+" : "") + st.r72 + "%" : "—"}</div>
  <div class="bt-k">马马咯状态：${mTxt} · 回踩 1h 均线 ${m.pull ? "是" : "否"} · 15 分钟${m.trig === "up" ? "已触发" : "未触发"}</div>
</details>
${DISC}</div>`;
      startLive(J);
    }).catch(() => { app.innerHTML = `<h1>₿ 比特币</h1>${FAIL()}`; });
  }
  window.__mod_btc = { page };
})();
