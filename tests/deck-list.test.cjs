const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const deck=require('../deck-list.js');

test('메인 덱은 스타터 카드풀에서 카드별 최대 4장으로 구성한 정확히 50장이다',()=>{
  const levels=vm.runInNewContext(fs.readFileSync('card-levels.js','utf8')+';CardLevels');
  assert.equal(deck.total,50);assert.equal(deck.entries.length,15);
  for(const entry of deck.entries){assert.ok(Number.isInteger(entry.count)&&entry.count>=0&&entry.count<=4);assert.ok(Number.isInteger(levels[entry.id]))}
  const cards=deck.createDeck();assert.equal(cards.length,50);assert.ok(!cards.includes(1));
  assert.equal(new Set(deck.entries.map(e=>e.id)).size,15);
  for(const entry of deck.entries)assert.equal(cards.filter(id=>id===entry.id).length,entry.count);
});

test('플레이어별 덱 복사본을 생성해 드로우나 초기화가 상대 덱에 영향을 주지 않는다',()=>{
  const player=deck.createDeck(),opponent=deck.createDeck();player.shift();player.reverse();
  assert.equal(opponent.length,50);assert.deepEqual(opponent,deck.createDeck());
  assert.equal(deck.createDeck().length,50);
});
