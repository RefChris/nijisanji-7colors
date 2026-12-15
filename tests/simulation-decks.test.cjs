const test=require('node:test'),assert=require('node:assert/strict'),registry=require('../deck-list.js'),{duel}=require('../scripts/analyze-winrates.cjs');
test('시뮬레이션의 덱 교체는 정확히 50장·스타터 카드풀을 검사한다',()=>{
 assert.throws(()=>duel(1,'kuzuha','mito','player',false,{player:[2]}));
 assert.throws(()=>duel(1,'kuzuha','mito','player',false,{player:Array(50).fill(102)}));
});
test('기본 구성과 같은 교체 덱은 같은 시드에서 같은 승패를 내며 원본을 바꾸지 않는다',()=>{
 const before=registry.createDeck('sasaki'),base=duel(7919,'sasaki','mito','player'),custom=duel(7919,'sasaki','mito','player',false,{player:[...before]});assert.equal(base.winner,custom.winner);assert.equal(base.reason,custom.reason);assert.deepEqual(registry.createDeck('sasaki'),before);
});
