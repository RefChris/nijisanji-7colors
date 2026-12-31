(()=>{
  const OWNED='niji7_owned_decks_v1';
  document.cookie='niji7_profile_v1=; Path=/; Max-Age=0; SameSite=Lax';
  const $=id=>document.getElementById(id),escape=value=>String(value).replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
  const readOwned=()=>{try{const value=JSON.parse(localStorage.getItem(OWNED)||'[]');return Array.isArray(value)?[...new Set(value.filter(key=>typeof key==='string'))]:[]}catch{return []}};
  const writeOwned=keys=>localStorage.setItem(OWNED,JSON.stringify([...new Set(keys)]));
  const savedDecks=()=>CustomDecks.list().map(record=>GameDeck.getDeck(record.key)).filter(Boolean).sort((a,b)=>a.name.localeCompare(b.name,'ko'));
  const picker=$('deck-picker');
  const render=()=>{
    const keys=readOwned(),available=savedDecks(),owned=new Set(keys),list=$('owned-decks');list.replaceChildren();$('owned-count').textContent=String(keys.length);$('owned-empty').hidden=keys.length>0;
    picker.replaceChildren(new Option('저장한 덱을 선택하세요',''));
    for(const deck of available)if(!owned.has(deck.key))picker.add(new Option(deck.name,deck.key));
    $('owned-form').hidden=picker.options.length<2;
    $('saved-deck-hint').textContent=available.length?'추가 목록에는 직접 저장한 덱만 표시됩니다.':'덱 구성에서 덱을 저장하면 여기에서 보유 목록에 추가할 수 있습니다.';
    for(const key of keys){const deck=GameDeck.getDeck(key);if(!deck)continue;const total=deck.entries.reduce((sum,row)=>sum+row.count,0),item=document.createElement('article');item.className='owned-card';item.innerHTML=`<img src="${GameDeck.imagePath(deck.channel)}" alt=""><div><h3>${escape(deck.name)}</h3><p>${escape(CardInfo[deck.channel]?.name||'채널')} · 메인 덱 ${total}장</p></div><div class="owned-actions"><a href="lobby.html?deck=${encodeURIComponent(deck.key)}">AI 대전</a><a href="cards.html?deck=${encodeURIComponent(deck.key)}#builder">덱 구성에서 열기</a><button type="button" class="remove-deck" data-key="${escape(deck.key)}">보유 해제</button></div>`;list.append(item)}
  };
  $('owned-form').addEventListener('submit',event=>{event.preventDefault();const key=picker.value;if(!key)return;writeOwned([...readOwned(),key]);$('owned-status').textContent='보유 덱에 추가했습니다.';render()});
  $('owned-decks').addEventListener('click',event=>{const button=event.target.closest('.remove-deck');if(!button)return;writeOwned(readOwned().filter(key=>key!==button.dataset.key));$('owned-status').textContent='보유 목록에서 뺐습니다.';render()});
  render();
})();
