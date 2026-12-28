// Shared deck choices for the builder, AI lobby and online lobby.
(function(root){
  const winners=Object.freeze(['winner-sasaki-20261226','winner-mito-20261227']);
  const starters=Object.freeze(['kuzuha','mito','sasaki','kagami']);
  function fill(select,registry,{all=false,selected='',makeOption=(label,value)=>new Option(label,value)}={}){
    select.replaceChildren();
    const add=(label,keys)=>{
      const options=keys.map(k=>registry.getDeck(k)).filter(Boolean);
      if(!options.length)return;
      const group=select.ownerDocument.createElement('optgroup');group.label=label;
      for(const d of options)group.append(makeOption(d.name,d.key));
      select.append(group);
    };
    add('대회 우승 덱',winners);add('스타터',starters);
    const rest=Object.values(registry.decks).filter(d=>!winners.includes(d.key)&&!starters.includes(d.key));
    add('저장한 덱',rest.filter(d=>d.custom).map(d=>d.key));
    add('다른 등록 덱',rest.filter(d=>!d.custom&&(all||d.key===selected)).map(d=>d.key));
    if(selected&&registry.getDeck(selected))select.value=selected;
    else select.value=winners[0];
  }
  const api=Object.freeze({winners,starters,fill});
  if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.NijiDeckOptions=api;
})(globalThis);

