// Shared deck choices for the builder, AI lobby and online lobby.
(function(root){
  const tiers=Object.freeze(['meta-1002','meta-101','meta-1121','meta-201']);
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
    add('S 티어 추천',tiers);add('스타터',starters);
    const rest=Object.values(registry.decks).filter(d=>!tiers.includes(d.key)&&!starters.includes(d.key));
    add('저장한 덱',rest.filter(d=>d.custom).map(d=>d.key));
    add('기타 최적화 덱',rest.filter(d=>!d.custom&&(all||d.key===selected)).map(d=>d.key));
    if(selected&&registry.getDeck(selected))select.value=selected;
    else select.value=tiers[0];
  }
  const api=Object.freeze({tiers,starters,fill});
  if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.NijiDeckOptions=api;
})(globalThis);
