const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const {game}=require('./helpers/effects-game.cjs'),{createAIAdvisor}=require('../ai-advisor.js'),strategy=require('../ai-strategy.js');
const ctx=vm.createContext({});for(const f of ['kagami-cards.js','sasaki-cards.js','mito-cards.js','card-info.js'])vm.runInContext(fs.readFileSync(f,'utf8'),ctx);const info=vm.runInContext('CardInfo',ctx);
test('정체 해소용 세트 교체도 이번 턴 세트를 이미 했다면 다시 추천하지 않는다',()=>{
 const {advisor,boards,place}=setup(),b=boards.player;b.phaseNumber=3;let available=true;b.canSet=()=>available;place('player',10);place('player',7,'set');for(let i=0;i<5;i++)place('player',14,'hand');assert.equal(advisor.recommend().kind,'set');available=false;assert.equal(advisor.recommend().kind,'advance');
});
function setup(){const g=game();for(const b of Object.values(g.boards))b.deckCount=()=>b.deck.length;const state={scene:'match',enabled:true,active:'player',winner:null,ending:false};const match={state:()=>({...state})};const advisor=createAIAdvisor({boards:new Map(Object.entries(g.boards)),match,effects:g.effects,actions:g.actions,strategy,info});return {...g,state,advisor}}
test('추천은 배치·비용·상태를 변경하지 않고 기존 AI와 같은 행동을 제시한다',()=>{
 const {advisor,boards,place}=setup(),b=boards.player;const strong=place('player',12,'hand');for(let i=0;i<3;i++)place('player',10,'hand');const before=[...b.hand.children];const a=advisor.recommend();assert.equal(a.kind,'play');assert.equal(a.refs[0].node,strong);assert.equal(a.refs.filter(r=>r.role==='cost').length,3);assert.deepEqual(b.hand.children,before);assert.equal(b.field.children.length,0);assert.equal(advisor.recommend(),a);
});
test('추천 계산은 적 손패·뒷면 세트·뒷면 컬러의 정체를 읽지 않는다',()=>{
 const {advisor,boards,place}=setup(),b=boards.player,e=boards.opponent;b.phaseNumber=2;place('player',12);Object.defineProperty(e.hand,'children',{get(){throw Error('enemy hand read')}});e.set.querySelector=()=>{throw Error('enemy set read')};for(const c of e.colors)Object.defineProperty(c.dataset,'color',{get(){throw Error('hidden color read')}});const a=advisor.recommend();assert.equal(a.kind,'call');assert.equal(a.refs.filter(r=>r.node.parentElement===e.colorLine).length,7);assert.match(a.items.join(' '),/位置|위치/);
});
test('앞면 일치 컬러를 추천하고 판면 변화에 따라 다시 계산한다',()=>{
 const {advisor,boards,place}=setup();boards.player.phaseNumber=2;const blue=place('player',2),c=boards.opponent.colors[4];boards.opponent.setColorFace(c,true);let a=advisor.recommend();assert.equal(a.kind,'call');assert.ok(a.refs.some(r=>r.node===c));assert.match(a.items.join(' '),/100%/);blue.classList.add('rested');a=advisor.recommend();assert.equal(a.kind,'advance');assert.equal(a.refs.length,0);
});
test('효과 대상을 추천하며 선택을 확정하지 않는다',()=>{
 const {advisor,effects,place}=setup(),target=place('player',105),source=place('player',108);effects.played('player',source);const choice=effects.getChoice(),a=advisor.recommend();assert.equal(a.kind,'effect');assert.equal(a.refs[0].node,target);assert.equal(effects.getChoice(),choice);assert.equal(effects.power(target),10000);
});
test('상대 턴에 내 블로커를 추천할 때도 상대 손패를 읽지 않는다',()=>{
 const {advisor,effects,actions,boards,place,state}=setup();state.active='opponent';boards.opponent.phaseNumber=2;const blocker=place('player',2),attacker=place('opponent',12);for(let i=0;i<6;i++)boards.player.niji.children[i].append(boards.player.colors[i]);boards.player.setColorFace(boards.player.colors[6],true);actions.selectUnit('opponent',attacker);actions.beginColorCall();Object.defineProperty(boards.opponent.hand,'children',{get(){throw Error('enemy hand read')}});const a=advisor.recommend();assert.equal(a.kind,'reaction');assert.ok(a.refs.some(r=>r.node===blocker));assert.equal(actions.getDecision().kind,'reaction');
});
test('비용 추천은 수동 선택한 카드에 맞추며 선택을 대신하지 않는다',()=>{
 const {advisor,boards,place}=setup(),b=boards.player,source=place('player',3,'hand'),cost=place('player',10,'hand'),selected=[];b.getPayment=()=>({card:source,level:1,selected});const a=advisor.recommend();assert.equal(a.kind,'payment');assert.equal(a.refs[0].node,cost);assert.equal(a.refs[0].role,'cost');assert.equal(selected.length,0);
});
test('상대 턴과 게임 종료·로비에서는 숨긴 판면을 읽지 않는다',()=>{
 const {advisor,boards,state}=setup();Object.defineProperty(boards.player.hand,'children',{get(){throw Error('unexpected calculation')}});for(const patch of [{active:'opponent'},{scene:'lobby'},{scene:'match',winner:'player'}]){Object.assign(state,patch);assert.equal(advisor.recommend().kind,'wait')}
});
test('강제 SP 콜은 불일치할 때도 해결 대상을 안내한다',()=>{
 const {advisor,actions,boards,place}=setup(),unit=place('player',7);for(const [i,c] of boards.opponent.colors.entries()){boards.opponent.setColorFace(c,true);if(c.dataset.color!=='R')boards.opponent.niji.children[i].append(c)}actions.specialColorCall('player',unit,()=>{});const a=advisor.recommend();assert.equal(a.kind,'color');assert.equal(a.refs.length,1);assert.match(a.detail,/一致|일치하는 색이 없습니다/);assert.equal(actions.getDecision().kind,'color');
});

test('컬러 라인 제목 같은 장식 요소는 컬러 후보와 강조 대상에서 제외한다',()=>{
 const {advisor,boards,place}=setup(),{Node}=require('./helpers/effects-game.cjs');const label=new Node('span');boards.opponent.colorLine.append(label);boards.player.phaseNumber=2;place('player',12);const a=advisor.recommend();assert.equal(a.kind,'call');assert.equal(a.refs.some(r=>r.node===label),false);assert.equal(a.refs.length,8);
});
