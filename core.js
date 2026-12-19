/* ------------------------------------------------------------------
   BOTSE Builds y Mesa — núcleo: datos derivados, estado y utilidades
   ------------------------------------------------------------------ */
const BOTSE = (() => {
  const D = window.BOTSE_DATA || {};
  const M = window.BOTSE_MEDIA || { icons: {}, portraits: {} };

  /* ---------- iconos ---------- */
  const ICON = M.icons || {};
  const iconUrl = (p) => {
    if (!p) return null;
    if (p.startsWith('/icons/')) return '.' + p;
    if (p.startsWith('icons/')) return './' + p;
    const b = ICON[p];
    if (!b) return null;
    return (p.endsWith('.svg') ? 'data:image/svg+xml;base64,' : 'data:image/png;base64,') + b;
  };
  const iconIsSvg = (p) => false; // se sirven como data-url png

  /* ---------- retratos ---------- */
  const raceFolder = (name) => (name || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  function portrait(raceName, n) {
    const f = raceFolder(raceName);
    const set = (M.portraits || {})[f];
    if (!set) return null;
    const k = String(Math.min(Math.max(parseInt(n || 1, 10), 1), 10));
    const b64 = set[k] || set['1'];
    return b64 ? 'data:image/webp;base64,' + b64 : null;
  }

  /* ---------- índices ---------- */
  const byId = (arr) => Object.fromEntries((arr || []).map((x) => [x.id, x]));
  const racesById = byId(D.races);
  const classesById = byId(D.classes);
  const linesByName = Object.fromEntries((D.lines || []).map((l) => [l.name, l]));
  const skillsByLine = {};
  for (const s of D.skills || []) {
    (skillsByLine[s.line] = skillsByLine[s.line] || []).push(s);
  }
  for (const k in skillsByLine) skillsByLine[k].sort((a, b) => a.level - b.level || a.name.localeCompare(b.name));
  const skillByName = {};
  for (const s of D.skills || []) (skillByName[s.name] = skillByName[s.name] || []).push(s);
  const itemsBySlug = Object.fromEntries((D.items || []).map((i) => [i.slug, i]));
  const enemiesById = byId(D.enemies);
  const enemySkillsBySlug = Object.fromEntries((D.enemy_skills || []).map((e) => [e.slug, e]));
  const provincesById = byId(D.provinces);
  const guildsById = byId(D.guilds);

  /* ---------- constantes de juego ---------- */
  const STATS = ['Health', 'Stamina', 'Magicka', 'Combat'];
  const STAT_ES = { Health: 'Salud', Stamina: 'Aguante', Magicka: 'Magia', Combat: 'Combate' };
  const STAT_COLOR = { Health: 'health', Stamina: 'stamina', Magicka: 'magicka', Combat: 'combat' };
  const FORMS = ['Defensive', 'Light Weapon', 'Heavy Weapon', 'Ranged Weapon', 'Magic'];
  const FORM_ES = {
    'Defensive': 'Defensiva', 'Light Weapon': 'Arma ligera', 'Heavy Weapon': 'Arma pesada',
    'Ranged Weapon': 'Arma a distancia', 'Magic': 'Magia'
  };
  const FORM_ICON = {
    'Defensive': '/icons/ui/defensive.svg', 'Light Weapon': '/icons/ui/light-weapon.svg',
    'Heavy Weapon': '/icons/ui/heavy-weapon.svg', 'Ranged Weapon': '/icons/ui/ranged-weapon.svg',
    'Magic': '/icons/ui/magic.svg'
  };
  const FORM_RANGE = {
    'Defensive': 'Sin alcance: se usa para prevenir daño o preparar defensas.',
    'Light Weapon': 'Solo adyacente. Ataques cuerpo a cuerpo con habilidades de una mano.',
    'Heavy Weapon': 'Solo adyacente. Ataques cuerpo a cuerpo a dos manos.',
    'Ranged Weapon': 'No adyacente, hasta tu Aguante. Las unidades adyacentes no son objetivo.',
    'Magic': 'Hasta tu Magia. Los dados de Combate no pueden unirse a esta forma.'
  };
  const ITEM_TYPE_ICON = {
    'Armor': '/icons/ui/armor.svg', 'Clothing': '/icons/ui/clothing.svg', 'Consumable': '/icons/ui/consumable.svg',
    'Enchantment': '/icons/ui/enchantment.svg', 'Miscellaneous': '/icons/ui/miscellaneous.svg', 'Pet': '/icons/ui/pet.svg',
    'Potion': '/icons/ui/potion.svg', 'Weapon': '/icons/ui/weapon.svg'
  };
  const ITEM_TYPE_ES = {
    'Armor': 'Armadura', 'Clothing': 'Ropa', 'Consumable': 'Consumible', 'Enchantment': 'Encantamiento',
    'Miscellaneous': 'Miscelánea', 'Pet': 'Mascota', 'Potion': 'Poción', 'Weapon': 'Arma'
  };
  /** Icono de la línea de habilidad (constelación) */
  const lineIcon = (line) => {
    const slug = String(line || '').toLowerCase().replace(/[^a-z0-9]+/g, '-');
    return '/icons/skills/' + slug + '/icon.png';
  };
  /* Paleta por línea de habilidad (código Tailwind que usa botse-helper en
     database?tab=skill-lines) → hex. Cada línea: main (cuerpo del dado),
     deep (sombra/borde), ink (texto legible sobre main). */
  const TW = {
    'cyan-200': '#a5f3fc', 'blue-700': '#1d4ed8', 'purple-200': '#e9d5ff', 'sky-400': '#38bdf8',
    'neutral-300': '#d4d4d4', 'yellow-300': '#fde047', 'lime-200': '#d9f99d', 'lime-600': '#65a30d',
    'green-900': '#14532d', 'indigo-400': '#818cf8', 'red-800': '#991b1b', 'yellow-950': '#422006',
    'orange-500': '#f97316', 'emerald-300': '#6ee7b7', 'fuchsia-800': '#86198f', 'gray-700': '#374151',
    'teal-600': '#0d9488', 'lime-700': '#4d7c0f', 'yellow-700': '#a16207', 'red-900': '#7f1d1d',
    'rose-200': '#fecdd3', 'amber-400': '#fbbf24', 'blue-900': '#1e3a8a'
  };
  const LINE_COLOURS = {};
  function shade(hex, k) {
    const n = parseInt(hex.slice(1), 16);
    const f = (v) => Math.max(0, Math.min(255, Math.round(k < 0 ? v * (1 + k) : v + (255 - v) * k)));
    return '#' + [f(n >> 16), f((n >> 8) & 255), f(n & 255)].map((v) => v.toString(16).padStart(2, '0')).join('');
  }
  function luminance(hex) {
    const n = parseInt(hex.slice(1), 16);
    const ch = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => {
      const c = v / 255; return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
    });
    return 0.2126 * ch[0] + 0.7152 * ch[1] + 0.0722 * ch[2];
  }
  /** Color de texto que mejor contrasta con el fondo dado */
  const contrastInk = (hex) => (luminance(hex) > 0.42 ? '#14161c' : '#f6f7fb');
  const lineColour = (line) => LINE_COLOURS[line] || { tw: '', main: '#6b7280', deep: '#3f4652', ink: '#f6f7fb', type: '' };
  /** Piel del dado según su rama: atributos listos para insertar en el elemento.
   *  Devuelve { cls, style }: cls = 'ldie' (+ ' ldark' si el fondo es oscuro). */
  function dieSkin(line) {
    const c = lineColour(line);
    const dark = luminance(c.main) <= 0.42;
    return { cls: 'ldie' + (dark ? ' ldark' : ''), style: `--dm:${c.main};--dd:${c.deep};--di:${c.ink}` };
  }
  /** Rama de un dado por nombre de habilidad (Combat → Combat Offensive) */
  function dieLine(name, level) {
    if (/^combat/i.test(String(name || ''))) return 'Combat Offensive';
    const sk = findSkill(name, level);
    return (sk && sk.line) || '';
  }
  // se rellena una vez definidas las funciones auxiliares
  (D.lines || []).forEach((l) => {
    const tw = String(l.colour || '').replace('bg-', '');
    const main = TW[tw] || '#6b7280';
    LINE_COLOURS[l.name] = { tw, main, deep: shade(main, -0.34), ink: contrastInk(main), type: l.type };
  });

  const CONSTELLATION_ICON = { Mage: '/icons/ui/mage.svg', Thief: '/icons/ui/thief.svg', Warrior: '/icons/ui/warrior.svg' };
  const CONSTELLATION_ES = { Mage: 'Mago', Thief: 'Ladrón', Warrior: 'Guerrero' };
  const STATUSES = [
    { name: 'Bane', icon: '/icons/ui/bane.svg', desc: 'Esta unidad recibe 1 daño verdadero al inicio de cada uno de sus turnos.' },
    { name: 'Blind', icon: '/icons/ui/blind.svg', desc: 'Alcance 1, considera objetivo a los aliados y solo puede atacar a la unidad adyacente más fuerte. Los enemigos retiran el dado tras hacer daño.' },
    { name: 'Daze', icon: '/icons/ui/daze.svg', desc: 'No puede tirar dados el mismo turno en que se mueve, ni moverse el mismo turno en que tira dados. Se retira al final de su turno.' },
    { name: 'Fear', icon: '/icons/ui/fear.svg', desc: 'Se ignoran los efectos de sus habilidades (no afecta a dados de Combate ni a dados ya en slots activos o en la pista de enfriamiento).' },
    { name: 'Maim', icon: '/icons/ui/maim.svg', desc: 'Cuando tira dados de Combate, el daño total se reduce a la mitad, redondeando hacia abajo. No afecta al daño verdadero.' },
    { name: 'Stealth', icon: '/icons/ui/stealth.svg', desc: 'Solo puede ser objetivo de unidades que fueran adyacentes al inicio del turno. Tras hacer daño, se retira el dado.' }
  ];
  const FATIGUE = {
    light: { key: 'Light Fatigue', label: 'Fatiga ligera', icon: '/icons/ui/fatigue.svg', cls: 'fatigue' },
    over: { key: 'Overfatigue', label: 'Sobre-fatiga', icon: '/icons/ui/fatigue.svg', cls: 'over' }
  };
  const COOLDOWN_MAX = 13;
  const ACTIVE_MAX = 4;
  const TENACITY_MAX = 5;

  /* ---------- utilidades de texto ---------- */
  function cleanText(t) {
    if (!t) return '';
    return String(t)
      .replace(/<img[^>]*alt="([^"]*)"[^>]*>/gi, '[$1]')
      .replace(/<img[^>]*>/gi, '')
      .replace(/<\/?b>/gi, '')
      .replace(/<\/?i>/gi, '')
      .replace(/<br\s*\/?>/gi, '\n')
      .replace(/<\/p>/gi, '\n')
      .replace(/<[^>]+>/g, '')
      .replace(/\[([^\]]+)\] Icon/gi, '[$1]')
      .replace(/\n{3,}/g, '\n\n')
      .trim();
  }
  /** Texto con los iconos como <img> en línea (para descripciones de clase/raza) */
  const iconInline = (p) => {
    const url = iconUrl(p);
    return url ? `<img class="inlineicon" src="${url}" alt="">` : '';
  };
  function richText(t) {
    if (!t) return '';
    // los iconos se sustituyen por marcadores para que el limpiado de etiquetas no los borre
    const imgs = [];
    let out = String(t).replace(/<img[^>]*>/gi, (m) => {
      const src = (m.match(/src="([^"]+)"/i) || [])[1];
      const url = iconUrl(src);
      imgs.push(url ? `<img class="inlineicon" src="${url}" alt="">` : '');
      return '\u0001' + (imgs.length - 1) + '\u0002';
    });
    out = out
      .replace(/<br\s*\/?>/gi, '\n')
      .replace(/<\/p>/gi, '\n')
      .replace(/<\/?b>/gi, '')
      .replace(/<\/?i>/gi, '')
      .replace(/<[^>]+>/g, '')
      .replace(/\n{3,}/g, '\n\n')
      .trim()
      .replace(/\u0001(\d+)\u0002/g, (m, i) => imgs[+i] || '');
    return out;
  }
  /** Traducción de presentación (ES) de nombres y textos de juego; los datos internos siguen en inglés */
  const tr = (s) => (window.I18N && window.I18N.tr ? window.I18N.tr(s) : s);
  /** Convierte "[Nombre]: texto" en {name, text} */
  function splitNamed(t) {
    const s = cleanText(t);
    const m = s.match(/^\s*\[([^\]]+)\]\s*:?\s*([\s\S]*)$/);
    if (m) return { name: m[1], text: m[2] };
    const m2 = s.match(/^\s*\*\*([^*]+)\*\*\s*:?\s*([\s\S]*)$/);
    if (m2) return { name: m2[1], text: m2[2] };
    return { name: '', text: s };
  }
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  /* ---------- mat ---------- */
  const ROW_STATS = ['Health', 'Stamina', 'Magicka', 'Combat'];

  function parseCell(v) {
    if (typeof v !== 'string' || v === '') return { kind: 'empty' };
    if (v.startsWith('Lv.')) {
      const i = v.indexOf(' ');
      return { kind: 'die', level: parseInt(v.slice(3, i), 10), name: v.slice(i + 1) };
    }
    const up = v.match(/^\+1 (Health|Stamina|Magicka|Combat)$/);
    if (up) return { kind: 'stat', stat: up[1], upgrade: true };
    if (STATS.includes(v)) return { kind: 'stat', stat: v, upgrade: false };
    return { kind: 'label', text: v };
  }
  const cellText = (c) => c.kind === 'empty' ? '' : c.kind === 'die' ? `Lv.${c.level} ${c.name}` : c.kind === 'stat' ? (c.upgrade ? `+1 ${c.stat}` : c.stat) : c.text;

  function normalizeMat(mat) {
    const out = [];
    for (let r = 0; r < 4; r++) {
      const row = (mat && mat[r]) || [];
      out.push(Array.from({ length: 8 }, (_, c) => (typeof row[c] === 'string' ? row[c] : '')));
    }
    return out;
  }

  /** Devuelve la fila de un skill name/level */
  function findSkill(name, level) {
    const list = skillByName[name] || [];
    if (!list.length) return null;
    return list.find((s) => s.level === level) || list[0];
  }
  function skillForCell(cell) {
    if (!cell || cell.kind !== 'die') return null;
    return findSkill(cell.name, cell.level);
  }

  /** Devuelve los totales y el desglose base/tokens/dados */
  function matStats(mat, base, cooldownStat) {
    const st = { health: base.health, stamina: base.stamina, magicka: base.magicka, combat: base.combat, cooldown: cooldownStat };
    const bonus = { health: 0, stamina: 0, magicka: 0, combat: 0 };
    for (const row of mat) for (const v of row) {
      const c = parseCell(v);
      // «+1 Combat» es un hueco de entrenamiento de la línea Combat, no un atributo
      if (c.kind === 'stat' && c.upgrade && c.stat !== 'Combat') {
        const k = c.stat.toLowerCase();
        if (st[k] != null) { st[k] += 1; bonus[k] += 1; }
      }
    }
    st.bonus = bonus;
    return st;
  }

  /** Nº de huecos «+1 Stat» que trae el mat de la build para un atributo */
  function matTokens(mat, stat) {
    let n = 0;
    for (const row of mat || []) for (const v of row) {
      const c = parseCell(v);
      if (c.kind === 'stat' && c.upgrade && c.stat === stat) n++;
    }
    return n;
  }

  function matSkillLines(mat) {
    const set = new Set();
    for (const row of mat) {
      if (!row[0]) continue;
      if (linesByName[row[0]]) set.add(row[0]);
      const last = row[7];
      if (last && linesByName[last]) set.add(last);
    }
    for (const row of mat) for (const v of row) {
      const c = parseCell(v);
      if (c.kind === 'die') {
        const s = findSkill(c.name, c.level);
        if (s) set.add(s.line);
      }
    }
    return Array.from(set);
  }

  /* ---------- entrenamiento de dados (coste en XP) ---------- */
  /** Coste de entrenamiento según el reglamento y el tapete: lo marca la COLUMNA que ocupa
   *  la mejora en su fila, contando desde el marcador de la línea o atributo.
   *  1.ª y 2.ª vez = 1 PE · 3.ª y 4.ª = 2 PE · 5.ª y 6.ª = 3 PE (mismo atributo o misma línea).
   *  Vale igual para Salud, Aguante, Magia, Combate y cualquier línea de habilidad. */
  const TRAIN_STEP_COST = [1, 1, 2, 2, 3, 3];
  const trainStepCost = (k) => (k < 1 ? 0 : (TRAIN_STEP_COST[k - 1] || 3));
  /** Coste total de las k primeras mejoras de una misma fila */
  const trainCostUpTo = (k) => { let t = 0; for (let i = 1; i <= k; i++) t += trainStepCost(i); return t; };
  // Compatibilidad: el coste ya no depende del nivel del dado.
  const TRAIN_COST = TRAIN_STEP_COST;
  const trainCost = (k) => trainStepCost(k);
  /** Dados de una línea de habilidad ordenados por nivel (1..4) */
  function lineDice(lineName) {
    return (skillsByLine[lineName] || []).map((s) => ({ level: s.level, name: s.name, skill: s }));
  }

  /** Huecos «+1 Combat» del mat: cuántos dados de combate admite la build */
  function combatSlots(mat) {
    let n = 0;
    for (const row of normalizeMat(mat)) for (const v of row) {
      const c = parseCell(v);
      if (c.kind === 'stat' && c.upgrade && c.stat === 'Combat') n++;
    }
    return n;
  }

  /** Dados del mat con su ubicación */
  function matDice(mat) {
    const out = [];
    mat.forEach((row, r) => row.forEach((v, c) => {
      const cell = parseCell(v);
      if (cell.kind === 'die') out.push({ row: r, col: c, level: cell.level, name: cell.name, cell });
    }));
    return out;
  }

  /* ---------- builds (personajes públicos) ---------- */
  function buildStats(b) {
    const race = racesById[b.race];
    if (!race) return { health: 0, stamina: 0, magicka: 0, combat: 0, cooldown: b.cooldown || 0 };
    const st = matStats(normalizeMat(b.mat), race, b.cooldown || race.cooldown);
    st.cooldownRace = race.cooldown;   // enfriamiento de raza, antes de mejoras de clase
    return st;
  }
  function buildLines(b) { return matSkillLines(normalizeMat(b.mat)); }
  function buildClassName(b) { const c = classesById[b.class]; return c ? c.name : '—'; }

  /* ---------- expansiones ---------- */
  // La caja base es «Core». El resto son expansiones que hay que tener para montar la build.
  const EXPANSION_ES = {
    Core: 'Caja base',
    Valenwood: 'Valenwood',
    'Heroes of Tamriel': 'Heroes of Tamriel',
    Elsweyr: 'Elsweyr',
    Summerset: 'Summerset',
    'Fur & Fang': 'Fur & Fang',
    Scribe: 'Scribe',
    Chef: 'Chef',
    Cheese: 'Cheese'
  };
  const expName = (e) => (e === 'Core' ? 'Caja base' : e || 'Caja base');
  /** Expansiones necesarias para montar la build: raza y objetos no las limitan, sí clase, líneas y objetos */
  function buildExpansions(b) {
    const set = new Set(['Core']);
    const cls = buildClass(b);
    if (cls && cls.expansion) set.add(cls.expansion);
    const mat = normalizeMat(b.mat);
    matSkillLines(mat).forEach((l) => {
      const line = linesByName[l];
      if (line && line.expansion) set.add(line.expansion);
    });
    (b.items || []).forEach((i) => {
      const cat = (D.items || []).find((x) => x.name === String(i.name || '').trim());
      if (cat && cat.expansion) set.add(cat.expansion);
    });
    return Array.from(set).sort((a, b2) => (a === 'Core' ? -1 : b2 === 'Core' ? 1 : a.localeCompare(b2)));
  }
  /** ¿Solo necesita la caja base? */
  const isCoreOnly = (b) => buildExpansions(b).every((e) => e === 'Core');
  function buildClass(b) { return classesById[b.class] || null; }
  function buildRace(b) { return racesById[b.race] || null; }
  function buildConstellation(b) {
    const c = buildClass(b);
    return c ? c.type : (buildLines(b).map((l) => linesByName[l] && linesByName[l].type).find(Boolean) || '');
  }

  /* ---------- clases ---------- */
  function classAbilities(cls, mode) {
    if (!cls) return { innate: '', abilities: [], upgrade: '' };
    const side = (mode === 'master' ? cls.master : cls.novice) || cls.novice || {};
    return {
      innate: richText(tr(side.innate_ability || '')),
      abilities: (side.abilities || []).map((a) => ({
        name: tr(a.name), text: richText(tr(a.ability)), cost: a.tenacity_cost,
        upgrade: a.upgrade_effect ? richText(tr(a.upgrade_effect)) : ''
      })),
      upgrade: richText(tr(side.upgrade_condition || ''))
    };
  }

  /* ---------- persistencia ---------- */
  const KEY = 'botse_builds_v1';
  const store = {
    load() {
      try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; }
    },
    save(o) {
      try { localStorage.setItem(KEY, JSON.stringify(o)); } catch (e) { console.warn('No se pudo guardar', e); }
    },
    // valores objetivo por build (editables desde la ficha)
    loadTargets() {
      try { return JSON.parse(localStorage.getItem('botse_targets_v1')) || {}; } catch { return {}; }
    },
    saveTargets(o) {
      try { localStorage.setItem('botse_targets_v1', JSON.stringify(o)); } catch (e) { console.warn('No se pudo guardar', e); }
    }
  };

  return {
    D, M, ICON, iconUrl, portrait, raceFolder,
    racesById, classesById, linesByName, skillsByLine, skillByName, itemsBySlug,
    enemiesById, enemySkillsBySlug, provincesById, guildsById,
    STATS, STAT_ES, STAT_COLOR, FORMS, FORM_ES, FORM_ICON, FORM_RANGE, STATUSES, FATIGUE,
    ITEM_TYPE_ICON, ITEM_TYPE_ES, lineIcon, CONSTELLATION_ICON, CONSTELLATION_ES,
    LINE_COLOURS, lineColour, shade, luminance, contrastInk, dieSkin, dieLine,
    EXPANSION_ES, expName, buildExpansions, isCoreOnly,
    COOLDOWN_MAX, ACTIVE_MAX, TENACITY_MAX, ROW_STATS,
    cleanText, splitNamed, esc, richText, tr, iconInline,
    parseCell, cellText, normalizeMat, matStats, matSkillLines, matTokens, matDice, findSkill, skillForCell,
    TRAIN_COST, trainCost, TRAIN_STEP_COST, trainStepCost, trainCostUpTo, lineDice, combatSlots,
    buildStats, buildLines, buildClassName, buildClass, buildRace, buildConstellation,
    classAbilities, store, KEY
  };
})();
