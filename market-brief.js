// Market summary is public, versioned separately from the encrypted report body.
(() => {
  "use strict";
  const html = v => String(v ?? "").replace(/[&<>"']/g, c => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" }[c]));
  const tone = t => t === "偏多" ? "up" : t === "偏空" ? "dn" : "flat";
  const tag = t => t ? '<span class="mb-tone '+tone(t)+'">'+html(t)+'</span>' : "";
  const pct = v => Number.isFinite(v) ? (v>0?"+":"") + v.toFixed(2) + "%" : "—";
  let memo;
  let nextFetch = 0;
  function fetchRead() {
    if (memo && Date.now() < nextFetch) return memo;
    nextFetch = Date.now() + 60000;
    const controller=new AbortController();
    const timeout=setTimeout(()=>controller.abort(),5000);
    memo = fetch("market-brief.json?v=" + Math.floor(Date.now()/60000), { cache:"no-cache", signal:controller.signal }).then(r => {
      if (!r.ok) throw new Error("market summary unavailable");
      return r.json();
    }).then(v => {
      if (v.schema !== 1 || !Array.isArray(v.markets) || !v.markets.length || v.markets.some(m=>!m?.key || !Array.isArray(m.lines))) throw new Error("unknown market summary");
      return v;
    }).catch(() => { memo=null; return null; }).finally(()=>clearTimeout(timeout));
    return memo;
  }
  const detail = r => '<div class="mb-note"><span>'+html(r.label)+(r.tone && !r.label.includes(r.tone)?tag(r.tone):"")+'</span><span>'+html(r.text)+'</span></div>';
  const isOld = (m,data) => !Number.isFinite(data?.epoch) || Date.now()/1000-data.epoch>(m.status==="盘中"?3600:86400);
  function levels(m) {
    const asset=m.assets?.[0];
    const rows=asset?.frames?.filter(f=>f.period==="1h" || f.period==="4h") || [];
    if(rows.length!==2)return "";
    return '<span class="mb-table" role="table" aria-label="'+html(asset.name)+'支撑与压力"><span role="row"><span role="columnheader">周期</span><span role="columnheader">方向</span><span role="columnheader">支撑</span><span role="columnheader">压力</span></span>'+
      rows.map(f=>'<span role="row"><span role="cell"><b>'+html(f.period)+'</b> <small>'+html(f.at?.slice(11))+'</small></span><span role="cell">'+tag(f.direction)+'</span><b role="cell">'+html(f.support||"—")+'</b><b role="cell">'+html(f.resist||"—")+'</b></span>').join("")+'</span>'+
      (rows.some(f=>!f.support||!f.resist||f.support==="—"||f.resist==="—")?'<small class="mb-unconfirmed">— 表示尚未确认</small>':"");
  }
  function line(x,data,m) {
    const first='<span class="mb-key">'+html(x.label)+'</span><span class="mb-value">'+
      (x.key==="levels" && levels(m) || html(x.text))+'</span>';
    if(!x.details?.length)return '<div class="mb-row mb-'+html(x.key)+'">'+first+'</div>';
    const authors=x.key==="bloggers"?'<p class="mb-small">'+(data.groupAt?'最近转发 '+html(data.groupAt)+' · ':"")+'<a href="#/gurus">查看历史命中率 ↗</a></p>':"";
    return '<details class="mb-details mb-'+html(x.key)+'"><summary class="mb-row">'+first+'<i aria-hidden="true"></i></summary><div class="mb-more">'+authors+x.details.map(detail).join("")+'</div></details>';
  }
  function assetBody(a) {
    if (!a) return "";
    const bars = (a.frames||[]).map(f => '<div class="mb-frame"><div class="mb-note-top"><strong>'+html(f.period)+'</strong>'+tag(f.direction)+'<small>'+html(f.at?.slice(5))+' 收线 '+html(f.last)+'</small></div>'+
        '<b>支撑 '+html(f.support)+'　压力 '+html(f.resist)+'</b><p>'+html(f.why)+'</p>'+
        f.indicators.map(i=>detail({label:i.label,tone:i.state,text:i.text})).join("")+'</div>').join("");
    const h=a.history;
    const score=(lab,r)=> '<div>'+lab+' '+r.wins+'/'+h.n+' 次涨，中位数 '+pct(r.median)+'，最差 '+pct(r.worst)+'</div>';
    return '<h3>'+html(a.name)+' · '+html(a.price)+' <small>'+html(a.zone)+' '+html(a.at)+'</small></h3>'+
      '<div class="mb-frames">'+(bars || "完整周期样本不足，暂不推算。")+'</div>'+
      (h && h.n>=5 ? '<div class="mb-history"><b>同刻相似走势 · '+h.n+' 次</b>'+score("次日",h.one)+score("5 日后",h.five)+'</div>' : '<p>相似走势样本不足。</p>')+
      '<p class="mb-small">只用已完成的周期。A 股 4 小时与日线对应同一收盘。横线表示没有足够依据。历史样本不代表这次会涨。</p>';
  }
  function mount(node,data,options={}) {
    if(!node || !data)return;
    let current=options.key||"cn", topic="prices", focus=-1;
    const groups=[["prices","资金与价位",["flows","levels","trigger"]],["voices","博主与指标",["bloggers","signals"]],["history","历史与定投",["history","plan"]]];
    function draw() {
      const m=data.markets.find(x=>x.key===current)||data.markets[0];
      current=m.key;
      const history=isOld(m,data);
      const tabs=options.fixed?"":`<div class="desk-mkts mb-tabs" role="group" aria-label="选择市场">${data.markets.map(x=>`<button type="button" data-mbmk="${html(x.key)}" aria-pressed="${x.key===m.key}">${html(x.name)}</button>`).join("")}</div>`;
      const topics=groups.filter(g=>m.lines.some(x=>g[2].includes(x.key)));
      if(!topics.some(g=>g[0]===topic))topic=topics[0]?.[0] || "prices";
      const selected=topics.find(g=>g[0]===topic);
      const rows=m.lines.filter(x=>selected?.[2].includes(x.key) || !groups.some(g=>g[2].includes(x.key)));
      const id=/^(?:\d{4})(\d{2})(\d{2})_(\d{2})(\d{2})b*$/.exec(m.report || "");
      const sourceLink=!options.fixed && id ? `<a class="mb-source" href="#/report/${html(id[0])}/full">原报告与图表 <span>${id[1]}/${id[2]} ${id[3]}:${id[4]}　›</span></a>`:"";
      const assets=m.assets||[];
      const picks=assets.map((a,i)=>`<button type="button" data-mbasset="${i}" aria-expanded="${i===focus}">
        <strong>${html(a.name)}</strong><span>${html(a.price)} <em class="${a.change>0?"up":a.change<0?"dn":""}">${pct(a.change)}</em></span>
        <small>${html(a.zone)} ${html(a.at?.slice(5))}</small></button>`).join("");
      node.innerHTML=`<section class="mb-sheet ${options.fixed?"mb-fixed":""}" aria-label="一分钟读盘">
        ${tabs}
        <div class="mb-grid">
          <div class="mb-main">
            <div class="mb-overview">
              <div class="mb-head">${tag(m.tone)}<span>${options.fixed?html(m.name)+" · ":""}${html(m.clock)} ${html(m.at)}</span><small>${history?"历史快照，仅供回顾":html(m.status)}</small></div>
              <h2>${html(m.headline)}</h2><p class="mb-why">${html(m.evidence)}</p>
            </div>
            <div class="mb-topics" role="group" aria-label="解读内容">${topics.map(([key,title])=>
              `<button type="button" data-topic="${key}" aria-pressed="${key===topic}">${title}</button>`).join("")}</div>
            <div class="mb-body">${rows.map(x=>line(x,data,m)).join("")}</div>${sourceLink}
          </div>
          <aside class="mb-side">
            ${picks?`<h3 class="mb-select">指数与品种</h3><div class="mb-picks" role="group" aria-label="选择标的">${picks}</div>`:""}
            <p class="mb-small">更新于 ${html(data.built)}（北京） · ${html(data.source)}</p>
          </aside>
          <div class="mb-asset" hidden></div>
        </div>
      </section>`;
    }
    draw();
    node.onclick=e=>{
      const b=e.target.closest("button");
      if(!b||!node.contains(b))return;
      if(b.hasAttribute("data-mbmk")) {
        current=b.dataset.mbmk;focus=-1;
        if(options.route){
          const hash="#/read/"+current;
          if(location.hash!==hash) history.replaceState(history.state,"",hash);
        }
        draw();node.querySelector('[data-mbmk][aria-pressed="true"]')?.focus({preventScroll:true});
      } else if(b.hasAttribute("data-topic")) {
        topic=b.dataset.topic;focus=-1;draw();
        node.querySelector('[data-topic][aria-pressed="true"]')?.focus({preventScroll:true});
      } else if(b.hasAttribute("data-mbasset")){
        const j=Number(b.dataset.mbasset);
        focus=focus===j?-1:j;
        node.querySelectorAll("[data-mbasset]").forEach((x,i)=>x.setAttribute("aria-expanded",String(i===focus)));
        const dst=node.querySelector(".mb-asset");
        dst.hidden=focus<0;
        dst.innerHTML=assetBody(data.markets.find(m=>m.key===current)?.assets[focus]);
        if(!dst.hidden)dst.scrollIntoView({block:"nearest"});
      }
    };
    return {change(market){current=market||"cn";focus=-1;draw();}};
  }
  async function show(node, opts={}) {
    if(!node)return;
    const data=await fetchRead();
    if(!node.isConnected)return;
    if(data)return mount(node,data,opts);
    if(!opts.compact) {
      node.innerHTML='<button class="mb-all" type="button">最新汇总未载入，点此重试</button>';
      node.querySelector('button').onclick=()=>show(node,opts);
    }
  }
  window.MarketRead={show,mount,fetchRead,isOld};
})();
