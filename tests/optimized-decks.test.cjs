const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const deck=require('../deck-list.js'),record=JSON.parse(fs.readFileSync('output/starter-optimization/validated.json','utf8'));
test('게임의 세 덱은 완료된 검증 기록과 이후 재최적화 이력을 따른다',()=>{
 assert.ok(record.finishedAt);assert.equal(deck.optimization.simulationGames,record.totalGames);
 const update=fs.existsSync('output/kuzuha-optimization/report.json')?JSON.parse(fs.readFileSync('output/kuzuha-optimization/report.json','utf8')):null;
 for(const key of ['kuzuha','mito','sasaki']){const d=deck.getDeck(key);assert.deepEqual(d.entries.map(e=>e.id),record.ids[key]);const expected=key==='kuzuha'&&update?.appliedAt?update.selected.counts:record.selected[key];if(key==='kuzuha'&&update?.appliedAt)assert.deepEqual(update.baseline.counts,record.selected[key]);assert.deepEqual(d.entries.map(e=>e.count),expected);assert.equal(deck.createDeck(key).length,50);assert.equal(Object.isFrozen(d.entries),true);for(const e of d.entries)assert.ok(e.count>=0&&e.count<=4&&Number.isInteger(e.count));assert.ok(!deck.createDeck(key).includes(d.channel))}
});
test('최종 전후 비교와 상성표는 선후공이 동수이고 완료된 대전만 사용한다',()=>{
 for(const a of [...record.assessment,...record.matrix,...record.selfUpgrade]){assert.ok(a.rows.length===1000||a.rows.length===2000);assert.equal(a.rows.filter(r=>r.first==='player').length,a.rows.length/2);assert.ok(a.rows.every(r=>typeof r.win==='boolean'));for(const seed of new Set(a.rows.map(r=>r.seed))){const group=a.rows.filter(r=>r.seed===seed);assert.equal(group.filter(r=>r.first==='player').length,group.length/2)}}
});
