const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const source = fs.readFileSync('theme-mode.js', 'utf8');

function start(saved, blocked = false) {
  const root = { dataset: {} };
  const events = {};
  const localStorage = {
    getItem() { if (blocked) throw Error('Storage unavailable'); return saved; },
    setItem() {}
  };
  const document = {
    documentElement: root,
    readyState: 'loading',
    querySelectorAll() { return []; },
    addEventListener() {}
  };
  const window = { addEventListener(name, handler) { events[name] = handler; } };
  vm.runInNewContext(source, { document, window, localStorage });
  return { root, events };
}

test('새 방문과 저장소 접근 실패 시 다크 모드를 사용한다', () => {
  assert.equal(start(null).root.dataset.theme, 'dark');
  assert.equal(start(null, true).root.dataset.theme, 'dark');
});

test('저장된 라이트 모드와 다른 탭의 변경을 반영한다', () => {
  const { root, events } = start('light');
  assert.equal(root.dataset.theme, 'light');
  events.storage({ key: '7colors-theme', newValue: 'dark' });
  assert.equal(root.dataset.theme, 'dark');
  events.storage({ key: '7colors-theme', newValue: null });
  assert.equal(root.dataset.theme, 'dark');
});
