const fs=require('node:fs'),assert=require('node:assert/strict');
const folder='output/starter-recheck',r=JSON.parse(fs.readFileSync(folder+'/report.json','utf8')),previous=JSON.parse(fs.readFileSync('output/starter-optimization/validated.json','utf8'));
assert.ok(r.finishedAt,'recheck must be complete');
const keys=['kuzuha','mito','sasaki'],names={kuzuha:'쿠즈하',mito:'미토',sasaki:'사사키'},rounded=x=>(Math.round(x*10+1e-8)/10).toFixed(1),pct=x=>rounded(x*100)+'%',signed=x=>(x>=0?'+':'')+rounded(x);
const groups=[...r.assessment,...r.matrix,...r.selfUpgrade],n=groups.reduce((n,g)=>n+g.rows.length,0);
let undecided=0;for(const group of groups){const wins=group.rows.filter(x=>x.win===true).length,losses=group.rows.filter(x=>x.win===false).length,unknown=group.rows.filter(x=>x.win===null).length;assert.equal(wins+losses+unknown,group.rows.length);undecided+=unknown;assert.equal(group.rows.filter(x=>x.firstFocus).length,group.rows.length/2);assert.equal(group.rows.filter(x=>x.seat==='player').length,group.rows.length/2);for(const s of new Set(group.rows.map(x=>x.seed))){const xs=group.rows.filter(x=>x.seed===s);assert.equal(xs.filter(x=>x.firstFocus).length,xs.length/2);assert.equal(xs.filter(x=>x.seat==='player').length,xs.length/2)}}
assert.equal(r.seedAudit.overlap,0);assert.equal(n,36000);assert.equal(r.controllerAudit.reduce((n,g)=>n+g.pairs*2,0),144);assert.ok(r.controllerAudit.every(x=>x.equivalent));
const summary={games:n,controllerAuditGames:144,undecided,completed:n-undecided,rows:[],matrix:[],selfUpgrade:[],seedAudit:r.seedAudit,engineAudit:r.engineAudit,countAudit:r.countAudit};
let doc='# 스타터 덱 재검증\n\n';
doc+='기존 선정 덱을 고정하고 추가 탐색 없이 검증했다. 카드 수량과 게임 규칙·AI 평가식을 바꾸지 않았다.\n\n';
doc+=`새로운 시드로 **${n.toLocaleString('en-US')}판**을 대전시켰고, 별도로 시뮬레이션 드라이버와 실제 상대 AI 실행 경로를 **72쌍·144판** 비교했다. 완료 ${n-undecided}판, 미결 ${undecided}판이다.\n\n`;
doc+='각 검증은 500개의 시드마다 선공/후공 × 플레이어/상대 화면 위치를 바꾼 네 조건을 사용했다. 새 시드는 SHA-256으로 만들고 이전 탐색·선정·검증 기록과 겹치지 않는지 검사했다. 멀리건은 사용하지 않았다.\n\n';
doc+='## 같은 기존 상대 덱에 대한 전후 비교\n\n다른 두 스타터의 **기존 구성**을 같은 비중으로 상대했다. 각 구성당 4,000판이며, 아래 비율은 **전체 예정 대전 중 확정 승리의 비율**이다. 미결을 패배 또는 무승부로 확정한 것이 아니며, 승리에도 넣지 않았다.\n\n|덱|기존 구성|개선 구성|변화|변화의 95% 구간|미결(기존→개선)|\n|---|---:|---:|---:|---:|---:|\n';
for(const key of keys){const a=r.assessment.find(x=>x.key===key&&x.version==='original'),b=r.assessment.find(x=>x.key===key&&x.version==='improved'),au=a.rows.filter(x=>x.win===null).length,bu=b.rows.filter(x=>x.win===null).length;assert.equal(a.rows.length,4000);assert.equal(b.rows.length,4000);const bounds=[(b.rate-(a.rate+au/a.rows.length))*100,((b.rate+bu/b.rows.length)-a.rate)*100];
 const row={key,originalRate:a.rate,improvedRate:b.rate,gainPP:b.gainPP,gainCI95PP:b.gainCI95PP,originalUndecided:au,improvedUndecided:bu,gainBoundsPP:bounds,previousGainPP:previous.assessment.find(x=>x.key===key&&x.version==='improved').gainPP};summary.rows.push(row);
 doc+=`|${names[key]}|${pct(a.rate)}|${pct(b.rate)}|${signed(b.gainPP)}%p|${b.gainCI95PP.map(signed).join(' ~ ')}%p|${au} → ${bu}|\n`;
}
doc+='\n쿠즈하·미토·사사키 모두 이 검증에서 개선 차이의 95% 구간이 0보다 높았다. 95% 구간은 같은 시드의 네 조건과 상대 덱을 묶어 5,000회 재표집했다. 이 구간은 표본 오차를 나타내며 AI 정책의 한계나 미구현 규칙을 보정한 값은 아니다.\n\n';
doc+='미토 개선 구성의 미결 1판이 나중에 승리로 끝난다고 가정해도 비율은 74.375%에서 74.400%로 바뀐다. 1판의 미결 처리만으로 이번 개선 방향이 뒤집히지는 않는다. 미결을 버리고 완료된 판만을 분모로 재계산하지 않았다.\n\n';
doc+='## 개선 구성끼리의 상성\n\n각 조합 2,000판. 행 덱의 승리 비율이며 이 구간에는 미결이 없었다.\n\n|내 덱 / 상대|쿠즈하|미토|사사키|\n|---|---:|---:|---:|\n';
const matrix=Object.fromEntries(keys.map(k=>[k,{}]));for(const m of r.matrix){const winsA=m.rows.filter(x=>x.win===true).length,winsB=m.rows.filter(x=>x.win===false).length,undecided=m.rows.filter(x=>x.win===null).length;matrix[m.a][m.b]=winsA/m.rows.length;matrix[m.b][m.a]=winsB/m.rows.length;summary.matrix.push({a:m.a,b:m.b,games:m.rows.length,rateA:winsA/m.rows.length,rateB:winsB/m.rows.length,undecided});assert.equal(undecided,0)}
for(const k of keys)doc+=`|${names[k]}|${keys.map(o=>k===o?'—':pct(matrix[k][o])).join('|')}|\n`;
doc+='\n미토가 두 덱에 우세하고, 쿠즈하와 사사키는 거의 대등하다는 이전 결과가 유지됐다.\n\n';
doc+='## 개선 구성 대 같은 스타터의 기존 구성\n\n각 2,000판, 미결 없음.\n\n|덱|개선 구성 승리 비율|95% 구간|\n|---|---:|---:|\n';for(const x of r.selfUpgrade){const u=x.rows.filter(x=>x.win===null).length;summary.selfUpgrade.push({key:x.key,games:x.rows.length,rate:x.rate,ci95:x.ci95,undecided:u});doc+=`|${names[x.key]}|${pct(x.rate)}|${x.ci95.map(rounded).join(' ~ ')}%|\n`}
doc+='\n## 발견한 AI 정체 1건\n\n미토 개선 구성(후공, 상대 화면 위치) 대 쿠즈하 기존 구성에서 재현했다. 해당 시드는 3346747108이다.\n\n- 양쪽 손패가 5장이어서 스타트의 보충 드로우가 발생하지 않았다.\n- 양쪽 필드는 5장이었으며, 남은 컬러를 맞힐 색을 가진 라이버가 필드에 없었다.\n- 현재 AI는 이 상태에서 더 나은 전개가 없다고 평가해 메인을 넘겼다. 세트 칸이 차 있으면 새 세트를 하지 않으므로 손패를 순환시키지도 못했다.\n- 모든 라이버가 액티브여서 일반 배틀 대상도 없었고, 컬러 콜의 일치 가능성이 0이라 액션도 넘겼다.\n- 일반 시뮬레이션 경로와 실제 상대 AI 경로 모두 10,000단계까지 재실행해도 미결이었다. 마지막 80단계에는 배치·배틀·컬러 콜이 없었고, 턴 번호를 제외한 8개 페이즈 상태가 반복됐다.\n\n이는 게임 규칙상 무승부 판정이 아니라 **현재 AI가 선택하지 않는 유효한 행동이 남아 있는 정책 정체**다. 사람이 세트 교체 등으로 손패를 순환시키는 행동은 가능하다. 이 재검증에서는 AI나 규칙을 바꾸거나 해당 판에 임의의 승자를 지정하지 않았다.\n\n';
doc+='## 무결성 점검\n\n- 세 덱 모두 이전 선정 수량과 게임의 등록 수량이 정확히 일치했다. 각 50장, 카드별 최대 4장, 채널 별도다.\n- 게임 규칙·AI 평가·효과·액션·카드 정보 등 7개 파일의 해시가 이전 최종 검증 당시와 일치했다.\n- 이전 탐색·검증에서 사용한 시드 4,318개와 새 시드 1,502개의 교집합은 0개다.\n- 실행 경로 비교 72쌍이 같은 승패와 종료 사유를 냈다. 별도 정체 재현 2회도 두 경로 모두 미결이었다.\n- 전체 회귀 검사 133개를 다시 통과했다.\n\n';
doc+='재검증 결론은 **현재 AI와 현재 규칙에서 선정 덱의 개선 방향이 재현됐다**는 것이다. 비교하지 않은 덱 조합을 모두 이긴다는 뜻이나 전역 최적해를 증명한 결과는 아니다.\n\n';
doc+='[전체 원자료](../output/starter-recheck/report.json) · [정체 재현 기록](../output/starter-recheck/stall-diagnosis.json) · [기존 수량표와 선정 기록](starter-optimization-ko.md)\n';
summary.generatedAt=new Date().toISOString();summary.decksChanged=false;summary.stallDiagnosis='output/starter-recheck/stall-diagnosis.json';fs.writeFileSync(folder+'/summary.json',JSON.stringify(summary,null,2));fs.writeFileSync('docs/starter-recheck-ko.md',doc);
console.log(JSON.stringify({games:n,controllerAuditGames:144,undecided,results:summary.rows,selfUpgrade:summary.selfUpgrade,matrix:summary.matrix},null,2));
