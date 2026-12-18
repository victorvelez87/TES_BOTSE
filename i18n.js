/* Capa de presentación bilingüe. Las claves internas de datos siguen en inglés. */
window.I18N = (() => {
  const langKey = 'botse_language';
  let lang = localStorage.getItem(langKey) === 'es' ? 'es' : 'us';

  const ui = {
    us: {
      'Builds':'Builds','Mesa de juego':'Game Table','Ciudad':'Town','Clases':'Classes','Razas':'Races','Habilidades':'Skills','Objetos':'Items','Reglas':'Rules',
      'Builds de la comunidad':'Community Builds','Elige una build':'Choose a build','Todas':'All','Mago':'Mage','Ladrón':'Thief','Guerrero':'Warrior',
      'Todas las clases':'All classes','Todas las razas':'All races','Todas las líneas':'All skill lines','Todos los tipos':'All types','Todos los autores':'All authors',
      'Guardar':'Save','Cargar':'Load','Eliminar':'Delete','Exportar':'Export','Importar':'Import','Gestor de Campañas':'Campaign Manager','No hay campañas guardadas aún.':'No saved campaigns yet.',
      'Ver ficha de la build':'View build sheet','Jugar esta build':'Play this build','Atrás':'Back','← Builds':'← Builds','Mat del aventurero':'Adventurer Mat',
      'Dados de la build':'Build Dice','Dados de Combate':'Combat Dice','Objetos':'Items','Plan de mejoras':'Upgrade Plan','Notas':'Notes','Raza':'Race','Clase':'Class','Forma':'Form','Tenacidad':'Tenacity',
      'Salud':'Health','Aguante':'Stamina','Magia':'Magicka','Combate':'Combat','Enfriamiento':'Cooldown','Novato':'Novice','Maestro':'Master','Objetivo':'Target','Raza':'Race',
      'Mesa de juego':'Game Table','Ciudad':'Town','Clases':'Classes','Razas':'Races','Habilidades':'Skills','Objetos':'Items','Reglas':'Rules','Habilidades y dados':'Skills and dice'
    },
    es: {
      'Builds':'Builds','Mesa de juego':'Mesa de juego','Ciudad':'Ciudad','Clases':'Clases','Razas':'Razas','Habilidades':'Habilidades','Objetos':'Objetos','Reglas':'Reglas',
      'Builds de la comunidad':'Builds de la comunidad','Elige una build':'Elige una build','Todas':'Todas','Mago':'Mago','Ladrón':'Ladrón','Guerrero':'Guerrero',
      'Todas las clases':'Todas las clases','Todas las razas':'Todas las razas','Todas las líneas':'Todas las líneas','Todos los tipos':'Todos los tipos','Todos los autores':'Todos los autores',
      'Guardar':'Guardar','Cargar':'Cargar','Eliminar':'Eliminar','Exportar':'Exportar','Importar':'Importar','Gestor de Campañas':'Gestor de Campañas','No hay campañas guardadas aún.':'No hay campañas guardadas aún.',
      'Ver ficha de la build':'Ver ficha de la build','Jugar esta build':'Jugar esta build','Atrás':'Atrás','← Builds':'← Builds','Mat del aventurero':'Mat del aventurero',
      'Dados de la build':'Dados de la build','Dados de Combate':'Dados de Combate','Plan de mejoras':'Plan de mejoras','Notas':'Notas','Raza':'Raza','Clase':'Clase','Forma':'Forma','Tenacidad':'Tenacidad',
      'Health':'Salud','Stamina':'Aguante','Magicka':'Magia','Combat':'Combate','Cooldown':'Enfriamiento','Novice':'Novato','Master':'Maestro','Target':'Objetivo','Race':'Raza'
    }
  };

  const ES = window.I18N_ES || { names: {}, texts: {} };
  const IMG_RE = /<img[^>]*>/gi;
  const textKey = (s) => String(s).replace(IMG_RE, '{IMG}').replace(/\s+/g, ' ').trim();

  // Traduce un nombre o texto de juego conservando los iconos <img> del original.
  function tr(raw) {
    if (!raw || lang !== 'es' || typeof raw !== 'string') return raw;
    const trimmed = raw.trim();
    if (ES.names[trimmed]) return ES.names[trimmed];
    const tpl = ES.texts[textKey(raw)];
    if (!tpl) return raw;
    const imgs = raw.match(IMG_RE) || [];
    return tpl.replace(/\{(\d+)\}/g, (m, i) => imgs[+i] || '');
  }

  const originals = new WeakMap();

  function translateName(type, value) {
    return tr(value);
  }

  function translateText(original) {
    if (!original) return original;
    const trimmed = original.trim();
    if (lang === 'us') return ui.us[trimmed] || original;
    if (ui.es[trimmed]) return ui.es[trimmed];
    if (ES.names[trimmed]) return original.replace(trimmed, ES.names[trimmed]);
    return original;
  }

  function apply(root = document) {
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
      acceptNode(node) { const p = node.parentElement; return p && !p.closest('script,style,textarea,input,option') ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT; }
    });
    const nodes=[]; let n;
    while ((n=walker.nextNode())) nodes.push(n);
    for (const node of nodes) {
      if (!originals.has(node)) originals.set(node,node.textContent);
      const original = originals.get(node);
      node.textContent = translateText(original);
    }
  }

  function syncNavigation() {
    const nav = { builds:'Builds', mat:'Mesa de juego', city:'Ciudad', classes:'Clases', races:'Razas', skills:'Habilidades', items:'Objetos', rules:'Reglas' };
    document.querySelectorAll('#tabs [data-view]').forEach((b) => { b.textContent = t(nav[b.dataset.view]); });
  }

  function t(key) { return ui[lang][key] || key; }

  function setLanguage(next) {
    if (!['us','es'].includes(next)) return;
    lang = next;
    localStorage.setItem(langKey, lang);
    document.documentElement.lang = lang === 'es' ? 'es' : 'en-US';
    document.querySelectorAll('[data-lang]').forEach((b) => b.classList.toggle('active', b.dataset.lang === lang));
    syncNavigation();
    apply(document);
  }

  function init() {
    document.documentElement.lang = lang === 'es' ? 'es' : 'en-US';
    document.querySelectorAll('[data-lang]').forEach((b) => b.classList.toggle('active', b.dataset.lang === lang));
    syncNavigation();
    apply(document);
  }

  return { get lang(){return lang}, setLanguage, init, apply, syncNavigation, t, tr, name:translateName };
})();
const I18N = window.I18N;
