
(function() {
  const STORAGE_KEY = 'botse_campaign_slots_v1';
  const toggleBtn = document.getElementById('botse-save-toggle');
  const closeBtn = document.getElementById('botse-save-close');
  const panel = document.getElementById('botse-save-panel');
  const saveBtn = document.getElementById('botse-save-btn');
  const nameInput = document.getElementById('botse-slot-name');
  const listEl = document.getElementById('botse-slots-list');
  const exportBtn = document.getElementById('botse-export-btn');
  const importInput = document.getElementById('botse-import-input');

  toggleBtn.onclick = () => {
    panel.style.display = panel.style.display === 'none' ? 'block' : 'none';
    renderSlots();
  };
  closeBtn.onclick = () => panel.style.display = 'none';

  // Captura el estado completo del localStorage de la app (excluyendo los propios slots) + variables globales de estado
  function captureCurrentState() {
    const lsSnapshot = {};
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k !== STORAGE_KEY) lsSnapshot[k] = localStorage.getItem(k);
    }
    // la sesión activa vive en la clausura de MAT: se pide por su API pública
    let session = null;
    try {
      const mesa = (typeof MAT !== 'undefined' && MAT) ? MAT : window.MAT;
      if (mesa && mesa.session) session = JSON.parse(JSON.stringify(mesa.session));
    } catch (e) { session = null; }
    const globalState = window.state || window.appState || window.gameState || null;
    return {
      ls: lsSnapshot,
      session,
      globalState: globalState ? JSON.parse(JSON.stringify(globalState)) : null,
      timestamp: new Date().toLocaleString(),
      ts: Date.now()
    };
  }

  // Restaura el estado y recarga la interfaz limpiamente
  function restoreState(snapshot) {
    if (!snapshot) return;
    const savedSlots = localStorage.getItem(STORAGE_KEY);
    localStorage.clear();
    if (savedSlots) localStorage.setItem(STORAGE_KEY, savedSlots);

    if (snapshot.ls) {
      Object.entries(snapshot.ls).forEach(([k, v]) => localStorage.setItem(k, v));
    }
    if (snapshot.globalState) {
      if (window.state) Object.assign(window.state, snapshot.globalState);
      if (window.appState) Object.assign(window.appState, snapshot.globalState);
    }
    // la sesión activa de la mesa (no vive en localStorage directamente)
    if (snapshot.session) {
      try { localStorage.setItem('__botse_pending_session', JSON.stringify(snapshot.session)); } catch (e) {}
    } else {
      try { localStorage.removeItem('__botse_pending_session'); } catch (e) {}
    }
    location.reload();
  }

  function getSlots() {
    try { return JSON.parse(localStorage.getItem(STORAGE_KEY)) || {}; }
    catch { return {}; }
  }

  function setSlots(slots) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(slots));
    renderSlots();
  }

  saveBtn.onclick = () => {
    const name = nameInput.value.trim() || `Campaña ${Object.keys(getSlots()).length + 1}`;
    const slots = getSlots();
    slots[name] = captureCurrentState();
    setSlots(slots);
    nameInput.value = '';
  };

  function renderSlots() {
    const slots = getSlots();
    const names = Object.keys(slots);
    if (!names.length) {
      listEl.innerHTML = '<div style="font-size:12px;color:#8c8273;text-align:center;padding:8px;">No hay campañas guardadas aún.</div>';
      return;
    }
    listEl.innerHTML = names.map(name => `
      <div style="background:#24211c;border:1px solid #383127;padding:7px 9px;border-radius:6px;display:flex;justify-content:space-between;align-items:center;gap:6px;">
        <div style="overflow:hidden;">
          <div style="font-size:12px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${name}</div>
          <div style="font-size:10px;color:#8c8273;">${slots[name].timestamp}${slots[name].session ? ' · sesión guardada' : ''}</div>
        </div>
        <div style="display:flex;gap:4px;">
          <button onclick="window.__botseLoadSlot('${name.replace(/'/g, "\\'")}')" style="background:#3a5a40;color:#fff;border:none;padding:4px 7px;border-radius:4px;font-size:11px;cursor:pointer;">Cargar</button>
          <button onclick="window.__botseDelSlot('${name.replace(/'/g, "\\'")}')" style="background:#5c2b29;color:#fff;border:none;padding:4px 6px;border-radius:4px;font-size:11px;cursor:pointer;">✕</button>
        </div>
      </div>
    `).join('');
  }

  window.__botseLoadSlot = (name) => {
    const slots = getSlots();
    if (slots[name] && confirm(`¿Cargar "${name}"? Se perderán los cambios no guardados de la sesión actual.`)) {
      restoreState(slots[name]);
    }
  };

  window.__botseDelSlot = (name) => {
    const slots = getSlots();
    if (slots[name] && confirm(`¿Eliminar "${name}"?`)) {
      delete slots[name];
      setSlots(slots);
    }
  };

  // Exportar todas las campañas + sesión actual a archivo JSON
  exportBtn.onclick = () => {
    const payload = {
      app: 'BOTSE',
      exportedAt: new Date().toISOString(),
      currentSession: captureCurrentState(),
      slots: getSlots()
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `botse-campanas-${new Date().toISOString().slice(0,10)}.json`;
    a.click();
  };

  // Importar desde archivo JSON en la tablet u otro PC
  importInput.onchange = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const data = JSON.parse(ev.target.result);
        if (data.slots) {
          const merged = { ...getSlots(), ...data.slots };
          localStorage.setItem(STORAGE_KEY, JSON.stringify(merged));
        }
        if (data.currentSession && confirm('Campañas importadas. ¿Quieres cargar también la sesión activa del archivo ahora mismo?')) {
          restoreState(data.currentSession);
        } else {
          renderSlots();
          alert('Campañas importadas correctamente.');
        }
      } catch {
        alert('El archivo no es un respaldo válido de BOTSE.');
      }
    };
    reader.readAsText(file);
  };
})();
