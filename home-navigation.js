(() => {
  const home = document.querySelector('#home-screen');
  const lobby = document.querySelector('#lobby');
  if (!home || !lobby) return;
  if (document.body.dataset.route === 'matching') {
    home.hidden = true;
    return;
  }
  function showHome() {
    home.hidden = false;
    lobby.hidden = true;
    lobby.setAttribute('aria-hidden', 'true');
    document.body.dataset.lobbyView = 'home';
  }
  function showAI() {
    home.hidden = true;
    lobby.hidden = false;
    lobby.setAttribute('aria-hidden', 'false');
    document.body.dataset.lobbyView = 'ai';
  }
  home.querySelector('[data-home-ai]').addEventListener('click', showAI);
  home.querySelector('[data-home-online]').addEventListener('click', () => location.assign('lobby.html'));
  document.querySelector('[data-home-back]').addEventListener('click', showHome);
  const restart = document.querySelector('#ai-restart');
  const openLobby = restart.onclick;
  restart.onclick = event => { openLobby?.call(restart, event); showHome(); };
  showHome();
})();
