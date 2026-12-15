const fs=require('node:fs'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const {Worker,isMainThread,parentPort}=require('node:worker_threads');
const {runtime,simulate}=require('./bp01-simulation.cjs');
const seed=s=>crypto.createHash('sha256').update(s).digest().readUInt32LE(0);
const key=id=>'custom-meta-'+id;
if(!isMainThread){
  const r=runtime();
  parentPort.on('message',({a,b,decks,reps})=>{
    try{
      for(const d of decks)r.decks.registerDeck({...d,key:key(d.channel)});
      const blocks=[];
      for(let i=0;i<reps;i++){
        const s=seed('tier-holdout-v1/'+a+'/'+b+'/'+i);let wins=0,losses=0,unfinished=0,firstWins=0,secondWins=0;
        for(const seat of ['player','opponent'])for(const aFirst of [true,false]){
          const other=seat==='player'?'opponent':'player';
          const result=simulate(r,{seed:s,playerDeck:key(seat==='player'?a:b),opponentDeck:key(seat==='opponent'?a:b),first:aFirst?seat:other});
          if(!result.winner)unfinished++;else if(result.winner===seat){wins++;if(aFirst)firstWins++;else secondWins++}else losses++;
        }
        blocks.push({seed:s,wins,losses,unfinished,firstWins,secondWins});
      }
      parentPort.postMessage({a,b,blocks});
    }catch(e){parentPort.postMessage({a,b,error:e.stack})}
  });
}else if(require.main===module){
  const dir='output/all-channel-optimization',input=require('./final-channel-data.cjs').load();
  assert.ok(input.finishedAt,'Finish optimization first');
  const ids=input.channels,decks=ids.map(id=>input.search[id].selected),reps=12;
  const fingerprint=crypto.createHash('sha256').update(JSON.stringify(decks)).digest('hex');
  const file=dir+'/tier-final-matches.json',report={startedAt:new Date().toISOString(),fingerprint,reps,results:[]};
  const workers=Array.from({length:Math.min(8,Math.max(1,Number(process.env.DECK_WORKERS||4)))},()=>new Worker(__filename));
  const queue=[];for(let i=0;i<ids.length;i++)for(let j=i+1;j<ids.length;j++)queue.push({a:ids[i],b:ids[j],decks,reps});
  let completed=0;
  for(const w of workers){
    w.on('message',m=>{
      if(m.error){console.error(m.error);process.exitCode=1;for(const x of workers)x.terminate();return}
      report.results.push(m);completed++;
      fs.writeFileSync(file+'.tmp',JSON.stringify(report,null,2));fs.renameSync(file+'.tmp',file);
      if(queue.length)w.postMessage(queue.shift());
      else if(completed===ids.length*(ids.length-1)/2){
        report.results.sort((x,y)=>x.a-y.a||x.b-y.b);report.finishedAt=new Date().toISOString();
        fs.writeFileSync(file,JSON.stringify(report,null,2));console.log('Round robin complete: '+completed+' matchups');
        for(const x of workers)x.terminate();
      }
    });
    w.on('error',e=>{console.error(e);process.exitCode=1;for(const x of workers)x.terminate()});
    if(queue.length)w.postMessage(queue.shift());
  }
}
