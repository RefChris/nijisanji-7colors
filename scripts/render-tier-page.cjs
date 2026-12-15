const fs=require('node:fs'),{runtime}=require('./bp01-simulation.cjs');
const r=runtime(),dir='output/all-channel-optimization';
const ranking=JSON.parse(fs.readFileSync(dir+'/ranking.json','utf8'));
const search=require('./final-channel-data.cjs').load();
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const pct=n=>(n*100).toFixed(2)+'%';
const rows=ranking.map((x,i)=>{
  const d=search.search[x.id].selected,c=r.info[x.id];
  return `<article class="entry" data-tier="${x.tier}">
    <div class="summary"><span class="rank">${i+1}</span><img src="${esc(r.decks.imagePath(x.id))}" alt="" loading="lazy">
      <div><span class="badge">${x.tier}</span><h2>${esc(x.name)}</h2><p>${pct(x.ci[0])} ~ ${pct(x.ci[1])} · 95% 구간</p></div>
      <strong class="score">${pct(x.rate)}</strong></div>
    <details><summary>50장 덱 구성 보기</summary><div class="list">
      ${d.entries.map(e=>`<div><span>${esc(r.decks.cardCode(e.id))} · ${esc(r.info[e.id].displayName||r.info[e.id].name)}</span><b>×${e.count}</b></div>`).join('')}
    </div><p>로비에서 ‘${esc(x.name)} · 최적화 덱’을 선택하세요.</p></details>
  </article>`;
}).join('\n');
fs.writeFileSync('tier-list.html',`<!doctype html>
<html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>7colors · 전체 덱 티어리스트</title><link rel="icon" href="output/card-back.svg" type="image/svg+xml"><style>
*{box-sizing:border-box}body{margin:0;background:#10131e;color:#edf0ff;font:15px/1.55 system-ui,sans-serif}
header,main{max-width:1060px;margin:auto;padding:20px}header{display:flex;gap:20px;align-items:center;border-bottom:1px solid #30364c}
a{color:#a9baff}header a:first-child{font-size:23px;font-weight:800;color:white;text-decoration:none;margin-right:auto}
h1{font-size:clamp(30px,5vw,52px);line-height:1.1;margin:20px 0 10px}p{color:#afb8d1;margin:5px 0}
.intro{max-width:780px;margin-bottom:22px}.filters{display:flex;gap:8px;flex-wrap:wrap;margin:18px 0}
button{background:#232a40;border:1px solid #39425f;color:inherit;border-radius:20px;padding:7px 17px;cursor:pointer}
button[aria-pressed=true]{background:#a9baff;color:#10131e}.entries{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,380px),1fr));gap:14px;align-items:start}
.entry{background:#1a2031;border:1px solid #303a55;border-radius:15px;padding:14px}.entry[hidden]{display:none}
.summary{display:flex;gap:12px;align-items:center}.summary img{width:52px;max-height:70px;object-fit:contain;border-radius:5px}
.rank{color:#9aa7c6;font-weight:700}.badge{background:#39466b;border-radius:6px;padding:1px 8px;font-weight:800}
h2{font-size:19px;margin:3px 0}.score{margin-left:auto;font-size:22px;color:#b7c6ff;white-space:nowrap}
details{margin-top:12px;border-top:1px solid #303a55;padding-top:10px}summary{cursor:pointer;color:#a9baff}
.list{margin:10px 0}.list div{display:flex;justify-content:space-between;gap:8px;padding:4px 0;border-bottom:1px solid #293148;font-size:13px}
@media(max-width:420px){header,main{padding:12px}.summary{gap:8px}.score{font-size:18px}}
</style></head><body><header><a href="./">7colors</a><a href="cards.html">카드 목록</a><a href="./">대전하기</a></header>
<main><div class="intro"><h1>전체 덱 티어리스트</h1><p>14개 채널의 선정 덱을 동일한 AI로 비교했습니다. 상대별 48판, 총 4,368판의 별도 대전 결과입니다.</p>
<p>S 55% 이상 · A 52% 이상 · B 48% 이상 · C 45% 이상 · D 45% 미만. 미결은 0.5승으로 계산합니다. 구간이 겹치는 덱은 순위 차이를 신중히 해석하세요.</p>
<p>전체 조합의 전역 최적성은 확인하지 못했습니다. 채널별 합법 카드 풀에서 후보를 탐색했습니다.</p></div>
<p><a href="output/all-channel-optimization/matchups.csv" download>상대별 점수 CSV</a> · <a href="output/all-channel-optimization/tier-list.csv" download>티어 CSV</a> · <a href="docs/all-cards-ko.md" download>전체 카드 한국어 목록</a></p>
<nav class="filters" aria-label="티어 필터">${['전체','S','A','B','C','D'].map((t,i)=>`<button data-filter="${t}" aria-pressed="${i===0}">${t}</button>`).join('')}</nav>
<section class="entries">${rows}</section></main><script>
document.querySelectorAll('[data-filter]').forEach(b=>b.addEventListener('click',()=>{
 document.querySelectorAll('[data-filter]').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));
 document.querySelectorAll('[data-tier]').forEach(x=>x.hidden=b.dataset.filter!=='전체'&&x.dataset.tier!==b.dataset.filter);
}));
</script></body></html>`);
