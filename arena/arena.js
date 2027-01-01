/* Public historical fixtures only. No brokerage, push, remote state or telemetry. */
(() => {
"use strict";
const $=s=>document.querySelector(s), main=$("#arena"), layer=$("#layer"), note=$("#notice");
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const number=(v,d=2)=>Number(v).toLocaleString("en-US",{minimumFractionDigits:d,maximumFractionDigits:d});
const pos=x=>Number(x)>0?"+":"";
const pct=(v,d=2)=>pos(v)+number(v,d)+"%";
const color=x=>x>0?"rise":x<0?"fall":"";
const q=x=>x===null||x===undefined?"—":x.toFixed(v.play.digits);
const paths={
  goods:"M12 2C9 6 4.5 10.5 4.5 15a7.5 7.5 0 0 0 15 0C19.5 10.5 15 6 12 2ZM8 15a4 4 0 0 0 4 4",
  medal:"m7 3 4 7m6-7-4 7M3 3h4l5 7 5-7h4l-5 8a6 6 0 1 1-8 0ZM12 14v4m-2-2h4",
  flag:"M5 21V3m0 2c6-6 9 4 16-1v10c-6 5-11-5-16 1",
  calm:"M4 18Q2 3 21 3Q21 22 6 19M3 22l12-12",
  globe:"M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM2 12h20M12 2q-9 10 0 20M12 2q9 10 0 20",
  half:"M12 2a10 10 0 1 0 10 10H12V2ZM16 2v6h6A12 12 0 0 0 16 2Z",
  aim:"M20 12a8 8 0 1 1-16 0 8 8 0 1 1 16 0ZM2 12h6m8 0h6M12 2v6m0 8v6M12 12v.1",
  blind:"M2 3l20 18M3 9l-2 3q5 8 14 6M8 6Q17 3 23 12l-3 3M10 10a3 3 0 0 0 4 4",
  medalLock:"M5 10h14v11H5zM8 10V7a4 4 0 1 1 8 0v3m-4 4v3",
  crown:"M3 6l5 4 4-7 4 7 5-4-2 12H5L3 6Zm3 15h12",
  chart:"M3 18l6-7 4 3 8-10m-6 0h6v6M4 21h16",
  mix:"m8 4 2 6 6 2-6 2-2 6-2-6-5-2 5-2Zm10-3 1.4 4.5L23 7l-3.6 1.5L18 13l-1.4-4.5L13 7l3.6-1.5Z",
  board:"M14 2 4 14h7l-1 8 10-13h-7l1-7Z",
  pull:"m2 7 7 9 5-9h7m-6-4 6 4-6 4",
  break:"M2 18 8 9l5 4 8-9m-7 1 7-1v7M2 21h20",
  guard:"M12 2 3.5 6v6c.5 5 5.2 8.7 8.5 10 3.3-1.3 8-5 8.5-10V6L12 2Zm0 5v9m-4-5h8",
  triple:"M13 2q-1 5-6 9L5 8Q-1 20 12 22q12-2 7-13l-2 4Q17 6 13 2Zm-1 12q-6 6 0 8 5-2 0-8Z",
  left:"m15 5-7 7 7 7",right:"m9 5 7 7-7 7",check:"M4 12l5 5L20 6",
  tick:"M22 12a10 10 0 1 0-20 0 10 10 0 0 0 20 0ZM7 12l3 3 7-7",circle:"M22 12a10 10 0 1 0-20 0 10 10 0 0 0 20 0Z",
  history:"M3 11a9 9 0 1 1 2 7m-2-12v6h6m3-5v6l4 2",close:"M6 6l12 12m0-12L6 18",
  help:"M22 12a10 10 0 1 0-20 0 10 10 0 0 0 20 0ZM9 9a3 3 0 1 1 5 2l-2 2v1m0 3v.1",
  filter:"M3 7h8m4 0h6M3 17h2m5 0h11M15 7a2 2 0 1 0-4 0 2 2 0 0 0 4 0ZM9 17a2 2 0 1 0-4 0 2 2 0 0 0 4 0Z",
  search:"M18 10a8 8 0 1 0-16 0 8 8 0 0 0 16 0Zm-2 6 6 6",
  bulb:"M9 17c0-3-4-4-4-8a7 7 0 0 1 14 0c0 4-4 5-4 8Zm1 4h4m-2-4v-6",
  play:"M6 4v16l14-8L6 4Z",pause:"M8 5v14m8-14v14",full:"M4 10V4h6m4 0h6v6m0 4v6h-6m-4 0H4v-6",
  mini:"M10 4v6H4m10-6v6h6m0 4h-6v6m-4 0v-6H4",minus:"M6 12h12",plus:"M6 12h12m-6-6v12",
  less:"M18 10a8 8 0 1 0-16 0 8 8 0 0 0 16 0Zm-2 6 6 6M7 10h6",
  more:"M18 10a8 8 0 1 0-16 0 8 8 0 0 0 16 0Zm-2 6 6 6M7 10h6m-3-3v6",
  cash:"M4 5h16a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1Zm3 5h2m3 0h5M7 14h2m3 0h5",
  bell:"M5 11a7 7 0 0 1 14 0l2 6H3l2-6Zm5 9q2 3 4 0M12 4V2",dots:"M5 12h.1m6.9 0h.1m6.9 0h.1",
  shuffle:"M4 5h3c4 0 5 14 10 14h4l-4 3m0-6 4 3M4 19h3q2-1 3-4m4-7 2-3h5l-4 3m0-6 4 3"
};
const icon=(name,n=19)=>`<svg aria-hidden="true" viewBox="0 0 24 24" width="${n}" height="${n}" fill="${name==='play'?'currentColor':'none'}" stroke="currentColor" stroke-width="${name==='dots'?3.6:1.85}" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[name]||paths.chart}"/></svg>`;
const btn=(op,html,cl="",value="",off=false,attrs="")=>`<button type="button" class="${cl}" data-go="${op}" data-val="${esc(value)}" ${off?"disabled":""} ${attrs}>${html}</button>`;
const ic=(op,name,label,value="",off=false)=>btn(op,icon(name),"icon",value,off,`aria-label="${esc(label)}" title="${esc(label)}"`);
const stat=(label,value,cl="")=>`<div class="stat"><label>${label}</label><strong class="${cl}">${value}</strong></div>`;
const section=(title,html)=>`<section class="rule"><h3>${title}</h3><p>${html}</p></section>`;
const badge=(k)=>`<span class="badge">${esc(k)}</span>`;
const group=(txt,extras="")=>`<div class="between section"><h2>${txt}</h2>${extras}</div>`;
const trophy=`<svg viewBox="0 0 230 192" aria-hidden="true">
<defs>
 <radialGradient id="orbit"><stop stop-color="#f9c172" stop-opacity=".39"/><stop offset="1" stop-color="#f9c172" stop-opacity=".015"/></radialGradient>
 <linearGradient id="cup" x2=".86" y2="1"><stop stop-color="#fff2bc"/><stop offset=".43" stop-color="#ffcb6e"/><stop offset="1" stop-color="#dd741f"/></linearGradient>
 <linearGradient id="rim"><stop stop-color="#f7a03b"/><stop offset=".6" stop-color="#ffe998"/><stop offset="1" stop-color="#ffd780"/></linearGradient>
</defs>
<circle cx="114" cy="94" r="85" fill="url(#orbit)" stroke="#ffdb9d42"/>
<g fill="none" stroke="#ffdb9d"><circle opacity=".45" cx="114" cy="94" r="72" stroke-dasharray="3 6"/><circle opacity=".38" cx="114" cy="94" r="57"/>
<path opacity=".25" d="M34 84Q-11 149 122 122Q261 89 195 63"/></g>
<g stroke="url(#rim)" fill="none" stroke-width="7"><path d="M85 64H72q-6 28 24 30m46-30h14q6 28-25 30"/></g>
<path fill="url(#cup)" d="M86 57h56q-1 44-22 51v14q0 5 12 6l4 7H92l4-7q12-1 12-6v-14Q87 102 86 57Z"/>
<rect x="84" y="54" width="60" height="8" rx="4" fill="url(#rim)"/><rect x="91" y="131" width="46" height="7" rx="2" fill="url(#rim)"/>
<path fill="#ffeeb7" d="m114 67 4 8 9 1.4-6.4 6.2 1.6 9-8-4.5-8.2 4.5 1.6-9-6.6-6.2 9-1.4z"/>
<path fill="white" d="m176 20 3 11 10 3-10 3-3 10-3-10-10-3 10-3Z"/><path fill="#ffc863" d="m42 122 3 9 9 2-9 3-3 9-3-9-9-3 9-2Z"/><circle cx="175" cy="138" r="3.5" fill="#ffd586"/></svg>`;
let game,v,tab="",full=false,running=0,timer=0,cursor=null,watch=null,restoreButton,flashTimer;
let fdata={},sessionKey,lastSave="",volatile=false,frozen=false,chosen="你",look="";
const query=new URLSearchParams(location.search);
const via=location.protocol!=="file:"&&["coach","home"].includes(query.get("from"));
const hasTouch=matchMedia("(pointer:coarse)").matches;
function notify(s) {
  clearTimeout(flashTimer);note.textContent=s;
  if(s)flashTimer=setTimeout(()=>note.textContent="",2600);
}
function stop(){clearTimeout(timer);running=0}
const shelf=globalThis.ArenaShelf;
let fetching=null;
function stopFetch(){
  if(!fetching)return;
  fetching.controller.abort();
  clearTimeout(fetching.timeout);
  fetching.box.remove();
  fetching=null;
  main.inert=!!tab;layer.inert=false;
}
async function fetchTape(cmd,bi){
  if(fetching||frozen||!shelf)return;
  stop();notify("");
  const whole=cmd===null,controller=new AbortController(),box=document.createElement("aside");
  box.className="load-tape";
  box.innerHTML=`<section class="box stack" role="dialog" aria-modal="true" aria-label="加载历史行情"><b>${whole?"保存全部历史行情":"正在读取本局行情"}</b><span>${whole?"约 15 MB，下载完可以离线选其他题。":"正在核对行情完整性，积分不会提前扣除。"}</span>${btn("abort","取消","btn")}</section>`;
  const timeout=setTimeout(()=>controller.abort(),whole?180000:25000);
  const task={box,controller,timeout};fetching=task;
  main.inert=true;layer.inert=true;document.body.appendChild(box);box.querySelector("button").focus({preventScroll:true});
  let fail=false,stored=false;
  try{
    if(whole)stored=await shelf.all(controller.signal);
    else await shelf.load(bi,controller.signal);
    fail=controller.signal.aborted;
  }catch(_){fail=true}
  if(task!==fetching)return;
  stopFetch();
  if(frozen)return;
  if(fail){
    const message=whole?"保存未完成，联网后可以重试":navigator.onLine?"这段行情暂时无法核对，积分和进度未变。请重试。":"这段行情还没存到本机。请联网重试，积分和进度未变。";
    if(!v)block(message);else notify(message);
    return;
  }
  if(whole){
    drawPane();
    notify(stored?"完整题库已保存在这台设备上":"题库仅本次打开可用，请检查浏览器存储空间");
  }else{
    const {op,...fields}=cmd;
    go(op,fields);
    if(!shelf.cacheOK)notify("本局行情没有离线保存，续玩需要联网");
  }
}
function block(reason) {
  stopFetch();stop();frozen=true;layer.innerHTML="";main.inert=false;document.body.classList.remove("locked");
  main.innerHTML=`<section class="box stack"><h2>训练已暂停</h2><p>${esc(reason)}</p>${btn("reload","重新打开","btn primary")}</section>`;
}
function read(cmd) {
  if(frozen||fetching)return false;
  if(!volatile){
    try{if((localStorage.getItem(sessionKey)||"")!==lastSave) {
      block("另一页的训练进度已更新。为避免覆盖记录，请重新打开这页。");return false;
    }}catch(_){volatile=true}
  }
  let r;
  try{r=game.send(cmd)}catch(_){block("行情片段或存档不完整。上次保存的记录仍保留。");return false}
  if(r.loadPart!=null){void fetchTape(cmd,r.loadPart);return false}
  if(r.saved&&!volatile) {
    try{localStorage.setItem(sessionKey,r.saved);lastSave=r.saved}
    catch(_){volatile=true;notify("无法写入本机，后续进度仅本次打开有效")}
  }
  const old=v?.screen;v=r.view;
  if(v.pause || old!==v.screen)stop();
  if(old!==v.screen){full=false;tab="";chosen="你";window.scrollTo(0,0)}
  if(!["state","zoom","offset"].includes(cmd.op))cursor=null;
  if(!volatile)notify("");
  if(v.tip && v.play?.alert!==v.tip && (!r.saved||cmd.op==="cancel"))notify(v.tip);
  return !!r.saved||!v.tip;
}
function go(op,fields={},auto=false){
  if(!auto)stop();
  const ok=read({op,...fields});
  if(v&&!frozen&&!fetching)render();
  return ok;
}
function pick(field,value){
  const patch={ [field]:value };
  if(!["date","rate","rival","hint","sampling"].includes(field))patch.date="";
  if(field==="basket")Object.assign(patch,{symbol:"",kind:"all",market:"all"});
  return go("config",{fields:patch});
}
function field(key,label,options,current=v.f?.[key],caption="",op="pick"){
  return `<div class="choice">${label?`<div class="label">${label}</div>`:""}<div class="chips">${options.map(([k,n])=>btn(op,esc(n),"chip"+(current===k?" on":""),k,false,`data-key="${key}" aria-pressed="${current===k}"`)).join("")}</div>${caption?`<div class="explain">${caption}</div>`:""}</div>`;
}
const menu=(id,label,text)=>`<div class="choice"><b>${label}</b>${btn("panel","<strong>"+esc(text)+"</strong>"+icon("right",16),"choose",id)}</div>`;
const filterName=f=>f.basket.length===0?"随机标的":f.basket.length===1?f.basket[0]:"自选 "+f.basket.length+" 只";
const toggle=(on,caption)=>btn("toggle","<i></i>","toggle"+(on?" on":""),"",false,`role="switch" aria-label="${caption}" aria-checked="${on}"`);
const help=()=>ic("panel","help","玩法说明","help");
const headerBack=()=>btn("home",icon("left")+"<span class='desktop'>训练大厅</span>","pill back","",false,'aria-label="回训练大厅"');
const playDays=[[1,"1 天"],[2,"2 天"],[3,"3 天"],[5,"5 天"]];
const sampling=[["recent","近期优先"],["equal","组内等权"]];
const levels=["#7461e9","#d95630","#13846f","#326ed8","#25799a","#cd790f","#ad6c13"];
function commodityStrip(f){
  const item=v.modes.find(x=>x.id==="goods");
  const active=f.mode==="goods"&&!f.basket.length;
  return `<section class="goods-strip" aria-label="商品专场">
    ${btn("goods",`<span class="drop">${icon("goods",23)}</span><span><b>商品专场</b><small>${active?item.count+" 题可选":"黄金 · 原油 · 白银等"}</small></span>${icon(active?"tick":"shuffle",16)}`,"goods-main"+(active?" selected":""),"all",false,`aria-pressed="${active}"`)}
    <div>${[["GLD","黄金"],["USO","原油"],["SLV","白银"]].map(([code,label])=>{
      const on=f.mode==="goods" && f.basket.length===1&&f.basket[0]===code;
      return btn("goods",label+"<small>"+code+"</small>","metal"+(on?" selected":""),code,false,`aria-pressed="${on}"`);
    }).join("")}</div></section>`;
}
const medalIcon={first:"flag",shield:"guard",unplug:"blind",limit:"aim",half:"half",weather:"break",globe:"globe",goods:"goods",calm:"calm",master:"mix",journey:"medal",all:"crown"};
function emblem(m){
  return `<span class="medallion ${m.tone}${m.earned?"":" locked-medal"}" aria-hidden="true"><i></i><span>${icon(medalIcon[m.id],24)}</span></span>`;
}
function achievements(){
  const s=v.summary;
  return `<div class="awardhead"><div class="between"><b>Lv. ${s.level}　${s.title}</b><span>${s.medalCount} / ${s.medalTotal} 枚</span></div>
      <div class="bar"><i style="width:${s.progress}%"></i></div>
      <div class="between"><small>${s.points} XP</small><small>再获 ${100-s.progress} XP · ${s.nextTitle}</small></div></div>
    <small>首次走完一题，成交或分三次观察就算通关。提前结束和同题重练不解锁勋章。${v.resume?"结束上局后可按勋章选关。":"按勋章选关后，还能确认带入金额。"}</small>
    <div class="medalgrid">${v.medals.map(m=>`<div class="medalcard${m.earned?" owned":""}">${emblem(m)}<b>${m.name}</b><small>${m.rule}</small>
      <span>${m.earned?"已解锁":m.progress+" / "+m.goal}</span>
      ${!m.earned&&!v.resume&&s.free?btn("challenge","按此选关"+icon("right",13),"quest-cta",m.id,false,`aria-label="按${m.name}选关"`):""}</div>`).join("")}</div>`;
}
function statement(){
  const s=v.summary;
  return `<div class="awardhead"><small>生涯总资产 · 虚拟积分</small><strong>${number(s.bank)}</strong>
    <div class="between"><span>局外可用 ${number(s.free)}</span><span>局内权益 ${number(s.inPlay)}</span></div></div>
    ${s.reserved?`<div class="invite">进行中 · 已带入 ${number(s.reserved)}，按当前价可取回 ${number(s.inPlay)}。继续上局不会重复扣除。</div>`:""}
    <small>初始 100,000 积分。开局带入，结算一次性取回局内全部权益。重练不入账，XP 只用于升级。没有真实充值或提现。</small>
    <h3>结算流水 · 最近 60 局</h3>
    <div class="book">${v.cashbook.map(x=>`<article><div class="between"><b>${esc(x.symbol)} · ${esc(x.name)}</b><b class="${color(x.diff)}">${pos(x.diff)+number(x.diff)}</b></div>
      <small>${x.date} 开局 · ${x.full?"走完":"提前结算"} · 成本 ${number(x.costs)}</small>
      <div class="between"><span>带入 ${number(x.stake)}</span><span>取回 ${number(x.credit)}</span></div>
      <small>生涯 ${number(x.before)} → ${number(x.after)}</small></article>`).join("")||'<p class="empty">结算第一局后，这里会留下收支记录。</p>'}</div>`;
}
function settlement(p,r){
  const x=r.receipt;
  if(!x)return '<div class="box tight muted">同题重练仅供复盘，不改变生涯积分、经验或勋章。</div>';
  return `<section class="box stack receipt"><div class="between"><h3>本局已结算</h3><b class="${color(x.diff)}">${pos(x.diff)+number(x.diff)} 积分</b></div>
    <div class="statistics">${stat("本局带入",number(x.stake))}${stat("结算取回",number(x.credit))}${stat("结算后总额",number(x.after))}</div>
    <small>局外 ${number(x.before-x.stake)} + 取回 ${number(x.credit)} · 成本已扣</small>
    ${r.levelUp?`<b class="promote">${icon("crown",17)} 恭喜升至 Lv. ${r.levelUp}</b>`:""}
    ${r.earned.length?`<div class="earnedrow"><b>本局解锁</b><div>${r.earned.map(m=>`<span>${emblem(m)}<b>${m.name}</b></span>`).join("")}</div></div>`:""}
    </section>`;
}
function practiceOnly(){return !v.fresh||!v.summary.free}
function stakePanel(){
  const s=v.summary,pr=practiceOnly(),f=v.f;
  const label=f.basket.length===1?v.symbols.find(z=>z.code===f.basket[0]).label:v.modes.find(m=>m.id===f.mode).name;
  return `<div class="between"><strong>${esc(label)}</strong><small>${f.days} 天 · 提示${f.hint?"开":"关"}</small></div>
  ${v.quest?`<div class="quest-label">${icon("medal",18)}${v.quest.name} · ${v.quest.rule}</div>`:""}
  ${pr?`<div class="invite">${s.free?"这些开局都已结算过":"可用积分为零"}，这次使用独立的 100,000 练习积分。不改变生涯、经验和勋章。</div>`:
    `<div class="stake-entry"><div class="between"><label for="amount">带入多少积分</label><small>可用 ${number(s.free)}</small></div>
       <input id="amount" type="text" maxlength="16" inputmode="decimal" autocomplete="off" value="${esc(fdata.amount)}">
       <div class="chips">${[[.1,"10%"],[.25,"25%"],[.5,"一半"],[1,"全部"]].map(([k,n])=>btn("stakeRatio",n,"chip",k)).join("")}</div></div>
       <div id="remainder" class="invite" aria-live="polite"></div>
       <small>仅使用虚拟积分。结算时取回全部局内资产，盈亏带到下一关。可随时回大厅续玩。</small>`}
  <div class="conditions">${esc(v.rivals.find(x=>x.id===f.rival).name)} 陪练 · 单边成本 ${f.rate===2?"0.14%":"0.07%"}<br>
    ${v.coarse===v.count?"本局为真实 5 分钟行情，不提供 1 分钟线。":v.coarse?"抽到 5 分钟行情时会标记，不能切到 1 分钟。":"本局可用 1 分钟线。"}${f.mode==="goods"?"基金价格可能偏离商品现货。":""}</div>`;
}
function stakePreview(){
  const status=$("#remainder");
  if(!status)return;
  const a=Number(fdata.amount),free=v.summary.free;
  const ok=/^\d+(\.\d{1,2})?$/.test(fdata.amount)&&a>0&&a<=free;
  status.textContent=ok?"开局后，局外还留 "+number(free-a)+" 积分":a>free?"超过可用积分，请减少带入金额":"请输入正数，最多两位小数";
  const button=$('[data-go="fund"]');
  button.disabled=!ok;button.textContent=ok?"带入 "+number(a)+" 开局":"确认带入";
  document.querySelectorAll('[data-go="stakeRatio"]').forEach(el=>el.classList.toggle("on",ok&&Math.round(free*Number(el.dataset.val)*100)===Math.round(a*100)));
}
function lobby(){
  const s=v.summary,f=v.f,b=v.resume;
  const bank=s.bank,ret=(bank-100000)/1000;
  const rival=v.rivals.find(x=>x.id===f.rival);
  const modes=v.modes.filter(m=>m.id!=="goods").map((m,i)=>btn("mode",`<div class="row"><span class="sign">${icon(m.id,23)}</span><h3>${m.name}</h3>${m.id===f.mode?'<span class="done">'+icon("tick",19)+'</span>':""}</div><small>${m.sub}</small><div class="fine">${m.count} 题 ${m.won?'<span class="earned">已通关 '+m.won+'</span>':""}<span style="margin-left:auto">${icon("right",15)}</span></div>`,"level"+(m.id===f.mode?" active":""),m.id,false,`style="--hue:${levels[i]}" aria-pressed="${m.id===f.mode}"`)).join("");
  return `<header class="head"><div class="brand">
    ${via?'<a class="icon" href="../index.html'+(query.get("from")==="coach"?'#/coach':'')+'" aria-label="返回小七投研">'+icon("left")+'</a>':'<span class="logo">'+icon("chart",24)+'</span>'}
    <h1>训练闯关</h1><em class="desktop">红了么 · 历史行情模拟</em></div>
    <div class="row">${btn("panel",icon("history",17)+"战绩","pill","history")}${help()}</div></header>
    <section class="hero"><div><div class="identity">${badge("LV. "+s.level)}${s.title}</div><div class="account-title muted">生涯总资产 · 虚拟积分</div><div class="total" id="total">${number(bank)}</div><div class="gain"><small>累计收益</small><b class="${color(ret)}">${pct(ret)}</b></div></div>
    <div class="mark">${trophy}</div><div class="career"><div class="between"><div class="row"><span class="big">${s.points}</span>XP</div><small>升级还差 ${100-s.progress} XP</small></div>
    <div class="bar"><i style="width:${s.progress}%"></i></div>
    <div class="numbers"><span><small>通关</small><b>${s.cleared}</b></span><span><small>胜场</small><b>${s.won}</b></span><span><small>重练</small><b>${s.practice}</b></span></div></div></section>
    <div class="metastrip">
      ${btn("panel",`<span class="metaicon">${icon("cash",21)}</span><span><b>积分账本</b><small>可用 ${number(s.free)}</small></span>${icon("right",16)}`,"metaentry","wallet")}
      ${btn("panel",`<span class="metaicon amber">${icon("medal",23)}</span><span><b>勋章墙　${s.medalCount}/${s.medalTotal}</b><small>${s.mission?"下一枚 · "+s.mission.name:"全部成就已解锁"}</small></span>${icon("right",16)}`,"metaentry","medals")}
    </div>
    ${v.quest?`<div class="quest-label">${icon("medal",19)}${v.quest.name} · ${v.quest.rule}</div>`:""}
    <div class="split lobby"><div>${group("选择关卡",`<small>${s.stocks} 个标的 · ${s.ever} 个开局</small>`)}<div class="levelgrid">${modes}</div>${commodityStrip(f)}
    <div class="foot desktop">只用已走出的 K 线生成提示 · 结算后查看标的、起止时间和买卖记录</div></div>
    <div class="right"><div class="between section"><h2>训练设置</h2>${btn("panel",icon("filter",17)+"自选筛选","row link","filter")}</div>
    <div class="box optionbox">
    ${b?`<div class="invite">已保存 · ${b.name}，${b.clock}，进度 ${b.pct}%<br><b>${b.practice?"重练资产 "+number(b.balance):"本局资产已计入上方估值"}</b> · 新设置下局生效</div>`:""}
    ${menu("picker","标的池",f.basket.length===1?v.symbols.find(x=>x.code===f.basket[0]).label:filterName(f)+" · 点此选 ETF 或个股")}
    ${field("days","训练长度",playDays)}
    ${field("sampling","抽题偏好",sampling)}
    <div class="pick"><b>${icon("mix",17)}同场陪练</b>${btn("panel",rival.name+icon("right",15),"","rival")}</div>
    <div class="pick"><b>${icon("bulb",17)}盘中提示</b>${toggle(f.hint,"盘中提示")}</div>
    <div class="startbar"><div class="between"><small>${esc(filterName(f))} · ${f.days} 天 ${esc(f.date)}</small><b class="${v.count?"muted":"rise"}">${v.count?"可选 "+v.count+" 题":"请放宽筛选"}</b></div>
    <div class="launch">${btn("panel",icon("filter",18)+"自选筛选","btn mobile","filter")}${btn(b?"resume":v.count?"start":"panel",icon(b?"play":"shuffle",18)+(b?"继续上局":v.count?(f.date||f.basket.length===1?"开始训练":"随机开局"):"调整条件"),"btn primary",v.count?"":"filter")}</div></div>
    </div><div class="foot">${v.fresh} 题未练 · 截至 ${v.summary.asof} · 近 90 天 ${v.latest} 题</div></div></div>`;
}

const periods=[[1,"1分"],[5,"5分"],[15,"15分"],[30,"30分"],[60,"1时"],[240,"4时"],[1440,"日线"]];
function plot(p,review=false){
  const g=p.guide;
  return `<div class="night${full?" full":""}" id="chart">
    <div class="frames">${periods.filter(([k])=>k>=p.stride).map(([k,n])=>btn("frame",n,k===p.frame?"selected":"",k,false,`aria-pressed="${p.frame===k}"`)).join("")}${ic("full",full?"mini":"full",full?"退出大图":"展开大图")}</div>
    <div class="ohlc" id="quotes"></div><div class="plot"><canvas id="candles" role="img" tabindex="0" aria-label="历史价格与成交量。拖动查看横纵坐标，方向键调整，Esc 取消。"></canvas></div>
    <div class="tools" id="tools"></div>
    ${g?`<div class="guide"><span class="fall">支撑 ${g.support==null?"暂无":q(g.support)}</span><span class="rise">压力 ${g.resistance==null?"暂无":q(g.resistance)}</span><span class="gold">MA5</span>${p.qty&&!review?'<b>持仓 '+p.qty+p.unit+'</b>':""}</div>`:""}
    ${full?(review?btn("full","回到复盘","btn wide"):'<div class="fullstep">'+steps(p)+'</div>'):""}
  </div>`;
}
function steps(p){
  if(!p.remaining)return btn("finish",p.practice?"结束重练与揭秘":"结算取回 "+number(p.nav)+" · 揭秘","btn primary wide");
  const ops=[[p.stride,p.closed?"开盘":p.stride+" 分"],[15,"15 分"],[60,"1 小时"],["day",p.closed?"次日收盘":"收盘"]];
  return `<div class="step">${ops.map(([k,n])=>btn("step",n,"",k)).join("")}${btn("panel",icon("dots"),"extra","jump",false,'aria-label="更多步长和播放"')}</div>`;
}
function controls(p){
  let inner="";
  if(p.order) {
    const o=p.order;
    inner=`<div class="between pending"><div class="order"><b>${o.side==="buy"?"买入":"卖出"} ${o.qty}${p.unit} · ${o.limit?q(o.limit):"下根开盘"}</b><small>截至 ${esc(o.until)}</small></div>${btn("cancel","撤单","pill")}</div>${btn("match","推进到委托结果","btn primary wide")}`;
  }else if(p.remaining){
    inner=`<div class="row">${btn("auto",icon(running?"pause":"play"),"btn auto","",false,`aria-label="${running?"暂停播放":"自动播放"}"`)}
      ${btn("panel",p.qty?"加仓":"买入","btn primary","buy",!p.canTrade)}
      ${btn("panel",p.locked>0&&!p.available?"次日可卖":"卖出","btn sell","sell",!p.canTrade||!p.available)}</div>`;
  }
  return `<div class="box tight controls">
    ${p.alert?`<div class="msg" role="status">${icon("bell",17)}<b>${esc(p.alert)}</b>${btn("dismiss",icon("close",17),"","",false,'aria-label="收起提醒"')}</div>`:""}
    ${p.auction&&p.remaining?'<small>已进入收盘集合竞价，下一步到收盘。</small>':""}
    ${steps(p)}${inner}</div>`;
}
function play(p){
  const s=p.obs,g=p.guide;
  return `<header class="head playhead"><div class="row">${headerBack()}<h1>${esc(p.title)}</h1></div>
    <div class="row right">${btn("hint",icon("bulb",17)+"提示"+(p.hint?"开":"关"),"pill"+(p.hint?" on":""),"",false,`aria-pressed="${p.hint}"`)}${btn("settle","结算","link")}</div></header>
    <div class="split playgrid"><div class="playchart">
    <div class="between tickerline"><div class="clock">${esc(p.when)}<small>${p.practice?"重练 · ":""}共 ${p.days} 日${p.stride===5?" · 5 分起":""}</small></div><div class="row"><small>${p.market}</small><b class="price">${q(p.price)}</b><b class="${color(p.change)}">标的 ${pct(p.change)}</b></div></div><div class="progress" aria-label="训练进度 ${p.pct}%"><i style="width:${p.pct}%"></i></div>
    ${plot(p)}</div>
    <aside class="playpanel">
    <div class="box tight between holdings"><div class="statistics flex">${stat("局内资产",number(p.nav))}${stat("本局收益",pct(p.ret),color(p.ret))}${stat("仓位",number(p.weight,1)+"%")}</div>${btn("panel",icon("cash",18)+"明细","log-btn","log")}</div>
    ${p.qty?`<div class="box tight between"><div class="statistics flex">${stat("持有 "+p.qty+p.unit,"均价 "+q(p.avg))}${stat("止损提醒",q(p.stop),"fall")}${stat("止盈提醒",q(p.goal),"rise")}</div>${btn("panel",icon("filter",18)+"调整","log-btn","levels",!p.remaining)}</div>`:""}
    ${controls(p)}
    ${s?`<div class="box tight advice stack">
    <div><div class="between"><h3>${icon("bulb",18)}${esc(s.trend)}</h3><small>当日均价 ${q(s.vwap)}</small></div>
    <p>${esc(s.guidance)}</p><small>${p.step} · 近 ${g.depth} 根收线 · ${esc(g.lowSource)} / ${esc(g.highSource)}</small>${s.extra?'<p class="extra-note">'+esc(s.extra)+'</p>':""}</div>
    <div class="lens">${esc(p.lens)}</div>
    <div class="between rival"><span>陪练 · ${p.rival}</span><b class="${color(p.rivalRet)}">${pct(p.rivalRet)}</b></div></div>`:'<div class="muted nohint">盲练中，已隐藏支撑压力、均线和陪练成绩。持仓提醒仍会暂停回放。</div>'}
    <div class="between muted details"><small>${p.rate===2?"双倍成本":"标准成本"} · ${p.practice?"重练不计分":"模拟交易"} · ${volatile?"本次有效":"自动保存"}</small>${btn("panel","规则","link","help")}</div></aside></div>`;
}
function curve(r){
  const a=r.series,d=a.flatMap(x=>x.slice(1)),lo=Math.min(...d),hi=Math.max(...d);
  const x=i=>2+496*(a[i][0]-a[0][0])/(a.at(-1)[0]-a[0][0]||1);
  const y=z=>hi===lo?49:92-84*(z-lo)/(hi-lo);
  const line=(i,col)=>`<polyline points="${a.map((r,k)=>x(k)+","+y(r[i])).join(" ")}" stroke="${col}" stroke-width="2.4" vector-effect="non-scaling-stroke" fill="none" stroke-linejoin="round"/>`;
  return `<svg class="series" viewBox="0 0 500 100" preserveAspectRatio="none" aria-label="本局资产对比曲线"><path d="M2 ${y(a[0][1])}H498" stroke="#ffffff52" stroke-dasharray="4 6"/>${line(2,"#8eb6ff")}${line(1,"#ffcd72")}</svg>`;
}
function events(log,p,review=false){
  if(!log?.length)return '<div class="empty">尚无成交或委托记录</div>';
  return log.slice().reverse().map(x=>{
    const name=({buy:"买",sell:"卖",risk:"提醒",levels:"调线",void:"撤销"})[x.side]||"记录";
    const content=`<span class="eventtag ${x.side==="buy"?"rise":x.side==="sell"?"fall":""}">${name}</span><div class="flex"><strong>${x.qty?x.qty+p.unit+" × "+q(x.price):esc(x.why)}</strong><small>${esc(x.when)} ${x.qty?" · 成本 "+number(x.fee):""}</small>${x.qty?'<small>'+esc(x.why)+'</small>':""}</div>${review?icon("right",16):""}`;
    return btn("event",content,"entry",x.t,!review);
  }).join("");
}
function review(p,r){
  const rival=r.people.find(x=>x.chosen), who=r.people.find(x=>x.name===chosen)||r.people.find(x=>x.me);
  const result=`<section class="box night recap stack">
    <div><div class="row"><h1 id="reveal">${esc(r.symbol)} · ${esc(r.company)}</h1></div><small id="dates">${p.market}当地时间 · ${esc(r.from)} → ${esc(r.to)}</small></div>
    <div><div class="row gainline"><span class="result ${color(r.diff)}">${pct(r.returnPct)}</span><span>${pos(r.diff)}${number(r.diff)}</span><b class="gold" style="margin-left:auto">${p.practice?"重练":"+"+r.points+" XP"}</b></div>
    <small>${r.seenEnd?"走完 "+p.days+" 日":"提前结束"} · 开局前十日 ${r.regime} ${pct(r.priorRet)} · ${r.hinted?"用过提示":"全程盲练"}</small></div>
    <div>${curve(r)}<div class="between"><b class="gold">你 ${number(r.end)}</b><b style="color:#a0c5ff">${p.rival} ${number(r.op)}</b></div></div>
    <div class="between"><small>最大回撤 ${number(-p.dd)}%</small><small>费用及滑点 ${number(p.fees+p.impact)}</small></div></section>`;
  const ranking=r.people.map((x,i)=>btn("who",`<span>${i+1}</span><b>${esc(x.name)}${x.chosen?" · 对手":""}</b><small>回撤 ${number(-x.dd,1)}%</small><strong class="${color(x.ret)}">${pct(x.ret)}</strong>`,x.name===who.name?"on":"",x.name)).join("");
  const marks=r.badges.map(k=>`<div class="row ${k.ok?'fall':'muted'}">${icon(k.ok?"tick":"circle",17)}${esc(k.text)}</div>`).join("");
  return `<header class="head"><div class="row">${headerBack()}<h1>本局揭秘</h1></div><div class="row">${btn("redo","同题重练","pill","",!r.canRedo)}${help()}</div></header>
    <div class="split reviewgrid"><div class="stack">${result}${settlement(p,r)}
    <section class="reviewplot" id="reviewplot"><div class="between section"><h2>逐笔复盘</h2><b class="muted">${esc(p.clock)} · ${q(p.chartPrice)}</b></div>
    ${plot(p,true)}<div class="between pad"><small>开局</small><input id="seek" aria-label="复盘进度" type="range" min="${p.first}" max="${p.at}" value="${p.viewAt}" ${p.at===p.first?"disabled":""}><small>结束</small></div></section></div>
    <aside class="stack"><section class="box stack"><div class="between"><h2>本局复盘</h2><b>${r.win?"领先陪练":r.op===r.end?"与陪练持平":"落后陪练"}</b></div>
    <div class="stack tipbox">${marks}</div><hr class="line"/>${r.cues.map(s=>'<p class="tipbox">'+esc(s)+'</p>').join("")}<small>生涯总资产 ${number(r.net)} · ${p.practice?"重练不改生涯资产":"已计入本局盈亏"}</small></section>
    <section class="box tight"><h2>同场排名</h2><p class="muted">点选队员查看记录，图上标记你的买卖。</p><div class="scoretable pad">${ranking}</div>
    <h3 class="pad">${esc(who.name)}的记录</h3>${who.rule?'<p class="muted">'+esc(who.rule)+'</p>':""}
    <div class="eventlist">${events(who.me?p.log:who.log,p,true)}</div></section>
    <div class="row">${btn("home","回大厅","btn flex")}${btn("redo","同题重练","btn primary flex","",!r.canRedo)}</div></aside></div>`;
}

function setupChart(){
  const canvas=$("#candles"),p=v.play,review=!!v.review;
  if(!canvas)return;
  const c=canvas.getContext("2d"), rows=p.rows,N=rows.length,zoom=[24,36,50,60,90,120],idx=zoom.indexOf(p.zoom);
  const up="#ff7360",down="#49dab1",gold="#ffcd76",mist="#9eb1cd",white="#eef5ff";
  const selected=()=>rows[cursor?.i??N-1], last=rows[N-1];
  const lines=[];
  const add=(v,label,color)=>{if(v>0)lines.push({v,label,color})};
  if(!p.offset){
    if(p.guide){add(p.guide.support,"支",down);add(p.guide.resistance,"压",up)}
    if(!review&&p.qty){add(p.stop,"损","#75caff");add(p.goal,"盈",gold)}
    if(!review&&p.order?.limit)add(p.order.limit,"单","#c5a4ff");
  }
  let w,h,top=16,left=11,bottom,right,dx,low,high,volume,volumeHi;
  const X=i=>left+(i+.5)*dx,Y=z=>top+(high-z)/(high-low)*(bottom-top);
  const line=(x,y,x2,y2,col,pattern=[])=>{
    c.strokeStyle=col;c.setLineDash(pattern);c.lineWidth=1;c.beginPath();c.moveTo(x,y);c.lineTo(x2,y2);c.stroke();c.setLineDash([]);
  };
  function text(s,x,y,col=mist,a="left",size=11,weight=500){
    c.fillStyle=col;c.font=weight+" "+size+"px -apple-system,BlinkMacSystemFont,system-ui,sans-serif";
    c.textAlign=a;c.textBaseline="middle";c.fillText(s,x,y);
  }
  function tag(str,x,y,width,fg,bg){
    c.fillStyle=bg;c.beginPath();
    if(c.roundRect)c.roundRect(x,y-9,width,18,4);else c.rect(x,y-9,width,18);
    c.fill();text(str,x+width/2,y+.5,fg,"center",11,670);
  }
  function toolbar(){
    const el=$("#tools");
    if(cursor){
      const action=p.canTrade&&!review?btn("point","按此限价","quote"):"";
      el.innerHTML=`<span class="quote">${esc(selected().label)} · 横线 ${q(cursor.value)}</span>${action}${ic("clear","close","退出读数")}`;
    }else{
      const prev=p.offset+N<p.total;
      el.innerHTML=`${p.offset?btn("offset","回到最新","quote",0):'<span>'+(hasTouch?"按住拖动看价":"点选或拖动看价")+'</span>'}
        ${ic("offset","left","往前看",p.offset+Math.ceil(N/2),!prev)}${ic("offset","right","往后看",Math.max(0,p.offset-Math.ceil(N/2)),!p.offset)}
        ${ic("zoom","less","缩小",zoom[idx+1],idx===zoom.length-1||p.zoom>=p.total)}${ic("zoom","more","放大",zoom[idx-1],idx<=0)}`;
    }
  }
  function draw(){
    const r=selected(),quotes=$("#quotes");
    quotes.innerHTML=["o","h","l","c"].map((k,i)=>"<span>"+"开高低收"[i]+' <b style="color:'+(k==="c"?(r.c>=r.o?up:down):white)+'">'+q(r[k])+"</b></span>").join("")+(r.partial?'<span class="gold forming">未收线</span>':"");
    c.clearRect(0,0,w,h);
    const yCur=Y(last.c),xy=cursor?Y(cursor.value):null;
    for(let i=0;i<5;i++){
      const z=high-(high-low)*i/4,y=Y(z);
      line(left,y,right,y,"#a6c1ed24");
      if(Math.abs(y-yCur)>16&&(xy===null||Math.abs(y-xy)>16))text(q(z),w-3,y,mist,"right");
    }
    let prior="";
    for(let i=0;i<N;i++){
      const bar=rows[i],col=bar.c>=bar.o?up:down,x=X(i),bw=Math.max(1,dx*.68);
      const date=bar.label.split(" ")[0];
      if(prior&&date!==prior&&p.frame!==1440)line(x-dx*.5,top,x-dx*.5,volume,"#c5d5f140",[2,5]);
      prior=date;
      line(x,Y(bar.h),x,Y(bar.l),col);
      c.fillStyle=col;c.fillRect(x-bw/2,Math.min(Y(bar.o),Y(bar.c)),bw,Math.max(1,Math.abs(Y(bar.o)-Y(bar.c))));
      c.globalAlpha=.68;c.fillRect(x-bw/2,volume-bar.v/volumeHi, bw,Math.max(.6,bar.v/volumeHi));c.globalAlpha=1;
    }
    c.save();c.beginPath();c.rect(left,top,right-left,bottom-top);c.clip();
    c.beginPath();c.strokeStyle=gold;c.lineWidth=1.35;let prev=false;
    rows.forEach((r,i)=>{if(r.ma==null){prev=false;return}if(prev)c.lineTo(X(i),Y(r.ma));else c.moveTo(X(i),Y(r.ma));prev=true});
    c.stroke();c.restore();
    const occupied=[];
    for(const l of lines){
      if(l.v<low || l.v>high)continue;
      const y=Y(l.v);line(left,y,right,y,l.color+"af",[4,4]);
      let x=0;while(occupied.some(k=>Math.abs(k.y-y)<19&&k.x===x))x+=18;
      tag(l.label,x,y,17,l.color,"#08152bef");occupied.push({x,y});
    }
    rows.forEach((r,i)=>{if(!r.mark)return;
      const buy=r.mark==="买",y=buy?Math.min(bottom+5,Y(r.l)+12):Math.max(10,Y(r.h)-12);
      tag(r.mark,X(i)-8,y,17,"#101c30",buy?up:r.mark==="卖"?down:gold);
    });
    const col=last.c>=last.o?up:down;
    line(left,yCur,right,yCur,col+"ba",[3,3]);
    if(xy===null||Math.abs(yCur-xy)>18)tag(q(last.c),right+1,yCur,w-right-1,"#112039",col);
    text("成交量",w-3,volume-12,mist,"right");
    text(rows[0].label,3,h-9);text(last.label,right,h-9,mist,"right");
    if(cursor){
      const x=X(cursor.i);
      line(x,top,x,volume,gold,[4,3]);line(left,xy,right,xy,gold,[4,3]);
      tag(q(cursor.value),right+1,xy,w-right-1,"#112039",gold);
      c.beginPath();c.arc(x,xy,3.6,0,Math.PI*2);c.fillStyle=gold;c.fill();
    }
  }
  function size(){
    if(!canvas.isConnected)return;
    w=canvas.clientWidth;h=canvas.clientHeight;
    if(w<100||h<100)return;
    const dpr=Math.min(3,devicePixelRatio||1);
    canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);c.setTransform(dpr,0,0,dpr,0,0);
    right=w-(p.digits===3||last.c>999?58:52);bottom=h*.77-10;
    volume=h-26;volumeHi=Math.max(1,...rows.map(b=>b.v))/Math.max(8,volume-bottom-17);
    dx=(right-left)/N;
    const hi=Math.max(...rows.map(r=>r.h)),lo=Math.min(...rows.map(r=>r.l));
    const diff=Math.max(hi-lo,lo*.001,Math.pow(10,-p.digits)*4);
    const near=lines.map(l=>l.v).filter(z=>z>=lo-diff*.42&&z<=hi+diff*.42);
    low=Math.max(0,Math.min(lo,...near)-diff*.06);high=Math.max(hi,...near)+diff*.06;
    if(cursor)cursor.i=Math.min(N-1,cursor.i);
    toolbar();draw();
  }
  function set(i,y){
    stop();const auto=$(".auto");if(auto){auto.innerHTML=icon("play");auto.setAttribute("aria-label","自动播放")}
    const z=Math.max(low,Math.min(high,y));
    cursor={i:Math.max(0,Math.min(N-1,i)),value:Number(z.toFixed(p.digits))};
    toolbar();draw();
  }
  function drag(e){
    const r=canvas.getBoundingClientRect(),i=Math.floor((e.clientX-r.left-left)/dx);
    set(i,high-(e.clientY-r.top-top)/(bottom-top)*(high-low));
  }
  let pointer=-1;
  canvas.onpointerdown=e=>{if(e.isPrimary){pointer=e.pointerId;canvas.setPointerCapture(pointer);drag(e)}};
  canvas.onpointermove=e=>{if(e.pointerId===pointer)drag(e)};
  canvas.onpointercancel=canvas.onpointerup=()=>{pointer=-1};
  canvas.onkeydown=e=>{
    if(!["ArrowRight","ArrowLeft","ArrowUp","ArrowDown"].includes(e.key))return;e.preventDefault();
    const inc=10**(-p.digits);
    set((cursor?.i??N-1)+(e.key==="ArrowRight"?1:e.key==="ArrowLeft"?-1:0),(cursor?.value??last.c)+(e.key==="ArrowUp"?inc:e.key==="ArrowDown"?-inc:0));
  };
  size();watch=new ResizeObserver(size);watch.observe(canvas);
}

const titles={stake:"本局带入",medals:"勋章墙",wallet:"积分账本",filter:"自选与筛选",picker:"我的标的池",date:"选择开局日期",rival:"选择陪练",history:"我的战绩",help:"怎么玩",jump:"推进与播放",settle:"提前结算",log:"资产与委托",buy:"模拟买入",sell:"模拟卖出",levels:"调整提醒线",point:"按横线价格挂单"};
let previous="",speed=5;
function filters(f){
  const picks=`<div class="chips">${["SOXL","TQQQ","sh588710","SPY","GLD","USO"].map(code=>btn("symbol",code.replace("sh",""),"chip"+(f.basket.includes(code)?" on":""),code)).join("")}</div>`;
  return menu("picker","我的标的池",f.basket.length?f.basket.join("、"):"全部标的 · 可多选")+picks+
    field("kind","品种",[["all","全部"],["etf","ETF"],["stock","个股"]])+
    field("market","市场",[["all","不限"],["CN","A 股"],["US","美股"]])+
    field("regime","开局前 10 日",[["all","均衡"],["down","偏弱"],["range","震荡"],["up","偏强"]])+
    field("sampling","抽题偏好",sampling)+
    field("days","每局长度",playDays,f.days,"A 股至少两天，一天局只抽美股。")+
    menu("date","起始交易日",f.date||"随机日期")+
    field("vol","近 10 日平均振幅",[["all","不限"],["calm","低于 3%"],["fast","至少 3%"]])+
    field("gap","开盘缺口",[["all","不限"],["down","低开"],["flat","平开"],["up","高开"]],f.gap,"高开或低开以相对前收价 ±1% 为界。")+
    field("rate","交易成本",[[1,"标准"],[2,"双倍压力"]])+
    `<div class="invite">偏弱 ${v.mixes[2]} · 震荡 ${v.mixes[1]} · 偏强 ${v.mixes[0]} · 近 90 天 ${v.latest}</div><small>${v.count?"按开局前走势分组。重复开局可重练，不再累计得分。":"没有匹配的开局。放宽条件，或切到随机盲盒。"}</small>`;
}
function pickList(){
  const f=v.f;
  const group=x=>f.basket.includes(x.code)?0:x.goods?1:x.etf?2:3;
  const a=v.symbols.filter(x=>x.label.toLowerCase().includes(look.trim().toLowerCase())).sort((a,b)=>group(a)-group(b));
  return a.map(x=>{
    const yes=f.basket.includes(x.code);
    return btn("symbol",`<span class="flex">${esc(x.label)}</span><small>${x.market==="CN"?"A 股":"美股"}${x.goods?" · 商品":x.etf?" · ETF":""}</small>${icon(yes?"tick":"circle",18)}`,"pickrow"+(yes?" on":""),x.code,false,`aria-pressed="${yes}"`);
  }).join("")||'<p class="empty">题库里没有匹配的标的</p>';
}
function history(){
  const s=v.summary;
  return `<div class="statistics">${stat("已结算",s.completed+" 局")}${stat("重练",s.practice+" 局")}${stat("结算间回撤",number(-s.worst)+"%")}</div><small>最近 40 局保留逐笔回放。重练可比较结果，不改变生涯积分和经验。</small><div>${v.history.map(x=>btn("history",`<div class="flex"><strong>${esc(x.name)} · ${esc(x.symbol)}</strong><small>${esc(x.date)} · ${x.mode}${x.practice?" · 重练":x.full?"":" · 提前结束"}</small></div><div><strong class="${color(x.pct)}">${pct(x.pct)}</strong><small>+${x.points} XP</small></div>${icon("right",16)}`,"entry",x.index)).join("")||'<p class="empty">完成第一局后，这里可以逐笔复盘。</p>'}</div>`;
}
function guide(){
  const until=v.summary.asof;
  return section("先选一关，再决定要不要提示","题库最后交易日 "+until+"。选一只可指定标的，选多只则隐藏名称随机抽取。美股按纽约时间，A 股按北京时间。历史片段可能重叠。商品关使用基金自身行情，可能与现货走势不同。5 分钟关卡不拆成 1 分钟。")+
    section("想多练震荡和下跌","默认在开局前 10 日偏强、震荡、偏弱三组间抽题，涨跌 2% 为界。有其他组时尽量避免同组连续三次。近期优先按题库末日计算，90 天内权重 4，91 至 365 天为 2，更早为 1。分组只看过去，不能保证之后的涨跌比例。")+
    section("怎么读图","切周期只切视角，价格按行情推进。未收线只显示已经走出的部分。拖动十字线读时间与价格，可按横线设限价。支撑、压力优先取最近已确认的相邻转折，缺少转折则看近 20 根完整 K 线边界。没有依据时留空。高低点方向看相邻两段 15 分钟。")+
    section("如何推进","选 1 分、15 分、1 小时或收盘，也可自动播放。买卖从下一行情节点开始撮合。成交、到价或订单到期会停下。跳到结尾依然会暂停。收盘后下单延至下一交易日开盘。午休和隔夜无模拟报价。")+
    section("什么时候会买不到","限价要穿过才算，单碰报价不成交，最多等 15 个有效分钟且不跨该交易日收盘。最多取该根基础 K 线成交量的 10%，部分成交后撤销余量。A 股按整手与次日解锁模拟，封死涨跌停或收盘竞价可能不成交。没有真实排队数据。")+
    section("提醒由你执行","首笔成交按下单时已知的近 15 分钟低点下移半个基础 K 线平均振幅，至少一个报价档。目标用两倍初始价差。加仓保留原线。每条线首次触及暂停，改线后重新提醒。同一根 K 线内的先后未知。提醒只在训练内出现，不会自动卖出。")+
    section("总资产、仓位、收益","生涯从 10 万虚拟积分起步，开局扣除带入额，结束时按局内权益取回。总资产 = 局外可用 + 局内现金 + 持仓市值。收益比较开局前后的总资产，仓位是市值占比。每次成交收取 0.05% 模拟费用和 0.02% 滑点。两地共用模拟单位，不做汇率换算。结算按可见收价估值，不预扣未来卖出费用。")+
    section("经验和陪练","走完一局且成交或分三步观察，加 10 XP。满足该条件后，全局回撤不超过 3%、领先指定陪练各加 10 XP。每 100 XP 升级。提前结算会计盈亏，不加经验。相同标的和开局日期只计一次。六位陪练使用固定规则，与真实人物无关。")+
    (shelf?(section("行情与离线","每局只取用一小段历史数据，成功载入后保存在当前浏览器。离线重开请先从小七投研首页进入一次，并保留网站数据。")+
    btn("offline",shelf.complete?"完整行情已保存":"保存全部行情 · 约 15 MB","btn wide","",shelf.complete)):"")+
    section("保存和边界","记录只保存在本机当前浏览器，与 App、旧练习、其他账户互相独立。清理网站数据可能丢失存档。历史练习不连接券商，不用于实盘信号。");
}
const inputNum=(k,label,y,p)=>`<div class="between num-input"><b>${label}</b><div class="row">${btn("bump",icon("minus",17),"icon",-1,false,`data-key="${k}" aria-label="${label}减一档"`)}<input id="${k}" type="number" aria-label="${label}" step="${10**-p.digits}" min="${10**-p.digits}" max="999999" value="${esc(y)}" inputmode="decimal">${btn("bump",icon("plus",17),"icon",1,false,`data-key="${k}" aria-label="${label}加一档"`)}</div></div>`;
function ticket(p){
  const buy=tab==="buy";
  if(tab==="levels")return `<small>现价 ${q(p.price)} · 成本 ${q(p.avg)} · 只提醒，不自动卖</small>${inputNum("stop","止损",fdata.stop,p)}${inputNum("goal","止盈",fdata.goal,p)}
    <div id="preview"></div><small>以上只估算剩余持仓，已扣模拟卖出成本。跳空、封板或流动性不足会造成差异。</small>`;
  return `<div class="between"><b>${esc(p.title)}</b><strong>${q(p.price)}</strong></div><small>${buy?"可用 "+number(p.cash):"可卖 "+p.available+p.unit} · 每手 ${p.lot}${p.unit} · ${p.rate===1?"标准成本":"双倍成本"}</small>`+
    field("kind","",[[0,p.closed?"次日开盘":"下根开盘"],[1,"挂限价"]],fdata.kind,"","option")+
    (fdata.kind?inputNum("limit","限价",fdata.limit,p):"")+
    field("ratio",buy?"使用可用现金":"卖出可用持仓",[[.25,"1/4"],[.5,"一半"],[1,"全部"]],fdata.ratio,"","option")+
    `<div id="preview"></div><small>${fdata.kind?"穿过限价才尝试成交，最多 15 分钟，当天有效。":"按下一根基础 K 线开价撮合，跳空可能改变数量或无法成交。"}部分成交后撤销余量。${p.market==="A 股"?"当日买入次日才能卖。":""}</small>
    ${buy?'<small>'+(p.qty?"加仓保留原有止损止盈线。":(p.hint?"按现价预览 · 止损 "+q(p.suggestion.stop)+" · 止盈 "+q(p.suggestion.goal)+"。":"")+"成交后按均价设置，只提醒，不自动卖。")+'</small>':""}`;
}
function preview(){
  if(tab==="stake"){stakePreview();return}
  const node=$("#preview");if(!node)return;
  const p=v.play,c=.0007*p.rate,limit=Number(fdata.limit),ok=y=>Number.isFinite(y)&&y>0&&y<1e6;
  let valid=false;
  if(tab==="levels"){
    const s=Number(fdata.stop),g=Number(fdata.goal),net=z=>Math.round((z*(1-c)-p.avg)*p.qty*100)/100;
    valid=ok(s)&&ok(g)&&s<p.price&&g>p.price;
    node.innerHTML=valid?`<div class="statistics two">${stat("止损价卖完约",number(net(s)),color(net(s)))}${stat("止盈价卖完约",number(net(g)),color(net(g)))}</div>`:'<small class="rise">止损要低于现价，止盈要高于现价。</small>';
  }else{
    const buy=tab==="buy",z=fdata.kind?Number(limit.toFixed(p.digits)):p.price;
    const amount=Math.floor((buy?p.cash/(z*(1+c)):p.available)*fdata.ratio/p.lot)*p.lot;
    valid=ok(z)&&amount>0;
    node.innerHTML=valid?`<div class="summarybox statistics two">${stat("预计"+(buy?"买入":"卖出"),amount+p.unit)}${stat("预估成本",number(z*amount*c))}</div>`:`<p class="rise">${ok(z)?"不足一手，请调整比例。":"请输入有效价格。"}</p>`;
  }
  $('[data-go="submit"]').disabled=!valid;
}
function content(){
  const p=v.play,f=v.f;
  switch(tab){
    case "stake":return stakePanel();
    case "medals":return achievements();
    case "wallet":return statement();
    case "filter":return filters(f);
    case "picker":return `<div class="entry-field">${icon("search")}<input aria-label="搜索标的" id="search" type="search" placeholder="代码或名称，可多选" value="${esc(look)}"></div><div class="between"><small>已选 ${f.basket.length} 只 · 不选则不限</small>${btn("clearbasket","清空选择","link")}</div><div id="picks">${pickList()}</div>`;
    case "date":return ["",...v.dates].map(s=>btn("date",esc(s||"随机日期")+icon(s===f.date?"tick":"circle"),"pickrow"+(s===f.date?" on":""),s)).join("")+(v.dates.length?"":"<small>调整关卡和筛选条件后再选日期。</small>");
    case "rival":return "<small>六种规则同时跑。选一位对比成绩，开提示可看它在等什么。</small>"+v.rivals.map(x=>btn("rival",`<div class="between"><h3>${x.name}</h3>${x.id===f.rival?icon("tick"):""}</div><p>${esc(x.rule)}</p>`,"role"+(f.rival===x.id?" on":""),x.id)).join("");
    case "history":return history();
    case "help":return guide();
    case "settle":return `<p>本局还没走完。现在结束，${p.practice?"重练不改生涯资产":"会按当前价格计入盈亏，且本题不再计分"}。挂单撤销，持仓按当前收价估值。</p><div class="statistics two">${stat("当前资产",number(p.nav))}${stat("本局收益",pct(p.ret),color(p.ret))}</div>`;
    case "log":return `<div class="invite">${p.practice?"独立重练，不改变生涯资产":"生涯共 "+number(v.summary.bank)+" · 局外可用 "+number(v.summary.free)}</div><div class="statistics two">${stat("开局本金",number(p.start))}${stat("当前资产",number(p.nav))}${stat("可用现金",number(p.cash))}${stat("持仓市值",number(p.marketValue))}</div><div class="statistics">${stat("本局收益率",pct(p.ret),color(p.ret))}${stat("仓位占比",number(p.weight)+"%")}${stat("最大回撤",number(-p.dd)+"%")}</div><b>已实现 ${number(p.realized)} · 浮动 ${number(p.diff-p.realized)}</b><small>费用 ${number(p.fees)} · 滑点折价 ${number(p.impact)}</small><p class="muted">本局收益率 = (现金 + 当前市值 − 开局本金) ÷ 开局本金。仓位仅表示买了多少。</p><hr class="line"/><div><h3>委托与成交</h3>${events(p.log,p)}</div>`;
    case "jump":return field("speed","自动播放每步",[[1,"1 分"],[5,"5 分"],[15,"15 分"],[60,"1 小时"]].filter(([k])=>k>=p.stride),speed,"成交、到价、收盘或切出页面时暂停。","speed")+
      btn("auto",icon("play")+"开始播放","btn primary wide")+
      btn("step","下一根 "+p.step,"btn wide","frame")+btn("step","次日开盘后 15 分","btn wide","dayOpen",p.day===p.days)+btn("step","前进至结尾，成交或到价暂停","btn wide","end");
    case "point":return `<p>横线价格 <b>${q(cursor.value)}</b>，当前价格 <b>${q(p.price)}</b>。按横线价格填写，确认后从下一行情节点尝试撮合。</p><div class="row">${btn("atprice","限价买入","btn primary flex","buy",!p.canTrade)}${btn("atprice","限价卖出","btn sell flex","sell",!p.canTrade||!p.available)}</div>`;
    default:return ticket(p);
  }
}
function foot(){
  if(tab==="stake")return btn("fund",practiceOnly()?"开始独立重练":"确认带入","btn primary wide");
  if(tab==="filter")return btn("reset","重置","btn")+btn("close","选好 · "+v.count+" 个开局","btn primary");
  if(tab==="picker"||tab==="date")return btn("close","完成选择","btn primary");
  if(tab==="settle")return btn("close","继续训练","btn")+btn("finish",v.play.practice?"结束重练":"取回 "+number(v.play.nav),"btn primary");
  if(tab==="buy"||tab==="sell"||tab==="levels")return btn("submit",tab==="buy"?"确认模拟买入":tab==="sell"?"确认模拟卖出":"保存两条提醒线","btn wide "+(tab==="sell"?"sell":"primary"));
  return "";
}

function show(tabName,manualQuote){
  notify("");
  if(!tab)restoreButton=document.activeElement?.closest("button");
  previous=tab;tab=tabName;look="";
  if(tab==="stake")fdata={amount:String(v.summary.suggested)};
  const p=v.play;
  if(["buy","sell","levels"].includes(tab))fdata={kind:manualQuote?1:0,limit:q(manualQuote||p.price),stop:q(p.stop),goal:q(p.goal),ratio:tab==="sell"&&p.available<2*p.lot?1:.5};
  stop();drawPane(true);
}
function close(){
  const parent=["picker","date"].includes(tab)&&previous==="filter";
  tab=parent?"filter":"";previous="";drawPane(true);
  if(!tab&&restoreButton?.isConnected)restoreButton.focus({preventScroll:true});
}
function drawPane(reset=false){
  main.inert=!!tab;document.body.classList.toggle("locked",!!tab||full);
  if(!tab){layer.innerHTML="";return}
  const top=reset?0:($(".sheetbody")?.scrollTop||0);
  const end=foot();
  layer.innerHTML=`<div class="shade"><section class="sheet" role="dialog" aria-labelledby="dialog-title" aria-modal="true">
    <div class="between handle"><h2 id="dialog-title">${titles[tab]}</h2>${ic("close","close","关闭面板")}</div>
    <div class="sheetbody">${content()}</div>${end?'<div class="sheetfoot">'+end+'</div>':""}</section></div>`;
  $(".sheetbody").scrollTop=top;preview();
  if(reset)$(".handle button").focus({preventScroll:true});
}
function render(){
  if(frozen)return;
  watch?.disconnect();watch=null;
  const s=v.screen;
  if(v.play&&speed<v.play.stride)speed=v.play.stride;
  main.dataset.page=s;
  main.innerHTML=(volatile?'<div class="invite">本机保存不可用，本次训练仅在当前页面有效。</div>':"")+
    (s==="home"?lobby():s==="review"?review(v.play,v.review):play(v.play));
  setupChart();drawPane();
}
function tick(){
  if(!running||tab||v.screen!=="play"||document.hidden){stop();if(!frozen)render();return}
  go("advance",{step:speed,automatic:true},true);
  if(running)timer=setTimeout(tick,860);
}
function schedule(){
  tab="";
  if(running)stop();else {running=1;timer=setTimeout(tick,860)}
  render();
}
function menuClick(e){
  if(e.target.classList.contains("shade")){close();return}
  const el=e.target.closest("button[data-go]");if(!el||el.disabled)return;
  const {go:op,val:x,key}=el.dataset,p=v?.play;
  if(op==="abort"&&fetching){stopFetch();if(!v)block("已取消加载，记录仍保留。");return}
  if(fetching)return;
  if(op==="reload"){location.reload();return}
  if(frozen)return;
  if(op!=="auto"&&running){stop();const a=$(".auto");if(a){a.innerHTML=icon("play");a.setAttribute("aria-label","自动播放")}}
  switch(op){
    case "offline":void fetchTape(null);break;
    case "panel":show(x);break;
    case "challenge":
      if(read({op:"challenge",id:x})){tab="";render();show("stake")}
      break;
    case "goods":
      go("config",{reset:true,fields:{mode:"goods",basket:x==="all"?[]:[x],days:[1,2,3,5].includes(v.f.days)?v.f.days:2}});
      if(!v.count)go("config",{fields:{days:2}});
      break;
    case "stakeRatio":{
      fdata.amount=String(Math.max(.01,Math.round(v.summary.free*Number(x)*100)/100));
      $("#amount").value=fdata.amount;stakePreview();break;
    }
    case "start":show("stake");break;
    case "fund":go("start",practiceOnly()?{}:{amount:Number(fdata.amount)});break;
    case "close":close();break;
    case "reset":go("config",{reset:true});break;
    case "mode":
      if(!v.modes.find(a=>a.id===x).count){
        go("config",{reset:true,fields:{mode:x}});notify("已切换关卡，冲突的筛选已清除");
      }else pick("mode",x);
      break;
    case "toggle":pick("hint",!v.f.hint);break;
    case "pick":pick(key,["days","rate"].includes(key)?+x:x);break;
    case "symbol":{
      const arr=v.f.basket;
      pick("basket",arr.includes(x)?arr.filter(a=>a!==x):arr.concat(x));break;
    }
    case "clearbasket":pick("basket",[]);break;
    case "date":case "rival":pick(op,x);close();break;
    case "history":go("history",{index:+x});break;
    case "hint":case "resume":case "home":case "redo":case "finish":case "dismiss":case "cancel":go(op);break;
    case "settle":if(p.remaining)show("settle");else go("finish");break;
    case "match":go("advance",{step:p.order?.limit?15:p.stride});break;
    case "step":tab="";go("advance",{step:/^\d+$/.test(x)?Number(x):x});break;
    case "full":full=!full;cursor=null;render();break;
    case "frame":case "offset":case "zoom":cursor=null;go(op,{value:+x});break;
    case "clear":cursor=null;render();break;
    case "point":show("point");break;
    case "atprice":show(x,cursor.value);break;
    case "option":fdata[key]=+x;drawPane();break;
    case "bump":{
      const old=Number(fdata[key])||p.price;
      fdata[key]=q(Math.max(10**-p.digits,old+(+x)*10**-p.digits));
      $("#"+key).value=fdata[key];preview();break;
    }
    case "submit":{
      const cmd=tab==="levels"?{op:"levels",stop:+fdata.stop,goal:+fdata.goal}:
        {op:"order",side:tab,frac:fdata.ratio,limit:fdata.kind?+fdata.limit:0};
      if(read(cmd)){tab="";full=false}
      render();break;
    }
    case "speed":speed=+x;drawPane();break;
    case "auto":schedule();break;
    case "who":chosen=x;render();break;
    case "event":
      if(read({op:"frame",value:p.stride})){go("seek",{at:+x});$("#reviewplot")?.scrollIntoView({block:"start"})}
      break;
  }
}
document.addEventListener("click",menuClick);
document.addEventListener("input",e=>{
  const k=e.target.id;
  if(k==="amount"){fdata.amount=e.target.value.trim();stakePreview()}
  else if(k==="search"){look=e.target.value;$("#picks").innerHTML=pickList()}
  else if(["stop","goal","limit"].includes(k)){fdata[k]=e.target.value;preview()}
});
document.addEventListener("change",e=>{if(e.target.id==="seek")go("seek",{at:Number(e.target.value)})});
document.addEventListener("keydown",e=>{
  if(frozen)return;
  if(fetching){if(e.key==="Escape")fetching.box.querySelector("button").click();return}
  if(!v)return;
  if(e.key==="Escape"){
    if(tab)close();else if(full){full=false;render()}else if(cursor){cursor=null;render()}else if(running){stop();render()}
    return;
  }
  if(tab&&e.key==="Tab"){
    const items=[...layer.querySelectorAll('button:not([disabled]),input:not([disabled])')];
    const i=items.indexOf(document.activeElement);
    if(i===-1||(!e.shiftKey&&i===items.length-1)||(e.shiftKey&&i===0)){
      e.preventDefault();items[e.shiftKey?items.length-1:0]?.focus();
    }
  }else if(!tab&&v.screen==="play"&&!e.repeat&&e.code==="Space"&&v.play.remaining&&!e.target.closest("button,input")){
    e.preventDefault();schedule();
  }
});
document.addEventListener("visibilitychange",()=>{if(document.hidden&&running){stop();render()}});
window.addEventListener("pagehide",stop);
window.addEventListener("pageshow",e=>{if(e.persisted&&!frozen)go("state")});
window.addEventListener("storage",e=>{if(!volatile&&(e.key===sessionKey||e.key===null)&&e.newValue!==lastSave)block("另一页的记录已更新。重新打开即可载入刚保存的进度。")});
try{
  if(typeof ArenaPack==="undefined"||typeof ArenaCore==="undefined")throw new Error("本地题库未载入。请使用完整的离线版，或将页面和配套题库放在一起。");
  sessionKey="xq-arena-career-v1-"+ArenaCore.storageTag(ArenaPack);
  try{lastSave=localStorage.getItem(sessionKey)||""}catch(_){volatile=true}
  game=ArenaCore.create(ArenaPack,lastSave,Math.random,shelf?.catalog);
  go("state");
}catch(e){block(e instanceof SyntaxError?"存档内容无法识别，未覆盖旧档。":e.message)}
})();
