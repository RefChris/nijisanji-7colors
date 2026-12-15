const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const registry=require('../deck-list.js'),{game}=require('./helpers/effects-game.cjs');
const context=vm.createContext({});for(const p of ['kagami-cards.js','sasaki-cards.js','mito-cards.js','card-info.js','card-levels.js'])vm.runInContext(fs.readFileSync(p,'utf8'),context);const info=vm.runInContext('CardInfo',context),levels=vm.runInContext('CardLevels',context);
test('츠키노 미토 16종은 독립 번호·이미지·수치로 등록하고 메인 덱은 50장이다',()=>{
  const deck=registry.getDeck('mito');assert.equal(deck.name,'츠키노 미토 덱');assert.equal(deck.channel,101);assert.equal(registry.createDeck('mito').length,50);
  assert.equal(registry.createDeck('mito').every(id=>id>=102&&id<=116),true);assert.equal(new Set(deck.entries.map(e=>e.id)).size,15);assert.ok(new Set(registry.createDeck('mito')).size>=13);
  for(let id=101;id<=116;id++){assert.ok(info[id]);assert.equal(levels[id]??null,info[id].level);const png=fs.readFileSync(registry.imagePath(id));assert.equal(png.readUInt32BE(16),492);assert.equal(png.readUInt32BE(20),id===101?350:685)}
  assert.deepEqual([...info[102].colors],['I']);assert.deepEqual([...info[105].colors],['Y','G','B','I','V']);assert.equal(info[113].power,12000);assert.equal(levels[113],5);assert.equal(info[106].restriction,'한정: 동일');
  assert.equal(registry.createDeck().every(id=>id<100),true);assert.deepEqual([...info[113].colors],['R','O','Y','G','I']);
});
test('시즈카 린의 손패 전개는 #JK와 자기 니지 5장 조건을 검사한다',()=>{
  for(const count of [0,5]){const {effects,boards,place,choose}=game(),source=place('player',104),one=place('player',107,'hand'),two=place('player',103,'hand');place('player',3,'hand');
    for(let i=0;i<count;i++)boards.player.niji.children[i].append(boards.player.colors[i]);effects.played('player',source);
    assert.equal(effects.getChoice().cards.includes(two),count===5);assert.equal(effects.getChoice().cards.includes(one),true);assert.equal(effects.getChoice().cards.length,count===5?2:1);
    choose([count===5?two:one]);assert.equal((count===5?two:one).parentElement,boards.player.field);
  }
});
test('미토 등장 강화와 근육 사랑은 턴 종료에 원복된다',()=>{
  const {effects,place,choose}=game(),target=place('player',105),source=place('player',108);effects.played('player',source);choose([target]);assert.equal(effects.power(target),15000);
  effects.played('player',place('player',114,'log'));choose([target]);assert.equal(effects.power(target),20000);effects.endTurn('player');assert.equal(effects.power(target),10000);
});
test('카에데의 동결은 레벨 조건을 검사하고 다음 실제 스타트 한 번만 유지한다',()=>{
  const {effects,boards,place,choose}=game(),target=place('opponent',2,'field',true),high=place('opponent',12,'field',true);
  effects.played('player',place('player',110));assert.deepEqual([...effects.getChoice().cards].map(c=>c.dataset.cardId),[target.dataset.cardId]);choose([target]);
  effects.startTurn('opponent');assert.equal(target.classList.contains('rested'),true);assert.equal(high.classList.contains('rested'),false);effects.startTurn('opponent');assert.equal(target.classList.contains('rested'),false);
  high.classList.add('rested');effects.played('player',place('player',113));choose([high]);effects.startTurn('opponent');assert.equal(high.classList.contains('rested'),true);
});
test('압은 레벨 6 이하 레스트 상대만 직접 로그로 보낸다',()=>{
  const {effects,boards,place,choose}=game(),rest=place('opponent',113,'field',true),active=place('opponent',105);
  effects.played('player',place('player',115,'log'));assert.equal(effects.getChoice().cards.length,1);choose([rest]);assert.equal(rest.parentElement,boards.opponent.log);assert.equal(active.parentElement,boards.opponent.field);
});
test('NEVER GLOW UP은 #JK 3장 조건과 턴당 한 번을 지킨다',()=>{
  const {effects,boards,place,choose}=game(),b=boards.player,stage=place('player',116,'stage'),target=place('player',105);place('player',107);
  assert.equal(effects.canActivateMain('player',stage),false);place('player',102);assert.equal(effects.canActivateMain('player',stage),true);
  effects.activateMain('player',stage);choose([target]);assert.equal(effects.power(target),11000);assert.equal(effects.canActivateMain('player',stage),false);effects.endTurn('player');assert.equal(effects.power(target),10000);
});
test('미토 채널은 자기 턴 배틀 승리에 한 번 상대 컬러를 공개하고 이동시키지 않는다',()=>{
  const {effects,boards,place,choose}=game();boards.player.channel.dataset.cardId='101';const unit=place('player',107),target=boards.opponent.colors[0];
  assert.equal(effects.canActivateMain('player',boards.player.channel),false);effects.wonBattle('player',unit,'player');assert.equal(effects.getChoice().kind,'reveal');choose([target]);
  assert.equal(target.dataset.faceUp,'true');assert.equal(target.parentElement,boards.opponent.colorLine);effects.wonBattle('player',unit,'player');assert.equal(effects.blocked(),false);
});
test('미토 채널의 빨강/초록 트리거는 일반 컬러 콜을 막고 턴 종료에 해제한다',()=>{
  const {effects,actions,boards,place,choose,ui}=game();boards.player.channel.dataset.cardId='101';const target=place('opponent',12);boards.opponent.phaseNumber=2;
  effects.channelTrigger('player','O',true);assert.equal(effects.blocked(),false);effects.channelTrigger('player','R',true);choose([target]);assert.equal(effects.canColorCall(target),false);
  actions.selectUnit('opponent',target);assert.equal(ui('colorCall').disabled,true);actions.beginColorCall();assert.equal(actions.getDecision(),null);effects.endTurn('opponent');assert.equal(effects.canColorCall(target),true);
});
test('미토의 배틀 종료 효과는 로그의 레벨 0 #JK를 선택해 부활한다',()=>{
  const {effects,actions,boards,place,choose,ui}=game(),unit=place('player',109,'field',true),revive=place('player',106,'log'),old=place('player',10,'log'),attacker=place('opponent',105);boards.opponent.phaseNumber=2;
  actions.selectUnit('opponent',attacker);actions.selectUnit('player',unit);assert.equal(unit.parentElement,boards.player.log);assert.equal(effects.getChoice().cards.includes(old),false);choose([revive]);assert.equal(revive.parentElement,boards.player.field);
});
test('시즈카 린은 블로커로, 히구치 카에데는 승리 SP 콜로 동작한다',()=>{
  const {effects,actions,boards,place,ui}=game(),attacker=place('player',111),blocker=place('opponent',102);boards.player.phaseNumber=2;
  actions.selectUnit('player',attacker);actions.beginColorCall();assert.equal(actions.getDecision().kind,'reaction');ui('reactionChoice').onclick();
  assert.equal(blocker.parentElement,boards.opponent.log);assert.equal(actions.getDecision().special,true);actions.getDecision().resolve(boards.opponent.colors[3]);assert.equal(effects.blocked(),false);
});
