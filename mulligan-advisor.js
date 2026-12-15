// Opening-hand advice uses the player's deck list, never the shuffled deck or enemy hand.
(function (root) {
  function evaluate({ cards, info, channel, deckIds, used = false }) {
    const hand = cards.map(id => ({ id: +id, ...info[id] })).filter(c => c.type);
    const cheap = c => c.type === '라이버' && c.level <= 1;
    function grade(xs) {
      let score = 0, early = 0, zero = 0, costly = 0;
      const colors = new Set(), copies = new Map();
      for (const c of xs) {
        const level = c.level ?? 0;
        copies.set(c.id, (copies.get(c.id) || 0) + 1);
        if (c.type === '라이버') {
          score += level === 0 ? 4.5 : level === 1 ? 3 : level === 2 ? 1.2 : -Math.min(3, (level - 2) * .8);
          score += Math.min(1.3, (c.power || 0) / 9000);
          if (c.effectSupport === 'blocker') score += .6;
          if (c.name === channel?.name) score += .6;
          if (cheap(c)) { early++; if (!level) zero++; for (const color of c.colors || []) colors.add(color); }
          if (level >= 3) costly++;
        } else {
          score += level === 0 ? 1.5 : level === 1 ? .6 : -.7;
          if (level >= 3) costly++;
        }
      }
      if (!early) score -= 5;
      if (!zero) score -= 1;
      score += Math.min(5, colors.size) * .8;
      score -= Math.max(0, costly - 1) * 1.2;
      for (const n of copies.values()) score -= Math.max(0, n - 2) * .8;
      return { score, early, zero, costly, colors: colors.size };
    }
    const current = grade(hand);
    let average = null, percentile = null;
    if (Array.isArray(deckIds) && deckIds.length === 50 && deckIds.every(id => info[id]?.type)) {
      let seed = 1729;
      const random = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
      let total = 0, below = 0;
      const deck = deckIds.map(id => ({ id: +id, ...info[id] }));
      for (let n = 0; n < 600; n++) {
        const pool = [...deck], draw = [];
        for (let i = 0; i < hand.length; i++) {
          const j = Math.floor(random() * pool.length);
          draw.push(pool[j]); pool[j] = pool[pool.length - 1]; pool.pop();
        }
        const score = grade(draw).score;
        total += score; if (score <= current.score) below++;
      }
      average = total / 600; percentile = below / 600;
    }
    const redraw = average === null ? !current.early : current.score < average - 1;
    const title = used ? '멀리건 사용 완료' : redraw ? '멀리건 추천' : '멀리건 비추천';
    const feedback = used ? '' : redraw
      ? !current.early
        ? '첫 전개가 늦어져 상대가 먼저 컬러를 노릴 위험이 큽니다. 새 패에서 초반 라이버를 찾는 편이 유리합니다.'
        : current.costly >= 2
          ? '고레벨 카드에 패가 몰려 초반 전개 뒤 후속 행동이 끊길 위험이 큽니다. 새 패에서 전개 순서를 다시 잡는 편이 유리합니다.'
          : '현재 패의 전개와 컬러 선택지가 제한적이어서, 새 패로 초반 압박 경로를 넓힐 기대가 더 큽니다.'
      : current.early
        ? current.colors >= 2
          ? '초반부터 여러 컬러를 노릴 전개 경로가 있어, 현재 패의 압박 선택지를 유지하는 편이 유리합니다.'
          : '초반 전개를 시작할 카드가 확보돼 있어, 새 패에서 그 흐름을 잃을 위험을 감수할 이유가 적습니다.'
        : '현재 패의 중후반 전개 가치가 새 패의 기대보다 높게 평가돼, 교체로 그 가치를 잃을 위험을 감수할 이유가 적습니다.';
    const reasons = [
      current.early ? '초반 전개 가능한 Lv.0~1 라이버 ' + current.early + '장' : '초반 전개 가능한 Lv.0~1 라이버가 없습니다.',
      '초반 라이버 컬러 ' + current.colors + '종 · 고레벨 카드 ' + current.costly + '장'
    ];
    if (average !== null) reasons.push('덱 구성으로 계산한 새 패 평균과 ' +
      (current.score - average >= 0 ? '+' : '') + (current.score - average).toFixed(1) +
      '점 차이 · 현재 패 백분위 ' + Math.round(percentile * 100) + '%');
    else reasons.push('덱 목록을 확인할 수 없어 현재 패의 전개 가능성만 평가했습니다.');
    const counts = new Map();
    const details = hand.map(c => {
      const n = (counts.get(c.id) || 0) + 1; counts.set(c.id, n);
      let note = c.type === '라이버' && c.level === 0 ? '비용 없이 초반 전개' :
        cheap(c) ? '초반 전개 가능' : (c.level ?? 0) >= 3 ? '초반 비용 부담' :
          c.type === '라이버' ? '비용 확보 후 전개' : '효과 조건과 비용 확인';
      if (n > 2) note += ' · 같은 카드가 많음';
      return { id: c.id, name: c.displayName || c.name, note };
    });
    return { title, reasons, details, redraw, current, average, feedback };
  }
  function render(document, options) {
    const section = document.createElement('section');
    section.className = 'mulligan-advice';
    function draw(enabled, feedback) {
      section.replaceChildren();
      const toggle = document.createElement('button');
      toggle.type = 'button'; toggle.className = 'mulligan-advice-toggle';
      toggle.textContent = 'AI 도움 ' + (enabled ? 'ON' : 'OFF');
      toggle.setAttribute('aria-pressed', String(enabled));
      toggle.onclick = () => { options.onToggle(!enabled); draw(!enabled, feedback); };
      section.append(toggle);
      if (!enabled) return;
      const result = evaluate(options);
      const title = document.createElement('strong'); title.textContent = result.title;
      const reason = document.createElement('p'); reason.textContent = result.reasons.join(' · ');
      const details = document.createElement('details'), summary = document.createElement('summary');
      summary.textContent = '카드별 평가 보기'; details.append(summary);
      const list = document.createElement('ul');
      result.details.forEach((c, i) => {
        const li = document.createElement('li'); li.textContent = (i + 1) + '. ' + c.name + ' · ' + c.note; list.append(li);
      });
      details.append(list); section.append(title, reason, details);
      const more = document.createElement('button');
      more.type = 'button'; more.className = 'ai-feedback-toggle';
      more.textContent = '심화 피드백 ' + (feedback ? 'ON' : 'OFF');
      more.setAttribute('aria-pressed', String(feedback));
      more.onclick = () => { options.onFeedbackToggle?.(!feedback); draw(enabled, !feedback); };
      section.append(more);
      if (feedback) {
        const explanation = document.createElement('p');
        explanation.className = 'mulligan-feedback-detail';
        explanation.textContent = result.feedback;
        if (result.feedback) section.append(explanation);
      }
    }
    draw(!!options.enabled, !!options.feedbackEnabled); return section;
  }
  const api = { evaluate, render };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.NijiMulliganAdvisor = api;
})(globalThis);
