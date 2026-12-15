// Independent assessment after the population search. Run before applying the new registry.
const fs=require('node:fs'),path=require('node:path'),{Worker}=require('node:worker_threads'),crypto=require('node:crypto');
const folder='output/starter-optimization',search=JSON.parse(fs.readFileSync(folder+'/search.json','utf8')),precompute=process.argv.includes('--precompute');
if(!search.finishedAt&&(!precompute||search.rounds.length!==3))throw Error('Population search is still running');
const cacheFolder=folder+'/assessment-cache';fs.mkdirSync(cacheFolder,{recursive:true});
const engineHash=crypto.createHash('sha256').update(['scripts/analyze-winrates.cjs','tests/helpers/effects-game.cjs','ai-strategy.js','ai-match.js','rules.js','card-effects.js','action-phase.js','card-info.js','mito-cards.js','sasaki-cards.js'].map(f=>fs.readFileSync(f,'utf8')).join('\n')).digest('hex');
const keys=['kuzuha','mito','sasaki'],workers=Array.from({length:4},()=>new Worker(path.resolve('scripts/optimize-starters.cjs'))),free=[...workers],queue=[],jobs=new Map();let serial=0,total=0;
function pump(){while(free.length&&queue.length){const w=free.pop(),job=queue.shift();jobs.set(job.id,{...job,w});w.postMessage({...job.task,id:job.id})}}
for(const w of workers)w.on('message',r=>{const job=jobs.get(r.id);jobs.delete(r.id);free.push(w);if(r.error)job.reject(Error(r.error));else{total+=r.rows.length;job.resolve(r.rows)}pump()});
function submit(task){return new Promise((resolve,reject)=>{queue.push({id:++serial,task,resolve,reject});pump()})}
async function run(task){const cache=cacheFolder+'/'+crypto.createHash('sha256').update(engineHash+JSON.stringify(task)).digest('hex')+'.json';if(fs.existsSync(cache)){const rows=JSON.parse(fs.readFileSync(cache,'utf8'));total+=rows.length;return rows}const chunks=Array.from({length:4},()=>[]);task.seeds.forEach((s,i)=>chunks[i%4].push(s));const rows=(await Promise.all(chunks.filter(s=>s.length).map(seeds=>submit({...task,seeds})))).flat();fs.writeFileSync(cache,JSON.stringify(rows));return rows}
const rate=rows=>rows.filter(r=>r.win).length/rows.length,selected={},selection=[];
let random=924719;const rng=()=>{random=(Math.imul(random,1664525)+1013904223)>>>0;return random/4294967296};
function pairedCI(a,b){const indices=new Map(b.map(r=>[[r.opponent,r.seed,r.first].join('/'),r.win])),groups=new Map();for(const r of a){const v=indices.get([r.opponent,r.seed,r.first].join('/'));if(v===undefined)throw Error('unpaired sample');const pair=groups.get(r.seed)||{delta:0,n:0};pair.delta+=(r.win?1:0)-(v?1:0);pair.n++;groups.set(r.seed,pair)}const xs=[...groups.values()],rep=[];for(let i=0;i<5000;i++){let delta=0,n=0;for(let j=0;j<xs.length;j++){const x=xs[Math.floor(rng()*xs.length)];delta+=x.delta;n+=x.n}rep.push(delta/n*100)}rep.sort((a,b)=>a-b);return [rep[125],rep[4874]]}
for(const key of keys){if(precompute){selected[key]=search.champions[key];continue}const original=search.validation.find(r=>r.key===key&&r.version==='original'),improved=search.validation.find(r=>r.key===key&&r.version==='improved'),gain=rate(improved.rows)-rate(original.rows);selected[key]=gain>0?search.champions[key]:search.base[key];selection.push({key,originalRate:rate(original.rows),candidateRate:rate(improved.rows),gainPP:gain*100,ci95PP:pairedCI(improved.rows,original.rows),chosen:gain>0?'candidate':'original'})}
const report={method:'Current AI, own starter pool, max4, 50 main cards. Training and selection seeds excluded from final assessment. No mulligan; both turn orders paired.',sourceSearch:folder+'/search.json',selection,selected,base:search.base,ids:search.ids,assessment:[],matrix:[],selfUpgrade:[],hashes:{}};
function save(){if(precompute)return;report.extraGames=total;report.totalGames=search.totalGames+total;fs.writeFileSync(folder+'/validated.json',JSON.stringify(report,null,2))}
(async()=>{try{
 console.log(JSON.stringify({stage:'selected',selection,selected}));
 // Compare against the same original opponent decks, so the before/after denominator is fixed.
 const finalSeeds=Array.from({length:500},(_,i)=>1200000000+(i+1)*3571);
 for(const key of keys){const bank=keys.filter(k=>k!==key).map(k=>({key:k,counts:search.base[k],label:k+'-original'}));
  for(const version of ['original','improved']){const counts=version==='original'?search.base[key]:selected[key],rows=await run({key,counts,bank,seeds:finalSeeds});report.assessment.push({key,version,counts,rate:rate(rows),rows});console.log(JSON.stringify({stage:'final-assessment',key,version,rate:rate(rows),games:rows.length}));save()}
 }
 const matrixSeeds=Array.from({length:500},(_,i)=>1800000000+(i+1)*2377);
 for(let i=0;i<3;i++)for(let j=i+1;j<3;j++){const a=keys[i],b=keys[j],rows=await run({key:a,counts:selected[a],bank:[{key:b,counts:selected[b],label:b+'-improved'}],seeds:matrixSeeds});report.matrix.push({a,b,rateA:rate(rows),rows});console.log(JSON.stringify({stage:'improved-matchup',a,b,rateA:rate(rows),games:rows.length}));save()}
 for(const key of keys){const rows=await run({key,counts:selected[key],bank:[{key,counts:search.base[key],label:key+'-original'}],seeds:Array.from({length:500},(_,i)=>1900000000+(i+1)*977)});report.selfUpgrade.push({key,rate:rate(rows),rows});console.log(JSON.stringify({stage:'same-starter-before-after',key,rate:rate(rows),games:rows.length}));save()}
 for(const key of keys){const a=report.assessment.find(r=>r.key===key&&r.version==='improved'),b=report.assessment.find(r=>r.key===key&&r.version==='original');a.gainPP=(a.rate-b.rate)*100;a.gainCI95PP=pairedCI(a.rows,b.rows)}
 for(const f of ['rules.js','ai-strategy.js','card-effects.js','action-phase.js','card-info.js','mito-cards.js','sasaki-cards.js'])report.hashes[f]=crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex');
 report.finishedAt=new Date().toISOString();save();console.log(JSON.stringify({stage:'complete',totalGames:report.totalGames,results:report.assessment.filter(r=>r.version==='improved').map(({key,rate,gainPP,gainCI95PP})=>({key,rate,gainPP,gainCI95PP}))}));
}finally{for(const w of workers)await w.terminate()}})().catch(e=>{console.error(e);process.exitCode=1});
