const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const registry=require('../deck-list.js'),{game}=require('./helpers/effects-game.cjs');
const ctx=vm.createContext({});for(const f of ['kagami-cards.js','sasaki-cards.js','mito-cards.js','card-info.js','card-levels.js'])vm.runInContext(fs.readFileSync(f,'utf8'),ctx);
const info=vm.runInContext('CardInfo',ctx),levels=vm.runInContext('CardLevels',ctx);
function capture(b,n){for(let i=0;i<n;i++)b.niji.children[i].append(b.colors[i])}
test('사사키 16종은 독립 이미지와 번호를 가지며 카드별 최대 4장으로 총 50장',()=>{
 const deck=registry.getDeck('sasaki');assert.equal(deck.channel,201);assert.equal(deck.name,'사사키 사쿠 덱');assert.equal(registry.createDeck('sasaki').length,50);
 assert.equal(new Set(deck.entries.map(e=>e.id)).size,15);assert.ok(new Set(registry.createDeck('sasaki')).size>=13);
 for(let id=201;id<=216;id++){assert.ok(info[id]);assert.equal(levels[id]??null,info[id].level);assert.equal(registry.cardCode(id),`NJ-SD03-${String(id-200).padStart(3,'0')}`);const image=fs.readFileSync(registry.imagePath(id));assert.equal(image.readUInt32BE(16),492);assert.equal(image.readUInt32BE(20),id===201?350:685)}
 for(const e of deck.entries)assert.ok(Number.isInteger(e.count)&&e.count>=0&&e.count<=4);
 assert.equal(info[209].level,7);assert.equal(info[209].power,12000);assert.equal(info[209].colors.join(''),'ROYGBIV');assert.equal(info[205].colors.join(''),'ROGBI');
});
test('사사키 채널은 상대 턴 배틀 퇴장만 턴당 한 번 축적하고 3장 반환 후 패 5장',()=>{
 const g=game({player:Array(12).fill(202),opponent:[]}),{effects,boards,place}=g,b=boards.player;b.channel.dataset.cardId='201';
 effects.toLog('player',place('player',202));assert.equal(effects.underCards(b.channel).length,0);
 effects.toLog('player',place('player',202),{battleActor:'player'});assert.equal(effects.underCards(b.channel).length,0);
 const stored=[];for(let turn=1;turn<=3;turn++){boards.opponent.turnNumber=turn;const c=place('player',202);stored.push(c);effects.toLog('player',c,{battleActor:'opponent'});effects.toLog('player',place('player',202),{battleActor:'opponent'});if(turn<3)assert.equal(effects.underCards(b.channel).length,turn)}
 assert.equal(effects.getChoice().kind,'bottom');g.choose([...stored].reverse());assert.equal(effects.underCards(b.channel).length,0);assert.equal(b.hand.children.length,5);assert.deepEqual(b.deck.slice(-3),stored.reverse());assert.equal(b.channel.dataset.underCount,'0');
});
test('사사키 파랑 트리거는 새 공개일 때만 패를 5장으로 보충한다',()=>{
 const {effects,boards,place}=game({player:Array(15).fill(202)}),b=boards.player;b.channel.dataset.cardId='201';
 effects.channelTrigger('player','I',true);effects.channelTrigger('player','B',false);assert.equal(b.hand.children.length,0);effects.channelTrigger('player','B',true);assert.equal(b.hand.children.length,5);place('player',202,'hand');effects.channelTrigger('player','B',true);assert.equal(b.hand.children.length,6);
});
test('히마와리 액티브 전환은 1장 드로우, 이미 액티브면 추가 드로우 없음',()=>{
 const {effects,boards,place}=game({player:Array(10).fill(202)}),b=boards.player;place('player',206,'field',true);place('player',206);effects.startTurn('player');assert.equal(b.hand.children.length,1);effects.startTurn('player');assert.equal(b.hand.children.length,1);
});
test('사사키 부활은 같은 이름 Lv1 이하만, 니지 5장 전후로 레스트/액티브',()=>{
 for(const n of [0,5]){const {effects,boards,place,choose}=game(),b=boards.player;capture(b,n);const revive=place('player',203,'log');place('player',206,'log');place('player',204,'log');effects.played('player',place('player',205));assert.equal(effects.getChoice().cards.length,1);choose([revive]);assert.equal(revive.parentElement,b.field);assert.equal(revive.classList.contains('rested'),n<5)}
});
test('히마와리 등장 드로우는 자기 니지 5장 조건을 적용한다',()=>{
 for(const n of [0,5]){const {effects,boards,place}=game({player:[202]}),b=boards.player;capture(b,n);effects.played('player',place('player',207));assert.equal(b.hand.children.length,n===5?1:0)}
});
test('리리무 배틀 종료는 Lv0 게이머만 레스트로 부활하며 필드 5장을 지킨다',()=>{
 const {effects,boards,place,choose}=game(),b=boards.player,revive=place('player',202,'log');place('player',106,'log');const source=place('player',213);for(let i=0;i<4;i++)place('player',210);effects.battleEnded('player',source,'opponent');assert.equal(effects.getChoice().cards.length,1);choose([revive]);assert.equal(effects.getChoice().kind,'replace');choose([source]);assert.equal(b.field.children.length,5);assert.equal(revive.classList.contains('rested'),true);
});
test('Lv7 히마와리는 등장한 자기 턴 배틀 종료에만 다시 액티브',()=>{
 const {effects,boards,place}=game(),c=place('player',209,'field',true);effects.battleEnded('player',c,'player');assert.equal(c.classList.contains('rested'),false);c.classList.add('rested');boards.player.turnNumber++;effects.battleEnded('player',c,'player');assert.equal(c.classList.contains('rested'),true);effects.toLog('player',c);effects.battleEnded('player',c,'player');assert.equal(c.parentElement,boards.player.log);
});
test('하앗은 Lv5 이하 상대를 세트로, 기존 세트가 있으면 대상만 로그로',()=>{
 for(const occupied of [false,true]){const {effects,boards,place,choose}=game(),b=boards.opponent,target=place('opponent',205);place('opponent',209);const old=occupied?place('opponent',202,'set'):null;effects.played('player',place('player',214,'log'));assert.equal(effects.getChoice().cards.length,1);choose([target]);assert.equal(target.parentElement,occupied?b.log:b.set);if(occupied)assert.equal(old.parentElement,b.set);else assert.equal(target.classList.contains('set-hidden'),true)}
});
test('분노의 책상 쾅은 양 필드만 비우며 배틀 퇴장 채널은 발동하지 않음',()=>{
 const {effects,boards,place}=game();boards.opponent.channel.dataset.cardId='201';for(const who of ['player','opponent']){place(who,203);place(who,216,'stage');place(who,202,'set')}effects.played('player',place('player',215,'log'));for(const b of Object.values(boards)){assert.equal(b.field.children.length,0);assert.equal(b.stage.children.length,1);assert.equal(b.set.children.length,1);assert.equal(effects.underCards(b.channel).length,0)}
});
test('리로드 포인트는 손패 축적과 턴1회, 3장째 스테이지까지 반환하고 추가 드로우',()=>{
 const {effects,boards,place,choose}=game({player:Array(12).fill(202)}),b=boards.player,stage=place('player',216,'stage');assert.equal(effects.canActivateMain('player',stage),false);place('player',202,'hand');const costs=[];
 for(let turn=1;turn<=3;turn++){b.turnNumber=turn;const cost=b.hand.children[0];costs.push(cost);effects.activateMain('player',stage);choose([cost]);assert.equal(effects.canActivateMain('player',stage),false);if(turn<3){assert.equal(effects.underCards(stage).length,turn);assert.equal(b.hand.children.length,1)}}
 choose([stage,...costs]);assert.equal(b.stage.children.length,0);assert.equal(b.hand.children.length,2);assert.equal(b.log.children.length,0);assert.equal(effects.underCards(stage).length,0);assert.deepEqual(b.deck.slice(-4),[stage,...costs]);
});
test('사사키 블로커와 리리무 SP콜을 기존 반응 처리에 연결한다',()=>{
 const {effects,actions,boards,place,ui}=game();const attacker=place('player',211),block=place('opponent',203);boards.player.phaseNumber=2;actions.selectUnit('player',attacker);actions.beginColorCall();assert.equal(actions.getDecision().kind,'reaction');ui('reactionChoice').onclick();assert.equal(block.parentElement,boards.opponent.log);assert.equal(actions.getDecision().special,true);
});
