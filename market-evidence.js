/* One report at a time. No positions, local storage, order or notification code. */
(function (host) {
  "use strict";
  const keys = {cn:"sh000001",us:"usQQQ",hk:"hkHSI",gb:"usGLD"};
  const groups = {cn:"A 股大盘",us:"美股大盘",hk:"港股指数",gb:"黄金"};
  const zones = {北京:"Asia/Shanghai",美东:"America/New_York"};
  const exact = {usQQQ:"usQQQ.OQ",usGLD:"usGLD.AM"};
  const rows = a => Array.isArray(a) ? a : [];
  const clock = new Map();
  function stamp(seconds, zone) {
    if (!clock.has(zone)) clock.set(zone,new Intl.DateTimeFormat("en-GB",{
      timeZone:zones[zone],hourCycle:"h23",year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit"
    }));
    const parts=Object.fromEntries(clock.get(zone).formatToParts(new Date(seconds*1000)).map(v=>[v.type,v.value]));
    return parts.year+"-"+parts.month+"-"+parts.day+" "+parts.hour+":"+parts.minute;
  }
  function valid(time) {
    if(typeof time!=="string" || !/^20\d\d-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01]) ([01]\d|2[0-3]):[0-5]\d$/.test(time))return false;
    const date=new Date(time.replace(" ","T")+":00Z");
    return Number.isFinite(+date) && date.toISOString().slice(0,16).replace("T"," ")===time;
  }
  const price = s => typeof s==="string" && s.length<24 && /^\d+(?:\.\d+)?$/.test(s) && +s>0 && Number.isFinite(+s);
  // A bad record is local to its market, symbol or timeframe. Keep the input immutable.
  const fields=(v,keys)=>!!v && keys.every(k=>typeof v[k]==="string");
  function unique(items,key) {
    const counts=new Map();
    for (const v of items) counts.set(v[key],(counts.get(v[key])||0)+1);
    return items.filter(v=>v[key] && counts.get(v[key])===1);
  }
  function history(h) {
    return Number.isSafeInteger(h?.n) && typeof h.cut==="string" &&
      [h.one,h.five].every(r=>Number.isSafeInteger(r?.wins) && Number.isFinite(r.median) && Number.isFinite(r.worst));
  }
  const named=v=>v.name.trim().length>0;
  const marketShape=m=>fields(m,["key","name","at","clock","status","headline","evidence","tone"]) &&
    Array.isArray(m.lines) && Array.isArray(m.assets) && (m.report==null||typeof m.report==="string");
  const lineShape=v=>fields(v,["key","label","text","tone"]) && Array.isArray(v.details);
  const assetShape=a=>fields(a,["code","name","at","zone","price"]) && Array.isArray(a.frames) &&
    (a.change==null||Number.isFinite(a.change)) && (a.done==null||typeof a.done==="boolean") && (a.history==null||history(a.history));
  const frameShape=f=>fields(f,["period","at","last","support","resist","direction","why"]) && Array.isArray(f.indicators);
  function readable(book,now=Date.now()/1000) {
    if(book?.schema!==1 || typeof book.source!=="string" || !Number.isFinite(now) ||
      !Number.isFinite(book.epoch) || book.epoch<=0 || book.epoch>Math.min(now,4102444800) ||
      !valid(book.built) || (book.groupAt!=null && typeof book.groupAt!=="string"))return null;
    const clocks={北京:stamp(book.epoch,"北京"),美东:stamp(book.epoch,"美东")};
    if(clocks.北京!==book.built)return null;
    const unverified=book.groupAt!=null && (!valid(book.groupAt) || book.groupAt>book.built);
    const markets=[];
    for (const m of unique(rows(book.markets).filter(marketShape),"key")) {
      const local=["us","gb"].includes(m.key)?"美东":"北京";
      if(!Object.prototype.hasOwnProperty.call(keys,m.key) || m.clock!==local || !valid(m.at) || m.at>clocks[local] || !named(m))continue;
      const lines=unique(m.lines.filter(lineShape),"key")
        .filter(v=>!unverified || v.key!=="bloggers")
        .map(v=>({...v,details:v.details.filter(n=>fields(n,["label","text","tone"]))}));
      const assets=[];
      for(const a of unique(m.assets.filter(assetShape),"code")) {
        const zone=m.key==="gb" && a.code.startsWith("sh")?"北京":local;
        if(a.zone!==zone || !valid(a.at) || a.at>clocks[zone] || !price(a.price) || !named(a))continue;
        const frames=unique(a.frames.filter(frameShape),"period").filter(f=>valid(f.at) && f.at<=a.at && price(f.last))
          .map(f=>({...f,indicators:unique(f.indicators.filter(i=>fields(i,["label","state","text"])),"label")}));
        assets.push({...a,frames});
      }
      markets.push({...m,assets,lines,...(unverified?{consensus:null}:{})});
    }
    return markets.length?{...book,markets,...(unverified?{groupAt:null}:{})}:null;
  }
  function contrast(spans) {
    const v=spans.map(x=>x.word);
    if (v.includes("待核"))return "周期不齐，暂不合并方向";
    if (new Set(v).size===1) return v[0]==="偏多"?"长短线都偏强，入场还要看个股":
      v[0]==="偏空"?"长短线都偏弱，先观察能否止跌":"三个周期都在震荡";
    if (v[0]==="偏多" && v[1]!=="偏多")return "短线偏强，4 小时还没跟上";
    if (v[0]==="偏空" && v[1]!=="偏空")return "短线偏弱，4 小时没有同步走弱";
    return v[0]===v[1]?"日线与两个短周期方向不同":"各周期方向不同，分开观察";
  }
  function comparable(v) {
    return !!v && [v.authors,v.voters,v.bull,v.bear,v.wait].every(x=>Number.isSafeInteger(x) && x>=0 && x<=1e6) &&
      v.authors>=v.voters && v.bull+v.bear+v.wait===v.voters && (!Object.prototype.hasOwnProperty.call(v,"horizon") || v.horizon==="1d");
  }
  function voices(v) {
    if (!comparable(v))return "人数待核，查看原文";
    return v.voters===0?"本期没有可比观点":"看多 "+v.bull+" · 看空 "+v.bear+" · 观望 "+v.wait;
  }
  function signal(tape,book,m,a) {
    if (a.done!==true || !valid(tape?.built) || tape.built>book.built || tape.built.slice(0,10)!==book.built.slice(0,10))return "";
    const published=Date.parse(tape.built.replace(" ","T")+":00+08:00")/1000;
    if(stamp(published,a.zone)<a.at)return "";
    const id=m.key==="gb"?"gold":m.key;
    const same=rows(tape.markets).filter(x=>x?.key===id).flatMap(x=>rows(x.items))
      .filter(x=>x && (x.code===a.code || x.code===(exact[a.code] || a.code)) && x.date===a.at.slice(0,10));
    if(same.length>1)return "同日行情有多份，技术信号单列";
    const x=same[0];
    if(!x || x.err===true || !Number.isFinite(x.close) || x.close<=0)return "";
    if(Math.abs(x.close-Number(a.price))>0.0050001)return "两份收盘价不同，技术信号暂不合并";
    const marks=rows(x.sigs).filter(s=>s && s.d===x.date && s.ago===0 && typeof s.k==="string" && s.k &&
      typeof s.name==="string" && s.name.trim() && [...s.name].length<=28 && ["bull","bear"].includes(s.side));
    const names=[...new Set(marks.map(s=>s.name))].sort();
    if(!names.length)return "";
    if(new Set(marks.map(s=>s.side)).size>1)return "同日技术信号有多有空";
    return "同日指标 · "+names.slice(0,2).join("、");
  }
  function make(book,m,tape,now=Date.now()/1000) {
    if(!marketShape(m) || !Object.prototype.hasOwnProperty.call(keys,m.key) || book?.schema!==1 ||
      !Number.isFinite(book.epoch) || book.epoch<=0 || book.epoch>Math.min(now,4102444800) || !Number.isFinite(now) ||
      rows(book.markets).filter(x=>marketShape(x) && x.key===m.key).length!==1 || !valid(book.built)) return null;
    const items=m.assets.filter(assetShape),id=keys[m.key],a=items[0],zone=["us","gb"].includes(m.key)?"美东":"北京";
    if(!a || a.code!==id || typeof a.name!=="string" || !a.name.trim() || items.filter(x=>x.code===id).length!==1 ||
       a.at!==m.at || a.zone!==m.clock || a.zone!==zone || !valid(a.at) || !price(a.price))return null;
    const local=stamp(book.epoch,zone);
    if(stamp(book.epoch,"北京")!==book.built || a.at>local)return null;
    const spans=["1h","4h","日线"].map(period=>{
      const values=a.frames.filter(v=>frameShape(v) && v.period===period),v=values[0];
      if (values.length!==1 || !valid(v.at) || v.at.slice(0,10)!==a.at.slice(0,10) || v.at>a.at ||
         (period==="日线" && (a.done!==true || v.at!==a.at)) ||
         !price(v.last) || (v.at===a.at && Math.abs(Number(v.last)-Number(a.price))>0.0050001) || !["偏多","偏空","震荡"].includes(v.direction))return {period,word:"待核",time:""};
      return {period,word:v.direction,time:v.at.slice(11)};
    });
    const opinionPeriod=!comparable(m.consensus)?"期限待核":m.consensus.horizon==="1d"?"1 日":"原报未分期限";
    return {key:m.key,code:id,name:a.name,spans,contrast:contrast(spans),voices:voices(m.consensus),opinionPeriod,
            scope:groups[m.key],radar:signal(tape,book,m,a),when:book.built.slice(0,10),
            isHistory:now-book.epoch>(m.status==="盘中"?3600:86400) || a.at.slice(0,10)!==local.slice(0,10) ||
              a.at.slice(0,10)!==stamp(now,zone).slice(0,10)};
  }
  function published(time,now=Date.now()/1000) {
    return valid(time) && Number.isFinite(now) && now>0 && now<=4102444800 && time<=stamp(now,"北京");
  }
  host.MarketEvidence=Object.freeze({make,readable,published,primary:m=>keys[m?.key]});
})(globalThis);
