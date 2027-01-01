/* The browser only asks for a public range of historical tapes.
 * The catalog is computed from the identical, complete JSCore deck. */
(function(root){
"use strict";
function expand(data,A){
  if(data.version!==1||!/^[0-9a-f]{16}$/.test(data.tag)||!Number.isInteger(data.width)||data.width<1||
     Math.ceil(data.blocks.length/data.width)!==data.hashes.length)throw Error("题库目录未完整加载");
  const blocks=data.blocks.map(([sym,name,m,etf,stride])=>({sym,name,m,etf:!!etf,stride}));
  const starts=[],rows=data.indexed.map(([bi,di,s,date,prev,gap,fast,mask,available])=>{
    starts.push([bi,di,s]);
    const b=blocks[bi];
    return {bi,di,s,date,prev,available,stride:b.stride,key:b.sym+"-"+date,ticker:b.sym,name:b.name,market:b.m,etf:b.etf,
      regime:prev>=2?"up":prev<=-2?"down":"range",gap:gap===1?"up":gap===-1?"down":"flat",vol:fast?"fast":"calm",
      modes:A.MODES.filter((_,i)=>mask&(1<<i)).map(a=>a[0])};
  });
  const pack={version:data.version,tag:data.tag,blocks,starts};
  const catalog={tag:data.tag,asof:data.asof,rows};
  function install(start,part){
    if(!Number.isInteger(start)||start<0||!Array.isArray(part)||!part.length||
       start+part.length>blocks.length||part.some((x,i)=>x.sym!==blocks[start+i].sym||x.m!==blocks[start+i].m||
       (x.stride||1)!==(blocks[start+i].stride||1)||!Array.isArray(x.days)||!Array.isArray(x.history)))throw Error("行情与目录不一致");
    part.forEach((x,i)=>{blocks[start+i]=x});
  }
  return {pack,catalog,install};
}
if(typeof module!=="undefined"&&module.exports){module.exports={expand};return}
if(typeof ArenaCatalog==="undefined"||typeof ArenaCore==="undefined")return;
const data=ArenaCatalog;
const {pack,catalog,install}=expand(data,ArenaCore);
const base=new URL("./",location.href);
const fullURL=new URL("pack.js?v=20261220career1",base).href;
const cacheID="xq-arena-"+data.tag;
let full=false,fullSaved=false,cacheOK=true;
async function verified(response,sha){
  if(!response||!response.ok||response.redirected||!root.crypto?.subtle)throw Error("未取得完整的行情文件");
  const bytes=await response.arrayBuffer();
  const sig=await crypto.subtle.digest("SHA-256",bytes);
  if(btoa(String.fromCharCode(...new Uint8Array(sig)))!==sha)throw Error("行情文件校验失败");
  return new TextDecoder().decode(bytes);
}
async function saved(url){
  try{return await caches.match(url)}catch(_){return null}
}
async function remember(url,text){
  try{
    const cache=await caches.open(cacheID);
    await cache.put(url,new Response(text,{headers:{"Content-Type":"application/octet-stream"}}));
    return true;
  }catch(_){cacheOK=false;return false}
}
async function obtain(url,sha,signal){
  const resp=await fetch(url,{credentials:"omit",redirect:"error",referrerPolicy:"no-referrer",signal});
  return verified(resp,sha);
}
function applyFull(text){
  const m=/^var ArenaPack=(.*);\s*$/.exec(text);
  if(!m)throw Error("整包格式无法识别");
  const all=JSON.parse(m[1]);
  if(all.tag!==pack.tag||all.blocks.length!==pack.blocks.length)throw Error("整包不属于当前题库");
  install(0,all.blocks);
  full=true;
}
async function storedFull(){
  if(full)return true;
  const resp=await saved(fullURL);
  if(!resp)return false;
  try{applyFull(await verified(resp,data.full));fullSaved=true;return true}catch(_){return false}
}
async function load(bi,signal){
  if(!Number.isInteger(bi)||!pack.blocks[bi])throw Error("无效的行情编号");
  if(pack.blocks[bi].days)return;
  const group=Math.floor(bi/data.width), start=group*data.width;
  const url=new URL("parts/"+data.tag+"/"+group+".bin",base).href;
  const hash=data.hashes[group];
  const fromText=text=>{
    const part=JSON.parse(text);
    if(part.length!==Math.min(data.width,pack.blocks.length-start))throw Error("此段行情不完整");
    install(start,part);
  };
  const cached=await saved(url);
  if(cached){
    try{fromText(await verified(cached,hash));return}catch(_){}
  }
  if(await storedFull())return;
  const text=await obtain(url,hash,signal);
  if(signal.aborted)throw Error("已取消");
  fromText(text);
  await remember(url,text);
}
async function all(signal){
  if(!full&&await storedFull())return true;
  if(fullSaved)return true;
  const text=await obtain(fullURL,data.full,signal);
  if(signal.aborted)throw Error("已取消");
  applyFull(text);
  fullSaved=await remember(fullURL,text);
  return fullSaved;
}
root.ArenaPack=pack;
root.ArenaShelf={catalog,load,all,get cacheOK(){return cacheOK},get complete(){return fullSaved}};
})(globalThis);
