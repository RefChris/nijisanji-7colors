// Transfer strong legal card packages between channels and re-evaluate them.
const fs=require('node:fs'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const {Worker}=require('node:worker_threads'),{runtime}=require('./bp01-simulation.cjs');
const {poolFor}=require('./legal-decks.cjs'),{validate}=require('../deck-builder-core.js');
const hash=x=>crypto.createHash('sha256').update(x).digest('hex');
const seed=x=>crypto.createHash('sha256').update(x).digest().readUInt32LE(0);
function rng(s){return ()=>{s=(Math.imul(s,1664525)+1013904223)>>>0;return s/4294967296}}
const dir='output/all-channel-optimization',initial=JSON.parse(fs.readFileSync(dir+'/report.json','utf8'));
assert.ok(initial.finishedAt);
const r=runtime(),ids=initial.channels,pools=Object.fromEntries(ids.map(id=>[id,poolFor(r,id)]));
const bank=ids.map(id=>initial.search[id].selected),file=dir+'/refinement.json';
const fingerprint=hash(JSON.stringify(bank)),resume=process.argv.includes('--resume');
const report=resume?JSON.parse(fs.readFileSync(file,'utf8')):{startedAt:new Date().toISOString(),fingerprint,
  method:'Two rounds of cross-channel package transfer and mutation; fixed initial optimized opponent bank.',search:{},validation:{},games:0};
assert.equal(report.fingerprint,fingerprint);
function save(){fs.writeFileSync(file+'.tmp',JSON.stringify(report,null,2));fs.renameSync(file+'.tmp',file)}
const workers=Array.from({length:Math.min(8,Math.max(1,Number(process.env.DECK_WORKERS||4)))},
  ()=>new Worker(require.resolve('./optimize-all-channels.cjs')));
const free=[...workers],queue=[],active=new Map();let serial=0;
function pump(){while(free.length&&queue.length){const w=free.pop(),j=queue.shift();active.set(j.id,{...j,w});w.postMessage(j.task)}}
for(const w of workers){
  w.on('message',m=>{const j=active.get(m.id);if(!j)return;active.delete(m.id);free.push(w);m.error?j.reject(Error(m.error)):j.resolve(m.rows);pump()});
  w.on('error',e=>{for(const [id,j] of active)if(j.w===w){active.delete(id);j.reject(e)}});
}
function submit(task){return new Promise((resolve,reject)=>{const id=++serial;queue.push({id,task:{...task,id},resolve,reject});pump()})}
const sig=d=>d.entries.map(e=>e.id+':'+e.count).join(',');
const pick=(xs,random)=>xs[Math.floor(random()*xs.length)];
function unpack(id,d){return pools[id].map(c=>d.entries.find(e=>e.id===c.id)?.count||0)}
function pack(id,x){return {name:r.info[id].name+' · 최적화 덱',channel:id,
  entries:pools[id].map((c,i)=>({id:c.id,count:x[i]})).filter(e=>e.count)}}
function legal(id,x){return x.reduce((a,b)=>a+b,0)===50&&x.every(n=>Number.isInteger(n)&&n>=0&&n<=4)&&
  x.reduce((s,n,i)=>s+(pools[id][i].irisOne?n:0),0)<=1}
function mutate(id,x,random,n){
  const p=pools[id];x=[...x];
  for(let k=0;k<n;k++){
    const from=pick(x.map((v,i)=>v?i:-1).filter(i=>i>=0),random);
    const iris=x.reduce((s,v,i)=>s+(p[i].irisOne?v:0),0)-(p[from].irisOne?1:0);
    const to=x.map((v,i)=>i!==from&&v<4&&(!p[i].irisOne||!iris)?i:-1).filter(i=>i>=0);
    if(to.length){x[from]--;x[pick(to,random)]++}
  }assert.ok(legal(id,x));return x;
}
function project(id,donor,random){
  const p=pools[id],x=p.map(()=>0),available=new Map(donor.entries.map(e=>[e.id,e.count]));
  let iris=false,total=0;
  const order=p.map((c,i)=>i).sort((a,b)=>(available.get(p[b].id)||0)-(available.get(p[a].id)||0));
  for(const i of order){const n=Math.min(available.get(p[i].id)||0,p[i].irisOne?(iris?0:1):4,50-total);
    if(n){x[i]=n;total+=n;if(p[i].irisOne)iris=true}}
  while(total<50){
    const options=p.map((c,i)=>i).filter(i=>x[i]<4&&(!p[i].irisOne||!iris));
    const weights=options.map(i=>1+(available.get(p[i].id)||0)*2+(p[i].name===r.info[id].name?2:0)+(p[i].level===0?1:0));
    let t=random()*weights.reduce((a,b)=>a+b,0),chosen=options[0];
    for(let k=0;k<options.length;k++){t-=weights[k];if(t<=0){chosen=options[k];break}}
    x[chosen]++;total++;if(p[chosen].irisOne)iris=true;
  }assert.ok(legal(id,x));return x;
}
function summarize(rows){return {games:rows.length,wins:rows.filter(r=>r.win===true).length,
  losses:rows.filter(r=>r.win===false).length,unfinished:rows.filter(r=>r.win===null).length,
  score:rows.reduce((s,r)=>s+(r.win===null?.5:r.win?1:0),0)/rows.length}}
async function evaluate(deck,opponents,namespace,reps,opponentBank=bank){
  const rows=await submit({deck,opponents,namespace,reps,bank:opponentBank});report.games+=rows.length;
  return {deck,...summarize(rows),matchups:Object.fromEntries(opponents.map(id=>[id,summarize(rows.filter(r=>r.opponent===id))]))};
}
(async()=>{try{
  for(const id of ids){
    if(report.search[id])continue;
    const random=rng(seed('refine/'+id)),others=ids.filter(x=>x!==id);
    let champ=initial.search[id].selected,elites=[unpack(id,champ)],rounds=[];
    for(let wave=0;wave<2;wave++){
      const candidates=new Map(),add=x=>{if(legal(id,x)){const d=pack(id,x);candidates.set(sig(d),d)}};
      add(unpack(id,champ));add(unpack(id,initial.search[id].selected));for(const x of elites)add(x);
      if(!wave)for(const donor of bank)if(donor.channel!==id&&
        r.info[donor.channel].class.split(' ').some(c=>r.info[id].class.split(' ').includes(c)))add(project(id,donor,random));
      for(let n=0;candidates.size<20&&n<1000;n++)add(mutate(id,pick(elites,random),random,1+Math.floor(random()*8)));
      const opponents=[...others].sort((a,b)=>seed('refine-order/'+id+'/'+wave+'/'+a)-seed('refine-order/'+id+'/'+wave+'/'+b)).slice(0,4);
      const screen=await Promise.all([...candidates.values()].map(d=>evaluate(d,opponents,'refine-screen/'+id+'/'+wave,1)));
      screen.sort((a,b)=>b.score-a.score||sig(a.deck).localeCompare(sig(b.deck)));
      const finalists=[...new Map([champ,initial.search[id].selected,...screen.slice(0,4).map(v=>v.deck)].map(d=>[sig(d),d])).values()];
      const fine=await Promise.all(finalists.map(d=>evaluate(d,others.slice(0,8),'refine-fine/'+id+'/'+wave,2)));
      fine.sort((a,b)=>b.score-a.score||sig(a.deck).localeCompare(sig(b.deck)));
      champ=fine[0].deck;elites=fine.slice(0,3).map(v=>unpack(id,v.deck));rounds.push({opponents,screen,fine});
    }
    report.search[id]={selected:champ,rounds};save();console.log(JSON.stringify({stage:'refined',id,games:report.games}));
  }
  const final=ids.map(id=>report.search[id].selected);
  for(const id of ids){
    if(report.validation[id])continue;
    const others=ids.filter(x=>x!==id),old=initial.search[id].selected,chosen=report.search[id].selected;
    const before=await evaluate(old,others,'refine-holdout/'+id,2,final);
    const after=sig(old)===sig(chosen)?before:await evaluate(chosen,others,'refine-holdout/'+id,2,final);
    report.validation[id]={before,after};save();
  }
  report.finishedAt=new Date().toISOString();save();console.log(JSON.stringify({stage:'complete',games:report.games}));
}finally{await Promise.all(workers.map(w=>w.terminate()))}})().catch(e=>{console.error(e);process.exitCode=1});
