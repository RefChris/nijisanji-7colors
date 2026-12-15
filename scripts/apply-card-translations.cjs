const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const file='bp01-cards.js',translations=require('./card-effects-ko.json');
let source=fs.readFileSync(file,'utf8');
const ctx=vm.createContext({});vm.runInContext(source,ctx);
const cards=vm.runInContext('BP01CardInfo',ctx);
for(const [id,effect] of Object.entries(translations)){
  const card=cards[id];assert.ok(card,id);
  if(card.effect===effect)continue;
  assert.ok(/[\u3040-\u30ff\u4e00-\u9fff]/.test(card.effect),id+' has unexpected text');
  const before='"effect": '+JSON.stringify(card.effect),after='"effect": '+JSON.stringify(effect);
  const start=source.indexOf('"'+id+'": {'),next=source.indexOf('\n  "',start+1);
  assert.ok(start>=0,id);
  const end=next<0?source.length:next,section=source.slice(start,end);
  assert.equal(section.split(before).length,2,id+' must occur once');
  source=source.slice(0,start)+section.replace(before,after)+source.slice(end);
}
fs.writeFileSync(file,source);
console.log('Translated '+Object.keys(translations).length+' effects; original Japanese remains in effectOriginal.');
