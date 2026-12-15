const fs=require('node:fs'),path=require('node:path'),{Worker}=require('node:worker_threads');
const folder='output/starter-optimization',search=JSON.parse(fs.readFileSync(folder+'/search.json','utf8'));
const key=process.argv[2]||'sasaki';if(!['kuzuha','mito','sasaki'].includes(key))throw Error('Unknown starter');
const candidates=[...new Map([search.base[key],...search.rounds.flatMap(r=>r.results.find(x=>x.key===key).finalists.map(x=>x.counts))].map(c=>[c.join(','),c])).values()];
const bank=['kuzuha','mito','sasaki'].filter(k=>k!==key).flatMap(key=>[{key,counts:search.base[key],label:key+'-original'},{key,counts:search.champions[key],label:key+'-improved'}]);
const workers=Array.from({length:4},()=>new Worker(path.resolve('scripts/optimize-starters.cjs'))),free=[...workers],queue=[],jobs=new Map();let id=0,totalGames=0;
function pump(){while(free.length&&queue.length){const w=free.pop(),j=queue.shift();jobs.set(j.id,{...j,w});w.postMessage({...j.task,id:j.id})}}
for(const w of workers)w.on('message',r=>{const j=jobs.get(r.id);jobs.delete(r.id);free.push(w);r.error?j.reject(Error(r.error)):(totalGames+=r.rows.length,j.resolve(r.rows));pump()});
function part(task){return new Promise((resolve,reject)=>{queue.push({id:++id,task,resolve,reject});pump()})}
async function evaluate(counts,seeds){const chunks=Array.from({length:4},()=>[]);seeds.forEach((s,i)=>chunks[i%4].push(s));const rows=(await Promise.all(chunks.map(seeds=>part({key,counts,bank,seeds})))).flat();return {counts,rate:rows.filter(r=>r.win).length/rows.length,rows}}
(async()=>{try{
 const seeds=Array.from({length:160},(_,i)=>450000000+(i+1)*7919),results=[];
 for(const counts of candidates){const r=await evaluate(counts,seeds);results.push(r);console.log(JSON.stringify({stage:key+'-refine',counts,rate:r.rate,games:r.rows.length,totalGames}))}
 results.sort((a,b)=>b.rate-a.rate);const best=results[0];
 const selection=await evaluate(best.counts,Array.from({length:250},(_,i)=>700000000+(i+1)*7919));
 fs.writeFileSync(folder+'/'+key+'-refinement.json',JSON.stringify({results,best:best.counts,selection,totalGames,finishedAt:new Date().toISOString()},null,2));
 console.log(JSON.stringify({stage:key+'-best',counts:best.counts,selectionRate:selection.rate,totalGames}));
}finally{for(const w of workers)await w.terminate()}})().catch(e=>{console.error(e);process.exitCode=1});
