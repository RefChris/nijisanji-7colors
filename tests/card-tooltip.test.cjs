const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

function setup(withInspector = false) {
  const events = {};
  class Element {
    constructor() { this.children=[]; this.attrs={}; this.style={setProperty(){}}; }
    append(...children) { this.children.push(...children); }
    replaceChildren(...children) { this.children=children; }
    get lastElementChild() { return this.children.at(-1); }
    setAttribute(name,value) { this.attrs[name]=value; }
    removeAttribute(name) { delete this.attrs[name]; }
    getAttribute(name) { return this.attrs[name]; }
    matches() { return !!this.open; }
    showPopover() { this.open=true; }
    hidePopover() { this.open=false; }
    getBoundingClientRect() { return {width:340,height:300,x:50,y:400}; }
    contains(target) { return target===this; }
    closest(selector) { return selector==='img' ? this : this.concealed ? this : null; }
  }
  const body=new Element();
  const inspector=withInspector?new Element():null;
  if(inspector)inspector.id='card-inspector-content';
  const context=vm.createContext({document:{body,querySelector:()=>inspector,createElement:()=>new Element(),addEventListener:(event,fn)=>{events[event]=fn}},window:{addEventListener:(event,fn)=>{events[event]=fn}},innerWidth:800,innerHeight:600});
  for(const path of ['kagami-cards.js','sasaki-cards.js','mito-cards.js','card-levels.js','card-info.js','card-tooltip.js'])vm.runInContext(fs.readFileSync(path,'utf8'),context);
  const card=id=>{const img=new Element();img.attrs.src=`output/cards/NJ-SD02/NJ-SD02-${String(id).padStart(3,'0')}.png`;return img;};
  const move=(img,x=400,y=500)=>events.pointermove({target:img,clientX:x,clientY:y,pointerType:'mouse'});
  return {events,context,card,move,tooltip:inspector||body.children[0]};
}

test('NJ-SD03 카드 정보는 사사키 시리즈의 레벨과 효과를 표시한다',()=>{
 const {card,move,tooltip}=setup(true),img=card(16);img.attrs.src='output/cards/NJ-SD03/NJ-SD03-016.png';move(img);assert.equal(tooltip.children[1].textContent,'리로드 포인트');assert.equal(tooltip.children[3].children[0].children[1].textContent,'0');
});

test('모든 카드 설명은 기존 레벨과 일치하며, 파워 0과 해당 없음이 구분된다',()=>{
  const {context}=setup();
  vm.runInContext(`
    for(let id=1;id<=16;id++) {
      if(!CardInfo[id]?.effect)throw Error('Missing card '+id);
      if(id>1 && CardInfo[id].level!==CardLevels[id])throw Error('Level mismatch '+id);
    }
    if(CardInfo[5].power!==0 || CardInfo[14].power!==null)throw Error('Power semantics');
  `,context);
});

test('NJ-SD01 이미지는 같은 뒷번호의 쿠즈하 카드와 혼동하지 않는다',()=>{
  const {card,move,tooltip}=setup(true),img=card(5);img.attrs.src='output/cards/NJ-SD01/NJ-SD01-005.png';move(img);
  assert.equal(tooltip.children[1].textContent,'시즈카 린');assert.equal(tooltip.children[2].textContent,'라이버 · NJ-SD01-005');
  assert.equal(tooltip.children[3].children[0].children[1].textContent,'4');assert.equal(tooltip.children[3].children[1].children[1].textContent,'10,000');
});

test('NJ-SD04 요루미 카드 설명은 별도 시리즈와 수치를 표시한다',()=>{
 const {card,move,tooltip}=setup(true),img=card(13);img.attrs.src='output/cards/NJ-SD04/NJ-SD04-013.png';move(img);assert.equal(tooltip.children[1].textContent,'요루미 레나');assert.equal(tooltip.children[2].textContent,'라이버 · NJ-SD04-013');assert.equal(tooltip.children[3].children[0].children[1].textContent,'4');assert.equal(tooltip.children[3].children[1].children[1].textContent,'10,000');
});

test('커서 위에 네 항목을 표시하고 화면 좌우 끝에서는 위치를 보정한다',()=>{
  const {card,move,tooltip}=setup();const img=card(5);move(img,790,590);
  assert.equal(tooltip.hidden,false);assert.equal(img.attrs['aria-describedby'],'card-tooltip');
  assert.equal(tooltip.style.left,'450px');assert.equal(tooltip.style.top,'274px');
  assert.equal(tooltip.children[2].children[1].children[1].textContent,'0');
  const text=JSON.stringify(tooltip.children);
  for(const label of ['레벨','효과','파워','컬러'])assert.ok(text.includes(label));
  move(img,2,3);assert.equal(tooltip.style.left,'10px');assert.equal(tooltip.style.top,'19px');
});

test('자신의 세트는 설명을 보여 주고 상대 세트는 계속 숨긴다',()=>{
 const {card,move,tooltip}=setup(),img=card(12);img.dataset={owner:'player'};img.closest=selector=>selector==='img'||selector==='.set-hidden'?img:null;move(img);assert.equal(tooltip.hidden,false);img.dataset.owner='opponent';move(img);assert.equal(tooltip.hidden,true);
});
test('숨긴 손패와 뒷면 카드는 마우스와 키보드로 정보를 노출하지 않는다',()=>{
  const {card,move,events,tooltip}=setup();const hidden=card(12);hidden.concealed=true;
  move(hidden);assert.equal(tooltip.hidden,true);
  events.focusin({target:hidden});assert.equal(tooltip.hidden,true);
  const visible=card(2);move(visible);assert.equal(tooltip.hidden,false);
  move(hidden);assert.equal(tooltip.hidden,true);assert.equal(visible.attrs['aria-describedby'],undefined);
});

test('드래그·커서 이탈·Escape에서 닫히고 드래그 중에는 다시 열리지 않는다',()=>{
  const {card,move,events,tooltip}=setup();const img=card(3);
  move(img);events.dragstart();move(img);assert.equal(tooltip.hidden,true);
  events.dragend();move(img);assert.equal(tooltip.hidden,false);
  events.pointerout({target:img,relatedTarget:null});assert.equal(tooltip.hidden,true);
  move(img);events.keydown({key:'Escape'});assert.equal(tooltip.hidden,true);
});

test('왼쪽 패널은 확대 이미지와 정보를 유지하고 숨긴 카드로 갱신하지 않는다',()=>{
  const {card,move,events,tooltip}=setup(true);const img=card(5);
  move(img);assert.equal(tooltip.children[0].src,img.attrs.src);
  assert.equal(tooltip.children[1].textContent,'이브라힘');
  assert.equal(tooltip.open,undefined);
  events.pointerout({target:img,relatedTarget:null});
  assert.equal(tooltip.hidden,false);assert.equal(tooltip.children[1].textContent,'이브라힘');
  const hidden=card(12);hidden.concealed=true;move(hidden);
  assert.equal(tooltip.children[1].textContent,'이브라힘');
  move(card(10));assert.equal(tooltip.children[1].textContent,'쿠즈하');
  assert.equal(tooltip.children[3].children[0].children[1].textContent,'0');
});
