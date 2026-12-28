const test=require('node:test'),assert=require('node:assert/strict');
const {game}=require('./helpers/effects-game.cjs');

test('수비 선택창을 접어도 공격 카드 표시와 결정 대기를 유지하고 복원 후 자동 배틀한다',()=>{
 const {actions,boards,place,ui}=game(),attacker=place('player',3),blocker=place('opponent',2);boards.player.phaseNumber=2;
 actions.selectUnit('player',attacker);actions.beginColorCall();const ticket=actions.getDecision();assert.equal(attacker.classList.contains('action-attacking'),true);
 ui('action-dialogMinimize').onclick();assert.equal(actions.getDecision(),ticket);assert.equal(actions.blocked(),true);assert.equal(ui('action-dialogRestore').parentElement.hidden,false);assert.equal(blocker.parentElement,boards.opponent.field);
 ui('action-dialogRestore').onclick();assert.equal(ui('action-dialogRestore').parentElement.hidden,true);ui('reactionChoice').onclick();assert.equal(blocker.parentElement,boards.opponent.log);assert.equal(attacker.classList.contains('action-attacking'),false);assert.equal(ui('action-dialogRestore').parentElement.hidden,true);assert.equal(actions.blocked(),false);
});
test('효과 대상 선택과 주문 순서는 최소화·복원 후에도 보존하고 초기화 시 복원 버튼을 닫는다',()=>{
 const {effects,place,ui,all}=game(),target=place('player',3),source=place('player',4);effects.played('player',source);all('effectChoice').find(x=>x.effectCard===target).onclick();
 ui('effect-dialogMinimize').onclick();assert.equal(effects.blocked(),true);ui('effect-dialogRestore').onclick();assert.equal(ui('confirmEffect').disabled,false);ui('confirmEffect').onclick();assert.equal(effects.power(target),8000);
 effects.reset('player');effects.played('player',source);ui('effect-dialogMinimize').onclick();effects.reset('player');assert.equal(ui('effect-dialogRestore').parentElement.hidden,true);ui('effect-dialogRestore').onclick();assert.equal(effects.blocked(),false);
});
test('자동 파워 비교는 카드 효과 보정을 적용하고 동률에서 양쪽 유닛을 퇴장시킨다',()=>{
 const {effects,actions,boards,place,choose,ui}=game(),attacker=place('player',2),source=place('player',4),defender=place('opponent',8,'field',true);boards.player.phaseNumber=2;effects.played('player',source);choose([attacker]);assert.equal(effects.power(attacker),6000);
 actions.selectUnit('player',attacker);actions.selectUnit('opponent',defender);assert.equal(attacker.parentElement,boards.player.log);assert.equal(defender.parentElement,boards.opponent.log);assert.equal(actions.getDecision(),null);assert.equal(ui('confirmBattle'),undefined);
});

test('기동 메인 채널은 턴당 1회이며 다음 턴에 다시 사용할 수 있다',()=>{
  const {effects,boards}=game(),b=boards.player;
  effects.activateMain('player',b.channel);assert.equal(b.deck.length,5);assert.equal(b.log.children.length,1);
  effects.activateMain('player',b.channel);assert.equal(b.deck.length,5);
  b.turnNumber++;effects.activateMain('player',b.channel);assert.equal(b.log.children.length,2);
  b.phaseNumber=2;b.turnNumber++;effects.activateMain('player',b.channel);assert.equal(b.log.children.length,2);
});

test('등장 시 파워 증가와 턴 종료 시 원복을 처리한다',()=>{
  const {effects,place,choose}=game(),target=place('player',12),source=place('player',4);
  effects.played('player',source);assert.equal(effects.blocked(),true);choose([target]);
  assert.equal(effects.power(target),13000);effects.endTurn('player');assert.equal(effects.power(target),8000);
});

test('이브라힘은 덱 3장을 공개하고 선택 순서대로 아래에 놓은 후 합계 파워를 얻는다',()=>{
  const {effects,boards,place,all,choose}=game(),unit=place('player',5);
  effects.played('player',unit);const cards=all('effectChoice').map(n=>n.effectCard);
  assert.ok(cards.every(c=>effects.pendingCards().includes(c)),'공개 중인 카드는 보존 검사에 포함');
  assert.deepEqual(cards.map(c=>+c.dataset.cardId),[3,14,12]);choose([cards[1],cards[2],cards[0]]);
  assert.equal(effects.pendingCards().length,0);
  assert.equal(effects.power(unit),13000);assert.deepEqual(boards.player.deck.map(c=>+c.dataset.cardId),[9,10,2,14,12,3]);
  effects.endTurn('player');assert.equal(effects.power(unit),0);
});

test('게임 시작 이벤트로 파워가 0 이하가 되어도 필드에 남는다',()=>{
  const {effects,place,choose,boards}=game(),enemy=place('opponent',11),revive=place('opponent',10,'log'),event=place('player',14,'log');
  effects.played('player',event);choose([enemy]);assert.equal(enemy.parentElement,boards.opponent.field);assert.equal(effects.power(enemy),-5000);
  assert.equal(revive.parentElement,boards.opponent.log);assert.equal(effects.blocked(),false);
});

test('여섯 번째 등장 전 기존 다섯 라이버 중 한 장을 선택해 로그로 보낸다',()=>{
  const {effects,boards,place,choose,all}=game();const old=Array.from({length:5},()=>place('player',10));const incoming=place('player',12,'hand');
  effects.played('player',incoming);assert.equal(boards.player.field.children.length,5);assert.equal(effects.getChoice().kind,'replace');
  assert.equal(all('effectChoice').some(c=>c.effectCard===incoming),false);
  choose([old[2]]);assert.equal(old[2].parentElement,boards.player.log);assert.equal(incoming.parentElement,boards.player.field);assert.equal(boards.player.field.children.length,5);assert.equal(effects.blocked(),false);
});

test('부활도 필드 5장 제한을 적용하고 교체 퇴장은 배틀 퇴장 효과가 아니다',()=>{
  const {effects,boards,place,choose}=game();const old=place('player',11);for(let i=0;i<4;i++)place('player',3);
  const zero=place('player',10,'log'),revive=place('player',8,'log'),enemy=place('opponent',12),event=place('player',15,'log');
  effects.played('player',event);choose([enemy]);choose([revive]);assert.equal(effects.getChoice().kind,'replace');choose([old]);
  assert.equal(revive.parentElement,boards.player.field);assert.equal(old.parentElement,boards.player.log);assert.equal(zero.parentElement,boards.player.log);
  assert.equal(boards.player.field.children.length,5);assert.equal(effects.blocked(),false);
});

test('필드 교체를 마친 뒤 등장 시 효과의 대상을 선택한다',()=>{
  const {effects,place,choose}=game();const old=Array.from({length:5},()=>place('player',3)),incoming=place('player',4,'hand');
  effects.played('player',incoming);choose([old[0]]);assert.equal(effects.getChoice().kind,'buff');assert.equal(effects.getChoice().cards.includes(old[0]),false);
  choose([old[1]]);assert.equal(effects.power(old[1]),8000);
});

test('동률로 양쪽 유닛이 퇴장한 뒤 상대 턴 배틀 퇴장 효과를 처리한다',()=>{
  const {actions,effects,boards,place,ui,choose}=game(),attacker=place('player',3),defender=place('opponent',11,'field',true),revive=place('opponent',10,'log');boards.player.phaseNumber=2;
  actions.selectUnit('player',attacker);actions.selectUnit('opponent',defender);
  assert.equal(attacker.parentElement,boards.player.log);assert.equal(defender.parentElement,boards.opponent.log);assert.ok(effects.getChoice());
  choose([revive]);assert.equal(revive.parentElement,boards.opponent.field);
});

test('영웅의 일격은 파워 감소 후 로그의 저레벨 엑스 알비오를 비용 없이 부활시킨다',()=>{
  const {effects,place,choose,boards}=game(),enemy=place('opponent',8),revive=place('player',6,'log'),event=place('player',15,'log');
  effects.played('player',event);choose([enemy]);assert.equal(effects.power(enemy),3000);choose([revive]);
  assert.equal(revive.parentElement,boards.player.field);assert.equal(revive.classList.contains('rested'),false);
  effects.endTurn('player');assert.equal(effects.power(enemy),6000);
});

test('쿠즈하 등장 효과는 로그 20장 조건을 검사하고 최대 두 장을 덱 아래로 반환한다',()=>{
  const {effects,place,choose,boards}=game(),enemy=place('opponent',12);
  const logs=Array.from({length:20},()=>place('player',10,'log')),source=place('player',13);
  effects.played('player',source);choose([enemy]);assert.equal(effects.power(enemy),4000);
  choose([logs[1],logs[0]]);assert.equal(boards.player.log.children.length,18);
  assert.equal(boards.player.deck.at(-1),logs[0]);effects.endTurn('player');assert.equal(effects.power(enemy),8000);
});

test('상대 턴 배틀로 퇴장한 쿠즈하는 로그의 Lv.0 쿠즈하를 부활시킨다',()=>{
  const {effects,place,choose,boards}=game(),unit=place('opponent',11),revive=place('opponent',10,'log');
  effects.toLog('opponent',unit,{battleActor:'player'});choose([revive]);assert.equal(revive.parentElement,boards.opponent.field);
  assert.equal(unit.parentElement,boards.opponent.log);
});

test('채널 트리거는 새로 공개된 남색·보라에만 반응하고 20장 로그 조건으로 제거한다',()=>{
  const {effects,place,choose,boards}=game();for(let i=0;i<19;i++)place('opponent',10,'log');
  const target=place('player',2),before=boards.opponent.deck.length;
  effects.channelTrigger('opponent','I',false);assert.equal(boards.opponent.deck.length,before);
  effects.channelTrigger('opponent','I',true);assert.equal(boards.opponent.log.children.length,20);choose([target]);
  assert.equal(target.parentElement,boards.player.log);
});

test('흡혈귀의 밤은 3턴 축적 후 스테이지와 카드를 반환하고 쿠즈하를 부활시킨다',()=>{
  const {effects,boards,place,all,choose}=game(),b=boards.player,stage=place('player',16,'stage'),revive=place('player',12,'log');
  effects.activateMain('player',stage);assert.equal(effects.underCards(stage).length,1);
  b.turnNumber++;effects.activateMain('player',stage);assert.equal(effects.underCards(stage).length,2);
  b.turnNumber++;effects.activateMain('player',stage);const order=all('effectChoice').map(n=>n.effectCard);assert.equal(order.length,4);
  choose([...order].reverse());choose([revive]);assert.equal(b.stage.children.length,0);assert.equal(b.stage.dataset.underCount,'0');
  assert.equal(revive.parentElement,b.field);assert.equal(b.deck.length,7);assert.equal(effects.underCards(stage).length,0);
});

test('등장 턴의 엑스 알비오 배틀 승리는 손패 비용으로 턴당 한 번 액티브 복귀한다',()=>{
  const {effects,boards,place,choose}=game(),unit=place('player',9,'field',true),cost=place('player',10,'hand');
  effects.wonBattle('player',unit,'player');choose([cost]);assert.equal(cost.parentElement,boards.player.log);assert.equal(unit.classList.contains('rested'),false);
  unit.classList.add('rested');place('player',3,'hand');effects.wonBattle('player',unit,'player');assert.equal(effects.blocked(),false);assert.equal(unit.classList.contains('rested'),true);
});

test('블로커는 공격/컬러 콜을 중지하고 자신을 레스트해 대신 배틀한다',()=>{
  const {effects,actions,boards,place,ui}=game(),attacker=place('player',3),blocker=place('opponent',2);boards.player.phaseNumber=2;
  actions.selectUnit('player',attacker);actions.beginColorCall();assert.ok(ui('reactionChoice'));ui('reactionChoice').onclick();
  assert.equal(attacker.classList.contains('rested'),true);assert.equal(blocker.parentElement,boards.opponent.log);
  assert.equal(blocker.parentElement,boards.opponent.log);
  assert.equal(boards.opponent.colors.every(c=>c.dataset.faceUp==='false'),true);assert.equal(effects.blocked(),false);
});

test('가로 엑스 알비오는 다른 이름의 라이버를 지키기 위해 로그로 가고 배틀을 중지한다',()=>{
  const {actions,boards,place,ui}=game(),attacker=place('player',3),target=place('opponent',12,'field',true),guard=place('opponent',6,'field',true);boards.player.phaseNumber=2;
  actions.selectUnit('player',attacker);actions.selectUnit('opponent',target);ui('reactionChoice').onclick();
  assert.equal(guard.parentElement,boards.opponent.log);assert.equal(target.parentElement,boards.opponent.field);
  assert.equal(attacker.classList.contains('rested'),true);assert.equal(actions.blocked(),false);
});

test('배틀 승리 SP 콜은 레스트 상태에서도 실행되며 블로커를 무시한다',()=>{
  const {effects,actions,boards,place,ui}=game(),winner=place('player',7,'field',true);place('opponent',2);boards.player.phaseNumber=1;
  effects.wonBattle('player',winner,'opponent');assert.equal(ui('reactionChoice'),undefined);assert.ok(ui('colorTarget'));
  const target=boards.opponent.colors.find(c=>c.dataset.color==='G');actions.resolveColor('opponent',target);
  assert.equal(target.parentElement,boards.opponent.niji.children[3]);assert.equal(effects.blocked(),false);
});

test('효과 선택 중 초기화하면 이전 선택창의 콜백이 상태를 바꾸지 못한다',()=>{
  const {effects,place,ui,all}=game(),source=place('player',4),target=place('player',12);
  effects.played('player',source);const stale=ui('confirmEffect');all('effectChoice')[0].onclick();effects.reset('player');stale.onclick();
  assert.equal(effects.power(target),8000);assert.equal(effects.blocked(),false);
});

test('초기화 전 선택창은 새 효과 선택창을 확정할 수 없다',()=>{
  const {effects,place,ui,all}=game(),source=place('player',4),target=place('player',12);
  effects.played('player',source);const stale=ui('confirmEffect');all('effectChoice')[0].onclick();
  effects.reset('player');effects.played('player',source);stale.onclick();
  assert.equal(effects.blocked(),true);assert.equal(effects.power(target),8000);
  all('effectChoice')[0].onclick();ui('confirmEffect').onclick();assert.equal(effects.power(target),13000);
});

test('무색 라이버도 컬러 콜을 선언해 공개하고 레스트되며 니지로 이동시키지 않는다',()=>{
 const {actions,boards,place,ui}=game(),unit=place('player',106);boards.player.phaseNumber=2;
 actions.selectUnit('player',unit);assert.equal(ui('colorCall').disabled,false);actions.beginColorCall();assert.equal(actions.getDecision().kind,'color');const target=boards.opponent.colors.find(c=>c.dataset.color==='V');actions.resolveColor('opponent',target);
 assert.equal(target.dataset.faceUp,'true');assert.equal(target.parentElement,boards.opponent.colorLine);assert.equal(unit.classList.contains('rested'),true);assert.equal(actions.blocked(),false);
});
test('무색 라이버의 컬러 콜에도 블로커가 개입할 수 있다',()=>{
 const {actions,boards,place,ui}=game(),unit=place('player',106);place('opponent',2);boards.player.phaseNumber=2;actions.selectUnit('player',unit);actions.beginColorCall();assert.equal(actions.getDecision().kind,'reaction');ui('passReaction').onclick();assert.equal(actions.getDecision().kind,'color');
});

test('무색 유닛도 카드 효과의 컬러 콜 금지를 무시할 수 없다',()=>{const {actions,effects,boards,place,card,choose,ui}=game(),unit=place('player',106);boards.player.phaseNumber=2;boards.opponent.channel=card('opponent',101);effects.channelTrigger('opponent','R',true,'player');choose([unit]);actions.selectUnit('player',unit);assert.equal(ui('colorCall').disabled,true);actions.beginColorCall();assert.equal(actions.getDecision(),null)});

