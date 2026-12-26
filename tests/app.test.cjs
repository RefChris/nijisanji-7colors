// Minimal DOM harness: tests application state and drag handlers without a browser.
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
class Element{
  constructor(tag='div'){this.tagName=tag.toUpperCase();this.children=[];this.dataset={};this.events={};this.style={setProperty(){}};this.className='';this.textContent='';this.classList={contains:c=>this.className.split(' ').includes(c),add:c=>{if(!this.classList.contains(c))this.className+=` ${c}`},remove:(...cs)=>{this.className=this.className.split(' ').filter(c=>!cs.includes(c)).join(' ')},toggle:(c,on)=>{const value=on===undefined?!this.classList.contains(c):on;value?this.classList.add(c):this.classList.remove(c);return value}}}
  append(...nodes){for(const e of nodes){e.remove();this.children.push(e);e.parentElement=this}}
  remove(){if(this.parentElement)this.parentElement.children=this.parentElement.children.filter(e=>e!==this);this.parentElement=null}
  replaceChildren(...nodes){for(const e of [...this.children])e.remove();this.append(...nodes)}
  setAttribute(name,value){this[name]=value}
  showModal(){this.open=true}
  close(){this.open=false}
  addEventListener(name,fn){this.events[name]=fn}
  querySelectorAll(selector){return find(this,selector)}
  querySelector(selector){return this.querySelectorAll(selector)[0]||null}
}
const descendants=root=>root.children.flatMap(e=>[e,...descendants(e)]);
function matches(e,selector){
  if(selector==='img')return e.tagName==='IMG';
  if(selector.startsWith('#'))return e.id===selector.slice(1);
  if(selector.startsWith('.'))return e.classList.contains(selector.slice(1));
  if(selector==='[data-zone]')return e.dataset.zone!==undefined;
  if(selector==='[data-phase]')return e.dataset.phase!==undefined;
  if(selector==='[data-player]')return e.dataset.player!==undefined;
  const ui=selector.match(/^\[data-ui="(.+)"\]$/);if(ui)return e.dataset.ui===ui[1];
  const zone=selector.match(/^\[data-zone="(.+)"\]$/);return zone?e.dataset.zone===zone[1]:false;
}
function find(root,selector){return [...new Set(selector.split(',').flatMap(part=>{
  const pieces=part.trim().split(' ');const tail=pieces.pop();return descendants(root).filter(e=>{
    if(!matches(e,tail))return false;if(!pieces.length)return true;
    let parent=e.parentElement;while(parent){if(matches(parent,pieces[0]))return true;parent=parent.parentElement}return false;
  });
}))]}
function createFixture(){
  const root=new Element();const add=(id,tag='div',parent=root)=>{const e=new Element(tag);e.id=id;parent.append(e);return e};
  for(const id of ['hand','colors','niji','ruleMessage','deckCount','handCount','empty','turnCount','mulligan','next','phaseLabel','deck','reset','closeViewer','paymentDialog','paymentTitle','paymentCards','paymentCount','confirmPayment','cancelPayment','skip','phaseAction','trashDialog','trashTitle','trashCards','trashCount','openTrash','closeTrash'])add(id);
  const role=add('role','select');role.value='first';
  for(const zone of ['field','set','stage','log','channel']){const e=add(zone);e.dataset.zone=zone;if(zone==='field'){const c=add('field-cards','div',e);c.className='field-cards'}if(zone==='channel'){e.className='channel';add('channel-img','img',e)}}
  for(let i=0;i<5;i++)add(`phase-${i}`,'button').dataset.phase=String(i);
  const viewer=add('viewer');add('viewer-img','img',viewer);
  const document={body:root,querySelector:s=>find(root,s)[0]||null,querySelectorAll:s=>find(root,s),createElement:t=>new Element(t),getElementById:id=>find(root,'#'+id)[0]};
  return {root,document};
}
function setup(){
  const {root,document}=createFixture();
  const context=vm.createContext({document,Math});
  for(const path of ['kagami-cards.js','sasaki-cards.js','mito-cards.js','card-levels.js','deck-list.js','rules.js','card-info.js','card-effects.js','action-phase.js','app.js'])vm.runInContext(fs.readFileSync(path,'utf8'),context,{filename:path});
  const el=id=>document.getElementById(id);
  const drop=(id,card)=>el(id).events.drop({preventDefault(){},dataTransfer:{getData:()=>card.id}});
  return{el,drop,document,context};
}

test('실제 보드 API는 AI 턴에 자기 턴을 바로 재시작하지 않고 교대 후 스타트를 처리한다',()=>{
  const {context,el}=setup();
  vm.runInContext("matchController={enabled:()=>true,state:()=>({enabled:true,active:'opponent',winner:null}),endTurn:owner=>{globalThis.endedOwner=owner}}",context);
  const board=vm.runInContext("GameBoards.get('player')",context);
  board.advance();board.advance();board.advance();
  assert.equal(context.endedOwner,'player');assert.equal(board.phase(),4);assert.equal(board.turn(),1);
  board.startTurn();assert.equal(board.phase(),1);assert.equal(board.turn(),2);assert.equal(board.hand.children.length,6);
  assert.equal(el('deck').disabled,true);assert.equal(el('next').disabled,true);
});

test('덱을 바꾸면 채널·초기 손패·덱 이미지가 선택한 시리즈로 함께 바뀐다',()=>{
  const {context}=setup(),board=vm.runInContext("GameBoards.get('player')",context);assert.equal(board.setDeck('mito'),true);board.reset();
  assert.equal(board.channel.dataset.cardId,'101');assert.match(board.channel.src,/NJ-SD01-001/);assert.equal(board.hand.children.length,5);assert.equal(board.deckCount(),45);assert.ok(board.hand.children.every(c=>+c.dataset.cardId>=102&&c.src.includes('NJ-SD01')));
  board.setRole('second');board.reset();assert.equal(board.hand.children.length,7);assert.equal(board.deckCount(),43);
  assert.equal(board.setDeck('unknown'),false);assert.equal(board.deckKey(),'mito');board.setDeck('kuzuha');board.reset();assert.equal(board.channel.dataset.cardId,'1');assert.ok(board.hand.children.every(c=>+c.dataset.cardId<100));
});
test('초기 준비·다시 뽑기·순서 변경은 총 50장을 보존한다',()=>{
  const {el}=setup();assert.equal(el('hand').children.length,5);assert.equal(el('deckCount').textContent,45);assert.equal(el('phaseLabel').textContent,'메인 페이즈');
  el('mulligan').onclick();assert.equal(el('hand').children.length,5);assert.equal(el('deckCount').textContent,45);assert.equal(el('mulligan').disabled,true);
  el('role').value='second';el('role').onchange();assert.equal(el('hand').children.length,7);assert.equal(el('deckCount').textContent,43);assert.equal(el('mulligan').disabled,false);
});
test('선공 첫 턴 액션 생략 후 스타트에 손패가 정확히 5장이면 1장 드로우한다',()=>{
  const {el}=setup();el('next').onclick();assert.equal(el('phaseLabel').textContent,'세트 페이즈');el('next').onclick();assert.equal(el('phaseLabel').textContent,'엔드 페이즈');el('next').onclick();assert.equal(el('phaseLabel').textContent,'메인 페이즈');assert.equal(el('hand').children.length,6);assert.equal(el('deckCount').textContent,44);
});
test('일반 세트 시점·횟수·교체 로그 이동을 적용한다',()=>{
  const {el,drop}=setup();const first=el('hand').children[0];drop('set',first);assert.equal(el('set').querySelector('img'),null);
  el('next').onclick();drop('set',first);assert.equal(el('set').querySelector('img'),first);assert.equal(first.classList.contains('set-hidden'),true);
  drop('set',el('hand').children[0]);assert.equal(el('set').querySelectorAll('img').length,1);
  for(let i=0;i<4;i++)el('next').onclick();assert.equal(el('phaseLabel').textContent,'세트 페이즈');
  const second=el('hand').children[0];drop('set',second);assert.equal(el('set').querySelector('img'),second);assert.equal(first.parentElement,el('log'));assert.equal(first.classList.contains('set-hidden'),false);
  el('reset').onclick();assert.equal(el('set').querySelector('img'),null);assert.equal(el('log').querySelector('img'),null);assert.equal(el('hand').children.length,5);
});
test('니지 슬롯에는 일반 카드용 드롭 영역을 만들지 않는다',()=>{
  const {el}=setup();assert.equal(el('niji').children.length,7);for(const slot of el('niji').children)assert.equal(slot.dataset.zone,undefined);
});

test('컬러 카드는 뒷면으로 시작하고 직접 클릭으로 임의 공개할 수 없다',()=>{
  const {el}=setup();const cards=el('colors').children;
  assert.equal(cards.length,7);
  for(const card of cards){
    assert.equal(card.dataset.faceUp,'false');
    assert.equal(card.querySelector('img').src,'output/color-cards/color-back.png');
    assert.equal(card.querySelector('img').alt,'컬러 카드 뒷면');
  }
  for(const card of cards){assert.equal(card.tagName,'DIV');assert.equal(card.onclick,undefined)}
  assert.equal(cards[0].dataset.faceUp,'false');
  el('reset').onclick();for(const card of cards)assert.equal(card.dataset.faceUp,'false');
  el('role').value='second';el('role').onchange();for(const card of cards)assert.equal(card.dataset.faceUp,'false');
});
function fullHand(){const app=setup();while(app.el('deckCount').textContent>0)app.el('deck').onclick();return app}

test('비용 창 최소화는 선택 비용과 진행 차단을 보존하고 복원 뒤 한 번만 지불한다',()=>{
 const {el,drop,document}=fullHand(),card=el('hand').children.find(c=>c.dataset.cardId==12);drop('field',card);el('paymentCards').children[0].onclick();
 document.querySelector('[data-ui="paymentDialogMinimize"]').onclick();el('paymentDialog').events.close();assert.equal(el('paymentDialog').open,false);assert.equal(el('paymentCount').textContent,'1 / 3장 선택');assert.equal(el('next').disabled,true);
 document.querySelector('[data-ui="paymentDialogRestore"]').onclick();assert.equal(el('paymentDialog').open,true);el('paymentCards').children[1].onclick();el('paymentCards').children[2].onclick();el('confirmPayment').onclick();assert.equal(card.parentElement,el('field-cards'));assert.equal(el('log').children.length,3);assert.equal(document.querySelector('[data-ui="paymentDialogRestore"]').parentElement.hidden,true);
});

test('손패 없이 액티브·레스트 필드 캐릭터만으로 레벨 비용을 지불할 수 있다',()=>{
  const {el,drop}=fullHand(),target=el('hand').children.find(c=>+c.dataset.cardId===8),zeros=el('hand').children.filter(c=>+c.dataset.cardId===10).slice(0,2);
  for(const c of zeros)drop('field',c);zeros[1].classList.add('rested');
  for(const c of [...el('hand').children])if(c!==target)drop('log',c);
  const before=el('log').children.length;drop('field',target);
  assert.equal(el('paymentCards').children.length,2);
  assert.equal(el('paymentCards').children[1].children[1].textContent,'필드 · 레스트');
  for(const option of el('paymentCards').children)option.onclick();el('confirmPayment').onclick();
  assert.equal(target.parentElement,el('field-cards'));assert.equal(el('field-cards').children.length,1);
  assert.equal(el('log').children.length,before+2);assert.ok(zeros.every(c=>c.parentElement===el('log')&&!c.classList.contains('rested')));
});

test('손패와 필드 비용을 함께 내고, 비용 퇴장은 배틀 퇴장 효과를 발동하지 않는다',()=>{
  const {el,drop}=fullHand(),guard=el('hand').children.find(c=>+c.dataset.cardId===11),target=el('hand').children.find(c=>+c.dataset.cardId===8);
  // Prepare a public field character and an eligible revive card in the log.
  const zero=el('hand').children.find(c=>+c.dataset.cardId===10);drop('log',zero);
  drop('field',guard);for(const option of el('paymentCards').children.filter(c=>c.querySelector('img').alt!==target.alt).slice(0,2))option.onclick();el('confirmPayment').onclick();
  drop('field',target);const options=el('paymentCards').children;
  options.find(c=>c.children[1].textContent.startsWith('필드')).onclick();
  options.find(c=>c.children[1].textContent==='손패').onclick();el('confirmPayment').onclick();
  assert.equal(guard.parentElement,el('log'));assert.equal(zero.parentElement,el('log'));assert.equal(target.parentElement,el('field-cards'));
});

test('선택한 필드 비용의 위치가 바뀌면 어떤 카드도 추가 소모하지 않고 취소한다',()=>{
  const {el,drop}=fullHand(),zero=el('hand').children.find(c=>+c.dataset.cardId===10),target=el('hand').children.find(c=>+c.dataset.cardId===3);
  drop('field',zero);drop('field',target);el('paymentCards').children.find(c=>c.children[1].textContent.startsWith('필드')).onclick();
  el('set').append(zero);const before=el('log').children.length;el('confirmPayment').onclick();
  assert.equal(target.parentElement,el('hand'));assert.equal(zero.parentElement,el('set'));assert.equal(el('log').children.length,before);
});

test('트래시 보기는 최근 순서의 복사본을 표시하고 카드 수와 원본 위치를 유지한다',()=>{
  const {el,drop}=setup(),cards=[...el('hand').children].slice(0,3);
  for(const card of cards)drop('log',card);
  assert.equal(el('trashCount').textContent,'3장');assert.equal(el('log').dataset.count,'3');
  el('openTrash').onclick();assert.equal(el('trashDialog').open,true);assert.equal(el('trashCards').children.length,3);
  assert.deepEqual(el('trashCards').children.map(item=>item.querySelector('img').src),[...cards].reverse().map(c=>c.src));
  assert.ok(cards.every(c=>c.parentElement===el('log')));
  drop('hand',cards[2]);assert.equal(el('trashCount').textContent,'2장');assert.equal(el('trashCards').children.length,2);
  el('closeTrash').onclick();assert.equal(el('trashDialog').open,false);
  el('reset').onclick();assert.equal(el('trashCount').textContent,'0장');el('openTrash').onclick();assert.equal(el('trashCards').children[0].textContent,'트래시가 비어 있습니다.');
});

test('스타트는 누운 유닛을 활성화하고 손패를 정확히 5장까지 한 번만 보충한다',()=>{
  const {el,drop}=setup();
  // Draw until a unit is available; a 50-card opening can contain only non-units.
  while(!el('hand').children.some(c=>+c.dataset.cardId<=13))el('deck').onclick();
  const unit=el('hand').children.find(c=>+c.dataset.cardId<=13);drop('field',unit);
  if(el('paymentDialog').open){const level=+unit.dataset.cardId;const costs={2:1,3:1,4:2,5:3,6:1,7:2,8:2,9:3,10:0,11:2,12:3,13:3}[level];for(let i=0;i<costs;i++)el('paymentCards').children[i].onclick();el('confirmPayment').onclick()}
  while(el('hand').children.length>3)drop('log',el('hand').children[0]);
  assert.ok(el('hand').children.length<5);
  unit.classList.add('rested');
  el('skip').onclick();el('skip').onclick();el('skip').onclick();
  assert.equal(el('phaseLabel').textContent,'메인 페이즈');
  assert.equal(unit.classList.contains('rested'),false);assert.equal(el('hand').children.length,5);
  const count=el('deckCount').textContent;el('skip').onclick();
  assert.equal(el('phaseLabel').textContent,'액션 페이즈');assert.equal(el('deckCount').textContent,count);
});

test('세트 없이 다음 턴으로 가도 손패 5장 이상이면 스타트 드로우 1장을 받는다',()=>{
  const {el}=setup();el('role').value='second';el('role').onchange();
  for(const label of ['액션 페이즈','세트 페이즈','엔드 페이즈','메인 페이즈']){
    el('skip').onclick();assert.equal(el('phaseLabel').textContent,label);
  }
  assert.equal(el('set').querySelector('img'),null);assert.equal(el('hand').children.length,8);
});

test('메인 이벤트는 비용 지불 후 로그로 이동하고 스테이지는 전용 칸에 놓인다',()=>{
  const {el,drop}=fullHand();
  const event=el('hand').children.find(c=>c.dataset.cardId==14);drop('field',event);
  for(let i=0;i<2;i++)el('paymentCards').children[i].onclick();el('confirmPayment').onclick();
  assert.equal(event.parentElement,el('log'));assert.equal(el('field-cards').children.length,0);
  // Reset with a full hand to keep the stage available independently of chosen costs.
  el('reset').onclick();while(el('deckCount').textContent>0)el('deck').onclick();
  const stage=el('hand').children.find(c=>c.dataset.cardId==16),unit=el('hand').children.find(c=>c.dataset.cardId==10);
  drop('stage',unit);assert.equal(unit.parentElement,el('hand'));
  drop('field',stage);assert.equal(stage.parentElement,el('hand'));
  drop('stage',stage);assert.equal(el('paymentDialog').open,true);
  for(let i=0;i<2;i++)el('paymentCards').children[i].onclick();el('confirmPayment').onclick();
  assert.equal(stage.parentElement,el('stage'));assert.equal(stage.classList.contains('set-hidden'),false);
});

test('비용 선택 중 스킵을 막고 취소하면 스킵과 배치 표시를 복구한다',()=>{
  const {el,drop}=fullHand();const card=el('hand').children.find(c=>c.dataset.cardId==12);drop('field',card);
  assert.equal(el('skip').disabled,true);el('skip').onclick();assert.equal(el('phaseLabel').textContent,'메인 페이즈');
  el('cancelPayment').onclick();assert.equal(el('skip').disabled,false);assert.equal(el('next').disabled,false);
  assert.equal(el('field').classList.contains('phase-playable'),true);
  el('skip').onclick();assert.equal(el('set').classList.contains('phase-playable'),true);
});
test('레벨만큼 선택 후 확정해야 비용과 필드 카드가 함께 이동한다',()=>{
  const {el,drop}=fullHand();const card=el('hand').children.find(c=>c.dataset.cardId==12);drop('field',card);
  assert.equal(el('paymentDialog').open,true);assert.equal(card.parentElement,el('hand'));assert.equal(el('paymentCards').children.length,49);
  el('paymentCards').children[0].onclick();el('paymentCards').children[1].onclick();
  assert.equal(el('confirmPayment').disabled,true);el('confirmPayment').onclick();
  // Invalid confirmation cancels atomically without spending any cards.
  assert.equal(el('hand').children.length,50);assert.equal(el('log').querySelectorAll('img').length,0);
  drop('field',card);for(let i=0;i<3;i++)el('paymentCards').children[i].onclick();
  assert.equal(el('confirmPayment').disabled,false);el('paymentCards').children[3].onclick();assert.equal(el('paymentCount').textContent,'3 / 3장 선택');
  el('confirmPayment').onclick();assert.equal(el('hand').children.length,46);assert.equal(el('log').querySelectorAll('img').length,3);assert.equal(card.parentElement,el('field-cards'));assert.equal(el('paymentDialog').open,false);
});
test('비용 선택 취소와 선택 해제는 카드를 소모하지 않는다',()=>{
  const {el,drop}=fullHand();const card=el('hand').children.find(c=>c.dataset.cardId==4);drop('field',card);
  const choice=el('paymentCards').children[0];choice.onclick();choice.onclick();assert.equal(el('paymentCount').textContent,'0 / 2장 선택');
  el('cancelPayment').onclick();assert.equal(el('hand').children.length,50);assert.equal(card.parentElement,el('hand'));assert.equal(el('log').querySelectorAll('img').length,0);
  drop('field',card);el('paymentDialog').events.cancel();assert.equal(el('hand').children.length,50);
});
test('손패 부족과 메인 외 플레이는 필드 이동을 막는다',()=>{
  const {el,drop}=fullHand();const card=el('hand').children.find(c=>c.dataset.cardId==12);
  for(const c of [...el('hand').children])if(c!==card)drop('log',c);
  drop('field',card);assert.equal(card.parentElement,el('hand'));assert.equal(el('paymentDialog').open,false);assert.match(el('ruleMessage').textContent,/부족/);
  el('next').onclick();drop('field',card);assert.match(el('ruleMessage').textContent,/메인/);assert.equal(card.parentElement,el('hand'));
});
test('레벨 0은 비용 없이 내리고 세트 카드도 손패에서 비용을 낸다',()=>{
  const {el,drop}=fullHand();const zero=el('hand').children.find(c=>c.dataset.cardId==10);drop('field',zero);assert.equal(zero.parentElement,el('field-cards'));assert.equal(el('log').querySelectorAll('img').length,0);
  const card=el('hand').children.find(c=>c.dataset.cardId==4);el('next').onclick();drop('set',card);for(let i=0;i<2;i++)el('next').onclick();assert.equal(el('phaseLabel').textContent,'메인 페이즈');
  drop('field',card);assert.equal(card.parentElement,el('set'));el('paymentCards').children[0].onclick();el('paymentCards').children[1].onclick();el('confirmPayment').onclick();assert.equal(card.parentElement,el('field-cards'));assert.equal(card.classList.contains('set-hidden'),false);assert.equal(el('log').querySelectorAll('img').length,2);
});
test('비용 선택 중 다른 이동과 턴 진행을 막고 초기화는 선택을 취소한다',()=>{
  const {el,drop}=fullHand();const card=el('hand').children.find(c=>c.dataset.cardId==12);drop('field',card);el('next').onclick();el('deck').onclick();drop('log',card);assert.equal(el('phaseLabel').textContent,'메인 페이즈');assert.equal(card.parentElement,el('hand'));
  el('reset').onclick();assert.equal(el('paymentDialog').open,false);assert.equal(el('hand').children.length,5);el('confirmPayment').onclick();assert.equal(el('log').querySelectorAll('img').length,0);
});
test('양쪽 필드는 손패·덱·비용·로그·초기화 상태를 분리한다',()=>{
  const root=new Element();const fixtures={};
  for(const owner of ['opponent','player']){
    const fixture=createFixture();fixture.root.dataset.player=owner;
    for(const e of descendants(fixture.root)){if(e.id){e.dataset.ui=e.id;delete e.id}}
    if(owner==='opponent')fixture.root.querySelector('[data-ui="role"]').value='second';
    fixtures[owner]=fixture.root;root.append(fixture.root);
  }
  const document={body:root,querySelector:s=>find(root,s)[0]||null,querySelectorAll:s=>find(root,s),createElement:t=>new Element(t),getElementById:id=>find(root,'#'+id)[0]};
  const context=vm.createContext({document,Math});
  for(const path of ['kagami-cards.js','sasaki-cards.js','mito-cards.js','card-levels.js','deck-list.js','rules.js','card-info.js','card-effects.js','action-phase.js','app.js'])vm.runInContext(fs.readFileSync(path,'utf8'),context,{filename:path});
  const el=(owner,id)=>fixtures[owner].querySelector(`[data-ui="${id}"]`);
  const drop=(owner,zone,card)=>fixtures[owner].querySelector(`[data-zone="${zone}"]`).events.drop({preventDefault(){},dataTransfer:{getData:()=>card.id}});
  assert.equal(el('player','hand').children.length,5);assert.equal(el('opponent','hand').children.length,7);
  const allCards=document.querySelectorAll('img').filter(c=>c.dataset.cardId&&c.id);assert.equal(new Set(allCards.map(c=>c.id)).size,12);
  while(el('opponent','deckCount').textContent>0)el('opponent','deck').onclick();
  const card=el('opponent','hand').children.find(c=>c.dataset.cardId==12);drop('opponent','field',card);
  assert.equal(el('opponent','paymentDialog').open,true);assert.notEqual(el('player','paymentDialog').open,true);
  for(let i=0;i<3;i++)el('opponent','paymentCards').children[i].onclick();el('opponent','confirmPayment').onclick();
  assert.equal(el('opponent','hand').children.length,46);assert.equal(el('player','hand').children.length,5);
  assert.equal(fixtures.opponent.querySelector('[data-zone="log"]').querySelectorAll('img').length,3);
  drop('player','log',card);assert.equal(card.parentElement,fixtures.opponent.querySelector('.field-cards'));
  el('player','reset').onclick();assert.equal(el('opponent','hand').children.length,46);assert.equal(fixtures.opponent.querySelector('.field-cards').children.length,1);
});

function actionDuel(startInMain=false){
  const root=new Element(),fixtures={};
  for(const owner of ['player','opponent']){
    const fixture=createFixture();fixture.root.dataset.player=owner;
    for(const e of descendants(fixture.root))if(e.id){e.dataset.ui=e.id;delete e.id}
    fixtures[owner]=fixture.root;root.append(fixture.root);
  }
  const document={body:root,querySelector:s=>find(root,s)[0]||null,querySelectorAll:s=>find(root,s),createElement:t=>new Element(t),getElementById:id=>find(root,'#'+id)[0]};
  const context=vm.createContext({document,Math});
  for(const path of ['kagami-cards.js','sasaki-cards.js','mito-cards.js','card-levels.js','deck-list.js','rules.js','card-info.js','card-effects.js','action-phase.js','app.js'])vm.runInContext(fs.readFileSync(path,'utf8'),context);
  const engine=vm.runInContext('actionGame',context);
  const el=(owner,id)=>fixtures[owner].querySelector(`[data-ui="${id}"]`);
  const zone=(owner,id)=>fixtures[owner].querySelector(`[data-zone="${id}"]`);
  for(const owner of ['player','opponent']){
    el(owner,'role').value='second';el(owner,'role').onchange();
    while(el(owner,'deckCount').textContent>0)el(owner,'deck').onclick();
    if(!startInMain){el(owner,'next').onclick();assert.equal(el(owner,'phaseLabel').textContent,'액션 페이즈')}
  }
  const unit=(owner,id,rested=false)=>{const card=el(owner,'hand').children.find(c=>+c.dataset.cardId===id);zone(owner,'field').querySelector('.field-cards').append(card);card.classList.add('placed');if(rested)card.classList.add('rested');return card};
  const color=(owner,code)=>el(owner,'colors').children.find(c=>c.dataset.color===code);
  const ui=id=>document.querySelector(`[data-ui="${id}"]`);
  return {engine,el,zone,unit,color,ui,document};
}

test('이번 턴 메인에 등장한 라이버는 같은 턴 액션에 바로 컬러 콜할 수 있다',()=>{
  const {engine,el,zone,color,ui}=actionDuel(true);
  const card=el('player','hand').children.find(c=>c.dataset.cardId==2);
  zone('player','field').events.drop({preventDefault(){},dataTransfer:{getData:()=>card.id}});
  el('player','paymentCards').children[0].onclick();el('player','confirmPayment').onclick();
  assert.equal(card.dataset.enteredTurn,'1');assert.equal(card.classList.contains('rested'),false);
  el('player','next').onclick();assert.equal(el('player','phaseLabel').textContent,'액션 페이즈');
  card.events.click();assert.equal(card.classList.contains('action-selected'),true);
  ui('colorCall').onclick();engine.resolveColor('opponent',color('opponent','B'));
  assert.equal(el('opponent','niji').children[4].querySelector('.color-card').dataset.color,'B');
  assert.equal(card.classList.contains('rested'),true);
});

test('이번 턴 등장한 라이버도 상대 레스트 유닛과 바로 배틀할 수 있다',()=>{
  const {el,zone,unit,ui}=actionDuel(true);
  const attacker=el('player','hand').children.find(c=>c.dataset.cardId==3),defender=unit('opponent',2,true);
  zone('player','field').events.drop({preventDefault(){},dataTransfer:{getData:()=>attacker.id}});
  el('player','paymentCards').children[0].onclick();el('player','confirmPayment').onclick();
  el('player','next').onclick();attacker.events.click();defender.events.click();
  assert.equal(attacker.dataset.enteredTurn,'1');assert.equal(ui('confirmBattle'),null);
  assert.equal(defender.parentElement,zone('opponent','log'));
  assert.equal(attacker.classList.contains('rested'),true);
});

test('덱이 비어 보충을 못 해도 스타트 처리 후 메인으로 자동 진행한다',()=>{
  const {el,drop}=fullHand();
  while(el('hand').children.length>1)drop('log',el('hand').children[0]);
  el('next').onclick();el('next').onclick();el('next').onclick();
  assert.equal(el('phaseLabel').textContent,'메인 페이즈');assert.equal(el('hand').children.length,1);
  assert.match(el('ruleMessage').textContent,/덱이 부족/);
});

test('컬러 콜 불일치는 앞면 유지, 일치하면 상대 니지 에리어로 실제 카드를 이동한다',()=>{
  const {engine,el,unit,color}=actionDuel();
  const blue=unit('player',2),red=color('opponent','R');
  engine.selectUnit('player',blue);engine.beginColorCall();engine.resolveColor('opponent',red);
  assert.equal(red.dataset.faceUp,'true');assert.equal(red.parentElement,el('opponent','colors'));
  assert.equal(blue.classList.contains('rested'),true);
  const rainbow=unit('player',12);engine.selectUnit('player',rainbow);engine.beginColorCall();engine.resolveColor('opponent',red);
  assert.equal(red.parentElement,el('opponent','niji').children[0]);assert.equal(el('opponent','colors').children.length,6);
  assert.equal(rainbow.classList.contains('rested'),true);
  assert.equal(el('player','niji').children.some(slot=>slot.querySelector('.color-card')),false);
  assert.equal(red.onclick,undefined);assert.equal(red.dataset.faceUp,'true');
  el('opponent','reset').onclick();assert.equal(el('opponent','colors').children.length,7);
  for(const card of el('opponent','colors').children)assert.equal(card.dataset.faceUp,'false');
});

test('뒷면 일치도 수집하며, 취소에는 행동을 쓰지 않고 같은 레스트 유닛은 재사용하지 않는다',()=>{
  const {engine,unit,color,el}=actionDuel();const blue=unit('player',2),target=color('opponent','B');
  engine.selectUnit('player',blue);engine.beginColorCall();engine.cancel();
  assert.equal(blue.classList.contains('rested'),false);assert.equal(target.dataset.faceUp,'false');
  engine.selectUnit('player',blue);engine.beginColorCall();engine.resolveColor('opponent',target);
  assert.equal(target.parentElement,el('opponent','niji').children[4]);
  engine.selectUnit('player',blue);engine.beginColorCall();assert.equal(engine.blocked(),false);
  assert.match(el('player','ruleMessage').textContent,/레스트/);
});

test('직접 클릭 없는 컬러 라인도 컬러 콜 선택창 버튼으로 일치 카드를 수집한다',()=>{
  const {engine,unit,color,el,ui}=actionDuel();const blue=unit('player',2),target=color('opponent','B');
  assert.equal(target.tagName,'DIV');assert.equal(target.onclick,undefined);
  engine.selectUnit('player',blue);engine.beginColorCall();
  const index=el('opponent','colors').children.indexOf(target);
  const choice=ui('colorTarget').parentElement.children[index];
  assert.equal(choice.tagName,'BUTTON');choice.onclick();
  assert.equal(target.parentElement,el('opponent','niji').children[4]);
  assert.equal(target.dataset.faceUp,'true');assert.equal(blue.classList.contains('rested'),true);
});

test('사사키 덱 선택은 채널과 실제 드로우 이미지를 NJ-SD03으로 갱신한다',()=>{
 const {context}=setup(),board=vm.runInContext("GameBoards.get('player')",context);assert.equal(board.setDeck('sasaki'),true);board.reset();assert.equal(board.channel.dataset.cardId,'201');assert.equal(board.deckCount()+board.hand.children.length,50);assert.ok(board.hand.children.every(c=>+c.dataset.cardId>=202&&+c.dataset.cardId<=216&&c.src.includes('NJ-SD03')));
});

test('컬러 선택 중 페이즈 이동을 막고 상대 초기화는 선택을 취소한다',()=>{
  const {engine,unit,color,el}=actionDuel();const blue=unit('player',2),target=color('opponent','B');
  engine.selectUnit('player',blue);engine.beginColorCall();el('player','skip').onclick();
  assert.equal(el('player','phaseLabel').textContent,'액션 페이즈');
  el('opponent','reset').onclick();assert.equal(engine.blocked(),false);
  engine.resolveColor('opponent',target);assert.equal(target.dataset.faceUp,'false');assert.equal(blue.classList.contains('rested'),false);
});

test('배틀은 상대 레스트 유닛만 선택하며 낮은 파워 유닛을 그 소유자의 로그에 놓는다',()=>{
  const {engine,unit,ui,zone}=actionDuel();const attacker=unit('player',3),defender=unit('opponent',2);
  engine.selectUnit('player',attacker);engine.selectUnit('opponent',defender);assert.equal(engine.blocked(),false);
  defender.classList.add('rested');engine.selectUnit('opponent',defender);assert.equal(engine.blocked(),false);
  assert.equal(defender.parentElement,zone('opponent','log'));
  assert.equal(attacker.classList.contains('rested'),true);assert.equal(defender.classList.contains('rested'),false);
});

test('배틀은 최종 파워를 자동 비교하고 동률은 방어자만 로그로 보낸다',()=>{
  const {engine,unit,ui,zone}=actionDuel();const attacker=unit('player',3),defender=unit('opponent',11,true);
  engine.selectUnit('player',attacker);engine.selectUnit('opponent',defender);
  assert.equal(ui('confirmBattle'),null);assert.equal(ui('attackPower'),null);
  assert.equal(ui('tieDecision'),null);
  assert.equal(attacker.parentElement,zone('player','field').querySelector('.field-cards'));assert.equal(defender.parentElement,zone('opponent','log'));
});

