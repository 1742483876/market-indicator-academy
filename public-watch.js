/* Local mirror of the public, dated report introduction used by WatchReport.swift.
 * No order, valuation, portfolio or notification interface. No HTML from a report is inserted.
 */
(function(host){
  "use strict";
  const timeZones={cn:"Asia/Shanghai",us:"America/New_York"};
  const stampers=new Map();
  function clock(ms,key) {
    if(!stampers.has(key))stampers.set(key,new Intl.DateTimeFormat("en-GB",{
      timeZone:timeZones[key],hourCycle:"h23",year:"numeric",month:"2-digit",day:"2-digit",
      hour:"2-digit",minute:"2-digit",second:"2-digit",weekday:"short"
    }));
    const p=Object.fromEntries(stampers.get(key).formatToParts(new Date(ms)).map(i=>[i.type,i.value]));
    return {iso:p.year+"-"+p.month+"-"+p.day,weekend:["Sun","Sat"].includes(p.weekday),
      seconds:p.hour*3600+p.minute*60+Number(p.second)};
  }
  // Same coverage as the bundled mainland and US calendars in QuickClock and SOXLSessions.
  // No calendar outside these ranges. An article cannot open the clock by itself.
  const closedCN=new Set([101,102,216,217,218,219,220,223,406,501,504,505,619,925,1001,1002,1005,1006,1007]);
  const closedUS=new Set([20260101,20260119,20260216,20260403,20260525,20260619,20260703,20260907,20261126,20261225,
    20270101,20270118,20270215,20270326,20270531,20270618,20270705,20270906,20271125,20271224]);
  const shortUS=new Set([20261127,20261224,20271126]);
  function session(key,ms=Date.now()) {
    if(!Number.isFinite(ms) || Math.abs(ms)>8.64e15 || !["cn","us"].includes(key))return null;
    const d=clock(ms,key), cn=key==="cn",ymd=Number(d.iso.replaceAll("-",""));
    if(d.weekend || ymd<20260101 || (cn?ymd>20261231 || closedCN.has(ymd%10000):ymd>20271231 || closedUS.has(ymd)))return null;
    const end=60*(cn?900:(shortUS.has(ymd)?770:950)), open=570*60;
    const offset=cn?0:(clock(ms,"cn").seconds-d.seconds+86400)%86400;
    const start=cn?515*60:1265*60-offset;
    if(start<=0 || start>=open || d.seconds<start || d.seconds>=end)return null;
    return {...d,key,cn,start,end,open,path:"/my-notes/market-reviews/"+key+"-"+d.iso+".html"};
  }
  const tag="短线模拟观察｜";
  const closed=x=>/已失效|已放弃|已结束/.test(x);
  const leveraged=x=>/三倍|两倍|反向|杠杆/.test(x);
  const triple=new Set("SOXL TQQQ SOXS SQQQ TECL TECS SPXL SPXS UPRO SPXU FNGU TNA TZA LABU LABD".split(" "));
  const empty=new Set(["无符合条件的标的。","数据不足，暂不列价。","没有已核对的盘前名单，今天不补选。"]);
  function parse(text,d) {
    if(!d || typeof text!=="string" || text.length>5000000 || !text.includes(tag))return null;
    const header=text.match(/<header><p>([^<]{1,110})<\/p>/);
    if(!header || header[1].replace(/\s/g,"")!==(d.cn?"A股":"美股")+"·"+d.iso)return null;
    const article=text.split("<article>");
    if(article.length!==2 || !article[1].includes("</article>"))return null;
    const sections=article[1].split("</article>",1)[0].split("<h2");
    if(sections.length<2 || sections.length>9 || !sections[0].includes('id="premarket"'))return null;
    let last=null;
    const stopped=new Set();
    for(const [i,part] of sections.slice(1).entries()){
      const a=part.indexOf(">"),b=part.indexOf("</h2>");
      if(a<0 || b<=a)return null;
      const title=part.slice(a+1,b);
      if(title.length>=170 || (i===0)!==title.startsWith("盘前") || title.includes("事后"))return null;
      const regex=d.cn?/(?:北京时间|北京)\s*(\d{1,2})\s*月\s*(\d{1,2})\s*日(?:周[一二三四五六日])?\s*(\d{1,2}):(\d\d)(?::(\d\d))?/g:
        /(?:纽约|美东时间|美东)\s*(\d{1,2})\s*月\s*(\d{1,2})\s*日(?:周[一二三四五六日])?\s*(\d{1,2}):(\d\d)(?::(\d\d))?/g;
      const times=Array.from(title.matchAll(regex));
      if(times.length!==1)return null;
      const [,month,day,h,m,sec="00"]=times[0],when=h*3600+m*60+Number(sec);
      if(Number(month)!==Number(d.iso.slice(5,7)) || Number(day)!==Number(d.iso.slice(-2)) || h>=24 || m>=60 || sec>=60 ||
         when>d.seconds || when<d.start || when>=d.end || (i===0?when>=d.open:when<d.open || when<=last.when))return null;
      const body=part.slice(b+5,b+7005).split("<h3",1)[0];
      const rows=body.replace(/<\/?(?:p|br|div)\b[^>]*>/g,"\n").replace(/<\/?(?:strong|em)>/g,"")
        .split(/[\r\n]/).map(x=>x.trim()).filter(x=>x.startsWith(tag)).map(x=>x.slice(tag.length));
      if(!rows.length || rows.length>3 || body.split(tag).length!==rows.length+1)return null;
      const stamp=d.iso.slice(5)+" "+String(h).padStart(2,"0")+":"+m+(d.cn?" 北京":" 美东");
      if(rows.length===1 && empty.has(rows[0])) {
        if(i>0 && i!==sections.length-2)return null;
        return {stamp,when,items:[],empty:rows[0]};
      }
      const items=[];
      for(const row of rows) {
        const at=row.indexOf(" "),code=row.slice(0,at),detail=row.slice(at+1);
        const format=d.cn?/^(?:60|68|00|30)\d{4}$/:/^[A-Z]{1,6}(?:[.][A-Z])?$/;
        if(at<1 || row.length>114 || !format.test(code) ||
           !/^[\p{Script=Han}A-Za-z0-9 ，。、！：:·+%％~～\-—.$≤≥（）()｜/]{2,104}$/u.test(detail) ||
           /账户|持仓|买入指令|私人|密码|凭据|转账|下单|保证|稳赚|必涨|立即买|token|http|[0-9]{11}|[A-Za-z0-9]{14,}/i.test(detail) ||
           (triple.has(code) && !detail.includes("三倍")) || items.some(x=>x.code===code) ||
           (stopped.has(code) && !closed(detail)))return null;
        if(closed(detail))stopped.add(code);
        items.push({code,detail,stopped:stopped.has(code),leveraged:leveraged(detail)});
      }
      if(items.filter(x=>x.leveraged).length>1 ||
        (last && items.map(x=>x.code).join("|")!==last.items.map(x=>x.code).join("|")))return null;
      last={when,stamp,items};
    }
    return last;
  }

  const observed=new WeakMap();
  function render(root,d,data) {
    root.replaceChildren();root.hidden=true;
    if(!data || !d)return;
    function add(parent,el,text,cls) {
      const row=document.createElement(el);
      if(cls)row.className=cls;
      if(text)row.textContent=text;
      parent.append(row);return row;
    }
    const pre=data.when<d.open, crossed=pre && d.seconds>=d.open;
    const first=add(root,"div","","dw-top");
    add(first,"strong",(d.cn?"A 股":"美股")+" · "+(crossed?"等开盘复核":pre?"盘前模拟观察":"盘中模拟观察"));
    const link=add(first,"a",data.stamp+" 的报告 ›");link.href=d.path;
    if(data.empty) add(root,"p",data.empty);
    else if(crossed) add(root,"p","只有盘前记录，暂不沿用当时的价位。");
    else {
      function show(parent,row,i){
        const line=add(parent,"div","",row.stopped?"dw-stop":"dw-row");
        add(line,"b",(row.stopped?"已结束":i?"备选 "+i:"主看")+" · "+row.code);
        if(row.leveraged)add(line,"em","杠杆或反向");
        add(line,"span",row.detail);
      }
      show(root,data.items[0],0);
      if(data.items.length>1){
        const details=add(root,"details");
        add(details,"summary","同一份报告的 "+(data.items.length-1)+" 只备选");
        data.items.slice(1).forEach((item,i)=>show(details,item,i+1));
      }
      add(root,"small","按报告时点记录，未接实时行情。与 ETF 模拟持仓分开。");
    }
    root.hidden=false;
  }
  function mount(root,key){
    if(!root)return;
    const old=observed.get(root),d=session(key);
    if(old && d && old.path===d.path && old.expires>Date.now())return;
    if(old){old.abort.abort();clearTimeout(old.timer)}
    observed.delete(root);render(root,null,null);
    if(!d || location.origin!=="https://1742483876.github.io" || !location.pathname.startsWith("/market-indicator-academy/"))return;
    const job={path:d.path,abort:new AbortController(),expires:Date.now()+60000};
    observed.set(root,job);
    const timeout=setTimeout(()=>job.abort.abort(),5500);
    const valid=()=>root.isConnected && observed.get(root)===job;
    fetch(d.path,{credentials:"omit",mode:"same-origin",cache:"no-store",redirect:"error",referrerPolicy:"no-referrer",signal:job.abort.signal})
      .then(async r=>{
        if(!valid() || !r.ok || r.url!==location.origin+d.path || +r.headers.get("content-length")>5000000)return;
        const bytes=await r.arrayBuffer();
        if(!valid() || bytes.byteLength>5000000)return;
        const fresh=session(key);
        if(!fresh || fresh.path!==d.path)return;
        const data=parse(new TextDecoder("utf-8",{fatal:true}).decode(bytes),fresh);
        if(!data)return;
        const update=()=>{
          if(!valid())return;
          clearTimeout(job.timer);
          const now=session(key);
          if(!now || now.path!==d.path || now.seconds<data.when){render(root,null,null);job.refresh=null;return;}
          render(root,now,data);
          // Local expiration only. Never poll, schedule a notification or replay a previous list.
          const end=now.seconds<now.open ? now.open : now.end;
          job.expires=Math.min(job.expires,Date.now()+(end-now.seconds)*1000);
          job.timer=setTimeout(update,(end-now.seconds)*1000+50);
        };
        job.refresh=update;
        update();
      }).catch(()=>{}).finally(()=>clearTimeout(timeout));
  }
  // A mobile browser can suspend timers. Re-check expiry before showing a resumed page.
  if(typeof document!=="undefined"){
    const recheck=()=>{
      const root=document.getElementById("desk-watch"),job=observed.get(root);
      if(job && job.refresh)job.refresh();
    };
    document.addEventListener("visibilitychange",()=>{if(!document.hidden)recheck()});
    host.addEventListener("pageshow",recheck);
  }
  host.PublicWatch=Object.freeze({session,parse,mount});
})(globalThis);
