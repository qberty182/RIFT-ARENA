/* RIFT ARENA – bootstrap: wait for fonts, create the game and start the render loop */
(function () {
  'use strict';
  const RA = window.RA;
  let booted = false;

  function showFatal(err) {
    const l = document.getElementById('loading');
    if (!l) return;
    l.classList.remove('done');
    l.style.display = 'flex';
    l.innerHTML = '<div class="load-mark">RIFT<span>ARENA</span></div>' +
      '<div class="load-text" style="max-width:560px;text-align:center;line-height:1.7;letter-spacing:0.08em">' +
      'Kunde inte starta 3D-motorn.<br>Kontrollera att webbläsaren stöder WebGL och att hårdvaruacceleration är påslagen.' +
      '<br><span style="color:#ff7a2a">' + String(err && err.message ? err.message : err) + '</span></div>';
  }

  function boot() {
    if (booted) return;
    booted = true;
    const canvas = document.getElementById('game');
    let game;
    try {
      game = new RA.Game(canvas);
    } catch (err) {
      console.error('[RIFT] boot failed', err);
      showFatal(err);
      return;
    }
    window.RIFT = game;
    game.start();

    let hidden = false;
    const hideLoading = () => {
      if (hidden) return;
      hidden = true;
      game.ui.hideLoading();
    };
    // Let one frame render behind the loading screen, then fade it away.
    requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(hideLoading, 180)));
    setTimeout(hideLoading, 2200);

    document.addEventListener('visibilitychange', () => {
      if (document.hidden && game.state !== 'menu' && game.state !== 'ended' && !game.paused) game._doPause();
    });
  }

  function startWhenReady() {
    const fonts = [
      '700 32px "Rajdhani"', '600 24px "Rajdhani"', '500 20px "Rajdhani"', '400 28px "Share Tech Mono"',
    ];
    let started = false;
    const go = () => { if (started) return; started = true; requestAnimationFrame(() => setTimeout(boot, 40)); };
    try {
      if (document.fonts && document.fonts.load) {
        Promise.all(fonts.map((f) => document.fonts.load(f, 'RIFT ARENA 0123456789').catch(() => null)))
          .then(() => document.fonts.ready)
          .then(go)
          .catch(go);
        setTimeout(go, 2600);
      } else {
        go();
      }
    } catch (e) { go(); }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', startWhenReady);
  else startWhenReady();
})();
