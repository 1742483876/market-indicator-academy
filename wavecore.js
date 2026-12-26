/* 🌊 浪型信号引擎（2026-12-03）
   练盘（历史 5 分钟线逐根推进）和实时盯盘（腾讯五日分时）共用这一份计算，保证「练的时候提示的」和「实盘提示的」是同一套。
   指标口径和 Python 回测（soxl_ind_lab.ind / soxl_wave_lab.tfbars）逐一对齐过：
     MACD   DIF = EMA12 − EMA26，DEA = EMA9(DIF)，柱 = DIF − DEA（跨天连续算，不按天重置）
     ADX    +DM/−DM 用 14 根简单均值，DX = 100·|+DI−−DI|/(+DI+−DI)，ADX = DX 的 14 根简单均值
     EMV    ((H+L)/2 − 上一根 (H+L)/2) × (H−L) / 量，取 14 根均值
     量比   当根量 / 近 20 根均量
     CR     Σmax(0, H−MID)/Σmax(0, MID−L)×100，MID = 上一根 (H+L)/2，26 根
     大级别 15/30/60 分钟由 5 分钟合成；多头 = 收盘在 20 均线上且 20 均线比 5 根前高
   不偷看：第 i 根收盘时才用 0..i 的数据；大级别只用「已经走完」的那几根。
   暴露：window.WaveCore = { ind, waves, stateAt, alerts, ALERTS } */
(function () {
  function ema(x, n) {
    const o = new Array(x.length), a = 2 / (n + 1);
    o[0] = x[0];
    for (let i = 1; i < x.length; i++) o[i] = o[i - 1] + (x[i] - o[i - 1]) * a;
    return o;
  }
  const mean = (x, a, b) => { let s = 0; for (let i = a; i < b; i++) s += x[i]; return s / Math.max(1, b - a); };

  function ind(B) {
    const n = B.length, H = B.map((b) => b.h), L = B.map((b) => b.l), C = B.map((b) => b.c), O = B.map((b) => b.o), V = B.map((b) => b.v || 0);
    const c = C, dif = [], dea = [], hist = [];
    const e12 = ema(c, 12), e26 = ema(c, 26);
    for (let i = 0; i < n; i++) dif.push(e12[i] - e26[i]);
    const d9 = ema(dif, 9);
    for (let i = 0; i < n; i++) { dea.push(d9[i]); hist.push(dif[i] - d9[i]); }
    // TR / ATR14
    const tr = [], atr = [];
    for (let i = 0; i < n; i++) {
      const pc = i ? c[i - 1] : c[0];
      tr.push(Math.max(H[i] - L[i], Math.abs(H[i] - pc), Math.abs(L[i] - pc)));
      atr.push(mean(tr, Math.max(0, i - 13), i + 1));
    }
    // ADX14
    const pdm = [], ndm = [];
    for (let i = 0; i < n; i++) {
      const ph = i ? H[i - 1] : H[0], pl = i ? L[i - 1] : L[0];
      pdm.push(Math.max(H[i] - ph, 0)); ndm.push(Math.max(pl - L[i], 0));
    }
    const adx = [], pdi = [], ndi = [];
    for (let i = 0; i < n; i++) {
      const a = Math.max(0, i - 13), u = mean(pdm, a, i + 1), d = mean(ndm, a, i + 1), t = Math.max(1e-9, atr[i]);
      pdi.push(100 * u / t); ndi.push(100 * d / t);
    }
    const dx = [];
    for (let i = 0; i < n; i++) dx.push(100 * Math.abs(pdi[i] - ndi[i]) / Math.max(1e-9, pdi[i] + ndi[i]));
    for (let i = 0; i < n; i++) adx.push(mean(dx, Math.max(0, i - 13), i + 1));
    // EMV14
    const mv = [];
    for (let i = 0; i < n; i++) {
      const pm = i ? (H[i - 1] + L[i - 1]) / 2 : (H[0] + L[0]) / 2;
      mv.push(((H[i] + L[i]) / 2 - pm) * (H[i] - L[i]) / Math.max(1, V[i]));
    }
    const em = [];
    for (let i = 0; i < n; i++) em.push(mean(mv, Math.max(0, i - 13), i + 1) / 1e6);
    // 量比 / CR / RSI / 均线
    const vr = [], cr = [], rsi = [], ma20 = [];
    for (let i = 0; i < n; i++) vr.push(V[i] / Math.max(1, mean(V, Math.max(0, i - 19), i + 1)));
    for (let i = 0; i < n; i++) {
      let cu = 0, cd = 0;
      for (let k = Math.max(0, i - 25); k <= i; k++) {
        const pm = k ? (H[k - 1] + L[k - 1]) / 2 : (H[0] + L[0]) / 2;
        cu += Math.max(0, H[k] - pm); cd += Math.max(0, pm - L[k]);
      }
      cr.push(100 * cu / Math.max(1e-9, cd));
    }
    const d1 = c.map((v, i) => (i ? v - c[i - 1] : 0)), g = d1.map((v) => Math.max(v, 0)), ls = d1.map((v) => Math.max(-v, 0));
    for (let i = 0; i < n; i++) {
      const a = Math.max(0, i - 13), ag = mean(g, a, i + 1), al = mean(ls, a, i + 1);
      rsi.push(100 - 100 / (1 + ag / Math.max(1e-9, al)));
    }
    for (let i = 0; i < n; i++) ma20.push(mean(c, Math.max(0, i - 19), i + 1));
    const uw = [], lw = [];
    for (let i = 0; i < n; i++) {
      const rng = Math.max(1e-9, H[i] - L[i]);
      uw.push((H[i] - Math.max(O[i], C[i])) / rng); lw.push((Math.min(O[i], C[i]) - L[i]) / rng);
    }
    return { n, o: O, h: H, l: L, c: C, v: V, dif, dea, hist, atr, adx, pdi, ndi, em, vr, cr, rsi, ma20, uw, lw };
  }

  // 大级别（15/30/60）：5 分钟按开盘时间合并；第 i 根只用已经收完的整块
  function higher(B, K, g) {
    const out = { trend: new Array(K.length).fill(null), mz: new Array(K.length).fill(null) };
    const blk = Math.round(g / 5);
    const groups = {};   // day → 组序号 → [起,止]
    for (let i = 0; i < K.length; i++) groups[K[i].day] = groups[K[i].day] || [];
    const seg = {};
    for (let i = 0; i < K.length; i++) seg[i] = Math.floor((i - K.findIndex((k) => k.day === K[i].day)) / blk) + "|" + K[i].day;
    // 按天分组，组内按顺序
    const keys = [], map = {};
    for (let i = 0; i < K.length; i++) { const s = seg[i]; if (!map[s]) { map[s] = []; keys.push(s); } map[s].push(i); }
    const hb = keys.map((s) => { const ix = map[s]; let h = -1e9, l = 1e9; ix.forEach((i) => { h = Math.max(h, K[i].h); l = Math.min(l, K[i].l); }); return { h, l, c: K[ix[ix.length - 1]].c, i0: ix[0], i1: ix[ix.length - 1] }; });
    const c = hb.map((x) => x.c), ma = [], cl = [];
    for (let j = 0; j < c.length; j++) ma.push(mean(c, Math.max(0, j - 19), j + 1));
    const e12 = ema(c, 12), e26 = ema(c, 26), dif = e12.map((v, j) => v - e26[j]), d9 = ema(dif, 9);
    for (let j = 0; j < c.length; j++) cl.push(dif[j] > 0 && d9[j] > 0);
    // 第 i 根 5 分钟：用它之前已经收完的最后一块
    for (let i = 0; i < K.length; i++) {
      let k = -1;
      for (let j = 0; j < hb.length; j++) if (hb[j].i1 < i) k = j; else break;
      if (k < 0) continue;
      out.trend[i] = c[k] > ma[k] && (k >= 5 ? ma[k] > ma[k - 5] : false);
      out.mz[i] = cl[k];
    }
    return out;
  }

  // 浪型：5 分钟波段点（右边那根收完才确认），二浪回调在 [rmin,0.8] 就算「就绪」
  function waves(X, rmin) {
    const K = X.length, st = [];
    const last = { ph: null, pl: null, pv: [] };   // pv: [{i,v,type}] 按时间
    let armed = null, crossed = null;
    for (let i = 0; i < K; i++) {
      const s = { ready: false, p0: null, p1: null, p2: null, stop: null, tgt: null, broke: false };
      if (i >= 1) {
        const q = i - 1;
        if (q >= 1 && X[q].h > X[q - 1].h && X[q].h >= X[i].h) {
          if (last.pv.length && last.pv[last.pv.length - 1].type === 1) { if (X[q].h > last.pv[last.pv.length - 1].v) last.pv[last.pv.length - 1] = { i: q, v: X[q].h, type: 1 }; }
          else last.pv.push({ i: q, v: X[q].h, type: 1 });
        }
        if (q >= 1 && X[q].l < X[q - 1].l && X[q].l <= X[i].l) {
          if (last.pv.length && last.pv[last.pv.length - 1].type === -1) { if (X[q].l < last.pv[last.pv.length - 1].v) last.pv[last.pv.length - 1] = { i: q, v: X[q].l, type: -1 }; }
          else last.pv.push({ i: q, v: X[q].l, type: -1 });
        }
        const m = last.pv.length;
        if (m >= 3) {
          const a0 = last.pv[m - 3], a1 = last.pv[m - 2], a2 = last.pv[m - 1];
          if (a0.type === -1 && a1.type === 1 && a2.type === -1 && a0.v < a2.v && a2.v < a1.v) {
            const rr = (a1.v - a2.v) / (a1.v - a0.v);
            if (rr >= rmin && rr <= 0.8) armed = { p0: a0.v, p1: a1.v, p2: a2.v, i: a2.i };
          }
        }
      }
      if (armed) {
        if (X[i].l < armed.p2) { armed = null; crossed = null; }     // 跌破二浪低点，这一组作废
        else {
          s.ready = true; s.p0 = armed.p0; s.p1 = armed.p1; s.p2 = armed.p2; s.stop = armed.p2;
          s.tgt = armed.p2 + (armed.p1 - armed.p0);
          if (X[i].c > armed.p1) { s.broke = true; armed = null; }
        }
      }
      st.push(s);
    }
    return st;
  }

  // 提醒定义（key → 开关名、说明、颜色）；默认打开的写在 DEF 里
  const ALERTS = [
    ["mtrend", "🧭 大级别方向（15/30/60 分钟）", "三张图都是多头才做；做空那只就反过来要求三级都是空头", 1],
    ["wave", "🌊 浪型就绪 / 突破", "出现一浪二浪、突破一浪高点时提示", 1],
    ["entry", "✅ 系统 B 买点（带目标价）", "浪型突破 + MACD 零轴上 + ADX>25 + EMV>0 + 15/30/60 都多头；给止损和两个目标价", 1],
    ["upper", "⬆️ 长上影 + 放量（先减一半）", "冲高那根留了一半以上上影线又放量，回测里这个最准", 1],
    ["lower", "⬇️ 长下影 + 放量（回调可能被接住）", "跌下来留长下影又放量，配合 MACD 零轴上更容易是真底", 1],
    ["macdzero", "📉 MACD 掉到零轴下", "两线都到零轴下方时，回调更容易变成下跌", 1],
    ["vacuum", "🕳 横盘超 30 分钟没新高", "入场后一直不创新高就撤（原规则的时间止损）", 1],
    ["close", "🔔 收盘前平仓", "三倍 ETF 不隔夜，15:55 提示平仓", 1],
    ["trail", "🚪 跌破前一根低点（出场参考）", "整体略好但不稳定，只当参考", 0],
    ["crhot", "🔥 CR 冲到 150 / 200 以上", "回测结论：CR 高位不代表要跌，只当强度看", 0],
  ];

  // 某一根的状态与提醒
  function stateAt(I, W, X, i, opt) {
    const s = { i, macdUp: I.dif[i] > 0 && I.dea[i] > 0, difDea: I.dif[i] > I.dea[i], adx: I.adx[i], emv: I.em[i], vr: I.vr[i], cr: I.cr[i], rsi: I.rsi[i],
      uw: I.uw[i], lw: I.lw[i], wave: W[i], alerts: [] };
    s.entry = !!(s.wave.ready && s.wave.broke && s.macdUp && s.difDea && s.adx > 25 && s.emv > 0);
    if (s.wave.ready && !s.wave.broke) s.alerts.push(["wave", `🌊 浪型就绪：二浪低点 ${(s.wave.p2).toFixed(2)}，突破 ${(s.wave.p1).toFixed(2)} 就买，止损 ${(s.wave.p2).toFixed(2)}、目标 ${(s.wave.tgt).toFixed(2)}`]);
    if (s.entry) s.alerts.push(["entry", "✅ 入场条件齐了：浪型突破 + MACD 零轴上 + ADX>25 + EMV>0"]);
    if (s.uw >= 0.5 && s.vr >= 1.5) s.alerts.push(["upper", `⬆️ 长上影 ${Math.round(s.uw * 100)}% 且放量（量比 ${s.vr.toFixed(1)}）：回测里之后 30 分钟急跌概率 17.6%（平时 12.4%），先减一半`]);
    if (s.lw >= 0.5 && s.vr >= 1.5) s.alerts.push(["lower", `⬇️ 长下影 ${Math.round(s.lw * 100)}% 且放量：之后 30 分钟急涨概率 18.5%（平时 12.9%）${s.macdUp ? "，MACD 两线还在零轴上，回调更容易被接住" : ""}`]);
    if (I.dif[i] < 0 && I.dea[i] < 0) s.alerts.push(["macdzero", "📉 MACD 两线都掉到零轴下方：回调更容易变成下跌，别抄底"]);
    if (s.cr >= 150) s.alerts.push(["crhot", `🔥 CR ${s.cr.toFixed(0)}：只当「还很强」，不是卖点`]);
    if (i >= 1 && X[i].c < X[i - 1].l) s.alerts.push(["trail", "🚪 收盘跌破前一根低点：出场参考（回测里前后两段不稳定）"]);
    const on = opt || {};
    s.alerts = s.alerts.filter(([k]) => on[k] !== 0);
    return s;
  }

  window.WaveCore = { ind, higher, waves, stateAt, ALERTS, ema };
})();
