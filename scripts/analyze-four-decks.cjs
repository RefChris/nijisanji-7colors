const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),assert=require('node:assert/strict'),{Worker}=require('node:worker_threads');
const registry=require('../deck-list.js'),keys=['kuzuha','mito','sasaki','kagami'];
const names={kuzuha:'쿠즈하',mito:'츠키노 미토',sasaki:'사사키 사쿠',kagami:'카가미 하야토'};
const folder='output/four-deck-matchups';fs.mkdirSync(folder,{recursive:true});
const seeds=Array.from({length:250},(_,i)=>crypto.createHash('sha256').update('four-decks-20261030-v1/'+i).digest().readUInt32LE(0));
const counts=Object.fromEntries(keys.map(k=>[k,registry.getDeck(k).entries.map(e=>e.count)]));
for(const c of Object.values(counts)){assert.equal(c.reduce((a,b)=>a+b,0),50);assert.ok(c.every(n=>n>=0&&n<=4))}
const files=['rules.js','deck-list.js','card-effects.js','action-phase.js','ai-match.js','ai-strategy.js','card-info.js','kagami-cards.js','mito-cards.js','sasaki-cards.js','scripts/analyze-winrates.cjs','tests/helpers/effects-game.cjs'];
const hashes=Object.fromEntries(files.map(f=>[f,crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex')]));
const workers=Array.from({length:4},()=>new Worker(path.resolve('scripts/optimize-starters.cjs'))),free=[...workers],queue=[],active=new Map();let serial=0;
function pump(){while(free.length&&queue.length){const w=free.pop(),j=queue.shift();active.set(j.id,{...j,w});w.postMessage({...j.task,id:j.id})}}
for(const w of workers){w.on('message',r=>{const j=active.get(r.id);active.delete(r.id);free.push(w);r.error?j.reject(Error(r.error)):j.resolve(r.rows);pump()});w.on('error',e=>{for(const [id,j] of active)if(j.w===w){active.delete(id);j.reject(e)}})}
function submit(task){return new Promise((resolve,reject)=>{queue.push({id:++serial,task,resolve,reject});pump()})}
async function seat(a,b){const tasks=[];for(let i=0;i<seeds.length;i+=25)tasks.push(submit({key:a,counts:counts[a],bank:[{key:b,counts:counts[b]}],seeds:seeds.slice(i,i+25)}));return (await Promise.all(tasks)).flat()}
const report={startedAt:new Date().toISOString(),method:'Current registered decks, identical production AI, no mulligan; 250 fresh seeds per matchup, both starting orders and both board seats (1000 games). Unfinished games counted separately, never assigned a winner.',counts,hashes,seeds,results:[]};
function save(){fs.writeFileSync(folder+'/report.json',JSON.stringify(report,null,2))}
function pct(w,n){return (100*w/n).toFixed(1)+'%'}
(async()=>{try{
 for(let i=0;i<keys.length;i++)for(let j=i+1;j<keys.length;j++){
  const a=keys[i],b=keys[j],normal=await seat(a,b),reverse=await seat(b,a);
  const rows=[...normal.map(r=>({...r,seat:'player',aFirst:r.first==='player',aWin:r.win})),...reverse.map(r=>({...r,seat:'opponent',aFirst:r.first==='opponent',aWin:r.win===null?null:!r.win}))];
  const result={a,b,games:rows.length,aWins:rows.filter(r=>r.aWin===true).length,bWins:rows.filter(r=>r.aWin===false).length,unfinished:rows.filter(r=>r.aWin===null).length,aFirstWins:rows.filter(r=>r.aFirst&&r.aWin===true).length,aSecondWins:rows.filter(r=>!r.aFirst&&r.aWin===true).length,firstWins:rows.filter(r=>r.aWin!==null&&r.aFirst===r.aWin).length,reasons:rows.reduce((o,r)=>(o[r.reason]=(o[r.reason]||0)+1,o),{}),rows};
  assert.equal(result.games,1000);assert.equal(result.aWins+result.bWins+result.unfinished,1000);report.results.push(result);save();console.log(JSON.stringify({...result,rows:undefined}));
 }
 for(const f of files)assert.equal(crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex'),hashes[f],f+' changed');
 report.finishedAt=new Date().toISOString();report.totalGames=report.results.reduce((n,r)=>n+r.games,0);save();
 const cell=(a,b)=>{const r=report.results.find(r=>r.a===a&&r.b===b||r.b===a&&r.a===b);return r?pct(r.a===a?r.aWins:r.bWins,r.games):'—'};
 const totals=keys.map(k=>{const rs=report.results.filter(r=>r.a===k||r.b===k);return {key:k,wins:rs.reduce((n,r)=>n+(r.a===k?r.aWins:r.bWins),0),games:rs.reduce((n,r)=>n+r.games,0)}}).sort((a,b)=>b.wins/a.games-a.wins/b.games);
 const md=['# 현재 4개 덱 상성과 승률','', '확인일: 2026-10-30 · 현재 등록된 최적화 덱을 그대로 사용했다. 서로 다른 덱 6개 조합을 각 1,000판, 총 6,000판 실행했다. 선후공과 화면의 양쪽 자리를 각각 균등하게 교대했다. 양쪽 모두 현재 게임 AI를 사용했고 멀리건은 사용하지 않았다.','', '## 상대별 승률','', '행 덱의 승률이다. 대각선은 이번 분석 대상에서 제외했다.','', '|덱|'+keys.map(k=>names[k]).join('|')+'|','|---|'+keys.map(()=>'---:').join('|')+'|',...keys.map(a=>'|'+names[a]+'|'+keys.map(b=>cell(a,b)).join('|')+'|'),'', '## 세 상대를 동일 비중으로 만났을 때','', '|덱|승리 / 판수|평균 승률|','|---|---:|---:|',...totals.map(r=>'|'+names[r.key]+'|'+r.wins+' / '+r.games+'|'+pct(r.wins,r.games)+'|'),'', '## 선후공별 결과','', '|조합 · 앞에 쓴 덱 기준|선공 500판 승률|후공 500판 승률|미결|','|---|---:|---:|---:|',...report.results.map(r=>'|'+names[r.a]+' vs '+names[r.b]+'|'+pct(r.aFirstWins,500)+'|'+pct(r.aSecondWins,500)+'|'+r.unfinished+'|'),'', '## 해석 범위','', '- 현재 구현과 AI가 해당 덱을 운용한 시뮬레이션 결과이며 사람 간 대전이나 공식 대회의 승률이 아니다.','- 카드 수량은 변경하지 않았다. [한정: 동일] 등 기존 구현의 검증 대기 사항은 그대로다.','- 같은 난수 조건에서 선후공과 자리를 교대했으므로 경기들이 완전히 독립인 표본은 아니다. 작은 승률 차이는 확정적인 우열로 해석하지 않는다.','- 각 조합 미결 경기 수를 별도로 표시했으며 승률의 분모는 전체 경기다.','', '[원자료](../output/four-deck-matchups/report.json) · [표 CSV](../output/four-deck-matchups/matrix.csv)',''];
 fs.writeFileSync('docs/four-deck-matchups-ko.md',md.join('\n'));
 fs.writeFileSync(folder+'/matrix.csv','\uFEFF덱,'+keys.map(k=>names[k]).join(',')+'\n'+keys.map(a=>names[a]+','+keys.map(b=>cell(a,b)).join(',')).join('\n'));
 console.log(JSON.stringify({stage:'complete',totalGames:report.totalGames,totals}));
}finally{for(const w of workers)await w.terminate()}})().catch(e=>{console.error(e);process.exitCode=1});
