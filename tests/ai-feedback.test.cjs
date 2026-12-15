const test = require('node:test'), assert = require('node:assert/strict');
const { explainRecommendation } = require('../ai-advisor.js');

test('전개 피드백은 비용과 남은 컬러를 설명한다', () => {
  const observation = { captured: ['R'], units: [{}, {}] };
  const selected = [
    { role: 'target', card: { name: '라이버', colors: ['R', 'B'] } },
    { role: 'cost', card: { name: '비용' } }
  ];
  const text = explainRecommendation('play', observation, selected).join(' ');
  assert.match(text, /비용 1장/);
  assert.match(text, /파랑/);
  assert.doesNotMatch(text, /빨강/);
});

test('배틀 피드백은 동률과 이후 반응 위험을 설명한다', () => {
  const text = explainRecommendation('attack', {}, [
    { card: { power: 5000 } }, { card: { power: 5000 } }
  ]).join(' ');
  assert.match(text, /방어 유닛/);
  assert.match(text, /수비 반응/);
});

test('컬러 피드백은 숨겨진 상대 정보를 읽지 않는다', () => {
  const observation = { captured: [] };
  Object.defineProperty(observation, 'enemyHand', { get() { throw Error('hidden'); } });
  const text = explainRecommendation('call', observation, [{ card: { name: '라이버', colors: ['G'] } }]).join(' ');
  assert.match(text, /초록/);
  assert.match(text, /뒷면 카드의 정체는 알 수 없습니다/);
});
