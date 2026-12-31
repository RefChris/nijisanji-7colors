const fs=require('node:fs'),path=require('node:path');
require('./render-matching-page.cjs');
const root=path.resolve(__dirname,'..'),dest=path.join(root,'dist');
const html=fs.readFileSync(path.join(root,'index.html'),'utf8');
const files=new Set(['dark.css','theme-mode.js','docs/card-effects-verification-ko.md','docs/debiru-optimization-ko.md','docs/bp01-and-deck-builder-ko.md','docs/official-rulebook-audit-ko.md','index.html','cards.html','cards.css','cards.js','lobby.html','output/card-back.svg','vendor/peerjs-LICENSE.txt','docs/all-cards-ko.md','winner-decks.html','winner-decks.css','winner-decks.js','profile-decks.html','profile-decks.css','profile-decks.js','deck-code.js','api/winner-decks.json']);

for(const m of html.matchAll(/(?:src|href)="([^"?#]+)(?:\?[^"#]*)?"/g)){
  if(!m[1].startsWith('http')&&m[1]!== './')files.add(m[1]);
}
for(const letter of [...'ROYGBIV','back'])files.add(`output/color-cards/color-${letter}.png`);
for(let series=1;series<=4;series++)for(let n=1;n<=16;n++)files.add(`output/cards/NJ-SD0${series}/NJ-SD0${series}-${String(n).padStart(3,'0')}.png`);
for(const name of fs.readdirSync(path.join(root,'output/cards/NJ-BP01')))if(/\.jpg$/.test(name))files.add('output/cards/NJ-BP01/'+name);
for(const rel of files){
  const source=path.resolve(root,rel),target=path.resolve(dest,rel);
  if(!source.startsWith(root+path.sep)||!target.startsWith(dest+path.sep))throw Error('Invalid asset path');
  fs.mkdirSync(path.dirname(target),{recursive:true});fs.copyFileSync(source,target);
}
fs.writeFileSync(path.join(dest,'.nojekyll'),'');
console.log(`Pages build: ${files.size+1} files`);
module.exports={files:[...files]};
