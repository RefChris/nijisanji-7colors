const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const root='output/starter-optimization',r=JSON.parse(fs.readFileSync(root+'/validated.json','utf8'));
assert.ok(r.finishedAt,'final assessment must be complete');
const ctx=vm.createContext({});for(const f of ['sasaki-cards.js','mito-cards.js','card-info.js'])vm.runInContext(fs.readFileSync(f,'utf8'),ctx);const info=vm.runInContext('CardInfo',ctx);
const names={kuzuha:'쿠즈하 스타터',mito:'츠키노 미토 덱',sasaki:'사사키 사쿠 덱'},channels={kuzuha:1,mito:101,sasaki:201},keys=Object.keys(names);
for(const k of keys){const c=r.selected[k];assert.equal(c.length,15);assert.equal(c.reduce((a,b)=>a+b,0),50);assert.ok(c.every(n=>Number.isInteger(n)&&n>=0&&n<=4))}
const entries=k=>r.ids[k].map((id,i)=>({id,count:r.selected[k][i]}));
const source=`// 50-card starter configurations selected by seeded simulation. Original lists are
// preserved in output/starter-optimization/baseline.json and deck-list.original.js.
(function(root){
 const freeze=xs=>Object.freeze(xs.map(Object.freeze));
 const entries=freeze(${JSON.stringify(entries('kuzuha'))});
 const mitoEntries=freeze(${JSON.stringify(entries('mito'))});
 const sasakiEntries=freeze(${JSON.stringify(entries('sasaki'))});
 const decks=Object.freeze({kuzuha:Object.freeze({key:'kuzuha',name:'쿠즈하 스타터',channel:1,entries}),mito:Object.freeze({key:'mito',name:'츠키노 미토 덱',channel:101,entries:mitoEntries}),sasaki:Object.freeze({key:'sasaki',name:'사사키 사쿠 덱',channel:201,entries:sasakiEntries})});
 const series=id=>id>=200?'03':id>=100?'01':'02';
 const cardCode=id=>\`NJ-SD\${series(id)}-\${String(id>=200?id-200:id>=100?id-100:id).padStart(3,'0')}\`;
 const imagePath=id=>\`output/cards/NJ-SD\${series(id)}/\${cardCode(id)}.png\`;
 const deck=Object.freeze({decks,cardCode,imagePath,getDeck:key=>decks[key]||null,entries,total:entries.reduce((n,e)=>n+e.count,0),optimization:Object.freeze({mainCount:50,maxCopies:4,simulationGames:${r.totalGames}}),createDeck:(key='kuzuha')=>(decks[key]||decks.kuzuha).entries.flatMap(e=>Array(e.count).fill(e.id))});
 if(typeof module!=='undefined'&&module.exports)module.exports=deck;else root.GameDeck=deck;
})(globalThis);
`;
fs.writeFileSync('deck-list.js',source);
let html=fs.readFileSync('index.html','utf8').replaceAll('v=advisor-1','v=optimized-1').replace('메인 덱 수량은 연습 구성입니다.','메인 덱 수량은 시뮬레이션으로 선정한 개선 구성입니다.').replace('50장 연습 덱 · 카드 효과 자동 처리','50장 시뮬레이션 개선 덱 · 카드 효과 자동 처리');
if(!html.includes('href="docs/starter-optimization-ko.md"'))html=html.replace('<a href="docs/deck-list-ko.txt" download>','<a href="docs/starter-optimization-ko.md" download>덱 개선 결과·승률 보기 ↗</a><br><a href="docs/deck-list-ko.txt" download>');
fs.writeFileSync('index.html',html);
const registry=require('../deck-list.js');
const rounded=x=>(Math.round(x*10+1e-8)/10).toFixed(1),pct=x=>rounded(x*100)+'%',signed=x=>(x>=0?'+':'')+rounded(x);
let doc='# 스타터 덱 시뮬레이션 개선 결과\n\n현재 게임 규칙과 같은 AI를 양쪽에 사용했다. 모든 대전은 선후공을 교대했다. 채널과 컬러는 고정, 메인 50장, 같은 번호 최대 4장, 각 스타터에 등록된 15종 안에서만 구성했다. 멀리건은 사용하지 않았다.\n\n';
doc+=`총 ${r.totalGames.toLocaleString('en-US')}판. 3차례 후보 탐색 뒤 선정용 검증을 거쳤으며, 마지막 비교는 탐색·선정에 쓰지 않은 시드로 진행했다. 전역 최적해를 증명한 것이 아니라 탐색한 후보 중 선택한 구성이다. 원본 구성과 시뮬레이션 원자료는 보존했다.\n\n`;
doc+='최대 4장 조건에서 가능한 수량 조합은 스타터마다 1,786,941개다. 전체를 전수 조사하지 않았으며, 여러 단계로 표본을 늘리는 후보 선별과 3차례 상호 대응 탐색을 사용했다. 미토·사사키는 이전 유력 후보를 더 큰 표본으로 재비교한 뒤 기존 선정 후보를 유지했다.\n\n';
doc+='## 같은 기존 상대 덱에 대한 최종 비교\n\n다른 두 스타터의 **기존 구성**을 동일 비중으로 상대했다. 각 버전 2,000판(상대별 선공 500판·후공 500판).\n\n|덱|기존 구성|개선 구성|변화|변화의 95% 구간|\n|---|---:|---:|---:|---:|\n';
for(const k of keys){const a=r.assessment.find(x=>x.key===k&&x.version==='original'),b=r.assessment.find(x=>x.key===k&&x.version==='improved');doc+=`|${names[k]}|${pct(a.rate)}|${pct(b.rate)}|${signed(b.gainPP)}%p|${b.gainCI95PP.map(signed).join(' ~ ')}%p|\n`}
const matrix=Object.fromEntries(keys.map(k=>[k,{}]));for(const m of r.matrix){matrix[m.a][m.b]=m.rateA;matrix[m.b][m.a]=1-m.rateA}
doc+='\n개선 덱 대 같은 스타터의 기존 덱(각 1,000판): '+r.selfUpgrade.map(x=>`${names[x.key]} ${pct(x.rate)}`).join(' / ')+'.\n';
doc+='\n## 개선 구성끼리의 상성\n\n각 조합 1,000판. 행 덱의 승률이며, 대각선은 생략했다. 서로의 승패를 나누는 경기이므로 세 덱이 동시에 모두 50%를 넘을 수는 없다.\n\n|내 덱 / 상대|쿠즈하|미토|사사키|\n|---|---:|---:|---:|\n';for(const k of keys)doc+=`|${names[k]}|${keys.map(e=>e===k?'—':pct(matrix[k][e])).join('|')}|\n`;
let csv='deck,card_code,name,type,level,original_count,optimized_count,delta\n';
for(const k of keys){doc+=`\n## ${names[k]} · 50장\n\n|카드 번호|카드명|레벨|기존|개선|\n|---|---|---:|---:|---:|\n`;let plain=`${names[k]} · 시뮬레이션 개선 구성\n\n채널 ${registry.cardCode(channels[k])} 1장과 컬러 7장은 별도입니다.\n메인 덱 50장 / 카드별 최대 4장 / 기존 스타터 카드풀 안에서 탐색.\n\n`;
 for(let i=0;i<15;i++){const id=r.ids[k][i],m=info[id],code=registry.cardCode(id),before=r.base[k][i],after=r.selected[k][i];doc+=`|${code}|${m.name}|${m.level}|${before}|${after}|\n`;plain+=`${code} · ${m.name} (${m.type}) · Lv.${m.level} · ${after}장\n`;csv+=[k,code,m.name,m.type,m.level,before,after,after-before].join(',')+'\n'}
 plain+='\n총 50장. 현재 AI와 구현된 규칙에서의 탐색 결과이며 이론상 전역 최적해나 공식 덱 구성을 뜻하지 않습니다.\n';fs.writeFileSync(`docs/${k}-optimized-deck-ko.txt`,plain);
 const folder='output/cards/NJ-SD'+(k==='kuzuha'?'02':k==='mito'?'01':'03'),manifest=folder+'/manifest.json';if(fs.existsSync(manifest)){const m=JSON.parse(fs.readFileSync(manifest,'utf8'));m.composition='시뮬레이션 개선 구성 · 메인 50장 · 카드별 최대 4장';for(const c of m.cards||[]){const n=r.ids[k].indexOf(c.id);if(n>=0)c.count=r.selected[k][n]}fs.writeFileSync(manifest,JSON.stringify(m,null,2))}
}
doc+='\n## 범위와 검증\n\n- 기존 구성과 개선 구성을 같은 상대·같은 셔플 시드·같은 선후공으로 비교했다. 95% 구간은 같은 시드의 교대 대전을 묶어 5,000회 재표집했다.\n- 현재 AI의 덱 활용 능력과 미구현 제한의 영향이 포함된다. 특히 [한정: 동일]은 기존 구현처럼 표기만 보존되어 있다. 공식 규칙 전체를 검증한 결과나 사람 간 대전 승률은 아니다.\n- 덱 수량만 변경했다. 게임 규칙, 카드 효과와 AI 평가식은 탐색을 위해 변경하지 않았다.\n- 새 구성을 사용하려면 게임을 새로고침한 뒤 새 대전을 시작한다. 진행 중인 대전에는 적용하지 않는다.\n- 원본: [baseline.json](../output/starter-optimization/baseline.json), [탐색 기록](../output/starter-optimization/search.json), [최종 검증 원자료](../output/starter-optimization/validated.json).\n';
fs.writeFileSync('docs/starter-optimization-ko.md',doc);fs.writeFileSync(root+'/deck-counts.csv','\ufeff'+csv);
fs.writeFileSync('docs/deck-list-ko.txt',fs.readFileSync('docs/kuzuha-optimized-deck-ko.txt','utf8'));
for(const file of ['docs/turn-order-winrates-ko.md','docs/deck-matchups-ko.md'])if(fs.existsSync(file)){const s=fs.readFileSync(file,'utf8');const note='> 이 문서는 개선 전 기존 구성의 기록입니다. 최신 구성은 [스타터 개선 결과](starter-optimization-ko.md)를 확인하세요.\n\n';if(!s.includes('개선 전 기존 구성'))fs.writeFileSync(file,note+s)}
console.log(JSON.stringify({applied:r.selected,totalGames:r.totalGames,report:'docs/starter-optimization-ko.md'}));
