/* 多周期研习 · 纯函数，网页和 iOS JavaScriptCore 共用。
 * 行格式 [ISO日期, 开, 高, 低, 收, 量]。所有窗口均只读取当时已经收盘的 K 线。
 * 结构教学近似，不代表博主原始交易清单。按收盘作决定，在下一根开盘模拟执行。
 */
(function (root) {
"use strict";
const F=.001, LAST=40, RULES=[
 ["strict","箱底收回 · 2R","马马咯的结构观察 × 铁律的盈亏比。前 20 日箱体上下沿交替至少 4 次，盘中跌破箱底又收回，最高没碰箱顶，扣费后空间至少是风险的 2 倍。"],
 ["vol","放量收回 · 2R","在箱底收回与 2R 的基础上，要求当日量超过此前 20 日成交量中位数。看收回时是否有量配合。"],
 ["week","上周低点 · 2R","跌破上一个自然周的最低价又收回，当日未到上周高点，扣费后至少 2R。上周须有至少两根日线。"],
 ["pull","突破后回踩","阳线实体至少 2/3 越过箱顶，收在日内上四分之一区域。10 日内回踩原箱顶附近且收盘守住，后续阳线收过前日高点及突破以来所有收盘。目标为一倍箱高，要求净空间为正。"],
 ["box","箱底收回 · 不限 R","保留反复触边与跌破收回，去掉 2R 筛选。用来对照空间不足的交易。"],
 ["limit","收回 · 限价对照","按箱底收回 2R 发出信号，用保留 2R 的最高价计算数量。次日开盘高于上限则放弃，盘中不补。"]
];
const last=x=>x[x.length-1], min=(a,k)=>Math.min(...a.map(x=>x[k])), max=(a,k)=>Math.max(...a.map(x=>x[k]));
const ratio=(p,s,t)=>((t*(1-F)-p*(1+F))/(p*(1+F)-s*(1-F)));
const fmt=n=>Number(n).toFixed(n<10?3:2);
const week=d=>Math.floor((Date.parse(d.slice(0,10)+"T00:00:00Z")/86400000+3)/7);
function check(a,allowSplit=false) {
 if(!Array.isArray(a)||a.length<61||a.length>4000)throw Error("有效 K 线不足 61 根，换只股票或稍后重试");
 let prev;
 for(const b of a){
  if(!Array.isArray(b)||b.length!==6)throw Error("行情格式不完整");
  const [d,o,h,l,c,v]=b;
  if(typeof d!=="string"||!/^\d{4}-\d\d-\d\d(?: (?:[01]\d|2[0-3]):[0-5]\d)?$/.test(d)||!Number.isFinite(week(d))||new Date(d.slice(0,10)+"T00:00:00Z").toISOString().slice(0,10)!==d.slice(0,10)||d.length!==a[0][0].length||!b.slice(1).every(Number.isFinite)||l<=0||h<Math.max(o,c)||l>Math.min(o,c)||v<0||prev&&d<=prev[0])throw Error("K 线顺序或价格异常，暂不回测");
  if(!allowSplit&&prev&&Math.max(o/prev[4],prev[4]/o)>1.7)throw Error("检测到异常跳空，复权待核，暂不回测");
  prev=b;
 }
 return a;
}
function features(a) {
 const weeks=new Map();let setup=null;
 return a.map((b,i)=>{
  const [date,o,h,l,c,v]=b,w=week(date);
  if(!weeks.has(w))weeks.set(w,[]);
  weeks.get(w).push(b);
  if(i<20)return null;
  const past=a.slice(i-20,i),L=min(past,3),H=max(past,2),W=H-L;
  const vols=past.map(x=>x[5]).sort((x,y)=>x-y);
  const vr=vols[0]>0&&v>0?v*2/(vols[9]+vols[10]):null;
  let visits=0,side=0,atr=0;
  past.forEach((x,j)=>{
   const bot=x[3]<=L+.25*W+1e-10,top=x[2]>=H-.25*W-1e-10;
   if(bot!==top&&side!==(top?1:-1)){side=top?1:-1;visits++}
   const prev=(a[i-21+j]||x)[4];atr+=Math.max(x[2],prev)-Math.min(x[3],prev);
  });
  const prior=weeks.get(w-1)||[];
  const info={L,H,visits,vr,atr:atr/20,prior:prior.length>=2&&prior[0][0].slice(0,10)!==last(prior)[0].slice(0,10)?[min(prior,3),max(prior,2)]:null};
  if(setup){
   const s=setup;
   if(i-s.br>10||c<s.level||c>=s.target)setup=null;
   else if(s.touch==null){if(l<=s.level+s.width*.1)s.touch=i}
   else if(c>o&&c>a[i-1][2]&&c>max(a.slice(s.br,i),4)){
    info.pull={...s,stop:.996*min(a.slice(s.touch,i+1),3)};setup=null;
   }
  }
  if(!setup&&W>0&&c>o&&c>H&&c-Math.max(o,H)>=(c-o)*2/3&&c>=l+.75*(h-l)&&c<2*H-L)
   setup={level:H,width:W,target:2*H-L,br:i,touch:null};
  info.setup=setup?{...setup}:null;
  return info;
 });
}
function plan(b,z,rule) {
 const [,o,h,l,c]=b;
 let low=z.L,goal=z.H,stop=l*.996,reasons=[],ready=false,stage="",checks=[];
 function test(ok,title){checks.push({ok:!!ok,title});if(!ok)reasons.push(title)}
 if(rule==="pull"){
  const s=z.pull||z.setup;
  low=s?s.level:z.H;goal=s?s.target:2*z.H-z.L;
  stop=z.pull?z.pull.stop:Math.min(l,low)*.996;
  test(s,"阳线有效突破前 20 日箱顶");
  test(s&&s.touch!=null,"10 日内回踩并守住原箱顶");
  test(z.pull,"回踩后再收阳，收过前高与突破以来最高收盘");
  stage=s?s.touch!=null?"回踩后等确认":"突破后等回踩":"等有效突破";
 }else{
  if(rule==="week"){
   if(z.prior)[low,goal]=z.prior;
   test(z.prior,"上周至少有两个交易日");
  }else test(z.visits>=4,"箱体上下沿交替至少 4 次（当前 "+z.visits+" 次）");
  test(l<low&&c>low,"最低跌破 "+fmt(low)+" 后收盘站回");
  test(h<goal,"当日最高低于 "+fmt(goal));
  if(rule==="vol")test(z.vr!=null&&z.vr>1,"成交量超过前 20 日中位数");
  stage=c<=low?"等收回支撑":l>=low?"等跌破后收回":"等结构确认";
 }
 const r=ratio(c,stop,goal),cap=(goal+2*stop)*(1-F)/(3*(1+F));
 if(rule!=="box")test(rule==="pull"?r>0:r>=2,rule==="pull"?"扣费后到目标仍有正空间":"扣费后空间至少 2R");
 ready=!reasons.length;
 if(!ready&&stage==="等结构确认"&&reasons.length===1)stage=reasons[0];
 const noWeek=rule==="week"&&!z.prior;
 return {signal:ready,stage:ready?"收盘条件已满足":noWeek?"等完整周线":stage,checks,
  low:noWeek?null:low,stop:noWeek?null:stop,goal:noWeek?null:goal,cap:noWeek||rule==="box"||rule==="pull"?null:cap,
  r:noWeek?null:r,vr:z.vr,close:c,atr:z.atr,
  action:ready?(rule==="limit"?"次日开盘不高于 "+fmt(cap)+" 才模拟入场":"次日开盘模拟入场，跳空可能改变盈亏比"):"暂不入场 · "+reasons.join("、"),
  entry:ready?"下一交易日开盘":"等待确认"};
}
function prepare(a,rule){
 if(!RULES.some(r=>r[0]===rule))throw Error("找不到该练习规则");
 check(a);
 const f=features(a);return f.map((x,i)=>x?plan(a[i],x,rule):null);
}
const CAPITAL=100000;
const FRAMES=["15m","1h","4h","1d"];
const SHORT_US=new Set(["2024-07-03","2024-11-29","2024-12-24","2025-07-03","2025-11-28","2025-12-24","2026-11-27","2026-12-24","2027-11-26","2028-07-03","2028-11-24"]);
const minutes=d=>Number(d.slice(11,13))*60+Number(d.slice(14,16));
const stamp=(d,m)=>d.slice(0,10)+" "+String(Math.floor(m/60)).padStart(2,"0")+":"+String(m%60).padStart(2,"0");
function periodText(s,frame){
 if(!frame||frame==="1d")return s;
 return s.replaceAll("次日开盘","下一根开盘").replaceAll("下一交易日开盘","下一根开盘").replaceAll("当日","本根")
  .replaceAll("两根日线","两个交易日").replaceAll("20 日","20 根").replaceAll("10 日","10 根").replaceAll("日内上","本根上").replaceAll("前日","前一根")
  .replaceAll("40 个交易日","40 根 K 线").replaceAll("日线","K 线");
}
// All timestamps are local session END times. Never merge overnight, over a missing bar, or into an unclosed bucket.
function interval(rows,frame,us,source=frame==="15m"?"15m":"1h",cutoff=""){
 if(frame===source&&source==="1d")return check(rows);
 if(!["15m","1h","4h"].includes(source)||FRAMES.indexOf(frame)<FRAMES.indexOf(source))throw Error("没有可用的更细周期，不能从长周期反推价格");
 const step=source==="15m"?15:source==="4h"?240:60, width={"15m":15,"1h":60,"4h":240,"1d":1440}[frame];
 let lastStamp="",group=[],prev="",result=[];
 for(const b of rows){
  const date=b[0].slice(0,10),short=us&&SHORT_US.has(date),end=us?(short?780:960):900;
  let t=minutes(b[0]);
  if(short&&step===60&&t===810)t=780; // Sina reports 13:30 for the 12:30–13:00 holiday stub.
  if(!Number.isFinite(t)||t<=570||t>end||(!us&&t>690&&t<=780))continue;
  const label=stamp(date,t);
  if(cutoff&&label>cutoff)continue;
  if(label<=lastStamp)throw Error("分钟行情时间重复或倒序");
  lastStamp=label;
  const elapsed=t-570-(!us&&t>780?90:0),total=us?end-570:240;
  if(elapsed%step&&elapsed!==total)throw Error("分钟行情没有对齐交易时段");
  const stop=Math.min(Math.ceil(elapsed/width)*width,total),start=Math.floor((elapsed-1)/width)*width;
  const id=date+"-"+start;
  if(id!==prev){group=[];prev=id}
  if(elapsed!==Math.min(start+(group.length+1)*step,total)){group=[];continue}
  group.push(b);
  if(elapsed!==stop)continue;
  result.push([frame==="1d"?date:label,group[0][1],max(group,2),min(group,3),b[4],group.reduce((v,r)=>v+r[5],0)]);
 }
 return result;
}
function rollup(rows,frame,us,cutoff=""){
 if(frame==="1d")return check(rows);
 if(!Array.isArray(rows)||rows.length>4000||!FRAMES.includes(frame))throw Error("行情长度或周期异常");
 rows=rows.filter(r=>!cutoff||r[0]<=cutoff||us&&SHORT_US.has(r[0].slice(0,10))&&r[0].endsWith("13:30")&&stamp(r[0],780)<=cutoff);
 if(rows.length>=61)check(rows,true);
 // If a corporate action causes an exceptional discontinuity, keep only the more recent contiguous history.
 let cut=0;
 for(let i=1;i<rows.length;i++)if(Math.max(rows[i][1]/rows[i-1][4],rows[i-1][4]/rows[i][1])>1.7)cut=i;
 return check(interval(rows.slice(cut),frame,us,frame==="15m"?"15m":"1h",cutoff));
}
function preview(price,stop,goal,share=.5,cash=CAPITAL,nav=CAPITAL){
 if(!(price>0&&stop>0&&stop<price&&goal>price&&share>0&&share<=1&&[price,stop,goal,share,cash,nav].every(Number.isFinite)))
  return {valid:false,warning:"止损应低于当前价，止盈应高于当前价。"};
 const amount=cash*share,units=amount/(price*(1+F)),loss=amount-units*stop*(1-F),gain=units*goal*(1-F);
 const profit=gain-amount,rr=profit/loss,risk=loss/nav,notes=[];
 if(risk>=.01)notes.push("参考损失达到总资产的 "+(risk*100).toFixed(2)+"%，可缩小仓位");
 if(rr<2-1e-9)notes.push("扣费后不足 2R");
 if(profit<=0)notes.push("目标涨幅无法覆盖双边费用");
 return {valid:true,amount,loss,profit,half:profit/2,risk,rr,warning:notes.join(" · ")};
}
function warnLevels(b,h,dd,locked){
 const notes=[];
 if(h){
  const stop=b[3]<=h.stop,goal=b[2]>=h.goal,close=b[4];
  if(stop&&goal)notes.push("同一根同时触及止损和止盈，先后未知");
  else if(stop)notes.push(b[1]<=h.stop?"开盘已到或跌破止损位":close<=h.stop?"已到止损位":"盘中触及止损，收线已收回");
  else if(goal)notes.push(close>=h.goal?"到达止盈位，可手动减半":"盘中曾到止盈，收线已回落");
  else{
   if((close-h.stop)/close<=.01)notes.push("距止损仅 "+((close-h.stop)/close*100).toFixed(2)+"%");
   if((h.goal-close)/close<=.01)notes.push("距止盈仅 "+((h.goal-close)/close*100).toFixed(2)+"%");
  }
  if(h.days>=LAST)notes.push("已持有至少 40 根，复查持仓计划");
  if(locked)notes.push("沪深当日新买部分暂不可卖，收盘后可安排次日卖出");
 }
 if(dd<=-.10+1e-10)notes.push("当前账户回撤达到 10% 风险线");
 else if(dd<=-.08+1e-10)notes.push("账户回撤接近 10% 风险线");
 return notes;
}
function simulate(a,ps,start,rule,decisions,us=false){
 let cash=1,q=0,pos=null,job=null,peak=1,dd=0,worst=0,wins=0,count=0,signals=0,net=0,fees=0,realized=0;
 const events=[],curve=[],journal=[],manual=Array.isArray(decisions),intra=a[0][0].length>10;
 const basis=a[start+1]?a[start+1][1]:a[start][4];
 let unlocked=0;
 for(let i=start;i<a.length;i++){
  const b=a[i],p=ps[i],o=b[1],c=b[4],at=i-start;
  const session=b[0].slice(0,10);
  if(!pos||!intra||us||pos.lastBuy!==session)unlocked=q;
  if(job){
   let side=job.side,why=job.why,pnl=null,stop=pos?.stop??job.stop,goal=pos?.goal??job.goal,weight=0,money=0;
   if(side==="buy"||side==="add"){
    const units=job.share?cash*job.share/(o*(1+F)):job.qty;
    const cost=units*o*(1+F);
    if(job.limit&&o>job.limit+1e-10){why="高开超出 2R 上限，跳过";side="skip"}
    else if(cost>cash+1e-9||!(cost>0)){why="开盘金额不足，跳过";side="skip"}
    else{
     money=cost;weight=o*units/(cash+q*o);cash=Math.max(0,cash-cost);fees+=units*o*F;
     if(pos){
      pos.buy=(q*pos.buy+units*o)/(q+units);
      pos.cost+=cost;pos.lastBuy=session;
     }else pos={entry:i,buy:o,stop,goal,part:false,cost,paid:0,initial:stop,lastBuy:session};
     q+=units;
     if(o<=stop||o>=goal)why+=" · 跳空越过计划位";
    }
   }else if(pos){
    const amount=side==="half"?q/2:q;
    if(intra&&!us&&amount>unlocked+1e-12)throw Error("当日买入部分尚不可卖");
    weight=amount*o/(cash+q*o);fees+=amount*o*F;
    const proceeds=amount*o*(1-F);money=proceeds;realized+=proceeds-amount*pos.buy*(1+F);
    pos.paid+=proceeds;cash+=proceeds;q-=amount;unlocked=Math.max(0,unlocked-amount);
    if(side==="half"){pos.part=true;if(!job.self)pos.stop=Math.max(pos.buy,pos.stop)}
    else{pnl=pos.paid/pos.cost-1;count++;wins+=Number(pnl>0);net+=pnl;pos=null;q=0}
   }
   events.push({i,signal:i-1,date:b[0],when:a[i-1][0],side,why,price:o,stop,goal,protectedStop:pos?.stop??stop,costPrice:pos?.buy??o,pnl,weight,money:money*CAPITAL});
   job=null;
  }
  const nav=cash+q*c;
  worst=Math.max(worst,1-(cash+q*b[3])/peak);peak=Math.max(nav,peak);dd=Math.max(dd,1-nav/peak);
  curve.push([nav-1,i===start?0:c*(1-F)/(basis*(1+F))-1]);
  if(p.signal)signals++;
  // A decision at the session close fills at the next opening. No price data from that opening is consulted here.
  if(!intra||us||minutes(b[0])===900)unlocked=q;
  let expected="wait",why="等待条件",automatic=false;
  if(pos){
   if(c<=pos.stop){expected="sell";why=pos.stop>pos.initial?"成本保护":"收盘触及止损";automatic=true}
   else if(i-pos.entry+1>=LAST){expected="sell";why=intra?"达到 40 根 K 线":"达到 40 个交易日";automatic=true}
   else if(!pos.part&&c>=pos.goal){expected="half";why="到达第一目标";automatic=true}
   else why="未到离场条件";
   if(automatic&&unlocked+1e-12<(expected==="half"?q/2:q)){expected="wait";why="当日新买暂不可卖";automatic=false}
  }else if(p.signal){expected="buy";why="收盘信号确认"}
  const decision=manual?decisions[at]:null;
  if(manual&&!decision)continue;
  const self=!!decision&&decision.legacy!==true;
  const selected=decision?.size??.5;
  let side=decision?decision.side:expected;
  if(!["buy","add","half","sell","wait"].includes(side)||side==="buy"&&pos||["sell","half","add"].includes(side)&&!pos||
     side==="half"&&pos.part&&!self||side==="add"&&(!self||pos.part||cash<1e-8))
   throw Error("当前仓位不允许这项操作");
  if(self&&![.1,.25,.5,.75,1].includes(selected))throw Error("请选择有效仓位");
  if((side==="half"&&q/2>unlocked+1e-12)||(side==="sell"&&q>unlocked+1e-12))throw Error("当日买入部分暂不可卖");
  // Keep historic 4.14 decisions reproducible. New decisions are always manual, including after a breach.
  if(!self&&automatic&&side==="wait")side=expected;
  if(!self&&automatic&&expected==="sell"&&side!=="sell")throw Error("已触发退出，请执行卖出或选择按计划继续");
  const stop=pos?pos.stop:decision?decision.stop:p.stop,goal=pos?pos.goal:decision?decision.goal:p.goal;
  if((side==="buy"||side==="add")&&(!(stop>0&&stop<c&&goal>c)||!Number.isFinite(goal)))throw Error("止损应低于收盘价，止盈应高于收盘价");
  let tip=side===expected?(side==="wait"?(pos?"按计划持有":"等待有效形态"):"符合当时条件"):
   side==="buy"?"提前入场 · "+p.action:side==="add"?"主动加仓，复查总风险":expected==="buy"?"错过收线信号":
   side==="wait"?"收到提示后继续持有 · "+why:side==="sell"?"主动离场，核对原计划":"手动减半，检查余仓风险";
  if(side==="buy"&&ratio(c,stop,goal)<2)tip+=" · 计划空间不足 2R";
  if(side==="buy"&&manual&&p.signal&&(Math.abs(p.stop-stop)>.0001||Math.abs(p.goal-goal)>.0001))tip+=" · 自订保护位或目标";
  if(manual)journal.push({i,date:b[0],side,expected,tip,why,total:nav*CAPITAL,weight:q*c/nav,
    alerts:warnLevels(b,pos?{...pos,days:i-pos.entry+1}:null,nav/peak-1,unlocked+1e-12<q),
    note:String(decision.note||"").slice(0,180),hint:!!decision.hint,
    stop:side==="buy"||pos?stop:null,goal:side==="buy"||pos?goal:null});
  if(side!=="wait"){
   job={side,why:side===expected?why:side==="buy"?"自主试仓":side==="add"?"补至满仓":side==="half"?"主动减半":"主动离场",stop,goal,self};
   if(side==="buy"||side==="add"){
    job.limit=rule==="limit"&&p.signal?(goal+2*stop)*(1-F)/(3*(1+F)):null;
    const px=(job.limit||c)*(1+F);
    if(self)job.share=side==="add"?1:selected;
    else job.qty=Math.min(.005*cash/(px-stop*(1-F)),.25*cash/px);
   }
  }
 }
 const final=last(a)[4],total=cash+q*final;
 const holding=pos?{...pos,days:a.length-pos.entry,weight:q*final/total,floating:(pos.paid+q*final)/pos.cost-1,
     canHalf:q/2<=unlocked+1e-12,canSell:q<=unlocked+1e-12,canAdd:cash>1e-8&&!pos.part&&final>pos.stop&&final<pos.goal}:null;
 const due=holding?(final<=holding.stop||holding.days>=LAST?"sell":!holding.part&&final>=holding.goal?"half":"wait"):"wait";
 const account={total:total*CAPITAL,cash:cash*CAPITAL,value:q*final*CAPITAL,realized:realized*CAPITAL,
   floating:(total-1-realized)*CAPITAL,pnl:(total-1)*CAPITAL,drawdown:total/peak-1,fee:fees*CAPITAL,
   atStop:pos?(cash+q*pos.stop*(1-F)-1)*CAPITAL:null,atGoal:pos?(cash+q*pos.goal*(1-F)-1)*CAPITAL:null,
   loss:pos?Math.max(0,final-pos.stop*(1-F))*q*CAPITAL:0};
 const alerts=warnLevels(last(a),holding,account.drawdown,holding&&!holding.canSell);
 return {signals,events,journal,curve,holding,due,account,alerts,
  next:job?job.side:"wait",reason:job?job.why:holding?"继续持有":"保持空仓",
  stats:{start:a[start][0],end:last(a)[0],days:a.length-start,ret:last(curve)[0],benchmark:last(curve)[1],dd:-dd,worst:-worst,count,wins,signals,win:count?wins/count:null,avg:count?net/count:null,fees}};
}
// Preserve the exact exercise. Warmup and the decision count are fixed before the first action.
function make(a,rule,n,mode="random",date="",seed=Math.random(),frame="1d",us=false){
 check(a);
 if(!FRAMES.includes(frame)||((frame==="1d")!==(a[0][0].length===10)))throw Error("周期和行情不一致");
 n=Number(n);if(![20,40,60].includes(n))throw Error("请选择 20、40 或 60 根");
 const lastStart=a.length-1-n,first=60;
 if(lastStart<first)throw Error("历史不足，请缩短练习长度");
 let candidates=[];
 if(mode==="date"){
  const i=a.findIndex(b=>b[0]>=date);
  if(!date||i<first||i>lastStart)throw Error("起点请选择 "+a[first][0]+" 至 "+a[lastStart][0]+" 之间");
  candidates=[i];
 }else{
  const ps=mode==="signal"?prepare(a,rule):null;
  for(let i=first;i<=lastStart;i++)if(!ps||ps[i].signal)candidates.push(i);
 }
 if(!candidates.length)throw Error("这段历史没有符合规则且剩余 K 线足够的信号。可以换规则或随机起点");
 const ix=candidates[Math.min(candidates.length-1,Math.floor(seed*candidates.length))];
 // Preserve enough context for the previous week across both markets.
 const cut=Math.max(0,ix-(frame==="15m"?290:frame==="1h"?100:80));
 return {a:a.slice(cut,ix+n+1),start:ix-cut,n,rule,mode,frame,us,decisions:[]};
}
function project(req){
 const {a,rule="strict",start=0,decisions=[],span=250,mode="study"}=req;
 const frame=req.frame||"1d",us=!!req.us;
 const training=mode!=="study",blind=mode==="play";
 const from=training?start:Math.max(20,a.length-(Number(span)||a.length));
 if(training&&(start<60||start+decisions.length>=a.length))throw Error("练习进度不完整");
 const rows=training?a.slice(0,start+decisions.length+1):a;
 const ps=prepare(rows,rule);
 // Only saved 4.14 actions lack both frame and size. Preserve those historical fills without enabling new automatic orders.
 const actions=training&&!req.frame?decisions.map(d=>d.size==null?{...d,legacy:true}:d):decisions;
 const mine=training?simulate(rows,ps,from,rule,actions,us):null;
 const ref=blind?null:simulate(rows,ps,from,rule,null,us);
 const index=Math.max(from,Math.min(rows.length-1,blind?rows.length-1:req.index??(rows.length-1)));
 const p=ps[index];
 const now=mine||ref;
 const scale=blind?100/a[start][4]:1;
 const volumeScale=blind?100/Math.max(1,a[start][5]):1;
 const sliced=rows.slice(0,index+1);
 const current=blind?mine:index===rows.length-1?ref:simulate(sliced,ps,from,rule,null,us);
 const mark=blind?i=>i===start?"起点":(frame==="1d"?"D":"K")+(i-start):i=>rows[i][0];
 const shown=rows.map((b,i)=>[mark(i),...b.slice(1,5).map(x=>x*scale),b[5]*volumeScale]);
 let hint=p;
 if(blind){
  // Produce hints in the anonymised price system. Original prices and dates never reach a blind view.
  const z=features(sliced)[index];
  hint=plan(shown[index],{...z,L:z.L*scale,H:z.H*scale,atr:z.atr*scale,
     prior:z.prior&&z.prior.map(x=>x*scale),setup:z.setup&&{...z.setup,level:z.setup.level*scale,target:z.setup.target*scale},
     pull:z.pull&&{...z.pull,level:z.pull.level*scale,target:z.pull.target*scale,stop:z.pull.stop*scale}},rule);
 }
 if(frame!=="1d")hint={...hint,checks:hint.checks.map(x=>({...x,title:periodText(x.title,frame)})),stage:periodText(hint.stage,frame),action:periodText(hint.action,frame),entry:periodText(hint.entry,frame)};
 let stop0=hint.stop,goal0=hint.goal;
 if(!hint.signal||!(goal0>hint.close)){
  const daily=frame==="1d",risk=Math.min(hint.close*(daily ? .10 : .06),Math.max(hint.atr*1.2,hint.close*(daily ? .015 : .003)));
  stop0=hint.close-risk;
  goal0=3*hint.close*(1+F)/(1-F)-2*stop0;
 }
 // Keep the displayed four-decimal preset on the correct side of 2R after rounding.
 if(blind){
  const auto2R=ratio(hint.close,stop0,goal0)>=2-1e-9;
  stop0=Number(stop0.toFixed(4));
  if(auto2R)goal0=Math.ceil(Math.max(goal0,3*hint.close*(1+F)/(1-F)-2*stop0)*1e4)/1e4;
 }
 const visible=t=>{
  if(!t)return null;
  const h=t.holding;
  const holding=h?{buy:h.buy*scale,stop:h.stop*scale,goal:h.goal*scale,days:h.days,part:h.part,canHalf:h.canHalf,canSell:h.canSell,canAdd:h.canAdd,weight:h.weight,floating:h.floating}:null;
  const events=blind?t.events.map(e=>({...e,costPrice:e.costPrice*scale,protectedStop:e.protectedStop*scale,price:e.price*scale,stop:e.stop*scale,goal:e.goal*scale,date:mark(e.i),when:mark(e.i-1)})):t.events;
  return {holding,account:t.account,alerts:t.alerts,due:t.due,next:t.next,reason:t.reason,stats:{...t.stats,start:mark(from),end:mark(from+t.curve.length-1)},events,curve:t.curve,journal:blind?[]:t.journal};
 };
 // The alternate view is built from revealed, closed bars only. It never changes the trading clock.
 let higher=null;
 if(blind&&FRAMES.indexOf(req.chart)>FRAMES.indexOf(frame)){
  higher=interval(sliced,req.chart,us,frame).map((b,i)=>["K"+(i+1),...b.slice(1,5).map(x=>x*scale),b[5]*volumeScale]);
 }
 const summary=[];
 if(training&&!blind){
  const j=mine.journal;
  const early=j.filter(e=>e.side==="buy"&&e.expected!=="buy").length;
  const missed=j.filter(e=>e.expected==="buy"&&e.side!=="buy").length;
  const premature=j.filter(e=>e.expected==="wait"&&(e.side==="sell"||e.side==="half")).length;
  summary.push("主动提前入场 "+early+" 次 · 空仓错过 "+missed+" 次 · 提前离场或减仓 "+premature+" 次");
  summary.push("查看提示 "+j.filter(x=>x.hint).length+" 次 · 收到离场或减仓信号后持有 "+j.filter(x=>x.side==="wait"&&["sell","half"].includes(x.expected)).length+" 次");
  if(early)summary.push("可以对照入场前的形态和量能，比较再等一根的影响。");
  if(missed)summary.push("点开错过信号的那根 K 线，检查当时的止损距离与上方空间。");
  if(premature)summary.push("对照预设止盈和实际卖点，回想当时改变计划的理由。");
  if(!early&&!missed&&!premature)summary.push(j.some(e=>e.side==="buy")?"入场与退出时点符合规则，复查跳空和费用的影响。":"这段没有入场操作。等待也是决策，可以再试一轮信号专项。");
 }
 return {index,from,rows:shown,higher,plan:hint,defaultStop:stop0,defaultGoal:goal0,reference:visible(ref),mine:visible(mine),current:visible(current),summary};
}
function compare(a,span,us=false){
 check(a);
 const f=features(a),begin=Math.max(20,a.length-(Number(span)||a.length));
 return RULES.map(([id,title])=>{
  const ps=f.map((z,i)=>z?plan(a[i],z,id):null);
  const run=simulate(a,ps,begin,id,null,us);
  return {id,title,...run.stats};
 });
}
function order(s,o){
 const factor=s.a[s.start][4]/100;
 return {...o,size:o.size??.5,stop:Number(o.stop)*factor,goal:Number(o.goal)*factor};
}
function bridge(raw){
 try{
  const m=JSON.parse(raw);
  const result=m.op==="rollup"?rollup(m.a,m.frame,m.us,m.cutoff):
   m.op==="make"?make(m.a,m.rule,m.n,m.mode,m.date,m.seed,m.frame,m.us):
   m.op==="order"?order(m,m.order):
   m.op==="compare"?compare(m.a,m.span,m.us):m.op==="rules"?RULES:project(m);
  return JSON.stringify(result);
 }catch(e){return JSON.stringify({error:e.message||"计算失败"})}
}
const api={RULES,CAPITAL,FRAMES,periodText,interval,rollup,preview,warnLevels,check,features,plan,prepare,simulate,make,project,compare,order,bridge};
root.CoachCore=api;if(typeof module!=="undefined")module.exports=api;
})(globalThis);
