(()=>{
  const root=document.querySelector('#winner-list'),status=document.querySelector('#winner-status'),leaderFilter=document.querySelector('#winner-leader-filter');
  const winnerKeys=['winner-sasaki-20261226','winner-mito-20261227','winner-ishigami-20261226','winner-rize-20261227','winner-mito-20261227-cardbox','winner-rize-20261226-amagasaki'];
  const escape=value=>String(value).replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
  const cardName=id=>CardInfo[id]?.name||GameDeck.cardCode(id);
  const copy=async(text,button,label)=>{const original=label;try{if(navigator.clipboard?.writeText)await navigator.clipboard.writeText(text);else{const field=document.createElement('textarea');field.value=text;field.style.position='fixed';field.style.opacity='0';document.body.append(field);field.select();if(!document.execCommand('copy'))throw Error('copy failed');field.remove()}button.textContent='복사 완료';status.textContent=label+' 복사 완료';setTimeout(()=>button.textContent=original,1600)}catch{status.textContent='복사하지 못했습니다. 브라우저의 클립보드 권한을 확인하세요.'}};
  const signature=deck=>[deck.sourceUrl,deck.player,deck.channel,(deck.entries||[]).map(entry=>entry.id+'x'+entry.count).sort().join(',')].join('|');
  async function load(){
    const builtIn=winnerKeys.map(key=>GameDeck.getDeck(key)).filter(Boolean);
    let fromApi=[];
    try{const response=await fetch('api/winner-decks.json',{cache:'no-store'});if(response.ok){const payload=await response.json();fromApi=Array.isArray(payload.decks)?payload.decks:[]}}catch{}
    const seen=new Set(),decks=[...builtIn,...fromApi].filter(deck=>{if(!deck||!Array.isArray(deck.entries))return false;const id=signature(deck);if(seen.has(id))return false;seen.add(id);return true}).map((deck,index)=>({deck,index})).sort((a,b)=>{
      const dateA=Date.parse(a.deck.date)||0,dateB=Date.parse(b.deck.date)||0;
      return dateB-dateA||a.index-b.index;
    }).map(item=>item.deck);
    const leaders=new Map();
    for(const deck of decks){
      const leaderId=Number(deck.channel);
      leaders.set(leaderId,cardName(leaderId));
      const title=/^전승\s*·/.test(String(deck.name||''))?'전승 · '+cardName(leaderId):deck.name;
      const validation=DeckBuilderCore.validate(deck,CardInfo);
      const cardRows=deck.entries.map(entry=>'<div class="winner-entry"><img src="'+GameDeck.imagePath(entry.id)+'" alt=""><span>'+escape(cardName(entry.id))+'<small>'+GameDeck.cardCode(entry.id)+'</small></span><b class="winner-count">×'+entry.count+'</b></div>').join('');
      const code=DeckCode.encode(deck),builderHref='cards.html?deckcode='+encodeURIComponent(code)+'#builder';
      const portal=String(deck.key||'').startsWith('portal-');
      const primary=portal?'<a href="'+builderHref+'">덱 구성 열기</a>':'<a href="./?deck='+encodeURIComponent(deck.key)+'">이 덱으로 AI 대전</a>';
      const externalUrl=deck.xUrl||deck.sourceUrl;
      const externalLabel=deck.xUrl?'X 결과 포스트 ↗':'출처 페이지 ↗';
      const card=document.createElement('article');card.className='winner-card';
      card.innerHTML='<div class="winner-top"><img src="'+GameDeck.imagePath(deck.channel)+'" alt=""><div class="winner-heading"><h2>'+escape(title)+'</h2><p>'+escape(deck.date||'')+' · '+escape(deck.event||'')+' · '+escape(deck.player||'')+'</p><div class="winner-actions">'+primary+(externalUrl?'<a href="'+escape(externalUrl)+'" target="_blank" rel="noopener">'+externalLabel+'</a>':'')+'<button type="button" class="copy-deck-list">덱 구성으로 복사</button><button type="button" class="copy-deck-code">덱 코드 복사</button></div></div><strong class="winner-record">'+escape(deck.record||'')+'</strong></div><details class="winner-deck"><summary><span class="deck-toggle-label">덱리스트 보기</span><span class="deck-toggle-count">'+deck.entries.reduce((sum,entry)=>sum+entry.count,0)+'장</span></summary><div class="winner-cards">'+cardRows+'<p class="winner-source"><a href="'+escape(deck.sourceUrl||'')+'" target="_blank" rel="noopener">덱리 원문 ↗</a></p></div></details>';
      card.querySelector('.copy-deck-list').addEventListener('click',()=>{location.href=builderHref});
      card.querySelector('.copy-deck-code').addEventListener('click',event=>copy(code,event.currentTarget,'덱 코드'));
      const details=card.querySelector('.winner-deck');details.addEventListener('toggle',()=>{details.querySelector('.deck-toggle-label').textContent=details.open?'덱리스트 접기':'덱리스트 보기'});
      root.append(card);
      if(!validation.valid)status.textContent=deck.name+': 덱 제약 확인 필요 · '+validation.errors.join(' ');
    }
    [...leaders.entries()].sort((a,b)=>a[1].localeCompare(b[1],'ko')).forEach(([id,name])=>{const option=document.createElement('option');option.value=String(id);option.textContent=name;leaderFilter.append(option)});
    const updateFilter=()=>{
      const selected=leaderFilter.value;let visible=0;
      [...root.children].forEach(card=>{const matches=!selected||card.dataset.leader===selected;card.hidden=!matches;if(matches)visible++});
      status.textContent=selected?`${leaders.get(Number(selected))} 덱 ${visible}개 표시`:(fromApi.length?`우승 덱 ${visible}개 표시 · API 레코드 ${fromApi.length}개`:`우승 덱 ${visible}개 표시`);
    };
    [...root.children].forEach((card,index)=>{card.dataset.leader=String(Number(decks[index].channel))});
    leaderFilter.addEventListener('change',updateFilter);
    if(!root.children.length)status.textContent='등록된 우승 덱을 불러오지 못했습니다.';
    else updateFilter();
  }
  load().catch(()=>{status.textContent='우승 덱 API를 불러오지 못했습니다.'});
})();

