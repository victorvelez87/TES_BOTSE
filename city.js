
/* ------------------------------------------------------------------
   BOTSE · Ciudad — encuentro de ciudad según el reglamento
   Provincias, acciones de ciudad (2 por encuentro), instructores y
   lugares de interés. Estado guardado en localStorage.
   ------------------------------------------------------------------ */
const CITY = (() => {
  const B = BOTSE;
  const h = B.esc;
  const el = (id) => document.getElementById(id);
  const KEY = 'botse_city_v1';
  const ACTIONS = 2;

  const PROVINCES = [
    { code: 'CN', name: 'Ciénaga Negra', exp: 'Core' },
    { code: 'CY', name: 'Cyrodiil', exp: 'Core' },
    { code: 'HR', name: 'Roca Alta', exp: 'Core' },
    { code: 'MW', name: 'Morrowind', exp: 'Core' },
    { code: 'SK', name: 'Skyrim', exp: 'Core' },
    { code: 'VW', name: 'Bosque Valen', exp: 'Valenwood' },
    { code: 'EW', name: 'Elsweyr', exp: 'Elsweyr' },
    { code: 'PM', name: 'Páramo del Martillo', exp: 'Hammerfell' },
    { code: 'ES', name: 'Estivalia', exp: 'Summerset' },
    { code: 'BV', name: 'Bosque Valen', exp: 'Valenwood' },
  ];

  const CITIES = {
    CN: ['Lilmoth', 'Stormhold', 'Gideon', 'Caravana viajera'],
    CY: ['Bruma', 'Chorrol', 'Skingrad', 'Kvatch', 'Caravana viajera'],
    HR: ['Daggerfall', 'Wayrest', 'Camlorn', 'Caravana viajera'],
    MW: ['Balmora', 'Vivec', 'Sadrith Mora', 'Caravana viajera'],
    SK: ['Whiterun', 'Riften', 'Windhelm', 'Solitude', 'Caravana viajera'],
    VW: ['Elden Root', 'Falinesti', 'Caravana viajera'],
    EW: ['Rimmen', 'Dune', 'Orcrest', 'Caravana viajera'],
    PM: ['Sentinel', 'Bergama', 'Caravana viajera'],
    ES: ['Alinor', 'Shimmerene', 'Lillandril', 'Caravana viajera'],
    BV: ['Elden Root', 'Falinesti', 'Caravana viajera'],
  };

  const CONSTELLATIONS = [
    { k: 'Mage', n: 'El Mago' },
    { k: 'Thief', n: 'El Ladrón' },
    { k: 'Warrior', n: 'El Guerrero' },
  ];

  const PLACES = [
    { k: 'shop', n: 'Tienda', d: 'Cartas de objeto común y legendario disponibles.' },
    { k: 'inn', n: 'Posada', d: 'Recupera todos los PS, limpia fatiga y estados, y recupera dados agotados y drenados.' },
    { k: 'board', n: 'Tablón de misiones', d: 'Misiones secundarias: 1 elegida por acción, máx. 4 activas en el grupo.' },
    { k: 'guild', n: 'Salón del gremio', d: 'Contacto con el gremio de la ciudad.' },
    { k: 'plaza', n: 'Plaza de la ciudad', d: 'Solo 1 vez por encuentro.' },
    { k: 'alchemy', n: 'Taller de alquimia', d: 'Recargar o rotar objetos gastados.' },
  ];

  const blank = () => ({
    province: 'CY', city: 'Bruma', guild: '', actions: ACTIONS, used: [],
    instructors: 4, blocked: [], pool: [], trained: [], log: [], plazaUsed: false,
    quests: [], shop: [], alchemy: [],
  });
  function load() {
    try { const o = JSON.parse(localStorage.getItem(KEY)); return o && o.v === 1 ? o : { v: 1, ...blank() }; }
    catch { return { v: 1, ...blank() }; }
  }
  function save(st) { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) { console.warn(e); } }
  let st = load();

  const actionsLeft = () => Math.max(0, ACTIONS - st.used.length);

  function spend(what) {
    if (actionsLeft() <= 0) { toast('No quedan acciones de ciudad en este encuentro'); return false; }
    st.used.push({ what, at: Date.now() });
    return true;
  }

  /** Líneas que puede robar el instructor: no las que ya tiene el aventurero, ni las de
   *  constelaciones bloqueadas. */
  function availableLines() {
    const sess = MAT.session;
    const owned = sess ? new Set(sess.dice.map((d) => B.findSkill(d.name, d.level)).filter(Boolean).map((s) => s.line)) : new Set();
    const blocked = new Set(st.blocked);
    return (B.D.lines || []).filter((l) => !owned.has(l.name) && !blocked.has(l.type) && !st.pool.includes(l.name));
  }

  function drawPool() {
    const avail = availableLines();
    const n = Math.max(0, Math.min(st.instructors, avail.length));
    const picked = [];
    const bag = avail.slice();
    for (let i = 0; i < n; i++) picked.push(bag.splice(Math.floor(Math.random() * bag.length), 1)[0].name);
    st.pool = picked;
    st.log.unshift({ t: Date.now(), msg: `Se sacan ${n} líneas de instructor: ${picked.join(', ') || 'ninguna'}` });
    save(st); render();
  }

  function trainLine(name) {
    const sess = MAT.session;
    if (!sess) { toast('Abre antes una build en la Mesa de juego'); return; }
    if (!st.pool.includes(name)) return;
    if (!spend(`Entrenar ${name}`)) return;
    st.pool = st.pool.filter((x) => x !== name);
    st.trained.push(name);
    st.log.unshift({ t: Date.now(), msg: `Entrenada la línea ${name}` });
    toast(`${name} entrenada`);
    save(st); render();
  }

  function doPlace(k) {
    if (k === 'plaza' && st.plazaUsed) { toast('La plaza solo se puede usar una vez por encuentro'); return; }
    if (!spend(PLACES.find((p) => p.k === k).n)) return;
    if (k === 'plaza') st.plazaUsed = true;
    if (k === 'inn') {
      if (MAT.innRest) { MAT.innRest(); st.log.unshift({ t: Date.now(), msg: 'Posada: descanso completo' }); }
      else st.log.unshift({ t: Date.now(), msg: 'Posada: no hay partida abierta en la mesa' });
    } else {
      st.log.unshift({ t: Date.now(), msg: `${PLACES.find((p) => p.k === k).n} usada` });
    }
    save(st); render();
  }

  function newEncounter() {
    st = { v: 1, ...blank(), province: st.province, city: st.city, guild: st.guild, instructors: st.instructors, blocked: st.blocked.slice() };
    save(st); render();
  }

  function render() {
    const v = el('view');
    const lines = st.pool.map((n) => B.linesByName[n]).filter(Boolean);
    v.innerHTML = `
      <div class="row" style="justify-content:space-between;margin-bottom:12px">
        <div>
          <h2 style="margin:0">Ciudad</h2>
          <p class="small muted" style="margin:2px 0 0">Encuentro de ciudad: ${actionsLeft()} de ${ACTIONS} acciones disponibles.</p>
        </div>
        <div class="row" style="gap:8px">
          <button class="btn sm" data-city="reset-actions">Reiniciar acciones</button>
          <button class="btn sm" data-city="new-enc">Nuevo encuentro</button>
        </div>
      </div>

      <div class="panel">
        <h3>Viaje y encuentro</h3>
        <div class="row" style="gap:10px;flex-wrap:wrap">
          <label class="small">Provincia<br>
            <select id="cprov" class="btn sm">${PROVINCES.map((p) => `<option value="${p.code}" ${st.province === p.code ? 'selected' : ''}>${p.code} · ${h(p.name)}${p.exp !== 'Core' ? ' (' + h(p.exp) + ')' : ''}</option>`).join('')}</select>
          </label>
          <label class="small">Ciudad<br>
            <select id="ccity" class="btn sm">${(CITIES[st.province] || ['Caravana viajera']).map((c) => `<option ${st.city === c ? 'selected' : ''}>${h(c)}</option>`).join('')}</select>
          </label>
          <label class="small">Gremio<br>
            <select id="cguild" class="btn sm"><option value="">—</option>${(B.D.guilds || []).map((g) => `<option ${st.guild === g.name ? 'selected' : ''}>${h(g.name)}</option>`).join('')}</select>
          </label>
        </div>
      </div>

      <div class="panel">
        <h3>Instructores</h3>
        <div class="row" style="gap:10px;flex-wrap:wrap;align-items:end">
          <label class="small">Marcadores que saca la ciudad<br>
            <input id="cinst" class="btn sm" type="number" min="0" max="12" value="${st.instructors}" style="width:80px">
          </label>
          <div class="small">Constelación atenuada (se excluye del robo):<br>
            ${CONSTELLATIONS.map((c) => `<label class="small" style="margin-right:10px"><input type="checkbox" data-const="${c.k}" ${st.blocked.includes(c.k) ? 'checked' : ''}> ${c.n}</label>`).join('')}
          </div>
          <button class="btn sm primary" data-city="draw">Sacar del pool</button>
        </div>
        <div class="row" style="gap:8px;margin-top:10px;flex-wrap:wrap">
          ${lines.length ? lines.map((l) => `<div class="sc" style="border:1px solid var(--line);border-radius:10px;padding:8px 10px;min-width:180px">
            <div class="row" style="justify-content:space-between"><b>${h(B.tr(l.name))}</b><span class="chip">${h(B.tr(l.type))}</span></div>
            <div class="tiny muted">${h(l.stat || '')} · ${h(l.battleForm || 'sin forma')}</div>
            <button class="btn sm" data-trainline="${h(l.name)}" ${actionsLeft() ? '' : 'disabled'}>Entrenar (1 acción)</button>
          </div>`).join('') : '<p class="small muted" style="margin:0">No hay líneas reveladas. Pulsa «Sacar del pool».</p>'}
        </div>
      </div>

      <div class="panel">
        <h3>Lugares de interés</h3>
        <div class="row" style="gap:8px;flex-wrap:wrap">
          ${PLACES.map((p) => `<button class="btn sm" data-place="${p.k}" ${actionsLeft() ? '' : 'disabled'} title="${h(p.d)}">${h(p.n)}</button>`).join('')}
        </div>
        <div id="citydetail" style="margin-top:10px"></div>
      </div>

      <div class="panel">
        <h3>Historial del encuentro</h3>
        ${st.log.length ? `<ul class="small">${st.log.slice(0, 30).map((l) => `<li>${new Date(l.t).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })} · ${h(l.msg)}</li>`).join('')}</ul>` : '<p class="small muted" style="margin:0">Todavía no has hecho nada en este encuentro.</p>'}
      </div>`;

    el('cprov').addEventListener('change', (e) => { st.province = e.target.value; st.city = (CITIES[st.province] || ['Caravana viajera'])[0]; save(st); render(); });
    el('ccity').addEventListener('change', (e) => { st.city = e.target.value; save(st); });
    el('cguild').addEventListener('change', (e) => { st.guild = e.target.value; save(st); });
    el('cinst').addEventListener('change', (e) => { st.instructors = Math.max(0, Math.min(12, Number(e.target.value) || 0)); save(st); });
    v.querySelectorAll('[data-const]').forEach((n) => n.addEventListener('change', () => {
      st.blocked = n.checked ? [...new Set([...st.blocked, n.dataset.const])] : st.blocked.filter((x) => x !== n.dataset.const);
      save(st); render();
    }));
    v.querySelectorAll('[data-city]').forEach((n) => n.addEventListener('click', () => {
      if (n.dataset.city === 'draw') drawPool();
      if (n.dataset.city === 'new-enc') newEncounter();
      if (n.dataset.city === 'reset-actions') { st.used = []; st.plazaUsed = false; st.log.unshift({ t: Date.now(), msg: 'Acciones reiniciadas' }); save(st); render(); }
    }));
    v.querySelectorAll('[data-trainline]').forEach((n) => n.addEventListener('click', () => trainLine(n.dataset.trainline)));
    v.querySelectorAll('[data-place]').forEach((n) => n.addEventListener('click', () => { doPlace(n.dataset.place); showPlace(n.dataset.place); }));
  }

  function showPlace(k) {
    const box = el('citydetail');
    if (!box) return;
    const p = PLACES.find((x) => x.k === k);
    let extra = '';
    if (k === 'shop') {
      const items = (B.D.items || []).slice(0, 12);
      extra = `<div class="row" style="gap:6px;flex-wrap:wrap">${items.map((i) => `<span class="chip">${h(B.tr(i.name))} · ${h(B.tr(i.rarity) || '')}</span>`).join('')}</div>`;
    } else if (k === 'board') {
      const qs = (B.D.side_quests || []).slice(0, 8);
      extra = `<div class="row" style="gap:6px;flex-wrap:wrap">${qs.map((q) => `<span class="chip">${h(q.name || q.title || 'Misión')}</span>`).join('') || '<span class="small muted">Sin misiones en los datos.</span>'}</div>`;
    } else if (k === 'inn') {
      extra = '<p class="small">Todos los PS recuperados, fatiga y estados limpiados, dados agotados y drenados recuperados en la mesa.</p>';
    } else if (k === 'alchemy') {
      extra = '<p class="small">Revisa los objetos gastados de la mesa y márcalos como refrescados.</p>';
    }
    box.innerHTML = `<div class="panel" style="margin:0;background:#12141a"><b>${h(p.n)}</b><p class="small muted" style="margin:4px 0">${h(p.d)}</p>${extra}</div>`;
  }

  return { render };
})();
