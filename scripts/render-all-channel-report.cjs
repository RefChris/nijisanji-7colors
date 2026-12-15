const fs=require('node:fs'),assert=require('node:assert/strict');
const {runtime}=require('./bp01-simulation.cjs');
const {GameDeck,info}=(()=>{const r=runtime();return {GameDeck:r.decks,info:r.info}})();
const dir='output/all-channel-optimization',search=require('./final-channel-data.cjs').load();
const tier=JSON.parse(fs.readFileSync(dir+'/tier-final-matches.json','utf8'));
assert.ok(search.finishedAt&&tier.finishedAt);assert.equal(tier.results.length,search.channels.length*(search.channels.length-1)/2);
const ids=search.channels,stats=Object.fromEntries(ids.map(id=>[id,{wins:0,losses:0,unfinished:0,blocks:Array.from({length:tier.reps},()=>[0,0])}]));
const matrix={};
for(const {a,b,blocks} of tier.results){
  let aw=0,al=0,u=0;
  blocks.forEach((v,i)=>{
    aw+=v.wins;al+=v.losses;u+=v.unfinished;
    for(const [id,w,l] of [[a,v.wins,v.losses],[b,v.losses,v.wins]]){
      stats[id].wins+=w;stats[id].losses+=l;stats[id].unfinished+=v.unfinished;
      stats[id].blocks[i][0]+=w+.5*v.unfinished;stats[id].blocks[i][1]+=w+l+v.unfinished;
    }
  });
  const n=aw+al+u;matrix[a+'/'+b]=(aw+.5*u)/n;matrix[b+'/'+a]=(al+.5*u)/n;
}
function ci(blocks){
  let x=918273;const rand=()=>{x=(Math.imul(x,1664525)+1013904223)>>>0;return x/4294967296};
  const vals=[];for(let k=0;k<5000;k++){let w=0,n=0;for(let i=0;i<blocks.length;i++){const b=blocks[Math.floor(rand()*blocks.length)];w+=b[0];n+=b[1]}vals.push(w/n)}
  vals.sort((a,b)=>a-b);return [vals[125],vals[4874]];
}
const ranking=ids.map(id=>{const s=stats[id],rate=(s.wins+.5*s.unfinished)/(s.wins+s.losses+s.unfinished);
  const tier=rate>=.55?'S':rate>=.52?'A':rate>=.48?'B':rate>=.45?'C':'D';
  return {id,name:info[id].name,rate,tier,ci:ci(s.blocks),wins:s.wins,losses:s.losses,unfinished:s.unfinished};
}).sort((a,b)=>b.rate-a.rate||a.id-b.id);
const pct=n=>(100*n).toFixed(2)+'%';
const csv=x=>'"'+String(x??'').replaceAll('"','""')+'"';
fs.writeFileSync(dir+'/tier-list.csv','\ufeff'+[['티어','채널','승률','95% 하한','95% 상한','승','패','미결'],...ranking.map(r=>[r.tier,r.name,pct(r.rate),pct(r.ci[0]),pct(r.ci[1]),r.wins,r.losses,r.unfinished])].map(row=>row.map(csv).join(',')).join('\n'));
fs.writeFileSync(dir+'/matchups.csv','\ufeff'+[['채널',...ids.map(id=>info[id].name)],...ids.map(a=>[info[a].name,...ids.map(b=>a===b?'—':pct(matrix[a+'/'+b]))])].map(row=>row.map(csv).join(',')).join('\n'));
const md=['# 전체 채널 덱 티어리스트','',
  '등록 카드 187종, 채널 '+ids.length+'개를 대상으로 구성한 덱의 시뮬레이션 결과입니다.',
  '탐색은 채널별 전체 합법 카드 풀을 사용한 진화 탐색입니다. 모든 조합을 실제 대전한 결과는 아닙니다.',
  '최종 덱끼리 91개 조합을 각각 48판씩 대전했습니다. 선후공과 화면 자리를 균등하게 교대했습니다.',
  '동일한 게임 AI와 대전 엔진을 사용했습니다. 시드 묶음 부트스트랩 5,000회로 표시한 구간은 대략적인 95% 구간입니다.',
  '미결은 점수 계산에 0.5승으로 반영합니다. 티어는 S 55% 이상, A 52% 이상, B 48% 이상, C 45% 이상, D 45% 미만입니다. 근소한 차이는 구간을 함께 확인하세요.',
  '', '|티어|채널|평균 점수|95% 구간|승 / 패 / 미결|','|---|---|---:|---|---|',
  ...ranking.map(r=>'|'+r.tier+'|'+r.name+'|'+pct(r.rate)+'|'+r.ci.map(pct).join(' ~ ')+'|'+r.wins+' / '+r.losses+' / '+r.unfinished+'|'),
  '', '## 상대별 점수','', '|채널|'+ids.map(id=>info[id].name).join('|')+'|','|---|'+ids.map(()=>'---:').join('|')+'|',
  ...ids.map(a=>'|'+info[a].name+'|'+ids.map(b=>a===b?'—':pct(matrix[a+'/'+b])).join('|')+'|'),
  '', '## 탐색과 한계','',
  '채널 1장, 메인 50장, 카드 번호별 최대 4장, IRIS ONE 전체 최대 1장 조건입니다. 클래스와 카드의 한정 조건을 적용했습니다.',
  '채널별 초기 2차례 탐색 후 같은 클래스의 카드 조합을 이전해 2차례 추가 탐색했습니다. 별도 검증에서 점수가 높은 구성을 선정하고 새 시드로 최종 덱끼리 다시 비교했습니다.',
  'AI의 판단과 구현된 규칙에 의존합니다. 사람 간 대전 승률이나 전역 최적성을 보장하지 않습니다.',
  '채널별 합법 덱 수는 아래 구성표에 기록했습니다. 열거 도구는 조합을 순차 생성할 수 있습니다.',
  '', '[상대별 CSV](../output/all-channel-optimization/matchups.csv) · [티어 CSV](../output/all-channel-optimization/tier-list.csv)',
  '', '## 선정 덱 구성',''
];
for(const rank of ranking){
  const id=rank.id,d=search.search[id].selected,v=search.validation[id];
  md.push('### '+rank.name,'','채널 '+GameDeck.cardCode(id)+' · 메인 50장 · 합법 덱 '+search.search[id].legalDeckCount+'개','',
    '선정 검증에서 1차 구성 '+pct(v.baseline.score)+', 추가 탐색 구성 '+pct(v.trial.score)+'. '+(v.selected===v.trial?'추가 탐색':'1차')+' 구성을 채택했습니다.','',
    '|카드 번호|카드명|레벨|장수|','|---|---|---:|---:|',
    ...d.entries.map(e=>'|'+GameDeck.cardCode(e.id)+'|'+info[e.id].name+'|'+info[e.id].level+'|'+e.count+'|'),'');
}
fs.writeFileSync('docs/all-channel-tier-ko.md',md.join('\n'));
const catalog=['# 전체 카드 한국어 목록','',
  '등록된 카드 번호 기준입니다. 원문은 카드 데이터의 effectOriginal 또는 officialText에 보존되어 있습니다.',''];
for(const [id,c] of Object.entries(info)){
  catalog.push('## '+GameDeck.cardCode(+id)+' · '+(c.displayName||c.name),'',
    [c.type,'레벨 '+(c.level??'—'),'파워 '+(c.power?.toLocaleString('ko-KR')??'—'),'컬러 '+(c.colors.join(' / ')||'없음')].join(' · '),'',
    (c.tagsKo||[]).map(t=>'#'+t).join(' ')+' '+(c.restrictionKo||''),'',c.effect,'');
}
fs.writeFileSync('docs/all-cards-ko.md',catalog.join('\n'));
fs.writeFileSync(dir+'/ranking.json',JSON.stringify(ranking,null,2));
console.log(ranking.map(r=>r.tier+' '+r.name+' '+pct(r.rate)).join('\n'));
