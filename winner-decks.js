(()=>{
  const root=document.querySelector('#winner-list'),status=document.querySelector('#winner-status');
  const winners=['winner-sasaki-20261226','winner-mito-20261227','winner-ishigami-20261226','winner-rize-20261227','winner-mito-20261227-cardbox','winner-rize-20261226-amagasaki'];
  const escape=value=>String(value).replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
  const cardName=id=>CardInfo[id]?.name||GameDeck.cardCode(id);
  for(const key of winners){
    const deck=GameDeck.getDeck(key);if(!deck)continue;
    const validation=DeckBuilderCore.validate(deck,CardInfo);
    const cardRows=deck.entries.map(entry=>`<div class="winner-entry"><img src="${GameDeck.imagePath(entry.id)}" alt=""><span>${escape(cardName(entry.id))}<small>${GameDeck.cardCode(entry.id)}</small></span><b class="winner-count">×${entry.count}</b></div>`).join('');
    const card=document.createElement('article');card.className='winner-card';
    card.innerHTML=`<div class="winner-top"><img src="${GameDeck.imagePath(deck.channel)}" alt=""><div><h2>${escape(deck.name)}</h2><p>${escape(deck.date)} · ${escape(deck.event)} · ${escape(deck.player)}</p><div class="winner-actions"><a href="./?deck=${encodeURIComponent(deck.key)}">이 덱으로 AI 대전</a><a href="${escape(deck.xUrl)}" target="_blank" rel="noopener">X 결과 포스트 ↗</a><a href="${escape(deck.sourceUrl)}" target="_blank" rel="noopener">덱리 원문 ↗</a></div></div><strong class="winner-record">${escape(deck.record)}</strong></div><div class="winner-cards">${cardRows}</div>`;
    root.append(card);
    if(!validation.valid)status.textContent=`${deck.name}: 덱 제약 확인 필요 · ${validation.errors.join(' ')}`;
  }
  if(!root.children.length)status.textContent='등록된 우승 덱을 불러오지 못했습니다.';
})();

