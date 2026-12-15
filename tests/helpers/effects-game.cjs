const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
class Node {
  constructor(tag='div'){this.tagName=tag.toUpperCase();this.children=[];this.dataset={};this.attrs={};this.events={};this.className='';this.style={setProperty(){}};this.classList={contains:c=>this.className.split(' ').includes(c),add:c=>{if(!this.classList.contains(c))this.className+=' '+c},remove:(...cs)=>{this.className=this.className.split(' ').filter(c=>!cs.includes(c)).join(' ')},toggle:(c,on)=>{if(on===undefined)on=!this.classList.contains(c);on?this.classList.add(c):this.classList.remove(c);return on}}}
  append(...nodes){for(const n of nodes){n.remove();this.children.push(n);n.parentElement=this}}
  remove(){if(this.parentElement)this.parentElement.children=this.parentElement.children.filter(n=>n!==this);this.parentElement=null}
  replaceChildren(...nodes){for(const n of [...this.children])n.remove();this.append(...nodes)}
  get lastElementChild(){return this.children.at(-1)}
  setAttribute(k,v){this.attrs[k]=v}
  addEventListener(k,fn){this.events[k]=fn}
  showModal(){this.open=true}
  close(){this.open=false}
  querySelector(s){return walk(this).find(n=>s.startsWith('.')?n.classList.contains(s.slice(1)):n.tagName===s.toUpperCase())||null}
}
const walk=root=>root.children.flatMap(n=>[n,...walk(n)]);
function game(decks={player:[3,14,12,9,10,2],opponent:[10,3,4,12]}){
  const body=new Node(),document={body,createElement:t=>new Node(t),addEventListener(){}};
  const ctx=vm.createContext({document});
  for(const file of ['kagami-cards.js','sasaki-cards.js','mito-cards.js','bp01-cards.js','official-card-overrides.js','card-info.js','bp01-effects.js','card-effects.js','action-phase.js'])vm.runInContext(fs.readFileSync(file,'utf8'),ctx);
  const effects=vm.runInContext('createCardEffects(document,CardInfo)',ctx);ctx.fx=effects;
  const actions=vm.runInContext('createActionGame(document,CardInfo,fx)',ctx);
  effects.setSpecialCallHandler((owner,card,done,actor,options)=>actions.specialColorCall(owner,card,done,actor,options));
  const boards={};let serial=0;
  const card=(owner,id)=>{const n=new Node('img');n.dataset={owner,cardId:String(id)};n.src=`output/cards/NJ-SD02/NJ-SD02-${String(id).padStart(3,'0')}.png`;n.id=owner+'-'+(++serial);return n};
  for(const owner of ['player','opponent']){
    const b={field:new Node(),log:new Node(),stage:new Node(),set:new Node(),hand:new Node(),niji:new Node(),colorLine:new Node(),channel:card(owner,1),turnNumber:1,phaseNumber:1,colors:[],messages:[]};
    b.deck=(decks[owner]||[]).map(id=>card(owner,id));b.phase=()=>b.phaseNumber;b.turn=()=>b.turnNumber;b.blocked=()=>false;b.update=()=>{};b.tell=text=>b.messages.push(text);b.colorName=c=>c;
    b.deckCount=()=>b.deck.length;b.shuffle=()=>b.deck.reverse();b.putTop=cards=>{for(const c of [...cards].reverse()){c.remove();b.deck.unshift(c)}};b.takeTop=count=>b.deck.splice(0,count);b.putBottom=cards=>{for(const c of cards){c.remove();b.deck.push(c)}};
    b.setColorFace=(c,up)=>{c.dataset.faceUp=String(up);c.querySelector('img').src=up?'front-'+c.dataset.color:'back'};
    for(const code of 'ROYGBIV'){const slot=new Node();slot.textContent=code;b.niji.append(slot);const c=new Node();c.className='color-card';c.dataset={color:code,faceUp:'false'};const image=new Node('img');image.src='back';c.append(image);b.colors.push(c);b.colorLine.append(c)}
    boards[owner]=b;effects.register(owner,b);actions.register(owner,b);
  }
  const place=(owner,id,zone='field',rested=false)=>{const c=card(owner,id);c.dataset.enteredTurn=String(boards[owner].turnNumber);c.classList.add('placed');if(rested)c.classList.add('rested');boards[owner][zone].append(c);return c};
  const ui=name=>walk(body).find(n=>n.dataset.ui===name);
  const all=name=>walk(body).filter(n=>n.dataset.ui===name);
  function choose(cards){for(const c of cards){const button=all('effectChoice').find(n=>n.effectCard===c);assert.ok(button,'choice exists');button.onclick()}assert.equal(ui('confirmEffect').disabled,false);ui('confirmEffect').onclick()}
  return {effects,actions,boards,place,card,ui,all,choose,body};
}


module.exports={game,Node,walk};
