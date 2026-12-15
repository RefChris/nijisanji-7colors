const {Worker,isMainThread,parentPort}=require('node:worker_threads');
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const {duel}=require('./analyze-winrates.cjs'),registry=require('../deck-list.js');
const ctx=vm.createContext({});for(const f of ['kagami-cards.js','sasaki-cards.js','mito-cards.js','card-info.js'])vm.runInContext(fs.readFileSync(f,'utf8'),ctx);const info=vm.runInContext('CardInfo',ctx);
const keys=['kuzuha','mito','sasaki'],base=Object.fromEntries(Object.keys(registry.decks).map(k=>[k,registry.getDeck(k).entries.map(e=>e.count)])),ids=Object.fromEntries(Object.keys(registry.decks).map(k=>[k,registry.getDeck(k).entries.map(e=>e.id)]));
const expand=(key,counts)=>ids[key].flatMap((id,i)=>Array(counts[i]).fill(id));
if(!isMainThread){
 parentPort.on('message',task=>{try{const strategy=task.tuning?require('../ai-strategy.js').create(task.tuning):undefined;const rows=[];for(const opponent of task.bank)for(const seed of task.seeds)for(const first of ['player','opponent']){const r=duel(seed,task.key,opponent.key,first,false,{player:expand(task.key,task.counts),opponent:expand(opponent.key,opponent.counts)},{strategy});rows.push({opponent:opponent.label||opponent.key,seed,first,win:r.winner?r.winner==='player':null,reason:r.reason||'행동 상한 내 미결'})}parentPort.postMessage({id:task.id,rows})}catch(e){parentPort.postMessage({id:task.id,error:e.stack})}});
}else if(require.main===module){
 const workers=Array.from({length:4},()=>new Worker(__filename)),free=[...workers],queue=[],active=new Map();let serial=0,totalGames=0;
 function pump(){while(free.length&&queue.length){const w=free.pop(),job=queue.shift();active.set(job.id,{...job,w});w.postMessage({...job.task,id:job.id})}}
 for(const w of workers)w.on('message',r=>{const job=active.get(r.id);active.delete(r.id);free.push(w);r.error?job.reject(Error(r.error)):(totalGames+=r.rows.length,job.resolve(r.rows));pump()});
 function submit(task){return new Promise((resolve,reject)=>{queue.push({id:++serial,task,resolve,reject});pump()})}
 function run(task){if(task.seeds.length<=48)return submit(task);const chunks=Array.from({length:4},()=>[]);task.seeds.forEach((s,i)=>chunks[i%4].push(s));return Promise.all(chunks.filter(s=>s.length).map(seeds=>submit({...task,seeds}))).then(parts=>parts.flat())}
 const destination='output/starter-optimization';fs.mkdirSync(destination,{recursive:true});
 let rand=8712923;const rng=()=>{rand=(Math.imul(rand,1664525)+1013904223)>>>0;return rand/4294967296};
 const pick=xs=>xs[Math.floor(rng()*xs.length)],finger=c=>c.join(',');
 const mode=process.argv.includes('--high-max3')?'high-max3':'max4';
 const caps=key=>ids[key].map(id=>mode==='high-max3'&&info[id].level>=3?3:4);
 function valid(key,c){return c.length===15&&c.reduce((a,n)=>a+n,0)===50&&c.every((n,i)=>Number.isInteger(n)&&n>=0&&n<=caps(key)[i])}
 function mutate(key,parent,n=1){const c=[...parent],max=caps(key);for(let step=0;step<n;step++){const from=pick(c.map((n,i)=>n>0?i:-1).filter(i=>i>=0)),to=pick(c.map((n,i)=>n<max[i]&&i!==from?i:-1).filter(i=>i>=0));c[from]--;c[to]++}return c}
 function candidates(key,parent,old){const seen=new Map(),add=c=>{if(valid(key,c))seen.set(finger(c),c)};add(parent);add(base[key]);for(const c of old)add(c);for(let i=0;i<15;i++)for(let j=0;j<15;j++){if(i===j||!parent[i]||parent[j]>=caps(key)[j])continue;const c=[...parent];c[i]--;c[j]++;add(c)}const neighbors=[...seen.values()];for(let i=neighbors.length-1;i>0;i--){const j=Math.floor(rng()*(i+1));[neighbors[i],neighbors[j]]=[neighbors[j],neighbors[i]]}const result=new Map([[finger(parent),parent],[finger(base[key]),base[key]]]);for(const c of old)result.set(finger(c),c);for(const c of neighbors){if(result.size>=42)break;result.set(finger(c),c)}for(let i=0;i<200&&result.size<54;i++){const c=mutate(key,pick([parent,...old]),2+Math.floor(rng()*5));result.set(finger(c),c)}
 return [...new Map([...result.values()].map(c=>[finger(c),c])).values()].filter(c=>valid(key,c))}
 const score=rows=>rows.reduce((n,r)=>n+(r.win?1:0),0)/rows.length;
 async function evaluate(key,counts,bank,seeds){const rows=await run({key,counts,bank,seeds});return {counts,score:score(rows),wins:rows.filter(r=>r.win).length,games:rows.length}}
 const seeds=(start,n)=>Array.from({length:n},(_,i)=>start+(i+1)*7919);
 const resuming=process.argv.includes('--resume-selection');
 const report=resuming?JSON.parse(fs.readFileSync(destination+'/search.json','utf8')):{startedAt:new Date().toISOString(),mode,base,ids,rounds:[],totalGames:0};
 if(resuming){if(report.rounds.length!==3)throw Error('Resume requires three completed search rounds');totalGames=report.totalGames;delete report.finishedAt;delete report.validation}
 let champs=structuredClone(resuming?report.champions:base),elites=Object.fromEntries(keys.map(k=>[k,[]]));
 fs.writeFileSync(destination+'/baseline.json',JSON.stringify({base,ids},null,2));
 function save(){report.totalGames=totalGames;report.champions=champs;fs.writeFileSync(destination+'/search.json',JSON.stringify(report,null,2))}
 async function searchKey(key,wave,frozen){
  const bank=keys.filter(k=>k!==key).flatMap(k=>[{key:k,counts:base[k],label:k+'-original'},...(finger(frozen[k])===finger(base[k])?[]:[{key:k,counts:frozen[k],label:k+'-improved'}])]);
  const batch=candidates(key,champs[key],elites[key]),seedStart=10000000+wave*1000000;
  const coarse=await Promise.all(batch.map(c=>evaluate(key,c,bank,seeds(seedStart,8))));coarse.sort((a,b)=>b.score-a.score);
  console.log(JSON.stringify({stage:'coarse',wave,key,candidates:batch.length,best:coarse[0].score,totalGames}));
  const medium=await Promise.all(coarse.slice(0,8).map(c=>evaluate(key,c.counts,bank,seeds(seedStart+300000,32))));medium.sort((a,b)=>b.score-a.score);
  const finalists=[...new Map([champs[key],base[key],...medium.slice(0,3).map(x=>x.counts)].map(c=>[finger(c),c])).values()];
  const fine=await Promise.all(finalists.map(c=>evaluate(key,c,bank,seeds(seedStart+600000,96))));fine.sort((a,b)=>b.score-a.score);
  elites[key]=fine.slice(0,3).map(x=>x.counts);return {key,bank,candidates:batch.length,finalists:fine,best:fine[0]};
 }
 (async()=>{try{
  for(let wave=resuming?4:1;wave<=3;wave++){
   const frozen=structuredClone(champs),round={wave,results:[]};
   // Tasks are independent matches on four computation workers; no AI model agents.
   for(const key of keys){const result=await searchKey(key,wave,frozen);round.results.push(result);console.log(JSON.stringify({stage:'round-result',wave,key,...result.best,totalGames}))}
   for(const r of round.results)champs[r.key]=r.best.counts;report.rounds.push(round);save();
  }
  console.log(JSON.stringify({stage:'validation-start',champs,totalGames}));
  const validation=[];
  for(const key of keys){const bank=keys.filter(k=>k!==key).flatMap(k=>[{key:k,counts:base[k],label:k+'-original'},{key:k,counts:champs[k],label:k+'-improved'}]);
   for(const version of ['original','improved']){const counts=version==='original'?base[key]:champs[key],rows=await run({key,counts,bank,seeds:seeds(700000000,250)});const r={key,version,counts,score:score(rows),rows};validation.push(r);console.log(JSON.stringify({stage:'holdout',key,version,rate:r.score,games:rows.length,totalGames}))}
  }
  report.validation=validation;report.finishedAt=new Date().toISOString();save();
 }finally{for(const w of workers)await w.terminate()}})().catch(error=>{console.error(error);process.exitCode=1});
}
module.exports={base,ids,expand};
