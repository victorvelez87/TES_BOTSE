/* ------------------------------------------------------------------
   Arranque y navegación
   ------------------------------------------------------------------ */
let CURRENT_TAB = 'builds';

function setTab(tab) {
  CURRENT_TAB = tab;
  document.querySelectorAll('#tabs button').forEach((b) => b.classList.toggle('active', b.dataset.view === tab));
  renderTab();
  requestAnimationFrame(() => I18N.apply(document));
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function renderTab() {
  switch (CURRENT_TAB) {
    case 'builds': VIEWS.renderBuilds(); break;
    case 'mat': try { MAT.render(); } catch (err) { console.error(err); document.getElementById('view').innerHTML = '<div class="panel"><h3>La mesa ha fallado al dibujarse</h3><p class="small muted">' + BOTSE.esc(err && err.message || err) + '</p><p class="small">Recarga la página; si persiste, pulsa «Reiniciar partida» en la pestaña Builds.</p></div>'; } break;
    case 'city': CITY.render(); break;
    case 'classes': VIEWS.renderClasses(); break;
    case 'races': VIEWS.renderRaces(); break;
    case 'skills': VIEWS.renderSkills(); break;
    case 'items': VIEWS.renderItems(); break;
    case 'rules': VIEWS.renderRules(); break;
    default: VIEWS.renderBuilds();
  }
}

// PWA: service worker (caché offline). Solo tiene sentido servido por http(s).
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js', { scope: './' })
      .catch((e) => console.warn('Service worker no registrado:', e && e.message));
    navigator.serviceWorker.ready.then((r) => r.active && r.active.postMessage('precache-assets'));
    // tras una actualización, el nuevo worker toma el control más tarde y necesita su propio aviso
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      const c = navigator.serviceWorker.controller;
      if (c) c.postMessage('precache-assets');
    });
  });
}

document.addEventListener('DOMContentLoaded', () => {
  I18N.init();
  document.querySelectorAll('[data-lang]').forEach((b) => b.addEventListener('click', () => {
    I18N.setLanguage(b.dataset.lang);
    renderTab();
    requestAnimationFrame(() => I18N.apply(document));
  }));
  // chip del valor objetivo: clic para editarlo
  document.addEventListener('click', (e) => {
    const chip = e.target.closest('[data-target-chip]');
    if (!chip) return;
    e.stopPropagation();
    const h2 = chip.closest('.row, div') && chip.parentElement ? chip.parentElement.querySelector('h2') : null;
    const name = h2 ? h2.textContent.trim() : '';
    const b = (BOTSE.D.characters || []).find((x) => x.name === name);
    if (b) VIEWS.editBuildTarget(b);
  });
  document.getElementById('tabs').addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (b) setTab(b.dataset.view);
  });
  // sesión pendiente de una campaña cargada/importada: se aplica antes de pintar
  try {
    const pend = localStorage.getItem('__botse_pending_session');
    if (pend) {
      localStorage.removeItem('__botse_pending_session');
      if (typeof window.__botseSetSession === 'function') window.__botseSetSession(JSON.parse(pend));
    }
  } catch (e) { console.warn('No se pudo restaurar la sesión de la campaña', e); }
  // atajos del manifest (?tab=mat|city|rules)
  try {
    const t = new URLSearchParams(location.search).get('tab');
    if (t) setTab(t);
  } catch (e) { /* sin soporte: se queda en Builds */ }
  renderTab();
  requestAnimationFrame(() => I18N.apply(document));
});
