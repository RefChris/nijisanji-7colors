const test = require('node:test'), assert = require('node:assert/strict');
const { evaluate } = require('../mulligan-advisor.js');
const info = {
  1: { name: '초반', type: '라이버', level: 0, power: 3000, colors: ['R'] },
  2: { name: '중반', type: '라이버', level: 5, power: 9000, colors: ['B'] },
  3: { name: '초록', type: '라이버', level: 1, power: 4000, colors: ['G'] }
};
const deckIds = [...Array(20).fill(1), ...Array(20).fill(2), ...Array(10).fill(3)];

test('초반 전개가 없는 패는 멀리건을 추천하고 좋은 패는 유지한다', () => {
  const bad = evaluate({ cards: [2, 2, 2, 2, 2], info, deckIds });
  const good = evaluate({ cards: [1, 1, 3, 3, 2], info, deckIds });
  assert.equal(bad.title, '멀리건 추천');
  assert.equal(good.title, '멀리건 비추천');
  assert.ok(good.current.score > bad.current.score);
  assert.deepEqual(evaluate({ cards: [2, 2, 2, 2, 2], info, deckIds }), bad);
});

test('사용 후에는 재교체를 권하지 않고 덱 목록이 없으면 제한을 안내한다', () => {
  const cards = [2, 2, 2, 2, 2];
  const result = evaluate({ cards, info, used: true });
  assert.equal(result.title, '멀리건 사용 완료');
  assert.equal(result.average, null);
  assert.ok(result.reasons.some(x => x.includes('덱 목록')));
  assert.deepEqual(cards, [2, 2, 2, 2, 2]);
  assert.match(result.details[2].note, /같은 카드/);
});
