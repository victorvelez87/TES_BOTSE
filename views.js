/* ------------------------------------------------------------------
   Vistas de consulta: Builds, detalle de build, Clases, Razas,
   Habilidades, Objetos y Reglas
   ------------------------------------------------------------------ */
const VIEWS = (() => {
  const B = BOTSE;
  const h = B.esc;
  const el = (id) => document.getElementById(id);

  /* =========================== BUILD LIST =========================== */
  const buildListState = { expansion: '', q: '', constellation: '', className: '', race: '', line: '', author: '', sort: 'xp' };

  function buildCard(b) {
    const race = B.buildRace(b);
    const cls = B.buildClass(b);
    const lines = B.buildLines(b);
    const constName = cls ? cls.type : '';
    const constClass = constName === 'Mage' ? 'mage' : constName === 'Thief' ? 'thief' : constName === 'Warrior' ? 'warrior' : '';
    const p = B.portrait(race ? race.name : '', b.portrait || 1);
    const barColor = constName === 'Mage' ? 'var(--mage)' : constName === 'Thief' ? 'var(--thief)' : constName === 'Warrior' ? 'var(--warrior)' : 'var(--line2)';
    return `<article class="bcard" data-build="${b.id}">
      ${p ? `<div class="portrait" style="background-image:url('${p}')"></div>` : ''}
      <div class="veil"></div>
      <div class="classbar" style="background:${barColor}"></div>
      ${constName ? `<div class="const">${h(constName)}</div>` : ''}
      <div class="xp">${b.xp != null ? b.xp + ' XP' : ''}</div>
      <div class="bc-in">
        <div class="bname">${h(b.name)}</div>
        <div class="bmeta">${h(race ? B.tr(race.name) : '—')} · ${h(cls ? B.tr(cls.name) : 'Sin clase')}${b.classUpgrade ? ' · ' + h(b.classUpgrade === 'Master' ? 'Maestro' : 'Novato') : ''}</div>
        ${b.author ? `<div class="bauthor">por ${h(b.author)}</div>` : ''}
        ${(() => { const ex = B.buildExpansions(b); const core = B.isCoreOnly(b);
          return core
            ? `<div class="exptag core" title="Solo necesita la caja base">◈ Caja base</div>`
            : `<div class="exptag" title="Necesita: ${h(ex.map(B.expName).join(', '))}">◈ ${h(ex.filter((e) => e !== 'Core').map(B.expName).join(' + '))}</div>`; })()}
        <div class="blines">${lines.slice(0, 4).map((l) => `<span>${h(l)}</span>`).join('')}</div>
      </div>
    </article>`;
  }

  function renderBuilds() {
    const v = el('view');
    const chars = B.D.characters || [];
    const consts = ['Mage', 'Thief', 'Warrior'];
    v.innerHTML = `
      <div class="row" style="margin-bottom:14px">
        <div>
          <h2>Builds de la comunidad</h2>
          <p class="muted small" style="margin:0">${chars.length} personajes públicos importados de <a href="https://app.botse-helper.com/characters" target="_blank" rel="noopener">app.botse-helper.com/characters</a>. Elige una build para ver todo su detalle y jugarla en la mesa.</p>
        </div>
      </div>
      <div class="filters">
        <div class="searchbar"><input type="search" id="bq" placeholder="Buscar por nombre, clase, raza o habilidad…" value="${h(buildListState.q)}"></div>
        <div class="seg" id="bconst">
          <button data-v="" class="${!buildListState.constellation ? 'on' : ''}">Todas</button>
          ${consts.map((c) => `<button data-v="${c}" class="${buildListState.constellation === c ? 'on' : ''}">${c === 'Mage' ? 'Mago' : c === 'Thief' ? 'Ladrón' : 'Guerrero'}</button>`).join('')}
        </div>
        <select id="bclass"><option value="">Todas las clases</option>${[...new Set((B.D.classes || []).map((c) => c.name))].sort().map((n) => `<option value="${h(n)}" ${buildListState.className === n ? 'selected' : ''}>${h(B.tr(n))}</option>`).join('')}</select>
        <select id="brace"><option value="">Todas las razas</option>${(B.D.races || []).map((r) => `<option value="${r.id}" ${String(buildListState.race) === String(r.id) ? 'selected' : ''}>${h(B.tr(r.name))}</option>`).join('')}</select>
        <select id="bline"><option value="">Todas las líneas</option>${(B.D.lines || []).map((l) => `<option value="${h(l.name)}" ${buildListState.line === l.name ? 'selected' : ''}>${h(B.tr(l.name))}</option>`).join('')}</select>
        <select id="bexp"><option value="">Todas las expansiones</option>
          <option value="__core" ${buildListState.expansion === '__core' ? 'selected' : ''}>◈ Solo caja base</option>
          ${[...new Set((B.D.characters || []).flatMap((c) => B.buildExpansions(c)).filter((e) => e !== 'Core'))].sort().map((e) => `<option value="${h(e)}" ${buildListState.expansion === e ? 'selected' : ''}>Necesita ${h(B.expName(e))}</option>`).join('')}
        </select>
        <select id="bauthor"><option value="">Todos los autores</option>${[...new Set((B.D.characters || []).map((c) => c.author).filter(Boolean))].sort((a, b) => a.localeCompare(b)).map((n) => `<option ${buildListState.author === n ? 'selected' : ''}>${h(n)}</option>`).join('')}</select>
        <select id="bsort">
          <option value="xp" ${buildListState.sort === 'xp' ? 'selected' : ''}>Más XP</option>
          <option value="name" ${buildListState.sort === 'name' ? 'selected' : ''}>Nombre A-Z</option>
          <option value="id" ${buildListState.sort === 'id' ? 'selected' : ''}>Más recientes</option>
        </select>
      </div>
      <div class="builds-grid" id="bgrid"></div>`;

    const grid = el('bgrid');
    function paint() {
      const q = buildListState.q.toLowerCase().trim();
      let list = chars.filter((b) => {
        const cls = B.buildClass(b), race = B.buildRace(b);
        const constName = cls ? cls.type : '';
        if (buildListState.constellation && constName !== buildListState.constellation) return false;
        if (buildListState.className && (!cls || cls.name !== buildListState.className)) return false;
        if (buildListState.race && String(b.race) !== String(buildListState.race)) return false;
        if (buildListState.line && !B.buildLines(b).includes(buildListState.line)) return false;
        if (buildListState.author && b.author !== buildListState.author) return false;
        if (buildListState.expansion === '__core') { if (!B.isCoreOnly(b)) return false; }
        else if (buildListState.expansion && !B.buildExpansions(b).includes(buildListState.expansion)) return false;
        if (q) {
          const hay = [b.name, b.author, cls && cls.name, cls && B.tr(cls.name), race && race.name, race && B.tr(race.name), B.buildLines(b).join(' '), B.buildLines(b).map((x) => B.tr(x)).join(' '), (b.mat || []).flat().join(' ')].join(' ').toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      });
      list.sort((a, b) => {
        if (buildListState.sort === 'name') return a.name.localeCompare(b.name);
        if (buildListState.sort === 'id') return b.id - a.id;
        return (b.xp || 0) - (a.xp || 0);
      });
      grid.innerHTML = list.length ? list.map(buildCard).join('')
        : `<div class="empty" style="grid-column:1/-1">No hay builds que coincidan con esos filtros.</div>`;
      grid.querySelectorAll('[data-build]').forEach((n) => n.addEventListener('click', () => openBuild(+n.dataset.build)));
    }
    paint();

    el('bq').addEventListener('input', (e) => { buildListState.q = e.target.value; paint(); });
    el('bconst').addEventListener('click', (e) => {
      const btn = e.target.closest('button'); if (!btn) return;
      buildListState.constellation = btn.dataset.v;
      el('bconst').querySelectorAll('button').forEach((b) => b.classList.toggle('on', b === btn));
      paint();
    });
    ['bclass', 'brace', 'bline', 'bauthor', 'bsort', 'bexp'].forEach((id) => el(id).addEventListener('change', (e) => {
      const key = { bclass: 'className', brace: 'race', bline: 'line', bauthor: 'author', bsort: 'sort', bexp: 'expansion' }[id];
      buildListState[key] = e.target.value; paint();
    }));
  }

  /* =========================== BUILD DETAIL =========================== */
  let currentBuild = null;

  /** Chip del valor objetivo de la build: visible junto al nombre y editable.
   *  El objetivo vive en la ficha (b.target); si no existe se usa la Salud de la build. */
  function buildTarget(b) {
    if (!b) return 0;
    const saved = B.store.loadTargets ? B.store.loadTargets()[b.id] : null;
    if (saved != null) return Number(saved) || 0;
    if (b.target != null && b.target !== '') return Number(b.target) || 0;
    return B.buildStats(b).health || 0;
  }
  function targetChipHtml(b, editable) {
    const t = buildTarget(b);
    return `<span class="chip target" data-target-chip title="Valor objetivo de esta build${editable ? ' · clic para cambiarlo' : ''}">
      🎯 Objetivo ${t}${editable ? '<span class="tedit">✎</span>' : ''}</span>`;
  }
  function editBuildTarget(b) {
    const now = buildTarget(b);
    const v = window.prompt(`Valor objetivo de «${b.name}» (por ejemplo, la Salud máxima que busca la build):`, String(now));
    if (v == null) return;
    const n = Math.max(0, Math.round(Number(String(v).replace(',', '.')) || 0));
    const list = B.store.loadTargets ? B.store.loadTargets() : null;
    if (list) { list[b.id] = n; B.store.saveTargets(list); } else { b.target = n; }
    if (typeof toast === 'function') toast(`Objetivo de ${b.name}: ${n}`);
    renderTab();
  }

  function statPills(st) {
    return `<div class="statpills">
      <div class="statpill hp"><b>${st.health}</b><span>Salud</span></div>
      <div class="statpill st"><b>${st.stamina}</b><span>Aguante</span></div>
      <div class="statpill mg"><b>${st.magicka}</b><span>Magia</span></div>
      <div class="statpill cb"><b>${st.combat}</b><span>Combate</span></div>
      <div class="statpill cd"><b>${st.cooldown}</b><span>Enfriamiento${st.cooldownRace != null && st.cooldownRace !== st.cooldown ? ` <span class="tiny muted">(raza ${st.cooldownRace})</span>` : ''}</span></div>
    </div>`;
  }

  // dados de Combate (Lv.1) reutilizados por el mat y el modal
  const combatDice = [B.findSkill('Combat Offensive', 1) || B.findSkill('Combat Defensive', 1)].filter(Boolean);

  function botseStatToken(stat) {
    const icons = {
      Health: { cls: 'text-red-300', path: '<path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/>', name: 'Salud' },
      Stamina: { cls: 'text-emerald-300', path: '<path d="M13.5 2L4 13.5h6.5L9.5 22 20 10.5h-6.5l1-8.5z"/>', name: 'Aguante' },
      Magicka: { cls: 'text-blue-300', path: '<path d="M12 2C13.1 7.7 16.3 10.9 22 12c-5.7 1.1-8.9 4.3-10 10-1.1-5.7-4.3-8.9-10-10 5.7-1.1 8.9-4.3 10-10z"/>', name: 'Magia' }
    };
    const icon = icons[stat];
    if (!icon) return '';
    return `<div class="botse-token ${icon.cls} is-trained" aria-label="${icon.name}"><svg class="token-icon" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">${icon.path}</svg></div>`;
  }

  function slotHtml(v, rowIdx, colIdx) {
    const c = B.parseCell(v);
    if (c.kind === 'empty') return `<div class="slot"></div>`;
    if (c.kind === 'stat' && c.upgrade && c.stat === 'Combat') {
      const cd = combatDice[0] || null;
      const face = cd && cd.faces && cd.faces[0] ? B.iconUrl(cd.faces[0].icon) : null;
      const SKc = B.dieSkin('Combat Offensive');
      return `<div class="slot filled die combat ${SKc.cls}" style="${SKc.style}" data-combat="1" title="Dado de Combate (Lv.1)">
        ${face ? `<img src="${face}" alt="">` : `<span class="tiny">Combate</span>`}<span class="plus">+1</span>
      </div>`;
    }
    if (c.kind === 'stat') return `<div class="slot token ${B.STAT_COLOR[c.stat]}"${c.upgrade ? ` title="+1 ${h(B.STAT_ES[c.stat])} entrenado"` : ''}>${c.upgrade ? botseStatToken(c.stat) : B.STAT_ES[c.stat]}</div>`;
    if (c.kind === 'label') return `<div class="slot token line">${h(c.text)}</div>`;
    const sk = B.skillForCell(c);
    const face = sk && sk.faces && sk.faces[0] ? B.iconUrl(sk.faces[0].icon) : null;
    const SKs = B.dieSkin((sk && sk.line) || B.dieLine(c.name, c.level));
    return `<div class="slot filled die ${SKs.cls}" style="${SKs.style}" data-skill="${h(c.name)}" data-level="${c.level}" title="Lv.${c.level} ${h(B.tr(c.name))}">
      <span class="lvl">${c.level}</span>${face ? `<img src="${face}" alt="">` : `<span class="tiny">${h(B.tr(c.name))}</span>`}
    </div>`;
  }

  function matHtml(mat) {
    return `<div class="matwrap">` + B.ROW_STATS.map((stat, r) => {
      const row = mat[r];
      const lineLeft = B.linesByName[row[0]] ? row[0] : '';
      const lineRight = B.linesByName[row[7]] ? row[7] : '';
      return `<div class="matrow">
        <div class="rowname"><span>${h(stat === 'Combat' ? (lineLeft || 'Combate') : B.STAT_ES[stat])}</span>
          <span class="tiny muted">${h([lineLeft, lineRight].filter(Boolean).join(' · '))}</span></div>
        <div class="slots">
          ${[1, 2, 3, 4, 5, 6].map((c) => slotHtml(row[c], r, c)).join('')}
        </div>
      </div>`;
    }).join('') + `</div>`;
  }

  const STAT_SVG_CHIP = {
    Health: '<path d="M12 21s-8-4.9-8-10.2A4.8 4.8 0 0 1 12 7a4.8 4.8 0 0 1 8 3.8C20 16.1 12 21 12 21z"/>',
    Stamina: '<path d="M13.5 2 5 13h5l-1.5 9L19 10h-5.5l1.5-8z"/>',
    Magicka: '<path d="M12 2c2.6 3.2 5.5 6.2 5.5 10A5.5 5.5 0 0 1 12 17.5 5.5 5.5 0 0 1 6.5 12C6.5 8.2 9.4 5.2 12 2z"/><circle cx="12" cy="20" r="1.6"/>',
    Combat: '<path d="M3 21l4-1 9.5-9.5-3-3L4 17l-1 4zM17.5 2.5 14 6l3.5 3.5L21 6z"/>'
  };
  const STAT_SVG_COLOR = { Health: '#ef7d6b', Stamina: '#7fcb98', Magicka: '#7fa8ea', Combat: '#e4e4e4' };
  const statSvg = (st) => `<svg class="sticon chipst" viewBox="0 0 24 24" fill="${STAT_SVG_COLOR[st]}"><g>${STAT_SVG_CHIP[st]}</g></svg>`;
  const typeIcon = (t) => (B.ITEM_TYPE_ICON[t] ? `<img class="typeicon" src="${B.iconUrl(B.ITEM_TYPE_ICON[t]) || ''}" alt="">` : '');
  function abilityBlock(a, isInnate) {
    return `<div class="ability ${isInnate ? 'innate' : ''}">
      <div class="an rev">${a.cost ? `<span class="ten">${a.cost} tenacidad</span>` : '<span class="ten">—</span>'}<b>${h(a.name || 'Habilidad innata')}</b></div>
      <p>${a.text.replace(/\n/g, '<br>')}</p>
      ${a.upgrade ? `<p class="tiny" style="color:var(--gold2)">Mejora (Maestro): ${a.upgrade}</p>` : ''}
    </div>`;
  }

  const TYPE_ICON = { 'Instant': '/icons/ui/instant.svg', 'Active Slot': '/icons/ui/active-slot.svg', 'Drained': '/icons/ui/drained.svg', 'Status Effect': '/icons/ui/status-effect.svg' };
  const typeBadgeIcon = (t) => (TYPE_ICON[t] ? `<img class="badgeicon" src="${B.iconUrl(TYPE_ICON[t]) || ''}" alt="">` : '');
  // Caras de los dados de Combate (Lv.1): 1 sin efecto, 4 de 1 daño, 1 de 2 daños.
  // El dado es el mismo sirva para atacar o para defender: no se separan en «offensive»
  // y «defensive»; la decisión (agotarlo para hacer daño o llevarlo a un slot activo
  // para prevenir daño) se toma al lanzarlo.
  const COMBAT_SKILL = 'Combat Offensive';   // fila de referencia de la línea Combat (mismas caras)
  function combatSkill() { return B.findSkill(COMBAT_SKILL, 1) || B.findSkill('Combat Defensive', 1); }
  function combatFacesHtml(/* mode: se conserva por compatibilidad, ya no distingue */) {
    const sk = combatSkill();
    const faces = sk && sk.faces && sk.faces.length ? sk.faces : [
      { icon: '/icons/skills/combat/combat-icon-1.png', sides: 4 },
      { icon: '/icons/skills/combat/combat-icon-2.png', sides: 1 },
      { icon: '/icons/skills/tenacity-icon.png', sides: 1 },
    ];
    return `<div class="facegrid" style="--face-count:${faces.length};margin-top:6px;${lineVars((sk && sk.line) || 'Combat Offensive')}">
      ${faces.map((f) => `<div class="facebox line-box">
        <div class="diebox"><div class="die-face ldie${lineOnDark((sk && sk.line) || 'Combat Offensive') ? ' ldark' : ''}"><img src="${B.iconUrl(f.icon) || ''}" alt="">${f.sides ? `<span class="sides">×${f.sides}</span>` : ''}</div><span class="prob">${f.sides ? (Math.round((f.sides / 6) * 1000) / 10) + '%' : ''}</span></div>
        <div class="ftxt">${f.ability && f.ability.description ? h(B.cleanText(B.tr(f.ability.description))) : '<span class="muted">Sin efecto</span>'}</div>
      </div>`).join('')}
    </div>`;
  }

  function combatDiceDescHtml() {
    return `<div class="combatdesc">
      <div class="cd-row">
        <div class="cd-h"><img class="badgeicon" src="${B.iconUrl('/icons/ui/instant.svg') || ''}" alt="">Un solo dado de Combate, dos usos</div>
        <p class="small">Se lanzan en cualquier forma de combate salvo Magia. Con el resultado ya obtenido decides qué hacer con el dado: <b>agotarlo para hacer daño</b> o <b>llevarlo a un slot activo</b> para usar ese mismo valor como prevención cuando recibas daño. Caras: <b>1 sin efecto · 4 de 1 daño · 1 de 2 daños</b>.</p>
        ${combatFacesHtml()}
      </div>
    </div>`;
  }

  /** Estilo en línea con la paleta de la rama de habilidades. */
  function lineVars(line) {
    const c = B.lineColour(line);
    return `--dm:${c.main};--dd:${c.deep};--di:${c.ink}`;
  }
  /** ¿el color de la rama es oscuro? → el icono del dado va en blanco */
  function lineOnDark(line) {
    return B.luminance(B.lineColour(line).main) <= 0.42;
  }

  function diceDetailHtml(sk) {
    if (!sk) return '';
    const totalFaces = (sk.faces || []).reduce((n, f) => n + (f.sides || 0), 0);
    return `<div class="ability" style="${lineVars(sk.line)}">
      <div class="an"><b><span class="linebar"></span><img class="lineicon sm" src="${B.iconUrl(B.lineIcon(sk.line)) || ''}" alt="">Lv.${sk.level} ${h(B.tr(sk.name))}</b><span class="tagline">${h(B.tr(sk.line))} · ${sk.qty} ${sk.qty === 1 ? 'dado' : 'dados'} en reserva · ${totalFaces} caras</span></div>
      ${(sk.ability || []).map((a) => `<p>${a.ability && a.ability.type ? `<span class="badge-type t-${a.ability.type === 'Active Slot' ? 'active' : a.ability.type === 'Drained' ? 'drained' : 'instant'}">${typeBadgeIcon(a.ability.type)}${h(B.tr(a.ability.type))}</span> ` : ''}${h(B.cleanText(B.tr(a.ability && a.ability.description)))}</p>`).join('')}
      <div class="facegrid" style="--face-count:${(sk.faces || []).length};margin-top:8px">
        ${(sk.faces || []).map((f) => `<div class="facebox line-box">
          <div class="diebox"><div class="die-face ldie${lineOnDark(sk.line) ? ' ldark' : ''}"><img src="${B.iconUrl(f.icon) || ''}" alt="">${f.sides ? `<span class="sides">×${f.sides}</span>` : ''}</div><span class="prob">${f.sides ? (Math.round((f.sides / 6) * 1000) / 10) + '%' : ''}</span></div>
          <div class="ftxt">${f.ability && f.ability.description ? h(B.cleanText(B.tr(f.ability.description))) : '<span class="muted">Sin efecto</span>'}</div>
        </div>`).join('')}
      </div>
    </div>`;
  }

  function openBuild(id) {
    const b = (B.D.characters || []).find((x) => x.id === id);
    if (!b) return;
    currentBuild = b;
    const race = B.buildRace(b);
    const cls = B.buildClass(b);
    const mode = 'novice';
    const ca = B.classAbilities(cls, mode);
    const mat = B.normalizeMat(b.mat);
    const st = B.buildStats(b);
    const lines = B.buildLines(b);
    const items = b.items || [];
    const ready = items.filter((i) => i.active);
    const pack = items.filter((i) => !i.active);
    const p = B.portrait(race ? race.name : '', b.portrait || 1);

    const raceAb = [race.ability, race.ability2].filter(Boolean).map((x) => B.splitNamed(B.tr(x)));
    const plan = (b.upgradePlan || []).filter((u) => u.kind === 'mat' && u.value);

    const v = el('view');
    v.innerHTML = `
      <div class="row" style="margin-bottom:12px">
        <button class="btn sm ghost" id="backBuilds">← Builds</button>
        <div class="grow"></div>
        <button class="btn primary" id="playBuild">▶ Jugar esta build</button>
      </div>
      <div class="panel">
        <div class="detail-head">
          ${p ? `<div class="ph" style="background-image:url('${p}')"></div>` : ''}
          <div class="grow" style="min-width:260px">
            <div class="row" style="gap:8px">
              <h2 style="margin:0">${h(b.name)}</h2>
              ${targetChipHtml(b, true)}
              ${cls ? `<span class="chip ${cls.type === 'Mage' ? 'mage' : cls.type === 'Thief' ? 'thief' : 'warrior'}">${h(B.tr(cls.name))}</span>` : ''}
              <span class="chip">${h(b.classUpgrade === 'Master' ? 'Maestro' : 'Novato')}</span>
              ${b.xp != null ? `<span class="chip gold">${b.xp} XP</span>` : ''}
              ${(() => { const ex = B.buildExpansions(b); return B.isCoreOnly(b)
                ? `<span class="chip core" title="Solo necesita la caja base">◈ Caja base</span>`
                : `<span class="chip exp" title="Expansiones necesarias">◈ ${h(ex.filter((e) => e !== 'Core').map(B.expName).join(' + '))}</span>`; })()}
            </div>
            <p class="muted small" style="margin:6px 0 10px">${h(race ? B.tr(race.name) : '—')} · ${h(cls ? B.tr(cls.type) : '')} · Líneas: ${h(lines.map((x) => B.tr(x)).join(', ') || '—')}${b.author ? ' · autor: ' + h(b.author) : ''}</p>
            ${statPills(st)}
          </div>
          <div style="min-width:220px">
            <dl class="kv">
              <dt>Autor</dt><dd>${b.author ? h(b.author) : '—'}</dd>
              <dt>Raza</dt><dd>${h(race ? B.tr(race.name) : '—')}</dd>
              <dt>Clase</dt><dd>${h(cls ? B.tr(cls.name) : '—')}</dd>
              <dt>Forma</dt><dd>${h(b.battleForm ? (B.FORM_ES[b.battleForm] || b.battleForm) : '—')}</dd>
              <dt>Tenacidad</dt><dd>${b.tenacity != null ? b.tenacity : '—'}</dd>
              <dt>Objetos</dt><dd>${ready.length} listos · ${pack.length} en mochila</dd>
              <dt>Expansiones</dt><dd>${B.buildExpansions(b).map((e) => B.expName(e)).join(' · ')}</dd>
            </dl>
          </div>
        </div>
      </div>

      <div class="panel">
        <h3>Mat del aventurero</h3>
        <p class="muted small" style="margin:0 0 8px">Así empiezas al jugar: atributos de raza (<b>${race ? race.health : '—'}</b> Salud · <b>${race ? race.stamina : '—'}</b> Aguante · <b>${race ? race.magicka : '—'}</b> Magia) y enfriamiento <b>${st.cooldown}</b>. Los tokens «+1» del mat se entrenan con XP hasta el objetivo de la build.</p>
        ${matHtml(mat)}
        <p class="tiny muted" style="margin-top:10px">Cada fila tiene 6 huecos cuadrados entre sus dos ranuras circulares. Los tokens «+1» suben el atributo; los dados de habilidad se colocan por nivel.</p>
      </div>

      <div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(320px,1fr))">
        <div class="panel">
          <h3>Raza · ${h(race ? B.tr(race.name) : '—')}</h3>
          ${race ? `<div class="row" style="margin-bottom:10px">${statPills({ health: race.health, stamina: race.stamina, magicka: race.magicka, combat: race.combat, cooldown: race.cooldown })}</div>` : ''}
          <div class="ability-list">
            ${raceAb.map((a) => `<div class="ability"><div class="an"><b>${h(B.tr(a.name))}</b></div><p>${a.text.replace(/\n/g, '<br>')}</p></div>`).join('')}
          </div>
        </div>
        <div class="panel">
          <h3>Clase · ${h(cls ? B.tr(cls.name) : '—')} (${mode === 'master' ? 'Maestro' : 'Novato'})</h3>
          <div class="ability-list">
            ${ca.innate ? `<div class="ability innate"><div class="an"><b>Habilidad innata</b></div><p>${ca.innate.replace(/\n/g, '<br>')}</p></div>` : ''}
            ${ca.abilities.map((a) => abilityBlock(a)).join('')}
          </div>
          ${ca.upgrade ? `<p class="small" style="margin-top:10px;color:var(--gold2)">Ascenso a Maestro: ${ca.upgrade}</p>` : ''}
        </div>
      </div>

      <div class="panel">
        <h3>Dados de la build</h3>
        <div class="ability-list">
          ${[...new Set(B.matDice(mat).map((d) => `${d.level}|${d.name}`))].map((k) => {
            const [lvl, nm] = k.split('|');
            return diceDetailHtml(B.findSkill(nm, +lvl));
          }).join('') || '<p class="muted">Esta build no tiene dados en el mat.</p>'}
        </div>
      </div>

      ${B.combatSlots(mat) ? `<div class="panel">
        <h3>Dados de Combate</h3>
        <p class="muted small" style="margin:0 0 8px">La línea Combat del mat: ${B.combatSlots(mat)} huecos «+1 Combat». Cada mejora de la fila cuesta lo que marca su columna: 1, 1, 2, 2, 3, 3 PE por orden.</p>
        ${combatDiceDescHtml()}
      </div>` : ''}

      ${items.length ? `<div class="panel">
        <h3>Objetos (${items.length})</h3>
        <div class="grid" style="grid-template-columns:repeat(auto-fill,minmax(300px,1fr))">
          ${items.map((i) => `<div class="item-card ${i.rarity === 'Legendary' ? 'legendary' : ''}">
            <div class="ih"><b>${typeIcon(i.type)}${h(B.tr(i.name))}</b><span class="tagline">${h(B.ITEM_TYPE_ES[i.type] || i.type)}${i.active ? ' · listo' : ' · mochila'}</span></div>
            <p>${h(B.cleanText(B.tr(i.effect))).replace(/\n/g, '<br>')}</p>
            ${i.overtax_effect ? `<div class="ot"><b>Sobrecarga:</b> ${h(B.cleanText(B.tr(i.overtax_effect)))}</div>` : ''}
          </div>`).join('')}
        </div>
      </div>` : ''}

      ${plan.length ? `<div class="panel">
        <h3>Plan de mejoras</h3>
        <div class="row">${plan.map((u) => `<span class="chip gold">${h(u.value)}</span>`).join('')}</div>
      </div>` : ''}

      ${b.notes ? `<div class="panel"><h3>Notas</h3><p class="small">${h(B.cleanText(b.notes)).replace(/\n/g, '<br>')}</p></div>` : ''}
      ${guideHtml(b)}
    `;

    el('backBuilds').addEventListener('click', () => { setTab('builds'); });
    el('playBuild').addEventListener('click', () => MAT.startWithBuild(b.id));

    // clic en un dado del mat -> ficha del dado
    v.querySelectorAll('.slot.die').forEach((n) => n.addEventListener('click', () => {
      if (n.dataset.combat) { showDiceModal(null, 'combat'); return; }
      const sk = B.findSkill(n.dataset.skill, +n.dataset.level);
      showDiceModal(sk);
    }));
  }

  function guideSection(title, icon, items, tag) {
    if (!items || !items.length) return '';
    return `<div class="guide-sec">
      <h4>${icon} ${title}</h4>
      <ol class="guide-list">
        ${items.map((it) => `<li><a class="ts" href="https://www.youtube.com/watch?v=${h(it.vid)}&t=${tsSeconds(it.t)}" target="_blank" rel="noopener">${h(it.t)}</a><span>${h(it.text)}</span></li>`).join('')}
      </ol>
      ${tag ? `<p class="muted small">${tag}</p>` : ''}
    </div>`;
  }

  function tsSeconds(ts) {
    const p = String(ts || '0:00').split(':').map(Number);
    return p.length === 3 ? p[0] * 3600 + p[1] * 60 + p[2] : (p[0] || 0) * 60 + (p[1] || 0);
  }

  function guideHtml(b) {
    const g = b.guide;
    if (!g) return b.video ? `<div class="panel"><h3>Vídeo de la build</h3><a class="btn" href="${h(b.video)}" target="_blank" rel="noopener">Ver vídeo</a></div>` : '';
    const vid = g.videoId;
    const core = (g.core || []).map((x) => ({ ...x, vid }));
    const prog = (g.progress || []).map((x) => ({ ...x, vid }));
    const tips = (g.tips || []).map((x) => ({ ...x, vid }));
    return `<div class="panel guide">
      <div class="row" style="justify-content:space-between;align-items:center">
        <h3>🎥 Guía en vídeo</h3>
        <a class="btn sm" href="${h(b.video)}" target="_blank" rel="noopener">Ver vídeo completo</a>
      </div>
      <p class="muted small" style="margin:0 0 10px">Resumen sacado de la transcripción de la guía original${g.source ? ` (<a href="${h(g.source)}" target="_blank" rel="noopener">transcripción</a>)` : ''}. Cada minuto enlaza al punto exacto del vídeo.</p>
      ${guideSection('Cómo crear el core de la build', '🧱', core, 'Atributos, reparto de dados y línea de habilidad inicial: con esto la build funciona desde el primer combate.')}
      ${guideSection('Cómo avanzar comprando skills', '📈', prog, 'Orden de entrenamiento de dados y skills hasta completar la build.')}
      ${guideSection('Consejos', '💡', tips, '')}
      ${(!core.length && !prog.length && !tips.length) ? '<p class="muted small">La transcripción no ha dado apartados utilizables para esta build.</p>' : ''}
    </div>`;
  }

  function showDiceModal(sk, kind) {
    if (kind === 'combat') {
      const off = combatSkill();
      const wrap = document.createElement('div');
      wrap.className = 'picker';
      wrap.innerHTML = `<div class="picker-in">
        <div class="row" style="justify-content:space-between"><h3>Dado de Combate <span class="tagline">línea Combat · Lv.1</span></h3>
        <button class="btn sm" data-close>✕</button></div>
        <div class="ability-list">
          <p class="muted small" style="margin:0 0 6px">Los dados de Combate no son un atributo: son los dados de la línea de habilidad <b>Combat</b>. Cada hueco «+1 Combate» del mat entrena un dado más. Como en el resto de filas, el coste lo marca la columna: <b>1.ª y 2.ª mejora = 1 PE · 3.ª y 4.ª = 2 PE · 5.ª y 6.ª = 3 PE</b> (los dados que da la raza no se pagan). La línea Combat no se puede desentrenar, pero sus dados sí pueden desentrenarse en la Fase de Recompensa.</p>
          ${combatDiceDescHtml()}
          ${off ? diceDetailHtml(off) : ''}
        </div>
      </div>`;
      document.body.appendChild(wrap);
      wrap.addEventListener('click', (e) => { if (e.target === wrap || e.target.closest('[data-close]')) wrap.remove(); });
      return;
    }
    if (!sk) return;
    const wrap = document.createElement('div');
    wrap.className = 'picker';
    wrap.innerHTML = `<div class="picker-in">
      <div class="row" style="justify-content:space-between"><h3>Lv.${sk.level} ${h(B.tr(sk.name))} <span class="tagline">${h(B.tr(sk.line))}</span></h3>
      <button class="btn sm" data-close>✕</button></div>
      <div class="ability-list">${diceDetailHtml(sk)}</div>
    </div>`;
    document.body.appendChild(wrap);
    wrap.addEventListener('click', (e) => { if (e.target === wrap || e.target.closest('[data-close]')) wrap.remove(); });
  }

  /* =========================== CLASSES =========================== */
  const classState = { q: '', type: '', mode: 'novice' };
  /** Tabla de mapeo rama → colores (para revisar y ajustar tonos). */
  function palettePanelHtml() {
    const rows = (B.D.lines || []).map((l) => {
      const c = B.lineColour(l.name);
      return `<div class="palettecard" title="${h(B.tr(l.name))} · ${h(c.tw)}">
        <span class="sw" style="background:linear-gradient(160deg,${c.main},${c.deep})"></span>
        <span><span class="nm" style="color:${c.main}">${h(B.tr(l.name))}</span><br><span class="tw">${h(c.tw)} · ${c.main} · ${c.deep} · texto ${c.ink}</span></span>
      </div>`;
    }).join('');
    return `<div class="panel">
      <h3 style="margin:0 0 4px">Colores de las ramas de habilidad</h3>
      <p class="small muted" style="margin:0">Cada dado de habilidad se pinta con el color de su rama, el mismo que usa la base de datos oficial. <b>Principal</b> es el cuerpo del dado, <b>sombra</b> el borde y la parte baja, y el <b>texto</b> de las etiquetas se elige automáticamente para que contraste.</p>
      <div class="palettegrid">${rows}</div>
    </div>`;
  }

  function renderClasses() {
    const v = el('view');
    v.innerHTML = `<div class="row" style="margin-bottom:14px">
        <div><h2>Clases</h2><p class="muted small" style="margin:0">${(B.D.classes || []).length} clases con su habilidad innata y sus habilidades de tenacidad (Novato y Maestro).</p></div>
      </div>
      <div class="filters">
        <div class="searchbar"><input type="search" id="cq" placeholder="Buscar clase…" value="${h(classState.q)}"></div>
        <div class="seg" id="ctype">
          <button data-v="" class="${!classState.type ? 'on' : ''}">Todas</button>
          <button data-v="Mage" class="${classState.type === 'Mage' ? 'on' : ''}">Mago</button>
          <button data-v="Thief" class="${classState.type === 'Thief' ? 'on' : ''}">Ladrón</button>
          <button data-v="Warrior" class="${classState.type === 'Warrior' ? 'on' : ''}">Guerrero</button>
        </div>
        <div class="seg" id="cmode">
          <button data-v="novice" class="${classState.mode === 'novice' ? 'on' : ''}">Novato</button>
          <button data-v="master" class="${classState.mode === 'master' ? 'on' : ''}">Maestro</button>
        </div>
      </div>
      <div id="cbody"></div>`;

    function paint() {
      const q = classState.q.toLowerCase();
      const list = (B.D.classes || []).filter((c) => (!classState.type || c.type === classState.type) && (!q || (c.name + ' ' + B.tr(c.name)).toLowerCase().includes(q)));
      el('cbody').innerHTML = list.length ? `<div class="grid" style="grid-template-columns:repeat(auto-fill,minmax(330px,1fr))">` + list.map((c) => {
        const a = B.classAbilities(c, classState.mode);
        return `<div class="panel" style="margin:0">
          <div class="row" style="justify-content:space-between;margin-bottom:8px">
            <h3 style="margin:0">${h(B.tr(c.name))}</h3>
            <span class="chip ${c.type === 'Mage' ? 'mage' : c.type === 'Thief' ? 'thief' : 'warrior'}">${h(B.tr(c.type))}</span>
          </div>
          ${a.innate ? `<div class="ability innate"><div class="an"><b>Innata</b></div><p>${a.innate.replace(/\n/g, '<br>')}</p></div>` : ''}
          <div class="ability-list" style="margin-top:8px">
            ${a.abilities.map((x) => `<div class="ability"><div class="an rev"><span class="ten">${x.cost} tenacidad</span><b>${h(B.tr(x.name))}</b></div>
              <p>${x.text.replace(/\n/g, '<br>')}</p>
              ${x.upgrade && x.upgrade !== '—' ? `<p class="tiny" style="color:var(--gold2)">Maestro: ${x.upgrade}</p>` : ''}</div>`).join('')}
          </div>
          ${a.upgrade ? `<p class="tiny" style="margin-top:8px;color:var(--gold2)">Ascenso: ${a.upgrade}</p>` : ''}
        </div>`;
      }).join('') + `</div>` : `<div class="empty">Sin resultados.</div>`;
    }
    paint();
    el('cq').addEventListener('input', (e) => { classState.q = e.target.value; paint(); });
    el('ctype').addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; classState.type = b.dataset.v; el('ctype').querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b)); paint(); });
    el('cmode').addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; classState.mode = b.dataset.v; el('cmode').querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b)); paint(); });
  }

  /* =========================== RACES =========================== */
  function renderRaces() {
    const v = el('view');
    v.innerHTML = `<div class="row" style="margin-bottom:14px"><div><h2>Razas</h2>
      <p class="muted small" style="margin:0">Atributos iniciales y habilidades innatas de cada raza.</p></div></div>
      <div class="grid" style="grid-template-columns:repeat(auto-fill,minmax(340px,1fr))">
      ${(B.D.races || []).map((r) => {
        const ab = [r.ability, r.ability2].filter(Boolean).map((x) => B.splitNamed(B.tr(x)));
        const p = B.portrait(r.name, 1);
        return `<div class="panel" style="margin:0">
          <div class="race-header" style="display:flex;align-items:center;gap:12px;margin-bottom:10px">
            ${p ? `<div class="ph" style="width:64px;height:64px;flex:0 0 64px;border-radius:12px;background:url('${p}') center top/cover;border:1px solid var(--line2)"></div>` : ''}
            <div style="min-width:0"><h3 style="margin:0">${h(B.tr(r.name))}</h3>
            <div class="row" style="gap:6px;margin-top:4px;flex-wrap:wrap">
              <span class="chip">${statSvg('Health')}${r.health} Salud</span>
              <span class="chip">${statSvg('Stamina')}${r.stamina} Aguante</span>
              <span class="chip">${statSvg('Magicka')}${r.magicka} Magia</span>
              <span class="chip">${statSvg('Combat')}${r.combat} Combate</span>
              <span class="chip gold"><img class="chipicon" src="${B.iconUrl('/icons/ui/cooldown-track.svg') || ''}" alt="">${r.cooldown} Enfr.</span>
            </div></div>
          </div>
          <div class="ability-list">
            ${ab.map((a) => `<div class="ability"><div class="an"><b>${h(a.name || 'Innata')}</b></div><p>${a.text.replace(/\n/g, '<br>')}</p></div>`).join('')}
          </div>
        </div>`;
      }).join('')}
      </div>`;
  }

  /* =========================== SKILLS =========================== */
  const skillState = { q: '', line: '', type: '' };
  function renderSkills() {
    const v = el('view');
    v.innerHTML = `<div class="row" style="margin-bottom:14px"><div><h2>Habilidades y dados</h2>
      <p class="muted small" style="margin:0">Todas las líneas de habilidad, sus dados por nivel y la descripción de cada cara.</p></div></div>
      <div class="filters">
        <div class="searchbar"><input type="search" id="sq" placeholder="Buscar habilidad…" value="${h(skillState.q)}"></div>
        <div class="seg" id="stype">
          <button data-v="" class="${!skillState.type ? 'on' : ''}">Todas</button>
          <button data-v="Mage" class="${skillState.type === 'Mage' ? 'on' : ''}"><img class="segbadge" src="${B.iconUrl('/icons/ui/mage.svg') || ''}" alt="">Mago</button>
          <button data-v="Thief" class="${skillState.type === 'Thief' ? 'on' : ''}"><img class="segbadge" src="${B.iconUrl('/icons/ui/thief.svg') || ''}" alt="">Ladrón</button>
          <button data-v="Warrior" class="${skillState.type === 'Warrior' ? 'on' : ''}"><img class="segbadge" src="${B.iconUrl('/icons/ui/warrior.svg') || ''}" alt="">Guerrero</button>
        </div>
        <select id="sline"><option value="">Todas las líneas</option>${(B.D.lines || []).map((l) => `<option value="${h(l.name)}" ${skillState.line === l.name ? 'selected' : ''}>${h(B.tr(l.name))} · ${h(B.CONSTELLATION_ES[l.type] || l.type)}</option>`).join('')}</select>
      </div>
      <div id="sbody"></div>`;

    function paint() {
      const q = skillState.q.toLowerCase();
      const lines = (B.D.lines || []).filter((l) => (!skillState.type || l.type === skillState.type) && (!skillState.line || l.name === skillState.line));
      let html = '';
      for (const l of lines) {
        const skills = (B.skillsByLine[l.name] || []).filter((s) => !q || (s.name + ' ' + B.tr(s.name) + ' ' + l.name + ' ' + B.tr(l.name)).toLowerCase().includes(q));
        if (!skills.length) continue;
        html += `<div class="panel">
          <div class="row" style="justify-content:space-between;margin-bottom:4px">
            <h3 style="margin:0;display:flex;align-items:center;gap:9px;color:${B.lineColour(l.name).main}"><span class="linebar"></span><img class="lineicon" src="${B.iconUrl(B.lineIcon(l.name)) || ''}" alt="">${h(B.tr(l.name))}</h3>
            <div class="row" style="gap:6px">
              <span class="chip ${l.type === 'Mage' ? 'mage' : l.type === 'Thief' ? 'thief' : 'warrior'}"><img class="chipicon" src="${B.iconUrl(B.CONSTELLATION_ICON[l.type]) || ''}" alt="">${h(B.CONSTELLATION_ES[l.type] || l.type)}</span>
              <span class="chip">${h(l.stat)}</span>
              ${(l.battleForms || []).map((f) => `<span class="chip">${h(B.FORM_ES[f] || f)}</span>`).join('')}
            </div>
          </div>
          <div class="ability-list">${skills.map(diceDetailHtml).join('')}</div>
        </div>`;
      }
      el('sbody').innerHTML = html || `<div class="empty">Sin resultados.</div>`;
    }
    paint();
    el('sq').addEventListener('input', (e) => { skillState.q = e.target.value; paint(); });
    el('sline').addEventListener('change', (e) => { skillState.line = e.target.value; paint(); });
    el('stype').addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; skillState.type = b.dataset.v; el('stype').querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b)); paint(); });
  }

  /* =========================== ITEMS =========================== */
  const itemState = { q: '', type: '', rarity: '' };
  /** Añade un objeto a la mesa de juego con aviso visible en la propia lista de objetos */
  function addItemToMat(slug) {
    const aviso = (msg) => {
      const t = document.createElement('div');
      t.className = 'toast on';
      t.textContent = msg;
      document.body.appendChild(t);
      setTimeout(() => t.remove(), 2000);
    };
    // OJO: `const MAT` es un global léxico, NO una propiedad de window.
    // Comprobar window.MAT daba siempre false y bloqueaba el botón.
    let mesa = null;
    try { mesa = (typeof MAT !== 'undefined' && MAT) ? MAT : (typeof window !== 'undefined' ? window.MAT : null); } catch (e) { mesa = null; }
    if (!mesa || typeof mesa.addItem !== 'function') { aviso('La mesa de juego no está disponible'); return; }
    if (!mesa.session) { aviso('Primero elige una build en la Mesa de juego'); return; }
    mesa.addItem(slug);
  }

  function renderItems() {
    const v = el('view');
    const types = [...new Set((B.D.items || []).map((i) => i.type))].sort();
    v.innerHTML = `<div class="row" style="margin-bottom:14px"><div><h2>Objetos</h2>
      <p class="muted small" style="margin:0">${(B.D.items || []).length} objetos con su efecto y su efecto de sobrecarga.</p></div></div>
      <div class="filters">
        <div class="searchbar"><input type="search" id="iq" placeholder="Buscar objeto…" value="${h(itemState.q)}"></div>
        <select id="itype"><option value="">Todos los tipos</option>${types.map((t) => `<option value="${h(t)}" ${itemState.type === t ? 'selected' : ''}>${h(B.ITEM_TYPE_ES[t] || t)}</option>`).join('')}</select>
        <select id="irar"><option value="">Todas las rarezas</option><option ${itemState.rarity === 'Common' ? 'selected' : ''}>Common</option><option ${itemState.rarity === 'Legendary' ? 'selected' : ''}>Legendary</option></select>
      </div>
      <div class="legendrow">${types.map((t) => `<button class="legendchip ${itemState.type === t ? 'on' : ''}" data-itype="${h(t)}">${typeIcon(t)}${h(B.ITEM_TYPE_ES[t] || t)}</button>`).join('')}</div>
      <div class="listgrid" id="ibody"></div>`;
    function paint() {
      const q = itemState.q.toLowerCase();
      const list = (B.D.items || []).filter((i) => (!itemState.type || i.type === itemState.type) && (!itemState.rarity || i.rarity === itemState.rarity) &&
        (!q || (i.name + ' ' + i.effect + ' ' + (i.trait || '') + ' ' + B.tr(i.name) + ' ' + B.cleanText(B.tr(i.effect || '')) + ' ' + (B.tr(i.trait) || '')).toLowerCase().includes(q)));
      el('ibody').innerHTML = list.length ? list.map((i) => `<div class="item-card ${i.rarity === 'Legendary' ? 'legendary' : ''}">
        <div class="ih"><b>${typeIcon(i.type)}${h(B.tr(i.name))}</b><span class="tagline">${h(B.ITEM_TYPE_ES[i.type] || i.type)}${i.rarity === 'Legendary' ? ' · legendario' : ''}</span></div>
        <p>${h(B.cleanText(B.tr(i.effect))).replace(/\n/g, '<br>')}</p>
        ${i.overtax ? `<div class="ot"><b>Sobrecarga:</b> ${h(B.cleanText(B.tr(i.overtax)))}</div>` : ''}
        <p class="tiny muted" style="margin-top:6px">${h(B.tr(i.trait) || '')}${i.code ? ' · ' + h(i.code) : ''}${i.expansion ? ' · ' + h(i.expansion) : ''}</p>
        <div class="row" style="margin-top:7px"><button class="btn sm primary" data-additem="${h(i.slug)}">＋ Añadir a la mesa</button></div>
      </div>`).join('') : `<div class="empty" style="grid-column:1/-1">Sin resultados.</div>`;
      // delegación en el contenedor: sobrevive a cualquier repintado de la lista
      el('ibody').addEventListener('click', (ev) => {
        const btn = ev.target && ev.target.closest ? ev.target.closest('[data-additem]') : null;
        if (!btn) return;
        ev.preventDefault();
        addItemToMat(btn.dataset.additem);
      });
    }
    paint();
    el('iq').addEventListener('input', (e) => { itemState.q = e.target.value; paint(); });
    el('itype').addEventListener('change', (e) => { itemState.type = e.target.value; renderItems(); });
    v.querySelectorAll('[data-itype]').forEach((n) => n.addEventListener('click', () => {
      itemState.type = itemState.type === n.dataset.itype ? '' : n.dataset.itype; renderItems();
    }));
    el('irar').addEventListener('change', (e) => { itemState.rarity = e.target.value; paint(); });
  }

  /* =========================== REGLAS / CONSULTA =========================== */
  const rulesState = { tab: 'manual', q: '', chap: '', open: {} };

  function normTxt(s) {
    return String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  }
  function esc(s) { return String(s || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }

  /** Marca las coincidencias de la búsqueda. */
  function mark(text, q) {
    const out = h(text);
    if (!q) return out;
    const words = normTxt(q).split(/\s+/).filter((w) => w.length > 1);
    if (!words.length) return out;
    let res = out;
    words.forEach((w) => {
      const re = new RegExp('(' + esc(w) + '[a-záéíóúñü]*)', 'gi');
      res = res.replace(re, '<mark>$1</mark>');
    });
    return res;
  }

  function snippet(text, q, len = 260) {
    if (!q) return text.slice(0, len) + (text.length > len ? '…' : '');
    const n = normTxt(text);
    const words = normTxt(q).split(/\s+/).filter((w) => w.length > 1);
    let pos = -1;
    words.forEach((w) => { const p = n.indexOf(w); if (p >= 0 && (pos < 0 || p < pos)) pos = p; });
    if (pos < 0) return text.slice(0, len) + (text.length > len ? '…' : '');
    const from = Math.max(0, pos - 90);
    const cut = text.slice(from, from + len);
    return (from > 0 ? '…' : '') + cut + (from + len < text.length ? '…' : '');
  }

  function renderRules() {
    const v = el('view');
    const R = window.BOTSE_RULES || { rules: [], faq: [], errataSig: [], errataNoSig: [], chapters: [] };
    const tabs = [
      { k: 'manual', t: '📖 Manual' },
      { k: 'fases', t: '🕑 Fases del juego' },
      { k: 'faq', t: '❓ FAQs' },
      { k: 'errata', t: '✏️ Erratas' },
      { k: 'resumen', t: '⚡ Resumen rápido' }
    ];
    v.innerHTML = `<div class="row" style="margin-bottom:12px;align-items:flex-end">
        <div><h2>Consultar reglas</h2>
        <p class="muted small" style="margin:0">Reglamento completo, fases del juego y FAQs/erratas oficiales (v1.0, comunidad ARUOK).</p></div>
      </div>
      <div class="rulesearch">
        <div class="searchbar big"><input type="search" id="rq" placeholder="Búsqueda rápida: «tenacidad», «fatiga», «ganzúa», «cooldown»…" value="${h(rulesState.q)}" autocomplete="off"></div>
        <span class="muted small" id="rcount"></span>
      </div>
      <div class="ruletabs">${tabs.map((t) => `<button data-rtab="${t.k}" class="${rulesState.tab === t.k ? 'on' : ''}">${t.t}</button>`).join('')}</div>
      <div id="rbody"></div>`;

    const body = el('rbody');

    function searchAll(q) {
      const nq = normTxt(q).trim();
      if (!nq) return null;
      const words = nq.split(/\s+/).filter(Boolean);
      const hit = (s) => { const n = normTxt(s); return words.every((w) => n.includes(w)); };
      return {
        rules: R.rules.filter((r) => hit(r.t + ' ' + r.x)),
        faq: R.faq.filter((f) => hit(f.q + ' ' + f.a)),
        errata: R.errataSig.concat(R.errataNoSig).filter((e) => hit(e.t))
      };
    }

    function paintSearch(res, q) {
      const total = res.rules.length + res.faq.length + res.errata.length;
      el('rcount').textContent = total ? `${total} coincidencias` : 'Sin coincidencias';
      if (!total) {
        body.innerHTML = `<div class="empty">Nada coincide con «${h(q)}». Prueba con una palabra más corta.</div>`;
        return;
      }
      body.innerHTML = `
        ${res.rules.length ? `<div class="rsect"><h3>Reglamento <span class="pill">${res.rules.length}</span></h3>
          <div class="rlist">${res.rules.map((r) => `<div class="rres" data-open="${r.id}">
            <div class="rh"><b>${mark(r.t, q)}</b><span class="tagline">${h(r.c)} · pág. ${r.p}</span></div>
            <p>${mark(snippet(r.x, q), q)}</p>
            <div class="rfull" hidden>${mark(r.x, q)}</div>
          </div>`).join('')}</div></div>` : ''}
        ${res.faq.length ? `<div class="rsect"><h3>Preguntas frecuentes <span class="pill">${res.faq.length}</span></h3>
          <div class="rlist">${res.faq.map((f) => `<div class="rres">
            <div class="rh"><b>${mark(f.q || 'Aclaración', q)}</b></div>
            <p>${mark(f.a, q)}</p>
          </div>`).join('')}</div></div>` : ''}
        ${res.errata.length ? `<div class="rsect"><h3>Erratas <span class="pill">${res.errata.length}</span></h3>
          <div class="rlist">${res.errata.map((e) => `<div class="rres"><p>${mark(e.t, q)}</p></div>`).join('')}</div></div>` : ''}`;
      body.querySelectorAll('[data-open]').forEach((n) => n.addEventListener('click', () => {
        const f = n.querySelector('.rfull'); if (!f) return;
        f.hidden = !f.hidden;
        n.classList.toggle('open', !f.hidden);
      }));
    }

    function paintManual() {
      const chaps = R.chapters;
      const list = R.rules.filter((r) => !rulesState.chap || r.c === rulesState.chap);
      const byChap = {};
      list.forEach((r) => { (byChap[r.c] = byChap[r.c] || []).push(r); });
      body.innerHTML = `
        <div class="chaprow">
          <button class="legendchip ${!rulesState.chap ? 'on' : ''}" data-chap="">Todos</button>
          ${chaps.map((c) => `<button class="legendchip ${rulesState.chap === c ? 'on' : ''}" data-chap="${h(c)}">${h(c)}</button>`).join('')}
        </div>
        ${Object.keys(byChap).map((c) => `<div class="rsect">
          <h3>${h(c)}</h3>
          <div class="rlist">${byChap[c].map((r) => {
            const open = !!rulesState.open[r.id];
            return `<div class="rres ${open ? 'open' : ''}" data-rid="${r.id}" style="--lvl:${r.l}">
              <div class="rh"><b>${h(r.t)}</b><span class="tagline">pág. ${r.p}</span></div>
              <div class="rfull" ${open ? '' : 'hidden'}>${h(r.x)}</div>
            </div>`;
          }).join('')}</div>
        </div>`).join('')}`;
      body.querySelectorAll('[data-chap]').forEach((n) => n.addEventListener('click', () => { rulesState.chap = n.dataset.chap; paintManual(); }));
      body.querySelectorAll('[data-rid]').forEach((n) => n.addEventListener('click', () => {
        const id = n.dataset.rid;
        rulesState.open[id] = !rulesState.open[id];
        n.classList.toggle('open', rulesState.open[id]);
        const f = n.querySelector('.rfull'); if (f) f.hidden = !rulesState.open[id];
      }));
    }

    function paintFases() {
      const order = ['Fase de nuevo día', 'Fase de movimiento', 'Fase de encuentro', 'Fase de recompensas', 'Fase de fin del día'];
      const icons = ['🌅', '🗺️', '⚔️', '🎁', '🌙'];
      const items = order.map((t) => R.rules.find((r) => r.t === t && r.c === 'Fases del juego') || R.rules.find((r) => r.t === t));
      const extra = [
        { t: 'Campañas y diario', q: 'Campañas' },
        { t: 'Sesión final', q: 'Sesión final' },
        { t: 'Misiones y gremio', q: 'Misiones' }
      ].map((e) => ({ e, r: R.rules.find((r) => r.t === e.q && r.c === 'Fases del juego') })).filter((x) => x.r);

      body.innerHTML = `<div class="phaseflow">
        ${order.map((t, i) => `<div class="phasecard">
          <div class="phh"><span class="phic">${icons[i]}</span><b>${i + 1}. ${h(t.replace('Fase de ', '').replace(/^./, (c) => c.toUpperCase()))}</b></div>
          <p>${items[i] ? h(snippet(items[i].x, '', 320)) : '—'}</p>
          ${items[i] ? `<button class="btn sm ghost" data-open="${items[i].id}">Leer completo</button>` : ''}
        </div>`).join('')}
      </div>
      <div class="rsect"><h3>Durante la sesión</h3>
        <div class="rlist">${extra.map((x) => `<div class="rres" data-rid="${x.r.id}">
          <div class="rh"><b>${h(x.r.t)}</b><span class="tagline">pág. ${x.r.p}</span></div>
          <div class="rfull" hidden>${h(x.r.x)}</div></div>`).join('')}</div>
      </div>
      <div class="panel"><h3>Cómo se encadenan</h3>
        <p class="muted small" style="margin:0">Un día = nuevo día → movimiento por el mapa → encuentro (ciudad, suceso o misión) → recompensas → fin del día.
        Si un encuentro acaba en combate, se juega con las reglas de combate (turnos de aventureros, turnos enemigos, rondas y fatiga) y después se recogen los botines.</p>
      </div>`;
      body.querySelectorAll('[data-rid]').forEach((n) => n.addEventListener('click', () => {
        const f = n.querySelector('.rfull'); if (!f) return; f.hidden = !f.hidden; n.classList.toggle('open', !f.hidden);
      }));
      body.querySelectorAll('[data-open]').forEach((n) => n.addEventListener('click', () => {
        const id = n.dataset.open; rulesState.tab = 'manual'; rulesState.open[id] = true;
        el('rq').value = ''; rulesState.q = ''; paintTabs(); paintManual();
        setTimeout(() => { const t = body.querySelector(`[data-rid="${id}"]`); if (t) t.scrollIntoView({ block: 'center', behavior: 'smooth' }); }, 60);
      }));
    }

    function paintFaq() {
      body.innerHTML = `
        <div class="rsect"><h3>Preguntas frecuentes y aclaraciones</h3>
          <div class="rlist">${R.faq.map((f) => `<div class="rres faq">
            <div class="rh"><b>${h(f.q || 'Aclaración oficial')}</b></div>
            <p>${h(f.a)}</p></div>`).join('')}</div>
        </div>`;
    }

    function paintErrata() {
      const block = (title, arr, cls) => `<div class="rsect"><h3>${title} <span class="pill">${arr.length}</span></h3>
        <div class="rlist">${arr.map((e) => `<div class="rres ${cls}"><p><b>${e.n}.</b> ${h(e.t)}</p></div>`).join('')}</div></div>`;
      body.innerHTML = block('Erratas significativas', R.errataSig, 'esig') + block('Erratas no significativas', R.errataNoSig, 'enosig') +
        `<div class="panel"><p class="muted small" style="margin:0">Listado v1.0 de la comunidad ARUOK (actualizado a 22/06/2026). Aplica estas correcciones antes de jugar.</p></div>`;
    }

    function paintResumen() {
      const quick = [
        { t: 'Atributos', d: 'El total de cada atributo es el token circular más los tokens cuadrados «+1» de su color en la fila. Salud son fichas de PS, Aguante limita movimiento y dados físicos, Magia limita los dados mágicos y su alcance.' },
        { t: 'Contador de agotamiento', d: 'Aquí van los dados agotados y los dados de fatiga y de estado. La capacidad de recuperación indica cuántos dados se retiran de él al final de cada turno.' },
        { t: 'Tenacidad', d: 'Se acumula hasta un máximo de 5. Se gasta para activar habilidades de clase y permanece hasta que la gastas o un efecto la reduce.' },
        { t: 'Casillas activas', d: 'Máximo 4 dados activos a la vez. Un dado activo permanece en su casilla hasta que se retira según su hoja de línea o al final del combate. Se pueden retirar en cualquier momento de tu turno sin resolver la habilidad.' },
        { t: 'Fatiga', d: 'Fatiga ligera (plateada): al retirarse vuelve al suministro. Extenuación (negra): al retirarse vuelve al hueco más a la izquierda y hace daño en las rondas de fatiga. Solo se retira del todo al descansar, en una posada o por un efecto.' },
        { t: 'Recuperar dados', d: 'Al retirar un dado agotado del contador, vuelve a su casilla de la fila de atributos y está disponible. Un dado drenado solo lo recupera un efecto que lo diga expresamente, una posada o el final del combate.' },
        { t: 'Dados adicionales', d: 'No cuentan para los límites de Aguante/Magia ni de Combate, se pueden lanzar aunque no estés entrenado y se descartan al suministro en vez de agotarse.' },
        { t: 'Formas de combate', d: B.FORMS.map((f) => `${B.FORM_ES[f]}: ${B.FORM_RANGE[f]}`).join(' ') },
        { t: 'Estados', d: B.STATUSES.map((s) => `${s.name}: ${s.desc}`).join(' ') },
        { t: 'Redondear', d: 'Si un efecto dice que redondees y no especifica cómo, se redondea siempre a la baja.' }
      ];
      body.innerHTML = `<div class="rules-grid">${quick.map((r) => `<div class="rule"><b>${h(r.t)}</b><p>${h(r.d)}</p></div>`).join('')}</div>
        <div class="panel" style="margin-top:16px"><h3>Formas de combate</h3>
          <div class="grid" style="grid-template-columns:repeat(auto-fill,minmax(260px,1fr))">
          ${B.FORMS.map((f) => `<div class="rule"><div class="row" style="gap:8px"><img class="ruleicon" src="${B.iconUrl(B.FORM_ICON[f]) || ''}" alt=""><b>${h(B.FORM_ES[f])}</b></div><p>${h(B.FORM_RANGE[f])}</p></div>`).join('')}
          </div></div>
        <div class="panel"><h3>Efectos de estado</h3>
          <div class="grid" style="grid-template-columns:repeat(auto-fill,minmax(260px,1fr))">
          ${B.STATUSES.map((s) => `<div class="rule"><div class="row" style="gap:8px"><img class="ruleicon" src="${B.iconUrl(s.icon) || ''}" alt=""><b>${h(B.tr(s.name))}</b></div><p>${h(s.desc)}</p></div>`).join('')}
          </div></div>`;
    }

    function paintTabs() {
      v.querySelectorAll('[data-rtab]').forEach((n) => n.classList.toggle('on', n.dataset.rtab === rulesState.tab));
    }

    function paint() {
      paintTabs();
      const q = rulesState.q.trim();
      if (q) { paintSearch(searchAll(q), q); return; }
      el('rcount').textContent = `${R.rules.length} apartados · ${R.faq.length} FAQs · ${R.errataSig.length + R.errataNoSig.length} erratas`;
      if (rulesState.tab === 'manual') paintManual();
      else if (rulesState.tab === 'fases') paintFases();
      else if (rulesState.tab === 'faq') paintFaq();
      else if (rulesState.tab === 'errata') paintErrata();
      else paintResumen();
    }

    v.querySelectorAll('[data-rtab]').forEach((n) => n.addEventListener('click', () => {
      rulesState.tab = n.dataset.rtab; rulesState.q = ''; el('rq').value = ''; paint();
    }));
    el('rq').addEventListener('input', (e) => { rulesState.q = e.target.value; paint(); });
    paint();
  }

  return {
    renderBuilds, renderClasses, renderRaces, renderSkills, renderItems, renderRules,
    buildTarget, targetChipHtml, editBuildTarget,
    openBuild, showDiceModal, buildCard, diceDetailHtml, statPills,
    get currentBuild() { return currentBuild; }
  };
})();
