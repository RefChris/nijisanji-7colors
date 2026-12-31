(()=>{
  document.cookie='niji7_profile_v1=; Path=/; Max-Age=0; SameSite=Lax';localStorage.removeItem('niji7_owned_decks_v1');
  const $=id=>document.getElementById(id),escape=value=>String(value).replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
  const readOwned=()=>CustomDecks.list().map(record=>record.key);
  const render=()=>{
    const keys=readOwned(),list=$('owned-decks');list.replaceChildren();$('owned-count').textContent=String(keys.length);$('owned-empty').hidden=keys.length>0;
    $('saved-deck-hint').textContent=keys.length?'덱 구성 화면에서 저장한 덱이 여기에 자동으로 표시됩니다.':'덱 구성 화면에서 덱을 저장하면 여기에 자동으로 표시됩니다.';
    for(const key of keys){const deck=GameDeck.getDeck(key);if(!deck)continue;const total=deck.entries.reduce((sum,row)=>sum+row.count,0),item=document.createElement('article');item.className='owned-card';item.innerHTML=`<img src="${GameDeck.imagePath(deck.channel)}" alt=""><div><h3>${escape(deck.name)}</h3><p>${escape(CardInfo[deck.channel]?.name||'채널')} · 메인 덱 ${total}장</p></div><div class="owned-actions"><a href="lobby.html?deck=${encodeURIComponent(deck.key)}">AI 대전</a><a href="cards.html?deck=${encodeURIComponent(deck.key)}#builder">덱 구성에서 열기</a><button type="button" class="remove-deck" data-key="${escape(deck.key)}">저장 덱 삭제</button></div>`;list.append(item)}
  };
  $('owned-decks').addEventListener('click',event=>{const button=event.target.closest('.remove-deck');if(!button)return;CustomDecks.remove(button.dataset.key);render()});
  render();
})();
