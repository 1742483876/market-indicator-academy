/* 📈 策略回测曲线（老大 2026-11-30 12:50：「我们能不能也做出这样的回测曲线？之前都没看到哪些策略的曲线」）
   数据：curves_build.py → curves/index.json + curves/<key>.json。
   #/curves 列表（每条一个小净值线 + 关键数字）；#/curves/<key> 详情：净值曲线（策略 / 死拿 / 随机择时中位 + 10~90% 灰带）、买卖点、回撤、年度表。*/
(function () {
  const A = window.__APP;
  const { app, esc, FAIL, DISC, getJSON, mk, C, axisStyle } = A;
  const $ = (s, r) => (r || document).querySelector(s);
  if (!document.getElementById("cv-css")) {
    const st = document.createElement("style"); st.id = "cv-css";
    st.textContent = `
.cv-f{display:flex;gap:6px;overflow-x:auto;padding:0 0 10px}.cv-f a{flex:none;font-size:13px;padding:5px 11px;border-radius:16px;background:var(--soft);color:var(--sub);text-decoration:none;font-weight:700;white-space:nowrap}.cv-f a.on{background:var(--brand);color:#fff}
.cv-intro{font-size:13.5px;color:var(--sub);line-height:1.7;margin:-4px 0 12px}
.cv-card{display:block;background:var(--card);border:1px solid var(--line);border-radius:14px;padding:12px 14px;margin:0 0 10px;color:var(--text);text-decoration:none}
.cv-top{display:flex;align-items:center;gap:8px}.cv-top b{flex:1;font-size:15.5px;line-height:1.4}
.cv-lv{flex:none;font-size:12px;font-weight:800;padding:2px 8px;border-radius:6px;color:#fff}
.cv-lv.no{background:#2fa86b}.cv-lv.partial{background:#e8aa00}.cv-lv.ok{background:#e5484d}
.cv-row{display:flex;align-items:center;gap:10px;margin-top:8px}
.cv-row svg{flex:1;height:44px;min-width:0}
.cv-num{flex:none;text-align:right;font-size:12px;color:var(--sub);line-height:1.6;font-variant-numeric:tabular-nums}
.cv-num b{font-size:15px;color:var(--text)}.cv-rec{font-size:11px;color:var(--sub)}.cv-st{flex:none;font-size:11px;font-weight:800;padding:2px 7px;border-radius:6px;margin-left:4px}
.cv-temp{display:flex;flex-wrap:wrap;align-items:center;gap:8px;background:var(--soft);border-radius:12px;padding:9px 12px;margin:0 0 12px;font-size:12.5px;color:var(--sub)}
.cv-temp b{font-size:15px;margin:0 2px}
.cv-temp .w{display:inline-flex;align-items:baseline;gap:2px;padding:3px 9px;border-radius:8px;background:var(--card)}
.cv-temp .w.d{color:#e5484d}.cv-temp .w.m{color:#b8860b}.cv-temp .w.g{color:#2fa86b}
.cv-st.live{background:rgba(47,168,107,.16);color:#2fa86b}.cv-st.weak{background:rgba(232,170,0,.2);color:#b8860b}
.cv-st.dead{background:rgba(229,72,77,.16);color:#e5484d}.cv-st.meh,.cv-st.bad{background:rgba(140,150,160,.16);color:#8b95a3}
.cv-v{font-size:13px;color:var(--sub);margin-top:6px;line-height:1.55}
.cv-big{width:100%;height:380px;margin:4px 0}
.cv-dd{width:100%;height:120px}
.cv-kpi{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin:8px 0 10px}
.cv-kpi div{background:var(--soft);border-radius:10px;padding:8px 6px;text-align:center}
.cv-kpi span{display:block;font-size:11.5px;color:var(--sub)}.cv-kpi b{font-size:16px;font-variant-numeric:tabular-nums}
.cv-box{background:var(--card);border:1px solid var(--line);border-radius:14px;padding:12px 14px;margin:0 0 12px}
.cv-box p{margin:4px 0;font-size:14px;line-height:1.7}
.cv-yr{width:100%;border-collapse:collapse;font-size:13.5px;font-variant-numeric:tabular-nums}
.cv-yr th,.cv-yr td{padding:6px 4px;border-bottom:1px solid var(--line);text-align:right}.cv-yr th:first-child,.cv-yr td:first-child{text-align:left}
@media(max-width:600px){.cv-kpi{grid-template-columns:repeat(2,1fr)}.cv-big{height:300px}}`;
    document.head.appendChild(st);
  }
  const LV = { no: "不成立", partial: "部分成立", ok: "有用" };
  const pc = (x) => (x == null ? "—" : (x > 0 ? "+" : "") + x + "%");
  const cls = (x) => (x > 0 ? "up" : x < 0 ? "dn" : "");
  function spark(v) {
    if (!v || v.length < 2) return "";
    const lo = Math.min(...v, 1), hi = Math.max(...v, 1), W = 300, H = 44;
    const y = (x) => H - 3 - ((x - lo) / (hi - lo || 1)) * (H - 6);
    const pts = v.map((x, i) => `${(i / (v.length - 1)) * W},${y(x).toFixed(1)}`).join(" ");
    const col = v[v.length - 1] >= 1 ? C().up : C().dn;
    return `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none"><line x1="0" x2="${W}" y1="${y(1)}" y2="${y(1)}" stroke="#bbb" stroke-dasharray="3 3" stroke-width="1"/><polyline fill="none" stroke="${col}" stroke-width="1.6" points="${pts}"/></svg>`;
  }

  async function page(key) {
    const tok = A.tok();
    if (key) return detail(key, tok);
    document.title = "策略回测曲线 · 小七投研";
    app.innerHTML = `<h1>策略回测曲线</h1>${A.LOADING()}`;
    let I; try { I = await getJSON("curves/index.json", true); } catch (e) { if (A.alive(tok)) app.innerHTML = `<h1>策略回测曲线</h1>${FAIL()}`; return; }
    if (!A.alive(tok)) return;
    app.innerHTML = `<h1>策略回测曲线 <span class="muted small">${I.items.length} 条</span></h1>
      ${I.breadth ? `<div class="cv-temp"><span>各时段盈利的策略占比</span>${["1","3","6","12"].filter(m=>I.breadth[m]).map(m=>{const q=I.breadth[m];const k=q.pct<20?"d":(q.pct<50?"m":"g");return `<span class="w ${k}">近 ${m} 月 <b>${q.pct}%</b><small>${q.pos}/${q.tot}</small></span>`;}).join("")}<span>低于 20% 表示这一时段多数策略未盈利，留意仓位风险。</span></div>` : ""}<details class="desk-method"><summary>回测口径和费用</summary><div class="cv-intro"><b>收盘出信号、第二天开盘成交</b>，每次换仓扣 ${(I.cost * 100).toFixed(2)}%。
      和两样东西比：<b>一直拿着</b>，以及<b>同样空仓时间、随机挑日子进出</b>（排除「空仓躲过大跌就显得厉害」）。点进策略查看完整曲线、买卖点和逐年表现。</div></details>
      <div class="desk-browse"><input type="search" id="cv-find" aria-label="搜索回测曲线" placeholder="搜策略、标的或结论" autocomplete="off"><span id="cv-count" role="status"></span></div>
      <div class="tp-tabs cv-f">${["全部", ...new Set(I.items.map((x) => x.type))].map((t, i) => `<a href="javascript:;" data-t="${esc(t)}" class="${i ? "" : "on"}">${esc(t)} ${t === "全部" ? I.items.length : I.items.filter((x) => x.type === t).length}</a>`).join("")}</div>
      <div id="cvList">${I.items.slice().sort((a, b) => ({ ok: 0, partial: 1, no: 2 }[a.level] - { ok: 0, partial: 1, no: 2 }[b.level])).map((x) => { const S = x.stats; return `<a class="cv-card" data-type="${esc(x.type)}" href="#/curves/${esc(x.key)}">
        <div class="cv-top"><b>${esc(x.name)}</b><span class="cv-lv ${esc(x.level)}">${LV[x.level] || ""}</span>${S.status ? `<span class="cv-st ${S.status.k}">${esc(S.status.name)}</span>` : ""}</div>
        <div class="cv-row">${spark(x.spark)}<div class="cv-num">${x.head ? esc(x.head[0]) : "策略"} <b class="${cls(x.head ? x.head[1] : S.strat.tot)}">${pc(x.head ? x.head[1] : S.strat.tot)}</b><br>${x.head ? esc(x.head[2]) : "一直拿 " + pc(S.bh.tot)}${S.recent && S.recent["1"] ? `<br><span class="cv-rec">近1月 <b class="${cls(S.recent["1"].tot)}">${pc(S.recent["1"].tot)}</b>　近3月 <b class="${cls((S.recent["3"]||{}).tot||0)}">${pc((S.recent["3"]||{}).tot||0)}</b></span>` : ""}</div></div>
        <div class="cv-v">${esc(x.verdict)}<span class="muted">（${esc(x.span[0].slice(0, 4))}~${esc(x.span[1].slice(0, 4))}）</span></div></a>`; }).join("")}</div>
      <button type="button" id="cv-more" class="desk-more" hidden></button>
      <p class="muted small">更新 ${esc(I.built)}。「有用 / 部分成立」排在前面；「大盘指标」来自回测中心，25 个一起看，只有比随机择时强到前 2% 才算部分成立。</p>${DISC}`;
    const cards=Array.from(app.querySelectorAll("#cvList .cv-card"));
    const find=$("#cv-find"),more=$("#cv-more");
    let type="全部",all=false;
    const apply=()=>{
      const terms=find.value.toLowerCase().trim().split(/\s+/).filter(Boolean);
      let matches=0;
      for(const c of cards){
        const hit=(type==="全部"||type===c.dataset.type) && terms.every(t=>c.textContent.toLowerCase().includes(t));
        c.hidden=!hit || (++matches>8&&!all);
      }
      $("#cv-count").textContent=matches?matches+" 条":"未找到";
      more.hidden=matches<=8;
      more.textContent=all?"收起列表":"显示其余 "+Math.max(0,matches-8)+" 条";
    };
    more.onclick=()=>{
      all=!all;apply();
      if(!all)find.scrollIntoView({block:"center"});
    };
    find.oninput=()=>{all=false;apply();};
    app.querySelectorAll(".cv-f a").forEach(a=>a.addEventListener("click", e=>{
      e.preventDefault();
      app.querySelectorAll(".cv-f a").forEach(b=>b.classList.toggle("on",b===a));
      type=a.dataset.t;all=false;apply();
    }));
    apply();
  }

  async function detail(key, tok) {
    app.innerHTML = `<h1>策略回测曲线</h1>${A.LOADING()}`;
    let R;
    try { [R] = await Promise.all([getJSON(`curves/${key}.json`, true), A.need("lib")]); } catch (e) { if (A.alive(tok)) app.innerHTML = `<h1>策略回测曲线</h1>${FAIL()}`; return; }
    if (!A.alive(tok)) return;
    document.title = R.name + " · 回测曲线";
    const S = R.stats, c = C();
    const showRand = "随机择时中位" in R.lines;
    app.innerHTML = `<h1 style="font-size:20px">${esc(R.name)} <a class="h2a" href="#/curves">全部曲线 ›</a></h1>
      <div class="cv-box"><p><span class="cv-lv ${esc(R.level)}">${LV[R.level] || ""}</span> <b>${esc(R.verdict)}</b>${S.status ? ` <span class="cv-st ${S.status.k}">${esc(S.status.name)}</span> <span class="muted small">${esc(S.status.why)}</span>` : ""}</p>
        <p class="muted small">规则：${esc(R.rule)}｜来源：${esc(R.src)}｜${esc(R.span[0])} ~ ${esc(R.span[1])}</p></div>
      <div class="cv-kpi">
        <div><span>策略累计 / 年化</span><b class="${cls(S.strat.tot)}">${pc(S.strat.tot)}</b><span>${pc(S.strat.ann)}/年</span></div>
        <div><span>一直拿着</span><b class="${cls(S.bh.tot)}">${pc(S.bh.tot)}</b><span>${pc(S.bh.ann)}/年</span></div>
        <div><span>最大回撤 策略</span><b>${S.strat.mdd}%</b><span>一直拿 ${S.bh.mdd}%${S.rand_mdd != null && showRand ? " · 随机 " + S.rand_mdd + "%" : ""}</span></div>
        <div><span>${showRand ? "比随机择时强的概率" : "在场时间"}</span><b>${showRand ? Math.round((1 - S.p_rand) * 100) + "%" : S.expo + "%"}</b><span>在场 ${S.expo}% · 买 ${S.n_buy} 次</span></div>${S.recent && S.recent["3"] ? `<div><span>近期收益（策略）</span><b class="${cls(S.recent["1"].tot)}">近1月 ${pc(S.recent["1"].tot)}</b><span>${["3","6","12"].filter(m=>S.recent[m]).map(m=>`近${m}月 ${pc(S.recent[m].tot)}`).join(" · ")}</span></div>` : ""}</div>
      <div class="cv-box"><div class="cv-big" id="cvMain"></div><div class="cv-dd" id="cvDD"></div><div class="cv-big" id="cvMo" style="margin-top:6px"></div>
        <p class="muted small">纵轴 = 1 元变成多少钱（对数刻度）。${showRand ? "灰带 = 同样空仓时间随机进出 300 次的 10%~90% 范围：策略线落在灰带里，说明和运气分不开。" : ""}${R.marks.length ? "红点 = 买入，绿点 = 卖出（点多时只显示最近 400 个）。" : ""}</p></div>
      <div class="cv-box"><p>${esc(R.note)}</p></div>
      <div class="cv-box"><table class="cv-yr"><tr><th>年份</th><th>策略</th><th>一直拿着</th><th>差</th></tr>
        ${R.years.slice().reverse().map(([y, a, b]) => `<tr><td>${y}</td><td class="${cls(a)}">${pc(a)}</td><td class="${cls(b)}">${pc(b)}</td><td class="${cls(a - b)}">${pc(+(a - b).toFixed(1))}</td></tr>`).join("")}</table></div>${DISC}`;
    const COL = { "策略": "#e5484d", "死拿": "#8b95a3", "随机择时中位": "#c9a227", "72组里事后最好的一组": "#7b61ff", "只拿隔夜": "#e5484d", "只拿白天": "#2f7fd8" };
    const NM = { "死拿": "一直拿着" };
    const series = Object.entries(R.lines).map(([k, v]) => ({ name: NM[k] || k, type: "line", data: v, showSymbol: false, smooth: false,
      lineStyle: { width: k === "策略" ? 2 : 1.3, type: k === "随机择时中位" ? "dashed" : "solid", color: COL[k] || "#555" }, itemStyle: { color: COL[k] || "#555" } }));
    if (R.band.length) {
      series.unshift({ name: "随机10%", type: "line", data: R.band[0], showSymbol: false, lineStyle: { opacity: 0 }, stack: "band", silent: true, tooltip: { show: false } });
      series.splice(1, 0, { name: "随机范围", type: "line", data: R.band[1].map((h, i) => +(h - R.band[0][i]).toFixed(4)), showSymbol: false, lineStyle: { opacity: 0 },
        areaStyle: { color: "rgba(140,150,160,0.18)" }, stack: "band", silent: true, tooltip: { show: false } });
    }
    const di = new Map(R.d.map((d, i) => [d, i]));
    const near = (d) => { if (di.has(d)) return di.get(d); let j = R.d.findIndex((x) => x >= d); return j < 0 ? R.d.length - 1 : j; };
    const strat = R.lines["策略"];
    if (strat && R.marks.length) {
      series.push({ name: "买卖点", type: "scatter", symbolSize: R.marks.length > 120 ? 3 : 6, data: R.marks.map(([d, t]) => { const i = near(d); return { value: [i, strat[i]], itemStyle: { color: t === "B" ? "#e5484d" : "#2fa86b" } }; }), tooltip: { show: false } });
    }
    const allv = Object.values(R.lines).flat().concat(R.band.flat()).filter((x) => x > 0);
    const yLo = Math.min(...allv), yHi = Math.max(...allv);
    const ch = mk($("#cvMain"));
    ch.setOption({
      animation: false, grid: { left: 8, right: 10, top: 34, bottom: 24, containLabel: true },
      legend: { top: 0, data: series.filter((s) => !/^随机(10%|范围)$|买卖点/.test(s.name)).map((s) => s.name), textStyle: { color: c.sub, fontSize: 11 } },
      tooltip: { trigger: "axis", valueFormatter: (v) => (typeof v === "number" ? v.toFixed(3) : v) },
      xAxis: { type: "category", data: R.d, ...axisStyle(), boundaryGap: false },
      yAxis: { type: "log", logBase: 10, ...axisStyle(), min: +(yLo * 0.95).toFixed(3), max: +(yHi * 1.05).toFixed(3), axisLabel: { color: c.sub, fontSize: 10, formatter: (v) => (+v).toFixed(v < 2 ? 2 : 1) } },
      dataZoom: [{ type: "inside" }], series,
    });
    if (strat) {
      let pk = 0; const dd = strat.map((v) => { pk = Math.max(pk, v); return +((v / pk - 1) * 100).toFixed(2); });
      let pk2 = 0; const bh = R.lines["死拿"]; const dd2 = bh ? bh.map((v) => { pk2 = Math.max(pk2, v); return +((v / pk2 - 1) * 100).toFixed(2); }) : [];
      const d2 = mk($("#cvDD"));
      d2.setOption({ animation: false, grid: { left: 8, right: 10, top: 18, bottom: 6, containLabel: true }, title: { text: "回撤 %", textStyle: { fontSize: 11, color: c.sub }, left: 0, top: 0 },
        tooltip: { trigger: "axis" }, xAxis: { type: "category", data: R.d, show: false }, yAxis: { type: "value", ...axisStyle(), max: 0, axisLabel: { color: c.sub, fontSize: 10 } },
        series: [{ name: "一直拿着", type: "line", data: dd2, showSymbol: false, lineStyle: { width: 1, color: "#8b95a3" } },
          { name: "策略", type: "line", data: dd, showSymbol: false, lineStyle: { width: 1.2, color: "#e5484d" }, areaStyle: { color: "rgba(229,72,77,0.12)" },
           markPoint: { symbol: "pin", symbolSize: 30, data: [{ type: "min", name: "最大回撤" }],
             label: { fontSize: 9, color: "#fff", formatter: (q) => q.value + "%" }, itemStyle: { color: "#e5484d" } },
           markLine: { silent: true, symbol: "none", data: [{ yAxis: R.stats.rand_mdd != null && showRand ? R.stats.rand_mdd : null }],
             lineStyle: { type: "dashed", width: 1, color: "#8b95a3" }, label: { fontSize: 9, color: c.sub, formatter: "随机 " + (R.stats.rand_mdd || "") + "%" } } }] });
      A.charts && 0;
    }
    const MO = (R.stats && R.stats.months) || [];
    if (MO.length) {
      const m1 = mk($("#cvMo"));
      m1.setOption({ animation: false, grid: { left: 8, right: 10, top: 30, bottom: 4, containLabel: true },
        title: { text: "近 " + MO.length + " 个月逐月收益 %（红涨绿跌）", textStyle: { fontSize: 11, color: c.sub }, left: 0, top: 0 },
        tooltip: { trigger: "axis", valueFormatter: (v) => (typeof v === "number" ? v + "%" : v) },
        xAxis: { type: "category", data: MO.map((x) => x.ym.slice(2)), ...axisStyle(), axisLabel: { color: c.sub, fontSize: 9, interval: 2 } },
        yAxis: { type: "value", ...axisStyle(), axisLabel: { color: c.sub, fontSize: 10 } },
        series: [{ name: "策略", type: "bar", barMaxWidth: 13,
          data: MO.map((x) => ({ value: x.ret, itemStyle: { color: x.ret >= 0 ? "#e5484d" : "#2fa86b" } })) }] });
    }
  }
  window.__mod_curves = { page };
})();
