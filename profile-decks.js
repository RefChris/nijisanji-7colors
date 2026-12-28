(()=>{
  const COOKIE='niji7_profile_v1',OWNED='niji7_owned_decks_v1';
  const $=id=>document.getElementById(id),escape=value=>String(value).replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
  const readProfile=()=>{const part=document.cookie.split('; ').find(x=>x.startsWith(COOKIE+'='));if(!part)return null;try{return JSON.parse(decodeURIComponent(part.slice(COOKIE.length+1)))}catch{return null}};
  const writeProfile=name=>{const value=encodeURIComponent(JSON.stringify({name:name.trim(),updatedAt:Date.now()}));document.cookie=`${COOKIE}=${value}; Path=/; Max-Age=31536000; SameSite=Lax${location.protocol==='https:'?'; Secure':''}`};
  const readOwned=()=>{try{const value=JSON.parse(localStorage.getItem(OWNED)||'[]');return Array.isArray(value)?[...new Set(value.filter(key=>typeof key==='string'))]:[]}catch{return []}};
  const writeOwned=keys=>localStorage.setItem(OWNED,JSON.stringify([...new Set(keys)]));
  const profile=readProfile();$('profile-name').value=profile?.name||'';$('profile-badge').textContent=profile?.name||'프로필 없음';
  $('profile-form').addEventListener('submit',event=>{event.preventDefault();const name=$('profile-name').value.trim();if(!name)return;writeProfile(name);$('profile-badge').textContent=name;$('profile-status').textContent='프로필을 이 브라우저 쿠키에 저장했습니다.'});
  const allDecks=()=>Object.values(GameDeck.decks).filter(deck=>deck&&deck.key).sort((a,b)=>a.name.localeCompare(b.name,'ko'));
  const picker=$('deck-picker');
  const fillPicker=()=>{const owned=new Set(readOwned());picker.replaceChildren(new Option('추가할 덱을 선택하세요',''));for(const deck of allDecks())if(!owned.has(deck.key))picker.add(new Option(deck.name,deck.key));$('owned-form').querySelector('button').disabled=picker.options.length<2};
  const render=()=>{const keys=readOwned(),list=$('owned-decks');list.replaceChildren();$('owned-count').textContent=String(keys.length);$('owned-empty').hidden=keys.length>0;for(const key of keys){const deck=GameDeck.getDeck(key);if(!deck)continue;const total=deck.entries.reduce((sum,row)=>sum+row.count,0),item=document.createElement('article');item.className='owned-card';item.innerHTML=`<img src="${GameDeck.imagePath(deck.channel)}" alt=""><div><h3>${escape(deck.name)}</h3><p>${escape(CardInfo[deck.channel]?.name||'채널')} · 메인 덱 ${total}장</p></div><div class="owned-actions"><a href="lobby.html?deck=${encodeURIComponent(deck.key)}">AI 대전</a><a href="cards.html?deck=${encodeURIComponent(deck.key)}#builder">덱 구성에서 열기</a><button type="button" class="remove-deck" data-key="${escape(deck.key)}">보유 해제</button></div>`;list.append(item)}fillPicker()};
  $('owned-form').addEventListener('submit',event=>{event.preventDefault();const key=picker.value;if(!key)return;writeOwned([...readOwned(),key]);$('owned-status').textContent='보유 덱에 추가했습니다.';render()});
  $('owned-decks').addEventListener('click',event=>{const button=event.target.closest('.remove-deck');if(!button)return;writeOwned(readOwned().filter(key=>key!==button.dataset.key));$('owned-status').textContent='보유 목록에서 뺐습니다.';render()});
  render();
})();

