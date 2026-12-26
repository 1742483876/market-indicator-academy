/* 个股练习 · 页面状态与本地复盘，快照和笔记仅保存在用户的浏览器。 */
(function(){
"use strict";
const C=window.CoachCore;if(!C)return;
const KEY="xq-coach-v1", rules=C.RULES;
const code=s=>s.slice(2).split(".")[0], ex=s=>s.startsWith("us")?"美股":"A 股";
const $=s=>root?.querySelector(s), esc=x=>String(x??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[c]);
const fmt=x=>x==null?"—":x.toFixed(x<10?3:2),pct=x=>x==null?"—":(x>0?"+":"")+(x*100).toFixed(2)+"%";
const color=x=>x>0?"rise":x<0?"fall":"";
const side=x=>({buy:"买入",add:"加仓",half:"减半",sell:"卖出",skip:"放弃",wait:"等待"})[x];
const ruleName=id=>rules.find(r=>r[0]===id)?.[1]||"日线";
const valid=s=>/^(?:sh6\d{5}|sz[03]\d{5}|us[A-Z0-9-]{1,7}\.(?:OQ|N|AM))$/.test(s);
const action=(key,title,cls="",val="",disabled=false)=>`<button type="button" data-do="${key}" data-v="${esc(val)}" class="${cls}" ${disabled?"disabled":""}>${esc(title)}</button>`;
const metric=(name,n,cls="")=>`<div><small>${name}</small><strong class="${cls}">${n}</strong></div>`;
const figure=(name,x)=>metric(name,pct(x),color(x));
const pick=(xs,selected)=>xs.map(([v,t])=>`<option value="${v}" ${v==selected?"selected":""}>${esc(t)}</option>`).join("");
let root=null,serial=0,library,examples,session,comparison,lookup,query="",draft={},warn="",hist=[],active=null,review=null;
let state;
const newState=()=>({view:"study",frame:"1d",chart:null,rule:"strict",span:250,length:40,market:"any",date:"",cursor:null,zoom:75,hint:false,ma:false,levels:true,expanded:false});
function save(){
 try{localStorage.setItem(KEY,JSON.stringify({active,hist}))}
 catch(_){warn="本机存储空间不足或已禁用。当前进度仅在这个页面保留。"}
}
function restore(){
 try{
  const parsed=JSON.parse(localStorage.getItem(KEY)||"{}");
  hist=Array.isArray(parsed.hist)?parsed.hist.filter(x=>x&&valid(x.sym)&&x.round?.decisions).slice(0,20):[];
  active=parsed.active&&valid(parsed.active.sym)&&parsed.active.round?.decisions?parsed.active:null;
 }catch(_){warn="本机记录暂时无法读取。"}
}
async function read(file){
 const r=await fetch(file+(file==="coach-hours.json"?"?v=20261216r1":"?v=20261215l1"));if(!r.ok)throw Error("资料暂未载入，请联网后重试");
 return r.json();
}
async function pool(){
 if(!examples)examples=(await read("coach-bars.json")).examples;
 return examples;
}
const frames=[["15m","15 分"],["1h","1H"],["4h","4H"],["1d","1D"]];
const frameName=f=>frames.find(([id])=>id===f)?.[1]||"1D";
const unit=f=>!f||f==="1d"?"日":"根";
const amount=x=>x==null?"—":x.toLocaleString("zh-CN",{minimumFractionDigits:2,maximumFractionDigits:2});
const signed=x=>(x>0?"+":"")+amount(x);
const netR=r=>r==null?"—":r<2-1e-9&&r>=1.995?"&lt;2.00R":r.toFixed(2)+"R";
const riskBox=lines=>lines?.length?`<div class="sc-risk" role="alert">${icon("warn",16)}<span>${lines.map(esc).join("<br>")}</span></div>`:"";
function selector(active,first="15m",key="frame"){
 const choices=frames.slice(Math.max(0,C.FRAMES.indexOf(first)));
 return choices.length<2?"":`<div class="sc-frames" role="group" aria-label="${key==="frame"?"分析与练习周期":"切换已完成的大周期"}">${choices.map(([id,t])=>action(key,t,active===id?"on":"",id)).join("")}</div>`;
}
let hours,ticket;
async function minutesPool(){
 if(!hours)hours=await read("coach-hours.json");
 return hours.examples;
}
async function sample(sym,frame){
 if(frame==="1d")return C.check((await pool())[sym]);
 const raw=(await minutesPool())[sym]?.[frame==="15m"?15:60];
 if(!raw)return null;
 return C.rollup(raw,frame,sym.startsWith("us"));
}
function localEnd(us){
 const p=Object.fromEntries(new Intl.DateTimeFormat("en-GB",{timeZone:us?"America/New_York":"Asia/Shanghai",year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",hourCycle:"h23"}).formatToParts(Date.now()-60000).map(x=>[x.type,x.value]));
 return `${p.year}-${p.month}-${p.day} ${p.hour}:${p.minute}`;
}
// The JSONP feed only runs in a sandbox without same-origin or navigation permissions.
function usMinutes(sym,step){
 if(!valid(sym)||![15,60].includes(step))throw Error("无效分钟请求");
 const url="https://stock.finance.sina.com.cn/usstock/api/jsonp_v2.php/coach/US_MinKService.getMinK?symbol="+code(sym).toLowerCase()+"&type="+step;
 return new Promise((resolve,reject)=>{
  const el=document.createElement("iframe");
  el.hidden=true;el.sandbox="allow-scripts";el.referrerPolicy="no-referrer";el.title="读取常规时段价格";
  const timer=setTimeout(()=>done(null),6000);
  function done(rows){
   clearTimeout(timer);window.removeEventListener("message",receive);el.remove();
   if(Array.isArray(rows)&&rows.length>=61&&rows.length<=4000)resolve(rows);
   else reject(Error("美股分钟数据暂不可用"));
  }
  function receive(e){if(e.source===el.contentWindow&&e.origin==="null")done(e.data)}
  window.addEventListener("message",receive);
  el.srcdoc=`<meta name="referrer" content="no-referrer"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline' https://stock.finance.sina.com.cn"><script>function coach(data){parent.postMessage(data,"*")}<\/script><script src="${url}" onerror="coach(null)"><\/script>`;
  document.body.appendChild(el);
 });
}
async function intraday(sym,frame){
 if(!valid(sym))throw Error("请用沪深代码或美股代码");
 const us=sym.startsWith("us"),step=frame==="15m"?15:60;
 let rows;
 try{
  if(us){
   rows=(await usMinutes(sym,step)).map(b=>[b.d.slice(0,16),+b.o,+b.h,+b.l,+b.c,+b.v]);
  }else{
   const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),5500);
   try{
    const url="https://ifzq.gtimg.cn/appstock/app/kline/mkline?param="+sym+",m"+step+",,800";
    const res=await fetch(url,{credentials:"omit",referrerPolicy:"no-referrer",signal:ctrl.signal});
    const raw=(await res.json()).data[sym]["m"+step];
    rows=raw.map(([d,o,c,h,l,v])=>[d.replace(/^(\d{4})(\d\d)(\d\d)(\d\d)(\d\d)$/,"$1-$2-$3 $4:$5"),+o,+h,+l,+c,+v]);
   }finally{clearTimeout(timer)}
  }
 }catch(_){throw Error("该股票分钟数据暂不可用")}
 return C.rollup(rows,frame,us,localEnd(us));
}
function matches(q){
 q=q.trim().toUpperCase();
 if(!q)return library.pool.slice(0,4).map(s=>lookup.get(s));
 const rank=x=>[x.sym.toUpperCase(),x.name.toUpperCase(),code(x.sym)].reduce((m,v)=>Math.min(m,v===q?0:v.startsWith(q)?1:v.includes(q)?2:3),3);
 return library.list.map(x=>[x,rank(x)]).filter(([,r])=>r<3).sort((a,b)=>a[1]-b[1]).slice(0,8).map(x=>x[0]);
}
function resolve(q){
 const x=q.trim(),v=x.toUpperCase();
 if(valid(x))return [x];
 const found=matches(x);
 if(found.length&&[code(found[0].sym),found[0].name.toUpperCase(),found[0].sym.toUpperCase()].includes(v))return [found[0].sym];
 if(/^[603]\d{5}$/.test(v))return [(v[0]==="6"?"sh":"sz")+v];
 if(/^[A-Z][A-Z0-9-]{0,6}$/.test(v))return [".OQ",".N",".AM"].map(e=>"us"+v+e);
 return found.length?[found[0].sym]:[];
}
function cutoff(us){
 const parts=Object.fromEntries(new Intl.DateTimeFormat("en-GB",{timeZone:us?"America/New_York":"Asia/Shanghai",year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",hourCycle:"h23"}).formatToParts(new Date()).map(x=>[x.type,x.value]));
 return [parts.year+"-"+parts.month+"-"+parts.day,Number(parts.hour+parts.minute)>=(us?1620:1515)];
}
async function live(sym){
 if(!valid(sym))throw Error("请用沪深代码或美股代码");
 const us=sym.startsWith("us"),[today,closed]=cutoff(us);
 let failure;
 for(const [server,path] of [["web.ifzq.gtimg.cn",us?"us":"new"],["proxy.finance.qq.com/ifzqgtimg",us?"us":"new"],["ifzq.gtimg.cn",us?"us":""]]){
  const abort=new AbortController(),timer=setTimeout(()=>abort.abort(),4500);
  try{
   const resp=await fetch("https://"+server+"/appstock/app/"+path+"fqkline/get?param="+sym+",day,,,750,qfq",{signal:abort.signal,credentials:"omit",referrerPolicy:"no-referrer"});
   const raw=(await resp.json()).data?.[sym]?.qfqday;
   if(!Array.isArray(raw)||!raw.length)throw Error("暂无前复权数据");
   const rows=raw.filter(r=>r[0]<today||r[0]===today&&closed).slice(-750).map(([d,o,c,h,l,v])=>[d,+o,+h,+l,+c,+v]);
   return C.check(rows);
  }catch(e){failure=e}finally{clearTimeout(timer)}
 }
 throw Error(failure?.message?.includes("日线")||failure?.message?.includes("跳空")?failure.message:"前复权日线暂不可用");
}
function nameOf(sym){return lookup.get(sym)?.name||code(sym)}
function showName(sym){return esc(nameOf(sym))+" <small>"+esc(code(sym))+" · "+ex(sym)+"</small>"}
function busy(title){
 releaseChart();
 root.innerHTML=`<div class="sc-board"><p role="status">${esc(title)}…</p><small>读取公开行情，只采用已结束的 K 线</small></div>`;
}
function startView(){scrollTo({top:0,behavior:"instant"})}
async function openStock(q,practice=false,frame=state.frame){
 const stamp=++serial;

 let symbols=resolve(q);
 if(!symbols.length){warn="找不到这只股票。试试六位沪深代码或美股代码。";render();return}
 busy("读取 "+code(symbols[0])+" 的历史行情");warn="";query="";
 let err;
 for(const sym of symbols){
  let a,offline=false;
  try{a=frame==="1d"?await live(sym):await intraday(sym,frame)}catch(e){
   err=e;
   if(library.pool.includes(sym)){
    try{a=await sample(sym,frame);offline=true}catch(_){}
   }
  }
  if(stamp!==serial||!root)return;
  if(!a)continue;
  session={sym,a,offline};state.frame=frame;state.view="study";state.cursor=null;state.date="";state.hint=false;
  comparison=null;
  if(practice){try{await begin(sym,a,"random")}catch(e){showError(e)}}else render();
  return;
 }
 warn=code(symbols[0])+" · "+(err?.message||"行情未返回")+"。可重试或从内置股票抽题。";
 if(!session)state.frame=frame;else warn+=" 仍显示 "+code(session.sym)+" 的 "+frameName(state.frame)+"。";state.view="study";render();
}
function remember(){
 if(active){
  active.draft={...draft};active.hint=state.hint;save();
 }
}
let dismissCheck=null;
async function askCoach(title,msg,done){
 const current=root,version=serial,prior=active;
 if(!current||dismissCheck)return null;
 const box=document.createElement("dialog"),heading=document.createElement("h2"),detail=document.createElement("p");
 box.className="sc-check-card";heading.id="sc-check-heading";box.setAttribute("aria-labelledby",heading.id);
 heading.textContent=title;detail.textContent=msg;
 const controls=document.createElement("div"),back=document.createElement("button"),accept=document.createElement("button");
 back.type=accept.type="button";back.textContent="返回";accept.textContent=done;
 controls.append(back,accept);box.append(heading,detail,controls);
 document.body.appendChild(box);
 const ok=await new Promise(resolve=>{
  function settle(response){
   dismissCheck=null;if(box.open)box.close();box.remove();resolve(response);
  }
  dismissCheck=()=>settle(null);box.oncancel=event=>{event.preventDefault();settle(false)};
  back.onclick=()=>settle(false);accept.onclick=()=>settle(true);
  if(typeof box.showModal==="function")box.showModal();
  else {box.remove();dismissCheck=null;resolve(false);return}
  back.focus();
 });
 return current===root&&version===serial&&prior===active?ok:null;
}
const askReplace=()=>askCoach("开始新一轮？","这局已练的部分会保存到复盘簿，可以随时回看。","保存并开始");
async function begin(sym,a,mode){
 if(active?.round.decisions.length){
  const ok=await askReplace();
  if(!ok){if(ok===false)render();return}
 }
 const round=C.make(a,state.rule,state.length,mode,state.date,Math.random(),state.frame,sym.startsWith("us"));
 if(active?.round.decisions.length)archive();
 active={sym,round,created:Date.now(),note:"",draft:{},hint:false};
 play();
}
function play(){
 state.view="play";state.chart=active.round.frame||"1d";state.cursor=null;draft={...active.draft};state.hint=!!active.hint;
 save();render();startView();
}
function archive(){
 if(!active)return;
 active.finished=Date.now();
 const v=C.project({...active.round,mode:"review"});
 active.score=v.mine.stats.ret;
 delete active.draft;
 review=active;hist=[active,...hist].slice(0,20);active=null;save();
}
function finish(){
 if(!active.round.decisions.length){warn="请先做一次决定再复盘。";render();return}
 archive();state.view="review";state.cursor=null;render();startView();
}
function submit(side){
 const s=active.round;
 const o=C.order(s,{side,stop:+$("#sc-stop")?.value||0,goal:+$("#sc-goal")?.value||0,size:+$("#sc-size")?.value||.5,note:"",hint:state.hint});
 const next=[...s.decisions,o];
 C.project({...s,decisions:next,mode:"play"});
 s.decisions=next;draft={size:draft.size??.5};state.hint=false;remember();
 if(next.length===s.n)finish();
 else{
  render();
  const top=$(".sc-running")?.getBoundingClientRect().top;
  if(top<52||top>innerHeight*.36)window.scrollBy({top:top-60,behavior:"instant"});
 }
}
async function changePractice(frame){
 if(!active||active.round.mode!=="random"||active.round.decisions.length||!C.FRAMES.includes(frame)||frame===(active.round.frame||"1d"))return;
 const before=active,stamp=++serial,{sym,round}=before;
 busy("准备 "+frameName(frame)+" 新时段");
 try{
  let a=null;
  if(session?.sym===sym&&state.frame===frame)a=session.a;
  else if(library.pool.includes(sym))a=await sample(sym,frame);
  if(!a)a=frame==="1d"?await live(sym):await intraday(sym,frame);
  if(!root||stamp!==serial||active!==before)return;
  const r=C.make(a,round.rule,round.n,"random","",Math.random(),frame,sym.startsWith("us"));
  active={sym,round:r,created:Date.now(),note:"",draft:{},hint:false};
  play();
 }catch(_){
  if(root&&stamp===serial){warn="该周期历史不足，原题已保留。";render()}
 }
}
async function lesson(key){
 const sym=key==="case1"?"sh601899":"usNVDA.OQ",date=key==="case1"?"2026-06-24":"2026-06-03";
 if(active?.lesson===key){play();return}
 const stamp=++serial,rows=(await pool())[sym];
 if(stamp!==serial||!root)return;
 if(active?.round?.decisions.length){
  const ok=await askReplace();
  if(!ok){if(ok===false)play();return}
 }
 const round=C.make(rows,"strict",60,"date",date,0,"1d",sym.startsWith("us"));
 if(active?.round?.decisions.length)archive();
 active={sym,round,lesson:key,created:Date.now(),note:"",draft:{},hint:false};play();
}
async function drawRandom(practice){
 const stamp=++serial,frame=state.frame;
 if(practice)busy("准备 "+frameName(frame)+" 盲练");
 const all=frame==="1d"?library.pool:Object.keys(await minutesPool());
 if(!root||stamp!==serial)return;
 const items=all.filter(s=>state.market==="any"||s.startsWith("us")===(state.market==="us"));
 let sym=items[Math.floor(Math.random()*items.length)];
 if(items.length>1&&sym===session?.sym)sym=items[(items.indexOf(sym)+1)%items.length];
 if(!practice){await openStock(sym);return}
 const a=await sample(sym,frame);
 if(!root||stamp!==serial)return;
 await begin(sym,a,"random");
}
// Shared, local interface glyphs. No font or image service is required for a replay.
const inkIcons={
 bars:'M4 4v16m-2-9h4v5H2zm10-9v17m-2-14h4v8h-4zm10-3v14m-2-9h4v6h-4z',
 search:'M20 20l-4.6-4.6M17 10A7 7 0 1 1 3 10a7 7 0 0 1 14 0Z',
 shuffle:'M3 6h3c5 0 7 12 12 12h3m-3-3 3 3-3 3M3 18h3c2 0 3-1 4-3m4-6c1-2 2-3 4-3h3m-3-3 3 3-3 3',
 focus:'M3 9V4h5m8 0h5v5M3 15v5h5m8 0h5v-5M16 12a4 4 0 1 0-8 0 4 4 0 1 0 8 0',
 play:'M6 4v16l14-8z',
 arrow:'M4 12h15m-6-6 6 6-6 6',
 expand:'M4 10V4h6m4 0h6v6m0 4v6h-6M4 14v6h6',
 close:'M5 5l14 14M19 5 5 19',
 curve:'M3 3v18h18M6 15l5-5 3 3 7-8',
 layers:'M12 3 2 8l10 5 10-5zM2 12l10 5 10-5M2 16l10 5 10-5',
 book:'M12 6C8 3 5 3 2 4v15c3-1 6-1 10 1 4-2 7-2 10-1V4c-3-1-6-1-10 2Zm0 0v14',
 undo:'M3 11a9 9 0 1 1 2 7m-2-7V5m0 6h6',
 lock:'M5 10h14v10H5zm3 0V7a4 4 0 1 1 8 0v3m-4 4v2',
 bulb:'M9 17c0-3-4-4-4-8a7 7 0 0 1 14 0c0 4-4 5-4 8Zm1 4h4',
 check:'M4 12l5 5L20 6',warn:'M12 3 2 21h20L12 3Zm0 6v5m0 3v.5',
 back:'m15 6-6 6 6 6',right:'m9 6 6 6-6 6',
 ext:'M11 5H5v14h14v-6M14 4h6v6m0-6L10 14',
 edit:'M3 6h4m4 0h10M3 18h9m4 0h5M7 4v4h4V4zm5 12v4h4v-4z',
 pulse:'M2 12h4l4-8 4 16 3-8h5',flame:'M13 2c3 6 0 7 4 10 1-1 2-2 2-4 6 13-7 17-13 11-4-4-1-10 2-12 0 2 1 3 2 4 0-4 2-6 3-9Z'
};
const icon=(id,n=17)=>`<svg class="sc-icon" aria-hidden="true" width="${n}" height="${n}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"><path d="${inkIcons[id]}"/></svg>`;
const icoButton=(key,title,ic,cls="",val="",disabled=false)=>action(key,title,cls,val,disabled).replace(">"+esc(title)+"<",">"+icon(ic)+esc(title)+"<");
const iconOnly=(key,title,ic,cls="",val="",disabled=false)=>action(key,"",cls,val,disabled).replace('type="button"',`type="button" title="${esc(title)}" aria-label="${esc(title)}"`).replace('></button>',">"+icon(ic)+"</button>");
const sectionTitle=(ic,title)=>`<h2 class="sc-heading">${icon(ic,18)}${title}</h2>`;
function nav(){
 const activeTab=state.view==="review"||state.view==="history"?"history":state.view;
 return `<div class="sc-head"><h1><span>${icon("bars",21)}</span>个股练习</h1><div class="sc-tabs" role="group" aria-label="练习导航">${[["study","选股回测"],["play",active?"继续练习":"随机盲练"],["history","复盘 "+hist.length]].map(([k,n])=>action("tab",n,k===activeTab?"on":"",k).replace("<button ",`<button aria-pressed="${k===activeTab}" `)).join("")}</div></div>`;
}
function search(){
 return `<div class="sc-search"><form id="sc-find"><div class="sc-field">${icon("search",18)}<input type="search" maxlength="42" id="sc-q" autocomplete="off" aria-label="股票名称或代码" placeholder="搜股票名称或代码" value="${esc(query)}"><div id="sc-match"></div><button class="text" type="submit">分析</button></div>${icoButton("flip","随机选股","shuffle","plain")}</form>
 <div class="sc-picks">${["sh600519","sz002594","sz300750","usNVDA.OQ","usTSLA.OQ","usMU.OQ"].map(s=>action("symbol",s.startsWith("us")?code(s):nameOf(s),session?.sym===s?"current":"",s)).join("")}</div></div>`;
}
function chooser(){
 return `<div class="sc-chooser sc-row sc-split"><label>${icon("focus",19)}<select id="sc-rule" aria-label="研习规则">${pick(rules,state.rule)}</select></label>
 <select id="sc-span" aria-label="回测区间">${pick([[120,"近 120 根"],[250,"近 250 根"],[500,"近 500 根"],[0,"全部可用"]],state.span)}</select></div>`;
}
function rail(stop,price,goal,hypothetical=false){
 const room=stop>0&&stop<price&&price<goal,at=room?100*(price-stop)/(goal-stop):0;
 return `<div class="sc-range"><div class="sc-triad">${metric(hypothetical?"假设止损":"止损",fmt(stop),"fall")}${metric("收盘价",fmt(price))}${metric(hypothetical?"参考目标":"止盈",fmt(goal),"rise")}</div>
 ${room?`<div aria-hidden="true" class="sc-rail" style="--at:${at.toFixed(3)}%"></div>`:""}</div>`;
}
function exercise(){
 const a=session?.a,can=a&&a.length>=61+state.length,daily=state.frame==="1d",dt=x=>x.replace(" ","T");
 return `<section class="sc-board sc-training"><div class="sc-row sc-split">${sectionTitle("focus","开始盲练")}<small>${frameName(state.frame)} · 每局 10 万</small><label>练习 <select id="sc-n">${pick([20,40,60].map(v=>[v,v+" "+unit(state.frame)]),state.length)}</select></label></div>
 <div class="sc-row sc-duo">${session?action("same","这只票 · 随机时段","primary","",!can):""}${action("blind","随机股票与时段")}</div>
 <div class="sc-row sc-split"><label>抽题范围 <select id="sc-market">${pick([["any","沪深 + 美股"],["cn","仅沪深"],["us","仅美股"]],state.market)}</select></label>${session?action("signal","这只票 · 信号专项","text","",!can):""}</div>
 ${can?`<details><summary>指定这只股票的起点</summary><div class="sc-row"><input id="sc-date" aria-label="起始时间" type="${daily?"date":"datetime-local"}" min="${dt(a[60][0])}" max="${dt(a[a.length-1-state.length][0])}" value="${esc(dt(state.date))}">${action("date","从这里练")}</div><small>可选 ${a[60][0]} 至 ${a[a.length-1-state.length][0]}，交易所当地时间。自动顺延到最近一根收线。</small></details>`:""}
 <details><summary>先练两道入门题</summary><p>两题都用箱底收回 · 2R，每题 60 日。点选仓位，结束后再看答案。教学选例只用来练习。</p>
 <div class="sc-row sc-duo">${action("lesson","练习一","","case1")}${action("lesson","练习二","","case2")}</div></details>
 <small>${daily?`随机题库 ${library.pool.length} 只 · 截至 ${library.through}`:`随机题库 ${hours?Object.keys(hours.examples).length:63} 只 · 截至 ${hours?.through||"2026-12-15"}`}。指定股票使用当前周期。遮住名称与日期，触线只提醒。</small></section>`;
}
function signals(p,run,hold=true,rule=""){
 const pos=run?.holding;
 const risk=C.preview(p.close,p.stop,p.goal,.5),cautions=[];
 if(!risk.valid)cautions.push("目标或保护位已失效，等待结构重建");
 else if(risk.warning)cautions.push("按半仓试算 · "+risk.warning);
 if(pos&&hold)cautions.push(...run.alerts);
 return `<section class="sc-board sc-plan"><div class="sc-row sc-split"><h2>${p.signal?"入场条件已满足":"先等一等"}</h2><span class="sc-chip">${p.signal?"下一开盘模拟":"条件观察"}</span></div>
 <p class="sc-decision">${esc(p.signal?p.action:p.stage)}</p>${rule?`<small>${esc(rule)}</small>`:""}
 <div class="sc-metrics">${metric("参考支撑",fmt(p.low))}${metric(p.signal?"止损":"假设止损",fmt(p.stop),"fall")}${metric(p.signal?"第一止盈":"参考目标",fmt(p.goal),"rise")}${metric("净盈亏比",netR(p.r))}</div>
 <small>${p.signal?"止损依据为形态低点下方 0.4%。":"尚无新买点。止损按形态低点下方 0.4% 假设，形态确认后重算。"}${p.cap!=null?" 保留 2R 的价格上限 "+fmt(p.cap)+"，仅限价对照会跳过超价开盘。":""}</small>
 ${riskBox(cautions)}<div class="sc-conditions">${p.checks.map(c=>`<div class="${c.ok?"pass":"miss"}"><b>${c.ok?icon("check",13):""}</b> ${esc(c.title)}</div>`).join("")}</div>
 ${hold?`<div class="sc-position"><b>策略模拟仓 · ${esc(run.reason)}</b><p>${pos?`买入 ${fmt(pos.buy)} · 持有 ${pos.days} 根 · 保护 ${fmt(pos.stop)} · ${pos.part?"已减半，余仓跟踪保护位":"第一止盈 "+fmt(pos.goal)}`:"当前空仓"}。${run.next!=="wait"?"已按本根收盘生成下个开盘的模拟动作。":""}</p></div>`:""}
 <small>规则回测按收线判断，下一开盘模拟成交。第一目标减半，余仓上移至成本保护，破位或满 40 根退出。盲练只提醒，需手动卖出。跳空可能扩大损失。</small>
 </section>`;
}

// Keep the chart independent of the order form. Only the revealed prefix is passed
// to the inspector, even if the surrounding study has later bars for replay.
let chartData,chartResize;
const up="#ff786f",down="#42dbb4",gold="#ffca68",guide="#b4c3d9",night="#101b2d";
function bars(v,run,blind=false){
 const end=v.index,first=Math.max(0,end+1-state.zoom),rows=v.rows.slice(0,end+1);
 const frame=blind?active.round.frame||"1d":state.view==="study"?state.frame:review.round.frame||"1d";
 const study=state.view==="study",sym=blind?null:study?session.sym:review.sym;
 const fills=run.events.filter(e=>e.i<=end&&e.side!=="skip"),last=fills.at(-1);
 const levels=[];
 if(last&&last.side!=="sell"){
  const buy=fills.slice().reverse().find(e=>e.side==="buy");
  if(buy)levels.push([last.protectedStop??last.stop,down,"损"],[buy.goal,up,"盈"],[last.costPrice??buy.price,"#71bcff","买"]);
 }else if(!v.isHigher&&(!blind||state.hint)){
  levels.push([v.plan.low,gold,"撑"],[v.plan.stop,down,"损"],[v.plan.goal,up,"盈"]);
 }
 if((!blind||state.hint)&&window.ArenaCore&&rows.length){
  const ref=window.ArenaCore.levels(rows.slice(-22).map(b=>({l:b[3],h:b[2]})),rows.at(-1)[4]);
  if(ref.resistance!=null)levels.push([ref.resistance,up,"压"]);
  if(ref.support!=null&&!levels.some(x=>x[2]==="撑"))levels.push([ref.support,"#4bd9bf","撑"]);
 }
 chartData={rows,first,end,fills:fills.filter(e=>e.i>=first),levels};
 const period=study?selector(frame):blind?selector(state.chart,frame,"chart"):"";
 const reviewing=!blind&&end<v.rows.length-1;
 const label=blind?icon("lock",17)+"盲练行情":showName(sym);
 let footer="我的模拟成交 · 拖动十字线看价";
 if(study){
  const latest=v.rows.at(-1)[0],fresh=Date.now()-Date.parse(latest.slice(0,10)+"T00:00:00Z")<4*86400000;
  const src=session.offline?"内置历史样本":!fresh?"历史数据 · 请核对交易日":frame==="1d"?"腾讯前复权日线":sym.startsWith("us")?"新浪 · 纽约":"腾讯 · 北京";
  footer=`<span class="sc-sub ${session.offline||!fresh?"caution":""}">${src} · <span class="sc-asof">截至 </span>${esc(latest)} · <span class="sc-count">${v.rows.length} 根</span></span><a href="stock/#/s/${encodeURIComponent(sym)}">${icon("ext",14)}个股详情</a>`;
 }else if(blind){
  footer=v.isHigher?`只看完整 ${frameName(state.chart)}，按 ${frameName(frame)} 推进 · 决策价 ${fmt(ticket.plan.close)}`:
   `<span>起点为 100 · 量价按比例缩放</span><span class="sc-read-tip">拖动十字线看价</span><span class="sc-actual">决策价 ${fmt(ticket.plan.close)}</span>`;
 }
 return `<section class="sc-kline" aria-label="行情图">
  <div class="sc-chart-top"><h2>${label}</h2>
   <select aria-label="图表长度" id="sc-zoom">${pick([[40,"40 根"],[75,"75 根"],[120,"120 根"]],state.zoom)}</select>
   ${iconOnly("focus",state.expanded?"关闭大图":"放大 K 线",state.expanded?"close":"expand","sc-enlarge")}</div>
  <div class="sc-quote"><strong></strong><b></b><button class="sc-candle-date" type="button" data-do="unpeek"></button></div>
  <div class="sc-chart-tools">${period}<div class="sc-indicators">
   ${action("ma","MA20",state.ma?"on":"").replace("<button",`<button aria-pressed="${!!state.ma}"`)}
   ${v.isHigher?"":iconOnly("levels",state.levels?"隐藏参考线":"显示参考线","layers",state.levels?"on":"").replace("<button",`<button aria-pressed="${state.levels}"`)}</div></div>
  <div class="sc-ohlc"></div>
  <svg id="sc-chart" tabindex="0" role="img" aria-label="${blind?"已揭示的历史":"历史"} K 线与成交量，按左右键读图，Esc 退出读图"></svg>
  ${blind?"":`<div class="sc-step">${iconOnly("jump","上一根","back","",end-1,end===v.from)}<input aria-label="回看 K 线" type="range" min="${v.from}" max="${v.rows.length-1}" value="${end}" id="sc-day">${iconOnly("jump","下一根","right","",end+1,end===v.rows.length-1)}${action("jump","最新","text",v.rows.length-1)}</div>`}
  <div class="sc-chart-foot">${reviewing?"<em>历史回看</em>":""}${footer}</div>
 </section>`;
}
function ma20(rows,i){
 if(i<19)return null;
 return rows.slice(i-19,i+1).reduce((s,b)=>s+b[4],0)/20;
}
function bindInspector(){
 const svg=$("#sc-chart");
 if(!svg||!chartData)return;
 const {rows,first,end,fills,levels}=chartData,visible=rows.slice(first);
 const hi=Math.max(...visible.map(b=>b[2])),lo=Math.min(...visible.map(b=>b[3])),diff=Math.max(hi-lo,hi*.002),maxV=Math.max(1,...visible.map(b=>b[5]));
 const chart=$(".sc-kline"),date=$(".sc-candle-date"),price=$(".sc-quote strong"),badge=$(".sc-quote b"),ohlc=$(".sc-ohlc");
 let w,h,x0,x1,dx,x,y,base,selected=null,readPrice=null;
 const ink=(n,c,t,align="start",extra="")=>`<text x="${n}" y="${c}" text-anchor="${align}" ${extra}>${t}</text>`;
 function read(index,free=null){
  selected=index;readPrice=index===null?null:free;
  const i=index??end,b=rows[i],last=b[4],delta=last/(rows[i-1]?.[4]||b[1])-1;
  const prior=rows.slice(Math.max(0,i-20),i).map(row=>row[5]).sort((a,b)=>a-b),median=prior.length===20?(prior[9]+prior[10])/2:0;
  const tint=delta>0?up:delta<0?down:"#ecf2ff",tag=index==null?tint:gold,py=y(readPrice??last),px=x(i);
  chart.classList.toggle("reading",index!=null);
  price.textContent=fmt(last);
  badge.textContent=pct(delta);badge.style.color=tint;badge.style.background=tint+"20";
  date.innerHTML=esc(b[0])+(index!=null?icon("close",14):"");date.disabled=index==null;
  date.setAttribute("aria-label",b[0]+(index!=null?"，结束读图":""));
  const a=[["开",fmt(b[1])],["高",fmt(b[2])],["低",fmt(b[3])],["量比",median>0&&b[5]>0?(b[5]/median).toFixed(2)+"×":"—"]];
  if(state.ma)a.push(["MA20",fmt(ma20(rows,i))]);
  ohlc.innerHTML=a.map(([k,t])=>`<span>${k} <b>${t}</b></span>`).join("");
  const axes=svg.querySelector(".sc-axis");
  for(const item of axes.children)item.style.opacity=Math.abs(py-Number(item.getAttribute("y"))+4)<15?0:1;
  const size=w-x1-1;
  svg.querySelector(".sc-guide").innerHTML=`<path stroke="${tag}" stroke-dasharray="4 3" fill="none" d="M${index==null?px:x0} ${py}H${x1+1}${index==null?"":"M"+px+" 1V"+base}"/>
   <rect rx="4" fill="${tag}" x="${x1+1}" y="${py-9}" width="${size}" height="18"/>
   ${index==null?"":`<rect fill="${tag}" rx="3" x="${px-3}" y="${py-3}" width="6" height="6"/>`}
   ${ink(x1+1+size/2,py+4,fmt(readPrice??last),"middle",'style="fill:'+night+';font-weight:750"')}`;
 }
 function draw(){
  w=Math.floor(svg.clientWidth);h=Math.floor(svg.clientHeight);
  if(w<100||h<100)return;
  const big=w>=500,ticks=h>=270?5:4,volH=Math.round(Math.min(100,h*.2));
  x0=big?22:16;x1=w-(big?68:53);base=h-22;dx=(x1-x0)/visible.length;
  x=i=>x0+(i-first+.5)*dx;y=p=>20+(hi-p)/diff*(base-volH-43);
  svg.setAttribute("viewBox",`0 0 ${w} ${h}`);
  let axes="",s="";
  for(let j=0;j<ticks;j++){
   const p=hi-j*diff/(ticks-1),yy=y(p);
   s+=`<path d="M${x0} ${yy}H${x1}" stroke="white" opacity=".115"/>`;
   axes+=ink(w-1,yy+4,fmt(p),"end");
  }
  for(let i=1;i<4;i++)s+=`<path d="M${x0+(x1-x0)*i/4} 4V${base}" stroke="white" opacity=".07"/>`;
  s+=`<path d="M${x0} ${base-volH}H${x1}" stroke="white" opacity=".14"/>`;
  let ma="",start=true;
  for(let i=first;i<=end;i++){
   const [,o,high,low,c,vol]=rows[i],fill=c>=o?up:down,bw=Math.max(1,dx*.69),px=x(i),bar=vol/maxV*(volH-5);
   s+=`<g fill="${fill}"><path stroke="${fill}" stroke-width="${big?1.3:1}" d="M${px} ${y(high)}V${y(low)}"/><rect x="${px-bw/2}" y="${Math.min(y(o),y(c))}" width="${bw}" height="${Math.max(big?1.45:1.1,Math.abs(y(o)-y(c)))}"/><rect x="${px-bw/2}" y="${base-bar}" width="${bw}" height="${bar}" opacity=".73"/></g>`;
   if(state.ma){
    const p=ma20(rows,i);
    if(p==null||p<lo||p>hi)start=true;
    else {ma+=(start?"M":"L")+px+" "+y(p);start=false}
   }
  }
  if(ma)s+=`<path d="${ma}" fill="none" stroke="${gold}" stroke-width="1.4"/>`;
  let labelY=0;
  if(state.levels)for(const [p,c,t] of levels.slice().sort((a,b)=>b[0]-a[0])){
   if(p==null||p<lo||p>hi)continue;
   labelY=Math.max(y(p),labelY+15);
   s+=`<path stroke="${c}" opacity=".8" stroke-dasharray="4 3" fill="none" d="M${x0-3} ${labelY}L${x0} ${y(p)}H${x1}"/>`+ink(0,labelY+4,t,"start",'style="fill:'+c+';font-weight:700"');
  }
  const used=[],rad=big?9:7;
  for(const e of fills){
   const px=Math.max(x0+rad-1,Math.min(x1-rad+1,x(e.i))),buy=e.side==="buy"||e.side==="add",py=y(rows[e.i][buy?3:2])+(buy?1:-1)*(rad+2);
   const cy=[0,1,-1,2,-2,3,-3].map(n=>py+n*(rad*2+1)*(buy?1:-1)).find(j=>j>=rad&&j<base-volH-rad&&!used.some(([k,z])=>Math.abs(px-k)<rad*2&&Math.abs(z-j)<rad*2))??py;
   used.push([px,cy]);
   const bg=buy?up:e.side==="half"?"#c0a5ff":down;
   if(cy!==py)s+=`<path stroke="${bg}" stroke-dasharray="2 2" d="M${px} ${py}V${cy}"/>`;
   s+=`<circle cx="${px}" cy="${cy}" r="${rad}" fill="${bg}"/>`+ink(px,cy+3.6,side(e.side)[0],"middle",'style="fill:'+night+';font-size:'+(big?12:10)+'px;font-weight:800"');
  }
  if(first!==end&&(w>=320||String(rows[first][0]).length<=10))s+=ink(0,h-4,esc(rows[first][0]));
  if(big&&visible.length>8)s+=ink(x1/2,h-4,esc(rows[Math.floor((first+end)/2)][0]),"middle");
  s+=ink(x1,h-4,esc(rows[end][0]),"end")+ink(0,base-volH*.4,"量");
  svg.innerHTML=s+'<g class="sc-axis">'+axes+'</g><g class="sc-guide"></g>';
  read(selected,readPrice);
 }
 draw();
 chartResize=new ResizeObserver(draw);chartResize.observe(svg);
 function fromX(clientX){return Math.max(first,Math.min(end,Math.floor((clientX-svg.getBoundingClientRect().left-x0)/dx)+first))}
 const fromY=clientY=>{
  const rect=svg.getBoundingClientRect(),dy=(clientY-rect.top)*h/rect.height;
  return Math.min(hi,Math.max(hi-diff,hi-(dy-20)*diff/Math.max(1,y(hi-diff)-20)));
 };
 let downAt=null,downY=null,moved=false;
 svg.onpointerdown=e=>{if(e.isPrimary){downAt=e.clientX;downY=e.clientY;moved=false;svg.setPointerCapture(e.pointerId)}};
 svg.onpointermove=e=>{
  if(downAt===null||!e.isPrimary)return;
  if(Math.hypot(e.clientX-downAt,e.clientY-downY)>4)moved=true;
  if(moved)read(fromX(e.clientX),fromY(e.clientY));
 };
 svg.onpointerup=e=>{
  if(!e.isPrimary||downAt===null)return;
  const i=fromX(e.clientX);read(!moved&&selected===i?null:i,fromY(e.clientY));downAt=null;
 };
 svg.onpointercancel=()=>{downAt=null};
 svg.onkeydown=e=>{
  if(e.key==="Escape"&&selected!==null){e.preventDefault();read(null)}
  if(["ArrowUp","ArrowDown"].includes(e.key)){
   e.preventDefault();const i=selected??end,cur=readPrice??rows[i][4];
   read(i,Math.min(hi,Math.max(hi-diff,cur+(e.key==="ArrowUp"?1:-1)*Math.max(diff/100,cur<10 ? .001 : .01))));
  }
  if(["ArrowLeft","ArrowRight"].includes(e.key)){
   e.preventDefault();read(Math.min(end,Math.max(first,(selected??end)+(e.key==="ArrowLeft"?-1:1))),readPrice);
  }
 };
 date.onclick=()=>read(null);
}

function returnsChart(v){
 const mine=v.mine,ref=v.reference,r=ref.curve;
 const lines=[...(mine?[[mine.curve.map(b=>b[0]),"#cb434e","我的练习"]]:[]),[r.map(b=>b[0]),"#396bc4","规则"],[r.map(b=>b[1]),"#909bab","满仓持有"]];
 const ys=lines.flatMap(x=>x[0]),max=Math.max(0,...ys),min=Math.min(0,...ys);
 const px=i=>8+i*614/Math.max(1,r.length-1),py=y=>10+130*(max-y)/(max-min||.01);
 return `<div class="sc-key">${lines.map(([,c,t])=>`<span style="color:${c}">━ ${t}</span>`).join("　")}</div>
 <svg class="sc-return" viewBox="0 0 716 159" role="img" aria-label="区间累计收益曲线"><path d="M8 ${py(0)}H626" stroke="var(--line)" stroke-width="2"/>
 ${lines.slice().reverse().map(([arr,c])=>`<polyline points="${arr.map((v,i)=>px(i).toFixed(1)+","+py(v).toFixed(1)).join(" ")}" fill="none" stroke="${c}" stroke-width="3" stroke-linejoin="round"/>`).join("")}
 <text x="714" y="19" text-anchor="end">${pct(max)}</text><text x="714" y="145" text-anchor="end">${pct(min)}</text></svg>`;
}
function stats(v){
 const run=v.mine||v.reference,s=run.stats;
 return `<section class="sc-board sc-stats">${sectionTitle("curve",v.mine?"本轮表现":"历史回测")} <small>${s.days} 根 K 线 · ${esc(s.start)} 至 ${esc(s.end)}</small>
 <div class="sc-metrics">${figure(v.mine?"我的收益":"策略收益",s.ret)}${figure("最大回撤",s.dd)}${figure("满仓持有",s.benchmark)}${v.mine?figure("规则收益",v.reference.stats.ret):metric("平仓胜率",s.win==null?"—":pct(s.win).replace("+",""))}</div>
 ${returnsChart(v)}
 <p>${s.signals} 次形态信号 · ${s.count} 笔已平仓 · ${s.wins} 笔获利${run.holding?" · 结束时仍有持仓，按收盘价计入":""}</p>
 <small>${s.count<10?"平仓不足 10 笔，样本很少。":""}按每根收线净值算回撤，盘中低点压力为 ${pct(s.worst)}。${s.dd<-.10?"历史回撤超出 10% 参考线。":"历史结果不能保证未来回撤在 10% 以内。"}满仓持有投入比例更高，仅作方向对照。</small></section>`;
}
function executions(run,title){
 return `<section class="sc-board">${sectionTitle("pulse",title)}<small>收盘决策 → 下个开盘</small>
 <div class="sc-events">${run.events.length?run.events.slice().reverse().map(e=>`<div class="sc-event">
 <div>${action("jump",e.when,"text",e.signal)} → ${action("jump",e.date+" "+side(e.side)+" "+fmt(e.price),e.side==="buy"?"text rise":"text fall",e.i)}</div>
 <p>${esc(e.why)} · ${amount(e.money)} ${e.pnl!=null?`<b class="${color(e.pnl)}">整笔 ${pct(e.pnl)}</b>`:""}</p><small>决策时保护 ${fmt(e.stop)} · 目标 ${fmt(e.goal)}${e.side==="buy"?" · 开仓 "+pct(e.weight).replace("+",""):""}</small></div>`).join(""):"<p>这段区间暂无成交。可以扩大区间或切换形态做对照。</p>"}</div></section>`;
}
function matrix(){
 return `<section class="sc-board sc-matrix">${sectionTitle("layers","同股策略对比")}
 <small>点任意一行切换 · 同一区间及费用 · 稀疏信号不排名</small>
 <div class="sc-table"><div><span>方法</span><span>收益</span><span>回撤</span><span>平仓</span></div>
 ${comparison.map(x=>`<button class="${state.rule===x.id?"selected":""}" data-do="rule" data-v="${x.id}"><span>${esc(x.title)}</span><span class="${color(x.ret)}">${pct(x.ret)}</span><span>${pct(x.dd)}</span><span>${x.count}</span></button>`).join("")}</div></section>`;
}
function explain(){
 return `<details class="sc-board sc-explain"><summary>博主原意、教学假设与局限</summary>
 <p><a href="https://www.bilibili.com/video/BV1XdC1zCEvX/?t=318" target="_blank" rel="noopener noreferrer">马马咯 · 看结构 ↗</a>　<a href="https://www.bilibili.com/video/BV1aht36fEft/?t=624" target="_blank" rel="noopener noreferrer">铁律交易 · 先算空间 ↗</a>　<a href="https://www.bilibili.com/video/BV1G7CozgEX7/?t=1624" target="_blank" rel="noopener noreferrer">第一目标减半 ↗</a></p>
 <p>按两位作者的思路做教学近似。20 根、触边次数、2R、0.4% 缓冲、40 根上限等为本练习设定，不能视为作者实盘业绩。R 是扣费后的目标收益除以计划损失。量能为本根量与此前 20 根中位数之比。</p>
 <p>前 20 根最高最低划箱，触及上下各 1/4 区域、交替记次，同时触两侧不计。回踩容许箱高的 10%。规则回测第一目标减半后，余仓上移保护，收盘触发、下一开盘成交。常规规则按收盘估算数量，下一根跳空也会执行。日线使用前复权，短周期用原始分钟价格，拆分或分红可能影响结果。4H 按交易时段合并，沪深每天一根，美股常规日尾段 2.5 小时。盲练切大周期只合并已揭示的 K 线。</p>
 <p>规则回测单次计划风险占模拟净值 0.5%，开仓最多按当时价格估算 25%，双边各计 0.1%。以可分割份额模拟，不计算真实整手、汇率、税制和涨跌停排队。持有对照从同一首个可成交开盘买入，按最后收线估值并计入双边成本。未平仓策略只计已发生费用。</p>
 <p>盲练每局独立 10 万虚拟资金，按可用现金比例模拟买入。止盈止损只提醒，沪深当日新买部分须等下一交易日方可卖出。无信号时取前 20 根平均真实波幅的 1.2 倍作为止损距离，日线限制在 1.5% 至 10%，短周期限制在 0.3% 至 6%，按当前价估算扣费后 2R 目标。随机样本有存续偏差，历史模拟不能保证收益。</p></details>`;
}
function study(){
 if(!session)return search()+selector(state.frame)+exercise();
 const {a,sym}=session,us=sym.startsWith("us"),frame=state.frame;
 const v=C.project({a,rule:state.rule,span:state.span,index:state.cursor,frame,us});
 if(!comparison)comparison=C.compare(a,state.span,us);
 const p=v.plan,h=v.current.holding,stop=h?.stop??p.stop,goal=h?.goal??p.goal;
 const ready=p.signal&&!h,count=p.checks.filter(c=>c.ok).length;
 const sample=C.preview(p.close,stop,goal,.5);
 const warning=h?v.current.alerts:!sample.valid?["目标或止损已失效，等待结构重建"]:sample.warning?["半仓试算 · "+sample.warning]:[];
 const rule=C.periodText(rules.find(r=>r[0]===state.rule)[2],frame);
 const info=frame==="4h"?us?"美股常规日尾段 2.5 小时，半日市按实际时长。":"沪深 4 小时每天一根，午休不计。":"";
 return `<a class="sc-arena" href="arena/index.html?from=coach"><b>训练闯关</b><span>股票与商品 · 积分挑战</span><strong>去训练 ›</strong></a>`+search()+`<div class="sc-grid sc-overview">${bars(v,v.current)}
 <section class="sc-board sc-setup">${chooser()}
  <div class="sc-signal ${ready?"ready":h?"open":""}"><span>${h?"规则模拟持仓":ready?"入场条件已满足":"等待确认"}</span>
   <strong>${esc(h?v.current.reason:ready?p.action:p.stage)}</strong>
  </div>
  ${rail(stop,p.close,goal,!p.signal&&!h)}
  <button type="button" class="sc-check-link" data-do="conditions" title="查看规则与买卖条件"><b>条件 ${count}/${p.checks.length}</b><span>${h?(h.part?"已部分止盈":"持有 "+h.days+" 根"):'<span class="sc-ratio-label">净盈亏比 </span>'+netR(p.r)}</span>${icon("right",15)}</button>
  ${riskBox(warning)}
  <div class="sc-go">${icoButton("same","练这只票","play","primary","",a.length<state.length+61)}${icoButton("results","看回测","curve")}</div>
  <div class="sc-more"><small>${a.length<state.length+61?"该周期可练历史不足，可缩短练习或换一只。":h?"显示规则模拟仓的保护价和第一目标。":p.signal?"下一开盘模拟执行，跳空可能扩大损失。":"还没有新买点，图中假设价格会随形态重算。"}${info}</small>${action("practiceSettings","练习设置","text")}</div>
 </section></div>
 <div class="sc-grid sc-research" id="sc-results">${stats(v)}${matrix()}</div>
 <div class="sc-grid sc-learning">${exercise()}${signals(p,v.current,true,rule)}</div>
 ${executions(v.reference,"规则成交与原因")}${explain()}`;
}
const sizes=[[.1,"一成 · 10%"],[.25,"四分之一 · 25%"],[.5,"半仓 · 50%"],[.75,"四分之三 · 75%"],[1,"满仓 · 100%"]];
function balance(t){
 const a=t.account;
 return `<div class="sc-wealth"><div><small>模拟总资产 · 初始 10 万</small><strong id="sc-total">${amount(a.total)}</strong></div>
 <div><small>本局盈亏　${pct(t.stats.ret)}</small><b class="${color(a.pnl)}">${signed(a.pnl)}</b></div></div>
 <div class="sc-bal">${metric("可用现金",amount(a.cash))}${metric("持仓市值",amount(a.value))}${metric("当前仓位",((t.holding?.weight||0)*100).toFixed(1)+"%")}</div>
 <details class="sc-ledger"><summary>当前回撤 ${pct(a.drawdown)}　·　盈亏明细</summary><div class="sc-bal">${metric("已实现",signed(a.realized),color(a.realized))}${metric("浮动盈亏",signed(a.floating),color(a.floating))}${metric("已付费用",amount(a.fee))}</div></details>`;
}
function level(key,name,value){
 const stop=key==="stop",opts=stop?[.3,.5,1,1.5,2,3,4,5,6,8,10]:[.5,1,1.5,2,3,4,5,6,8,10,12,15,20];
 const choices=[["","自定价格"],["auto","自动建议"],...opts.map(p=>[p,(stop?"−":"+")+p+"%"])];
 return `<div class="sc-level"><label for="sc-${key}" class="${stop?"fall":"rise"}">${name}</label>
 <select id="sc-${key}-pct" aria-label="${name}比例">${pick(choices,draft[key+"Rate"]??(draft[key]==null?"auto":""))}</select>
 <input id="sc-${key}" type="number" min="0" step="any" inputmode="decimal" value="${esc(draft[key]??value.toFixed(4))}"></div>`;
}
function estimate(){
 const {plan,mine}=ticket,a=mine.account;
 return C.preview(plan.close,Number(draft.stop??ticket.defaultStop.toFixed(4)),Number(draft.goal??ticket.defaultGoal.toFixed(4)),+draft.size||.5,a.cash,a.total);
}
function pricePreview(){
 const pr=estimate();
 if(!pr.valid)return riskBox([pr.warning]);
 const alerts=pr.warning?[pr.warning]:[];
 if(!ticket.plan.signal)alerts.unshift("买点尚未确认，自动价按近期波幅估算");
 const stop=Number(draft.stop??ticket.defaultStop.toFixed(4)),goal=Number(draft.goal??ticket.defaultGoal.toFixed(4)),mark=100*(ticket.plan.close-stop)/(goal-stop);
 return `<div class="sc-rail" aria-hidden="true" style="--at:${mark.toFixed(3)}%"></div><div class="sc-est">${metric("预计投入",amount(pr.amount))}${metric("止损参考亏损","−"+amount(pr.loss),"fall")}${metric("止盈一半净额",signed(pr.half),color(pr.half))}</div>
 <small>现价估算 · 风险占总资产 ${(pr.risk*100).toFixed(2)}% · 净盈亏比 ${netR(pr.rr)}</small>${riskBox(alerts)}`;
}
function buyName(){
 const share=+draft.size||.5;
 return (share===.5?"半仓":share===1?"满仓":Math.round(share*100)+"%")+"买入";
}
function dockInfo(){
 const h=ticket.mine.holding,pr=h?null:estimate();
 const info=h?`<b>持仓 ${(h.weight*100).toFixed(1)}%</b><span class="fall">损 ${fmt(h.stop)}</span><span class="rise">盈 ${fmt(h.goal)}</span>`:
  pr.valid?`<b>预计投入 ${amount(pr.amount)}</b><span class="${pr.risk>=.01?"rise":""}">止损风险 ${(pr.risk*100).toFixed(2)}%</span>`:"检查止盈止损价格";
 return info+icon("edit",16);
}
function refreshPrice(){
 if(!ticket||!$("#sc-preview"))return;
 $("#sc-preview").innerHTML=pricePreview();
 $("#sc-dock-info").innerHTML=dockInfo();
 $("[data-do=order][data-v=buy]").textContent=buyName();
 $("#sc-size").value=String(draft.size??.5);
 for(const b of root.querySelectorAll("[data-do=size]")){
  const on=+b.dataset.v===(+draft.size||.5);b.classList.toggle("on",on);b.setAttribute("aria-pressed",String(on));
 }
 $("#sc-error").textContent="";
}
function ticketFields(){
 const size=draft.size??.5;
 return `<div class="sc-row sc-sizer"><label for="sc-size">买入仓位</label><select id="sc-size">${pick(sizes,size)}</select>${action("auto","恢复自动","text")}</div>
 <div class="sc-sizes" role="group" aria-label="快速选择仓位">${sizes.map(([v],i)=>action("size",["10%","25%","半仓","75%","满仓"][i],v===+size?"on":"",v).replace("<button",`<button aria-pressed="${v===+size}"`)).join("")}</div>
 <div class="sc-prices">${level("stop","止损",ticket.defaultStop)}${level("goal","止盈",ticket.defaultGoal)}</div>
 <div id="sc-preview" aria-live="polite">${pricePreview()}</div>`;
}
function held(t){
 const h=t.holding,a=t.account;
 const extra=C.preview(ticket.plan.close,h.stop,h.goal,1,a.cash,a.total);
 const addLoss=h.canAdd&&extra.valid?a.loss+extra.loss:null;
 return `<div class="sc-metrics">${metric("成本",fmt(h.buy))}${metric("止损",h.stop.toFixed(4),"fall")}${metric("止盈",h.goal.toFixed(4),"rise")}${figure("本笔",h.floating)}</div>
 <small>按原计划价卖完余仓，本局累计盈亏估算　止损 ${signed(a.atStop)}　止盈 ${signed(a.atGoal)}。${h.part?"已部分卖出，余仓维持原计划。":""}</small>
 ${addLoss==null?"":`<details class="sc-add"><summary>补至满仓 · 查看新增风险</summary><p>按现价补仓后，若回落到止损价，预计还会损失 ${amount(addLoss)}，约占总资产 ${(addLoss/a.total*100).toFixed(2)}%。</p>${action("order","用剩余现金补仓","","add")}</details>`}`;
}
function blindBars(v,run,frame){
 if(!v.higher)return bars(v,run,true);
 const n=v.higher.length;
 return n?bars({...v,rows:v.higher,index:n-1,isHigher:true,plan:{}},{events:[]},true):
 `<section class="sc-kline sc-nochart">${selector(state.chart,frame,"chart")}<p>还没走完一根该周期的 K 线。</p><small>按 ${frameName(frame)} 推进 · 决策价 ${fmt(v.plan.close)}</small></section>`;
}
function game(){
 const r=active.round,frame=r.frame||"1d",k=r.decisions.length;
 const v=ticket=C.project({...r,mode:"play",chart:state.chart}),t=v.mine,h=t.holding,latest=t.events.at(-1);
 return `<section class="sc-board sc-running"><div class="sc-round"><div class="sc-row"><h2>${icon("focus",19)}盲练 ${k+1} / ${r.n}</h2>
 ${!k&&r.mode==="random"?`<select id="sc-newframe" aria-label="换周期随机抽取这只票的新时段" title="换周期会为这只票重抽时段">${pick(frames,frame)}</select>`:"<small>"+frameName(frame)+"</small>"}
 ${action("finish","结束并复盘","text","",!k)}</div>
 <progress aria-label="练习进度" max="${r.n}" value="${k}"></progress></div>
 ${balance(t)}${riskBox(t.alerts)}</section>
 <div class="sc-grid sc-practice">${blindBars(v,t,frame)}
 <section class="sc-board sc-trade"><div class="sc-row sc-split"><h2>${h?"持有 "+h.days+" 根":"空仓"} · ${fmt(v.plan.close)}</h2>${icoButton("hint",state.hint?"收起提示":"看规则提示","bulb","text")}</div>
 ${latest?.i===v.index?`<p class="sc-decision">开盘${side(latest.side)} ${fmt(latest.price)}　${amount(latest.money)} · ${esc(latest.why)}</p>`:""}
 ${h?held(t):ticketFields()}
 <div class="sc-dock">
 <div role="alert" class="sc-error" id="sc-error"></div>
 <button type="button" id="sc-dock-info" data-do="ticket">${dockInfo()}</button>
 <div class="sc-actions">${action("order",h?"继续持有":"观望一根","normal","wait")}${h?action("order",t.due==="half"?"止盈一半":"卖出一半",t.due==="half"?"primary":"", "half",!h.canHalf)+action("order","全部卖出",t.due==="sell"?"primary":"", "sell",!h.canSell):action("order",buyName(),"primary","buy")}</div>
 </div>
 <small><b>触线只提醒，卖出由你决定。</b>点选后下一根开盘模拟成交，跳空可能扩大损失。双边各计 0.1%。${r.rule==="limit"?"有信号时受 2R 买入上限约束。":""}${k===r.n-1?"最后一步将进入复盘，余仓按收盘价估值。":""}</small>
 </section></div>
 <div class="sc-row sc-split sc-caption"><span>${ruleName(r.rule)} ${r.mode==="signal"?"· 信号专项":""}</span><small>每步 ${frameName(frame)} · 进度仅存本机</small></div>
 ${state.hint?signals(v.plan,t,false,C.periodText(rules.find(x=>x[0]===r.rule)[2],frame)):""}
 ${t.events.length?executionsPlain(t):""}${explain()}`;
}
function executionsPlain(t){
 return `<section class="sc-board"><h2>本轮成交</h2>${t.events.slice().reverse().map(e=>`<p>${esc(e.date)} · ${side(e.side)} ${fmt(e.price)} · ${amount(e.money)} · ${esc(e.why)} ${e.pnl==null?"":pct(e.pnl)}</p>`).join("")}</section>`;
}
function reviewPage(){
 const s=review.round,v=C.project({...s,mode:"review",index:state.cursor}),j=v.mine.journal;
 return `<section class="sc-board sc-recap">
 <div class="sc-row sc-split"><h2>${showName(review.sym)}</h2>${icoButton("again","同题重练","undo","primary")}</div>
 <small>${ruleName(s.rule)} · ${frameName(s.frame)} · 已练 ${s.decisions.length} / ${s.n} 根 · 策略回撤 ${pct(v.reference.stats.dd)}</small>
 <div class="sc-recap-bal">${balance(v.mine)}</div>${riskBox(v.mine.alerts)}
 <div class="sc-row sc-split">${action("tab","全部复盘","text","history")}${action("symbol","看这只票的完整回测","text",review.sym)}</div></section>
 <div class="sc-grid sc-review">${bars(v,v.mine)}<section class="sc-board sc-summary">${sectionTitle("book","本局回顾")}
 ${v.summary.map(x=>`<p>${esc(x)}</p>`).join("")}
 <textarea id="sc-reflect" aria-label="复盘心得" rows="3" maxlength="800" placeholder="写下复盘心得，自动保存在本机">${esc(review.note)}</textarea>
 <small>图中标记为我的模拟成交，下方可核对规则交易。</small></section></div>
 <div class="sc-grid sc-research">${stats(v)}<section class="sc-board"><h2>逐根复盘 <small>点日期回到决策时</small></h2>
 <div class="sc-events">${j.map(e=>`<div class="sc-event ${e.i===v.index?"selected":""}">${action("jump",e.date,"text",e.i)} <b>我 · ${side(e.side)}</b>　规则 · ${side(e.expected)} ${e.hint?"看过提示":""}
 <p>${esc(e.tip)}</p><small>决策时总资产 ${amount(e.total)} · 仓位 ${(e.weight*100).toFixed(1)}%</small>${riskBox(e.alerts)}${e.note?`<p>当时写下　${esc(e.note)}</p>`:""}${e.stop?`<small>保护 ${fmt(e.stop)} · 目标 ${fmt(e.goal)}</small>`:""}</div>`).join("")}</div></section></div>
 ${signals(v.plan,v.current)}<div class="sc-grid sc-even">${executions(v.mine,"我的成交")}${executions(v.reference,"规则成交")}</div>${explain()}`;
}
function historyPage(){
 return `<section class="sc-board sc-history"><div class="sc-row sc-split">${sectionTitle("book","复盘簿")}${icoButton("blind","新一轮盲练","shuffle","primary")}</div>
 ${hist.length?`<div class="sc-bal">${metric("保留局数",hist.length)}${metric("盈利局数",hist.filter(x=>x.score>0).length,"rise")}${metric("练习步数",hist.reduce((n,x)=>n+x.round.decisions.length,0))}</div>`:""}
 <small>本浏览器保留最近 20 轮，包含当时的行情快照和笔记。不会上传或同步到其他设备。</small>
 ${active?`<div class="sc-row sc-split sc-resume"><b>上次练习 · ${active.round.decisions.length} / ${active.round.n} 根 · ${frameName(active.round.frame)}</b>${icoButton("resume","继续练习","play","text")}</div>`:""}</section>
 ${hist.length?`<div class="sc-grid sc-even">${hist.map((x,i)=>`<section class="sc-board sc-record"><div class="sc-row sc-split"><h2>${showName(x.sym)}</h2><b class="${color(x.score)}">${pct(x.score)}</b></div>
 <small>${esc(x.round.a[x.round.start][0])} 起 · ${x.round.decisions.length} 根 · ${frameName(x.round.frame)} · ${ruleName(x.round.rule)}</small>
 ${x.note?`<p>${esc(x.note)}</p>`:""}
 <div class="sc-row">${action("review","打开复盘","primary",i)}${action("retake","同题重练","",i)}${action("delete","删除","text",i)}</div></section>`).join("")}</div>`:
 `<section class="sc-board sc-empty"><span>${icon("curve",36)}</span><h2>等待你的第一局</h2><p>完成一次盲练后，在这里回看每根 K 线的判断和盈亏。</p>${action("lesson","试试第一道入门题","text","case1")}</section>`}`;
}
function releaseChart(){
 chartResize?.disconnect();chartResize=null;chartData=null;
 if(root)$("dialog.sc-focus")?.close();
}
function render(){
 if(!root)return;
 releaseChart();
 let body;
 try{body=state.view==="play"?game():state.view==="review"?reviewPage():state.view==="history"?historyPage():study()}
 catch(e){warn=e.message||"无法显示记录";state.view="history";body=historyPage()}
 root.dataset.screen=state.view;
 root.innerHTML=nav()+(warn?`<div class="sc-board caution" role="alert">${esc(warn)}</div>`:"")+body;
 if(state.expanded&&$("#sc-chart")){
  const dlg=document.createElement("dialog");
  dlg.className="sc-focus";dlg.setAttribute("aria-label","K 线大图");
  dlg.oncancel=e=>{e.preventDefault();closeFocus()};
  root.appendChild(dlg);dlg.appendChild($(".sc-kline"));dlg.showModal();
 }else state.expanded=false;
 bindInspector();
}
function closeFocus(){
 state.expanded=false;render();$(".sc-enlarge")?.focus({preventScroll:true});
}
function setRule(id){state.rule=id;state.cursor=null;render()}
function showError(e){
 const area=$("#sc-error");if(area){area.textContent=e.message;return}
 warn=e.message;render();startView();
}
async function again(x){
 if(active?.round.decisions.length&&!await askReplace())return;
 if(active?.round.decisions.length)archive();
 active={sym:x.sym,round:{...x.round,decisions:[]},created:Date.now(),draft:{},note:"",hint:false};play();
}
function jump(index,scroll=true){
 state.cursor=Number(index);render();
 if(scroll)$(".sc-kline")?.scrollIntoView({block:"center"});
}
async function clicked(e){
 const btn=e.target.closest("button[data-do]");
 if(!btn||btn.disabled)return;
 const {do:key,v}=btn.dataset;warn="";
 try{
  switch(key){
   case "symbol":await openStock(v,false,state.view==="review"?(review.round.frame||"1d"):state.frame);startView();break;
   case "frame":
    if(!C.FRAMES.includes(v))break;
    if(session)await openStock(session.sym,false,v);
    else{state.frame=v;render()}
    break;
   case "chart":state.chart=v;render();break;
   case "size":draft.size=+v;refreshPrice();remember();break;
   case "ticket":$(".sc-trade")?.scrollIntoView({block:"start"});break;
   case "conditions":$(".sc-plan")?.scrollIntoView({block:"start"});break;
   case "practiceSettings":$(".sc-training")?.scrollIntoView({block:"start"});break;
   case "results":$("#sc-results")?.scrollIntoView({block:"start"});break;
   case "focus":if(state.expanded)closeFocus();else{state.expanded=true;render()}break;
   case "ma":case "levels":state[key]=!state[key];render();break;
   case "auto":draft={size:draft.size??.5};remember();render();break;
   case "flip":await drawRandom(false);break;
   case "tab":
    if(v==="play"){if(active)play();else await drawRandom(true)}
    else if(v==="history"){state.view="history";render();startView()}
    else if(!session)await openStock("sh600519");else{state.view="study";state.cursor=null;render();startView()}
    break;
   case "rule":setRule(v);$(".sc-plan")?.scrollIntoView({block:"center"});break;
   case "jump":jump(v,!btn.closest(".sc-step"));break;
   case "same":case "signal":case "date":await begin(session.sym,session.a,key==="same"?"random":key);break;
   case "blind":await drawRandom(true);break;
   case "lesson":await lesson(v);break;
   case "hint":state.hint=!state.hint;remember();render();if(state.hint)$(".sc-plan")?.scrollIntoView({block:"start"});break;
   case "finish":finish();break;
   case "order":submit(v);break;
   case "resume":play();break;
   case "review":review=hist[+v];state.view="review";state.cursor=null;render();startView();break;
   case "again":await again(review);break;
   case "retake":await again(hist[+v]);break;
   case "delete":if(await askCoach("删除这局复盘？","这局的记录和笔记会一起移除，删除后无法恢复。","删除复盘")){hist.splice(+v,1);save();render()}break;
  }
 }catch(error){showError(error)}
}
function input(e){
 const id=e.target.id,value=e.target.value;
 if(id==="sc-q"){
  query=value;$("#sc-match").innerHTML=value.trim()?matches(value).map(x=>action("symbol",nameOf(x.sym)+"　"+code(x.sym)+" · "+ex(x.sym),"",x.sym)).join(""):"";
 }
 if(["sc-stop","sc-goal"].includes(id)){
  const k=id.slice(3);
  draft[k]=value;draft[k+"Rate"]="";$("#"+id+"-pct").value="";
  refreshPrice();remember();
 }
 if(id==="sc-reflect"){review.note=value;save()}
}
function changed(e){
 const v=e.target.value;
 switch(e.target.id){
  case "sc-newframe":void changePractice(v);break;
  case "sc-size":draft.size=+v;refreshPrice();remember();break;
  case "sc-stop-pct":case "sc-goal-pct":{
   const k=e.target.id.split("-")[1],stop=k==="stop";
   draft[k+"Rate"]=v;
   if(v){
    const price=v==="auto"?(stop?ticket.defaultStop:ticket.defaultGoal):ticket.plan.close*(1+(stop?-1:1)*Number(v)/100);
    draft[k]=price.toFixed(4);$("#sc-"+k).value=draft[k];
   }else $("#sc-"+k).focus();
   refreshPrice();remember();break;
  }
  case "sc-rule":setRule(v);break;
  case "sc-span":state.span=+v;state.cursor=null;comparison=null;render();break;
  case "sc-day":jump(v,false);break;
  case "sc-n":state.length=+v;state.date="";render();break;
  case "sc-date":state.date=v.replace("T"," ");break;
  case "sc-market":state.market=v;break;
  case "sc-zoom":state.zoom=+v;render();break;
 }
}
function unmount(){
 serial++;dismissCheck?.();
 releaseChart();ticket=null;
 if(root){root.oninput=root.onchange=root.onclick=root.onsubmit=null;root=null}
}
async function mount(el,id,tab){
 unmount();root=el;root.className="sc";state=newState();session=null;comparison=null;query="";warn="";restore();
 root.onclick=clicked;root.oninput=input;root.onchange=changed;root.onsubmit=e=>{e.preventDefault();if(query.trim())openStock(query)};
 const stamp=++serial;busy("载入个股练习");
 try{
  if(!library)library=await read("coach-index.json");
  if(stamp!==serial||!root)return;
  lookup=new Map(library.list.map(x=>[x.sym,x]));
  if(id==="review"){state.view="history";render()}
  else if(id==="case1"||id==="case2")await lesson(id);
  else if(id==="random"){if(active)play();else await drawRandom(true)}
  else await openStock(id||"sh600519",tab==="practice");
 }catch(e){
  if(!root||root!==el)return;
  if(library){showError(e);return}
  root.innerHTML=`<section class="sc-board"><p>${esc(e.message)}</p><a href="#/">返回首页</a></section>`;
 }
}
window.StockCoach={mount,unmount};
})();
