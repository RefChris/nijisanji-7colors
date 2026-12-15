// Uses the production authoritative engine; no second implementation of effects.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const files=['kagami-cards.js','sasaki-cards.js','mito-cards.js','bp01-cards.js','official-card-overrides.js','card-levels.js','debiru-deck.js','deck-list.js','rules.js','card-info.js','deck-builder-core.js','bp01-effects.js','card-effects.js','action-phase.js','ai-match.js','online-engine.js'];
function runtime(){const ctx=vm.createContext({crypto:require('node:crypto').webcrypto});for(const f of files)vm.runInContext(fs.readFileSync(f,'utf8'),ctx,{filename:f});return {compatible:vm.runInContext("DeckBuilderCore.compatible",ctx),info:vm.runInContext('CardInfo',ctx),decks:vm.runInContext('GameDeck',ctx),create:vm.runInContext('createOnlineEngine',ctx)}}
const rng=seed=>()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};
function simulate(r,{seed=1,playerDeck='mito',opponentDeck='kuzuha',first='player',strategy=require('../ai-strategy.js'),maxSteps=2500,trace=false}={}){
 const g=r.create({playerDeck,opponentDeck,first,mulligan:true,random:rng(seed),now:()=>0}),tail=[];let steps=0;
 const read=c=>c.id?{...r.info[c.id],...c,token:c.ref}:{...c,token:c.ref,type:'컬러',colors:[]};
 function observe(s,o){const b=s.boards[o],e=s.boards[o==='player'?'opponent':'player'];return {turn:b.turn,hand:b.hand.map(read),units:b.field.map(read),enemyUnits:e.field.map(read),set:b.set[0]?read(b.set[0]):null,stage:b.stage[0]?read(b.stage[0]):null,channel:read(b.channel),log:b.log.map(read),deckCount:b.deckCount,captured:e.niji,ownCaptured:b.niji,colors:e.colors.map(c=>({...c,token:c.ref}))}}
 for(;steps<maxSteps;steps++){
  const publicState=g.snapshot('player');if(steps%64===0)g.audit();if(publicState.state.winner){g.audit();return {winner:publicState.state.winner,reason:publicState.state.reason,steps,turns:publicState.boards.player.turn+publicState.boards.opponent.turn-1,...(trace?{tail}: {})};}
  const owner=publicState.waiting||publicState.state.active,s=g.snapshot(owner),b=s.boards[owner],q=s.choice,ob=observe(s,owner);let input;
  if(q?.kind==='mulligan'){const cheap=ob.hand.filter(c=>c.type==='라이버'&&c.level<=1).length;input={type:'mulligan',replace:!q.used&&cheap===0}}
  else if(q?.kind==='effect'){const cards=q.cards.map(read),selected=strategy.effect(ob,{...q,kind:q.effectKind,cards});input={type:'effect',cards:selected}}
  else if(q?.kind==='reaction'){const at=s.attack,enemy=observe(s,at.actor),unit=read(at.unit),options=q.options.map(o=>({...o,token:String(o.index),kind:o.label.startsWith('블로커')?'block':'protect',card:read(o.card)}));const picked=strategy.reaction(ob,{action:at.action,unit,target:at.target?read(at.target):null,options,probability:strategy.call(enemy,unit).probability});input={type:'react',option:picked===null?null:+picked}}
  else if(q?.kind==='color'){const unit=read(s.attack.unit),move=strategy.call(ob,unit),candidate=q.cards.find(c=>c.ref===move.target);input={type:'color',target:(candidate||q.cards.find(c=>!c.faceUp)||q.cards[0]).ref}}
  else if(b.phase===1){const ability=b.channel.canActivate?{source:'channel'}:b.stage.find(c=>c.canActivate)?{source:'stage'}:b.field.find(c=>c.canActivate)?{source:'unit',card:b.field.find(c=>c.canActivate).ref}:null;if(ability&&b.deckCount>0)input={type:'activate',...ability};else{const move=strategy.main(ob);if(move)input={type:'play',card:move.card,costs:move.costs}}}
  else if(b.phase===2){const move=strategy.action(ob);if(move.kind!=='pass')input={type:'act',action:move.kind==='call'?'call':'battle',unit:move.unit,...(move.target?{target:move.target}:{})}}
  else if(b.phase===3){const card=strategy.set(ob);if(card)input={type:'set',card}}
  input=input||{type:'advance'};if(trace){tail.push({owner,phase:b.phase,q:q?.kind,input,deck:b.deckCount,field:ob.units.map(c=>[c.id,c.power,c.rested]),enemy:ob.enemyUnits.map(c=>[c.id,c.power,c.rested])});if(tail.length>30)tail.shift()}
  try{g.command(owner,{...input,revision:s.revision})}catch(error){error.message+='\n'+JSON.stringify({owner,input,choice:q,state:s.state,tail});throw error}
 }
 return {winner:null,reason:'step limit',steps,...(trace?{tail}: {})};
}
module.exports={runtime,simulate,rng,files};
if(require.main===module){const r=runtime(),n=Number(process.argv[2]||20),keys=['kuzuha','mito','sasaki','kagami'];let finished=0;const start=Date.now();for(let i=0;i<n;i++){const result=simulate(r,{seed:i+1,playerDeck:keys[i%4],opponentDeck:keys[(i+1)%4],first:i%2?'player':'opponent',trace:true});if(result.winner)finished++;else console.log(JSON.stringify(result))}console.log({games:n,finished,ms:Date.now()-start})}
