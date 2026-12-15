const test=require('node:test'),assert=require('node:assert/strict');
const {createLobbyFlow}=require('../lobby.js');
function setup(rolls){const calls=[],match={enterLobby:()=>calls.push(['lobby']),reset:(...args)=>calls.push(['start',...args])};let i=0;const flow=createLobbyFlow({match,random:()=>rolls[i++]});return {flow,calls}}

test('카가미 덱은 로비 양쪽에 선택하고 대전 시작 정보로 전달할 수 있다',()=>{
 let selected,n=0;const flow=createLobbyFlow({match:{enterLobby(){},setDecks:s=>selected=s,reset(){}},random:()=>n++?0:.9});flow.open();assert.equal(flow.setDeck('player','kagami'),true);assert.equal(flow.setDeck('opponent','kagami'),true);flow.roll();flow.start();assert.deepEqual(selected,{player:'kagami',opponent:'kagami'});
});

test('사사키 덱은 로비 양쪽 선택과 시작 정보에 포함된다',()=>{
 let selection,i=0;const flow=createLobbyFlow({match:{enterLobby(){},setDecks:s=>selection=s,reset(){}},random:()=>i++?0:.9});flow.open();assert.equal(flow.setDeck('player','sasaki'),true);assert.equal(flow.setDeck('opponent','sasaki'),true);flow.roll();flow.start();assert.deepEqual(selection,{player:'sasaki',opponent:'sasaki'});
});
test('로비에서는 선후공 결정 전 대전을 시작할 수 없다',()=>{
  const {flow,calls}=setup([]);flow.open();assert.equal(flow.state().stage,'ready');assert.equal(flow.start(),false);assert.deepEqual(calls,[['lobby']]);
});
test('다이스는 1~6이고 높은 숫자가 나온 내가 선공이 된다',()=>{
  const {flow,calls}=setup([.99999,0]);flow.open();flow.roll();assert.deepEqual(flow.state().dice,{player:6,opponent:1});assert.equal(flow.state().firstOwner,'player');
  assert.equal(flow.start(),true);assert.deepEqual(calls.at(-1),['start',true,'player',undefined,true]);
});
test('AI가 높은 숫자면 상대 선공으로 대전을 시작한다',()=>{
  const {flow,calls}=setup([0,.8]);flow.open();flow.roll();assert.equal(flow.state().firstOwner,'opponent');flow.start();assert.deepEqual(calls.at(-1),['start',true,'opponent',undefined,true]);
});
test('동점에서는 시작을 막고 다시 굴려 선후공을 정한다',()=>{
  const {flow,calls}=setup([.3,.3,.1,.7]);flow.open();flow.roll();assert.equal(flow.state().stage,'tie');assert.equal(flow.state().firstOwner,null);assert.equal(flow.start(),false);
  flow.roll();assert.equal(flow.state().stage,'result');flow.start();assert.deepEqual(calls.at(-1),['start',true,'opponent',undefined,true]);
});
test('결정된 결과는 다시 굴리거나 중복 시작으로 바뀌지 않는다',()=>{
  const {flow,calls}=setup([.9,0]);flow.open();flow.roll();assert.equal(flow.roll(),false);flow.start();assert.equal(flow.start(),false);assert.equal(flow.roll(),false);assert.equal(calls.filter(c=>c[0]==='start').length,1);
});
test('로컬 2인에서도 다이스 결과를 사용하고 모드 변경은 이전 결과를 비운다',()=>{
  const {flow,calls}=setup([.9,0,0,.9]);flow.open();flow.roll();flow.setMode('local');assert.equal(flow.state().dice,null);assert.equal(flow.start(),false);
  flow.roll();flow.start();assert.deepEqual(calls.at(-1),['start',false,'opponent',undefined,true]);assert.equal(flow.setMode('ai'),false);
});
test('로비로 돌아오면 이전 결과를 지우고 새 다이스를 기다린다',()=>{
  const {flow,calls}=setup([.9,0]);flow.open();flow.roll();flow.start();flow.open();assert.equal(flow.state().stage,'ready');assert.equal(flow.state().dice,null);assert.equal(flow.state().firstOwner,null);assert.deepEqual(calls.at(-1),['lobby']);
});

test('자기와 상대 덱 선택을 시작 시 전달하며 덱 변경 후에는 다이스를 다시 정한다',()=>{
  let selection;const match={enterLobby(){},setDecks:s=>{selection={...s}},reset(){}};const flow=createLobbyFlow({match,random:()=>.1});flow.open();
  assert.equal(flow.state().decks.player,'mito');assert.equal(flow.setDeck('opponent','mito'),true);flow.roll();assert.equal(flow.setDeck('player','kuzuha'),true);assert.equal(flow.state().dice,null);
  assert.equal(flow.setDeck('player','invalid'),false);
  let n=0;const other=createLobbyFlow({match,random:()=>n++?0:.9});other.open();other.setDeck('opponent','mito');other.roll();other.start();assert.deepEqual(selection,{player:'mito',opponent:'mito'});
});
