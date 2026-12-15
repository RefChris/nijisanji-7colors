const test=require('node:test'),assert=require('node:assert/strict');
const {runtime,simulate,rng}=require('../scripts/bp01-simulation.cjs');
const AI=require('../ai-strategy.js');
test('BP01 production AI obeys three-target removal and unique-name level-sum revival',()=>{
 const r=runtime(),s={captured:[],hand:[],units:[],log:[],enemyUnits:[],ownCaptured:[],colors:[],deckCount:10};
 const cards=[1019,1019,1012,1014].map((id,i)=>({...r.info[id],id,token:String(i)}));
 const chosen=AI.effect(s,{kind:'sumRevive',cards,min:0,max:2}).map(t=>cards.find(c=>c.token===t));
 assert.equal(new Set(chosen.map(c=>c.name)).size,chosen.length);assert.ok(chosen.reduce((n,c)=>n+c.level,0)<=4);
 assert.equal(AI.effect(s,{kind:'enemy',cards,min:3,max:3}).length,3);
});
test('BP01 randomized legal decks complete on the authoritative engine with physical-card audits',()=>{
 const r=runtime(),random=rng(88212),channels=[1001,1002,1031,1032,1061,1062,1091,1092,1121,1122];
 for(let i=0;i<channels.length;i++){
  const channel=channels[i],cl=r.info[channel].class,classes=cl.split(" ");
  const pool=Object.entries(r.info).filter(([,c])=>r.compatible(c,r.info[channel])).map(([id,c])=>({id:+id,...c}));
  const counts=new Map();let iris=false;
  for(let n=0;n<50;n++){const available=pool.filter(c=>(counts.get(c.id)||0)<4&&(!c.irisOne||!iris));const c=available[Math.floor(random()*available.length)];counts.set(c.id,(counts.get(c.id)||0)+1);if(c.irisOne)iris=true}
  const key='custom-stress-'+i;r.decks.registerDeck({key,name:'stress',channel,entries:[...counts].map(([id,count])=>({id,count}))});
  for(const first of ['player','opponent']){const result=simulate(r,{seed:20000+i,playerDeck:key,opponentDeck:['kuzuha','mito','sasaki','kagami'][i%4],first});assert.ok(result.winner,JSON.stringify({channel,first,result}))}
 }
});
