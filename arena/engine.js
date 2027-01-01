/* 训练闯关 | Deterministic rules shared by native JSCore and the local site.
   The gameplay object never exposes raw tapes in a response. A cursor is a
   count of CLOSED observations (1m, or 5m when explicitly marked). No chart, hint, coach or quote may read past it. */
(function (root) {
"use strict";
const MAX_LENGTH=5, SEED=100000, FRAMES=[1,5,15,30,60,240,1440];
const PREVIOUS_TAG="c4488a8c95985618", CAREER_TAG="b83b430b76717f39";
const storageTag=pack=>pack.tag===CAREER_TAG?PREVIOUS_TAG:pack.tag;
const GOODS=new Set(["GLD","IAU","SLV","USO","BNO","UNG","PPLT","CPER","DBC","DBA"]);
const MODES=[
  ["mix","随机盲盒","随机一只，隐藏名称与日期","sparkles"],
  ["board","打板攻防","A 股涨幅达 7% · 练排板","bolt.fill"],
  ["pull","回踩接力","开盘后曾冲高 · 练回落承接","arrow.turn.right.up"],
  ["break","突破追踪","近期高点抬升 · 练真假突破","chart.line.uptrend.xyaxis"],
  ["guard","逆风防守","低于开盘价 · 练控仓与观望","shield.lefthalf.filled"],
  ["triple","三倍专场","只抽 SOXL 和 TQQQ","flame.fill"],
  ["goods","商品专场","黄金、原油、白银等基金","drop.fill"]
];
const RIVALS=[
  ["rush","冲板先锋","每 15 分钟看一次。收价突破前 15 分钟高点，或 A 股涨幅达到 7%，尝试买入半仓。收价跌破前 15 分钟低点时尝试退出。"],
  ["dip","回踩猎手","每 15 分钟看一次。前一段收价低于当日均价，这一段重新站回均价，尝试买入半仓。收价重新低于均价时尝试退出。"],
  ["hold","耐心派","开局用半仓跟随，第一笔未成交就放弃。持有到本局结束，按最后一个可见价格估值。"],
  ["stair","阶梯趋势","每 15 分钟复核。最近半小时的高、低点都比之前半小时高，且收在当日均价上方，尝试半仓。跌破前半小时低点退出。"],
  ["retest","回踩限价","每 15 分钟看一次。收在开盘前半小时高点之上，回挂该高点买入半仓，15 分钟内没成交就撤。收回区间内退出。"],
  ["volume","量价合拍","最近 15 分钟量比前一段大，收价超过前一段高点，尝试半仓。收价低于前一段低点时退出。"]
];
const TITLES=["见习队员","读盘学徒","回撤守卫","节奏猎手","战术教练","训练大师"];
const abc="ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
const table=Array(128).fill(-1); for(let i=0;i<64;i++)table[abc.charCodeAt(i)]=i;
const round=x=>Math.round((x+Number.EPSILON)*100)/100;
const px=x=>Math.round(x*1e4)/1e4;
const tickRound=(t,x)=>t.digits===3?Math.round((x+Number.EPSILON)*1000)/1000:round(x);
const priceText=(t,x)=>x.toFixed(t.digits);
const last=a=>a[a.length-1], copy=x=>JSON.parse(JSON.stringify(x));
const pct=x=>(x>0?"+":"")+x.toFixed(2)+"%";
const feeRate=0.0005, slipRate=0.0002;
const hhmm=t=>("0"+Math.floor(t/60)).slice(-2)+":"+("0"+(t%60)).slice(-2);
const per=b=>b.m==="CN"?238:390/(b.stride||1);
const tradeClock=(n,cn)=>hhmm(!cn?570+n:n<=120?570+n:n===238?900:660+n);
const frameName=n=>n===1440?"日线":n>=60?(n/60)+"时":n+"分";
const minL=(arr,from,to)=>{let v=Infinity;for(let i=from;i<to;i++)v=Math.min(v,arr[i][2]);return v};
const maxH=(arr,from,to)=>{let v=-Infinity;for(let i=from;i<to;i++)v=Math.max(v,arr[i][1]);return v};
function unpack(text,n) {
  let p=0,price=0;
  function next(){
    let v=0,power=1;
    for(let i=0;i<10;i++){
      const b=table[text.charCodeAt(p++)];
      if(!(b>=0))throw Error("行情片段不完整");
      v+=(b%32)*power;
      if(b<32)return v;
      power*=32;
    }
    throw Error("行情编码异常");
  }
  const out=[];
  for(let i=0;i<n;i++){
    const b=[];
    for(let j=0;j<4;j++){const v=next();price+=v%2?-(v+1)/2:v/2;b.push(price/1e4)}
    b.push(next());
    if(!(b[2]>0 && b[2]<=Math.min(b[0],b[3]) && b[1]>=Math.max(b[0],b[3]) && b[4]>=0))throw Error("行情数值异常");
    out.push(b);
  }
  if(p!==text.length)throw Error("行情根数与交易时段不符");
  return out;
}
function average(a,from,to) {
  let vp=0,v=0;
  for(let i=from;i<to;i++){
    const x=a[i]; vp+=x[3]*x[4];v+=x[4];
  }
  return v>0?vp/v:a[to-1][3];
}
function fold(a,from,to) {
  let v=0;
  for(let i=from;i<to;i++)v+=a[i][4];
  return [a[from][0],maxH(a,from,to),minL(a,from,to),a[to-1][3],v];
}
function ticketInfo(pack,token) {
  const [bi,di,s]=token, b=pack.blocks[bi], cn=b.m==="CN", n=per(b);
  const prior=b.history.slice(-11).map(x=>x.slice(1));
  for(let j=0;j<di;j++)prior.push(fold(unpack(b.days[j][1],n),0,n));
  const a=unpack(b.days[di][1],n).slice(0,s), close=last(a)[3],open=a[0][0],ref=last(prior)[3];
  const range=prior.slice(-10).reduce((z,r)=>z+(r[1]-r[2])/r[3],0)*10;
  const modes=["mix"],hi=maxH(a,0,s),gap=100*(open/ref-1);
  if(cn && !b.etf && close>=ref*1.07-1e-8)modes.push("board");
  if(hi>open && close<hi && close>=open && close<=open+(hi-open)*.8)modes.push("pull");
  const window=15/(b.stride||1);
  if(s>=2*window && maxH(a,s-window,s)>maxH(a,s-2*window,s-window) && close>open)modes.push("break");
  if(close<open)modes.push("guard");
  if(GOODS.has(b.sym))modes.push("goods");
  if(b.sym==="SOXL"||b.sym==="TQQQ")modes.push("triple");
  const prev=100*(ref/prior[prior.length-11][3]-1),date=b.days[di][0];
  return {stride:b.stride||1,key:b.sym+"-"+date,ticker:b.sym,name:b.name,market:b.m,etf:!!b.etf,date,regime:prev>=2?"up":prev<=-2?"down":"range",prev,gap:gap>=1?"up":gap<=-1?"down":"flat",
          vol:range>=3?"fast":"calm",modes,bi,di,s,available:Math.min(MAX_LENGTH,b.days.length-di)};
}
function loadTape(pack,ticket,days) {
  const {bi,di,s}=ticket,b=pack.blocks[bi],n=per(b),cn=b.m==="CN";
  if(!(days>=1&&days<=ticket.available&&Number.isInteger(days))||(cn&&days<2))throw Error("这段行情长度不足，请调整天数");
  const stride=b.stride||1;
  if(![1,5].includes(stride)||(cn&&stride!==1))throw Error("不支持此行情频率");
  const history=b.history.map(r=>r.slice()),a=[],dates=[],refs=[];
  // The optional chart context is strictly earlier than the decision. Keep
  // its finer bars separate from a[] so they cannot become executable.
  const readPast=d=>d.map(([date,n,body,source])=>[date,unpack(body,n),source]);
  const warm=b.past?.[15]?readPast(b.past[15]):(b.warm||[]).map(([date,code])=>[date,unpack(code,cn?16:26)]);
  const prior1=readPast(b.past?.[1]||[]),prior5=readPast(b.past?.[5]||[]);
  for(let j=0;j<di+days;j++){
    const [date,body]=b.days[j],bars=unpack(body,n);
    if(j<di){
      history.push([date,...fold(bars,0,n)]);
      if(stride===1)prior1.push([date,bars]);
      const prev5=[];for(let k=0;k<n;k+=5/stride)prev5.push(fold(bars,k,Math.min(k+5/stride,n)));
      prior5.push([date,prev5]);
      const prior=[];for(let k=0;k<n;k+=15/stride)prior.push(fold(bars,k,Math.min(k+15/stride,n)));
      warm.push([date,prior]);continue;
    }
    a.push(...bars);dates.push(date);
    refs.push(j===di?last(history)[4]:a[a.length-n-1][3]);
  }
  return {cn,stride,etf:!!b.etf,digits:b.tick===.001?3:2,tick:b.tick||.01,band:b.band||.1,a,history,dates,refs,warm,prior1,prior5,n,start:s,end:n*days};
}
function clock(t,at,show=false){
  const d=Math.floor((at-1)/t.n), i=(at-1)%t.n+1;
  return (show?t.dates[d]:"第"+(d+1)+"日")+" "+tradeClock(i*t.stride,t.cn);
}
function chart(t,r,frame,at,reveal,count,offset=0){
  // Day group boundaries come from session minute slots, never the previous
  // calendar day. The CN auction is one observation stamped 15:00.
  if(frame<t.stride||frame%t.stride)throw Error("本题最细为 "+t.stride+" 分钟，无更细行情");
  const rows=[],n=t.n,isD=frame===1440,stepSize=frame/t.stride;
  const label=(date,d)=>reveal?date.slice(5).replace("-","/"):d<0?"前"+(-d)+"日":"第"+(d+1)+"日";
  if(isD)t.history.forEach((h,i)=>rows.push({label:label(h[0],i-t.history.length),o:h[1],h:h[2],l:h[3],c:h[4],v:h[5],at:0,anchor:(i-t.history.length)*1440+n*t.stride,mark:"",partial:false}));
  const prior=frame===1?t.prior1:frame===5?t.prior5:t.warm;
  if(!isD)prior.forEach(([date,a,source],i)=>{
    const day=t.history.findIndex(h=>h[0]===date);
    const relative=day<0?i-prior.length:day-t.history.length;
    const unit=Math.min(frame,15),stride=frame/unit;
    for(let k=0;k<a.length;k+=stride){
      const z=Math.min(k+stride,a.length),[o,h,l,c,v]=fold(a,k,z);
      const tag=label(date,relative)+" "+tradeClock(Math.min(z*unit,n*t.stride),t.cn);
      rows.push({label:tag,o,h,l,c,v,at:0,anchor:relative*1440+Math.min(z*unit,n*t.stride),mark:"",partial:false,reference:source==="reference"?true:undefined});
    }
  });
  for(let base=0;base<at;base+=n){
    const d=base/n,limit=Math.min(at,base+n);
    for(let k=base;k<limit;k+=stepSize){
      const z=Math.min(k+stepSize,limit),[o,h,l,c,v]=fold(t.a,k,z),m=z-base;
      const tag=label(t.dates[d],d);
      const mark=r.me.log.filter(e=>e.qty>0 && e.t>k && e.t<=z).map(x=>x.side==="buy"?"买":"卖").join("");
      rows.push({label:isD?tag:tag+" "+tradeClock(m*t.stride,t.cn),o,h,l,c,v,at:z,anchor:d*1440+m*t.stride,
                 mark:mark.includes("买")&&mark.includes("卖")?"双":mark.slice(-1),partial:z<Math.min(k+stepSize,base+n)});
    }
  }
  let segment=0;
  for(let i=0;i<rows.length;i++){
    if(i>0&&!isD){
      const missing=Math.floor(rows[i].anchor/1440)-Math.floor(rows[i-1].anchor/1440)-1;
      if(missing>0){rows[i].gap=missing;segment=i}
    }
    if(i-segment>=4)rows[i].ma=px(rows.slice(i-4,i+1).reduce((sum,x)=>sum+x.c,0)/5);
  }
  const back=Math.max(0,Math.min(Math.trunc(offset),Math.max(0,rows.length-count)));
  return {rows:rows.slice(Math.max(0,rows.length-count-back),rows.length-back),offset:back,total:rows.length};
}
function observations(t,at){
  const base=Math.floor((at-1)/t.n)*t.n,i=at-base,a=t.a,cur=a[at-1][3],ref=t.refs[base/t.n],d=a[base][0];
  const w=15/t.stride,vwap=average(a,base,at),lo=minL(a,Math.max(base,at-w),at),hi=maxH(a,Math.max(base,at-w),at);
  const h=maxH(a,base,at),l=minL(a,base,at),change=100*(cur/ref-1),fromOpen=100*(cur/d-1);
  const prev=i>=w*2,hh=prev&&hi>maxH(a,at-2*w,at-w),hl=prev&&lo>minL(a,at-2*w,at-w);
  const trend=!prev?"还不到两段 15 分钟":hh&&hl?"高点、低点都在抬高":!hh&&!hl?"高低点都没抬高":"高低点方向不一致";
  const guidance=cur>=vwap?"价格在均价上方，观察回落时能否守住近低。":"价格在均价下方，观察能否收回均价。";
  const limit=tickRound(t,ref*(1+t.band)),floor=tickRound(t,ref*(1-t.band));
  let extra="";
  if(t.cn)extra="模拟涨停 "+priceText(t,limit)+"。"+(cur>=limit-.0001?"封板可能买不到，挂单也可能落空。":"当日买入最快下一交易日可卖。");
  return {cur,ref,change,fromOpen,lo,hi,h,l,vwap:px(vwap),open:d,trend,guidance,extra,limit,floor};
}
// A swing is confirmed only after a completed candle on each side. When
// no pivot is present, show a previous range edge if it is still on the
// correct side of price. Never extrapolate a target past a new extreme.
function levels(rows,price){
  let start=Math.max(0,rows.length-23);
  for(let i=rows.length-1;i>=start;i--)if(rows[i].gap){start=i;break}
  const clean=rows.slice(start).filter(b=>!b.partial).slice(-22),pivots={low:[],high:[]};
  for(let i=1;i<clean.length-1;i++){
    const [a,b,c]=[clean[i-1],clean[i],clean[i+1]];
    if(b.l<=a.l&&b.l<c.l&&b.l<price)pivots.low.push(b.l);
    if(b.h>=a.h&&b.h>c.h&&b.h>price)pivots.high.push(b.h);
  }
  const back=clean.slice(-20),low=back.length?Math.min(...back.map(b=>b.l)):null,
        high=back.length?Math.max(...back.map(b=>b.h)):null;
  const support=pivots.low.length?Math.max(...pivots.low):low!==null&&low<price?low:null;
  const resistance=pivots.high.length?Math.min(...pivots.high):high!==null&&high>price?high:null;
  return {support,resistance,depth:back.length,lowSource:support==null?"无已知近支撑":pivots.low.length?"确认低点":"区间下沿",
    highSource:resistance==null?"无已知近压力":pivots.high.length?"确认高点":"区间上沿"};
}
function preset(t,at,p) {
  const base=Math.floor((at-1)/t.n)*t.n,begin=Math.max(base,at-15/t.stride);
  let ranges=0;
  for(let i=begin;i<at;i++)ranges+=t.a[i][1]-t.a[i][2];
  const pad=Math.max(t.tick,ranges/(at-begin)*.5);
  const stop=Math.max(t.tick,tickRound(t,Math.min(p-t.tick,minL(t.a,begin,at)-pad)));
  return {stop,goal:tickRound(t,p+2*(p-stop))};
}
function account(initial) {
  return {cash:initial,qty:0,locked:0,avg:0,fees:0,impact:0,log:[],peak:initial,dd:0,
          order:null,stop:0,goal:0,alerted:0,realized:0,entry:0};
}
function nav(p,price){return round(p.cash+p.qty*price)}
function mark(p,price){
  const v=nav(p,price);p.peak=Math.max(p.peak,v);p.dd=Math.max(p.dd,(1-v/p.peak)*100);return v;
}
function record(p,t,side,why,qty=0,price=0,fee=0,pnl=0){
  p.log.push({t,side,why,qty,price,fee,pnl});
}
function place(t,r,p,side,frac,limit,why) {
  if(r.at>=t.end||p.order)throw Error("已有挂单或本局已结束");
  const day=Math.floor((r.at-1)/t.n),local=(r.at-1)%t.n+1;
  if(t.cn&&local===237)throw Error("收盘集合竞价不模拟挂单，请先走到收盘");
  const base=Math.floor(r.at/t.n)*t.n;
  const lot=t.cn?100:1,ref=t.a[r.at-1][3],ratio=r.rate*(feeRate+slipRate);
  if(!(frac===.25||frac===.5||frac===1)||!["buy","sell"].includes(side))throw Error("仓位无效");
  if(!Number.isFinite(limit)||limit<0||limit>1e6||(limit!==0&&tickRound(t,limit)<=0))throw Error("限价需要大于零");
  limit=tickRound(t,limit);
  const unlocked=p.qty-(local===t.n?0:p.locked);
  const amount=side==="buy"?Math.floor(p.cash*frac/((limit||ref)*(1+ratio))/lot)*lot:Math.floor(unlocked*frac/lot)*lot;
  if(!amount)throw Error(side==="buy"?"可用资金不够买一手":p.locked?"当日买入部分尚未解锁":"可卖数量不足，试试全部卖出");
  const endAt=Math.min(base+t.n-(t.cn?1:0),r.at+(limit?15/t.stride:1));
  p.order={side,qty:amount,limit,budget:p.cash*frac,at:r.at,end:endAt,why};
  return amount;
}
function fill(t,r,p,k,isPlayer){
  const o=p.order;if(!o)return "";
  const day=Math.floor(k/t.n),bar=t.a[k],lot=t.cn?100:1, buy=o.side==="buy";
  const locked=t.cn&&(buy?bar[2]>=tickRound(t,t.refs[day]*(1+t.band))-1e-6:bar[1]<=tickRound(t,t.refs[day]*(1-t.band))+1e-6);
  // A resting limit needs a trade THROUGH the price. Merely touching the
  // boundary is not a fill. Partial volume is capped and the rest expires.
  const hit=!o.limit||(buy?bar[2]<o.limit:bar[1]>o.limit);
  if(locked||!hit||!bar[4]||(t.cn&&(k%t.n===237))){
    if(k+1>=o.end){
      const why=locked?(buy?"封涨停，买单未成交":"封跌停，卖单未成交"):!bar[4]?"没有成交量，委托已撤":"限价未穿过，委托到期";
      record(p,k+1,"void",why);p.order=null;return why;
    }
    return "";
  }
  const price=o.limit?(buy?Math.min(o.limit,bar[0]):Math.max(o.limit,bar[0])):bar[0];
  const maxFunds=buy?Math.floor(Math.min(o.budget,p.cash)/((1+(feeRate+slipRate)*r.rate)*price)/lot)*lot:p.qty-p.locked;
  const quantity=Math.min(o.qty,maxFunds,Math.floor(bar[4]*.10/lot)*lot);
  if(quantity<lot){
    if(k+1<o.end)return "";
    p.order=null;const why=maxFunds<lot?"价格跳动，资金不足":"可成交量不足，已撤单";record(p,k+1,"void",why);return why;
  }
  const total=price*quantity, fees=round(total*feeRate*r.rate),impact=round(total*slipRate*r.rate),cost=round(fees+impact);
  if(buy&&round(total+cost)>p.cash){p.order=null;record(p,k+1,"void","扣费后余额不足");return "扣费后余额不足"}
  p.fees=round(p.fees+fees);p.impact=round(p.impact+impact);
  let realized=0;
  if(buy){
    const first=!p.qty;
    p.cash=round(p.cash-total-cost);
    p.avg=(p.avg*p.qty+total+cost)/(p.qty+quantity);
    p.qty+=quantity;if(t.cn)p.locked+=quantity;
    if(first)p.entry=k+1;
    if(isPlayer){
      const lv=preset(t,o.at,p.avg);
      if(first||!p.stop){p.stop=lv.stop;p.goal=lv.goal;p.alerted=0}
    }
  }else{
    p.cash=round(p.cash+total-cost);
    realized=round(total-cost-p.avg*quantity);p.realized=round(p.realized+realized);
    p.qty-=quantity;
    if(!p.qty){p.avg=0;p.stop=0;p.goal=0;p.alerted=0;p.entry=0}
  }
  const part=quantity<o.qty;
  record(p,k+1,o.side,o.why+(part?" · 部分成交，余单撤销":""),quantity,price,cost,realized);
  p.order=null;
  return (part?"部分成交，余单撤销 · ":"")+(buy?"买入 ":"卖出 ")+quantity+(t.etf?" 份 × ":" 股 × ")+priceText(t,price);
}

// One closed-candle decision function for the simulated opponent and the optional lens.
// A reason can describe a waiting condition. The player is never traded by this function.
function decision(t,at,p,key){
  const a=t.a,base=Math.floor((at-1)/t.n)*t.n,local=at-base,k=base/t.n,w=15/t.stride;
  const c=a[at-1][3],held=p.qty>0,fmt=x=>priceText(t,x);
  const wait=why=>({act:"",why,limit:0});
  const buy=(why,limit=0)=>({act:"buy",why,limit});
  const sell=why=>({act:"sell",why,limit:0});
  if(at>=t.end)return wait("本局走完，比较各自的成交和回撤");
  if(p.order)return wait("等待挂单，未成交部分按期限撤销");
  if(key==="hold")return at===t.start?buy("开局尝试半仓持有"):wait(held?"保持初始半仓至结算":"开局未成交，保持空仓");
  if(local%w!==0||local<w)return wait("等下一个完整 15 分钟收价再判断");
  const line=average(a,base,at);
  if(key==="rush"){
    const lo=local>w?minL(a,at-w-1,at-1):null;
    const hi=local>w?maxH(a,at-w-1,at-1):null;
    if(held)return lo!==null&&c<lo?sell("收价跌破前 15 分钟低点"):wait(lo===null?"等待完整区间":"留意前 15 分钟低点 "+fmt(lo));
    if(t.cn&&c>=t.refs[k]*1.07)return buy("涨幅达到 7%");
    return hi!==null&&c>hi?buy("收价突破前 15 分钟高点"):wait(hi===null?"尚无完整前段":"等收价超过 "+fmt(hi)+(t.cn?"，或涨幅到 7%":""));
  }
  if(key==="dip"){
    if(held)return c<line?sell("重新低于当日均价"):wait("均价 "+fmt(line)+"，收破才退出");
    if(local>=2*w&&a[at-w-1][3]<average(a,base,at-w)&&c>=line)return buy("从均价下方重新站回");
    return wait("均价 "+fmt(line)+"，等一段收在下方、下一段收回");
  }
  if(key==="stair"){
    if(local<4*w)return wait("先看完开盘一小时，再比两段高低点");
    const prev=fold(a,at-4*w,at-2*w),cur=fold(a,at-2*w,at);
    if(held)return c<prev[2]?sell("跌破前半小时低点"):wait("防守参考前半小时低点 "+fmt(prev[2]));
    if(cur[1]<=prev[1])return wait("高点还没有超过前半小时的 "+fmt(prev[1]));
    if(cur[2]<=prev[2])return wait("低点未抬高，先看能否守住 "+fmt(prev[2]));
    return c>line?buy("两段高低点都抬高，收在均价上方"):wait("高低点抬高，等收在均价 "+fmt(line)+" 上方");
  }
  if(key==="retest"){
    if(local<=2*w)return wait("先等开盘前半小时走完，再看突破");
    const high=tickRound(t,maxH(a,base,base+2*w));
    if(held)return c<high?sell("收回开盘区间"):wait("收回 "+fmt(high)+" 下方才离场");
    return c>high?buy("回挂开盘半小时高点 "+fmt(high)+"，最多等 15 分钟",high):wait("等收价超过开盘区间上沿 "+fmt(high));
  }
  if(key==="volume"){
    if(local<2*w)return wait("还需一段 15 分钟数据");
    const prev=fold(a,at-2*w,at-w),cur=fold(a,at-w,at);
    if(held)return c<prev[2]?sell("跌破前段低点"):wait("留意前段低点 "+fmt(prev[2]));
    if(cur[4]<=prev[4])return wait("近 15 分钟尚未放量，先观察");
    return c>prev[1]?buy("放量收过前段高点"):wait("已有放量，等收价超过 "+fmt(prev[1]));
  }
  return wait("等待");
}
function coach(t,r,p,key) {
  if(p.order||r.at>=t.end||(key==="hold"?r.at!==t.start:(r.at%t.n)*t.stride%15!==0))return;
  const {act,why,limit}=decision(t,r.at,p,key);
  if(!act)return;
  if(act==="sell"&&p.qty===p.locked&&r.at%t.n!==0)return;
  try{place(t,r,p,act,act==="buy"?.5:1,limit,why)}
  catch(_){record(p,r.at,"void","本次仓位或时段不可交易")}
}
function lens(t,r,p){
  const [key,name]=RIVALS[r.rival],d=decision(t,r.at,p,key);
  let label=d.act==="buy"?"尝试半仓":d.act==="sell"?"尝试退出":"观察";
  let text=d.why;
  if(d.act==="sell"&&p.qty===p.locked&&r.at%t.n!==0){label="暂不可卖";text+="，当日买入仍锁定"}
  if(d.act==="buy"&&p.cash*.5<(d.limit||t.a[r.at-1][3])*(t.cn?100:1)*(1+r.rate*(feeRate+slipRate))){
    label="观察";text+="，半仓不足一手";
  }
  return name+" · "+label+"　"+text;
}
function risk(t,r,k){
  const p=r.me;
  if(!p.qty||!p.stop||!p.goal)return "";
  const b=t.a[k],loss=!(p.alerted&1)&&b[2]<=p.stop,gain=!(p.alerted&2)&&b[1]>=p.goal;
  if(!loss&&!gain)return "";
  p.alerted|=(loss?1:0)+(gain?2:0);
  let note=loss&&gain?(t.stride>1?"同一根线触及两线，先后未知":"同一分钟触及两线，先后未知"):loss?"触及止损提醒":"触及止盈提醒";
  if(p.entry===k+1)note+=" · 成交所在 K 线内先后未知";
  note+=p.locked===p.qty?" · 今买暂不可卖":" · 请自行决定";
  record(p,k+1,"risk",note,0,loss?p.stop:p.goal);return note;
}
function rowCurve(t,r){
  const v=t.a[r.at-1][3];
  return [r.at,nav(r.me,v),...r.bots.map(p=>nav(p,v))];
}
function step(t,r,how,automatic=false){
  let move=0;
  const left=t.n-((r.at-1)%t.n+1);
  if(how==="day")move=left||t.n;
  else if(how==="dayOpen")move=left+15/t.stride;
  else if(how==="frame"){
    const local=(r.at-1)%t.n+1;
    const width=r.frame/t.stride;
    move=local===t.n?Math.min(t.n,width):Math.min(width-local%width,left);
  }else if(how==="end")move=t.end-r.at;
  else if([1,5,15,30,60].includes(how)){
    // The CN 15:00 auction is one distinct observation, ending three minutes
    // after 14:57. Never synthesize the two missing minute prices.
    if(how<t.stride)throw Error("本题为 "+t.stride+" 分钟数据，不能细分");
    move=how/t.stride;
    if(t.cn&&left>0&&how>=left)move=Math.max(left,how-2);
  }
  else throw Error("不支持的步长");
  // Auto-play holds at the next session boundary even when the selected
  // stride is longer than the remaining minutes. A manual jump is explicit.
  if(automatic&&left>0)move=Math.min(move,left);
  const end=Math.min(t.end,r.at+move);
  let notice="";
  r.moves++;
  while(r.at<end){
    const k=r.at;
    r.bots.forEach((p,i)=>coach(t,r,p,RIVALS[i][0]));
    if(k%t.n===0)for(const p of [r.me,...r.bots])p.locked=0;
    const filled=fill(t,r,r.me,k,true);
    r.bots.forEach(p=>fill(t,r,p,k,false));
    r.at++;
    const warn=risk(t,r,k);
    const current=t.a[k][3];
    for(const p of [r.me,...r.bots])mark(p,current);
    if(((r.at%t.n)*t.stride)%15===0||r.at===t.end)r.curve.push(rowCurve(t,r));
    if(filled||warn){notice=[filled,warn].filter(Boolean).join(" · ");break}
  }
  return notice;
}
// Currency is only a local training score. XP is independent and cannot
// replenish the wallet. A live run owns the one amount removed from bank.
const MEDALS=[
  ["first","初次通关","完成一次有效闯关",1,"flag.fill","coral"],
  ["shield","护住本金","有成交且回撤不超过 3% 的通关",3,"shield.fill","jade"],
  ["unplug","独立读盘","全程关闭提示完成闯关",2,"eye.slash.fill","blue"],
  ["limit","守株待兔","自设限价买入并成交后通关",1,"scope","gold"],
  ["half","进退有度","减仓后仍有持仓并通关",1,"chart.pie.fill","jade"],
  ["weather","穿越周期","分别在偏强、震荡、偏弱背景中通关",3,"cloud.sun.fill","blue"],
  ["globe","跨市场","在 A 股和美股分别通关",2,"globe.asia.australia.fill","coral"],
  ["goods","点石成金","黄金和原油各完成一次闯关",2,"drop.fill","gold"],
  ["calm","静待时机","分三次观察，空仓走完一局",1,"leaf.fill","jade"],
  ["master","百家争鸣","和六种不同的陪练分别通关",6,"person.3.fill","blue"],
  ["journey","闯关达人","累计通关 12 个不同开局",12,"trophy.fill","gold"],
  ["all","全能挑战","每种关卡各通关一次",MODES.length,"crown.fill","coral"]
];
function honors(st){
  const m=st.counters;
  const all=Object.keys(st.modes).filter(k=>st.modes[k]>0).length;
  return MEDALS.map(([id,name,rule,goal,icon,tone])=>{
    const value=id==="all"?all:id==="journey"?m.first:m[id];
    const progress=Math.min(goal,Array.isArray(value)?value.length:value||0);
    return {id,name,rule,goal,progress,icon,tone,earned:progress===goal};
  });
}
function improve(st,r,ticket){
  const c=st.counters,add=k=>{c[k]=(c[k]||0)+1};
  const collect=(k,x)=>{if(!c[k].includes(x))c[k].push(x)};
  add("first");
  if(!r.hinted)add("unplug");
  if(r.me.dd<=3&&r.result.engaged)add("shield");
  if(!r.result.engaged&&r.moves>=3)add("calm");
  if(r.me.log.some(x=>x.qty>0&&x.side==="buy"&&x.why.includes("限价")))add("limit");
  let quantity=0;
  for(const x of r.me.log){
    if(x.side==="buy")quantity+=x.qty;
    if(x.side==="sell"&&x.qty){quantity-=x.qty;if(quantity>0){add("half");break}}
  }
  collect("weather",ticket.regime);collect("globe",ticket.market);
  if(["GLD","IAU"].includes(ticket.ticker))collect("goods","gold");
  if(["USO","BNO"].includes(ticket.ticker))collect("goods","oil");
  collect("master",RIVALS[r.rival][0]);
}
function receipt(r,before,after){
  return {key:r.key,before,after,stake:r.start,credit:r.result.end,diff:r.result.diff,
          costs:round(r.me.fees+r.me.impact),full:r.result.seenEnd};
}
function migrate(st,pack,lookup){
  if(st.tag!==pack.tag){
    if(st.tag!==PREVIOUS_TAG||pack.tag!==CAREER_TAG||st.wallet!=null)
      throw Error("当前题库与原存档不同，为保留进度请使用原题库");
    st.tag=pack.tag;
  }
  const bad=()=>{throw Error("生涯账目不完整，已保留原记录")};
  const money=n=>Number.isFinite(n)&&n>=0&&round(n)===n;
  if(!money(st.bank)||!st.modes||!Number.isSafeInteger(st.points)||st.points<0)bad();
  for(const r of [st.active,...st.history].filter(Boolean)){
    const ticket=lookup.get(r.key);
    if(!ticket||!money(r.start)||r.start<=0||!r.me||!money(r.me.cash)||!Array.isArray(r.me.log)||
      !Array.isArray(r.bots)||!r.bots[r.rival]||!RIVALS[r.rival]||!r.options||
      !Number.isInteger(r.days)||r.days<1||r.days>ticket.available||
      !Number.isInteger(r.at)||r.at<ticket.s||r.at>r.days*per(pack.blocks[ticket.bi]))bad();
    if(r!==st.active&&(!r.result||!money(r.result.end)||round(r.result.end-r.start)!==r.result.diff))bad();
  }
  const a=st.active;
  if(st.wallet==null){
    // The old bank still held the full pre-run net worth, and the entire
    // amount was used by the old game. Never seed or charge a second time.
    st.counters={first:0,goods:[],weather:[],master:[],globe:[]};st.cashbook=[];
    for(const r of st.history.slice().reverse()){
      if(r.practice)continue;
      r.receipt=receipt(r,r.start,r.result.end);
      st.cashbook.unshift(r.receipt);
      if(r.result.points>0)improve(st,r,lookup.get(r.key));
    }
    st.counters.first=Object.values(st.cleared).filter(n=>n>0).length;
    if(a&&!a.practice){
      if(a.start!==st.bank)bad();
      a.before=st.bank;st.bank=0;
    }
    st.wallet=2;
  }
  if(st.wallet!==2||!Array.isArray(st.cashbook)||!st.counters||
    !["goods","weather","globe","master"].every(k=>Array.isArray(st.counters[k])))bad();
  if(a&&!a.practice&&(!money(a.before)||round(st.bank+a.start)!==a.before))bad();
  let expected=a&&!a.practice?a.before:st.bank;
  for(const entry of st.cashbook){
    if(!entry||![entry.before,entry.after,entry.stake,entry.credit,entry.costs].every(money)||
       entry.after!==expected||entry.stake>entry.before||entry.stake<=0||
       round(entry.credit-entry.stake)!==entry.diff||round(entry.before+entry.diff)!==entry.after)bad();
    expected=entry.before;
  }
}
function profile(tag){
  return {v:1,tag,bank:SEED,points:0,completed:0,practice:0,won:0,cleared:{},modes:{},history:[],
          high:SEED,worst:0,active:null,
          f:{mode:"mix",market:"all",symbol:"",basket:[],date:"",kind:"all",regime:"all",sampling:"recent",vol:"all",gap:"all",days:2,hint:true,rival:"rush",rate:1}};
}
const accepts=(e,f)=>e.modes.includes(f.mode)&&(f.market==="all"||e.market===f.market)
  && (!f.symbol||e.ticker===f.symbol) && (!f.basket.length||f.basket.includes(e.ticker))
  && (!f.date||e.date===f.date) && (f.regime==="all"||e.regime===f.regime)
  && (f.kind==="all"||(f.kind==="etf")===e.etf) && (f.gap==="all"||f.gap===e.gap)
  && (f.vol==="all"||f.vol===e.vol) && e.available>=f.days && (e.market==="US"||f.days>=2);
function validateOptions(f,symbols){
  if(!MODES.some(m=>m[0]===f.mode)||!RIVALS.some(m=>m[0]===f.rival)
    ||!["all","US","CN"].includes(f.market)||!["all","fast","calm"].includes(f.vol)
    ||!["all","up","down","flat"].includes(f.gap)||![1,2,3,5].includes(f.days)
    ||!["all","up","range","down"].includes(f.regime)||!["all","etf","stock"].includes(f.kind)
    ||!["recent","equal"].includes(f.sampling)||!Array.isArray(f.basket)||!f.basket.every(s=>symbols.some(x=>x.code===s))
    ||typeof f.date!=="string"||(f.date&&!/^20\d\d-\d\d-\d\d$/.test(f.date))
    ||![1,2].includes(f.rate)||typeof f.hint!=="boolean"||(f.symbol&&!symbols.some(x=>x.code===f.symbol)))throw Error("筛选条件无效");
}
// A medal can pre-select a training exercise. It never funds or opens a run.
function lesson(st,list,id){
  const goal=honors(st).find(m=>m.id===id);
  if(!goal||goal.earned)throw Error("这枚勋章已解锁");
  const c=st.counters;
  const f={...profile(st.tag).f,hint:st.f.hint,rate:st.f.rate,rival:st.f.rival};
  const open=fields=>list.some(t=>!(t.key in st.cleared)&&accepts(t,{...f,...fields}));
  function choose(options){
    const match=options.find(open);
    if(!match)throw Error("该挑战暂无未练题目，试试其他勋章");
    Object.assign(f,match);
  }
  if(id==="unplug")f.hint=false;
  if(id==="shield")f.mode="guard";
  if(id==="calm")f.mode="pull";
  if(id==="limit"){f.rival="retest";f.market="US"}
  if(id==="half"){f.market="US";f.kind="etf"}
  if(id==="goods"){
    f.mode="goods";
    const basket=c.goods.includes("gold")?["USO","BNO"]:["GLD","IAU"];
    choose([{basket,days:2},{basket,days:1}]);
  }
  if(id==="weather")choose(["down","range","up"].filter(k=>!c.weather.includes(k)).map(regime=>({regime})));
  if(id==="globe")choose(["CN","US"].filter(k=>!c.globe.includes(k)).map(market=>({market})));
  if(id==="master")choose(RIVALS.filter(([key])=>!c.master.includes(key)).map(([rival])=>({rival})));
  if(id==="all")choose(MODES.filter(([key])=>!(st.modes[key]>0)).map(([mode])=>({mode})));
  if(!open({}))throw Error("该挑战暂无未练题目，试试其他勋章");
  return f;
}
function draw(candidates,f,past,random=Math.random,recent=[]){
  if(!candidates.length)throw Error("没有合适的开局");
  const groups=[...new Set(candidates.map(x=>x.regime))];
  // Avoid streaks when possible. Only past 10 completed sessions affect
  // regime, never the outcome of a playable window.
  let pool=candidates;
  if(f.regime==="all"&&groups.length>1){
    const eligible=past[0]===past[1]&&groups.includes(past[0])?groups.filter(v=>v!==past[0]):groups;
    // Reserve enough other openings for the last part of the deck. A
    // uniform group choice alone can exhaust the smallest group much earlier.
    const left={};for(const x of candidates)left[x.regime]=(left[x.regime]||0)+1;
    const feasible=eligible.filter(next=>groups.every(k=>{
      const n=left[k]-Number(k===next),others=candidates.length-1-n;
      const run=k===next?(past[0]===k?2:1):0;
      return n<=2*(others+1)-run;
    }));
    const choices=feasible.length?feasible:eligible;
    const key=choices[Math.floor(random()*choices.length)];
    pool=pool.filter(e=>e.regime===key);
  }
  // Do this after selecting the past regime, so highly represented tickers
  // cannot crowd out an entirely different regime.
  if(recent.length&&pool.length>1){
    const different=pool.filter(e=>!recent.some(x=>x.ticker===e.ticker));
    const spread=different.length?different:pool.filter(e=>!recent.some(x=>x.ticker===e.ticker&&Math.abs(x.age-e.age)<7));
    if(spread.length)pool=spread;
  }
  const w=e=>f.sampling==="equal"?1:e.age<=90?4:e.age<=365?2:1;
  let value=random()*pool.reduce((s,e)=>s+w(e),0);
  for(const x of pool){value-=w(x);if(value<0)return x}
  return last(pool);
}
function create(pack,saved="",random=Math.random,catalog=null,desk=false) {
  if(!pack||pack.version!==1||!pack.starts.length)throw Error("题库没有完整载入");
  // A browser can supply the same ticketInfo rows, precomputed by build_parts.cjs.
  // A standalone web file can also use the complete in-memory deck.
  if(catalog&&(catalog.tag!==pack.tag||catalog.rows.length!==pack.starts.length))throw Error("题库索引与行情版本不同");
  const list=catalog?catalog.rows.map(row=>({...row})):pack.starts.map(x=>ticketInfo(pack,x));
  const lookup=new Map(list.map(x=>[x.key,x]));
  const asof=catalog?.asof||pack.blocks.reduce((end,b)=>last(b.days)[0]>end?last(b.days)[0]:end,"");
  const newest=Date.parse(asof+"T00:00:00Z");
  for(const x of list)x.age=Math.round((newest-Date.parse(x.date+"T00:00:00Z"))/86400000);
  if(lookup.size!==list.length)throw Error("题目编号重复");
  const symbols=[...new Map(list.map(x=>[x.ticker,{code:x.ticker,goods:GOODS.has(x.ticker),label:x.ticker+"  "+x.name,market:x.market,etf:x.etf}])).values()];
  symbols.sort((a,b)=>a.code.localeCompare(b.code));
  const st=saved?JSON.parse(saved):profile(pack.tag);
  if(st.v!==1||!st.f||!Array.isArray(st.history)||!st.cleared||!(st.bank>=0&&Number.isFinite(st.bank)))throw Error("训练记录格式不兼容，原记录已保留");
  migrate(st,pack,lookup);
  validateOptions(st.f,symbols);
  let screen="home",replay=null,tape=null,tip="",hold=false,offset=0,span=50,revealAt=null,reviewFrame=15;
  let dirty=false,peek=null;
  // A chart-only preview is not a reservation or a played ticket. It
  // becomes a regular saved game only on the first advance or valid order.
  function durable(){
    const a=st.active;
    if(!a?.preview)return JSON.stringify(st);
    const clean={...st,active:null,bank:a.practice?st.bank:a.before};
    if(!a.practice)clean.lastStake=a.priorAmount;
    return JSON.stringify(clean);
  }
  const getTicket=r=>{const e=lookup.get(r.key);if(!e)throw Error("找不到此题，原记录已保留");return e};
  function prepare(r){
    const e=getTicket(r);
    tape=loadTape(pack,e,r.days);
    if(!Number.isInteger(r.at)||r.at<tape.start||r.at>tape.end||!r.me||r.me.cash<0||r.me.qty<0)throw Error("存档进度异常，未覆盖原记录");
    offset=0;span=50;revealAt=null;
  }
  function newRound(e,previous=null,amount,preview=false){
    if(st.active)throw Error("请先完成已保存的这局");
    const f=previous?previous.options:st.f;
    const training=!!previous||e.key in st.cleared||st.bank===0;
    const init=previous?previous.start:training?SEED:amount===undefined?st.bank:amount;
    if(!Number.isFinite(init)||init<=0||round(init)!==init)throw Error("请输入大于零的积分，最多两位小数");
    if(!training&&init>st.bank)throw Error("带入金额超过生涯可用积分");
    const r={key:e.key,at:e.s,days:f.days,start:init,rate:f.rate,frame:15,me:account(init),bots:RIVALS.map(()=>account(init)),
      quest:!training?st.quest||null:null,options:copy(f),hint:f.hint,hinted:f.hint,moves:0,practice:training,curve:[],mode:f.mode,
      rival:RIVALS.findIndex(x=>x[0]===f.rival),alert:""};
    prepare(r);
    if(preview){r.preview=true;r.priorAmount=st.lastStake}
    if(!training){r.before=st.bank;st.bank=round(st.bank-init);st.lastStake=init}
    r.curve.push(rowCurve(tape,r));st.active=r;screen="play";replay=null;
    tip="";
  }
  function finish(){
    const r=st.active,t=tape;
    if(!r||screen!=="play")throw Error("当前没有进行中的训练");
    const seenEnd=r.at===t.end;
    if(r.me.order){record(r.me,r.at,"void","结算时撤销挂单");r.me.order=null}
    if(last(r.curve)[0]!==r.at)r.curve.push(rowCurve(t,r));
    const end=nav(r.me,t.a[r.at-1][3]),diff=round(end-r.start),op=nav(r.bots[r.rival],t.a[r.at-1][3]);
    const engaged=r.me.log.some(e=>e.qty>0);
    const watch=r.moves>=3||engaged;
    const badges=[
      {text:"走完行情，成交或分三次观察",ok:seenEnd&&watch},
      {text:"训练全程回撤不超过 3%",ok:seenEnd&&watch&&r.me.dd<=3},
      {text:"结算资产高于指定陪练",ok:seenEnd&&watch&&end>op}
    ];
    const merit=badges.filter(x=>x.ok).length*10;
    const points=r.practice?0:merit;
    r.result={seenEnd,end,diff,op,returnPct:100*diff/r.start,merit,points,badges,engaged,win:end>op};
    if(!r.practice){
      const owned=new Set(honors(st).filter(m=>m.earned).map(m=>m.id));
      st.bank=round(st.bank+end);
      r.receipt=receipt(r,r.before,st.bank);st.cashbook.unshift(r.receipt);
      st.cashbook.length=Math.min(60,st.cashbook.length);
      st.high=Math.max(st.high,st.bank);st.worst=Math.max(st.worst,100*(1-st.bank/st.high));
      const oldLevel=Math.floor(st.points/100)+1;
      st.points+=points;st.completed++;
      if(Math.floor(st.points/100)+1>oldLevel)r.result.levelUp=oldLevel+1;
      if(seenEnd&&end>op&&watch)st.won++;
      st.cleared[r.key]=merit/10;
      st.modes[r.mode]=(st.modes[r.mode]||0)+(merit>0?1:0);
      if(points>0)improve(st,r,getTicket(r));
      r.result.unlocked=honors(st).filter(m=>m.earned&&!owned.has(m.id)).map(m=>m.id);
    }else st.practice++;
    st.history.unshift(r);st.history.length=Math.min(st.history.length,40);
    if(r.quest)st.quest=null;
    st.active=null;screen="review";replay=r;offset=0;span=60;reviewFrame=15;
  }
  function snapshot(){
    const f=st.f;
    const lev=Math.floor(st.points/100)+1;
    if(screen==="home"&&st.active)prepare(st.active);
    const pending=st.active&&!st.active.practice?st.active:null;
    const playing=pending?(screen==="review"?loadTape(pack,getTicket(pending),pending.days):tape):null;
    const locked=pending?nav(pending.me,playing.a[pending.at-1][3]):0;
    const medals=honors(st),earned=medals.filter(m=>m.earned).length,mission=medals.find(m=>!m.earned);
    const summary={asof,bank:round(st.bank+locked),free:st.bank,inPlay:locked,reserved:pending?.start||0,
      suggested:Math.min(st.bank,st.lastStake||Math.max(.01,round(st.bank*.25))),medalCount:earned,medalTotal:medals.length,
      nextTitle:TITLES[lev]||("Lv."+(lev+1)),mission:mission||null,
      points:st.points,completed:st.completed,won:st.won,practice:st.practice,
      level:lev,title:TITLES[Math.min(TITLES.length-1,lev-1)],progress:st.points%100,worst:st.worst,
      cleared:Object.values(st.cleared).filter(n=>n>0).length,ever:list.length,stocks:symbols.length};
    const v={screen,tip,pause:hold,summary,quest:medals.find(m=>m.id===st.quest)||null};
    if(screen==="home"){
      const matches=list.filter(e=>accepts(e,f));
      v.medals=medals;
      v.cashbook=st.cashbook.map(x=>({...x,name:lookup.get(x.key)?.name||"历史关卡",symbol:x.key.slice(0,-11),date:x.key.slice(-10)}));
      v.f=f;v.symbols=symbols;v.count=matches.length;
      v.coarse=matches.filter(e=>e.stride>1).length;
      const withoutDate=list.filter(e=>accepts(e,{...f,date:""}));
      v.dates=[...new Set(withoutDate.map(e=>e.date))].sort().reverse();
      v.mixes=["up","range","down"].map(key=>matches.filter(e=>e.regime===key).length);
      v.latest=matches.filter(e=>e.age<=90).length;v.fresh=matches.filter(e=>!(e.key in st.cleared)).length;
      v.modes=MODES.map(([id,name,sub,icon])=>{
        const xs=list.filter(e=>accepts(e,{...f,mode:id}));
        return {id,name,sub,icon,count:xs.length,won:st.modes[id]||0};
      });
      v.rivals=RIVALS.map(([id,name,rule])=>({id,name,rule}));
      if(st.active){
        const r=st.active;
        v.resume={clock:clock(tape,r.at),name:MODES.find(x=>x[0]===r.mode)[1],balance:nav(r.me,tape.a[r.at-1][3]),
          pct:Math.floor(100*(r.at-tape.start)/(tape.end-tape.start)),practice:r.practice};
      }
      v.history=st.history.map((r,index)=>{
        const e=getTicket(r);
        return {index,name:e.name,symbol:e.ticker,date:r.key.slice(-10),pct:r.result.returnPct,
          diff:r.result.diff,dd:r.me.dd,points:r.result.points,practice:r.practice,full:r.result.seenEnd,
          mode:MODES.find(x=>x[0]===r.mode)[1],start:r.start,end:r.result.end};
      });
      return v;
    }
    const reviewing=screen==="review", r=reviewing?replay:st.active,e=getTicket(r),t=tape;
    const p=r.me,obs=observations(t,r.at),pr=obs.cur,bal=nav(p,pr),day=Math.floor((r.at-1)/t.n),local=(r.at-1)%t.n+1;
    const closed=local===t.n,auction=t.cn&&local===237;
    const show=reviewing||r.hint;
    const frame=reviewing?reviewFrame:r.frame,viewAt=reviewing&&revealAt?revealAt:r.at;
    const bars=chart(t,r,frame,viewAt,reviewing,desk?Number.MAX_SAFE_INTEGER:span,offset);offset=bars.offset;
    const guide=show?levels(desk?bars.rows:chart(t,r,frame,viewAt,reviewing,25).rows,t.a[viewAt-1][3]):null;
    if(!show&&!desk)bars.rows.forEach(x=>delete x.ma);
    const trades=who=>who.log.map(x=>({...x,when:clock(t,x.t,reviewing)}));
    const people=[p,...r.bots].map((q,i)=>({name:i?RIVALS[i-1][1]:"你",me:i===0,chosen:i===r.rival+1,
      ret:100*round(nav(q,pr)-r.start)/r.start,dd:q.dd,qty:q.qty,balance:nav(q,pr),rule:i?RIVALS[i-1][2]:"",
      log:reviewing&&i?trades(q):[]}));
    const course=MODES.find(x=>x[0]===r.mode);
    const allowed=p.qty-(closed?0:p.locked),remaining=t.end-r.at;
    const remainingRisk=round(p.qty*pr);
    const showName=reviewing||!!r.options.symbol||r.options.basket.length===1;
    const pl={stride:t.stride,mode:course[1],market:t.cn?"A 股":"美股",title:showName?e.ticker+" · "+e.name:course[1],digits:t.digits,etf:e.etf,
      when:clock(t,r.at,reviewing),clock:clock(t,viewAt,reviewing),days:r.days,day:day+1,hint:r.hint,
      price:pr,chartPrice:t.a[viewAt-1][3],guide,change:obs.change,remaining,frame,step:frameName(frame),closed,auction,
      canTrade:!!remaining&&!auction&&!p.order&&!reviewing,rate:r.rate,lot:t.cn?100:1,
      pct:Math.floor(100*(r.at-t.start)/(t.end-t.start)),practice:r.practice,
      at:r.at,first:t.start,viewAt,zoom:span,total:bars.total,offset,rows:bars.rows,
      partial:last(bars.rows).partial, cash:p.cash,qty:p.qty,marketValue:remainingRisk,avg:px(p.avg),available:allowed,
      locked:p.locked,nav:bal,start:r.start,diff:round(bal-r.start),ret:100*round(bal-r.start)/r.start,
      fees:p.fees,impact:p.impact,dd:p.dd,realized:p.realized,
      weight:bal?100*remainingRisk/bal:0,unit:e.etf?"份":"股",
      lens:show&&!reviewing?lens(t,r,r.bots[r.rival]):null,
      stop:p.stop,goal:p.goal,alert:r.alert,log:trades(p),rival:RIVALS[r.rival][1],rule:RIVALS[r.rival][2],
      rivalRet:show?people[r.rival+1].ret:null,obs:show?obs:null,suggestion:show?preset(t,r.at,pr):null,
      risk:round((p.stop-p.avg)*p.qty-p.stop*p.qty*r.rate*(feeRate+slipRate)),
      reward:round((p.goal-p.avg)*p.qty-p.goal*p.qty*r.rate*(feeRate+slipRate)),
      order:p.order?{...p.order,until:clock(t,p.order.end)}:null};
    if(desk){
      pl.preview=!!r.preview;
      pl.extraDays=reviewing?0:Math.max(0,e.available-r.days);
      pl.size=t.n;
      pl.zone=t.cn?"北京时间":"纽约时间";
      pl.known=showName;
    }
    v.play=pl;
    if(reviewing){
      const cues=[];
      if(!r.result.engaged)cues.push(r.result.op<r.start?"这次空仓避开了陪练的亏损。":"这次没有成交。比较第一笔计划和陪练的入场位置。");
      if(p.log.some(x=>x.side==="void"))cues.push("有委托落空。点记录查看当时的价格和成交条件。");
      const trigger=p.log.find(x=>x.side==="risk"&&x.why.includes("止损"));
      if(trigger&&trigger.t<r.at){
        const till=Math.min(r.at,trigger.t+60/t.stride);
        const move=100*(t.a[till-1][3]/trigger.price-1);
        cues.push("首次止损提醒后 "+(till-trigger.t)+" 个行情节点，相对提醒线 "+pct(move)+"。单次反弹无法证明该放宽止损。");
      }
      if(p.dd>3)cues.push("回撤超过 3%。同题重练时可以比较半仓和四分之一仓。");
      if(p.qty)cues.push("剩余 "+p.qty+(e.etf?" 份":" 股")+"按最后可见收价估值，未假设成交，也未扣未来卖出费。");
      if(!cues.length)cues.push("点成交记录回到决策附近，比较自己和陪练的入场差异。");
      const series=r.curve.map(row=>[row[0],row[1],row[r.rival+2]]);
      v.review={...r.result,from:clock(t,t.start,true),to:clock(t,r.at,true),symbol:e.ticker,company:e.name,
        regime:({up:"偏强",range:"震荡",down:"偏弱"})[e.regime],priorRet:e.prev,people:people.sort((a,b)=>b.balance-a.balance),
        hinted:r.hinted,cues,series,canRedo:!st.active,net:r.receipt?.after??summary.bank,receipt:r.receipt||null,
        earned:medals.filter(m=>(r.result.unlocked||[]).includes(m.id))};
    }
    return v;
  }

  function selectOpening(){
    const all=list.filter(e=>accepts(e,st.f));
    if(peek&&all.includes(peek))return peek;
    let fresh=all.filter(e=>!(e.key in st.cleared));
    if(desk&&fresh.length>1&&lastPeek)fresh=fresh.filter(e=>e!==lastPeek);
    if(!all.length)return null;
    return draw(fresh.length?fresh:all,st.f,st.history.map(x=>lookup.get(x.key)?.regime),random,st.history.slice(0,3).map(x=>lookup.get(x.key)).filter(Boolean));
  }
  // Do not mutate the shared state until the chosen tape has been retrieved.
  // Keep the draw across retries, including when a connection drops mid-load.
  let pendingOpening=null,lastPeek=null;
  function requireTape(cmd){
    let e=null;
    if(cmd.op==="start"&&screen==="home"&&!st.active){
      e=pendingOpening=pendingOpening||selectOpening();
    }else{
      if(cmd.op==="config"||cmd.op==="challenge"){pendingOpening=null;if(cmd.shuffle||cmd.op==="challenge")peek=null}
      if(st.active&&!pack.blocks[getTicket(st.active).bi].days)e=getTicket(st.active);
      else if(cmd.op==="history"&&screen==="home"&&Number.isInteger(cmd.index)&&st.history[cmd.index])e=getTicket(st.history[cmd.index]);
    }
    return e&&!pack.blocks[e.bi].days?e.bi:null;
  }
  function dispatch(cmd){
    const op=cmd.op||"state";
    hold=false;tip="";dirty=false;
    if(op==="home"){
      const a=st.active;
      if(a?.preview){
        peek=getTicket(a);st.active=null;
        if(!a.practice){st.bank=a.before;st.lastStake=a.priorAmount}
      }
      screen="home";replay=null;offset=0;revealAt=null;return;
    }
    if(op==="state")return;
    if(op==="challenge"&&screen==="home"){
      if(st.active)throw Error("先完成已保存的这局，再挑战勋章");
      if(!st.bank)throw Error("可用积分为零，当前可使用独立练习");
      const selected=lesson(st,list,cmd.id);
      validateOptions(selected,symbols);st.f=selected;st.quest=cmd.id;dirty=true;return;
    }
    if(op==="config"&&screen==="home"){
      const f=cmd.reset?{...profile(pack.tag).f,hint:st.f.hint,rate:st.f.rate,rival:st.f.rival,mode:st.f.mode}:{...st.f};
      for(const [k,v] of Object.entries(cmd.fields||{}))if(Object.keys(f).includes(k))f[k]=v;
      validateOptions(f,symbols);
      if(!st.active)st.quest=null;
      st.f=f;dirty=true;return;
    }
    if(op==="start"&&screen==="home"){
      const selected=pendingOpening||selectOpening();
      if(!selected)throw Error("没有符合条件的题目，试试重置筛选");
      const preview=desk&&cmd.preview===true;
      newRound(selected,null,cmd.amount,preview);
      lastPeek=selected;peek=null;pendingOpening=null;
      dirty=!preview;return;
    }
    if(op==="resume"&&screen==="home"&&st.active){prepare(st.active);screen="play";return}
    if(op==="history"&&screen==="home"&&Number.isInteger(cmd.index)&&st.history[cmd.index]){
      replay=st.history[cmd.index];prepare(replay);screen="review";reviewFrame=15;return;
    }
    if(op==="redo"&&screen==="review"&&replay){newRound(getTicket(replay),replay);dirty=true;return}
    if(op==="seek"&&screen==="review"){
      if(!Number.isInteger(cmd.at)||cmd.at<tape.start||cmd.at>replay.at)throw Error("超出本局复盘范围");
      revealAt=cmd.at;offset=0;return;
    }
    if(op==="frame"&&screen!=="home"){
      if(!FRAMES.includes(cmd.value)||cmd.value<tape.stride)throw Error("本题最细为 "+tape.stride+" 分钟");
      if(screen==="review")reviewFrame=cmd.value;
      else {st.active.frame=cmd.value;dirty=true}
      offset=0;return;
    }
    if(op==="zoom"&&screen!=="home"){if([24,36,50,60,90,120].includes(cmd.value))span=cmd.value;offset=0;return}
    if(op==="offset"&&screen!=="home"){if(Number.isInteger(cmd.value))offset=Math.max(0,cmd.value);return}
    const r=st.active;
    if(screen!=="play"||!r)throw Error("请先打开一局训练");
    const p=r.me;
    if(op==="extend"&&desk){
      const e=getTicket(r);
      if(r.at!==tape.end||r.days>=e.available||p.order)throw Error("已经到这段行情的末尾");
      // Keep this very account and its opponents. No synthetic day, second
      // stake, rewind, or application of the new day before its first bar.
      const longer=loadTape(pack,e,r.days+1);
      r.days++;r.options.days=r.days;tape=longer;offset=0;
      tip=step(tape,r,tape.stride);hold=true;r.alert=tip||"";
    }else if(op==="quick"&&desk){
      const extra=tape.stride>1?"下一根开价":"下一分钟开盘";
      place(tape,r,p,cmd.side,cmd.frac,0,extra);
      offset=0;tip=step(tape,r,tape.stride);hold=true;r.alert=tip||"";
    }else if(op==="hint"){
      r.hint=!r.hint;r.hinted=r.hinted||r.hint;st.f.hint=r.hint;
    }else if(op==="finish"){
      if(r.preview)throw Error("先推进一根，或直接换题");
      finish();
    }else if(op==="advance"){
      if(r.at===tape.end)throw Error("本局已走完，请结算");
      offset=0;tip=step(tape,r,cmd.step,cmd.automatic===true);hold=!!tip||r.at===tape.end||r.at%tape.n===0;
      r.alert=tip||"";
      if(!tip&&r.at===tape.end)tip="已到最后一根，点击结算查看战绩";
    }else if(op==="order"){
      const count=place(tape,r,p,cmd.side,cmd.frac,cmd.limit??0,cmd.limit?"手动限价":(tape.stride>1?"下一根开价":"下一分钟开盘"));
      r.alert="";tip="已挂 "+count+(getTicket(r).etf?" 份":" 股")+"，下个行情节点起尝试成交";offset=0;hold=true;
    }else if(op==="cancel"&&p.order){
      p.order=null;record(p,r.at,"void","手动撤单");tip="已撤单";hold=true;
    }else if(op==="dismiss"){r.alert=""}
    else if(op==="levels"&&p.qty&&(r.at<tape.end||(desk&&r.days<getTicket(r).available))){
      const cur=tape.a[r.at-1][3],stop=tickRound(tape,cmd.stop),goal=tickRound(tape,cmd.goal);
      if(!(Number.isFinite(stop)&&Number.isFinite(goal)&&stop>0&&stop<cur&&goal>cur&&goal<1e6))throw Error("提醒线须满足止损低于现价，止盈高于现价");
      p.stop=stop;p.goal=goal;p.alerted=0;r.alert="";
      record(p,r.at,"levels","止损 "+priceText(tape,stop)+" · 止盈 "+priceText(tape,goal));
      tip="提醒线已更新，触及时暂停，不会自动卖出";
    }else throw Error("当前操作不可用");
    if(r.preview && (op==="advance"||op==="quick"||op==="order")){
      delete r.preview;delete r.priorAmount;
    }
    dirty=true;
  }
  return {
    send(cmd={}){
      if(catalog){
        const loadPart=requireTape(cmd);
        if(loadPart!==null)return {loadPart};
      }
      try{dispatch(cmd)}catch(error){tip=error.message||"操作失败";hold=true;dirty=false}
      const response={view:snapshot()};
      if(dirty)response.saved=durable();
      return response;
    },
    save(){return durable()}
  };
}
root.ArenaCore={create,storageTag,decision,draw,levels,unpack,FRAMES,MODES,RIVALS,ticketInfo,loadTape,observations,chart,accepts,profile,tradeClock};
if(typeof module!=="undefined")module.exports=root.ArenaCore;
})(typeof globalThis==="object"?globalThis:this);
