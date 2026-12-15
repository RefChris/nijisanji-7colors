const fs=require('node:fs'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const {runtime}=require('./bp01-simulation.cjs'),{validate}=require('../deck-builder-core.js');
const dir='output/all-channel-optimization',report=require('./final-channel-data.cjs').load();
const tier=JSON.parse(fs.readFileSync(dir+'/tier-final-matches.json','utf8')),r=runtime();
assert.ok(report.finishedAt&&tier.finishedAt);
const selected=report.channels.map(id=>({key:'meta-'+id,...report.search[id].selected,name:r.info[id].name+' · 최적화 덱'}));
assert.equal(crypto.createHash('sha256').update(JSON.stringify(report.channels.map(id=>report.search[id].selected))).digest('hex'),tier.fingerprint);
for(const d of selected)assert.ok(validate(d,r.info).valid,JSON.stringify(d));
const file='deck-list.js';let src=fs.readFileSync(file,'utf8');
const start=' /* BEGIN generated channel decks */',end=' /* END generated channel decks */';
const block=start+'\n const channelDecks='+JSON.stringify(selected)+';\n Object.assign(starters,Object.fromEntries(channelDecks.map(d=>[d.key,Object.freeze({...d,entries:freeze(d.entries)})])));\n'+end+'\n';
if(src.includes(start)){
  const a=src.indexOf(start),b=src.indexOf(end,a);assert.ok(b>a);
  src=src.slice(0,a)+block+src.slice(b+end.length).replace(/^\r?\n/,'');
}else{
  const marker=' const custom=Object.create(null)';assert.ok(src.includes(marker));src=src.replace(marker,block+marker);
}
fs.writeFileSync(file,src);
console.log('Registered '+selected.length+' optimized decks.');
