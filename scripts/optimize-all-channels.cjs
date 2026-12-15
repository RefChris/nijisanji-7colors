// Seeded evolutionary search over every legal card in each channel's pool.
const fs=require('node:fs'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const {Worker,isMainThread,parentPort}=require('node:worker_threads');
const {runtime,simulate,files}=require('./bp01-simulation.cjs');
const {poolFor,countDecks}=require('./legal-decks.cjs');
const {validate}=require('../deck-builder-core.js');
const hash=s=>crypto.createHash('sha256').update(s).digest();
const seed=s=>hash(s).readUInt32LE(0);
function random(s){let x=s>>>0;return ()=>{x=(Math.imul(x,1664525)+1013904223)>>>0;return x/4294967296}}
const keyFor=id=>'custom-meta-'+id;
function register(r,key,deck){assert.ok(validate(deck,r.info).valid,JSON.stringify(validate(deck,r.info)));r.decks.registerDeck({...deck,key})}
if(!isMainThread){
  const r=runtime();
  parentPort.on('message',job=>{
    try{
      for(const d of job.bank)register(r,keyFor(d.channel),d);
      const focus='custom-focus';register(r,focus,job.deck);
      const rows=[];
      for(const o of job.opponents)for(let rep=0;rep<job.reps;rep++){
        const s=seed(job.namespace+'/'+o+'/'+rep);
        // Paired first/second order and physical seats, balanced for every opponent.
        for(const seat of ['player','opponent']){
          const other=seat==='player'?'opponent':'player',first=job.reps===1? 'player' : rep%2===0?seat:other;
          let result;
          try{result=simulate(r,{seed:s,playerDeck:seat==='player'?focus:keyFor(o),
            opponentDeck:seat==='opponent'?focus:keyFor(o),first})}
          catch(e){e.message+='\nREPRO '+JSON.stringify({deck:job.deck,opponent:job.bank.find(d=>d.channel===o),seed:s,seat,first});throw e}
          rows.push({opponent:o,seed:s,seat,first,win:result.winner?result.winner===seat:null,reason:result.reason});
        }
      }
      parentPort.postMessage({id:job.id,rows});
    }catch(e){parentPort.postMessage({id:job.id,error:e.stack})}
  });
}else if(require.main===module){
  const r=runtime(),channels=Object.entries(r.info).filter(([,c])=>c.type==='채널').map(([id])=>+id);
  const pools=Object.fromEntries(channels.map(id=>[id,poolFor(r,id)]));
  const sources=[...files,'ai-strategy.js','scripts/bp01-simulation.cjs','scripts/legal-decks.cjs','scripts/optimize-all-channels.cjs','deck-builder-core.js','tests/helpers/effects-game.cjs'];
  const hashes=Object.fromEntries([...new Set(sources)].map(f=>[f,hash(fs.readFileSync(f)).toString('hex')]));
  const dir='output/all-channel-optimization';fs.mkdirSync(dir,{recursive:true});
  const file=dir+'/report.json',resume=process.argv.includes('--resume');
  const report=resume?JSON.parse(fs.readFileSync(file,'utf8')):{startedAt:new Date().toISOString(),hashes,channels,
    method:'All registered channels and compatible cards; evolutionary search, production AI and authoritative engine. Equal-weight opponent bank. Heuristic search, no global optimality guarantee.',
    baseline:{},search:{},validation:{},games:0};
  if(resume){
    if(process.argv.includes('--refresh-script-hash')){
      const previous={...report.hashes};delete previous['scripts/optimize-all-channels.cjs'];
      const current={...hashes};delete current['scripts/optimize-all-channels.cjs'];
      assert.deepEqual(previous,current,'Engine changed; start a fresh search.');
      report.hashes=hashes;
    }else assert.deepEqual(report.hashes,hashes,'Source changed; start a fresh search.');
  }
  const save=()=>{const tmp=file+'.tmp';fs.writeFileSync(tmp,JSON.stringify(report,null,2));fs.renameSync(tmp,file)};
  const pick=(xs,rng)=>xs[Math.floor(rng()*xs.length)];
  const signature=d=>d.entries.map(e=>e.id+':'+e.count).join(',');
  function deck(id,counts){return {name:r.info[id].name+' · 최적화 덱',channel:id,
    entries:pools[id].map((c,i)=>({id:c.id,count:counts[i]})).filter(e=>e.count)}}
  function counts(d){return pools[d.channel].map(c=>d.entries.find(e=>e.id===c.id)?.count||0)}
  function legal(id,x){return x.every(n=>Number.isInteger(n)&&n>=0&&n<=4)&&x.reduce((a,b)=>a+b,0)===50&&
    x.reduce((n,k,i)=>n+(pools[id][i].irisOne?k:0),0)<=1}
  function mutate(id,x,rng,n=1){
    x=[...x];const p=pools[id];
    for(let k=0;k<n;k++){
      const from=x.map((n,i)=>n?i:-1).filter(i=>i>=0),a=pick(from,rng);
      const iris=x.reduce((s,n,i)=>s+(p[i].irisOne?n:0),0)-(p[a].irisOne?1:0);
      const to=x.map((n,i)=>i!==a&&n<4&&(!p[i].irisOne||iris===0)?i:-1).filter(i=>i>=0);
      if(to.length){x[a]--;x[pick(to,rng)]++}
    }
    assert.ok(legal(id,x));return x;
  }
  function randomDeck(id,rng){
    const p=pools[id],x=p.map(()=>0),channel=r.info[id];
    const weights=p.map(c=>Math.max(.15,1+(c.level===0?1.5:0)+(c.colors.length*.35)+
      (c.name===channel.name?1.4:0)+(c.effectSupport==='full'?.45:0)+(c.effectSupport==='blocker'?.5:0)));
    for(let n=0;n<50;n++){
      const iris=x.reduce((s,k,i)=>s+(p[i].irisOne?k:0),0);
      const opts=p.map((c,i)=>i).filter(i=>x[i]<4&&(!p[i].irisOne||!iris));
      let t=rng()*opts.reduce((s,i)=>s+weights[i],0),chosen=opts[0];
      for(const i of opts){t-=weights[i];if(t<=0){chosen=i;break}}x[chosen]++;
    }assert.ok(legal(id,x));return x;
  }
  const native=Object.values(r.decks.decks);
  for(const id of channels){
    if(report.baseline[id])continue;
    const existing=native.find(d=>d.channel===id);
    const rng=random(seed('baseline/'+id));
    const d=existing?{name:existing.name,channel:id,entries:existing.entries.filter(e=>e.count).sort((a,b)=>a.id-b.id)}:deck(id,randomDeck(id,rng));
    assert.ok(validate(d,r.info).valid,JSON.stringify(d));report.baseline[id]=d;
  }
  save();
  const workers=Array.from({length:Math.min(8,Math.max(1,Number(process.env.DECK_WORKERS||4)))},()=>new Worker(__filename));
  const free=[...workers],queue=[],active=new Map();let serial=0;
  function pump(){while(free.length&&queue.length){const w=free.pop(),j=queue.shift();active.set(j.id,{...j,w});w.postMessage(j.task)}}
  for(const w of workers){
    w.on('message',m=>{const j=active.get(m.id);if(!j)return;active.delete(m.id);free.push(w);m.error?j.reject(Error(m.error)):j.resolve(m.rows);pump()});
    w.on('error',e=>{for(const [id,j] of active)if(j.w===w){active.delete(id);j.reject(e)}});
  }
  function submit(task){return new Promise((resolve,reject)=>{const id=++serial;queue.push({id,task:{...task,id},resolve,reject});pump()})}
  function summary(rows){return {games:rows.length,wins:rows.filter(x=>x.win===true).length,
    losses:rows.filter(x=>x.win===false).length,unfinished:rows.filter(x=>x.win===null).length,
    score:rows.reduce((n,x)=>n+(x.win===null?.5:x.win?1:0),0)/rows.length}}
  async function evaluate(d,opponents,bank,namespace,reps){
    const rows=await submit({deck:d,opponents,bank,namespace,reps});report.games+=rows.length;return {deck:d,...summary(rows)};
  }
  const baseline=channels.map(id=>report.baseline[id]);
  (async()=>{try{
    for(const id of channels){
      if(report.search[id])continue;
      const rng=random(seed('search/'+id)),others=channels.filter(x=>x!==id);
      let champ=report.baseline[id],elites=[counts(champ)],rounds=[];
      for(let wave=0;wave<2;wave++){
        const unique=new Map(),add=x=>{if(legal(id,x)){const d=deck(id,x);unique.set(signature(d),d)}};
        add(counts(champ));add(counts(report.baseline[id]));for(const x of elites)add(x);
        for(let attempt=0;unique.size<16&&attempt<1000;attempt++){
          let x=attempt%5===0?randomDeck(id,rng):mutate(id,pick(elites,rng),rng,1+Math.floor(rng()*7));add(x);
        }
        const opponents=[...others].sort((a,b)=>seed('order/'+id+'/'+wave+'/'+a)-seed('order/'+id+'/'+wave+'/'+b)).slice(0,4);
        const screen=await Promise.all([...unique.values()].map(d=>evaluate(d,opponents,baseline,'screen/'+id+'/'+wave,1)));
        screen.sort((a,b)=>b.score-a.score||signature(a.deck).localeCompare(signature(b.deck)));
        const candidates=[...new Map([champ,report.baseline[id],...screen.slice(0,4).map(x=>x.deck)].map(d=>[signature(d),d])).values()];
        const fine=await Promise.all(candidates.map(d=>evaluate(d,others.slice(0,6),baseline,'fine/'+id+'/'+wave,2)));
        fine.sort((a,b)=>b.score-a.score||signature(a.deck).localeCompare(signature(b.deck)));
        champ=fine[0].deck;elites=fine.slice(0,3).map(x=>counts(x.deck));rounds.push({opponents,screen,fine});
      }
      report.search[id]={selected:champ,rounds,legalDeckCount:countDecks(pools[id]).toString()};save();
      console.log(JSON.stringify({stage:'search',channel:id,name:r.info[id].name,games:report.games}));
    }
    const selected=channels.map(id=>report.search[id].selected);
    for(const id of channels){
      if(report.validation[id])continue;
      const others=channels.filter(x=>x!==id);
      const chosen=report.search[id].selected,base=report.baseline[id];
      const versions=signature(chosen)===signature(base)?[chosen]:[base,chosen];
      const results=await Promise.all(versions.map(async d=>{
        const rows=await submit({deck:d,opponents:others,bank:selected,namespace:'holdout/'+id,reps:2});
        report.games+=rows.length;
        return {deck:d,...summary(rows),matchups:Object.fromEntries(others.map(o=>[o,summary(rows.filter(x=>x.opponent===o))])),rows};
      }));
      report.validation[id]={baseline:results[0],selected:results.at(-1)};save();
      console.log(JSON.stringify({stage:'holdout',channel:id,score:results.at(-1).score,games:report.games}));
    }
    report.finishedAt=new Date().toISOString();save();console.log(JSON.stringify({stage:'complete',games:report.games}));
  }finally{await Promise.all(workers.map(w=>w.terminate()))}})().catch(e=>{console.error(e);process.exitCode=1});
}
