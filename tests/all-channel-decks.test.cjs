const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),{runtime}=require('../scripts/bp01-simulation.cjs');
const {poolFor,countDecks,enumerate}=require('../scripts/legal-decks.cjs');
const {validate}=require('../deck-builder-core.js'),r=runtime();
test('등록 카드의 효과와 태그 및 제한은 한국어로 표시한다',()=>{
  for(const c of Object.values(r.info)){
    assert.ok(c.effect);assert.doesNotMatch(c.effect,/[\u3040-\u30ff\u4e00-\u9fff]/);
    assert.equal(c.tagsKo.length,(c.tags||[]).length);
    for(const t of c.tagsKo)assert.doesNotMatch(t,/[\u3040-\u30ff\u4e00-\u9fff]/);
    if(c.restrictionKo)assert.doesNotMatch(c.restrictionKo,/[\u3040-\u30ff\u4e00-\u9fff]/);
  }
});
test('모든 채널의 합법 덱 수를 계산하고 지연 열거한 덱을 검증한다',()=>{
  for(const [id,c] of Object.entries(r.info))if(c.type==='채널'){
    const pool=poolFor(r,+id);assert.ok(countDecks(pool)>0n);
    let n=0;for(const d of enumerate(pool,+id)){assert.ok(validate(d,r.info).valid);if(++n===3)break}assert.equal(n,3);
  }
});
test('등록된 최적화 덱은 선정 결과와 일치한다', {skip:!fs.existsSync('output/all-channel-optimization/ranking.json')},()=>{
  const report=require('../scripts/final-channel-data.cjs').load();
  for(const id of report.channels){
    const d=r.decks.getDeck('meta-'+id);assert.ok(d);assert.ok(validate(d,r.info).valid);
    assert.deepEqual(JSON.parse(JSON.stringify(d.entries)),report.search[id].selected.entries);
    assert.equal(r.decks.createDeck(d.key).length,50);
  }
});
