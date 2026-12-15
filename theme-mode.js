(() => {
  const key = '7colors-theme';
  const root = document.documentElement;
  const normalize = value => value === 'dark' ? 'dark' : 'light';
  let theme = 'light';
  try { theme = normalize(localStorage.getItem(key)); } catch {}
  function apply(value) {
    theme = normalize(value);
    root.dataset.theme = theme;
    document.querySelectorAll('.theme-toggle').forEach(button => {
      button.setAttribute('aria-pressed', String(theme === 'dark'));
      button.querySelector('.theme-icon').textContent = theme === 'dark' ? '☀' : '☾';
    });
  }
  apply(theme);
  window.addEventListener('storage', event => {
    if (event.key === key || event.key === null) apply(event.newValue);
  });
  function mount() {
    function add(parent, before = null) {
      if (!parent || parent.querySelector(':scope > .theme-toggle')) return;
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'theme-toggle';
      button.setAttribute('aria-label', '다크 모드');
      button.setAttribute('aria-pressed', String(theme === 'dark'));
      button.title = '화면 테마 변경';
      const icon = document.createElement('span');
      icon.className = 'theme-icon';
      icon.setAttribute('aria-hidden', 'true');
      icon.textContent = theme === 'dark' ? '☀' : '☾';
      const label = document.createElement('span');
      label.className = 'theme-label';
      label.textContent = '다크 모드';
      button.append(icon, label);
      button.addEventListener('click', () => {
        apply(theme === 'dark' ? 'light' : 'dark');
        try { localStorage.setItem(key, theme); } catch {}
      });
      parent.insertBefore(button, before);
    }
    add(document.querySelector('#home-screen .home-links'));
    add(document.querySelector('#lobby .lobby-intro'));
    const header = document.querySelector('body > header');
    if (header) add(header, header.querySelector('.game-menu'));
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount);
  else mount();
})();
