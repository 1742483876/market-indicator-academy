/* 次日计划 / 双市场。模型快照只读，预算、试算和提醒偏好仅留在此设备。 */
(function () {
  "use strict";
  const names = { base:"每周多配波动小的 ETF", bands:"跌到两条线分别减仓", trend:"每组优先选走势强的", half:"先留一半现金", fresh:"空仓试算" };
  const fundNames={"518880":"黄金","513100":"纳指 100","513500":"标普 500","159915":"创业板","512890":"红利低波","513180":"恒生科技","159985":"豆粕期货","511010":"5 年国债","QQQ":"纳指 100","SPY":"标普 500","XLP":"必需消费","XLV":"医疗保健","XLE":"能源","GLD":"黄金","IEF":"中期美债","BIL":"短期美债"};
  const tracks={"518880":"跟随国内黄金价格","513100":"跟踪纳斯达克 100 指数","513500":"跟踪美国大盘股","159915":"跟踪创业板指数","512890":"偏向高分红、股价波动较小的公司","513180":"跟踪港股科技公司","159985":"跟随豆粕期货，换合约会影响表现","511010":"跟踪 5 年期国债，利率变化会影响价格","QQQ":"跟踪纳斯达克 100 指数","SPY":"跟踪美国大盘股","XLP":"美国食品、日用品等公司","XLV":"美国制药、医疗器械等公司","XLE":"美国石油、天然气等能源公司","GLD":"跟随黄金价格","IEF":"跟踪剩余期限 7 到 10 年的美国国债","BIL":"跟踪剩余期限 1 到 3 个月的美国国库券"};
  const label = x => fundNames[x.code] || String(x.name || x.code);
  const withCode = x => label(x)===x.code ? x.code : label(x)+" · "+x.code;
  // 2026-12-27：基金名可点 → 个股页（看走势和 MACD）
  const linkName = x => { const A = window.__APP; const nm = label(x); return (A && A.stockHref && A.stockHref(x.code, nm)) ? `<a class="stk" href="${A.stockHref(x.code, nm)}">${escape(nm)}</a>` : escape(nm); };
  const withLink = x => label(x)===x.code ? escape(x.code) : linkName(x) + " · " + escape(x.code);
  const vname = v => v === "CN" ? "A 股" : "美股";
  const codeRE = /^(?:[0-9]{6}|[A-Z]{2,6})$/;
  const isDate = s => /^\d{4}-\d\d-\d\d$/.test(s);
  const finite = Number.isFinite;
  const positive = n => finite(n) && n > 0;
  const escape = value => String(value ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;"})[c]);
  const clock = () => Math.floor(Date.now() / 1000);
  const sh = new Intl.DateTimeFormat("en-GB", {month:"2-digit", day:"2-digit", hour:"2-digit", minute:"2-digit", hourCycle:"h23", timeZone:"Asia/Shanghai"});
  const time = epoch => {
    if (!positive(epoch)) return "待确认";
    const p = Object.fromEntries(sh.formatToParts(new Date(epoch * 1000)).map(x => [x.type,x.value]));
    return p.month + "/" + p.day + " " + p.hour + ":" + p.minute;
  };
  const pct = (n,d=2) => finite(n) ? (100*n).toFixed(d)+"%" : "—";
  const sgn = n => (n>0?"+":"")+pct(n);
  const fmt = n => n.toLocaleString("zh-CN",{maximumFractionDigits:2});
  const num = (n,cn) => finite(n) ? n.toFixed(cn ? 3 : 2) : "—";
  const iso = t => new Date(t*1000+28800000).toISOString().slice(0,10);
  const idMap = {unverified:"未核对，不计成交",full:"已模拟成交", gap:"跳空取消", cash:"资金不足", halt:"停牌", premium:"溢价风险", partial:"部分成交", skip:"跳过", limit:"开盘受限", delayed:"等待复核", missing:"缺行情", floor:"卖出顺延", suspended:"停牌", blocked:"受限"};
  function status(feed,v,k="base",t=clock()) {
    const invalid = (message, m, state="blocked") => ({ok:false, message, m, state, v});
    if (!feed || feed.version!==1 || !Array.isArray(feed.markets) || feed.markets.length!==2 ||
        !positive(feed.built) || feed.built > t+60) return invalid("暂时无法核实收盘资料，请联网刷新。");
    const m = feed.markets.find(x=>x?.venue===v);
    if (!m || feed.markets.filter(x=>x?.venue===v).length!==1) return invalid("市场标记异常，暂停试算。");
    if (m.state!=="waiting" && m.opening && t>=m.opening) return invalid("已过开盘时间，上一轮清单失效。"+(m.nextCheck && t<m.nextCheck ? "下次核对 "+time(m.nextCheck)+" 起。" : "等待下一份收盘资料。"), m, "expired");
    if (m.state!=="ready") return invalid(m.reason || "收盘后再核对行情。",m, m.state==="waiting"?"wait":"blocked");
    let p = m.plans?.find(x=>x.id===k);
    if (!p || ![m.earliest,m.verified,m.decision,m.opening].every(positive) ||
        !(m.earliest<=m.verified && m.verified<=m.decision && m.decision<=feed.built && m.decision<=t && t<m.opening) ||
        !isDate(m.signal) || !isDate(m.trade) || !(m.signal<m.trade) || iso(m.opening)!==m.trade ||
        (v==="CN" ? !(m.noticeAt>=m.earliest && m.noticeAt<=feed.built) : !(isDate(m.rateDate) && p.fx>5 && p.fx<10)) ||
        ![p.items,p.weights,p.audit,p.veto,m.risks,m.securities,m.dates].every(Array.isArray) ||
        !finite(p.free) || p.free<0 || p.free>=2 || (k!=="fresh" && (!p.guard || p.guard.halt) && !p.caution)) return invalid("核验时序或字段不完整，暂停试算。",m);
    if (m.checks !== undefined && !Array.isArray(m.checks)) return invalid("复核记录格式不完整。",m);
    const blocked=new Set((m.checks||[]).filter(x=>x.blocked).map(x=>x.code));
    p={...p,items:p.items.filter(x=>!blocked.has(x.code))};
    let bought = false;
    const seen = new Set();
    for (const x of p.items) {
      const row = p.weights.find(w=>w.code===x.code);
      if (!row || seen.has(x.code) || !codeRE.test(x.code) || !["buy","sell"].includes(x.side) || x.ref<.001 || x.ref>=1e7 || x.portion>10 ||
          ![x.ref,x.low,x.high,x.floor,x.portion].every(positive) || !(x.floor<x.low && x.low<=x.ref && x.ref<=x.high) ||
          !isDate(x.date) || x.date>m.signal || (x.side==="sell" && (bought || row.weight<=0)) ||
          (x.side==="buy" && (x.date!==m.signal || p.caution || p.guard?.halt)) ||
          p.veto.some(z=>z.code===x.code && z.side===x.side) ||
          m.risks.some(z=>z.code===x.code && z.date===m.trade && (z.kind==="halt" || x.side==="buy"))) return invalid("清单内有冲突，暂停试算。",m);
      bought = x.side==="buy"; seen.add(x.code);
    }
    return {ok:true, v, m, p, state:"ready"};
  }
  // 对给定开盘假设逐笔扣费，未填写的卖出不预支回款。数量是按示例比例换算的近似值。
  function simulate(p,cn,total,inputs) {
    const capital = total * (cn?.7:.3) * (p.id==="half"?.5:1) * (cn?1:.998/p.fx);
    const lot = cn?100:1;
    let cash = capital*p.free;
    const lines = p.items.map((x,i)=>{
      const buy = x.side==="buy", open = Number(inputs[i]);
      const qty = Math.floor(x.portion*capital/x.ref/lot + 1e-5)*lot;
      const out = (label,n=0,amount=0,fee=0) => ({qty,label,n,amount,fee});
      if (!positive(open) || open>1e7) return out("未计入本次试算");
      if (Math.abs(open-Number(open.toFixed(cn?3:2)))>1e-7) return out("请按最小报价单位填写");
      if (buy && (open<x.low || open>x.high)) return out("超出区间，跳过本次买入");
      if (!buy && open<=x.floor) return out("开盘受限，卖出顺延复核");
      if (!positive(total)) return out("价格条件符合，可填预算估算数量");
      if (!qty) return out("不足最小交易单位");
      const price = open*(buy?1.0005:.9995);
      const feeOf = n => cn?Math.max(5,n*price*.0003):Math.max(1.5,n*.01);
      let n = qty;
      if (buy) {
        let lo=0, hi=qty/lot;
        while(lo<hi) {
          const mid=Math.floor((lo+hi+1)/2),count=mid*lot;
          if(count*price+feeOf(count)<=cash+1e-8) lo=mid; else hi=mid-1;
        }
        n=lo*lot;
      }
      if (n<=0) return out("可用资金不足，跳过");
      const fee = feeOf(n);
      const amount = buy?-n*price-fee:n*price-fee;
      if (buy || cn) cash+=amount;
      return out((buy?"模拟买入":x.completeExit?"模拟退出":"模拟减仓")+(n<qty?" · 已缩量":""),n,amount,fee);
    });
    return {capital,cash,lines};
  }
  let dispose = ()=>{};
  const icon = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 17l5-6 4 3 8-10M14 4h6v6M3 21h18"/></svg>';
  const get = key => { try {return localStorage.getItem("xq.close."+key);} catch (_) {return null;} };
  const save = (key,v) => { try { if(v) localStorage.setItem("xq.close."+key,v); else localStorage.removeItem("xq.close."+key); } catch (_) {} };
  const allowed = () => "Notification" in window && Notification.permission==="granted" && get("remind")==="yes";
  const liveBanners = new Map();
  async function showUpdates(feed) {
    if (!feed || !allowed()) return;
    let registration;
    try { registration=await navigator.serviceWorker?.getRegistration(); } catch(_) {}
    for(const v of ["CN","US"]) {
      const s=status(feed,v), now=clock(),m=s.m;
      const id="xq.close."+v;
      if (!m?.opening || !m?.earliest || now<m.earliest || m.opening<=now+5 || (!s.ok && m.state!=="stopped")) {
        try {
          const old=await registration?.getNotifications({tag:id});
          old?.forEach(x=>x.close()); liveBanners.get(v)?.close();
        }catch(_){}
        continue;
      }
      const cn=v==="CN",list=s.p?.items||[];
      const what=list.map(x=>(x.side==="buy"?"买 ":"卖 ")+x.code+" "+(x.side==="buy"?num(x.low,cn)+"–"+num(x.high,cn):">"+num(x.floor,cn))).join("，") || shortText(s);
      const signature=JSON.stringify([m.signal,m.opening,action(s),what,s.p?.caution,list.map(x=>x.portion)]);
      if (!allowed() || get("sent-"+v)===signature)continue;
      const options={body:what+" · "+time(m.opening)+" 开盘前复核。仅模拟。",tag:id,data:{type:"xq-close",venue:v}};
      const title=vname(v)+"收盘 · "+action(s);
      try {
        if(registration?.active)await registration.showNotification(title,options);
        else {
          const n=new Notification(title,options);
          n.onclick=()=>{window.focus();location.hash="#/close/"+v.toLowerCase();n.close();};
          liveBanners.set(v,n);
        }
        save("sent-"+v,signature);
      } catch(_) {}
    }
  }
  const tag = (s,style="") => `<span class="cp-badge ${style}">${escape(s)}</span>`;
  const stat = (n,val,cls="") => `<div><small>${escape(n)}</small><strong class="${cls}">${escape(val)}</strong></div>`;
  const held = p => p.weights.filter(x=>x.weight>0).sort((a,b)=>b.weight-a.weight);
  const bySide = (p,side) => p.items.filter(x=>x.side===side);
  const action = s => {
    if(!s.ok) return {wait:"等收盘更新",expired:"开盘已过，旧计划失效",blocked:"数据待核，暂不模拟"}[s.state];
    const p=s.p, b=bySide(p,"buy"), a=bySide(p,"sell");
    if (!p.items.length) return p.caution && !p.weights.length?"暂不新买":held(p).length?"持有，暂无调仓":"空仓等待";
    return [a.length?"卖出 "+a.length+" 项":"",b.length?"买入 "+b.length+" 项":""].filter(Boolean).join(" · ");
  };
  const shortText = s => {
    if(!s.ok) return s.message;
    const p=s.p, symbols = p.items.length ? p.items.map(a=>(a.side==="sell"?"卖 ":"买 ")+withCode(a)) : held(p).map(withCode);
    return (symbols.join(" · ")||"等待条件满足")+(p.caution?" · 暂停新增":"");
  };
  function teaser(s) {
    const {m,p}=s, cn=s.v==="CN", visible=s.ok;
    const later=positive(m?.nextCheck) && m.nextCheck>clock();
    const passed=positive(m?.opening) && m.opening<=clock();
    const lines=[];
    let heading="暂无可用的买卖计划";
    if (visible) {
      const buy=bySide(p,"buy"), sale=bySide(p,"sell");
      const blocked=new Set((m.checks||[]).filter(x=>x.blocked).map(x=>x.code));
      const inventory=held(p).filter(x=>!blocked.has(x.code));
      if (p.items.length) {
        heading=buy.length?(sale.length?"先卖后买":"开盘符合条件才买"):"只卖不买";
        for(const x of p.items){
          const side=x.side==="buy"?"买入":x.completeExit?"卖出":"减仓";
          const unit=cn?"¥":"$";
          const range=x.side==="buy"?unit+num(x.low,cn)+"–"+num(x.high,cn):"高于 "+unit+num(x.floor,cn);
          lines.push(side+" "+withCode(x)+" · "+range);
        }
        if (buy.length) lines.push("开盘价超出区间就不买");
        if (sale.length) lines.push("未达到卖出条件，等下次复核");
      } else if (!p.incomplete) {
        heading=p.caution?"不加仓，暂无卖单":p.veto.length||blocked.size?"本次没有可执行的买卖":inventory.length?"继续持有，不买不卖":"空仓，不买入";
        if (inventory.length) lines.push("模拟持有 "+inventory.slice(0,3).map(label).join("、")+(inventory.length>3?" 等 "+inventory.length+" 项":""));
      }
      if (!sale.length && !p.incomplete && (inventory.length || buy.length) && p.reviewClose>m.opening)
        lines.push(time(p.reviewClose)+" 后看是否卖出");
      if (!lines.length && later) lines.push(time(m.nextCheck)+" 后再看");
    } else if (passed && later) {
      heading="开盘已过，不再买卖";
      lines.push(time(m.nextCheck)+" 后看下次开盘计划");
    } else {
      lines.push("等收盘数据更新，不沿用旧价格");
    }
    const stamp=visible?time(m.opening)+" 开盘":"";
    return `<a class="cp-market" href="#/close/${s.v.toLowerCase()}">
      <span class="cp-venue cp-${s.v}">${vname(s.v)}</span>
      <span class="cp-words"><span class="cp-action"><strong>${heading}</strong>${stamp?`<small>${stamp}</small>`:""}</span>
        <span class="cp-desc">${lines.map(escape).join("<br>")}</span></span>
      <span class="cp-chevron" aria-hidden="true">›</span></a>`;
  }
  function fundChecks(m) {
    if (!Array.isArray(m?.checks) || !m.checks.length) return "";
    const messages={noticeClock:"同一公告时间相差 1 秒，按较晚时间核对，未跨开盘。",noticeConfirmed:"已重新核对历史公告，仍按当日公告判断。",
      noticeChange:"同一公告前后有变化。",notice:"未取得完整公告。",disclosure:"交易所公告与展示时间待核实。",
      official:"交易所公告待核实。",distribution:"分红资料待核实。",anchor:"历史行情前后不一致。"};
    const text=x=>["lowConfirmed","highConfirmed"].includes(x.kind)?
      (x.kind==="lowConfirmed"?"最低价":"最高价")+"从 "+num(x.before,false)+" 更正为 "+num(x.after,false)+"，开盘价、收盘价未变。":
      messages[x.kind]||"行情或计划待复核。";
    const rows=m.checks.map(x=>`<p><b>${escape(x.code)} · ${escape(x.date)} · ${x.blocked?"本次跳过":"已核对"}</b><br>${escape(text(x))}</p>`);
    return `<details class="cp-detail" data-key="individual"><summary>逐只核对</summary>${rows.join("")}</details>`;
  }
  function home(feed) {
    const states=["CN","US"].map(v=>status(feed,v));
    const noPlan=states.every(s=>!s.ok && !(positive(s.m?.nextCheck) && s.m.nextCheck>clock()));
    const message=feed?"两地暂无有效计划，等收盘更新":"未取得新计划，联网后再试";
    const content=noPlan?`<p class="cp-idle">${message}</p><div class="cp-shortcuts">${states.map(s=>
      `<a class="cp-market" href="#/close/${s.v.toLowerCase()}">${vname(s.v)}基金<span aria-hidden="true">›</span></a>`).join("")}</div>`:
      `<div class="cp-rows">${states.map(teaser).join("")}</div>`;
    return `<section class="cp-card cp-home"><div class="cp-line"><a href="#/close" class="cp-title">${icon} ETF 今日买卖</a><small>模拟 · 北京时间</small></div>${content}</section>`;
  }
  function marketTabs(feed,v,k) {
    return `<nav aria-label="切换市场" class="cp-grid cp-tabs">${["CN","US"].map(z=>{
      const s=status(feed,z,k);
      return `<a class="cp-market" href="#/close/${z.toLowerCase()}" ${v===z?'aria-current="page"':""}>
        <b>${vname(z)}</b><small>${s.m?.trade?escape(s.m.trade.slice(5))+" 当地":""}</small></a>`;
    }).join("")}</nav>`;
  }

  function rules(cn,k) {
    const strategy=cn?(["bands","trend"].includes(k)?"组内比较趋势强弱，每周末重算各组权重。":"每周最后一个交易日按近 60 日波动率倒数分组分配，风险资产预算 70%，每组上限 25%，目标波动 8%。")+
         "余量可配 5 年国债 ETF，最高 60%。"+(k==="bands"?"收盘回撤达 5% 或 7% 时分档降低风险仓位。":""):
         "每月最后一个交易日比较 120 和 240 日动量。按组选择正动量靠前的最多三项，各占 20%，剩余资金可配 BIL，上限 75%。";
    return `<details class="cp-detail" data-key="rules"><summary>什么时候卖，什么情况下放弃买入？</summary>
      <p>${strategy}常规复核时，现有权重高于目标至少 2 个百分点就减仓，目标归零且达到调仓条件就退出。盘中涨跌不触发交易。</p>
      <p>收盘定方向，下一交易日仅按有效开盘价模拟。先卖后买，买入价须在参考价上下 3% 的区间内。卖出遇停牌、无有效报价或开盘跌幅至少 9.5% 时顺延复核。买入失败不追价。${cn?"临时停牌挡住买卖，溢价风险可阻止新增。":"卖出款不用于同一开盘再买。"}</p>
      <p>单市场或组合触及回撤警戒时停止新增。回撤按收盘与汇率估值观察，遇跳空、连续下跌或无法成交时仍可能超过 10%。不会自动下单。</p></details>`;
  }
  function schedule(s,k) {
    const m=s.m,p=s.p,cn=s.v==="CN";
    const later=p.review && p.reviewAt ? `${p.reviewClose?time(p.reviewClose)+" 起复核":escape(p.review)+" 当地收盘复核"}。若提示卖出，${time(p.reviewAt)} 开盘再按条件模拟。` : "下一调仓日期待交易日历确认。";
    return `<div class="cp-line"><h2>${action(s)}</h2>${tag(k==="fresh"?"独立试算":"连续模拟",k==="fresh"?"warn":"")}</div>
       <p class="cp-sub">${escape(m.signal)} 收盘 → ${escape(m.trade)} ${cn?"沪深":"纽约"}交易日 · 北京时间 ${time(m.opening)} 开盘</p>
       ${p.caution?`<div class="cp-alert">${escape(p.caution)}</div>`:""}
       ${p.shield?`<div class="cp-alert">${escape(p.shield)}</div>`:""}
       <div class="cp-note"><b>${bySide(p,"sell").length?"卖出时间":"下次检查卖点"}</b><br>${bySide(p,"sell").length?"本轮开盘先处理下方卖出项。":""}${later}
       <br>${cn?"周末按新权重复核":"月末按动量排名复核"}，超配减仓，落选时检查退出条件。复核日不等于卖出日。</div>`;
  }
  function orderCards(s) {
    const p=s.p, cn=s.v==="CN";
    if(!p.items.length) return "";
    const budget = Number(get("budget"));
    return `<div class="cp-orders">${p.items.map((x,i)=>{
      const buy=x.side==="buy", price=buy?num(x.low,cn)+" – "+num(x.high,cn):"> "+num(x.floor,cn);
      return `<div class="cp-order">
        <div class="cp-line"><div>${tag(buy?"买入":x.completeExit?"卖出":"减仓",buy?"buy":"sell")} <b>${withLink(x)}</b></div><small>目标 ${pct(x.target,1)}</small></div>
        <strong class="cp-price">${cn?"¥":"$"} ${price}</strong>
        <small>${buy?"开盘区间含两端，超出就取消":"开盘须高于下限，否则顺延复核"} · ${escape(x.label)}</small>
        <label class="cp-line cp-assume">假设开盘价 <input type="number" inputmode="decimal" min="0" data-index="${i}" step="${cn?".001":".01"}" placeholder="填价格" value="${num(x.ref,cn)}"></label>
        <output class="cp-est" data-result="${i}"></output></div>`;
    }).join("")}</div>
    <div class="cp-note"><label class="cp-line"><b>模拟总预算（元）</b><input type="number" inputmode="numeric" min="0" max="100000000" id="cp-budget" placeholder="选填，仅本机" value="${budget>0?budget:""}"></label>
    <div id="cp-cash"></div><small>两地共用一笔预算，沪深 70% / 美股 30%。${p.id==="half"?"先留出一半人民币。":""}${cn?"100 份一手，佣金万三、最低 5 元。":`按建模汇率 ${p.fx.toFixed(4)} 扣 0.2% 换汇成本，整股估算，每股 $0.01，最低 $1.50。`}
    另计单边 0.05% 滑点。初始按参考价试算，改价只影响此处，不记入模型。按示例比例折算会有取整差异。</small></div>`;
  }
  function book(s) {
    const m=s.m,p=s.p,cn=s.v==="CN";
    const alerts = [...p.veto.map(x=>x.code+" · "+(x.side==="buy"?"买入取消":"卖出待复核")+" · "+(idMap[x.cause]||x.cause)),
      ...m.risks.filter(x=>x.date===m.trade).map(x=>x.code+" · "+(x.kind==="halt"?"临时停牌":"溢价风险"))];
    const rows=p.incomplete?[]:p.weights.filter(x=>x.weight>0 || x.aim>0).sort((a,b)=>b.weight-a.weight);
    const audit=p.audit.map(x=>`<div class="cp-line cp-row"><span>${escape(x.day.slice(5))} · ${escape(x.code)} ${x.side==="sell"?"卖":"买"}</span><b>${escape(x.status==="cash"&&x.filled?"部分成交":x.status==="locked"?"受限顺延":idMap[x.status]||x.status)} ${x.filled&&x.price?num(x.price,cn):""}</b></div>`).join("");
    return `${alerts.length?`<div class="cp-alert">${[...new Set(alerts)].map(escape).join("<br>")}</div>`:""}
      ${rows.length?`<h3>模拟持有 <small>按本市场净值 · ${escape(p.reset)} 定目标</small></h3>
      <div class="cp-position"><small>标的</small><small>收盘</small><small>现占比</small><small>目标</small></div>
      ${rows.map(x=>`<div class="cp-position cp-row"><div><b>${escape(label(x))}</b><small> ${escape(x.code)}</small></div><span>${num(x.close,cn)}</span><span>${pct(x.weight,1)}</span><span>${pct(x.aim,1)}</span></div>`).join("")}`:""}
      ${rows.some(x=>tracks[x.code])?`<details class="cp-detail" data-key="tracks"><summary>这些 ETF 跟踪什么？</summary>${rows.filter(x=>tracks[x.code]).map(x=>`<p><b>${withLink(x)}</b><br>${escape(tracks[x.code])}</p>`).join("")}</details>`:""}
      ${audit?`<details class="cp-detail" data-key="audit"><summary>上次开盘模拟回放 · ${p.audit.length} 项</summary>${audit}<small>仅用历史开盘价回放规则，独立于原有模拟账本和个人交易。</small></details>`:""}
      ${p.guard?`<div class="cp-stats cp-risk">${stat("组合模拟收益",sgn(p.guard.since))}${stat("当前回撤",pct(p.guard.loss))}${stat("最深回撤",pct(p.guard.deepest))}</div>
      <small>组合按人民币汇总至 ${time(p.guard.at)} · 沪深 ${escape(p.guard.cn)} / 美股 ${escape(p.guard.us)}</small>`:""}
      <details class="cp-detail" data-key="source"><summary>行情来源与有效时间</summary>
      <p>${escape(m.source)} · 行情核验 ${time(m.verified)}<br>${cn?"公告核对 "+time(m.noticeAt):"欧洲央行汇率日期 "+escape(m.rateDate)} · 计算 ${time(m.decision)}<br>${time(m.opening)} 起本轮失效，${time(m.nextCheck)} 起核对下次收盘。页面时间按北京时区显示，信号日期按当地市场。</p>
      <p>${escape(p.start)} 起独立模拟。${p.incomplete?"暂不展示估值。":`本市场累计 ${sgn(p.change)}，当前回撤 ${pct(p.drawdown)}。`}停牌、溢价或报价变动可能使清单改变，开盘前请刷新。</p></details>`;
  }
  const readOnly = s => Boolean(!s.ok && s.m?.reviewOnly===true && s.m?.dates?.length===60 && s.m?.securities?.length && s.m?.signal===s.m.dates.at(-1));
  function recap(s) {
    if (!readOnly(s)) return "";
    const m=s.m, a=m.reviewAudit || [], cn=s.v==="CN", n=a.filter(x=>x.filled).length;
    const risks=m.risks.filter(x=>x.date===m.trade && m.opening>clock());
    return `<div class="cp-note"><b>已确认的收盘资料 · 只读</b>
      ${risks.length ? "<br>交易所风险提示　"+risks.map(x=>escape(x.code)+(x.kind==="halt"?" 临时停牌":" 溢价风险")).join("、"):""}
      <small>${escape(m.signal)} · ${escape(m.source)} · 核对 ${time(m.verified)}。可查看下方量价复盘。</small></div>
      ${a.length?`<details class="cp-detail" data-key="replay"><summary>默认组合 · 已结束的开盘模拟 · ${n} 项成交，${a.length-n} 项跳过</summary>
      ${a.map(x=>`<div class="cp-line cp-row"><span>${escape(x.day.slice(5))} · ${escape(x.code)} ${x.side==="sell"?"卖":"买"}</span><b>${escape(x.status==="cash"&&x.filled?"部分成交":x.status==="locked"?"受限顺延":idMap[x.status]||x.status)} ${x.filled?num(x.price,cn):""}</b></div>`).join("")}
      <small>只回放已结束的交易日，与次日指令和个人交易分开。</small></details>`:""}`;
  }
  function plan(s,k) {
    const cn=s.v==="CN";
    const banner=k==="fresh"?'<div class="cp-alert">仅假设本次从空仓开始，忽略连续模型原有仓位。不会合并，也不产生提醒。</div>':k==="base"?"":'<div class="cp-alert">正在查看对照方案，首页与收盘提醒仍按默认方案。</div>';
    return `<section class="cp-card">${banner}${s.ok?schedule(s,k)+orderCards(s)+book(s):
      `<div class="cp-line"><h2>${s.state==="blocked"?"计划待核对":"开盘已过，收盘后更新"}</h2>${tag("仅复盘","warn")}</div>
      <p class="cp-alert">${escape(s.message)}</p>
      <p class="cp-sub">${s.m?.signal?escape(s.m.signal)+" 收盘 · ":""}${s.m?.opening && clock()<s.m.opening?time(s.m.opening)+" 开盘前重新核对。":""} 数据不足时不沿用旧信号。仍可查看历史回测和规则。</p>${recap(s)}`}
      ${fundChecks(s.m)}${rules(cn,k)}</section>`;
  }

  const poly = coords => coords.map(([x,y])=>x.toFixed(1)+","+y.toFixed(1)).join(" ");
  // Keep the high/low extrema in the line chart. Statistics always use the full aligned grid.
  function curve(study,k) {
    if (!study) return '<section class="cp-card"><h2>回测对照</h2><p>历史曲线暂时不可用，联网刷新后重试。</p></section>';
    if (k==="fresh") k="base";
    const r=study.models.find(x=>x.id===k), data=study.curves[k];
    const base=study.curves.base, compare=k!=="base";
    const a=data[0][0], b=data.at(-1)[0];
    const max=Math.ceil(Math.max(...data.map(x=>x[1]),...base.map(x=>x[1]))*4)/4;
    const min=Math.floor(Math.min(...data.map(x=>x[1]),...base.map(x=>x[1]))*4)/4;
    const X=t=>10+572*(t-a)/(b-a), Y=v=>14+158*(max-v)/(max-min);
    const coords=series=>poly(series.map(([t,v])=>[X(t),Y(v)]));
    const points=coords(data), t=Date.parse(r.trough)/1000;
    const d=data.reduce((a,b)=>Math.abs(a[0]-t)<Math.abs(b[0]-t)?a:b);
    const chart=`<svg class="cp-plot" data-scrub="curve" role="img" aria-label="模拟净值曲线，初始净值 1" viewBox="0 0 650 211">
      <defs><linearGradient id="cpgrad" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--cp)" stop-opacity=".23"/><stop offset="1" stop-color="var(--cp)" stop-opacity="0"/></linearGradient></defs>
      ${[0,.5,1].map(z=>{const v=min+(max-min)*z;return `<path d="M10 ${Y(v)}h572" class="cp-axis"/><text x="593" y="${Y(v)+5}">${v.toFixed(2)}</text>`;}).join("")}
      <polygon points="10,172 ${points} 582,172" fill="url(#cpgrad)"/>
      ${compare?`<polyline points="${coords(base)}" stroke="var(--sub2)" stroke-width="2.1" stroke-dasharray="6 4" fill="none"/>`:""}
      <polyline points="${points}" stroke="var(--cp)" stroke-width="2.5" stroke-linejoin="round" fill="none"/>
      <circle cx="${X(d[0])}" cy="${Y(d[1])}" r="4" fill="var(--warn-t)"/>
      <g id="cp-mark"><path d="M0 8V173" stroke="var(--sub2)" stroke-dasharray="3,5"/><circle r="5" fill="var(--cp)" stroke="var(--card)" stroke-width="2"/></g>
      ${[0,.25,.5,.75,1].map(z=>`<text y="203" text-anchor="${z===0?"start":z===1?"end":"middle"}" x="${10+572*z}">${iso(a+(b-a)*z).slice(0,4)}</text>`).join("")}</svg>`;
    return `<section class="cp-card cp-research" id="cp-history">
      <div class="cp-line"><h2>回测对照</h2>${tag("历史模拟 · 人民币")}</div>
      <small>${escape(study.start)} 至 ${escape(study.end)} · 两市收盘与汇率共 ${fmt(study.observations)} 个估值时点</small>
      <div class="cp-stats">${stat("复合年化",pct(r.annual),"cp-blue")}${stat("最大回撤",pct(r.drawdown))}${stat("冲击后回撤",pct(r.stress),r.stress<-.1?"cp-warn":"")}</div>
      <div class="cp-line"><b>${escape(r.name)} 净值</b><small id="cp-cursor"></small></div>
      ${chart}
      <input aria-label="查看历史净值" type="range" min="0" max="${data.length-1}" value="${data.length-1}" id="cp-range">
      <small>${compare?"灰虚线为默认方案。":""}橙点为最大回撤谷底 · 图中按北京时间估值，交易日按当地日期。每月保留首尾和高低点。</small>
      <div class="cp-dates"><span>前高<br><b>${escape(r.peak.slice(0,10))}</b></span><span>谷底<br><b>${escape(r.trough.slice(0,10))}</b></span><span>修复<br><b>${escape(r.recovered?.slice(0,10)||"未修复")}</b></span></div>
      <p class="cp-note">累计 ${sgn(r.gain)}，2023 年起年化 ${pct(r.later)}，2026 年截至样本末收益 ${sgn(r.ytd)}。佣金和滑点翻倍、成交再晚一个交易日，年化 ${pct(r.friction)}。</p>
      <div class="cp-matrix"><small>切换方案</small><small>年化</small><small>最大回撤</small><small>冲击</small></div>
      ${study.models.map(x=>`<button type="button" data-model="${x.id}" class="cp-matrix cp-row" aria-pressed="${k===x.id}"><b>${escape(x.name)}</b><span>${pct(x.annual)}</span><span>${pct(x.drawdown)}</span><span class="${x.stress<-.1?"cp-warn":""}">${pct(x.stress)}</span></button>`).join("")}
      <p class="cp-sub">默认方案对 A 股每周按波动分配，美股每月按涨幅选 ETF。两种趋势方案在这段历史中收益略高，换手也更高。先留一半现金的方案把另一半按七三分配，不定期补回现金比例。</p>
      <div class="cp-alert">10% 是历史筛选目标。若非债资产同时跌 10%、债券跌 2%、美元兑人民币跌 5%，${escape(r.name)}的模拟回撤${r.stress<-.1?"会超过":"未超过"}目标。未来亏损仍可能更大。</div>
      <details class="cp-detail" data-key="checks"><summary>量价方法的 8 组对照与买入持有</summary><p>另一个样本 · 2017 年起的跨市场日线近似检验，七三组合。八种量价条件单独使用的历史年化都低于 5%，这里只作观察，不触发组合交易。样本与上表不同。</p>
        <div class="cp-check"><small>规则</small><small>年化</small><small>最大回撤</small></div>
        ${study.checks.map(x=>`<div class="cp-check cp-row"><span>${escape(x.name)}</span><span>${pct(x.annual)}</span><span>${pct(x.drawdown)}</span></div>`).join("")}
        <p><a target="_blank" rel="noopener noreferrer" href="https://www.bilibili.com/video/BV1XdC1zCEvX/?t=318">看收回与风险收益比 ↗</a>　<a target="_blank" rel="noopener noreferrer" href="https://www.bilibili.com/video/BV1aht36fEft/?t=624">看突破回踩 ↗</a></p></details>
      </section>`;
  }
  function candles(s,code,depth) {
    if((!s.ok && !readOnly(s)) || !s.m.securities.length) return "";
    const m=s.m,cn=s.v==="CN", z=m.securities.find(x=>x.code===code)||m.securities[0];
    const bars=z.bars, max=Math.max(...bars.map(x=>x[1])), min=Math.min(...bars.map(x=>x[2]));
    const volume=Math.max(1,...bars.map(x=>x[4]||0)),diff=max-min||1;
    const X=i=>10+9.45*i, Y=q=>31+(max-q)*155/diff;
    const vheight=v=>(v||0)/volume*55;
    const audit=(s.p?.audit||m.reviewAudit||[]).filter(x=>x.code===z.code&&x.filled);
    const labels=audit.map(x=>{const i=m.dates.indexOf(x.day);if(i===-1)return "";const buy=x.side==="buy";
      return `<circle cx="${X(i)}" cy="${Y(x.price)}" r="5" fill="var(--cp)" stroke="var(--card)" stroke-width="2"/><text x="${X(i)}" y="${buy?Y(bars[i][2])+19:Y(bars[i][1])-10}" text-anchor="middle" class="cp-trade">${buy?"买":"卖"}</text>`;}).join("");
    return `<section class="cp-card" id="cp-tape"><div class="cp-line"><h2>量价复盘</h2><button data-depth aria-pressed="${depth}">${depth?"平面量柱":"立体量柱"}</button></div>
      <div class="cp-line"><select id="cp-asset" aria-label="选择行情">${m.securities.map(a=>`<option value="${escape(a.code)}" ${a.code===z.code?"selected":""}>${escape(a.code+" "+a.name)}</option>`).join("")}</select><small>60 日 · 原始开高低收</small></div>
      <svg class="cp-plot" data-scrub="bar" role="img" aria-label="${escape(z.code)} 日线与成交量" viewBox="0 0 655 295">
        ${[max,(max+min)/2,min].map(v=>`<path class="cp-axis" d="M4 ${Y(v)}H578"/><text x="584" y="${Y(v)+5}">${num(v,cn)}</text>`).join("")}
        ${bars.map(([o,h,l,c,v],i)=>{
          const a=X(i),u=Y(Math.max(o,c)),b=Math.max(1,Math.abs(Y(o)-Y(c))),q=vheight(v), f=260-q;
          return `<g fill="${c>=o?"var(--up)":"var(--dn)"}"><line x1="${a}" y1="${Y(h)}" x2="${a}" y2="${Y(l)}" stroke="${c>=o?"var(--up)":"var(--dn)"}" stroke-width="1.45"/><rect x="${a-3}" y="${u}" width="6" height="${b}"/><rect x="${a-3}" y="${f}" width="6" height="${q}" opacity=".72"/>${!depth||!q?"":`<path d="M${a+3} ${f}l3 -4v${q}l-3 4Z"/><path opacity=".5" d="M${a-3} ${f}l3 -4h6l-3 4Z"/>`}</g>`;
        }).join("")}${labels}
        <path id="cp-bar-mark" d="M0 12V262" stroke="var(--sub)" stroke-dasharray="3,4"/>
        <text x="5" y="288">${escape(m.dates[0])}</text><text x="577" y="288" text-anchor="end">${escape(m.dates.at(-1))}</text></svg>
      <input type="range" id="cp-bar" aria-label="逐日查看量价" min="0" max="59" value="59">
      <div class="cp-note" id="cp-ohlc"></div>
      <small>${readOnly(s)?"仅供历史复盘。":""}${audit.length?"蓝点是该标的最近一次模拟开盘成交。":""}红涨绿跌。柱高为当日成交量。${depth?"立体效果不改变高度比例。":""}</small>
      <div class="cp-stats">${stat("最新量 / 前20日中位",finite(z.volume)?z.volume.toFixed(2)+"×":"—")}${stat("收盘在日内位置",pct(z.location,0))}${stat("近端区间低点",num(z.lower,cn))}</div>
      <p class="cp-sub">${z.setups?.length?z.setups.map(a=>escape(a.label)+" · 风险收益比 1∶"+a.r.toFixed(2)+"，结构失效位 "+num(a.stop,cn)+"，阻力 "+num(a.obstacle,cn)).join("<br>"):"最近收盘未同时满足研究形态的确认条件。"} 量价只辅助复盘，不触发买卖。</p>
      </section>`;
  }

  function wireChart(root, type, n, change) {
    const slider=root.querySelector(type==="bar"?"#cp-bar":"#cp-range");
    const plot=root.querySelector('[data-scrub="'+type+'"]');
    if(!slider||!plot||!n) return;
    const apply = i=>{ slider.value=i; change(i); };
    slider.oninput=()=>apply(Number(slider.value));
    const pick = e=>{
      const rect=plot.getBoundingClientRect();
      const x=(e.clientX-rect.left)/rect.width*(type==="bar"?655:650);
      const f=Math.max(0,Math.min(1,(x-10)/(type==="bar"?557.55:572)));
      apply(Math.round(f*(n-1)));
    };
    plot.onpointerdown=pick;
    plot.onpointermove=e=>{if(e.buttons===1 || e.pointerType==="mouse") pick(e);};
    apply(n-1);
  }
  function mount(root,venue) {
    dispose();
    if(!root)return;
    const mini=venue==="home";
    let feed=null,study=null,model="base",code="",depth=false,active=true,busy=false,revision=0;
    let stamp="",last="",received=0,seq=0,req,timeout,notice="";
    const $=q=>root.querySelector(q);
    const all=q=>Array.from(root.querySelectorAll(q));
    root.classList.add("cp");
    root.innerHTML=mini?'<div class="cp-card cp-line"><a class="cp-title" href="#/close">'+icon+' 次日计划</a><small>核对两地收盘…</small></div>':'<section class="cp-card"><h2>次日计划</h2><p>正在核对两地收盘资料…</p></section>';
    const signature=()=>["CN","US"].map(v=>status(feed,v,model).state).join("-");
    function nextExpiry() {
      clearTimeout(timeout);
      const times=(feed?.markets||[]).map(x=>x?.opening).filter(x=>x>clock());
      if (times.length) timeout=setTimeout(()=>{if(active) {render(); refresh();}},Math.max(20,Math.min(2147000000,Math.min(...times)*1000-Date.now()+25)));
    }
    let pane="plan";
    function selectPane(key) {
      pane=key;
      const base=$('#cp-model option[value="base"]');
      if (base) base.textContent=(venue==="US" && pane!=="study" ? "每月按涨幅选 ETF" : names.base)+" · 默认";
      for(const b of all("[data-cppane]"))b.setAttribute("aria-pressed",String(b.dataset.cppane===pane));
      for(const panel of all("[data-cpcontent]"))panel.hidden=panel.dataset.cpcontent!==pane;
    }
    function render(reset=false) {
      if (!active || !root.isConnected) return;
      stamp=signature();nextExpiry();
      if(mini){root.innerHTML=home(feed);return;}
      const previous=new Set(all("details[open]").map(x=>x.dataset.key));
      const oldInputs=reset?[]:all("input[data-index]").map(x=>x.value);
      const s=status(feed,venue,model);
      if ((s.ok || readOnly(s)) && !s.m.securities.some(x=>x.code===code)) {
        code=s.ok ? (s.p.items[0]?.code||held(s.p)[0]?.code||s.m.securities[0]?.code) : s.m.securities[0]?.code;
      }
      const title=`<div class="cp-banner"><div><h1>次日计划</h1>
        <small>ETF 模拟 · 北京时间</small></div>
        <button type="button" data-refresh ${busy?"disabled":""}>${busy?"核对中…":"刷新清单"}</button></div>`;
      const picker=`<div class="cp-pick"><label>查看方案 <select id="cp-model">${Object.keys(names).map(k=>`<option value="${k}" ${k===model?"selected":""}>${names[k]}${k==="base"?" · 默认":k==="fresh"?" · 单次":" · 对照"}</option>`).join("")}</select></label><small>${feed?.built?"生成 "+time(feed.built):"暂无可用快照"}</small></div>`;
      const option=`<section class="cp-card cp-reminders"><div class="cp-line"><b>收盘提醒</b><button data-notify aria-pressed="${allowed()}">${allowed()?"已开启 · 关闭":"开启本机提醒"}</button></div><small role="status">${escape(notice||"只提醒默认方案。首页或次日计划打开并且浏览器允许刷新时才会核对。后台可能延迟。")}</small></section>`;
      const panels=[["plan","买卖清单"],["study","回测对照"],["bars","量价复盘"]];
      const tabs=`<div class="cp-panes" role="group" aria-label="计划内容">${panels.map(([key,title])=>`<button type="button" data-cppane="${key}" aria-pressed="${pane===key}">${title}</button>`).join("")}</div>`;
      root.innerHTML=title+marketTabs(feed,venue,model)+tabs+picker+
        `<div data-cpcontent="plan">${plan(s,model)}${option}</div>
        <div data-cpcontent="study">${curve(study,model)}</div>
        <div data-cpcontent="bars">${candles(s,code,depth)||'<section class="cp-card">当前没有完整的量价资料，联网刷新后重试。</section>'}</div>
        <section class="cp-card cp-related"><div class="cp-more"><a href="#/premkt">盘前买卖点 ›</a><a href="#/reports">报告库 ›</a><a href="#/todo">该做什么 ›</a><a href="#/sim">真实模拟 ›</a></div>
          <p class="cp-sub">仅做 ETF 模拟。个股信号、竞价跟踪与本组合分开判断，仓位独立。历史结果不能保证未来表现。</p></section>`;
      selectPane(pane);
      for(const el of all("details")) if(previous.has(el.dataset.key))el.open=true;
      $("#cp-model").onchange=e=>{model=e.target.value;code="";render(true);};
      if(study) {
        const a=study.curves[model==="fresh"?"base":model], b=study.curves.base;
        const max=Math.ceil(Math.max(...a.map(x=>x[1]),...b.map(x=>x[1]))*4)/4;
        const min=Math.floor(Math.min(...a.map(x=>x[1]),...b.map(x=>x[1]))*4)/4;
        wireChart(root,"curve",a.length,i=>{
          const [t,value]=a[i],x=10+572*(t-a[0][0])/(a.at(-1)[0]-a[0][0]);
          $("#cp-cursor").textContent=iso(t)+" "+time(t).slice(-5)+" · "+value.toFixed(3);
          $("#cp-mark").setAttribute("transform","translate("+x+",0)");
          $("#cp-mark circle").setAttribute("cy",14+158*(max-value)/(max-min));
        });
      }
      if((s.ok || readOnly(s)) && $("#cp-asset")) {
        $("#cp-asset").onchange=e=>{code=e.target.value;render();};
        const z=s.m.securities.find(x=>x.code===code);
        wireChart(root,"bar",z.bars.length,i=>{
          const [o,h,l,c,v]=z.bars[i],price=n=>num(n,venue==="CN");
          $("#cp-ohlc").textContent=s.m.dates[i]+"　开 "+price(o)+"　高 "+price(h)+"　低 "+price(l)+"　收 "+price(c)+"　量 "+(v?fmt(v):"—");
          $("#cp-bar-mark").setAttribute("transform","translate("+(10+i*9.45)+",0)");
        });
      }
      if(s.ok && $("#cp-budget")) {
        const cn=venue==="CN",mon=cn?"¥":"$",inputs=all("input[data-index]"),budget=$("#cp-budget");
        const update=()=>{
          if(!status(feed,venue,model).ok){render(true);return;}
          const n=Number(budget.value),total=(n>=1 && n<=100000000)?n:0;
          save("budget",total?String(total):null);
          const r=simulate(s.p,cn,total,inputs.map(x=>x.value));
          $("#cp-cash").textContent=total?"本市场约 "+mon+fmt(r.capital)+" · 试算后可用 "+mon+fmt(r.cash):budget.value?"请输入 1 至 1 亿的模拟预算。":"不填金额也能检查买卖条件。";
          for(const [i,row] of r.lines.entries()) {
            $('[data-result="'+i+'"]').textContent=row.label+(row.n?" "+fmt(row.n)+(cn?" 份":" 股")+" · 净额 "+mon+fmt(row.amount)+"（含费用 "+mon+fmt(row.fee)+"）":"");
          }
        };
        inputs.forEach((x,i)=>{if(oldInputs[i]!==undefined)x.value=oldInputs[i];x.oninput=update;});
        budget.oninput=update; update();
      }
    }
    const click=async e=>{
      const el=e.target.closest("button");if(!el)return;
      if(el.dataset.cppane){selectPane(el.dataset.cppane);return;}
      if(el.hasAttribute("data-refresh"))refresh();
      if(el.hasAttribute("data-notify")) {
        if(allowed()) {
          save("remind",null);notice="本机网页收盘提醒已关闭。";
          for(const n of liveBanners.values())n.close();
          try {
            const r=await navigator.serviceWorker?.getRegistration();
            const rows=await r?.getNotifications();
            rows?.filter(x=>x.data?.type==="xq-close").forEach(x=>x.close());
          }catch(_){}
        } else if (!("Notification" in window)) {
          notice="此浏览器未提供通知。可使用原生 App 或在支持的主屏幕网页中开启。";
        } else {
          try {
            const p=await Notification.requestPermission();
            save("remind",p==="granted"?"yes":null);
            notice=allowed()?"已开启。首页或本页打开时核对，后台可能延迟。":"未取得通知权限或本地存储不可用，仍可在此查看。";
            if(allowed())refresh();
          } catch(_){ notice="当前环境无法开启，请检查浏览器通知设置。"; }
        }
        render();
      }
      if(el.hasAttribute("data-depth")){depth=!depth;render();}
      if(el.dataset.model){model=el.dataset.model;code="";render(true);$("#cp-model")?.focus({preventScroll:true});}
    };
    async function refresh() {
      if(!active || busy)return;
      busy=true;const id=++seq;
      if($("[data-refresh]")){$("[data-refresh]").disabled=true;$("[data-refresh]").textContent="核对中…";}
      req=new AbortController();
      const getJSON=async(file)=>{
        const r=await fetch(file,{cache:"no-store",credentials:"omit",signal:req.signal});
        if (!r.ok || (file.startsWith("close-plan") && r.headers.has("x-sw-ts"))) throw Error("unverified");
        return r.json();
      };
      const deadline=setTimeout(()=>req.abort(),10000);
      try {
        const studyJob=mini||study?Promise.resolve(study):getJSON("close-study-v1.json").catch(()=>null);
        const [next,hist]=await Promise.all([getJSON("close-plan.json?t="+clock()),studyJob]);
        if(!active||id!==seq)return;
        if(hist?.version===1 && hist?.models?.length===4 && hist.models.every(x=>Object.hasOwn(names,x.id) && Array.isArray(hist.curves[x.id]) && hist.curves[x.id].length>1))study=hist;
        if(next?.version!==1 || next.built<revision || !Array.isArray(next.markets) || !next.markets.every(m=>["CN","US"].includes(m.venue))) throw Error("invalid");
        revision=next.built; feed=next;
      } catch (_) { if(!active||id!==seq)return;feed=null; }
      finally {clearTimeout(deadline);busy=false;}
      received=Date.now();
      const current=JSON.stringify(feed?.markets?.map(m=>[m.signal,m.state,m.checks,m.plans?.map(p=>p.items)]));
      const changed=current!==last;last=current;
      try {render(changed);if(feed)showUpdates(feed).catch(()=>{});} catch (_) {feed=null;study=null;render(true);}
    }
    const check=()=>{
      if(!active || (document.hidden && !allowed()))return;
      if(stamp!==signature() && !busy)render(true);
      if(!navigator.onLine){offline();return;}
      if(Date.now()-received>300000 || received>Date.now()+60000)refresh();
    };
    const offline=()=>{if(!active)return;seq++;req?.abort();busy=false;feed=null;render(true);};
    const wake=()=>{if(!document.hidden){check();if(!busy&&navigator.onLine && Date.now()-received>10000)refresh();}};
    const events=[[root,"click",click],[window,"online",refresh],[window,"offline",offline],[window,"pageshow",wake],[document,"visibilitychange",wake]];
    events.forEach(([target,event,fn])=>target.addEventListener(event,fn));
    const timer=setInterval(check,15000);
    dispose=()=>{active=false;req?.abort();clearTimeout(timeout);clearInterval(timer);events.forEach(([target,event,fn])=>target.removeEventListener(event,fn));};
    refresh();
  }
  if (typeof module==="object" && module.exports) {module.exports={status,simulate,home,fundChecks};return;}
  window.CloseDesk={mount,unmount:()=>dispose()};
})();
