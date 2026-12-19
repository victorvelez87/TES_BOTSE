/* ------------------------------------------------------------------
   Mesa de juego: dashboard del personaje, mat jugable, pista de
   enfriamiento, fatiga, slots activos, tenacidad, HP, XP y objetos.
   ------------------------------------------------------------------ */
const MAT = (() => {
  const B = BOTSE;
  const h = B.esc;
  const el = (id) => document.getElementById(id);
  const DICE_MAX = 13;
  const ITEM_READY_MAX = 4;
  const ITEM_MAX = 8;

  /* ===================== ESTADO ===================== */
  let S = null;      // sesión activa
  let sel = null;    // {row,col} dado seleccionado en el mat
  let pick = new Set(); // ids de dados marcados para lanzar

  const allSessions = () => B.store.load();
  // permite al gestor de campañas fijar la sesión activa tras importar/restaurar
  window.__botseSetSession = (obj) => { S = obj || null; persist(); };
  window.__botseGetSession = () => S;

  function persist() {
    if (!S) return;
    const all = allSessions();
    all[S.buildId] = S;
    B.store.save(all);
  }
  function toast(msg) {
    const t = el('toast');
    t.textContent = msg;
    t.classList.add('on');
    clearTimeout(toast._t);
    toast._t = setTimeout(() => t.classList.remove('on'), 1800);
  }

  /* ===================== CREACIÓN DE SESIÓN ===================== */
  const SESSION_VERSION = 9;
  function migrate(sess) {
    if (!sess) return null;
    if (sess.v === SESSION_VERSION) return sess;
    // sesión de una versión anterior: se reinicia con los valores reales
    return null;
  }
  function newSession(buildId) {
    const b = (B.D.characters || []).find((x) => x.id === buildId);
    if (!b) return null;
    const race = B.buildRace(b);
    const mat = B.normalizeMat(b.mat);
    // Valores de partida REALES de la raza: los tokens «+1» del mat de la build se
    // entrenan después con XP. buildStats() es el objetivo final de la build.
    const st = race
      ? { health: race.health || 0, stamina: race.stamina || 0, magicka: race.magicka || 0,
          combat: race.combat || 0, cooldown: race.cooldown || 0, bonus: { health: 0, stamina: 0, magicka: 0, combat: 0 } }
      : B.buildStats(b);
    const lines = B.buildLines(b);
    const items = (b.items || []).map((i) => ({ ...i, active: !!i.active, expended: false, discarded: false, petHp: 0 }));
    const dice = B.matDice(mat).map((d) => ({ id: `d${d.row}-${d.col}`, row: d.row, col: d.col, level: d.level, name: d.name, side: 0, drained: false, owned: false }));
    // Dados de Combate: la línea Combat es el cuarto renglón del mat. Un hueco por cada «+1 Combat»
    // de la build, más los que marca la raza (Combat es un atributo de raza pero es línea de habilidad,
    // y la línea Combat no se puede desentrenar: al empezar vienen ya entrenados).
    const combatPlan = B.combatSlots(mat);
    const raceCombat = (race && race.combat) || 0;
    // Al empezar se dispone de 1 dado por cada punto de Combate de la raza (la línea Combat
    // no se puede desentrenar). Los huecos «+1 Combat» del mat se reservan como objetivo.
    const combatCount = Math.max(combatPlan, raceCombat, 1);
    const combatDice = Array.from({ length: combatCount }, (_, i) => ({
      id: `cx${i + 1}`, name: 'Combat Offensive', kind: 'combat',
      owned: i < raceCombat,            // los de la raza empiezan entrenados
      level: 1,
      target: combatPlan <= 0 ? 1 : Math.min(4, 1 + Math.floor((i * 4) / combatPlan)),
      fromRace: i < raceCombat
    }));
    // Los tokens «+1» que trae el propio mat de la build ya están dentro de S.stats;
    // este contador sólo lleva los que el jugador entrena por encima.
    const startBonuses = B.ROW_STATS.map((st) => ({ stat: st, n: 0 }));
    const s = {
      v: SESSION_VERSION,
      buildId, name: b.name, started: Date.now(),
      raceName: race ? race.name : '', className: b.className || '',
      stats: st,
      hp: st.health, bonusHp: 0,
      tenacity: b.tenacity != null ? Math.min(b.tenacity, B.TENACITY_MAX) : 0,
      // Capacidad de recuperación inicial = la de la clase (ficha de la build); la de la
      // raza queda como referencia. El mat dibuja 13 huecos y la clavija en esta ranura.
      // La recuperación inicial es directamente la de la raza de la build.
      cooldownStat: st.cooldown || 0,
      cooldownStart: st.cooldown || 0,
      cooldownRace: st.cooldown,
      cooldownStatMax: Math.max(st.cooldown || 0, b.cooldown || 0) || 10,
      battleForm: b.battleForm && B.FORMS.includes(b.battleForm) ? b.battleForm : (lines.includes('Destruction Staff') || lines.includes('Daedric Summoning') ? 'Magic' : 'Light Weapon'),
      classMode: 'novice',   // la pestaña de clase siempre empieza en Novato
      dice,
      combatDice,
      bonuses: startBonuses,   // tokens +1 entrenados por atributo [{stat, n}] (empiezan en 0)
      cooldown: [],        // [{uid,kind:'die'|'fatigue'|'over'|'status', ...}]
      active: [],          // [{uid,dieId}] max 4
      items,
      // PE del aventurero: SIEMPRE empiezan en 0. El dial de PE del grupo de inicio de
      // campaña no tiene nada que ver con el XP guardado de cada aventurero.
      xp: 0,
      turn: 1, round: 1, log: [],
      notes: '',
      lastRoll: null,
      dmgCalc: false, dmgThreshold: null
    };
    return s;
  }

  function startWithBuild(buildId) {
    pick.clear(); sel = null;                 // empezar limpio: sin dados marcados de la build anterior
    const all = allSessions();
    S = migrate(all[buildId]) || newSession(buildId);
    if (!S) return;
    persist();
    setTab('mat');
  }

  function loadBuildIntoMat() {
    const b = (B.D.characters || []).find((x) => x.id === S.buildId);
    return b;
  }

  function resetSession() {
    if (!S) return;
    if (!confirm('¿Reiniciar la partida de esta build? Se recuperan todos los dados, el HP y la tenacidad, y se vacía la pista de enfriamiento.')) return;
    // nada de estado residual: ni dados marcados, ni tirada anterior, ni selección de celda
    pick.clear();
    sel = null;
    S = newSession(S.buildId);
    if (S) { S.lastRoll = null; S.dmgCalc = false; S.dmgThreshold = null; }
    persist(); render();
  }

  /* ===================== AYUDANTES DE ESTADO ===================== */
  const dieById = (id) => S.dice.find((d) => d.id === id) || (S.combatDice || []).find((d) => d.id === id);
  const combatState = (d) => d.drained ? 'drained' : dieInActive(d.id) ? 'active' : dieInCooldown(d.id) ? 'cooldown' : 'available';
  const dieLabel = (d) => (d.kind === 'combat' ? `${d.name} ${d.id.replace('cx', '#')} Lv.${d.level}` : `Lv.${d.level} ${d.name}`);
  const dieInCooldown = (id) => S.cooldown.some((c) => c.kind === 'die' && c.dieId === id);
  const combatDiceOf = () => (S.combatDice || []);
  const combatOwned = () => combatDiceOf().filter((d) => d.owned);
  const dieInActive = (id) => S.active.some((a) => a.dieId === id);
  const dieState = (d) => d.drained ? 'drained' : dieInActive(d.id) ? 'active' : dieInCooldown(d.id) ? 'cooldown' : 'available';
  /* ---- Coste de entrenamiento por orden dentro del mismo atributo o línea ----
     1.ª y 2.ª mejora = 1 PE · 3.ª y 4.ª = 2 PE · 5.ª y 6.ª = 3 PE */
  const lineOfDie = (d) => { const sk = B.findSkill(d.name, d.level); return (sk && sk.line) || d.name; };
  /** Mejoras de Combate compradas (los dados de la raza vienen gratis y no cuentan) */
  function combatSteps() {
    return combatDiceOf().reduce((n, d) => n + (!d.owned ? 0 : (d.fromRace ? d.level - 1 : d.level)), 0);
  }
  /** Dados entrenados de una línea */
  const lineSteps = (line) => S.dice.filter((d) => d.owned && lineOfDie(d) === line).length;
  /** Coste de la SIGUIENTE mejora del grupo y reembolso de la última */
  const nextCost = (steps) => B.trainStepCost(steps + 1);
  const lastRefund = (steps) => B.trainStepCost(steps);
  const dieNextCost = (d) => nextCost(lineSteps(lineOfDie(d)));
  const dieRefund = (d) => lastRefund(lineSteps(lineOfDie(d)));
  const combatNextCost = () => nextCost(combatSteps());
  const combatRefund = () => lastRefund(combatSteps());
  const tokenNextCost = (stat) => nextCost(tokensOf(stat));
  const tokenRefund = (stat) => lastRefund(tokensOf(stat));
  /** PE que devuelve desentrenar un dado de combate (sus mejoras, desde la última comprada) */
  function combatUntrainValue(d) {
    if (!d || !d.owned || d.fromRace) return 0;
    const total = combatSteps();
    let back = 0;
    for (let i = 0; i < d.level; i++) back += B.trainStepCost(total - i);
    return back;
  }

  /** Subir un dado de combate al siguiente nivel: cuesta lo que marque la siguiente mejora de Combate */
  function trainCombat(id) {
    const d = combatDiceOf().find((x) => x.id === id);
    if (!d) return;
    const top = d.target || 1;
    if (d.level >= top && d.owned) { toast(`Este dado de combate ya está al máximo que permite la build (Lv.${top})`); return; }
    const next = d.owned ? d.level + 1 : 1;
    const cost = combatNextCost();
    if (S.xp < cost) { toast(`Necesitas ${cost} XP`); return; }
    S.xp -= cost; d.owned = true; d.level = next;
    log(`Dado de combate ${d.id.replace('cx', '#')} → Lv.${next} (−${cost} XP)`);
    persist(); render();
  }
  function untrainCombat(id) {
    const d = combatDiceOf().find((x) => x.id === id);
    if (!d || !d.owned) return;
    if (d.fromRace) { toast('La línea Combat no se puede desentrenar: este dado viene de la raza.'); return; }
    // se devuelven las mejoras de este dado, empezando por la última comprada de Combate
    const back = combatUntrainValue(d);
    d.level = 1; d.owned = false;
    S.xp += back;
    log(`Dado de combate ${d.id.replace('cx', '#')} desentrenado (+${back} XP)`);
    persist(); render();
  }
  const fatigueCount = (kind) => S.cooldown.filter((c) => c.kind === kind).length;

  function log(msg) {
    S.log.unshift({ t: Date.now(), msg });
    if (S.log.length > 200) S.log.length = 200;
  }

  /* ===================== ACCIONES ===================== */
  function exhaust(dieId) {
    const d = dieById(dieId);
    if (!d || dieState(d) !== 'available') return;
    if (S.cooldown.length >= DICE_MAX) { toast('La pista de enfriamiento está llena (13/13)'); return; }
    S.cooldown.push({ uid: uid(), kind: 'die', dieId });
    log(`${dieLabel(d)} agotado → pista de enfriamiento`);
    persist(); render();
  }
  function activeFaceIcon(dieId) {
    const result = S.lastRoll && (S.lastRoll.results || []).find((r) => r.die && r.die.id === dieId);
    return result && result.face && result.face.icon ? result.face.icon : null;
  }
  function toActive(dieId) {
    const d = dieById(dieId);
    if (!d || dieState(d) !== 'available') return;
    if (S.active.length >= B.ACTIVE_MAX) { toast('Los 4 slots activos están llenos'); return; }
    S.active.push({ uid: uid(), dieId, faceIcon: activeFaceIcon(dieId) });
    log(`${dieLabel(d)} → slot activo`);
    persist(); render();
  }
  /** Llevar un dado del mat a un slot activo (se usa para defenderse con él) */
  function sendToActive(dieId) {
    const d = dieById(dieId);
    if (!d) return;
    if (!d.owned) { toast('Ese dado aún no está entrenado'); return; }
    if (dieState(d) !== 'available') { toast('Ese dado no está disponible'); return; }
    if (S.active.length >= B.ACTIVE_MAX) { toast('Los 4 slots activos están llenos'); return; }
    S.active.push({ uid: uid(), dieId, faceIcon: activeFaceIcon(dieId) });
    pick.delete(dieId);
    log(`${dieLabel(d)} → slot activo (defensa)`);
    persist(); render();
  }
  /** Agotar un dado disponible del mat: va a la pista de enfriamiento */
  function exhaustDie(dieId) {
    const d = dieById(dieId);
    if (!d) return;
    if (!d.owned) { toast('Ese dado aún no está entrenado'); return; }
    if (dieState(d) !== 'available') { toast('Ese dado no está disponible'); return; }
    if (S.cooldown.length >= DICE_MAX) { toast('La pista de enfriamiento está llena (13/13)'); return; }
    S.cooldown.push({ uid: uid(), kind: 'die', dieId });
    pick.delete(dieId);
    log(`${dieLabel(d)} agotado → pista de enfriamiento`);
    persist(); render();
  }

  function exhaustFromActive(dieId) {
    const idx = S.active.findIndex((a) => a.dieId === dieId);
    if (idx < 0) return;
    S.active.splice(idx, 1);
    if (S.cooldown.length < DICE_MAX) S.cooldown.push({ uid: uid(), kind: 'die', dieId });
    const d = dieById(dieId);
    if (d) log(`${d.kind === 'combat' ? 'Dado de combate ' + d.id.replace('cx', '#') + ' Lv.' + d.level : 'Lv.' + d.level + ' ' + d.name} sale del slot activo → enfriamiento`);
    persist(); render();
  }
  function drainDie(dieId) {
    const d = dieById(dieId);
    if (!d) return;
    const ia = S.active.findIndex((a) => a.dieId === dieId);
    if (ia >= 0) S.active.splice(ia, 1);
    S.cooldown = S.cooldown.filter((c) => !(c.kind === 'die' && c.dieId === dieId));
    d.drained = true;
    log(`${d.kind === 'combat' ? 'Dado de combate ' + d.id.replace('cx', '#') + ' Lv.' + d.level : 'Lv.' + d.level + ' ' + d.name} agotado por completo (drenado) hasta el final de la batalla`);
    persist(); render();
  }
  function recoverDie(dieId) {
    const d = dieById(dieId);
    if (!d) return;
    S.cooldown = S.cooldown.filter((c) => !(c.kind === 'die' && c.dieId === dieId));
    S.active = S.active.filter((a) => a.dieId !== dieId);
    d.drained = false;
    log(`${d.kind === 'combat' ? 'Dado de combate ' + d.id.replace('cx', '#') + ' Lv.' + d.level : 'Lv.' + d.level + ' ' + d.name} recuperado`);
    persist(); render();
  }
  function addFatigue(kind) {
    if (S.cooldown.length >= DICE_MAX) { toast('La pista de enfriamiento está llena (13/13)'); return; }
    S.cooldown.push({ uid: uid(), kind });
    log(kind === 'over' ? '+1 sobre-fatiga' : '+1 fatiga ligera');
    persist(); render();
  }
  function addStatus(name) {
    if (S.cooldown.length >= DICE_MAX) { toast('La pista de enfriamiento está llena (13/13)'); return; }
    S.cooldown.push({ uid: uid(), kind: 'status', name });
    log(`+1 dado de estado: ${name}`);
    persist(); render();
  }
  function removeCooldownEntry(uidv) {
    const i = S.cooldown.findIndex((c) => c.uid === uidv);
    if (i < 0) return;
    const c = S.cooldown[i];
    S.cooldown.splice(i, 1);
    if (c.kind === 'die') { const d = dieById(c.dieId); if (d) log(`${dieLabel(d)} recuperado`); }
    else if (c.kind === 'status') log(`Dado de estado ${c.name} retirado`);
    else log(c.kind === 'over' ? 'Sobre-fatiga retirada' : 'Fatiga ligera retirada');
    persist(); render();
  }

  /** Paso de recuperación: retira N dados desde la izquierda */
  function recoverStep() {
    const n = Math.min(S.cooldownStat, S.cooldown.length);
    if (n <= 0) { toast('No hay dados que recuperar'); return; }
    const removed = S.cooldown.splice(0, n);
    const rec = removed.filter((c) => c.kind === 'die').length;
    const st = removed.filter((c) => c.kind === 'status').length;
    const fa = removed.filter((c) => c.kind === 'fatigue' || c.kind === 'over').length;
    log(`Recuperación ${n}: ${rec} dados recuperados, ${fa} fatiga retirada, ${st} estados retirados`);
    toast(`Recuperación: ${n} dados retirados de la pista`);
    persist(); render();
  }
  /** Posada (Ciudad): descanso completo del aventurero. */
  function innRest() {
    if (!S) return;
    S.hp = stats().health;
    S.bonusHp = 0;
    S.cooldown = [];
    S.active = [];
    S.dice.concat(S.combatDice || []).forEach((d) => { d.drained = false; });
    log('Posada: PS completos, fatiga y estados limpios, dados agotados y drenados recuperados');
    persist(); render();
  }
  function recoverAll() {
    S.cooldown = [];
    S.active = [];
    S.dice.concat(S.combatDice || []).forEach((d) => { d.drained = false; });
    log('Pista de enfriamiento vaciada y todos los dados recuperados');
    persist(); render();
  }

  /* ===================== ENTRENAMIENTO ===================== */
  // Los tokens «+1» siguen la misma tabla por fila (ya no cuestan 3 fijos).
  /** Tokens +1 que recomienda la build (del mat original) */
  /** Tokens «+1» recomendados por la build (los que el mat trae marcados + los que recomienda) */
  function recTokens() {
    const out = { Health: 0, Stamina: 0, Magicka: 0, Combat: 0 };
    const b = (B.D.characters || []).find((x) => x.id === S.buildId);
    const mat = B.normalizeMat(b ? b.mat : null);
    // El objetivo son los tokens «+1» que trae el mat de la build.
    B.ROW_STATS.forEach((k) => { out[k] = B.matTokens(mat, k) || 0; });
    return out;
  }
  const tokensOf = (stat) => (S.bonuses.find((b) => b.stat === stat) || { n: 0 }).n;
  function trainToken(stat) {
    const rec = recTokens()[stat] || 0;
    const have = tokensOf(stat);
    if (have >= rec) { toast(`La build no recomienda más ${B.STAT_ES[stat]}`); return; }
    const cost = tokenNextCost(stat);
    if (S.xp < cost) { toast(`Necesitas ${cost} XP`); return; }
    S.xp -= cost;
    S.bonuses.find((b) => b.stat === stat).n++;
    log(`Entrenado +1 ${B.STAT_ES[stat]} (−${cost} XP)`);
    toast(`+1 ${B.STAT_ES[stat]} entrenado`);
    persist(); render();
  }
  function untrainToken(stat) {
    const have = tokensOf(stat);
    if (have <= 0) return;
    const back = tokenRefund(stat);
    S.bonuses.find((b) => b.stat === stat).n--;
    S.xp += back;
    log(`Desentrenado +1 ${B.STAT_ES[stat]} (+${back} XP)`);
    persist(); render();
  }

  /** Validación de entrenamiento (Fase de recompensas, pág. 43 y «Habilidades», pág. 21):
   *  - hay que tener los XP del nivel
   *  - el dado tiene que estar disponible (no agotado, en slot activo ni drenado)
   *  - no se puede entrenar más allá de lo que permite la línea en el mat de la build */
  function trainCheck(d) {
    if (!d) return 'Ese dado no existe';
    if (d.owned) return 'Ese dado ya está entrenado';
    const cost = dieNextCost(d);
    if (S.xp < cost) return `Necesitas ${cost} XP para entrenar este dado (tienes ${S.xp})`;
    if (d.drained) return 'Ese dado está drenado: solo se recupera al terminar el combate';
    if (dieInCooldown(d.id) || dieInActive(d.id)) return 'Primero recupera el dado: está agotado o en un slot activo';
    const b = (B.D.characters || []).find((x) => x.id === S.buildId);
    const mat = B.normalizeMat(b ? b.mat : null);
    const inMat = B.matDice(mat).some((x) => x.name === d.name && x.level === d.level);
    if (!inMat) return `${d.name} Lv.${d.level} no está en la línea de habilidades de esta build`;
    return null;
  }
  function trainDie(id) {
    const d = dieById(id);
    if (!d || d.owned) return;
    const no = trainCheck(d);
    if (no) { toast(no); return; }
    const cost = dieNextCost(d);
    if (S.xp < cost) { toast(`Necesitas ${cost} XP para entrenar este dado (tienes ${S.xp})`); return; }
    S.xp -= cost;
    d.owned = true;
    log(`Entrenado Lv.${d.level} ${d.name} (−${cost} XP)`);
    toast(`${d.name} Lv.${d.level} entrenado (−${cost} XP)`);
    persist(); render();
  }
  function untrainDie(id) {
    const d = dieById(id);
    if (!d || !d.owned) return;
    if (dieState(d) !== 'available') { toast('Primero recupera el dado'); return; }
    const back = dieRefund(d);
    d.owned = false;
    S.xp += back;
    log(`Desentrenado Lv.${d.level} ${d.name} (+${back} XP)`);
    persist(); render();
  }
  function trainAll() {
    let n = 0;
    // dados de habilidad: siempre la mejora más barata disponible, de nivel bajo a alto
    for (let guard = 0; guard < 200; guard++) {
      const cand = S.dice.filter((d) => !d.owned && !trainCheck(d))
        .sort((a, b) => dieNextCost(a) - dieNextCost(b) || a.level - b.level || a.col - b.col);
      if (!cand.length) break;
      const d = cand[0];
      const cost = dieNextCost(d);
      if (S.xp < cost) break;
      S.xp -= cost; d.owned = true; n++;
    }
    // dados de combate: se suben de nivel mientras haya XP
    for (const d of combatDiceOf()) {
      let guard = 0;
      while (guard++ < 8) {
        const top = d.target || 1;
        if (d.owned && d.level >= top) break;
        const next = d.owned ? d.level + 1 : 1;
        const cost = combatNextCost();
        if (S.xp < cost) break;
        S.xp -= cost; d.owned = true; d.level = next; n++;
      }
    }
    // tokens +1
    const rec = recTokens();
    for (const st of B.ROW_STATS) {
      while (tokensOf(st) < (rec[st] || 0) && S.xp >= tokenNextCost(st)) {
        S.xp -= tokenNextCost(st);
        S.bonuses.find((b) => b.stat === st).n++;
        n++;
      }
    }
    if (!n) { toast('No hay XP suficiente'); return; }
    log(`Entrenados ${n} dados (${S.xp} XP restantes)`);
    toast(`${n} dados entrenados`);
    persist(); render();
  }

  /* ===================== TIRADA DE DADOS ===================== */
  function facePool(die) {
    const sk = B.findSkill(die.name, die.level);
    const out = [];
    (sk && sk.faces ? sk.faces : []).forEach((f, i) => {
      const n = f.sides || 0;
      for (let k = 0; k < n; k++) out.push({ faceIndex: i, sides: n, ability: f.ability || {}, icon: f.icon });
    });
    return out;
  }
  /* ===================== CALCULADORA DE DAÑO ESPERADO ===================== */
  // Daño de una cara: combate-icon-1 = 1, combat-icon-2 = 2, y se intenta leer
  // "Deal N damage" / "haz N de daño" del texto del efecto.
  function faceDamage(face) {
    const icon = String((face && face.icon) || '');
    if (/combat-icon-2/.test(icon)) return 2;
    if (/combat-icon-1/.test(icon)) return 1;
    const txt = B.cleanText((face && face.ability && face.ability.description) || '') || '';
    const m = txt.match(/(\d+)\s*(?:de\s+)?(?:da[nñ]o|damage|puntos? de da[nñ]o)/i);
    if (m) return parseInt(m[1], 10);
    return 0;
  }
  /** Reparto de daño de un dado: {damage: nº de caras de 6} */
  function dieDamageDist(die) {
    const pool = facePool(die);
    const dist = {};
    if (!pool.length) return { dist, faces: 0 };
    pool.forEach((f) => { const d = faceDamage(f); dist[d] = (dist[d] || 0) + 1; });
    return { dist, faces: pool.length };
  }
  /** Convolución exacta de varias distribuciones (probs) */
  function convolve(probs) {
    let acc = { 0: 1 };
    probs.forEach((p) => {
      const next = {};
      Object.entries(acc).forEach(([a, pa]) => {
        Object.entries(p).forEach(([b, pb]) => {
          const k = Number(a) + Number(b);
          next[k] = (next[k] || 0) + pa * pb;
        });
      });
      acc = next;
    });
    return acc;
  }
  /** Calcula la previsión de daño de los dados marcados */
  function damageForecast(ids, threshold) {
    const pool = [...S.dice, ...combatDiceOf()];
    const chosen = pool.filter((d) => ids.includes(d.id) && d.owned && dieState(d) === 'available');
    const rows = chosen.map((d) => {
      const { dist, faces } = dieDamageDist(d);
      const probs = {};
      Object.entries(dist).forEach(([k, n]) => { probs[k] = n / (faces || 6); });
      const mean = Object.entries(dist).reduce((n, [k, c]) => n + Number(k) * c, 0) / (faces || 6);
      const min = Math.min(...Object.keys(dist).map(Number));
      const max = Math.max(...Object.keys(dist).map(Number));
      return { die: d, dist, faces, probs, mean, min, max, dmgFaces: (dist[1] || 0) + (dist[2] || 0) };
    });
    const exact = convolve(rows.map((r) => r.probs));
    const total = rows.reduce((n, r) => n + r.mean, 0);
    const min = rows.reduce((n, r) => n + r.min, 0);
    const max = rows.reduce((n, r) => n + r.max, 0);
    let pAtLeast = 0;
    if (threshold != null) Object.entries(exact).forEach(([k, p]) => { if (Number(k) >= threshold) pAtLeast += p; });
    return { rows, exact, total, min, max, pAtLeast, threshold };
  }
  function setDmgCalc(on) { S.dmgCalc = !!on; persist(); render(); }
  function setDmgThreshold(v) {
    S.dmgThreshold = v === '' ? null : Math.max(0, Math.min(99, parseInt(v, 10) || 0));
    persist(); render();
  }
  function dmgCalcHtml() {
    if (!S || !S.dmgCalc) return '';
    const ids = [...pick];
    const fc = damageForecast(ids, S.dmgThreshold == null ? null : S.dmgThreshold);
    if (!fc.rows.length) return `<div class="panel" style="margin-top:10px"><div class="row" style="justify-content:space-between"><b class="small">📊 Daño esperado</b><button class="btn sm ghost" data-dmgclose>✕</button></div><p class="small muted" style="margin:6px 0 0">Marca dados entrenados y disponibles para calcular su daño.</p></div>`;
    const pct = Math.round(fc.pAtLeast * 1000) / 10;
    const bars = Object.entries(fc.exact).sort((a, b) => Number(a[0]) - Number(b[0]));
    return `<div class="panel" style="margin-top:10px">
      <div class="row" style="justify-content:space-between;align-items:center">
        <b class="small">📊 Daño esperado de ${fc.rows.length} ${fc.rows.length === 1 ? 'dado' : 'dados'}</b>
        <button class="btn sm ghost" data-dmgclose title="Cerrar">✕</button>
      </div>
      <div class="row" style="gap:18px;margin-top:8px;align-items:flex-end;flex-wrap:wrap">
        <div><div class="tiny muted">Daño medio</div><div style="font-size:22px;font-weight:800;color:#e6c982">${Math.round(fc.total * 100) / 100}</div></div>
        <div><div class="tiny muted">Rango posible</div><div style="font-size:18px;font-weight:700">${fc.min} – ${fc.max}</div></div>
        <div><div class="tiny muted">Prob. de hacer al menos</div>
          <div class="row" style="gap:6px;align-items:center">
            <input type="number" min="0" max="99" value="${S.dmgThreshold == null ? '' : S.dmgThreshold}" placeholder="0" data-dmgthr style="width:64px;padding:4px 6px;border-radius:6px;border:1px solid #3a3a44;background:#141418;color:#e8e2d6">
            <span style="font-size:18px;font-weight:700;color:${pct >= 50 ? '#9fe0b4' : '#e79b8a'}">${S.dmgThreshold == null ? '—' : pct + '%'}</span>
          </div>
        </div>
      </div>
      <div class="tiny muted" style="margin-top:8px">Cálculo exacto sobre las ${fc.rows.reduce((n, r) => n + r.faces, 0)} caras de los dados seleccionados (sin simulación).</div>
      <div style="margin-top:8px">
        ${bars.map(([k, p]) => `<div class="row" style="gap:8px;align-items:center;margin:2px 0">
          <span class="tiny muted" style="width:38px;text-align:right">${k} daño</span>
          <div style="flex:1;height:8px;background:#1c1c22;border-radius:5px;overflow:hidden"><div style="width:${Math.max(1, Math.round(p * 100))}%;height:100%;background:${Number(k) >= (S.dmgThreshold || 0) ? '#8a6d34' : '#3a3a44'}"></div></div>
          <span class="tiny" style="width:48px">${Math.round(p * 1000) / 10}%</span>
        </div>`).join('')}
      </div>
      <div class="divider"></div>
      <div class="tiny muted">Por dado: ${fc.rows.map((r) => `${h(r.die.name)} ${r.die.level ? 'Lv.' + r.die.level : ''} · media ${Math.round(r.mean * 100) / 100} (${r.min}–${r.max})`).join(' · ')}</div>
    </div>`;
  }

  /* ===================== POSTURA Y DADOS LANZABLES ===================== */
  // Reglamento (pág. 60, «Reunir los dados»): solo se lanzan dados de habilidad que
  // estén disponibles y que o no tengan símbolo de forma de combate, o tengan el de tu
  // forma actual. Los dados de Combate se lanzan con cualquier forma salvo la mágica
  // (pág. 21/24) y también en la defensiva. Cada dado cuenta para el límite de su
  // propia estadística (Aguante o Magia).
  /** Forma de combate del dado ('' = no tiene símbolo: se lanza en cualquier forma) */
  function dieForm(d) {
    if (!d) return '';
    if (d.kind === 'combat') return 'COMBAT';   // comodín: nunca restringe por forma
    const sk = B.findSkill(d.name, d.level);
    const line = (sk && sk.line) || '';
    const l = (B.linesByName && B.linesByName[line]) || (B.D.lines || []).find((x) => x.name === line);
    if (l && l.battleForm) return l.battleForm;
    if (sk && sk.battleForm) return sk.battleForm;
    return '';
  }
  /** Estadística a la que cuenta el dado (para el límite por activación) */
  function dieStat(d) {
    if (d.kind === 'combat') return 'Combat';
    const sk = B.findSkill(d.name, d.level);
    const l = sk && B.linesByName ? B.linesByName[sk.line] : null;
    if (l && l.stat) return l.stat;
    const b = (B.D.characters || []).find((x) => x.id === S.buildId);
    const mat = B.normalizeMat(b ? b.mat : null);
    const base = B.matDice(mat).find((x) => x.name === d.name);
    return base ? B.ROW_STATS[base.row] : 'Stamina';
  }
  /** ¿Puede este dado lanzarse con la postura actual? Devuelve null si sí, o el motivo */
  function rollBlockReason(d) {
    const form = S.battleForm;
    if (d.kind === 'combat') {
      if (form === 'Magic') return 'Los dados de Combate no pueden lanzarse en forma mágica';
      return null;
    }
    const f = dieForm(d);
    if (!f) return null;                       // sin símbolo: siempre permitido
    if (f === form) return null;
    return `${d.name} es de forma ${B.FORM_ES[f] || f} y estás en ${B.FORM_ES[form] || form}`;
  }
  /** Selección válida para la postura actual: [{ok, blocked:[{d, motivo}]}] */
  function rollCheck(ids) {
    const pool = [...S.dice, ...combatDiceOf()];
    const chosen = pool.filter((d) => ids.includes(d.id) && d.owned && dieState(d) === 'available');
    const blocked = chosen.map((d) => ({ d, motivo: rollBlockReason(d) })).filter((x) => x.motivo);
    const ok = chosen.filter((d) => !rollBlockReason(d));
    // límite por estadística: no más dados que puntos de esa estadística
    const st = stats();
    const overflow = [];
    const byStat = {};
    ok.forEach((d) => { const k = dieStat(d); (byStat[k] = byStat[k] || []).push(d); });
    Object.entries(byStat).forEach(([k, arr]) => {
      const limit = k === 'Combat' ? null : (st[k.toLowerCase()] || 0);
      if (limit != null && arr.length > limit) overflow.push({ stat: k, n: arr.length, limit });
    });
    return { ok, blocked, overflow };
  }
  function rollBlockedHtml() {
    const avail = [...S.dice, ...combatDiceOf()].filter((d) => d.owned && dieState(d) === 'available');
    if (!avail.length) return '';
    const bad = avail.map((d) => ({ d, motivo: rollBlockReason(d) })).filter((x) => x.motivo);
    if (!bad.length) return '';
    return `<div class="tiny" style="margin-top:6px;color:#e6b98a">Con la forma ${h(B.FORM_ES[S.battleForm] || S.battleForm)} no puedes lanzar: ${bad.map((x) => h(x.d.name)).join(', ')}</div>`;
  }

  function rollDice(ids) {
    const pool = [...S.dice, ...combatDiceOf()];
    const chosen = pool.filter((d) => ids.includes(d.id) && d.owned && dieState(d) === 'available');
    if (!chosen.length) { toast('Selecciona al menos un dado entrenado y disponible'); return; }
    // 1) la postura manda: nada de lanzar dados de otra forma de combate
    const chk = rollCheck(ids);
    if (chk.blocked.length) {
      toast(`No puedes lanzar ${chk.blocked[0].d.name}: ${chk.blocked[0].motivo}`);
      return;
    }
    if (chk.overflow.length) {
      const o = chk.overflow[0];
      toast(`Máximo ${o.limit} dados de ${B.STAT_ES[o.stat] || o.stat} por activación (has marcado ${o.n})`);
      return;
    }
    const results = chosen.map((d) => {
      const fp = facePool(d);
      if (!fp.length) return { die: d, face: null, prob: 0, exhausted: false };
      const face = fp[Math.floor(Math.random() * fp.length)];
      return { die: d, face, prob: 1 / fp.length };
    });
    // 2) Sin acciones automáticas: cada dado queda «en espera» hasta que el jugador decida
    //    qué hacer con él (agotar, slot activo o drenar), en el orden que quiera.
    results.forEach((r) => {
      const type = (r.face && r.face.ability && r.face.ability.type) || '';
      r.type = type;
      r.exhausted = false;                        // nada se agota solo
      r.pending = true;                           // pendiente de decisión manual
      pick.delete(r.die.id);                      // sale de la selección para la próxima tirada
    });
    S.lastRoll = { at: Date.now(), results };
    log(`Tirada de ${chosen.length} dados · en espera de decisión`);
    persist(); render();
  }

  /* ===================== HP / TENACIDAD ===================== */
  function setHp(v) {
    S.hp = Math.max(0, Math.min(stats().health, v));
    persist(); render();
  }
  function damage(n) {
    let dmg = n;
    if (S.bonusHp > 0) { const use = Math.min(S.bonusHp, dmg); S.bonusHp -= use; dmg -= use; }
    S.hp = Math.max(0, S.hp - dmg);
    log(`-${n} HP${S.hp === 0 ? ' (derrotado)' : ''}`);
    persist(); render();
  }
  function heal(n) {
    S.hp = Math.min(stats().health, S.hp + n);
    log(`+${n} HP`);
    persist(); render();
  }
  function setTen(v) { S.tenacity = Math.max(0, Math.min(B.TENACITY_MAX, v)); persist(); render(); }

  /** Atributos actuales = base del mat + tokens comprados */
  function stats() {
    // S.stats ya trae los tokens que el mat de la build entrena de serie; encima se suman
    // los tokens que el jugador ha entrenado además (S.bonuses). Combat no es atributo.
    const st = { ...S.stats };
    for (const b of (S.bonuses || [])) {
      const k = String(b.stat || '').toLowerCase();
      if (st[k] != null && k !== 'combat') st[k] += (b.n || 0);
    }
    return st;
  }

  /* ===================== RENDER ===================== */
  /** Valores iniciales (raza) y objetivo (build al final) de cada parámetro */
  function paramRange() {
    const b = (B.D.characters || []).find((x) => x.id === S.buildId);
    const race = b ? B.buildRace(b) : null;
    const rec = recTokens();
    const out = {};
    B.ROW_STATS.forEach((k) => {
      const key = k.toLowerCase();
      const init = (race && race[key]) || 0;                 // valor real de raza
      const max = init + (rec[k] || 0);                      // build completa
      // Combat: huecos del mat ya entrenados (los de raza cuentan desde el inicio)
      const now = k === 'Combat'
        ? Math.max(init, combatOwned().length)
        : ((S.stats && S.stats[key]) || 0) + tokensOf(k);
      out[k] = { init, max, now };
    });
    // Enfriamiento: no se entrena. Inicio = el de la RAZA (lo que trae la ficha de raza),
    // objetivo = el de la CLASE (b.cooldown). La capacidad de recuperación con la que
    // empieza la partida es la de la clase, como dice el reglamento (pág. 23/61).
    const cdInit = (race && race.cooldown) || 0;
    const cdMax = Math.max(cdInit, (b && b.cooldown) || 0);
    out.Cooldown = { init: cdInit, max: cdMax, now: S.cooldownStat, start: S.cooldownStat };
    return out;
  }

  function uid() { return Math.random().toString(36).slice(2, 10); }
  function togglePick(id) { pick.has(id) ? pick.delete(id) : pick.add(id); render(); }

  /** Fichas de PS: una ficha blanca vale 5 PS, una roja 1 PS.
   *  Se pintan «llenas» exactamente las que representan la vida que queda,
   *  empezando por las de 5 (como en el tablero de aventurero). */
  function hpPips(total, left) {
    const max = Math.max(0, total | 0);
    const now = Math.max(0, Math.min(max, left | 0));
    const out = [];
    // descomposición: fichas de 5 mientras quepan en la vida ACTUAL, el resto de 1
    const whites = Math.floor(now / 5);
    const reds = now % 5;
    const whitesMax = Math.floor(max / 5);
    const redsMax = max % 5;
    for (let i = 0; i < Math.max(whites, whitesMax); i++) {
      out.push(`<div class="hpchip white ${i < whites ? '' : 'off'}" title="5 PS"></div>`);
    }
    for (let i = 0; i < Math.max(reds, redsMax); i++) {
      out.push(`<div class="hpchip ${i < reds ? '' : 'off'}" title="1 PS"></div>`);
    }
    return out.join('');
  }
  function hpBarHtml() {
    const st = stats();
    const total = st.health;
    const left = S.hp + (S.bonusHp || 0);
    return hpPips(total, S.hp) +
      Array.from({ length: Math.max(0, S.bonusHp || 0) }, () => `<div class="hpchip bonus" title="PS de bonificación"></div>`).join('');
  }

  function rowLabel(row) {
    const first = row[0];
    return B.linesByName[first] ? first : (first || 'Combat');
  }

  function combatFaceHtml(icon) {
    const face = B.iconUrl(icon);
    return face ? `<img src="${face}" alt="">` : '';
  }
  function dieIconHtml(d, cls) {
    const sk = B.findSkill(d.name, d.level);
    const icon = sk && sk.faces && sk.faces[0] ? sk.faces[0].icon : null;
    if (d.kind === 'combat' && icon) return combatFaceHtml(icon);
    const face = icon ? B.iconUrl(icon) : null;
    if (face) return `<img src="${face}" alt="">`;
    return `<span class="tinyname">${h(d.kind === 'combat' ? 'Combat' : d.name)}</span>`;
  }

  /** Estilo del dado de la mesa: fondo de su rama y sombra/texto según luminancia. */
  function dieLineStyle(d) {
    const sk = B.findSkill(d.name, d.level);
    const line = d.kind === 'combat' ? 'Combat Offensive' : (sk && sk.line) || d.name;
    const c = B.lineColour(line);
    const dark = B.luminance(c.main) <= 0.42;
    return { style: `--dm:${c.main};--dd:${c.deep};--di:${c.ink}`, cls: 'ldie' + (dark ? ' ldark' : '') };
  }

  function matCellHtml(d, row, col) {
    const st = dieState(d);
    const isSel = sel && sel.row === d.row && sel.col === d.col;
    const locked = !d.owned;
    const cost = dieNextCost(d);
    const LC = dieLineStyle(d);
    return `<div class="cell die ${LC.cls} ${locked ? 'locked' : st} ${isSel ? 'sel' : ''} ${pick.has(d.id) ? 'picked' : ''}" style="${LC.style}"
      data-die="${d.id}" title="Lv.${d.level} ${h(B.tr(d.name))}${locked ? ' · sin entrenar (coste ' + cost + ' XP)' : ' · ' + st + ' · clic para lanzar, o usa el menú para agotarlo o llevarlo a un slot activo'}">
      <span class="lv">${d.level}</span>
      ${dieIconHtml(d)}
      ${locked ? `<span class="lock">🔒</span><span class="cost">${cost}</span>` : ''}
      ${(!locked && st === 'available') ? `<span class="cmenu">
        <button class="cbtn exh" data-dieexhaust="${d.id}" title="Agotar: enviarlo a la pista de enfriamiento">⤓</button>
        <button class="cbtn act" data-dieactive="${d.id}" title="Llevar a un slot activo">◆</button>
      </span>` : ''}
      ${pick.has(d.id) ? `<span class="chk">✓</span>` : ''}
    </div>`;
  }

  /** Celda del mat para un hueco «+1 Combat»: aloja el dado de combate entrenado en ese hueco */
  function combatCellHtml(d, col, extra) {
    const xtra = extra ? ' extra' : '';
    const note = extra ? ' · hueco añadido: la raza da este dado de Combate y el mat no lo reservaba' : '';
    if (!d) {
      return `<div class="cell token combat" title="Hueco de entrenamiento de la línea Combat (sin usar)">${tokenIcon('Combat')}<span class="bl">+1</span></div>`;
    }
    const st = combatState(d);
    const LC = dieLineStyle(d);
    const ready = st === 'available' && d.owned;
    if (!d.owned) {
      const LK = B.dieSkin('Combat Offensive');
      return `<div class="cell die combatdie ${LK.cls} locked${xtra}" style="${LK.style}" data-combatdie="${d.id}"
        title="${h(B.tr(d.name))} ${d.id.replace('cx', '#')} · sin entrenar (coste ${combatNextCost()} XP)${note}">
        <span class="lv">${d.level}</span>${dieIconHtml(d)}<span class="lock">🔒</span><span class="cost">${combatNextCost()}</span>
      </div>`;
    }
    return `<div class="cell die combatdie ${LC.cls} ${st}${xtra} ${pick.has(d.id) ? 'picked' : ''} ${ready ? 'menu' : ''}" style="${LC.style}"
      data-combatdie="${d.id}" title="${h(B.tr(d.name))} ${d.id.replace('cx', '#')} Lv.${d.level} · ${st === 'available' ? 'disponible: clic para lanzar, o usa el menú para agotarlo o llevarlo a un slot activo' : st === 'cooldown' ? 'en la pista de enfriamiento' : st === 'active' ? 'en un slot activo' : 'drenado'}">
      <span class="lv">${d.level}</span>
      ${dieIconHtml(d)}
      ${pick.has(d.id) ? '<span class="chk">✓</span>' : ''}
      ${ready ? `<span class="cmenu">
        <button class="cbtn exh" data-cxexhaust="${d.id}" title="Agotar: usarlo para hacer daño y mandarlo a la pista de enfriamiento">⤓</button>
        <button class="cbtn act" data-cxactive="${d.id}" title="Llevar a un slot activo para prevenir daño">◆</button>
      </span>` : ''}
    </div>`;
  }

  function renderMatGrid() {
    const build = (B.D.characters || []).find((x) => x.id === S.buildId);
    const base = B.normalizeMat(build ? build.mat : null);
    const st = stats();
    let html = '';
    for (let r = 0; r < 4; r++) {
      const row = base[r];
      const lineL = B.linesByName[row[0]] ? row[0] : '';
      const lineR = B.linesByName[row[7]] ? row[7] : '';
      const isCombatRow = (r === 3) || row[0] === 'Combat' || lineR === 'Combat';
      const label = lineL || (isCombatRow ? 'Combat' : '');
      const tot = B.ROW_STATS[r];
      let cells = '';
      // huecos libres de la fila y tokens ya entrenados (máx. los que recomienda la build)
      const emptyCols = [];
      for (let c = 1; c <= 6; c++) {
        const parsed = B.parseCell(row[c]);
        if (parsed.kind !== 'empty') continue;
        if (S.dice.some((d) => d.row === r && d.col === c)) continue;
        emptyCols.push(c);
      }
      const tokenCells = new Set(emptyCols.slice(0, tokensOf(tot)));
      // huecos «+1 Combat» de esta fila, en orden; cada uno aloja un dado de combate
      const combatSlotDice = [];
      if (isCombatRow) for (let c = 1; c <= 6; c++) {
        const pc = B.parseCell(row[c]);
        if (pc.kind === 'stat' && pc.upgrade && pc.stat === 'Combat') combatSlotDice.push(c);
      }
      let combatIdx = 0;
      // Fila Combat: si la raza da más puntos de Combate que huecos «+1 Combat» tiene el mat,
      // se añaden los huecos que falten para que TODOS los dados de combate tengan su casilla.
      const extraCombat = isCombatRow ? Math.max(0, combatDiceOf().length - combatSlotDice.length) : 0;
      let extraLeft = extraCombat;
      for (let c = 1; c <= 6; c++) {
        const parsed = B.parseCell(row[c]);
        const die = S.dice.find((d) => d.row === r && d.col === c);
        if (die) cells += matCellHtml(die, r, c);
        else if (tokenCells.has(c)) cells += `<div class="cell token bonus ${B.STAT_COLOR[tot]}" title="+1 ${B.STAT_ES[tot]} entrenado">${botseStatToken(tot)}</div>`;
        else if (parsed.kind === 'stat' && parsed.upgrade && parsed.stat === 'Combat') {
          // hueco de entrenamiento de la línea Combat: aloja el dado correspondiente,
          // esté entrenado o no (así se ve arriba lo que tienes, no el objetivo final)
          const dice = combatDiceOf();
          const d = dice[combatIdx];
          const col = combatSlotDice[combatIdx];
          combatIdx++;
          cells += combatCellHtml(d, col);
        }
        else if (parsed.kind === 'stat') cells += `<div class="cell token ${B.STAT_COLOR[parsed.stat]}" title="${parsed.upgrade ? '+1 ' : ''}${B.STAT_ES[parsed.stat]}">${parsed.upgrade ? botseStatToken(parsed.stat) : B.STAT_ES[parsed.stat]}</div>`;
        else if (parsed.kind === 'label') cells += `<div class="cell label">${h(parsed.text)}</div>`;
        else if (parsed.kind === 'empty' && extraLeft > 0) {
          // hueco añadido por la app: la raza aporta un dado de Combate que el mat no reservaba
          const d = combatDiceOf()[combatIdx];
          combatIdx++; extraLeft--;
          cells += combatCellHtml(d, c, true);
        }
        else cells += `<div class="empty-slot"><div class="cell empty" aria-hidden="true"></div></div>`;
      }
      html += `<div class="matrow-b">
        <div class="matrow-cells">${cells}</div>
      </div>`;
    }
    return html;
  }

  /* ---------- iconos de atributo ---------- */
  /** Iconos de atributo (SVG dibujados aquí: la fuente no los publica sueltos) */
  const STAT_SVG = {
    Health: '<path d="M12 21s-8-4.9-8-10.2A4.8 4.8 0 0 1 12 7a4.8 4.8 0 0 1 8 3.8C20 16.1 12 21 12 21z"/>',
    Stamina: '<path d="M13.5 2 5 13h5l-1.5 9L19 10h-5.5l1.5-8z"/>',
    Magicka: '<path d="M12 2c2.6 3.2 5.5 6.2 5.5 10A5.5 5.5 0 0 1 12 17.5 5.5 5.5 0 0 1 6.5 12C6.5 8.2 9.4 5.2 12 2z"/><circle cx="12" cy="20" r="1.6"/>',
    Combat: '<path d="M3 21l4-1 9.5-9.5-3-3L4 17l-1 4zM17.5 2.5 14 6l3.5 3.5L21 6z"/>'
  };
  const STAT_TINT = { Health: '#ef7d6b', Stamina: '#7fcb98', Magicka: '#7fa8ea', Combat: '#e4e4e4' };
  function tokenIcon(stat) {
    const path = STAT_SVG[stat] || STAT_SVG.Health;
    const color = STAT_TINT[stat] || '#e4e4e4';
    return `<svg class="sticon" viewBox="0 0 24 24" fill="${color}" aria-label="${h(B.STAT_ES[stat])}"><g>${path}</g></svg>`;
  }
  function botseStatToken(stat) {
    const icons = {
      Health: { cls: 'text-red-300', path: '<path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/>', name: 'Salud' },
      Stamina: { cls: 'text-emerald-300', path: '<path d="M13.5 2L4 13.5h6.5L9.5 22 20 10.5h-6.5l1-8.5z"/>', name: 'Aguante' },
      Magicka: { cls: 'text-blue-300', path: '<path d="M12 2C13.1 7.7 16.3 10.9 22 12c-5.7 1.1-8.9 4.3-10 10-1.1-5.7-4.3-8.9-10-10 5.7-1.1 8.9-4.3 10-10z"/>', name: 'Magia' }
    };
    const icon = icons[stat];
    if (!icon) return tokenIcon(stat);
    return `<div class="botse-token ${icon.cls} is-trained" aria-label="${icon.name}"><svg class="token-icon" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">${icon.path}</svg></div>`;
  }

  /* ---------- entrenamiento ---------- */

  /* ---------- descripción de los dados de Combate ---------- */
  function combatFacesHtml(/* un solo dado para atacar o defender */) {
    const sk = combatSkill();
    const faces = (sk && sk.faces && sk.faces.length) ? sk.faces : [
      { icon: '/icons/skills/combat/combat-icon-1.png', sides: 4 },
      { icon: '/icons/skills/combat/combat-icon-2.png', sides: 1 },
      { icon: '/icons/skills/tenacity-icon.png', sides: 1 },
    ];
    return `<div class="cdfaces" style="${(() => { const c = B.lineColour((sk && sk.line) || 'Combat Offensive'); return `--dm:${c.main};--dd:${c.deep};--di:${c.ink}`; })()}">
      ${faces.map((f) => `<div class="cdface">
        <div class="diebox"><div class="die-face ldie${B.luminance(B.lineColour((sk && sk.line) || 'Combat Offensive').main) <= 0.42 ? ' ldark' : ''}"><img src="${B.iconUrl(f.icon) || ''}" alt="">${f.sides ? `<span class="sides">×${f.sides}</span>` : ''}</div><span class="prob">${f.sides ? (Math.round((f.sides / 6) * 1000) / 10) + '%' : ''}</span></div>
        <span class="tiny">${f.ability && f.ability.description ? h(B.cleanText(B.tr(f.ability.description))) : 'Sin efecto'}</span>
      </div>`).join('')}
    </div>`;
  }

  function combatDescHtml() {
    return `<div class="combatdesc">
      <div class="cd-row">
        <div class="cd-h"><img class="badgeicon" src="${B.iconUrl('/icons/ui/instant.svg') || ''}" alt="">Un dado, dos usos: agotarlo para daño o llevarlo a un slot activo</div>
        <p class="tiny muted" style="margin:2px 0 4px"><b>1 cara sin efecto · 4 caras 1 daño · 1 cara 2 daños</b></p>
        ${combatFacesHtml()}
      </div>
    </div>`;
  }


  function trainPanelHtml() {
    const build = (B.D.characters || []).find((x) => x.id === S.buildId);
    const lines = B.buildLines(build || { mat: [] });
    const owned = S.dice.filter((d) => d.owned).length;
    const rec = recTokens();
    return `<div class="panel">
      <div class="row" style="justify-content:space-between;align-items:flex-start">
        <div>
          <h3 style="margin:0">Entrenamiento</h3>
          <p class="small muted" style="margin:2px 0 0">Todos los parámetros empiezan en su valor real de raza. Los dados de combate vienen ya entrenados según la raza (la línea Combat no se puede desentrenar). Entrena el resto de dados y tokens con el XP guardado para llegar a la build recomendada.</p>
        </div>
        <div class="row" style="gap:8px;align-items:center">
          <span class="chip gold">XP: ${S.xp}</span>
          <button class="btn sm" data-trainall>Entrenar lo máximo posible</button>
        </div>
      </div>

      <div class="divider"></div>
      <b class="small">Parámetros y tokens +1</b>
      <p class="tiny muted" style="margin:2px 0 8px">Cada mejora de una misma fila cuesta lo que marca su columna en el tapete: <b>1.ª y 2.ª = 1 PE · 3.ª y 4.ª = 2 PE · 5.ª y 6.ª = 3 PE</b>. La columna «recomendado» es lo que entrena la build.</p>
      <div class="tokgrid">
        ${B.ROW_STATS.map((st) => {
          const k = st.toLowerCase();
          const baseV = (S.stats && S.stats[k]) || 0;
          const have = tokensOf(st);
          const want = rec[st] || 0;
          const now = baseV + have;
          const target = baseV + want;
          const full = have >= want;
          const tc = tokenNextCost(st);
          const tr = tokenRefund(st);
          return `<div class="tokcard ${full ? 'done' : ''}">
            <div class="th">${tokenIcon(st)}<b>${h(B.STAT_ES[st])}</b>
              <span class="chip tiny ${full ? 'ok' : ''}">${have}/${want}</span></div>
            <div class="tvals"><span>ahora <b>${now}</b></span><span class="muted">→</span><span>recomendado <b>${target}</b></span></div>
            <div class="tact">
              <button class="btn sm" data-tokminus="${st}" ${have > 0 ? '' : 'disabled'} title="Recuperar ${tr} XP">−</button>
              <span class="tiny muted" title="Coste de la siguiente mejora de esta fila">${full ? '—' : tc + ' XP'}</span>
              <button class="btn sm ${(!full && S.xp >= tc) ? 'primary' : ''}" data-tokplus="${st}" ${(!full && S.xp >= tc) ? '' : 'disabled'} title="Entrenar +1 ${h(B.STAT_ES[st])} (${tc} XP)">+</button>
            </div>
          </div>`;
        }).join('')}
      </div>

      <div class="divider"></div>
      <div class="row" style="justify-content:space-between"><b class="small">Dados de Combate</b>
        <span class="tiny muted">${combatDiceOf().length} huecos «+1 Combat» en el mat · entrenados ${combatOwned().length}/${combatDiceOf().length}</span></div>
      <p class="tiny muted" style="margin:2px 0 8px">Entrenados de raza: ${(B.buildRace(build || {}) || {}).combat || 0} · cada mejora de Combate cuesta 1, 1, 2, 2, 3, 3 PE por orden (los dados de la raza son gratis) · siguiente: <b>${combatNextCost()} PE</b>.</p>
      ${combatDiceOf().length ? `<div class="dicegrid">
        ${combatDiceOf().map((d) => {
          const top = d.target || 1;
          const next = d.owned ? d.level + 1 : 1;
          const maxed = d.owned && d.level >= top;
          const cost = combatNextCost();
          const back = combatUntrainValue(d);
          return `<div class="traincard ${d.owned ? 'on' : ''}">
            <div class="tdie ${B.dieSkin(B.dieLine(d.name, d.level)).cls}" style="${B.dieSkin(B.dieLine(d.name, d.level)).style}">${dieIconHtml(d)}<span class="lv">C${d.owned ? d.level : ''}</span></div>
            <div class="tinfo"><b>${h(d.name.replace('Combat ', 'Combat · '))} ${d.id.replace('cx', '#')}</b><span class="tiny muted">${d.owned ? `entrenado · Lv.${d.level}${maxed ? ' (máx. de la build)' : ` · objetivo Lv.${top}`}` : `sin entrenar · objetivo Lv.${top}`}</span></div>
            <div class="tact">
              ${d.fromRace ? '<span class="chip tiny" title="La línea Combat no se puede desentrenar">raza</span>' : ''}
              ${maxed
                ? `<span class="chip ok">Lv.${d.level}</span>${d.fromRace ? '' : `<button class="btn sm ghost" data-untraincombat="${d.id}" title="Desentrenar y recuperar ${back} XP">↺</button>`}`
                : `<button class="btn sm ${S.xp >= cost ? 'primary' : ''}" data-traincombat="${d.id}" ${S.xp >= cost ? '' : 'disabled'} title="Subir a Lv.${next}">${d.owned ? 'Lv.' + next : ''} ${cost} XP</button>${(d.owned && !d.fromRace) ? `<button class="btn sm ghost" data-untraincombat="${d.id}" title="Desentrenar y recuperar ${back} XP">↺</button>` : ''}`}
            </div>
          </div>`;
        }).join('')}
      </div>` : `<p class="small" style="color:var(--gold2)">Esta build no tiene huecos «+1 Combat» en el mat, así que no entrena dados de combate.</p>`}

      <div class="divider"></div>
      <div class="row" style="justify-content:space-between"><b class="small">Dados de habilidad</b>
        <span class="tiny muted">por línea: 1.º y 2.º dado = 1 PE · 3.º y 4.º = 2 PE · 5.º y 6.º = 3 PE · entrenados ${owned}/${S.dice.length}</span></div>
      ${lines.map((ln) => {
        const dice = S.dice.filter((d) => {
          const sk = B.findSkill(d.name, d.level);
          return sk && sk.line === ln;
        }).sort((a, b) => a.level - b.level || a.name.localeCompare(b.name));
        if (!dice.length) return '';
        return `<div class="trainline">
          <div class="tline"><b>${h(ln)}</b><span class="tiny muted">${dice.filter((d) => d.owned).length}/${dice.length} · siguiente ${nextCost(lineSteps(ln))} PE</span></div>
          <div class="dicegrid">
            ${dice.map((d) => {
              const cost = d.owned ? dieRefund(d) : dieNextCost(d);
              return `<div class="traincard ${d.owned ? 'on' : ''}">
                <div class="tdie ${B.dieSkin(B.dieLine(d.name, d.level)).cls}" style="${B.dieSkin(B.dieLine(d.name, d.level)).style}">${dieIconHtml(d)}<span class="lv">${d.level}</span></div>
                <div class="tinfo"><b>${h(B.tr(d.name))}</b><span class="tiny muted">Lv.${d.level}</span></div>
                <div class="tact">
                  ${d.owned
                    ? `<span class="chip ok">entrenado</span><button class="btn sm ghost" data-untrain="${d.id}" title="Recuperar ${cost} XP">↺</button>`
                    : `<button class="btn sm ${S.xp >= cost ? 'primary' : ''}" data-train="${d.id}" ${S.xp >= cost ? '' : 'disabled'}>${cost} XP</button>`}
                </div>
              </div>`;
            }).join('')}
          </div>
        </div>`;
      }).join('')}
    </div>`;
  }

  /* ---------- tirada ---------- */
  /* Acciones manuales de un dado resuelto: nada se hace solo. El jugador decide para cada
     dado, en el orden que quiera, si lo agota (pista de enfriamiento), lo lleva a un slot
     activo o lo drena (solo si su cara trae DRAINED). */
  function rollActionsHtml(r) {
    const d = r.die;
    const st = dieState(d);
    const isDrain = /drained/i.test((r.face && r.face.ability && r.face.ability.type) || '');
    if (st !== 'available') {
      const txt = { cooldown: 'agotado · en la pista', active: 'en un slot activo', drained: 'drenado' }[st] || st;
      return `<div class="row" style="gap:6px;margin-top:8px">
        <span class="chip" style="border-color:#3a3f4a;color:#9aa0ad">${h(txt)}</span>
        ${st === 'drained' ? `<button class="btn sm ghost" data-undrain="${d.id}" title="Recuperar el dado drenado">Recuperar</button>` : ''}
      </div>`;
    }
    return `<div class="row" style="gap:6px;margin-top:8px;flex-wrap:wrap">
      <button class="btn sm" data-dieexhaust="${d.id}" title="Agotar: va a la pista de enfriamiento (orden de recuperación el que elijas)">Agotar</button>
      <button class="btn sm" data-dieactive="${d.id}" title="Llevar a un slot activo para prevenir daño con este valor">Slot activo</button>
      ${isDrain ? `<button class="btn sm ghost" data-drain="${d.id}" title="Drenar: el dado queda bloqueado hasta el final de la batalla">Drenar</button>` : ''}
    </div>`;
  }

  function rollPanelHtml() {
    const avail = [...S.dice, ...combatDiceOf()].filter((d) => d.owned && dieState(d) === 'available');
    const lr = S.lastRoll;
    const per = {};
    if (lr) lr.results.forEach((r) => {
      if (!r.face) return;
      const key = (r.face.ability && r.face.ability.description) || 'Sin efecto';
      per[key] = per[key] || { n: 0, type: (r.face.ability && r.face.ability.type) || '' };
      per[key].n++;
    });
    const totalSides = lr ? lr.results.reduce((n, r) => n + (r.face ? 1 / r.prob : 0), 0) : 0;
    // dados de la tirada aún sin decidir (combate o de habilidad): el jugador elige qué hacer
    const pending = (lr ? lr.results : []).filter((r) => {
      const d = dieById(r.die.id);
      return d && dieState(d) === 'available';
    });
    return `<div class="panel">
      <div class="row" style="justify-content:space-between;align-items:flex-start">
        <div>
          <h3 style="margin:0">Lanzar dados</h3>
          <p class="small muted" style="margin:2px 0 0">Elige varios dados entrenados y disponibles (clic en el mat o abajo) y lánzalos a la vez. Solo se pueden lanzar dados sin símbolo de forma o de tu forma actual: <b>${h(B.FORM_ES[S.battleForm] || S.battleForm)}</b>${S.battleForm === 'Magic' ? ' (los dados de Combate no valen en forma mágica)' : ''}. Al lanzar, <b>ningún dado se agota solo</b>: cada uno queda en espera de que decidas si lo agotas (pista de enfriamiento), lo llevas a un slot activo o lo drenas si su cara trae DRAINED, en el orden que quieras.</p>
          ${rollBlockedHtml()}
        </div>
        <div class="row" style="gap:8px">
          <button class="btn sm ghost" data-pickall>Seleccionar todos</button>
          <button class="btn sm ghost" data-picknone>Limpiar</button>
          <button class="btn primary" data-roll ${pick.size ? '' : 'disabled'}>🎲 Lanzar dados</button>
        </div>
      </div>
      ${pending.length ? `<div class="row" style="gap:8px;margin-top:10px;padding:8px 10px;border:1px solid #3a4a5a;border-radius:10px;background:rgba(80,120,160,.08);flex-wrap:wrap">
        <span class="small" style="color:#a9c6e0">${pending.length} ${pending.length === 1 ? 'dado lanzado esperando' : 'dados lanzados esperando'} tu decisión (ninguno se agota solo):</span>
        ${pending.map((r) => `<span class="chip" style="border-color:#3f5b78;color:#bcd6ee">${h(dieLabel(r.die))}</span>
          <button class="btn sm" data-dieexhaust="${r.die.id}" title="Agotar: pista de enfriamiento">Agotar</button>
          <button class="btn sm" data-dieactive="${r.die.id}" title="Llevar a un slot activo">Slot activo</button>
          ${/drained/i.test((r.face && r.face.ability && r.face.ability.type) || '') ? `<button class="btn sm ghost" data-drain="${r.die.id}">Drenar</button>` : ''}`).join('')}
      </div>` : ''}
      <div class="dicegrid pickdice-grid" style="margin-top:10px">
        ${avail.length ? avail.map((d) => `<button class="pickdie ${pick.has(d.id) ? 'on' : ''}" data-pick="${d.id}" title="Lv.${d.level} ${h(B.tr(d.name))}">
          <div class="tdie ${B.dieSkin(B.dieLine(d.name, d.level)).cls}" style="${B.dieSkin(B.dieLine(d.name, d.level)).style}">${dieIconHtml(d)}<span class="lv">${d.level}</span></div>
          <span class="tinyname">${h(d.kind === 'combat' ? 'Combat ' + d.id.replace('cx', '#') : d.name)}</span></button>`).join('') : `<p class="small" style="color:var(--gold2)">Aún no hay dados entrenados disponibles: entrénalos en el panel «Entrenamiento de dados» (${[...S.dice, ...combatDiceOf()].filter((d) => !d.owned).length} sin entrenar) o recupera los que están en la pista de enfriamiento.</p>`}
      </div>
      ${lr ? `<div class="divider"></div>
        <div class="row" style="justify-content:space-between"><b>Resultado de la tirada</b>
          <span class="tiny muted">${new Date(lr.at).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })} · ${lr.results.length} dados · ${Math.round(totalSides)} caras</span></div>
        <div class="rollres">
          ${lr.results.map((r) => {
            const sk = B.findSkill(r.die.name, r.die.level);
            const faceHtml = r.face ? (r.die.kind === 'combat' ? combatFaceHtml(r.face.icon) : (B.iconUrl(r.face.icon) ? `<img src="${B.iconUrl(r.face.icon)}" alt="">` : '')) : '';
            const p = r.face ? Math.round(r.prob * 1000) / 10 : 0;
            const same = r.face ? ((sk && sk.faces) || []).filter((f) => B.cleanText(f.ability && f.ability.description) === B.cleanText(r.face.ability && r.face.ability.description)).reduce((n, f) => n + (f.sides || 0), 0) : 0;
            const pEff = Math.round((same / 6) * 1000) / 10;
            const ftype = (r.face && r.face.ability && r.face.ability.type) || '';
            const isDrain = /drained/i.test(ftype);
            return `<div class="rollcard">
              <div class="rh"><div class="tdie ${B.dieSkin(B.dieLine(r.die.name, r.die.level)).cls}" style="${B.dieSkin(B.dieLine(r.die.name, r.die.level)).style}">${faceHtml}<span class="lv">${r.die.level}</span></div>
                <div><b>${h(B.tr(r.die.name))}</b><div class="tiny muted">${h(sk ? B.tr(sk.line) : '')} · ${r.face ? (r.face.sides + '/6 caras') : 'sin caras'}</div></div>
                <span class="chip" title="Probabilidad de esta cara">${p}%</span>
                <span class="chip gold" title="Probabilidad total de este efecto en el dado">${pEff}% efecto</span>
                </div>
              <p>${r.face && r.face.ability && r.face.ability.type ? `<span class="badge-type t-${r.face.ability.type === 'Active Slot' ? 'active' : r.face.ability.type === 'Drained' ? 'drained' : r.face.ability.type === 'Cooldown Track' ? 'instant' : 'instant'}">${h(B.tr(r.face.ability.type))}</span> ` : ''}${h(B.cleanText(B.tr(r.face && r.face.ability && r.face.ability.description))) || '<span class="muted">Sin efecto</span>'}</p>
              ${rollActionsHtml(r)}
            </div>`;
          }).join('')}
        </div>
        <div class="divider"></div>
        <b class="small">Resumen por efecto</b>
        <div class="ability-list" style="margin-top:6px">
          ${Object.entries(per).sort((a, b) => b[1].n - a[1].n).map(([k, v]) => `<div class="ability"><div class="an"><b>${v.n}×</b>${v.type ? `<span class="tagline">${h(B.tr(v.type))}</span>` : ''}</div><p>${h(B.cleanText(B.tr(k))) || 'Sin efecto'}</p></div>`).join('')}
        </div>` : ''}
    </div>`;
  }

  function cooldownHtml() {
    const cdStart = S.cooldownStart != null ? S.cooldownStart : S.cooldownStat;
    const slots = S.cooldown.map((c) => {
      if (c.kind === 'die') {
        const d = dieById(c.dieId);
        const sk = d && B.findSkill(d.name, d.level);
        const face = sk && sk.faces && sk.faces[0] ? B.iconUrl(sk.faces[0].icon) : null;
        const SKd = d ? B.dieSkin(B.dieLine(d.name, d.level)) : { cls: '', style: '' };
        return `<div class="die-slot ${SKd.cls}" style="${SKd.style}" data-cd="${c.uid}" title="Lv.${d ? d.level : ''} ${d ? h(B.tr(d.name)) : ''} · clic para recuperar">
          <span class="lv">${d ? d.level : ''}</span>${face ? `<img src="${face}" alt="">` : ''}<span class="x">✕</span></div>`;
      }
      if (c.kind === 'status') {
        const st = B.STATUSES.find((x) => x.name === c.name);
        return `<div class="die-slot status" data-cd="${c.uid}" title="${h(B.tr(c.name))} · clic para retirar">
          <img src="${B.iconUrl(st ? st.icon : '') || ''}" alt=""><span class="x">✕</span></div>`;
      }
      const over = c.kind === 'over';
      // Fatiga ligera = dado plateado · Extenuación (sobre-fatiga) = dado negro
      return `<div class="die-slot ${over ? 'over' : 'fatigue'} fatigadie" data-cd="${c.uid}" title="${over ? 'Extenuación (sobre-fatiga) · dado negro · clic para retirar' : 'Fatiga ligera · dado plateado · clic para retirar'}">
        <span class="fdie" aria-hidden="true"></span><span class="x">✕</span></div>`;
    }).join('');
    const empty = Array.from({ length: Math.max(0, DICE_MAX - S.cooldown.length) }, () => `<div class="die-slot empty"></div>`).join('');
    const drained = [...S.dice, ...(S.combatDice || [])].filter((d) => d.owned && d.drained);
    const drainedHtml = drained.length
      ? `<div class="drainedbox"><span class="tiny" style="color:#c98a8a;font-weight:800">DRENADOS (${drained.length}) · no vuelven hasta el final de la batalla</span>
          <div class="slotsrow">${drained.map((d) => `<div class="die-slot drained ${B.dieSkin(B.dieLine(d.name, d.level)).cls}" style="${B.dieSkin(B.dieLine(d.name, d.level)).style}" data-undrain="${d.id}" title="Lv.${d.level} ${h(B.tr(d.name))} · clic para recuperar">
            <span class="lv">${d.level}</span>${dieIconHtml(d)}<span class="x">↺</span></div>`).join('')}</div></div>`
      : '';
    return slots + empty + drainedHtml;
  }

  function activeHtml() {
    const slots = S.active.map((a) => {
      const d = dieById(a.dieId);
      const sk = d && B.findSkill(d.name, d.level);
      const defaultIcon = sk && sk.faces && sk.faces[0] ? sk.faces[0].icon : null;
      const icon = a.faceIcon || defaultIcon;
      const faceHtml = d && d.kind === 'combat' && icon ? combatFaceHtml(icon) : (icon ? `<img src="${B.iconUrl(icon)}" alt="">` : '');
      const SKa = d ? B.dieSkin(B.dieLine(d.name, d.level)) : { cls: '', style: '' };
      return `<div class="die-slot ${SKa.cls}" style="${SKa.style}" data-active="${a.dieId}" title="Lv.${d ? d.level : ''} ${d ? h(B.tr(d.name)) : ''} · clic para agotar y enviar a enfriamiento">
        <span class="lv">${d ? d.level : ''}</span>${faceHtml}<span class="x">✕</span></div>`;
    }).join('');
    const empty = Array.from({ length: Math.max(0, B.ACTIVE_MAX - S.active.length) }, () => `<div class="die-slot empty"></div>`).join('');
    return slots + empty;
  }

  function tenHtml() {
    return Array.from({ length: B.TENACITY_MAX }, (_, i) => `<div class="tenpip ${i < S.tenacity ? 'on' : ''}" data-ten="${i + 1}" title="Tenacidad ${i + 1}"></div>`).join('');
  }

  function formHtml() {
    return B.FORMS.map((f) => `<button class="formbtn ${S.battleForm === f ? 'on' : ''}" data-form="${f}" title="${h(B.FORM_RANGE[f])}">
      <img src="${B.iconUrl(B.FORM_ICON[f]) || ''}" alt=""><span>${h(B.FORM_ES[f])}</span></button>`).join('');
  }

  function sideHtml() {
    const b = (B.D.characters || []).find((x) => x.id === S.buildId);
    const cls = B.buildClass(b);
    const race = B.buildRace(b);
    const ca = B.classAbilities(cls, S.classMode);
    const raceAb = race ? [race.ability, race.ability2].filter(Boolean).map((x) => B.splitNamed(B.tr(x))) : [];
    const ready = S.items.filter((i) => i.active && !i.discarded);
    const pack = S.items.filter((i) => !i.active && !i.discarded);
    const selDie = sel ? S.dice.find((d) => d.row === sel.row && d.col === sel.col) : null;
    const selSk = selDie ? B.findSkill(selDie.name, selDie.level) : null;
    const selState = selDie ? dieState(selDie) : null;

    return `
    <div class="panel">
      <h3>Acciones del dado</h3>
      ${selDie ? `<div class="row" style="gap:10px;margin-bottom:10px">
          ${selSk && selSk.faces && selSk.faces[0] ? `<div class="die-face ${B.dieSkin(selSk.line).cls}" style="${B.dieSkin(selSk.line).style}"><img src="${B.iconUrl(selSk.faces[0].icon) || ''}" alt=""></div>` : ''}
          <div><b>Lv.${selDie.level} ${h(B.tr(selDie.name))}</b><div class="tiny muted">${h(selSk ? B.tr(selSk.line) : '')} · ${selState === 'available' ? 'disponible' : selState === 'cooldown' ? 'en enfriamiento' : selState === 'active' ? 'en slot activo' : 'drenado'}</div></div>
        </div>
        <div class="row">
          <button class="btn sm" data-act="exhaust" ${selState === 'available' ? '' : 'disabled'}>Agotar → enfriamiento</button>
          <button class="btn sm" data-act="active" ${selState === 'available' ? '' : 'disabled'}>→ Slot activo</button>
          <button class="btn sm" data-act="fromActive" ${selState === 'active' ? '' : 'disabled'}>Sacar del slot</button>
          <button class="btn sm" data-act="recover" ${selState === 'cooldown' ? '' : 'disabled'}>Recuperar</button>
          <button class="btn sm danger" data-act="drain" ${selState === 'available' ? '' : 'disabled'}>Drenar (batalla)</button>
          <button class="btn sm ghost" data-act="viewDie">Ver caras</button>
        </div>
        ${selSk ? `<div class="tiny" style="margin-top:10px;color:#c6cbd5">${(selSk.ability || []).map((a) => (a.ability && a.ability.type ? `<span class="badge-type t-${a.ability.type === 'Active Slot' ? 'active' : a.ability.type === 'Drained' ? 'drained' : 'instant'}">${h(B.tr(a.ability.type))}</span> ` : '') + h(B.cleanText(B.tr(a.ability && a.ability.description)))).join('<br>')}</div>` : ''}
      ` : `<p class="small muted" style="margin:0">Selecciona un dado en el mat para agotarlo, ponerlo en un slot activo, recuperarlo o drenarlo.</p>`}
    </div>

    <div class="panel">
      <h3>Clase · ${h(cls ? B.tr(cls.name) : '—')}</h3>
      <div class="row" style="margin-bottom:8px">
        <div class="seg" style="display:flex;border:1px solid var(--line2);border-radius:10px;overflow:hidden">
          <button class="btn sm ghost" data-mode="novice" style="${S.classMode === 'novice' ? 'background:rgba(216,176,106,.16);color:var(--gold2)' : ''}">Novato</button>
          <button class="btn sm ghost" data-mode="master" style="${S.classMode === 'master' ? 'background:rgba(216,176,106,.16);color:var(--gold2)' : ''}">Maestro</button>
        </div>
      </div>
      ${ca.innate ? `<div class="ability innate"><div class="an"><b>Habilidad innata</b></div><p>${B.richText(ca.innate).replace(/\n/g, '<br>')}</p></div>` : ''}
      ${S.classMode === 'novice' && ca.upgrade ? `<div class="ascensor"><div class="an"><b>Ascenso a Maestro</b></div><p>${B.richText(ca.upgrade).replace(/\n/g, '<br>')}</p></div>` : ''}
      <div class="ability-list" style="margin-top:8px">
        ${ca.abilities.map((a, i) => `<div class="ability">
          <div class="an rev"><span class="ten">${a.cost != null ? `${a.cost} tenacidad` : 'coste variable'}</span><b>${h(B.tr(a.name))}</b></div>
          <p>${a.text}</p>
          <div class="row" style="margin-top:6px">
            <button class="btn sm" data-useability="${i}" ${a.cost == null || S.tenacity >= a.cost ? '' : 'disabled'}>${a.cost != null ? `Usar (gasta ${a.cost})` : 'Usar (coste = nivel del dado)'}</button>
            ${a.upgrade && a.upgrade !== '—' ? `<span class="tiny" style="color:var(--gold2)">Maestro: ${a.upgrade}</span>` : ''}
          </div>
        </div>`).join('')}
      </div>
    </div>

    <div class="panel">
      <h3>Raza · ${h(race ? B.tr(race.name) : '—')}</h3>
      <div class="ability-list">
        ${raceAb.map((a, i) => `<div class="ability"><div class="an"><b>${h(a.name || 'Innata')}</b>${a.name ? `<button class="btn sm ghost" data-applyrace="${i}" title="Anotar en el registro">Usar</button>` : ''}</div><p>${a.text}</p></div>`).join('')}
      </div>
      <p class="tiny muted" style="margin:8px 0 0">Cada habilidad de raza se usa una vez por batalla.</p>
    </div>

    <div class="panel">
      <h3>Objetos (${ready.length}/${ITEM_READY_MAX} listos · ${S.items.filter((i) => !i.discarded).length}/8 en total)</h3>
      ${ready.length ? `<div class="ability-list">${ready.map((i) => itemRow(i)).join('')}</div>` : `<p class="small muted">No hay objetos en los slots listos.</p>`}
      ${pack.length ? `<div class="divider"></div><div class="tagline" style="margin-bottom:6px">Mochila</div>
        <div class="ability-list">${pack.map((i) => itemRow(i)).join('')}</div>` : ''}
    </div>

    <div class="panel">
      <h3>Registro</h3>
      <div style="max-height:220px;overflow:auto;font-size:12px;color:#c3c8d3">
        ${S.log.length ? S.log.slice(0, 40).map((l) => `<div style="padding:3px 0;border-bottom:1px dashed #1f2431"><span class="muted tiny">${new Date(l.t).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })}</span> ${h(l.msg)}</div>`).join('') : '<span class="muted">Sin actividad todavía.</span>'}
      </div>
    </div>`;
  }

  function itemRow(i) {
    return `<div class="item-card ${i.rarity === 'Legendary' ? 'legendary' : ''}" style="${i.expended ? 'opacity:.6' : ''}">
      <div class="ih"><b>${B.ITEM_TYPE_ICON[i.type] ? `<img class="typeicon" src="${B.iconUrl(B.ITEM_TYPE_ICON[i.type]) || ''}" alt="">` : ''}${h(B.tr(i.name))}</b><span class="tagline">${h(B.ITEM_TYPE_ES[i.type] || i.type)}${i.expended ? ' · gastado' : ''}</span></div>
      <p>${h(B.cleanText(B.tr(i.effect))).replace(/\n/g, '<br>')}</p>
      ${i.overtax_effect ? `<div class="ot"><b>Sobrecarga:</b> ${h(B.cleanText(B.tr(i.overtax_effect)))}</div>` : ''}
      ${i.type === 'Pet' && i.pet_charges ? `<p class="tiny" style="margin-top:6px">HP de la mascota: ${i.petHp || 0}/${i.pet_charges}</p>` : ''}
      <div class="row" style="margin-top:7px">
        <button class="btn sm" data-item-ready="${h(i.slug)}">${i.active ? 'A mochila' : 'A slot listo'}</button>
        ${(i.type === 'Potion' || String(i.effect).toLowerCase().includes('expend')) ? `<button class="btn sm" data-item-expend="${h(i.slug)}">${i.expended ? 'Refrescar' : 'Expender'}</button>` : ''}
        ${i.type === 'Pet' && i.pet_charges ? `<button class="btn sm" data-item-pet="${h(i.slug)}">+1 HP mascota</button>` : ''}
        <button class="btn sm danger" data-item-discard="${h(i.slug)}">Descartar</button>
      </div>
    </div>`;
  }

  function render() {
    const v = el('view');
    if (!S) {
      v.innerHTML = `<div class="empty">
        <h2 style="margin-bottom:8px">Mesa de juego</h2>
        <p>Elige una build para empezar a jugar la partida con su dashboard completo.</p>
        <button class="btn primary" id="goBuilds" style="margin-top:12px">Ver builds</button>
      </div>`;
      el('goBuilds').addEventListener('click', () => setTab('builds'));
      return;
    }
    const b = (B.D.characters || []).find((x) => x.id === S.buildId);
    const race = b ? B.buildRace(b) : null;
    const cls = b ? B.buildClass(b) : null;
    const p = B.portrait(race ? race.name : '', b ? b.portrait || 1 : 1);

    v.innerHTML = `
      <div class="row" style="margin-bottom:12px">
        <div class="row" style="gap:12px">
          ${p ? `<div class="ph" style="width:56px;height:56px;border-radius:12px;background:url('${p}') center top/cover;border:1px solid var(--line2)"></div>` : ''}
          <div>
            <h2 style="margin:0">${h(S.name)}</h2>
            ${(() => { const bb = (B.D.characters || []).find((x) => x.id === S.buildId); return bb && VIEWS.targetChipHtml ? VIEWS.targetChipHtml(bb, true) : ''; })()}
            <p class="muted small" style="margin:0">${h(race ? B.tr(race.name) : '')} · ${h(cls ? B.tr(cls.name) : '')} · ${h(S.classMode === 'master' ? 'Maestro' : 'Novato')}</p>
          </div>
        </div>
        <div class="grow"></div>
        <button class="btn sm" id="backToBuild">Ver ficha de la build</button>
        <button class="btn sm" id="saveNote">Guardar nota</button>
        <button class="btn sm danger" id="resetSession">Reiniciar partida</button>
      </div>

      <div class="mat-layout">
        <div>
          <div class="matboard">
            <div class="mb-head">
              <div>
                <div class="tagline">Salud ${S.hp}/${stats().health}${S.bonusHp ? ` +${S.bonusHp} extra` : ''}<span class="tiny muted" title="Salud de la raza y salud máxima que permite la build"> · raza ${paramRange().Health.init} · objetivo ${paramRange().Health.max}</span></div>
                <div class="hpbar">${hpBarHtml()}</div>
                <div class="row" style="margin-top:6px">
                  <button class="btn sm" data-hp="-1">−1</button>
                  <button class="btn sm" data-hp="-3">−3</button>
                  <button class="btn sm" data-hp="+1">+1</button>
                  <button class="btn sm" data-hp="+3">+3</button>
                  <button class="btn sm" data-bonus="+1">+HP extra</button>
                  <button class="btn sm ghost" data-bonus="-1">−HP extra</button>
                  <button class="btn sm ghost" data-fullheal>Curar del todo</button>
                </div>
              </div>
              <div class="grow"></div>
              <div>
                <div class="tagline">Tenacidad ${S.tenacity}/${B.TENACITY_MAX}</div>
                <div class="tenpips">${tenHtml()}</div>
                <div class="row" style="margin-top:6px">
                  <button class="btn sm" data-tenplus>+1</button>
                  <button class="btn sm ghost" data-tenclear>Vaciar</button>
                </div>
              </div>
            </div>

            <div class="row" style="justify-content:space-between;margin-bottom:8px">
              <div class="tagline">Forma de combate · ${h(B.FORM_ES[S.battleForm] || S.battleForm)}</div>
              <div class="tiny muted">${h(B.FORM_RANGE[S.battleForm] || '')}</div>
            </div>
            <div class="forms">${formHtml()}</div>

            <div class="divider"></div>
            <div class="mat-stage">
              ${(ranges => [B.ROW_STATS[0], B.ROW_STATS[1]].map((st) => {
                const R = ranges[st];
                return `<div class="sc ${B.STAT_COLOR[st]}"><div class="sc-h">${tokenIcon(st)}<span class="side-name">${h(B.STAT_ES[st])}</span><b class="side-value">${R.now}</b></div><div class="side-ref">raza ${R.init} · objetivo ${R.max}</div></div>`;
              }).join(''))(paramRange()).replace(/^/, '<div class="stat-side">').replace(/$/, '</div>')}
              <div class="matrows">${renderMatGrid()}</div>
              ${(ranges => [B.ROW_STATS[2], B.ROW_STATS[3]].map((st) => {
                const R = ranges[st];
                const sideIcon = st === 'Magicka'
                  ? '<svg class="side-magicka-star" viewBox="0 0 24 24" fill="currentColor" aria-label="Magia"><path d="M12 2C13.1 7.7 16.3 10.9 22 12c-5.7 1.1-8.9 4.3-10 10-1.1-5.7-4.3-8.9-10-10 5.7-1.1 8.9-4.3 10-10z"/></svg>'
                  : st === 'Combat'
                    ? '<img class="side-combat-shield" src="./icons/skills/one-hand-and-shield/defensive-posture-icon.png" alt="Combate">'
                    : tokenIcon(st);
                return `<div class="sc ${B.STAT_COLOR[st]}"><div class="sc-h">${sideIcon}<span class="side-name">${h(B.STAT_ES[st])}</span><b class="side-value">${R.now}</b></div><div class="side-ref">raza ${R.init} · objetivo ${R.max}</div></div>`;
              }).join(''))(paramRange()).replace(/^/, '<div class="stat-side">').replace(/$/, '</div>')}
            </div>
            ${dmgCalcHtml()}
            <div class="panel" style="margin-top:14px">
              <h3>Descripción de los dados seleccionados</h3>
              <div id="dieInfo">${dieInfoHtml()}</div>
            </div>

            <div class="rollbar">
              <span class="small muted">${pick.size ? 'Dados marcados para lanzar' : 'Pulsa los dados del mat para marcarlos'}</span>
              <div class="row" style="gap:6px">
                <button class="btn sm ghost" data-picknone ${pick.size ? '' : 'disabled'}>Limpiar</button>
                <button class="btn sm" data-dmgcalc ${pick.size ? '' : 'disabled'} title="Daño medio, rango y probabilidad de superar la defensa del objetivo">📊 Calcular daño medio</button>
                <button class="btn primary" data-roll ${pick.size ? '' : 'disabled'}>🎲 Lanzar dados</button>
              </div>
              ${rollBlockedHtml()}
            </div>

            <div class="tracks">
              <div class="track active-track">
                <div class="thead"><b>Slots activos (${S.active.length}/4)</b>
                  <span class="tiny muted">máx. 4 dados</span></div>
                <div class="slotsrow">${activeHtml()}</div>
              </div>
              <div class="track cooldown-track">
                <div class="thead"><b>Pista de enfriamiento (${S.cooldown.length}/13)</b>
                  ${S.cooldown.length >= 13 ? '<span class="track-full">llena</span>' : '<span class="tiny muted">Recuperación: ' + S.cooldownStat + '</span>'}</div>
                <div class="slotsrow">${cooldownHtml()}</div>
                <div class="recovery">
                  <button class="btn sm primary" data-recoverstep>Recuperar ${S.cooldownStat} (paso de recuperación)</button>
                  <button class="btn sm" data-fatigue="light"><img class="btnicon" src="${B.iconUrl(B.FATIGUE.light.icon) || ''}" alt="">Fatiga ligera</button>
                  <button class="btn sm" data-fatigue="over"><img class="btnicon" src="${B.iconUrl(B.FATIGUE.over.icon) || ''}" alt="">Sobre-fatiga</button>
                  <details class="status-picker">
                    <summary class="btn sm">+ Dado de estado…</summary>
                    <div class="status-menu">
                      ${B.STATUSES.map((s) => `<button type="button" class="status-option" data-statusadd="${h(s.name)}"><img src="${B.iconUrl(s.icon) || ''}" alt="">${h(B.tr(s.name))}</button>`).join('')}
                    </div>
                  </details>
                  <button class="btn sm ghost" data-recoverall>Recuperar todo</button>
                </div>
              </div>
            </div>

            <div class="divider"></div>
            <div class="row" style="justify-content:space-between">
              <div class="row" style="gap:10px">
                <span class="chip gold">XP guardado: ${S.xp}</span>
                <button class="btn sm" data-xp="1">+1 XP</button>
                <button class="btn sm" data-xp="5">+5 XP</button>
                <button class="btn sm ghost" data-xp="-1">−1 XP</button>
              </div>
              <div class="row" style="gap:8px">
                <span class="tiny muted">Enfriamiento (raza ${paramRange().Cooldown.init} · objetivo ${paramRange().Cooldown.max})</span>
                <button class="btn sm" data-cdstat="-1">−</button>
                <b>${S.cooldownStat}</b>
                <button class="btn sm" data-cdstat="1">+</button>
              </div>
            </div>
          </div>

          ${rollPanelHtml()}
          ${trainPanelHtml()}
        </div>

        <aside class="side">${sideHtml()}</aside>
      </div>`;

    wire();
  }

  function dieInfoHtml() {
    const selDie = sel ? S.dice.find((d) => d.row === sel.row && d.col === sel.col) : null;
    if (!selDie) return `<p class="small muted" style="margin:0">Haz clic en cualquier dado del mat para ver sus caras y qué hace cada una.</p>`;
    const sk = B.findSkill(selDie.name, selDie.level);
    if (!sk) return `<p class="small muted">No se encontró la ficha de este dado.</p>`;
    return VIEWS.diceDetailHtml(sk);
  }

  function wire() {
    const v = el('view');
    v.querySelectorAll('[data-drain]').forEach((n) => n.addEventListener('click', () => drainDie(n.dataset.drain)));
    v.querySelectorAll('[data-cxexhaust]').forEach((n) => n.addEventListener('click', (e) => {
      e.stopPropagation(); exhaustDie(n.dataset.cxexhaust);
    }));
    v.querySelectorAll('[data-cxactive]').forEach((n) => n.addEventListener('click', (e) => {
      e.stopPropagation(); sendToActive(n.dataset.cxactive);
    }));
    v.querySelectorAll('[data-combatdie]').forEach((n) => n.addEventListener('click', () => {
      const d = combatDiceOf().find((x) => x.id === n.dataset.combatdie);
      if (!d) return;
      if (!d.owned) { toast('Ese hueco de combate aún no tiene un dado entrenado'); return; }
      if (combatState(d) !== 'available') { toast('Ese dado de combate no está disponible'); return; }
      if (pick.has(d.id)) pick.delete(d.id); else pick.add(d.id);
      render();
    }));
    v.querySelectorAll('[data-dieexhaust]').forEach((n) => n.addEventListener('click', (e) => {
      e.stopPropagation(); exhaustDie(n.dataset.dieexhaust);
    }));
    v.querySelectorAll('[data-dieactive]').forEach((n) => n.addEventListener('click', (e) => {
      e.stopPropagation(); sendToActive(n.dataset.dieactive);
    }));
    v.querySelectorAll('[data-die]').forEach((n) => n.addEventListener('click', (e) => {
      const d = S.dice.find((x) => x.id === n.dataset.die);
      if (!d) return;
      if (!d.owned) { toast(`Dado sin entrenar · ${dieNextCost(d)} XP para entrenarlo`); return; }
      if (e.shiftKey) { togglePick(d.id); return; }
      sel = { row: d.row, col: d.col };
      if (dieState(d) === 'available') pick.add(d.id);
      render();
    }));
    v.querySelectorAll('[data-pick]').forEach((n) => n.addEventListener('click', () => togglePick(n.dataset.pick)));
    v.querySelector('[data-pickall]')?.addEventListener('click', () => {
      [...S.dice, ...combatDiceOf()].forEach((d) => { if (d.owned && dieState(d) === 'available') pick.add(d.id); });
      render();
    });
    v.querySelector('[data-picknone]')?.addEventListener('click', () => { pick.clear(); render(); });
    v.querySelectorAll('[data-roll]').forEach((n) => n.addEventListener('click', () => { rollDice([...pick]); }));
    v.querySelectorAll('[data-dmgcalc]').forEach((n) => n.addEventListener('click', () => setDmgCalc(!S.dmgCalc)));
    v.querySelectorAll('[data-dmgclose]').forEach((n) => n.addEventListener('click', () => setDmgCalc(false)));
    v.querySelectorAll('[data-dmgthr]').forEach((n) => n.addEventListener('change', (e) => setDmgThreshold(e.target.value)));
    v.querySelectorAll('[data-train]').forEach((n) => n.addEventListener('click', () => trainDie(n.dataset.train)));
    v.querySelectorAll('[data-untrain]').forEach((n) => n.addEventListener('click', () => untrainDie(n.dataset.untrain)));
    v.querySelector('[data-trainall]')?.addEventListener('click', trainAll);
    v.querySelectorAll('[data-traincombat]').forEach((n) => n.addEventListener('click', () => trainCombat(n.dataset.traincombat)));
    v.querySelectorAll('[data-untraincombat]').forEach((n) => n.addEventListener('click', () => untrainCombat(n.dataset.untraincombat)));
    v.querySelectorAll('[data-tokplus]').forEach((n) => n.addEventListener('click', () => trainToken(n.dataset.tokplus)));
    v.querySelectorAll('[data-tokminus]').forEach((n) => n.addEventListener('click', () => untrainToken(n.dataset.tokminus)));
    v.querySelectorAll('[data-cd]').forEach((n) => n.addEventListener('click', () => removeCooldownEntry(n.dataset.cd)));
    v.querySelectorAll('[data-undrain]').forEach((n) => n.addEventListener('click', () => recoverDie(n.dataset.undrain)));
    v.querySelectorAll('[data-active]').forEach((n) => n.addEventListener('click', () => exhaustFromActive(n.dataset.active)));
    v.querySelectorAll('[data-ten]').forEach((n) => n.addEventListener('click', () => setTen(+n.dataset.ten === S.tenacity ? +n.dataset.ten - 1 : +n.dataset.ten)));
    v.querySelectorAll('[data-form]').forEach((n) => n.addEventListener('click', () => { S.battleForm = n.dataset.form; log(`Forma de combate → ${B.FORM_ES[S.battleForm]}`); persist(); render(); }));
    v.querySelectorAll('[data-hp]').forEach((n) => n.addEventListener('click', () => { const d = n.dataset.hp; d.startsWith('-') ? damage(-+d) : heal(+d.slice(1)); }));
    v.querySelectorAll('[data-bonus]').forEach((n) => n.addEventListener('click', () => { S.bonusHp = Math.max(0, S.bonusHp + +n.dataset.bonus); persist(); render(); }));
    v.querySelector('[data-fullheal]')?.addEventListener('click', () => { S.hp = stats().health; S.bonusHp = 0; log('Curado del todo'); persist(); render(); });
    v.querySelector('[data-tenplus]')?.addEventListener('click', () => setTen(S.tenacity + 1));
    v.querySelector('[data-tenclear]')?.addEventListener('click', () => setTen(0));
    v.querySelector('[data-recoverstep]')?.addEventListener('click', recoverStep);
    v.querySelector('[data-recoverall]')?.addEventListener('click', recoverAll);
    v.querySelectorAll('[data-fatigue]').forEach((n) => n.addEventListener('click', () => addFatigue(n.dataset.fatigue)));
    v.querySelectorAll('[data-statusadd]').forEach((n) => n.addEventListener('click', () => {
      addStatus(n.dataset.statusadd);
      n.closest('details')?.removeAttribute('open');
    }));
    v.querySelectorAll('[data-xp]').forEach((n) => n.addEventListener('click', () => { S.xp = Math.max(0, S.xp + +n.dataset.xp); persist(); render(); }));
    v.querySelectorAll('[data-cdstat]').forEach((n) => n.addEventListener('click', () => { S.cooldownStat = Math.max(0, Math.min(S.cooldownStatMax || 10, S.cooldownStat + +n.dataset.cdstat)); persist(); render(); }));
    v.querySelectorAll('[data-act]').forEach((n) => n.addEventListener('click', () => {
      const selDie = sel ? S.dice.find((d) => d.row === sel.row && d.col === sel.col) : null;
      if (!selDie) return;
      const a = n.dataset.act;
      if (a === 'exhaust') exhaust(selDie.id);
      else if (a === 'active') toActive(selDie.id);
      else if (a === 'fromActive') exhaustFromActive(selDie.id);
      else if (a === 'recover') recoverDie(selDie.id);
      else if (a === 'drain') drainDie(selDie.id);
      else if (a === 'viewDie') VIEWS.showDiceModal(B.findSkill(selDie.name, selDie.level));
    }));
    v.querySelectorAll('[data-mode]').forEach((n) => n.addEventListener('click', () => { S.classMode = n.dataset.mode; persist(); render(); }));
    v.querySelectorAll('[data-useability]').forEach((n) => n.addEventListener('click', () => {
      const b = (B.D.characters || []).find((x) => x.id === S.buildId);
      const ca = B.classAbilities(B.buildClass(b), S.classMode);
      const ab = ca.abilities[+n.dataset.useability];
      if (!ab) return;
      let cost = ab.cost;
      if (cost == null) {
        const lvl = prompt('Coste de tenacidad: nivel del dado drenado que recuperas (1-4):', '1');
        if (lvl == null) return;
        cost = Math.max(0, parseInt(lvl, 10) || 0);
      }
      if (S.tenacity < cost) { toast('No tienes tenacidad suficiente'); return; }
      S.tenacity -= cost;
      log(`Usada ${ab.name} (−${cost} tenacidad)`);
      persist(); render();
    }));
    v.querySelectorAll('[data-applyrace]').forEach((n) => n.addEventListener('click', () => {
      const b = (B.D.characters || []).find((x) => x.id === S.buildId);
      const r = b ? B.buildRace(b) : null;
      const ab = r ? [r.ability, r.ability2].filter(Boolean).map((x) => B.splitNamed(B.tr(x)))[+n.dataset.applyrace] : null;
      log(`Habilidad de raza usada: ${ab ? (ab.name || 'innata') : ''}`);
      persist(); render();
    }));
    v.querySelectorAll('[data-item-ready]').forEach((n) => n.addEventListener('click', () => {
      const it = S.items.find((x) => x.slug === n.dataset.itemReady);
      if (!it) return;
      if (!it.active && S.items.filter((x) => x.active && !x.discarded).length >= ITEM_READY_MAX) { toast(`Ya hay ${ITEM_READY_MAX} objetos listos: pasa uno a la mochila primero`); return; }
      it.active = !it.active;
      log(`${it.name} → ${it.active ? 'slot listo' : 'mochila'}`);
      toast(it.active ? `${it.name} en slot listo` : `${it.name} a la mochila`);
      persist(); render();
    }));
    v.querySelectorAll('[data-item-expend]').forEach((n) => n.addEventListener('click', () => {
      const it = S.items.find((x) => x.slug === n.dataset.itemExpend);
      if (!it) return; it.expended = !it.expended; log(`${it.name} ${it.expended ? 'expendido' : 'refrescado'}`); persist(); render();
    }));
    v.querySelectorAll('[data-item-pet]').forEach((n) => n.addEventListener('click', () => {
      const it = S.items.find((x) => x.slug === n.dataset.itemPet);
      if (!it) return; it.petHp = Math.min(it.pet_charges || 99, (it.petHp || 0) + 1); persist(); render();
    }));
    v.querySelectorAll('[data-item-discard]').forEach((n) => n.addEventListener('click', () => {
      const it = S.items.find((x) => x.slug === n.dataset.itemDiscard);
      if (!it) return; it.discarded = true; log(`${it.name} descartado`); persist(); render();
    }));
    el('backToBuild')?.addEventListener('click', () => { setTab('builds'); VIEWS.openBuild(S.buildId); });
    el('resetSession')?.addEventListener('click', resetSession);
    el('saveNote')?.addEventListener('click', () => {
      const n = prompt('Nota de la partida (se guarda en esta build):', S.notes || '');
      if (n != null) { S.notes = n; persist(); toast('Nota guardada'); }
    });
  }

  /* ===================== API ===================== */
  function renderOrStart() {
    if (!S) {
      const all = allSessions();
      const ids = Object.keys(all);
      if (ids.length) {
        S = migrate(all[ids[0]]) || newSession(all[ids[0]].buildId);
      }
    }
    render();
  }
  function setSessionFromStore(buildId) {
    const all = allSessions();
    if (all[buildId]) S = all[buildId];
  }

  /** Añade un objeto del catálogo a la mesa de juego (máx. 8 en total) */
  function addItem(slug) {
    if (!S) { toast('Primero elige una build en la Mesa de juego'); return false; }
    const src = B.itemsBySlug[slug];
    if (!src) { toast('Objeto no encontrado'); return false; }
    if (S.items.some((i) => i.slug === slug && !i.discarded)) {
      toast(`${src.name} ya está en la mesa`);
      return false;
    }
    const live = S.items.filter((i) => !i.discarded);
    if (live.length >= ITEM_MAX) {
      toast(`La mesa admite ${ITEM_MAX} objetos: descarta uno primero`);
      return false;
    }
    const readyNow = live.filter((i) => i.active).length;
    const item = {
      slug: src.slug, name: src.name, type: src.type, trait: src.trait, effect: src.effect,
      overtax_effect: src.overtax, rarity: src.rarity, code: src.code, pet_charges: src.pet || 0,
      active: readyNow < ITEM_READY_MAX,   // entra listo si hay hueco (máx. 4)
      expended: false, discarded: false, petHp: 0
    };
    S.items.push(item);
    log(`${item.name} añadido a la mesa (${item.active ? 'slot listo' : 'mochila'})`);
    toast(item.active ? `${item.name} añadido · slot listo` : `${item.name} añadido · mochila`);
    persist(); render();
    return true;
  }

  return { startWithBuild, addItem, trainToken, untrainToken, stats, recTokens, paramRange, render: renderOrStart, resetSession, innRest, get session() { return S; } };
})();
