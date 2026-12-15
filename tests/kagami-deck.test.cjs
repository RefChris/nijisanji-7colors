const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const registry=require('../deck-list.js'),{game}=require('./helpers/effects-game.cjs');const ctx=vm.createContext({});for(const f of ['kagami-cards.js','sasaki-cards.js','mito-cards.js','card-info.js','card-levels.js'])vm.runInContext(fs.readFileSync(f,'utf8'),ctx);const info=vm.runInContext('CardInfo',ctx),levels=vm.runInContext('CardLevels',ctx);
function showAll(b){for(const c of b.colors)b.setColorFace(c,true)}
test('카가미 적용 수량은 검증 기록과 같고 이후 쿠즈하 변경은 별도 검증 이력을 따른다',()=>{
 const r=JSON.parse(fs.readFileSync('output/kagami-optimization/report.json','utf8')),update=fs.existsSync('output/kuzuha-optimization/report.json')?JSON.parse(fs.readFileSync('output/kuzuha-optimization/report.json','utf8')):null;assert.ok(r.finishedAt);assert.deepEqual(registry.getDeck('kagami').entries.map(e=>e.count),r.selected);for(const opponent of r.baseline.opponents){const changed=opponent.key==='kuzuha'&&update?.appliedAt;if(changed)assert.deepEqual(update.baseline.counts,opponent.counts);assert.deepEqual(registry.getDeck(opponent.key).entries.map(e=>e.count),changed?update.selected.counts:opponent.counts)}for(const v of r.validation){assert.equal(v.rows.length,3000);assert.equal(v.rows.filter(x=>x.seat==='player').length,1500);assert.equal(v.rows.filter(x=>x.firstFocus).length,1500)}assert.equal(r.validation[1].undecided,0);
});
test('카가미 16종은 독립 번호·이미지로 등록하고 중복 008은 한 종이다',()=>{
 const d=registry.getDeck('kagami');assert.equal(d.channel,301);assert.equal(d.name,'카가미 하야토 덱');assert.equal(registry.createDeck('kagami').length,50);assert.equal(d.entries.length,15);assert.equal(new Set(d.entries.map(x=>x.id)).size,15);
 for(let id=301;id<=316;id++){assert.ok(info[id]);assert.equal(levels[id]??null,info[id].level);assert.equal(registry.cardCode(id),`NJ-SD04-${String(id-300).padStart(3,'0')}`);const png=fs.readFileSync(registry.imagePath(id));assert.equal(png.readUInt32BE(16),492);assert.equal(png.readUInt32BE(20),id===301?350:685)}assert.equal(info[313].power,10000);assert.equal(info[313].colors.join(''),'ROYV');
});
test('하카세 등장 강화와 카가미 블로커를 기존 엔진에 연결한다',()=>{
 const {effects,place,choose}=game(),target=place('player',304);effects.played('player',place('player',307));choose([target]);assert.equal(effects.power(target),13000);effects.endTurn('player');assert.equal(effects.power(target),8000);const block=place('opponent',302);assert.ok(effects.reactions('opponent','color').some(x=>x.card===block));
});
test('요루미 액티브 전환은 상대 컬러를 공개하고 일치해도 이동시키지 않는다',()=>{
 const {effects,boards,place,choose}=game();place('player',311,'field',true);const color=boards.opponent.colors[6];effects.startTurn('player');assert.equal(effects.getChoice().kind,'reveal');choose([color]);assert.equal(color.dataset.faceUp,'true');assert.equal(color.parentElement,boards.opponent.colorLine);
});
test('요루미 양쪽 공개는 상대 선택 순서를 지키고 자기 턴 채널 트리거를 막는다',()=>{
 const {effects,boards,place,choose}=game();boards.player.channel.dataset.cardId='301';effects.played('player',place('player',312));choose([boards.opponent.colors[0]]);assert.equal(effects.getChoice().owner,'opponent');choose([boards.player.colors[1]]);assert.equal(effects.blocked(),false);assert.equal(boards.player.colors[1].dataset.faceUp,'true');
});
test('카가미 주황/남색 트리거는 상대 턴의 새 공개에서만 상대 컬러를 공개한다',()=>{
 const {effects,boards,choose}=game();boards.player.channel.dataset.cardId='301';effects.channelTrigger('player','B',true);assert.equal(effects.blocked(),false);effects.channelTrigger('player','O',true,'player');assert.equal(effects.blocked(),false);effects.channelTrigger('player','I',false);assert.equal(effects.blocked(),false);effects.channelTrigger('player','O',true,'opponent');choose([boards.opponent.colors[3]]);assert.equal(boards.opponent.colors[3].dataset.faceUp,'true');
});
test('슬리브 교체는 마지막 뒷면 공개 뒤에 같은 태그 Lv1 이하를 레스트로 부활한다',()=>{
 const {effects,boards,place,choose}=game();showAll(boards.opponent);const color=boards.opponent.colors[0];boards.opponent.setColorFace(color,false);const revive=place('player',302,'log');place('player',303,'log');place('player',107,'log');effects.played('player',place('player',314,'log'));choose([color]);assert.deepEqual([...effects.getChoice().cards].map(c=>+c.dataset.cardId),[302]);choose([revive]);assert.equal(revive.parentElement,boards.player.field);assert.equal(revive.classList.contains('rested'),true);
});
test('슬리브 교체는 상대의 뒷면이 남으면 부활하지 않는다',()=>{
 const {effects,boards,place,choose}=game();place('player',302,'log');effects.played('player',place('player',314,'log'));choose([boards.opponent.colors[0]]);assert.equal(effects.blocked(),false);assert.equal(boards.player.field.children.length,0);
});
test('대폭발은 레스트 여부와 무관하게 Lv5 이하만 손패로 되돌리고 보정을 지운다',()=>{
 const {effects,boards,place,choose}=game(),target=place('opponent',313,'field',true);place('opponent',209);effects.played('player',place('player',315,'log'));assert.equal(effects.getChoice().cards.length,1);choose([target]);assert.equal(target.parentElement,boards.opponent.hand);assert.equal(target.classList.contains('rested'),false);assert.equal(boards.opponent.log.children.length,0);
});
test('카가미 성공 효과는 모두 앞면일 때 다른 이름·공통 태그만 액티브로 하고 턴1회를 지킨다',()=>{
 const {effects,boards,place,choose}=game();showAll(boards.opponent);const source=place('player',305,'field',true),target=place('player',306,'field',true);place('player',302,'field',true);place('player',107,'field',true);effects.colorCallSucceeded('player',source);assert.equal(effects.getChoice().cards.length,1);choose([target]);assert.equal(target.classList.contains('rested'),false);target.classList.add('rested');effects.colorCallSucceeded('player',source);assert.equal(effects.blocked(),false);assert.equal(target.classList.contains('rested'),true);
});
test('하카세 성공 효과는 로그 이벤트를 비용 없이 발동한 뒤 덱 아래에 놓는다',()=>{
 const {effects,boards,place,choose}=game(),source=place('player',309),spell=place('player',315,'log'),target=place('opponent',304);place('player',114,'log');effects.colorCallSucceeded('player',source);assert.equal(effects.getChoice().cards.length,1);choose([spell]);choose([target]);assert.equal(target.parentElement,boards.opponent.hand);assert.equal(boards.player.deck.at(-1),spell);effects.colorCallSucceeded('player',source);assert.equal(effects.blocked(),false);
});
test('앙코르는 성공 후 모두 앞면이면 스테이지를 소비하고 Encounter Lv3 이하를 부활한다',()=>{
 const {effects,boards,place,choose}=game();showAll(boards.opponent);const stage=place('player',316,'stage'),unit=place('player',303),revive=place('player',304,'log');place('player',313,'log');effects.colorCallSucceeded('player',unit);assert.deepEqual([...effects.getChoice().cards].map(c=>+c.dataset.cardId),[304]);choose([revive]);assert.equal(stage.parentElement,boards.player.log);assert.equal(revive.parentElement,boards.player.field);assert.equal(revive.classList.contains('rested'),false);
});
test('실제 컬러 콜의 성공에서 후속 효과를 실행한다',()=>{
 const {effects,actions,boards,place}=game();showAll(boards.opponent);const source=place('player',305),target=place('player',306,'field',true);boards.player.phaseNumber=2;actions.selectUnit('player',source);actions.beginColorCall();actions.resolveColor('opponent',boards.opponent.colors[0]);assert.equal(boards.opponent.colors[0].parentElement,boards.opponent.niji.children[0]);assert.equal(effects.getChoice().cards[0],target);
});
test('카가미 종료 효과는 상대 공개 선택과 파생 효과가 끝날 때까지 턴을 넘기지 않는다',()=>{
 const {effects,boards,place,choose}=game();boards.player.channel.dataset.cardId='301';const target=place('player',311,'field',true);let ended=false;effects.endTurn('player',()=>ended=true);assert.equal(effects.getChoice().kind,'endChannel');choose([boards.player.channel]);assert.equal(effects.getChoice().owner,'opponent');choose([boards.player.colors[1]]);assert.equal(ended,false);choose([target]);assert.equal(ended,false);choose([boards.opponent.colors[0]]);assert.equal(ended,true);assert.equal(target.classList.contains('rested'),false);
});
test('요루미 퇴장 효과는 덱 위3장만 보고 조건 카드 부활 후 나머지를 정한 순서로 반환한다',()=>{
 const {effects,boards,place,choose}=game({player:[304,302,306,315]}),source=place('player',313),b=boards.player;effects.toLog('player',source,{battleActor:'opponent'});const options=[...effects.getChoice().cards];assert.deepEqual(options.map(c=>+c.dataset.cardId),[302,306]);const revive=options[0];assert.equal(effects.pendingCards().length,3);choose([revive]);assert.equal(revive.parentElement,b.field);assert.equal(revive.classList.contains('rested'),true);const rest=[...effects.getChoice().cards].reverse();choose(rest);assert.deepEqual(b.deck.slice(-2),rest);assert.equal(effects.pendingCards().length,0);
});
test('요루미 퇴장은 비용 소모나 자신의 공격 패배에는 발동하지 않는다',()=>{
 for(const actor of [null,'player']){const {effects,place}=game();effects.toLog('player',place('player',313),{battleActor:actor});assert.equal(effects.blocked(),false)}
});

test('수비 승리 SP콜은 실제 턴 주인을 유지하고 자기 턴 채널을 발동시키지 않는다',()=>{
 const {effects,actions,boards,place,ui}=game();boards.player.channel.dataset.cardId='301';boards.player.phaseNumber=2;const attacker=place('player',302),defender=place('opponent',308,'field',true);actions.selectUnit('player',attacker);actions.selectUnit('opponent',defender);assert.equal(actions.getDecision().actor,'player');actions.resolveColor('player',boards.player.colors[1]);assert.equal(effects.blocked(),false);assert.equal(actions.blocked(),false);
});
