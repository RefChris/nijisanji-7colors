// Browser-local deck storage. Remote deck lists are validated separately, never persisted.
(function(root){
 const key='niji7-custom-decks-v1';
 function list(){try{const value=JSON.parse(localStorage.getItem(key)||'[]');return Array.isArray(value)?value.slice(0,40):[]}catch{return []}}
 function save(record){const normalized=DeckBuilderCore.normalize(record,CardInfo),id=/^custom-[a-z0-9-]{1,70}$/.test(record.key)?record.key:'custom-'+crypto.randomUUID(),rows=list().filter(x=>x.key!==id);rows.push({key:id,...normalized});if(rows.length>40)throw Error('저장 덱은 최대 40개입니다.');localStorage.setItem(key,JSON.stringify(rows));GameDeck.registerDeck({key:id,...normalized});return id}
 function remove(id){localStorage.setItem(key,JSON.stringify(list().filter(x=>x.key!==id)));GameDeck.removeDeck(id)}
 for(const record of list())try{GameDeck.registerDeck({key:record.key,...DeckBuilderCore.normalize(record,CardInfo)})}catch{}
 root.CustomDecks=Object.freeze({list,save,remove});
})(globalThis);
