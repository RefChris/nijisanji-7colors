const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const strategy=require('../ai-strategy.js'),createMatch=require('../ai-match.js');
const decks=require('../deck-list.js');
const {game,Node}=require('./helpers/effects-game.cjs');
const ctx=vm.createContext({});for(const p of ['kagami-cards.js','sasaki-cards.js','mito-cards.js','card-info.js'])vm.runInContext(fs.readFileSync(p,'utf8'),ctx);const info=vm.runInContext('CardInfo',ctx);
const c=(id,token=String(id),extra={})=>({id,token,...info[id],rested:false,enteredTurn:1,...extra});
const state=extra=>({turn:1,hand:[],set:null,units:[],enemyUnits:[],log:[],stage:null,deckCount:30,captured:[],ownCaptured:[],colors:[...'ROYGBIV'].map((x,i)=>({token:'color'+i,faceUp:false})),...extra});

test('앞면 일치 컬러를 우선하고, 뒷면 확률은 공개되지 않은 색으로 계산한다',()=>{
  const s=state({captured:['R','O','V'],colors:[{token:'b',faceUp:true,color:'B'},{token:'g',faceUp:false},{token:'i',faceUp:false},{token:'y',faceUp:false}]});
  assert.deepEqual(strategy.call(s,c(2)),{target:'b',probability:1});
  assert.equal(strategy.call(s,c(7)).probability,2/3);
  assert.equal(strategy.call(s,c(12)).probability,1/3);
});
test('마지막 색을 확정 수집할 컬러 콜을 유리한 배틀보다 우선한다',()=>{
  const s=state({captured:[...'ROYGBI'],units:[c(12)],enemyUnits:[c(10,'enemy',{rested:true})],colors:[{token:'violet',faceUp:true,color:'V'}]});
  const move=strategy.action(s);assert.equal(move.kind,'call');assert.equal(move.target,'violet');
});
test('파워가 높은 레스트 적과의 불리한 배틀은 선택하지 않는다',()=>{
  const move=strategy.action(state({units:[c(2)],enemyUnits:[c(12,'enemy',{rested:true})],colors:[],captured:[...'ROYGBIV']}));
  assert.equal(move.kind,'pass');
});
test('메인 탐색은 유효한 비용만 지불하고 남은 색을 가진 라이버를 전개한다',()=>{
  const s=state({hand:[c(12),c(10,'cost1'),c(10,'cost2'),c(10,'cost3')],captured:[...'ROYGBI']});
  const move=strategy.main(s);assert.equal(move.card,'12');assert.equal(move.costs.length,3);assert.equal(new Set(move.costs).size,3);
});
test('대상이 없는 제거 이벤트를 낭비하지 않는다',()=>{
  assert.equal(strategy.main(state({hand:[c(14),c(14,'cost1'),c(15)]})),null);
});
test('AI는 손패가 부족하면 저가치 필드 캐릭터로 필요한 색의 라이버를 전개한다',()=>{
  const s=state({hand:[c(12)],units:[c(10,'field1'),c(10,'field2'),c(10,'field3')],captured:[...'ROYGBI']});
  const move=strategy.main(s);assert.equal(move.card,'12');assert.deepEqual([...move.costs].sort(),['field1','field2','field3']);
});
test('블로커는 이길 수 있는 공격을 가로막고, 마지막 색 패배를 막기 위해 희생한다',()=>{
  const options=[{token:'block',kind:'block',card:c(2)}];
  assert.equal(strategy.reaction(state(),{action:'battle',unit:c(10,'attacker',{power:2000}),target:c(12),options,probability:0}),'block');
  assert.equal(strategy.reaction(state({ownCaptured:[...'ROYGBI']}),{action:'color',unit:c(12),options,probability:1}),'block');
  assert.equal(strategy.reaction(state(),{action:'color',unit:c(12),options,probability:.1}),null);
});
test('선택 효과는 비용을 한 장만 내고 공개 카드의 강한 부활 대상을 고른다',()=>{
  const s=state();assert.deepEqual(strategy.effect(s,{kind:'discard',cards:[c(12),c(10)],max:1}),['10']);
  assert.deepEqual(strategy.effect(s,{kind:'revive',cards:[c(12),c(10)],max:1}),['12']);
});

function seeded(seed){return ()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296}}
function duel(seed=1){
  const rng=seeded(seed),g=game({player:[],opponent:[]});let match;
  const deckIds=Array.from({length:15},(_,i)=>i+2).flatMap(id=>Array(info[id].level<=2?4:2).fill(id));
  for(const [owner,b] of Object.entries(g.boards)){
    let role=owner==='player'?'first':'second',deckKey='kuzuha';b.setDeck=value=>{if(!decks.getDeck(value))return false;deckKey=value;return true};b.set=new Node();b.turnNumber=1;b.role=()=>role;b.setRole=value=>{role=value};b.deckCount=()=>b.deck.length;
    b.reset=()=>{
      for(const zone of ['field','log','stage','set','hand'])b[zone].replaceChildren();b.turnNumber=1;b.phaseNumber=1;
      for(const color of b.colors){b.setColorFace(color,false);b.colorLine.append(color)}
      b.channel.dataset.cardId=String(decks.getDeck(deckKey).channel);const ids=decks.createDeck(deckKey);for(let i=ids.length-1;i>0;i--){const j=Math.floor(rng()*(i+1));[ids[i],ids[j]]=[ids[j],ids[i]]}
      b.deck=ids.map(id=>g.card(owner,id));b.hand.append(...b.takeTop(b.role()==='first'?5:7));
    };
    b.startTurn=()=>{b.turnNumber++;b.phaseNumber=1;g.effects.startTurn(owner);b.hand.append(...b.takeTop(Math.max(0,5-b.hand.children.length)))};
    b.advance=()=>{if(b.phaseNumber===4){g.effects.endTurn(owner,()=>match.endTurn(owner))}else b.phaseNumber=b.phaseNumber===1&&b.turnNumber===1&&b.role()==='first'?3:b.phaseNumber+1};
    b.play=(card,costs)=>{
      assert.equal(b.phaseNumber,1);assert.equal(costs.length,info[card.dataset.cardId].level);assert.equal(new Set(costs).size,costs.length);
      assert.ok(costs.every(c=>c!==card&&(c.parentElement===b.hand||c.parentElement===b.field&&info[c.dataset.cardId].type==='라이버')));
      for(const c of costs)g.effects.toLog(owner,c);
      card.dataset.enteredTurn=String(b.turnNumber);card.classList.remove('rested','set-hidden');
      b[info[card.dataset.cardId].type==='라이버'?'field':info[card.dataset.cardId].type==='스테이지'?'stage':'log'].append(card);g.effects.played(owner,card);return true;
    };
    let setUsed=false;const startTurn=b.startTurn,resetBoard=b.reset;b.startTurn=()=>{setUsed=false;startTurn()};b.reset=()=>{setUsed=false;resetBoard()};
    b.setCard=card=>{if(b.phaseNumber!==3||setUsed||card.parentElement!==b.hand)return false;const old=b.set.querySelector('img');if(old)g.effects.toLog(owner,old);b.set.append(card);setUsed=true;return true};
  }
  match=createMatch({boards:new Map(Object.entries(g.boards)),effects:g.effects,actions:g.actions,strategy,info,random:rng});match.reset(true);
  return {...g,match};
}
test('AI 관측에는 적 손패와 뒷면 컬러 정체가 없고, 앞면만 노출한다',()=>{
  const {match,boards}=duel();const hidden=boards.player.colors[0];
  Object.defineProperty(hidden.dataset,'color',{get(){throw Error('hidden identity read')}});
  Object.defineProperty(boards.player.hand,'children',{get(){throw Error('enemy hand read')}});
  const s=match.observation('opponent');assert.equal(s.colors.every(c=>!('color' in c)),true);assert.equal('enemyHand' in s,false);
});
test('턴은 플레이어→AI→플레이어로 교대하며 AI 최초 턴에는 추가 드로우하지 않는다',()=>{
  const {match,boards}=duel();assert.equal(boards.opponent.hand.children.length,7);match.endTurn('player');
  assert.equal(match.state().active,'opponent');assert.equal(boards.opponent.turn(),1);assert.equal(boards.opponent.hand.children.length,7);
  match.endTurn('opponent');assert.equal(match.state().active,'player');assert.equal(boards.player.turn(),2);
});

test('AI 선공이면 AI 5장·플레이어 7장으로 시작하고 각자의 첫 스타트를 건너뛴다',()=>{
  const {match,boards}=duel();match.reset(true,'opponent');
  assert.equal(match.state().active,'opponent');assert.equal(boards.opponent.role(),'first');assert.equal(boards.player.role(),'second');
  assert.equal(boards.opponent.hand.children.length,5);assert.equal(boards.player.hand.children.length,7);
  boards.opponent.advance();assert.equal(boards.opponent.phase(),3);boards.opponent.advance();boards.opponent.advance();
  assert.equal(match.state().active,'player');assert.equal(boards.player.turn(),1);assert.equal(boards.player.hand.children.length,7);
  boards.player.advance();assert.equal(boards.player.phase(),2);
  boards.player.advance();boards.player.advance();boards.player.advance();assert.equal(match.state().active,'opponent');assert.equal(boards.opponent.turn(),2);
});

test('로컬 대전도 다이스로 정한 쪽부터 번갈아 턴을 진행한다',()=>{
  const {match,boards}=duel();match.reset(false,'opponent');assert.equal(match.managed(),true);assert.equal(match.state().active,'opponent');
  assert.equal(boards.opponent.hand.children.length,5);assert.equal(boards.player.hand.children.length,7);
  match.endTurn('player');assert.equal(match.state().active,'opponent');
  match.endTurn('opponent');assert.equal(match.state().active,'player');assert.equal(boards.player.turn(),1);
  match.endTurn('player');assert.equal(match.state().active,'opponent');assert.equal(boards.opponent.turn(),2);
});
test('메인 시작 효과는 AI 사용 여부와 관계없이 각 턴에 정확히 한 번 처리한다',()=>{for(const enabled of [false,true]){const {match,effects,boards}=duel();let calls=0;effects.mainStarted=owner=>{assert.equal(owner,'player');calls++};match.reset(enabled);match.step();match.step();assert.equal(calls,1);boards.player.turnNumber++;match.step();assert.equal(calls,2)}});

test('로비에서는 AI·덱 소진 판정·턴 교대가 실행되지 않고 다시 시작할 때 초기화된다',()=>{
  const {match,boards}=duel();match.reset(true,'opponent');match.enterLobby();const deck=boards.opponent.deckCount();
  assert.equal(match.state().scene,'lobby');assert.equal(match.managed(),false);assert.equal(match.step(),false);assert.equal(boards.opponent.deckCount(),deck);
  match.noteDeckEmpty('player');assert.equal(match.state().ending,false);match.endTurn('opponent');assert.equal(match.state().active,'opponent');
  match.reset(true,'player');assert.equal(match.state().scene,'match');assert.equal(boards.player.hand.children.length,5);assert.equal(boards.opponent.hand.children.length,7);
});
test('일시정지와 초기화는 AI 행동을 멈추고 새 대전으로 복구한다',()=>{
  const {match,boards}=duel();match.endTurn('player');match.pause();const count=boards.opponent.deckCount();assert.equal(match.step(),false);assert.equal(boards.opponent.deckCount(),count);
  match.reset();assert.equal(match.state().paused,false);assert.equal(match.state().active,'player');assert.equal(match.state().winner,null);
});
test('일곱 색 수집은 효과 해결 뒤 승리로 확정하고 추가 행동을 막는다',()=>{
  const {match,boards}=duel();for(const [i,c] of boards.player.colors.entries())boards.player.niji.children[i].append(c);
  match.step();assert.equal(match.state().winner,'opponent');assert.equal(match.step(),false);
});

test('어느 쪽 덱이 소진되어도 자기 니지 에리어가 적은 쪽이 승리하고 동수면 소진된 쪽이 패배한다',()=>{
  for(const empty of ['player','opponent'])for(const [mine,theirs] of [[1,3],[4,2],[2,2]]){
    const {match,boards}=duel();for(const [owner,count] of [['player',mine],['opponent',theirs]])for(let i=0;i<count;i++)boards[owner].niji.children[i].append(boards[owner].colors[i]);
    boards[empty].deck.length=0;match.step();
    const expected=mine===theirs?(empty==='player'?'opponent':'player'):mine<theirs?'player':'opponent';
    assert.equal(match.state().winner,expected);assert.match(match.state().reason,/덱 소진/);assert.equal(match.step(),false);
  }
});

test('덱 소진은 로컬 모드와 일시정지 중에도 판정한다',()=>{
  for(const mode of ['local','paused']){
    const {match,boards}=duel();if(mode==='local')match.reset(false);else match.pause();
    boards.opponent.deck.length=0;match.step();assert.equal(match.state().winner,'player');
  }
});

test('덱이 다시 채워져도 소진 당시 니지 장수 판정은 유지한다',()=>{
  const {match,boards,card}=duel();boards.opponent.niji.children[0].append(boards.opponent.colors[0]);
  boards.opponent.deck.length=0;match.noteDeckEmpty('opponent');boards.opponent.deck.push(card('opponent',3));
  for(let i=0;i<3;i++)boards.player.niji.children[i].append(boards.player.colors[i]);
  match.step();assert.equal(match.state().winner,'player');assert.match(match.state().reason,/내 니지 0장 \/ 상대 니지 1장/);
});

test('효과 처리 중 소진 판정을 저장하고 효과 해결 후 게임을 종료한다',()=>{
  const {match,boards,effects,place}=duel();const source=place('player',4);place('player',12);effects.played('player',source);
  boards.opponent.deck.length=0;match.noteDeckEmpty('opponent');assert.equal(match.state().ending,true);match.step();assert.equal(match.state().winner,null);
  effects.getChoice().resolve([effects.getChoice().cards[0]]);match.step();assert.equal(match.state().winner,'player');
});
test('여러 초기 덱에서 AI는 전개·효과·컬러 콜·교대를 반복해 실제로 승리한다',()=>{
  for(let seed=1;seed<=8;seed++){
    const {match,boards,effects,actions}=duel(seed);let steps=0;
    while(!match.state().winner&&steps++<1800){
      const choice=effects.getChoice(),decision=actions.getDecision();
      if(choice?.owner==='player')choice.resolve(choice.optional?[]:choice.cards.slice(0,choice.min));
      else if(decision?.owner==='player'){if(decision.kind==='reaction')decision.resolve(null);else if(decision.kind==='battle')decision.resolve('both');else decision.resolve(decision.targets[0])}
      else if(match.state().active==='player'&&!effects.blocked()&&!actions.blocked())boards.player.advance();
      else match.step();
      for(const b of Object.values(boards)){
        const physical=[...b.hand.children,...b.field.children,...b.log.children,...b.stage.children,...b.set.children,...b.deck,...effects.underCards(b.channel),...[...b.stage.children].flatMap(c=>effects.underCards(c))];
        for(const c of effects.getChoice()?.cards||[])if(!c.parentElement&&c.dataset.owner===b.channel.dataset.owner&&!physical.includes(c))physical.push(c);
        for(const c of effects.pendingCards())if(c.dataset.owner===b.channel.dataset.owner&&!physical.includes(c))physical.push(c);
        assert.equal(physical.length,50,'main deck conservation');assert.equal(new Set(physical).size,50);
        assert.ok(b.field.children.length<=5,'field limit');
      }
    }
    assert.equal(match.state().winner,'opponent',`seed ${seed}, steps ${steps}; ${JSON.stringify({state:match.state(),phase:boards.opponent.phase(),observation:match.observation('opponent'),choice:effects.getChoice()?.title,decision:actions.getDecision()?.kind})}`);
  }
});

test('무작위 전개와 컬러 콜을 하는 단순 상대와 대전해 과반 승리한다',t=>{
  let wins=0,finished=0;
  for(let seed=21;seed<=40;seed++){
    const {match,boards,effects,actions}=duel(seed),rng=seeded(seed+100),b=boards.player;
    const pick=xs=>xs[Math.floor(rng()*xs.length)];let steps=0;
    while(!match.state().winner&&steps++<2200){
      const choice=effects.getChoice(),decision=actions.getDecision();
      if(choice?.owner==='player')choice.resolve(choice.cards.slice(0,choice.max));
      else if(decision?.owner==='player'){
        if(decision.kind==='reaction')decision.resolve(null);
        else if(decision.kind==='battle')decision.resolve('both');
        else decision.resolve(pick(decision.targets));
      }else if(match.state().active==='player'&&!effects.blocked()&&!actions.blocked()){
        if(b.phase()===1){
          const cards=[...b.hand.children].filter(c=>info[c.dataset.cardId].level<b.hand.children.length&&(info[c.dataset.cardId].type!=='스테이지'||!b.stage.children.length)&&(info[c.dataset.cardId].type!=='이벤트'||boards.opponent.field.children.length));
          const chosen=pick(cards);
          if(chosen)b.play(chosen,[...b.hand.children].filter(c=>c!==chosen).slice(0,info[chosen.dataset.cardId].level));else b.advance();
        }else if(b.phase()===2){
          const unit=pick([...b.field.children].filter(c=>!c.classList.contains('rested')));
          if(unit){
            const target=[...boards.opponent.field.children].find(c=>c.classList.contains('rested')&&effects.power(c)<effects.power(unit));
            if(target){actions.selectUnit('player',unit);actions.selectUnit('opponent',target)}
            else if(info[unit.dataset.cardId].colors.length){actions.selectUnit('player',unit);actions.beginColorCall()}
            else unit.classList.add('rested');
          }else b.advance();
        }else b.advance();
      }else match.step();
    }
    if(match.state().winner)finished++;
    if(match.state().winner==='opponent')wins++;
  }
  t.diagnostic(`단순 상대 대비 AI ${wins}/20승, 완료 ${finished}/20 (남은 판은 행동 제한 내 미결)`);
  assert.ok(wins>=11,`AI wins ${wins}/20`);
});

test('SP 콜에 맞는 앞면 컬러가 없어도 불일치 선택을 해결하고 멈추지 않는다',()=>{
  const {match,boards,effects,actions,place}=duel(),winner=place('opponent',7,'field',true);
  for(const [i,c] of boards.player.colors.entries()){boards.player.setColorFace(c,true);if(c.dataset.color!=='V')boards.player.niji.children[i].append(c)}
  effects.wonBattle('opponent',winner,'opponent');assert.equal(actions.getDecision().kind,'color');
  match.step();assert.equal(actions.blocked(),false);assert.equal(effects.blocked(),false);
  assert.equal(boards.player.colorLine.children.length,1);
});

test('플레이어의 수비 반응에서 AI가 선언한 행동을 취소할 수 없다',()=>{
  const {actions,boards,place}=duel();place('player',2);const attacker=place('opponent',12);boards.opponent.phaseNumber=2;
  actions.setCancelPolicy(d=>d?.actor!=='opponent'&&d?.owner!=='opponent');
  actions.selectUnit('opponent',attacker);actions.beginColorCall();const decision=actions.getDecision();
  assert.equal(decision.owner,'player');actions.cancel();assert.equal(actions.getDecision(),decision);
  decision.resolve(null);assert.equal(actions.getDecision().kind,'color');
  actions.getDecision().resolve(boards.player.colors[0]);assert.equal(actions.blocked(),false);
});

test('츠키노 미토 AI는 새 효과와 덱 조합으로 대전을 끝까지 진행한다',()=>{
  for(let seed=1;seed<=6;seed++){
    const {match,boards,effects,actions}=duel(seed);match.setDecks({player:seed%2?'kuzuha':'mito',opponent:'mito'});match.reset(true,seed%2?'player':'opponent');
    let steps=0;while(!match.state().winner&&steps++<1800){
      const choice=effects.getChoice(),decision=actions.getDecision();
      if(choice?.owner==='player')choice.resolve(choice.optional?[]:[...choice.cards].slice(0,choice.min));
      else if(decision?.owner==='player'){if(decision.kind==='reaction')decision.resolve(null);else if(decision.kind==='battle')decision.resolve();else decision.resolve(decision.targets[0])}
      else if(match.state().active==='player'&&!effects.blocked()&&!actions.blocked())boards.player.advance();else match.step();
      for(const b of Object.values(boards))assert.ok(b.field.children.length<=5);
    }
    assert.ok(match.state().winner,`seed ${seed} unfinished`);assert.equal(match.state().winner,'opponent');
  }
});

test('사사키 AI는 세 덱 조합에서 카드 보존과 필드 제한을 지키며 대전을 끝낸다',()=>{
  for(let seed=1;seed<=6;seed++){
    const {match,boards,effects,actions}=duel(seed);match.setDecks({player:['sasaki','mito','kuzuha'][seed%3],opponent:'sasaki'});match.reset(true,seed%2?'player':'opponent');
    let steps=0;while(!match.state().winner&&steps++<1800){
      const choice=effects.getChoice(),decision=actions.getDecision();
      if(choice?.owner==='player')choice.resolve(choice.optional?[]:[...choice.cards].slice(0,choice.min));
      else if(decision?.owner==='player'){if(decision.kind==='reaction')decision.resolve(null);else if(decision.kind==='battle')decision.resolve();else decision.resolve(decision.targets[0])}
      else if(match.state().active==='player'&&!effects.blocked()&&!actions.blocked())boards.player.advance();else match.step();
      for(const b of Object.values(boards)){assert.ok(b.field.children.length<=5);const physical=[...b.hand.children,...b.field.children,...b.log.children,...b.stage.children,...b.set.children,...b.deck,...effects.underCards(b.channel),...[...b.stage.children].flatMap(c=>effects.underCards(c)),...effects.pendingCards().filter(c=>c.dataset.owner===b.channel.dataset.owner)];for(const c of effects.getChoice()?.cards||[])if(!c.parentElement&&c.dataset.owner===b.channel.dataset.owner&&!physical.includes(c))physical.push(c);assert.equal(physical.length,50);assert.equal(new Set(physical).size,50)}
    }
    assert.ok(match.state().winner,`seed ${seed} unfinished`);assert.equal(match.state().winner,'opponent');
  }
});

test('무색 유닛의 컬러 콜은 성공 확률 0으로 뒷면 공개를 고려한다',()=>{const s=state({units:[c(106)]}),move=strategy.action(s);assert.equal(strategy.call(s,c(106)).probability,0);assert.equal(move.kind,'call');assert.equal(move.unit,'106');assert.equal(move.target,'color0');s.colors=s.colors.map(x=>({...x,faceUp:true,color:'R'}));assert.equal(strategy.action(s).kind,'pass')});
