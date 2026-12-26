(function(root){
 const classOf=c=>c?.class||null;
 const limits=root.NijiRules?.deck||Object.freeze({mainCount:50,maxCopies:4,maxIrisOne:1});
 function compatible(card,channel){
  if(!card||!channel||card.type==='채널'||!classOf(card)?.split(' ').some(x=>classOf(channel)?.split(' ').includes(x)))return false;
  const text=card.restriction||'';if(!text||text==='―')return true;
  if(text.includes('同じ')||text.includes('동일'))return (card.tags||[]).some(t=>channel.tags?.includes(t));
  const named=text.match(/限定：「([^」]+)」/);if(named)return channel.japaneseName===named[1]||channel.name===named[1];
  const tag=text.match(/限定：#([^（\s]+)/);return !tag||channel.tags?.includes(tag[1]);
 }
 function validate(deck,info){
  const errors=[],channel=info[deck?.channel];
  if(!channel||channel.type!=='채널')errors.push('채널 1장을 선택하세요.');
  if(!Array.isArray(deck?.entries)||deck.entries.length>200)return {valid:false,errors:['잘못된 덱 파일입니다.'],total:0,manual:0};
  const allowed=(classOf(channel)||'').split(' '),seen=new Set();let total=0,iris=0,manual=channel?.effectSupport==='manual'?1:0;
  for(const entry of deck.entries){const c=info[entry.id];if(!Number.isSafeInteger(entry.id)||seen.has(entry.id)){errors.push('중복되거나 잘못된 카드 번호입니다.');continue}seen.add(entry.id);
   if(!Number.isInteger(entry.count)||entry.count<0||entry.count>limits.maxCopies){errors.push(`각 카드는 0~${limits.maxCopies}장까지 넣을 수 있습니다.`);continue}total+=entry.count;if(!entry.count)continue;
   if(!c||c.type==='채널'){errors.push('메인 덱에는 라이버·이벤트·스테이지만 넣을 수 있습니다.');continue}
   if(channel&&classOf(c)&&!classOf(c).split(' ').some(x=>allowed.includes(x)))errors.push(`${c.name}: 채널과 클래스가 다릅니다.`);
   else if(channel&&!compatible(c,channel))errors.push(`${c.name}: 채널의 한정 조건을 만족하지 않습니다.`);
   if(c.irisOne)iris+=entry.count;if(c.effectSupport==='manual')manual+=entry.count;
  }
  if(total!==limits.mainCount)errors.push(`메인 덱은 ${limits.mainCount}장이어야 합니다. (현재 ${total}장)`);if(iris>limits.maxIrisOne)errors.push(`IRIS ONE은 덱 전체에서 최대 ${limits.maxIrisOne}장입니다.`);
  return {valid:errors.length===0,errors:[...new Set(errors)],total,iris,manual};
 }
 function normalize(deck,info){const result=validate(deck,info);if(!result.valid)throw Error(result.errors.join('\n'));return {name:String(deck.name||'나의 덱').trim().slice(0,50)||'나의 덱',channel:deck.channel,entries:deck.entries.filter(e=>e.count>0).map(e=>({id:e.id,count:e.count})).sort((a,b)=>a.id-b.id)}}
 const api=Object.freeze({validate,normalize,compatible});if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.DeckBuilderCore=api;
})(globalThis);
