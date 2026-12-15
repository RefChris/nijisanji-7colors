// Enumerate or count legal main decks for a fixed channel. Enumeration is lazy.
const {runtime}=require('./bp01-simulation.cjs');
const {validate}=require('../deck-builder-core.js');
function poolFor(r,channel){
  return Object.entries(r.info).filter(([,c])=>r.compatible(c,r.info[channel]))
    .map(([id,c])=>({id:+id,...c})).sort((a,b)=>a.id-b.id);
}
function countDecks(pool){
  let dp=Array.from({length:51},()=>[0n,0n]);dp[0][0]=1n;
  for(const card of pool){
    const next=Array.from({length:51},()=>[0n,0n]);
    for(let n=0;n<=50;n++)for(let iris=0;iris<=1;iris++)
      for(let k=0;k<=4&&n+k<=50;k++){
        const j=iris+(card.irisOne?k:0);if(j<=1)next[n+k][j]+=dp[n][iris];
      }
    dp=next;
  }
  return dp[50][0]+dp[50][1];
}
function* enumerate(pool,channel){
  const entries=[];
  function* visit(i,left,iris){
    if(!left){yield {name:'열거 덱',channel,entries:entries.map(e=>({...e}))};return}
    if(i===pool.length||left>(pool.length-i)*4)return;
    const c=pool[i],max=Math.min(left,c.irisOne?1-iris:4);
    for(let n=0;n<=max;n++){
      if(n)entries.push({id:c.id,count:n});
      yield* visit(i+1,left-n,iris+(c.irisOne?n:0));
      if(n)entries.pop();
    }
  }
  yield* visit(0,50,0);
}
if(require.main===module){
  const r=runtime(),channel=Number(process.argv[2]),limit=Number(process.argv[3]||0);
  if(!channel){for(const [id,c] of Object.entries(r.info))if(c.type==='채널'){
    const pool=poolFor(r,+id);console.log(id,c.name,pool.length,countDecks(pool).toString());
  }}else{
    if(r.info[channel]?.type!=='채널'||!Number.isSafeInteger(limit)||limit<1)throw Error('채널 번호와 출력 상한을 지정하세요.');
    let n=0;for(const d of enumerate(poolFor(r,channel),channel)){
      if(!validate(d,r.info).valid)throw Error('Invalid generated deck');
      console.log(JSON.stringify(d));if(++n>=limit)break;
    }
  }
}
module.exports={poolFor,countDecks,enumerate};
