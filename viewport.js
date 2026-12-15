// Fit each complete playmat inside its allotted viewport space.
// Keep the card/zone proportions intact rather than clipping the lower board.
(() => {
  const width = 1100;
  const height = width / 1.88;
  const wrappers = [...document.querySelectorAll('.table-wrap')];
  function fit() {
    for (const wrapper of wrappers) {
      const scale = Math.max(0, Math.min(
        (wrapper.clientWidth - 12) / width,
        (wrapper.clientHeight - 12) / height
      ));
      wrapper.style.setProperty('--board-scale', String(scale));
    }
  }
  const observer = new ResizeObserver(fit);
  for (const wrapper of wrappers) observer.observe(wrapper);
  window.addEventListener('resize', fit);
  window.visualViewport?.addEventListener('resize', fit);
  fit();
})();
