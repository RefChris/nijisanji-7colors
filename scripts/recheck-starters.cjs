// Fresh, frozen-deck replication. Both turn order and board position are crossed.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const {Worker,isMainThread,parentPort}=require('node:worker_threads');
const registry=require('../deck-list.js'),{duel}=require('./analyze-winrates.cjs');
const previous=JSON.parse(fs.readFileSync('output/starter-optimization/validated.json','utf8'));
const keys=['kuzuha','mito','sasaki'];
const expand=(key,counts)=>previous.ids[key].flatMap((id,i)=>Array(counts[i]).fill(id));
function play(job,seed,seat,firstFocus,native=false){
 const focus=seat==='player'?'player':'opponent',other=focus==='player'?'opponent':'player',first=firstFocus?focus:other;
 const a=seat==='player'?job.key:job.opponent,b=seat==='player'?job.opponent:job.key;
 const custom={};custom[focus]=expand(job.key,job.counts);custom[other]=expand(job.opponent,job.opponentCounts);
 const r=duel(seed,a,b,first,native,custom);
 if(!r.winner){const folder='output/starter-recheck/unfinished';fs.mkdirSync(folder,{recursive:true});fs.writeFileSync(`${folder}/${job.key}-${job.opponent}-${seed}-${seat}-${firstFocus}-${job.version||'match'}.json`,JSON.stringify({key:job.key,opponent:job.opponent,counts:job.counts,opponentCounts:job.opponentCounts,seed,seat,firstFocus,result:r},null,2))}
 return {opponent:job.label||job.opponent,seed,seat,firstFocus,win:r.winner?r.winner===focus:null,reason:r.reason||'행동 상한 내 미결',winner:r.winner,steps:r.steps};
}
if(!isMainThread){parentPort.on('message',job=>{try{
 const rows=[];for(const seed of job.seeds)for(const seat of ['player','opponent'])for(const firstFocus of [true,false]){
  const row=play(job,seed,seat,firstFocus);if(job.audit){const native=play(job,seed,seat,firstFocus,true);assert.equal(native.winner,row.winner,'simulation and production opponent path must agree');assert.equal(native.reason,row.reason);row.nativeEquivalent=true}rows.push(row)
 }parentPort.postMessage({id:job.id,rows})
 }catch(error){parentPort.postMessage({id:job.id,error:error.stack})}})}
else if(require.main===module){
 const workers=Array.from({length:4},()=>new Worker(__filename)),free=[...workers],queue=[],jobs=new Map();let serial=0,totalGames=0;
 const folder='output/starter-recheck';fs.mkdirSync(folder,{recursive:true});
 const report={startedAt:new Date().toISOString(),method:'Frozen 50-card lists; max4; no mulligan; fresh SHA-256-derived seeds; first/second crossed with player/opponent board position; 500 seed clusters per test; production AI on both sides.',source:'output/starter-optimization/validated.json',baseline:previous.base,selected:previous.selected,ids:previous.ids,countAudit:{},engineAudit:[],sourceHashes:{},seedAudit:{},controllerAudit:[],assessment:[],matrix:[],selfUpgrade:[]};
 const engineFiles=['rules.js','ai-strategy.js','card-effects.js','action-phase.js','card-info.js','mito-cards.js','sasaki-cards.js'];
 for(const f of engineFiles){const hash=crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex');report.sourceHashes[f]=hash;assert.equal(hash,previous.hashes[f],`${f}: game logic changed since original assessment`);report.engineAudit.push({file:f,unchanged:true})}
 for(const key of keys){const d=registry.getDeck(key);assert.deepEqual(d.entries.map(e=>e.id),previous.ids[key]);assert.deepEqual(d.entries.map(e=>e.count),previous.selected[key]);assert.equal(registry.createDeck(key).length,50);assert.ok(d.entries.every(e=>Number.isInteger(e.count)&&e.count>=0&&e.count<=4));assert.ok(!registry.createDeck(key).includes(d.channel));report.countAudit[key]={matchesPrevious:true,total:50,maxCopies:Math.max(...d.entries.map(e=>e.count))}}
 for(const f of ['deck-list.js','scripts/analyze-winrates.cjs','tests/helpers/effects-game.cjs'])report.sourceHashes[f]=crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex');
 const used=new Set();
 for(let wave=1;wave<=3;wave++)for(const [offset,n] of [[0,8],[300000,32],[600000,96]])for(let i=1;i<=n;i++)used.add(10000000+wave*1000000+offset+i*7919);
 for(const [start,stride,n] of [[0,7919,500],[700000000,7919,250],[450000000,7919,160],[1100000000,3571,500],[1200000000,3571,500],[1700000000,2377,500],[1800000000,2377,500],[1900000000,977,500],[2100000000,977,500]])for(let i=1;i<=n;i++)used.add(start+i*stride);
 // Read all recorded earlier stages too, rather than relying solely on seed formulae.
 const scan=o=>{if(!o||typeof o!=='object')return;if(Number.isInteger(o.seed))used.add(o.seed);for(const v of Object.values(o))if(typeof v==='object')scan(v)};
 scan(previous);scan(JSON.parse(fs.readFileSync('output/starter-optimization/search.json','utf8')));
 for(const key of ['mito','sasaki'])scan(JSON.parse(fs.readFileSync(`output/starter-optimization/${key}-refinement.json`,'utf8')));
 const forbidden=new Set(used),fresh=new Set();
 function seeds(label,n){const xs=[];let i=0;while(xs.length<n){const seed=crypto.createHash('sha256').update(`starter-recheck-v1/${label}/${i++}`).digest().readUInt32LE(0);if(used.has(seed))continue;used.add(seed);fresh.add(seed);xs.push(seed)}return xs}
 const assessmentSeeds=seeds('assessment',500),matrixSeeds=seeds('matrix',500),selfSeeds=seeds('same-starter',500),auditSeeds=seeds('controller-audit',2);
 report.seeds={assessment:assessmentSeeds,matrix:matrixSeeds,selfUpgrade:selfSeeds,controllerAudit:auditSeeds};
 report.seedAudit={historicalUnique:forbidden.size,freshUnique:fresh.size,overlap:[...fresh].filter(s=>forbidden.has(s)).length};assert.equal(report.seedAudit.overlap,0);
 function pump(){while(free.length&&queue.length){const w=free.pop(),job=queue.shift();jobs.set(job.id,{...job,w});w.postMessage({...job.task,id:job.id})}}
 for(const w of workers){w.on('message',r=>{const job=jobs.get(r.id);jobs.delete(r.id);free.push(w);if(r.error)job.reject(Error(r.error));else{totalGames+=r.rows.length*(job.task.audit?2:1);job.resolve(r.rows)}pump()});w.on('error',e=>{for(const [id,j] of jobs)if(j.w===w){jobs.delete(id);j.reject(e)}})}
 function submit(task){return new Promise((resolve,reject)=>{queue.push({id:++serial,task,resolve,reject});pump()})}
 async function run(task){const pending=[];for(let i=0;i<task.seeds.length;i+=25)pending.push(submit({...task,seeds:task.seeds.slice(i,i+25)}));return (await Promise.all(pending)).flat()}
 const rate=rows=>rows.filter(r=>r.win===true).length/rows.length;
 function save(){report.totalGames=totalGames;fs.writeFileSync(folder+'/report.json',JSON.stringify(report,null,2))}
 let seedState=781023;const random=()=>{seedState=(Math.imul(seedState,1664525)+1013904223)>>>0;return seedState/4294967296};
 function bootstrap(values,denominator){const rep=[];for(let i=0;i<5000;i++){let delta=0;for(let j=0;j<values.length;j++)delta+=values[Math.floor(random()*values.length)];rep.push(delta/denominator*100)}rep.sort((a,b)=>a-b);return [rep[125],rep[4874]]}
 function pairedCI(a,b){const map=new Map(b.map(r=>[[r.opponent,r.seed,r.seat,r.firstFocus].join('/'),r.win])),groups=new Map();for(const r of a){const win=map.get([r.opponent,r.seed,r.seat,r.firstFocus].join('/'));assert.notEqual(win,undefined);groups.set(r.seed,(groups.get(r.seed)||0)+(r.win?1:0)-(win?1:0))}return bootstrap([...groups.values()],a.length)}
 function winCI(rows){const groups=new Map();for(const r of rows)groups.set(r.seed,(groups.get(r.seed)||0)+(r.win?1:0));return bootstrap([...groups.values()],rows.length)}
 (async()=>{try{
  const resuming=process.argv.includes('--resume');
  if(resuming){const partial=JSON.parse(fs.readFileSync(folder+'/report.json','utf8'));assert.deepEqual(partial.selected,report.selected);assert.deepEqual(partial.seeds,report.seeds);assert.deepEqual(partial.engineAudit,report.engineAudit);report.controllerAudit=partial.controllerAudit;report.assessment=partial.assessment;report.matrix=partial.matrix;report.selfUpgrade=partial.selfUpgrade;report.previousHarnessHash=partial.sourceHashes['scripts/analyze-winrates.cjs'];totalGames=partial.totalGames}
  for(const key of keys)for(const opponent of keys){if(report.controllerAudit.some(r=>r.key===key&&r.opponent===opponent))continue;const rows=await run({key,opponent,counts:previous.selected[key],opponentCounts:previous.selected[opponent],seeds:auditSeeds,audit:true});report.controllerAudit.push({key,opponent,pairs:rows.length,equivalent:rows.every(r=>r.nativeEquivalent)});console.log(JSON.stringify({stage:'controller-audit',key,opponent,equivalent:true,games:rows.length*2}));save()}
  for(const key of keys)for(const version of ['original','improved']){
   if(report.assessment.some(r=>r.key===key&&r.version===version))continue;
   const counts=version==='original'?previous.base[key]:previous.selected[key],tasks=keys.filter(k=>k!==key).map(opponent=>run({key,opponent,label:opponent+'-original',counts,opponentCounts:previous.base[opponent],version,seeds:assessmentSeeds}));
   const rows=(await Promise.all(tasks)).flat(),result={key,version,counts,rate:rate(rows),undecided:rows.filter(r=>r.win===null).length,rows};report.assessment.push(result);console.log(JSON.stringify({stage:'recheck-assessment',key,version,rate:result.rate,undecided:result.undecided,games:rows.length,totalGames}));save()
  }
  for(let i=0;i<3;i++)for(let j=i+1;j<3;j++){const a=keys[i],b=keys[j];if(report.matrix.some(r=>r.a===a&&r.b===b))continue;const rows=await run({key:a,opponent:b,counts:previous.selected[a],opponentCounts:previous.selected[b],seeds:matrixSeeds}),result={a,b,rateA:rate(rows),rateB:rows.filter(r=>r.win===false).length/rows.length,undecided:rows.filter(r=>r.win===null).length,ci95A:winCI(rows),rows};report.matrix.push(result);console.log(JSON.stringify({stage:'recheck-matchup',a,b,rateA:result.rateA,undecided:result.undecided,games:rows.length}));save()}
  for(const key of keys){if(report.selfUpgrade.some(r=>r.key===key))continue;const rows=await run({key,opponent:key,counts:previous.selected[key],opponentCounts:previous.base[key],seeds:selfSeeds}),result={key,rate:rate(rows),undecided:rows.filter(r=>r.win===null).length,ci95:winCI(rows),rows};report.selfUpgrade.push(result);console.log(JSON.stringify({stage:'recheck-same-starter',key,rate:result.rate,undecided:result.undecided,games:rows.length}));save()}
  for(const key of keys){const improved=report.assessment.find(r=>r.key===key&&r.version==='improved'),original=report.assessment.find(r=>r.key===key&&r.version==='original');improved.gainPP=(improved.rate-original.rate)*100;improved.gainCI95PP=pairedCI(improved.rows,original.rows);improved.bySeat=Object.fromEntries(['player','opponent'].map(seat=>[seat,rate(improved.rows.filter(r=>r.seat===seat))]));improved.byOrder={first:rate(improved.rows.filter(r=>r.firstFocus)),second:rate(improved.rows.filter(r=>!r.firstFocus))}}
  for(const f of [...engineFiles,'deck-list.js'])assert.equal(crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex'),report.sourceHashes[f],'game changed during the recheck');
  report.finishedAt=new Date().toISOString();save();console.log(JSON.stringify({stage:'complete',totalGames,results:report.assessment.filter(r=>r.version==='improved').map(({key,rate,gainPP,gainCI95PP,bySeat})=>({key,rate,gainPP,gainCI95PP,bySeat}))}));
 }finally{for(const w of workers)await w.terminate()}})().catch(e=>{console.error(e);process.exitCode=1});
}
