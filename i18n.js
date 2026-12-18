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

  const lines = {
    'Acrobatics':'Acrobacias','Aedric Spear':'Lanza aédrica','Ardent Flame':'Llama ardiente','Assassination':'Asesinato','Bow':'Arco',
    'Daedric Summoning':'Invocación daédrica','Destruction Staff':'Bastón de destrucción','Dual Wield':'Armas dobles','Green Balance':'Equilibrio verde',
    'Heavy Armor':'Armadura pesada','Herald of the Tome':'Heraldo del tomo','Illusion':'Ilusión','Legerdemain':'Trampín','Light Armor':'Armadura ligera',
    'Medium Armor':'Armadura media','One Hand and Shield':'Una mano y escudo','Restoring Light':'Luz restauradora','Shadow':'Sombra','Soul Magic':'Magia del alma',
    'Speech':'Labia','Storm Calling':'Invocación de tormenta','Two Handed':'Dos manos','Vampire':'Vampiro','Werewolf':'Hombre lobo','Combat':'Combate'
  };
  const races = {
    'Argonian':'Argoniano','Breton':'Bretón','Dark Elf':'Elfo oscuro','High Elf':'Alto elfo','Imperal':'Imperial','Imperial':'Imperial','Khajiit':'Khajiita','Nord':'Nord','Orc':'Orco','Redguard':'Guardarrrojo','Wood Elf':'Elfo del bosque'
  };
  const itemTypes = {'Armor':'Armadura','Clothing':'Ropa','Consumable':'Consumible','Enchantment':'Encantamiento','Miscellaneous':'Varios','Pet':'Mascota','Potion':'Poción','Weapon':'Arma'};
  const classes = {
    'Arcanist':'Arcanista','Battlemage':'Mago de batalla','Fear Mage':'Mago del miedo','Healer':'Sanador','Mage':'Mago','Necromancer':'Nigromante','Nightblade':'Filo nocturno','Primalist':'Primalista','Scribe':'Escriba','Sorcerer':'Hechicero','Warden':'Guardián','Witchhunter':'Cazador de brujas','Acrobat':'Acrobata','Assassin':'Asasino','Bard':'Bardo','Burglar':'Ratero','Chef':'Chef','Investigator':'Investigador','Outlaw':'Proscrito','Pilgrim':'Peregrino','Rogue':'Pícaro','Scout':'Explorador','Thief':'Ladrón','Archer':'Arquero','Berserker':'Rabioso','Commander':'Comandante','Dragonknight':'Guardián dragón','Knight':'Caballero','Lamp Knight':'Caballero de la lámpara','Quartermaster':'Intendente','Ranger':'Guardabosques','Spellsword':'Espadaspello','Swashbuckler':'Espadachín','Templar':'Templario','Warrior':'Guerrero'
  };

  const words = {
    'Fleet':'Veloz','Phantom':'Fantasma','Rapid':'Rápido','Maneuver':'Maniobra','Relentlessness':'Implacabilidad','Wind':'Viento','Walker':'Caminante',
    'Expert':'Experto','Evasion':'Evasión','Defiance':'Desafío','Rebuff':"Contrarrespuesta",'Biting':'Mordiente','Jabs':'Jab','Piercing':'Penetrante','Javelin':'Jabalina',
    'Radiant':'Radiante','Ward':'Protección','Focused':'Focalizado','Charge':'Carga','Spear':'Lanza','Shards':'Fragmentos','Radial':'Radial','Sweep':'Barrido',
    'Burning':'Ardiente','Embers':'Brasas','Lava':'Lava','Whip':'Látigo','Combustion':'Combustión','Engulfing':'Devora','Flames':'Llamas','Oblivion':'Olvido','Chains':'Cadenas','Devastation':'Devastación','Inferno':'Infierno',
    'Mark':'Marca','Target':'Objetivo','Grim':'Sombra','Focus':'Foco','Killer':'Asesino','Blade':'Hoja','Reaper':'Segador',"Killer's":"Del asesino",'Teleport':'Teletransporte','Strike':'Golpe','Hemorrhage':'Hemorragia',
    'Acid':'Ácido','Spray':'Rociada','Snipe':'Tiro certero','Volley':'Salva','Arrow':'Flecha','Barrage':'Ráfaga','Rapid Fire':'Fuego rápido','Bound':'Ligado','Armaments':'Armamentos','Bound Armaments':'Armamentos ligados',
    'Potion':'Poción','Purge':'Purga','Heal':'Curar','Healing':'Curación','Shield':'Escudo','Soul':'Alma','Magic':'Magia','Storm':'Tormenta','Shadow':'Sombra','Light':'Luz','Dark':'Oscuro','Power':'Poder','Fire':'Fuego','Ice':'Hielo','Lightning':'Rayo','Blood':'Sangre','Life':'Vida','Death':'Muerte','Fear':'Miedo','Lock':'Cerrar','Trap':'Trampa','Summon':'Invocar','Expert':'Experto'
  };

  const originals = new WeakMap();

  function translateName(type, value) {
    if (!value) return value;
    if (lang !== 'es') return value;
    if (type === 'line') return lines[value] || value;
    if (type === 'race') return races[value] || value;
    if (type === 'class') return classes[value] || value;
    if (type === 'itemType') return itemTypes[value] || value;
    if (type === 'skill' || type === 'item') {
      let out = value;
      const longFirst = Object.keys(words).sort((a,b)=>b.length-a.length);
      for (const key of longFirst) out = out.replace(new RegExp('\\b'+key.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'\\b','gi'), words[key]);
      return out;
    }
    return value;
  }

  function translateText(original) {
    if (!original) return original;
    const trimmed = original.trim();
    if (lang === 'us') {
      if (ui.us[trimmed]) return ui.us[trimmed];
      return original;
    }
    if (ui.es[trimmed]) return ui.es[trimmed];
    let out = original;
    for (const map of [lines,races,classes,itemTypes]) {
      const keys = Object.keys(map).sort((a,b)=>b.length-a.length);
      for (const key of keys) {
        if (map[key] === key) continue;
        out = out.replace(new RegExp('\\b'+key.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'\\b','g'), map[key]);
      }
    }
    if (/^[^.!?]{1,60}$/.test(out.trim())) {
      const keys = Object.keys(words).sort((a,b)=>b.length-a.length);
      for (const key of keys) {
        out = out.replace(new RegExp('\\b'+key.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'\\b','gi'), words[key]);
      }
    }
    return out;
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

  return { get lang(){return lang}, setLanguage, init, apply, syncNavigation, t, name:translateName };
})();
const I18N = window.I18N;
