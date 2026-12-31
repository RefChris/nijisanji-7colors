(()=>{
  const root=document.querySelector('#winner-list'),status=document.querySelector('#winner-status');
  const winners=['winner-sasaki-20261226','winner-mito-20261227','winner-ishigami-20261226','winner-rize-20261227','winner-mito-20261227-cardbox','winner-rize-20261226-amagasaki'];
  const escape=value=>String(value).replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
  const cardName=id=>CardInfo[id]?.name||GameDeck.cardCode(id);
  const toDeckText=deck=>`${deck.name}\n채널: ${cardName(deck.channel)} (${GameDeck.cardCode(deck.channel)})\n${deck.entries.map(entry=>`${cardName(entry.id)} (${GameDeck.cardCode(entry.id)}) ×${entry.count}`).join('\n')}`;
  const copy=async(text,button,label)=>{const original=label;try{if(navigator.clipboard?.writeText)await navigator.clipboard.writeText(text);else{const field=document.createElement('textarea');field.value=text;field.style.position='fixed';field.style.opacity='0';document.body.append(field);field.select();if(!document.execCommand('copy'))throw Error('copy failed');field.remove()}button.textContent='복사 완료';status.textContent=`${label} 복사 완료`;setTimeout(()=>button.textContent=original,1600)}catch{status.textContent='복사하지 못했습니다. 브라우저의 클립보드 권한을 확인하세요.'}};
  for(const key of winners){
    const deck=GameDeck.getDeck(key);if(!deck)continue;
    const validation=DeckBuilderCore.validate(deck,CardInfo);
    const cardRows=deck.entries.map(entry=>`<div class="winner-entry"><img src="${GameDeck.imagePath(entry.id)}" alt=""><span>${escape(cardName(entry.id))}<small>${GameDeck.cardCode(entry.id)}</small></span><b class="winner-count">×${entry.count}</b></div>`).join('');
    const card=document.createElement('article');card.className='winner-card';
    card.innerHTML=`<div class="winner-top"><img src="${GameDeck.imagePath(deck.channel)}" alt=""><div class="winner-heading"><h2>${escape(deck.name)}</h2><p>${escape(deck.date)} · ${escape(deck.event)} · ${escape(deck.player)}</p><div class="winner-actions"><a href="./?deck=${encodeURIComponent(deck.key)}">이 덱으로 AI 대전</a><a href="${escape(deck.xUrl)}" target="_blank" rel="noopener">X 결과 포스트 ↗</a><button type="button" class="copy-deck-list">덱리스트 복사</button><button type="button" class="copy-deck-code">덱 코드 복사</button></div></div><strong class="winner-record">${escape(deck.record)}</strong></div><details class="winner-deck"><summary><span class="deck-toggle-label">덱리스트 보기</span><span class="deck-toggle-count">${deck.entries.reduce((sum,entry)=>sum+entry.count,0)}장</span></summary><div class="winner-cards">${cardRows}<p class="winner-source"><a href="${escape(deck.sourceUrl)}" target="_blank" rel="noopener">덱리 원문 ↗</a></p></div></details>`;
    card.querySelector('.copy-deck-list').addEventListener('click',event=>copy(toDeckText(deck),event.currentTarget,'덱리스트 복사'));
    card.querySelector('.copy-deck-code').addEventListener('click',event=>copy(DeckCode.encode(deck),event.currentTarget,'덱 코드 복사'));
    const details=card.querySelector('.winner-deck');details.addEventListener('toggle',()=>{details.querySelector('.deck-toggle-label').textContent=details.open?'덱리스트 접기':'덱리스트 보기'});
    root.append(card);
    if(!validation.valid)status.textContent=`${deck.name}: 덱 제약 확인 필요 · ${validation.errors.join(' ')}`;
  }
  if(!root.children.length)status.textContent='등록된 우승 덱을 불러오지 못했습니다.';
})();
