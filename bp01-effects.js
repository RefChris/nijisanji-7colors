const BP01ComplexIds=Object.freeze([1001,1002,1003,1006,1007,1008,1009,1012,1013,1014,1015,1016,1019,1020,1021,1023,1026,1027,1028,1029,1030,1031,1032,1033,1035,1036,1038,1039,1040,1041,1043,1045,1046,1047,1048,1049,1050,1051,1052,1053,1054,1055,1056,1057,1058,1059,1060,1061,1062,1063,1065,1066,1067,1068,1072,1073,1074,1075,1076,1078,1079,1081,1083,1085,1086,1087,1088,1089,1090,1091,1092,1095,1097,1099,1100,1101,1102,1103,1104,1105,1106,1107,1108,1109,1110,1112,1114,1115,1117,1119,1120,1121,1122]);
// Printed BP01 effects. Generator continuations stay in the shared synchronous
// effect queue, so browser, online host and seeded simulations resolve alike.
function createBP01Effects(a){
 const {boards,meta,units,enemy,enqueue,choose,held,modify,activateUnit,toLog,returnHand,summon,played,power,channelTrigger,stacks,frozen,callBans}=a;
 let active='player';const used=new Map(),colorBuffs=new Map(),attackBans=new Map(),blockBans=new Map(),immune=new Map(),battleBuffs=new Map();
 const aliases=Object.fromEntries(Object.values(a.info).filter(x=>x.japaneseName).map(x=>[x.japaneseName,x.name]));
 const id=c=>+c?.dataset?.cardId,b=o=>boards.get(o),isUnit=c=>meta(c)?.type==='라이버',tag=(c,t)=>meta(c)?.tags?.includes(t),name=(c,n)=>meta(c)?.japaneseName===n||(meta(c)?.name===n||meta(c)?.name===aliases[n]),rested=c=>c.classList.contains('rested'),field=c=>c?.parentElement===b(c.dataset.owner)?.field;
 const logUnits=(o,p=()=>true)=>[...b(o).log.children].filter(c=>isUnit(c)&&p(c)),niji=o=>b(o).colors.filter(c=>c.parentElement!==b(o).colorLine).length;
 const allFront=o=>b(o).colors.every(c=>c.parentElement!==b(o).colorLine||c.dataset.faceUp==='true'),hidden=o=>[...b(o).colorLine.children].filter(c=>b(o).colors.includes(c)&&c.dataset.faceUp!=='true');
 const shares=(x,y)=>(meta(x)?.tags||[]).some(t=>tag(y,t)),token=()=>`${active}:${b(active)?.turn()}`,once=(c,key,mark=true)=>{const k=`${id(c)}:${key}`,m=used.get(c)||new Map();if(m.get(k)===token())return false;if(mark){m.set(k,token());used.set(c,m)}return true};
 const support=new Set(BP01ComplexIds);
 function run(gen,after=null){const iterator=typeof gen==='function'?gen():gen;function step(value){enqueue(done=>{const r=iterator.next(value);if(r.done){if(after)a.afterIdle(after);done();return}const resume=v=>{step(v);done()};if(r.value?.flush)resume();else choose({...r.value,accept:resume})})}step()}
 function* ask(o,source,cards,{kind='revive',min=1,max=1,optional=false,ordered=false,message='',valid=null,title=null}={}){return yield {owner:o,kind,title:title||`${meta(source)?.name||'카드'} · 효과 선택`,cards,min,max,optional,ordered,message,valid}}
 function* yes(o,c,message){return (yield* ask(o,c,[c],{kind:'optional',optional:true,message})).length>0}
 function* pick(o,c,cards,opts={}){return (yield* ask(o,c,cards,opts))[0]}
 function* flush(){yield {flush:true}}
 function log(o,c,opts={}){return toLog(o,c,{effectOwner:opts.effectOwner??o,...opts})}
 function* discard(o,c,p=()=>true){const x=yield* pick(o,c,[...b(o).hand.children].filter(p),{kind:'discard',optional:true});if(x)log(o,x,{reason:'effect'});return x}
 function* reorder(o,c,cards,where='bottom'){if(!cards.length)return;const order=yield* ask(o,c,cards,{kind:where==='top'?'top':'bottom',message:where==='top'?'덱 위의 첫 장부터 순서대로 선택하세요.':'덱 아래에 놓을 순서대로 선택하세요.',min:cards.length,max:cards.length,ordered:true});for(const x of order)held.delete(x);if(where==='top')a.putTop(o,order);else a.bottom(o,order)}
 function look(o,n){const cards=b(o).takeTop(n,{peek:true});for(const c of cards)held.add(c);return cards}
 function* topOrBottom(o,c,cards){if(!cards.length)return;const top=yield* yes(o,c,'선택하면 덱 위에, 발동하지 않음을 선택하면 덱 아래에 놓습니다.');yield* reorder(o,c,cards,top?'top':'bottom')}
 function deckLevel(c){return id(c)===1048?3:meta(c)?.level}
 function* reveal(o,c,target=enemy(o),actor=active,amount=1){const xs=yield* ask(o,c,hidden(target),{kind:'reveal',min:Math.min(amount,hidden(target).length),max:amount});for(const x of xs){b(target).setColorFace(x,true);channelTrigger(target,x.dataset.color,true,actor)}return xs}
 function set(o,c){const old=b(o).set.querySelector('img');if(old)log(o,old);held.delete(c);a.clearPower(c);c.classList.remove('rested','action-selected');c.classList.add('placed','set-hidden');b(o).set.append(c)}
 function stage(o,c){const old=b(o).stage.querySelector('img');if(old)log(o,old);c.remove();c.classList.add('placed');b(o).stage.append(c);played(o,c)}
 function fullColors(c){colorBuffs.set(c,{until:active,colors:[...'ROYGBIV']})}
 function* searchTop(o,c,p,{n=3,optional=true,rested=false,destination='hand',remaining='bottom'}={}){const cards=look(o,n),chosen=yield* pick(o,c,cards.filter(p),{optional});if(chosen){held.delete(chosen);if(destination==='field'){summon(o,chosen,active,{rested});yield* flush()}else if(destination==='set')set(o,chosen);else b(o).hand.append(chosen)}const rest=cards.filter(x=>x!==chosen);if(remaining==='either')yield* topOrBottom(o,c,rest);else yield* reorder(o,c,rest,remaining);return chosen}
 function* deckSearch(o,c,p,destination='hand'){const cards=look(o,b(o).deckCount()),x=yield* pick(o,c,cards.filter(p),{optional:true});if(x){held.delete(x);if(destination==='field'){summon(o,x,active);yield* flush()}else b(o).hand.append(x)}for(const y of cards.filter(y=>y!==x))held.delete(y);a.bottom(o,cards.filter(y=>y!==x));b(o).shuffle?.();return x}
 function* revive(o,c,p,{max=1,rested=false}={}){const xs=yield* ask(o,c,logUnits(o,p),{max,optional:true});for(const x of xs){summon(o,x,active,{rested});yield* flush()}return xs}
 function* cast(o,c,p){const x=yield* pick(o,c,[...b(o).log.children].filter(x=>meta(x)?.type==='이벤트'&&p(x)),{optional:true});if(!x)return;x.remove();held.add(x);played(o,x);yield* flush();held.delete(x);a.bottom(o,[x])}
 function* roulette(o,c){b(o).shuffle?.();const x=b(o).takeTop(1)[0];if(!x)return;log(o,x);if(meta(x)?.type==='이벤트'&&tag(x,'ゲーマー')){played(o,x);yield* flush()}return x}
 function* revealThree(o,c){const cards=look(o,3),levels=cards.map(deckLevel);yield* reorder(o,c,cards);return {cards,same:levels.length===3&&levels.every(x=>x===levels[0]),threes:levels.length===3&&levels.every(x=>x===3)}}
 function* freezeOther(o,c,p=()=>true){const x=yield* pick(o,c,units(enemy(o)).filter(p),{kind:'enemy'});if(x)frozen.set(x,enemy(o))}
 function* changeActive(o,c,p){const x=yield* pick(o,c,units(o).filter(x=>rested(x)&&p(x)),{kind:'activate'});if(x)activateUnit(o,x,active)}
 function* drawCycle(o,c,n){a.drawCards(o,n);const xs=yield* ask(o,c,[...b(o).hand.children],{kind:'cycle',min:Math.min(n,b(o).hand.children.length),max:n,ordered:true});yield* topOrBottom(o,c,xs)}
 function* entry(o,c){const k=id(c),other=enemy(o);
  if(k===1003)yield* searchTop(o,c,x=>isUnit(x)&&tag(x,'弾丸'));
  if(k===1012)yield* searchTop(o,c,x=>tag(x,'お嬢様')||tag(x,'ふわふわ'));
  if(k===1009||k===1074){const names=k===1009?['家長むぎ','夕陽リリ','伏見ガク']:['篠宮ゆの','城瀬いすみ','花籠つばさ'];if(names.every(n=>logUnits(o,x=>name(x,n)).length))fullColors(c)}
  if(k===1014||k===1102){const cost=yield* pick(o,c,units(o).filter(x=>x!==c&&(k===1014||tag(x,'特異性'))),{kind:'sacrifice',optional:true});if(cost){log(o,cost,{reason:'effect'});const target=yield* pick(o,c,units(other).filter(x=>meta(x).level<=(k===1014?2:1)&&(k!==1014||rested(x))),{kind:'enemy'});if(target){if(k===1014)log(other,target,{effectOwner:o});else returnHand(other,target)}}}
  if(k===1020){activateUnit(o,c,active);modify(c,2000,active)}
  if(k===1026)yield* revive(o,c,x=>meta(x).level<=1&&tag(x,'ふわふわ'),{max:niji(o)>=6?3:1,rested:true});
  if(k===1033){const x=yield* pick(o,c,[...b(o).log.children].filter(x=>meta(x)?.type==='이벤트'&&tag(x,'ゲーマー')),{optional:true});if(x){a.bottom(o,[x]);a.drawCards(o,1)}}
  if([1036,1038,1039,1051].includes(k)){const result=yield* revealThree(o,c);if(k===1036&&result.cards.some(x=>deckLevel(x)!==3))log(o,c);if(k===1038){if(result.same)yield* reveal(o,c);const x=yield* pick(o,c,units(o).filter(x=>tag(x,'勝負師')),{kind:'buff'});if(x)fullColors(x)}if(k===1039){if(result.same)yield* revive(o,c,x=>meta(x).level<=3&&tag(x,'勝負師'),{rested:true});else yield* reveal(o,c)}if(k===1051&&result.threes){a.drawCards(o,1);modify(c,4000,active)}}
  if(k===1040&&b(o).log.children.length>=20){a.special(o,c,{hiddenOnly:true});yield* flush()}
  if(k===1043){const x=yield* roulette(o,c);if(!(x&&meta(x)?.type==='이벤트'&&tag(x,'ゲーマー'))){const event=yield* pick(o,c,[...b(o).log.children].filter(x=>id(x)===1055),{optional:true});if(event)b(o).hand.append(event)}}
  if(k===1047&&(yield* discard(o,c)))yield* searchTop(o,c,x=>shares(c,x));
  if(k===1049||k===1112){const top=look(o,3),hand=yield* pick(o,c,top,{optional:false});if(hand){held.delete(hand);b(o).hand.append(hand)}const rest=top.filter(x=>x!==hand),x=yield* pick(o,c,rest,{kind:k===1049?'discard':'top'});if(x){held.delete(x);if(k===1049)log(o,x);else a.putTop(o,[x])}yield* reorder(o,c,rest.filter(y=>y!==x),k===1049?'top':'bottom')}
  if(k===1050||k===1099){const xs=yield* reveal(o,c);if(xs[0]&&colors(c).includes(xs[0].dataset.color)){if(k===1050)yield* searchTop(o,c,()=>true,{n:2,optional:false,remaining:'top'});else modify(c,3000,active)}}
  if(k===1073)yield* deckSearch(o,c,x=>id(x)===1089);
  if(k===1079)yield* searchTop(o,c,x=>meta(x)?.type==='이벤트'||isUnit(x)&&name(x,'卯月コウ'));
  if(k===1104&&(yield* discard(o,c))){activateUnit(o,c,active);modify(c,2000,active)}
  if(k===1105){a.drawCards(o,1);const x=yield* pick(o,c,[...b(o).hand.children],{kind:'top'});if(x)a.putTop(o,[x])}
  if(k===1109){for(const x of [...units(other)])log(other,x,{effectOwner:o});modify(c,3000000000000,active);immune.set(c,active)}
  if(k===1110)yield* topOrBottom(o,c,look(o,5));
  if(k===1114&&allFront(other)){const x=yield* pick(o,c,units(other).filter(x=>meta(x).level<=1),{kind:'enemy'});if(x)returnHand(other,x)}
  if(k===1115){const x=b(o).takeTop(1)[0];if(x){log(o,x);if(isUnit(x)&&meta(x).level<=2&&shares(c,x)){summon(o,x,active);yield* flush()}}}
  const channel=b(o).channel;if(id(channel)===1122&&meta(c).level>=5&&tag(c,'ゲーマー')&&once(channel,'entry')){const x=b(o).takeTop(1)[0];if(x){log(o,x);if(isUnit(x)&&(name(x,'笹木咲')||name(x,'椎名唯華'))&&(yield* yes(o,channel,'로그에 놓인 라이버를 패에 넣습니다.')))b(o).hand.append(x)}}
 }
 function* event(o,c){const k=id(c),other=enemy(o);
  if(k===1027)yield* freezeOther(o,c,rested);
  if(k===1028&&b(o).log.children.length>=20){const xs=yield* ask(o,c,logUnits(o,x=>name(x,'でびでび・でびる')||name(x,'鷹宮リオン')),{kind:'sumRevive',min:0,max:2,optional:true,valid:xs=>new Set(xs.map(x=>meta(x).name)).size===xs.length&&xs.reduce((n,x)=>n+meta(x).level,0)<=4,message:'데비루와 리온을 이름별 최대 1장, 레벨 합계 4 이하로 선택하세요.'});for(const x of xs){summon(o,x,active);yield* flush()}}
  if(k===1053){const x=yield* pick(o,c,units(other),{kind:'enemy'});if(x){modify(x,-2000,active);callBans.set(x,active);attackBans.set(x,active);blockBans.set(x,active)}}
  if(k===1054){const all=[...units(o),...units(other)];const first=yield* pick(o,c,all,{kind:'battlePair'});if(first){const second=yield* pick(o,c,all.filter(x=>x!==first&&power(x)!==power(first)),{kind:'battlePair'});if(second){const loser=power(first)<power(second)?first:second;log(loser.dataset.owner,loser,{effectOwner:o})}}}
  if(k===1055){b(o).shuffle?.();const x=b(o).takeTop(1)[0];if(x){log(o,x);if(isUnit(x)&&name(x,'椎名唯華')){summon(o,x,active);yield* flush()}else if(meta(x)?.type==='이벤트'&&tag(x,'ゲーマー')){played(o,x);yield* flush()}}}
  if(k===1056)yield* searchTop(o,c,x=>isUnit(x)&&deckLevel(x)<=3&&tag(x,'勝負師'),{destination:'field',remaining:'either'});
  if(k===1057){yield* reveal(o,c);yield* revive(o,c,x=>meta(x).level<=2&&tag(x,'オカルト'))}
  if(k===1058){let x=yield* pick(o,c,units(other).filter(x=>power(x)<=6000),{kind:'enemy'});if(x)log(other,x,{effectOwner:o});if((yield* revealThree(o,c)).same){x=yield* pick(o,c,units(other).filter(x=>power(x)<=6000),{kind:'enemy'});if(x)log(other,x,{effectOwner:o})}}
  if(k===1059){const xs=yield* ask(o,c,units(other),{kind:'enemy',min:3,max:3});for(const x of xs)log(other,x,{effectOwner:o})}
  if(k===1086&&units(o).some(x=>name(x,'卯月コウ')||name(x,'魔界ノりりむ')))yield* searchTop(o,c,()=>true,{destination:'set'});
  if(k===1087){const x=yield* pick(o,c,units(o).filter(x=>tag(x,'学園')),{kind:'buff'});if(x)fullColors(x)}
  if(k===1088){const x=yield* pick(o,c,[...b(o).set.children].filter(x=>isUnit(x)&&meta(x).level<=5&&tag(x,'カーニバル')),{optional:true});if(x){summon(o,x,active);yield* flush()}yield* reveal(other,c,o)}
  if(k===1117)yield* drawCycle(o,c,3);
 }
 const mainIds=new Set([1001,1031,1052,1061,1062,1090,1092,1119,1120]);
 function canMain(o,c){if(!mainIds.has(id(c))||c.dataset.owner!==o||!(c===b(o).channel||c.parentElement===b(o).stage||c.parentElement===b(o).field))return false;const k=id(c);if(k===1001)return units(o).some(x=>!rested(x)&&!name(x,'剣持刀也')&&tag(x,'弾丸'))&&units(o).some(x=>name(x,'剣持刀也'));if(k===1061)return b(o).hand.children.length>0;if(k===1062)return b(o).set.children.length>0;if(k===1092)return units(o).some(x=>name(x,'夜見れな'));return true}
 function* main(o,c){const k=id(c);
  if(k===1001){const cost=yield* pick(o,c,units(o).filter(x=>!rested(x)&&!name(x,'剣持刀也')&&tag(x,'弾丸')),{kind:'costRest'});if(!cost)return;const amount=power(cost);cost.classList.add('rested');const target=yield* pick(o,c,units(o).filter(x=>name(x,'剣持刀也')),{kind:'buff'});if(target)modify(target,amount,active);yield* reveal(enemy(o),c,o)}
  if(k===1031){const x=yield* pick(o,c,[...b(o).hand.children].filter(x=>id(x)===1060),{optional:true});if(x)stage(o,x)}
  if(k===1052&&(yield* revealThree(o,c)).same){const x=yield* pick(o,c,units(enemy(o)),{kind:'enemy'});if(x)blockBans.set(x,active)}
  if(k===1061&&(yield* discard(o,c)))yield* reveal(o,c);
  if(k===1062){const old=b(o).set.querySelector('img');if(old){returnHand(o,old);const x=yield* pick(o,c,[...b(o).hand.children],{kind:'setSwap'});if(x)set(o,x)}}
  if(k===1090){const under=stacks.get(c)||[];under.push(...b(o).takeTop(1));stacks.set(c,under);b(o).stage.dataset.underCount=String(under.length);if(under.length>=3){const all=[c,...under];for(const x of under)held.add(x);stacks.delete(c);yield* reorder(o,c,all);b(o).stage.dataset.underCount='0';yield* revive(o,c,x=>meta(x).level<=4&&name(x,'リゼ・ヘルエスタ'))}}
  if(k===1092){const cost=yield* pick(o,c,units(o).filter(x=>name(x,'夜見れな')),{kind:'returnLog'});if(cost){const level=meta(cost).level;a.bottom(o,[cost]);const x=b(o).takeTop(1)[0];if(x){log(o,x);if(isUnit(x)&&meta(x).level===level+1&&shares(cost,x)){summon(o,x,active);yield* flush()}}}}
  if(k===1119){yield* searchTop(o,c,x=>tag(x,'特異性'),{remaining:'top'});const x=yield* pick(o,c,[...b(o).hand.children],{kind:'top'});if(x)a.putTop(o,[x])}
  if(k===1120){a.drawCards(o,1);const x=yield* pick(o,c,[...b(o).hand.children],{kind:'top'});if(x)a.putTop(o,[x])}
 }
 function* trigger(o,c,color){const k=id(c),other=enemy(o);
  if(k===1001&&color==='V')yield* freezeOther(o,c,rested);
  if(k===1002&&color==='V')yield* deckSearch(o,c,x=>isUnit(x)&&name(x,'でびでび・でびる')&&meta(x).level<=1,'field');
  if(k===1031&&color==='B'&&(yield* revealThree(o,c)).same){const x=yield* pick(o,c,units(other).filter(x=>rested(x)&&power(x)<=8000),{kind:'enemy'});if(x)log(other,x,{effectOwner:o})}
  if(k===1032&&'ROB'.includes(color)||k===1122&&color==='R')yield* roulette(o,c);
  if(k===1061&&'RB'.includes(color)){const x=yield* pick(o,c,[...b(o).log.children].filter(x=>id(x)===1089),{optional:true});if(x)stage(o,x)}
  if(k===1062&&'BI'.includes(color)){const x=yield* pick(o,c,logUnits(o,x=>name(x,'リゼ・ヘルエスタ')&&[4,5].includes(meta(x).level)),{optional:true});if(x)set(o,x)}
  if(k===1091&&color==='V')yield* revive(o,c,x=>meta(x).level<=2&&tag(x,'特異性'),{rested:true});
  if(k===1092&&'YV'.includes(color)){const x=yield* pick(o,c,units(other),{kind:'enemy'});if(x)callBans.set(x,active)}
  if(k===1121&&color==='O'){const x=yield* pick(o,c,units(other).filter(x=>!colors(x).includes('O')),{kind:'enemy'});if(x){callBans.set(x,active);attackBans.set(x,active)}}
 }
 function* activated(o,c){const k=id(c);
  if(k===1016){const other=enemy(o),x=yield* pick(other,c,units(other).filter(x=>!rested(x)),{kind:'costRest'});if(x)x.classList.add('rested')}
  if(k===1046&&(yield* yes(o,c,'이 카드를 로그로 보내고 1장 드로우 후, 같은 태그의 Lv5 이하 라이버를 패에서 등장시킵니다.'))){log(o,c);a.drawCards(o,1);const x=yield* pick(o,c,[...b(o).hand.children].filter(x=>isUnit(x)&&meta(x).level<=5&&shares(c,x)),{optional:true});if(x){summon(o,x,active);yield* flush()}}
  if(k===1063)yield* searchTop(o,c,()=>true,{destination:'set'});
  if(k===1066)a.drawCards(o,1);
 }
 function* wentToLog(o,c,ctx){const k=id(c),other=enemy(o);
  if(k===1019&&ctx.fromField&&!ctx.battleActor&&ctx.reason==='effect'&&ctx.effectOwner===o){const x=yield* pick(o,c,units(other),{kind:'enemy'});if(x){x.classList.add('rested');frozen.set(x,other)}}
  if(!ctx.battleActor)return;
  if([1007,1067].includes(k)&&ctx.battleActor!==o&&logUnits(o,x=>tag(x,k===1007?'弾丸':'学園')).length>=4)yield* reveal(o,c);
  if(k===1035)yield* cast(o,c,x=>meta(x).level<=3&&tag(x,'ゲーマー'));
  if(k===1095&&ctx.battleActor!==o&&ctx.winner&&field(ctx.winner)&&(yield* yes(o,c,'배틀에서 승리한 상대 라이버를 패로 되돌립니다.')))returnHand(other,ctx.winner);
  const st=b(o).stage.querySelector('img');
  if(ctx.battleActor!==o&&id(st)===1029&&name(c,'でびでび・でびる')){const under=stacks.get(st)||[];c.remove();under.push(c);stacks.set(st,under);b(o).stage.dataset.underCount=String(under.length);if(under.length>=3){log(o,st);yield* revive(o,st,x=>meta(x).level<=3&&name(x,'でびでび・でびる'),{rested:true})}}
  if(ctx.battleActor!==o&&id(st)===1089&&tag(c,'学園')&&(yield* yes(o,st,'스테이지를 로그로 보내고 퇴장한 라이버를 레스트로 다시 등장시킵니다.'))){log(o,st);if(c.parentElement===b(o).log){summon(o,c,active,{rested:true});yield* flush()}}
 }
 function* won(o,c){const k=id(c);
  if(k===1008)yield* changeActive(o,c,x=>!name(x,'剣持刀也')&&tag(x,'弾丸'));
  for(const ally of [...units(o)]){if(ally===c||!tag(c,'弾丸'))continue;
   if(id(ally)===1021&&b(o).hand.children.length&&(yield* yes(o,ally,'이 카드와 패 1장을 로그로 보내고 Lv4 이하 켄모치 토우야를 등장시킵니다.'))){const cost=yield* discard(o,ally);if(cost){log(o,ally,{reason:'effect'});yield* revive(o,ally,x=>meta(x).level<=4&&name(x,'剣持刀也'))}}
   if(id(ally)===1023&&once(ally,'win'))yield* reveal(o,ally);
  }
  const stage=b(o).stage.querySelector('img');if(id(stage)===1030&&tag(c,'弾丸')&&hidden(enemy(o)).length&&once(stage,'win')){a.special(o,c,{hiddenOnly:true});yield* flush()}
 }
 function* callSuccess(o,c){const k=id(c);
  if(k===1045&&(yield* yes(o,c,'이 카드를 로그로 보내고 같은 태그를 가진 Lv5 이하 라이버를 액티브로 합니다.'))){log(o,c);yield* changeActive(o,c,x=>meta(x).level<=5&&shares(c,x))}
  if(k===1068&&once(c,'success'))yield* changeActive(o,c,x=>!name(x,'篠宮ゆの')&&tag(x,'学園'));
  if(k===1072&&once(c,'success'))yield* reveal(o,c,enemy(o),active,2);
  if(k===1075&&once(c,'success'))yield* revive(o,c,x=>meta(x).level===0&&tag(x,'学園'));
  if(k===1078&&once(c,'success'))yield* cast(o,c,x=>id(x)===1087);
  if([1097,1103,1107].includes(k)&&(yield* yes(o,c,'이 카드를 패로 되돌리고 덱 위 3장에서 Lv4 이하 #특이성 라이버를 레스트로 등장시킵니다.'))){returnHand(o,c);yield* searchTop(o,c,x=>isUnit(x)&&deckLevel(x)<=4&&tag(x,'特異性'),{destination:'field',rested:true})}
 }
 function* end(o){for(const c of [...units(o)]){
  if(!field(c))continue;
  if([1065,1081].includes(id(c))&&rested(c))yield* changeActive(o,c,x=>meta(x).level<=1&&name(x,id(c)===1065?'魔界ノりりむ':'卯月コウ'));
  if(id(c)===1083&&rested(c))yield* searchTop(o,c,()=>true,{destination:'set'});
 }const channel=b(o).channel;if(id(channel)===1121){const x=yield* pick(o,channel,units(o).filter(x=>tag(x,'Brown')),{kind:'sacrifice',optional:true});if(x){const lv=meta(x).level;log(o,x,{reason:'effect'});const fresh=yield* pick(o,channel,[...b(o).hand.children].filter(x=>isUnit(x)&&tag(x,'Brown')&&meta(x).level===lv+1),{optional:true});if(fresh){summon(o,fresh,active,{rested:true});yield* flush()}}}}
 function* mainStart(o){const st=b(o).stage.querySelector('img');if(id(st)===1060&&(yield* yes(o,st,'스테이지를 로그로 보내고 덱 위 3장의 레벨을 비교합니다.'))){log(o,st);if((yield* revealThree(o,st)).same){const x=yield* pick(o,st,[...b(o).hand.children,...b(o).set.children].filter(x=>isUnit(x)&&meta(x).level===5&&tag(x,'勝負師')),{optional:true});if(x){summon(o,x,active,{rested:true});yield* flush()}}}}
 function beforeAction(kind,o,c,other,target,after){const channel=b(other).channel,own=b(o).channel;const applies=kind==='color'&&(id(channel)===1002||units(other).some(x=>id(x)===1085&&rested(x))||id(own)===1091&&meta(c).level===2&&tag(c,'特異性'))||kind==='battle'&&(id(target)===1015||units(other).some(x=>id(x)===1013));if(!applies){after({cancelled:false,committed:false});return}let cancelled=false;run(function*(){
  if(kind==='color'){
   if(id(own)===1091&&meta(c).level===2&&tag(c,'特異性')&&once(own,'call'))yield* reveal(o,own);
   if(id(channel)===1002&&once(channel,'enemy-call')){const cost=yield* pick(other,channel,units(other).filter(x=>rested(x)&&name(x,'でびでび・でびる')),{kind:'callCancel',optional:true});if(cost){log(other,cost,{reason:'effect'});cancelled=true}}
   if(!cancelled)for(const r of units(other).filter(x=>id(x)===1085&&rested(x)))if(once(r,'enemy-call',false)&&hidden(other).length&&(yield* yes(other,r,'자신의 뒷면 컬러를 상대가 공개하게 하고 컬러 콜을 중지합니다.'))){once(r,'enemy-call');yield* reveal(o,r,other);cancelled=true;break}
  }else{
   if(id(target)===1015&&once(target,'attacked')){const cost=yield* pick(other,target,units(other).filter(x=>x!==target),{kind:'callCancel',optional:true});if(cost){log(other,cost,{reason:'effect'});cancelled=true}}
   if(!cancelled)for(const ally of units(other).filter(x=>id(x)===1013&&!name(target,'鷹宮リオン')))if(once(ally,'attacked'))battleBuffs.set(target,(battleBuffs.get(target)||0)+1000);
  }
 },()=>after({cancelled,committed:true}));}
 function defeat(o,c,winner,actor,after){if(id(c)!==1108||!once(c,'defeat')){after(false);return}let prevented=false;run(function*(){const cost=yield* discard(o,c,x=>tag(x,'特異性'));prevented=!!cost},()=>after(prevented))}
 function colors(c){return colorBuffs.get(c)?.colors||meta(c)?.colors||[]}
 return {support,run,mainIds,colors,activeOwner:()=>active,setActive:o=>{active=o},entered:(o,c)=>run(()=>entry(o,c)),played:(o,c)=>run(()=>event(o,c)),activated:(o,c)=>run(()=>activated(o,c)),canMain,main:(o,c)=>run(()=>main(o,c)),trigger:(o,c,color)=>run(()=>trigger(o,c,color)),wentToLog:(o,c,ctx)=>run(()=>wentToLog(o,c,ctx)),won:(o,c)=>run(()=>won(o,c)),callSuccess:(o,c)=>run(()=>callSuccess(o,c)),mainStart:o=>run(()=>mainStart(o)),beforeAction,defeat,
  end:(o,after)=>run(()=>end(o),()=>{for(const m of [colorBuffs,attackBans,blockBans,immune])for(const [c,v]of m)if(v===o||v?.until===o)m.delete(c);after?.()}),
  canAttack:c=>!attackBans.has(c),canBlock:c=>!blockBans.has(c),protected:(o,c,effectOwner)=>field(c)&&immune.has(c)&&effectOwner!==o,
  powerBonus:c=>{if(!field(c))return 0;const o=c.dataset.owner;let n=battleBuffs.get(c)||0;if(id(c)===1101&&units(o).some(x=>meta(x).level>=3&&tag(x,'特異性')))n+=2000;for(const x of units(o)){if(x===c)continue;if(id(x)===1100&&active===o)n+=1000;if(id(x)===1106&&rested(x)&&active!==o&&!name(c,'獅子堂あかり')&&tag(c,'特異性'))n+=1000}return n},
  clearBattle:()=>battleBuffs.clear(),left:c=>{for(const m of [colorBuffs,attackBans,blockBans,immune,battleBuffs])m.delete(c)},reset:o=>{for(const m of [used,colorBuffs,attackBans,blockBans,immune,battleBuffs])for(const c of m.keys())if(c.dataset.owner===o)m.delete(c)},deckLevel,
  costValue:(c,playedCard)=>id(c)===1041&&field(c)&&meta(playedCard)?.type==='이벤트'&&shares(c,playedCard)?2:1};
}

if(typeof module!=="undefined"&&module.exports){module.exports=createBP01Effects;module.exports.supported=BP01ComplexIds}
