const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const strategy=require('../ai-strategy.js'),{duel}=require('../scripts/analyze-winrates.cjs');
const legacyContext=vm.createContext({});vm.runInContext(fs.readFileSync('output/kuzuha-optimization/ai-strategy.before.js','utf8'),legacyContext);const legacy=legacyContext.NijiAI;
const ctx=vm.createContext({});for(const f of ['kagami-cards.js','sasaki-cards.js','mito-cards.js','card-info.js'])vm.runInContext(fs.readFileSync(f,'utf8'),ctx);const info=vm.runInContext('CardInfo',ctx);
const card=(id,token=String(id),extra={})=>({...info[id],id,token,rested:false,enteredTurn:1,...extra});
const state=extra=>({turn:1,hand:[],set:null,units:[],enemyUnits:[],log:[],stage:null,deckCount:30,captured:[],ownCaptured:[],colors:[...'ROYGBIV'].map((x,i)=>({token:'color'+i,faceUp:false})),...extra});
const json=x=>JSON.parse(JSON.stringify(x));
test('제로 조정 정책은 최적화 전 AI와 동일한 판단을 재현한다',()=>{
 const plain=strategy.create({});
 for(const s of [state({units:[card(12)],enemyUnits:[card(3,'enemy',{rested:true})]}),state({hand:[card(12),card(10,'a'),card(10,'b'),card(10,'c')]}),state({hand:[card(14),card(10,'a'),card(10,'b')],units:[card(7)],enemyUnits:[card(9,'e',{rested:true})]})]){
  assert.deepEqual(json(plain.main(s)),json(legacy.main(s)));assert.deepEqual(json(plain.action(s)),json(legacy.action(s)));
 }
});
test('쿠즈하 전용 전술 조정은 다른 세 덱의 판단을 바꾸지 않는다',()=>{
 const tuned=strategy.create({callBoost:16,battleScale:.15,coverage:4,fieldCost:2,spValue:3,reviveValue:3,stageValue:1.5,logValue:2,debuffCare:4});
 for(const id of [112,208,304])for(const enemy of [3,7,11,13]){const s=state({units:[card(id)],enemyUnits:[card(enemy,'enemy',{rested:true})],hand:[card(id),card(id+1,'a'),card(id+1,'b'),card(id+1,'c')]});assert.deepEqual(tuned.action(s),strategy.create({}).action(s));assert.deepEqual(tuned.main(s),strategy.create({}).main(s));const d={action:'battle',unit:card(enemy,'attacker'),target:card(id),options:[{token:'block',kind:'block',card:card(id===112?102:id===208?203:302)}],probability:.5};assert.equal(tuned.reaction(s,d),strategy.create({}).reaction(s,d))}
});
test('컬러 콜 중심 쿠즈하 정책은 불필요한 배틀보다 색 확보를 선택할 수 있다',()=>{
 const s=state({units:[card(12)],enemyUnits:[card(3,'enemy',{rested:true})]});assert.equal(strategy.create({}).action(s).kind,'battle');assert.equal(strategy.create({callBoost:16,battleScale:.35}).action(s).kind,'call');
});
test('파워 감소 전술은 배틀 가능한 레스트 대상을 우선한다',()=>{
 const s=state({units:[card(12)]}),rested=card(3,'rested',{rested:true}),active=card(12,'active');assert.deepEqual(strategy.create({debuffCare:4}).effect(s,{kind:'enemy',title:'게임 시작 · 상대 Lv.5 이하 라이버 선택',cards:[active,rested],max:1}),['rested']);
});
test('남은 색을 처리할 수 없는 손패 5장 정체는 세트 교체로 드로우를 준비한다',()=>{
 const s=state({units:[card(3)],captured:['Y'],set:card(7,'old-set'),hand:[card(14,'a'),card(14,'b'),card(14,'c'),card(15,'d'),card(15,'e')]});assert.equal(strategy.create({}).set(s),null);const tuned=strategy.create({cycle:true});assert.ok(s.hand.some(c=>c.token===tuned.set(s)));assert.equal(tuned.set({...s,hand:s.hand.slice(0,4)}),null);assert.equal(tuned.set({...s,units:[card(12)]}),null);
});
test('조정 정책의 시뮬레이션과 실제 상대 AI는 같은 시드에서 같은 승패를 낸다',()=>{
 const tuned=strategy.create({callBoost:10,battleScale:.6,coverage:2,logValue:1,reviveValue:2,stageValue:-1,fieldCost:1,debuffCare:4,spValue:2});
 for(const [seed,first,a,b] of [[28371,'player','mito','kuzuha'],[91872,'opponent','kuzuha','kagami'],[182371,'player','sasaki','kuzuha'],[918773,'opponent','kuzuha','mito']]){const x=duel(seed,a,b,first,false,{}, {strategy:tuned}),y=duel(seed,a,b,first,true,{}, {strategy:tuned});assert.ok(x.winner);assert.equal(y.winner,x.winner);assert.equal(y.reason,x.reason)}
});
