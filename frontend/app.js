// Nova app: tabs, buttons, toggles, editing.
'use strict';

const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const API = () => window.go.main.App;
const on = (name, fn) => window.runtime.EventsOn(name, fn);
const uid = () => Math.random().toString(16).slice(2, 14);
const clone = o => JSON.parse(JSON.stringify(o));

const S = {
  info: null, proj: null, page: null, edit: false, states: {}, running: {}, flash: {},
  undo: [], redo: [], soft: null, drag: null, busy: 0,
  set: Object.assign({ bg: 'schemering', intro: true, calm: false, lang: 'en' }, (() => { try { return JSON.parse(localStorage.getItem('nova') || '{}'); } catch { return {}; } })()),
};
const saveSet = () => { try { localStorage.setItem('nova', JSON.stringify(S.set)); } catch { } };
let BG;
const LANG = {
  en: {
    settings: 'Settings', language: 'LANGUAGE', background: 'BACKGROUND', display: 'DISPLAY', about: 'ABOUT',
    introTitle: 'Intro on startup', introDesc: 'The hexagons that zoom into space', playNow: 'Play now',
    calmTitle: 'Reduced motion', calmDesc: 'Calmer background, no animations. Nice for older PCs.',
    noAdmin: 'Not running as admin', noAdminDesc: 'Some actions need admin privileges', runAdmin: 'Run as Admin',
    yesAdmin: 'Running as admin', yesAdminDesc: 'All actions are available', active: 'Active',
    version: 'version',
 checkUpdates: 'Check for updates', upToDate: 'You are on the latest version', updateAvail: 'Update available: v{v}', updateFail: 'Could not check for updates',
    adminFail: 'Failed to restart as admin',
    welcome: 'WELCOME TO NOVA', gettingStarted: 'Getting started',
    startDesc: 'Use the tabs on the left to activate Windows, Office, WinRAR or set up VMware. Each tab has everything you need.',
    whatsIncluded: "WHAT'S INCLUDED",
    winDesc: 'HWID activation (permanent) and KMS38 for Server editions',
    offDesc: 'Activate with Ohook or install Office 365, 2024 LTSC or 2021 LTSC',
    rarDesc: 'Places a license file so WinRAR stops asking',
    vmwDesc: 'Copy a license key or download the installer',
    confirm: 'Do you want to proceed?', yes: 'Yes',
    done: 'done', removed: 'removed. Ctrl+Z to undo.',
    twilight: 'Twilight', codeRain: 'Code rain', waves: 'Waves', still: 'Still',
    start: 'Start',
  },
  nl: {
    settings: 'Instellingen', language: 'TAAL', background: 'ACHTERGROND', display: 'WEERGAVE', about: 'OVER',
    introTitle: 'Intro bij opstarten', introDesc: 'De hexagons die de ruimte in zoomen', playNow: 'Afspelen',
    calmTitle: 'Minder beweging', calmDesc: 'Rustiger achtergrond, geen animaties. Fijn voor oudere PCs.',
    noAdmin: 'Niet als admin', noAdminDesc: 'Sommige acties hebben adminrechten nodig', runAdmin: 'Als Admin',
    yesAdmin: 'Als admin actief', yesAdminDesc: 'Alle acties zijn beschikbaar', active: 'Actief',
    version: 'versie',
 checkUpdates: 'Controleer op updates', upToDate: 'Je hebt de nieuwste versie', updateAvail: 'Update beschikbaar: v{v}', updateFail: 'Kon niet op updates controleren',
    adminFail: 'Kon niet herstarten als admin',
    welcome: 'WELKOM BIJ NOVA', gettingStarted: 'Aan de slag',
    startDesc: 'Gebruik de tabbladen links om Windows, Office, WinRAR te activeren of VMware in te stellen.',
    whatsIncluded: 'WAT ZIT ERIN',
    winDesc: 'HWID-activering (permanent) en KMS38 voor Server-edities',
    offDesc: 'Activeer met Ohook of installeer Office 365, 2024 LTSC of 2021 LTSC',
    rarDesc: 'Plaatst een licentiebestand zodat WinRAR niet meer vraagt',
    vmwDesc: 'Kopieer een licentiesleutel of download het installatieprogramma',
    confirm: 'Wil je doorgaan?', yes: 'Ja',
    done: 'klaar', removed: 'verwijderd. Ctrl+Z om ongedaan te maken.',
    twilight: 'Schemering', codeRain: 'Code regen', waves: 'Golven', still: 'Stil',
    start: 'Start',
  },
  de: {
    settings: 'Einstellungen', language: 'SPRACHE', background: 'HINTERGRUND', display: 'ANZEIGE', about: 'INFO',
    introTitle: 'Intro beim Start', introDesc: 'Die Hexagone, die ins All zoomen', playNow: 'Abspielen',
    calmTitle: 'Weniger Bewegung', calmDesc: 'Ruhigerer Hintergrund, keine Animationen. Gut bei alteren PCs.',
    noAdmin: 'Nicht als Admin', noAdminDesc: 'Einige Aktionen brauchen Adminrechte', runAdmin: 'Als Admin',
    yesAdmin: 'Als Admin aktiv', yesAdminDesc: 'Alle Aktionen sind verfugbar', active: 'Aktiv',
    version: 'Version',
 checkUpdates: 'Nach Updates suchen', upToDate: 'Du hast die neueste Version',
    adminFail: 'Konnte nicht als Admin neu starten',
    welcome: 'WILLKOMMEN BEI NOVA', gettingStarted: 'Erste Schritte',
    startDesc: 'Verwende die Tabs links, um Windows, Office, WinRAR zu aktivieren oder VMware einzurichten.',
    whatsIncluded: 'WAS ENTHALTEN IST',
    winDesc: 'HWID-Aktivierung (permanent) und KMS38 fur Server-Editionen',
    offDesc: 'Mit Ohook aktivieren oder Office 365, 2024 LTSC oder 2021 LTSC installieren',
    rarDesc: 'Platziert eine Lizenzdatei, damit WinRAR nicht mehr fragt',
    vmwDesc: 'Lizenzschlussel kopieren oder Installationsprogramm herunterladen',
    confirm: 'Mochtest du fortfahren?', yes: 'Ja',
    done: 'fertig', removed: 'entfernt. Strg+Z zum Ruckgangig machen.',
    twilight: 'Dammerung', codeRain: 'Code-Regen', waves: 'Wellen', still: 'Still',
    start: 'Start',
  },
  fr: {
    settings: 'Parametres', language: 'LANGUE', background: 'ARRIERE-PLAN', display: 'AFFICHAGE', about: 'A PROPOS',
    introTitle: 'Intro au demarrage', introDesc: 'Les hexagones qui zooment dans espace', playNow: 'Lire',
    calmTitle: 'Moins de mouvement', calmDesc: 'Arriere-plan plus calme, pas animations. Bon pour les vieux PCs.',
    noAdmin: 'Pas en admin', noAdminDesc: 'Certaines actions necessitent les droits admin', runAdmin: 'Lancer en Admin',
    yesAdmin: 'En admin', yesAdminDesc: 'Toutes les actions sont disponibles', active: 'Actif',
    version: 'version',
 checkUpdates: 'Verifier les mises a jour', upToDate: 'Vous avez la derniere version',
    adminFail: 'Impossible de redemarrer en admin',
    welcome: 'BIENVENUE SUR NOVA', gettingStarted: 'Pour commencer',
    startDesc: 'Utilisez les onglets a gauche pour activer Windows, Office, WinRAR ou configurer VMware.',
    whatsIncluded: 'CE QUI EST INCLUS',
    winDesc: 'Activation HWID (permanente) et KMS38 pour les editions Server',
    offDesc: 'Activer avec Ohook ou installer Office 365, 2024 LTSC ou 2021 LTSC',
    rarDesc: 'Place un fichier de licence pour que WinRAR arrete de demander',
    vmwDesc: 'Copier une cle de licence ou telecharger installateur',
    confirm: 'Voulez-vous continuer?', yes: 'Oui',
    done: 'termine', removed: 'supprime. Ctrl+Z pour annuler.',
    twilight: 'Crepuscule', codeRain: 'Pluie de code', waves: 'Vagues', still: 'Immobile',
    start: 'Demarrer',
  },
  es: {
    settings: 'Ajustes', language: 'IDIOMA', background: 'FONDO', display: 'PANTALLA', about: 'ACERCA DE',
    introTitle: 'Intro al iniciar', introDesc: 'Los hexagonos que hacen zoom al espacio', playNow: 'Reproducir',
    calmTitle: 'Menos movimiento', calmDesc: 'Fondo mas tranquilo, sin animaciones. Bueno para PCs antiguos.',
    noAdmin: 'Sin admin', noAdminDesc: 'Algunas acciones necesitan permisos de admin', runAdmin: 'Ejecutar como Admin',
    yesAdmin: 'Como admin', yesAdminDesc: 'Todas las acciones estan disponibles', active: 'Activo',
    version: 'version',
 checkUpdates: 'Buscar actualizaciones', upToDate: 'Tienes la ultima version',
    adminFail: 'No se pudo reiniciar como admin',
    welcome: 'BIENVENIDO A NOVA', gettingStarted: 'Empezar',
    startDesc: 'Usa las pestanas de la izquierda para activar Windows, Office, WinRAR o configurar VMware.',
    whatsIncluded: 'QUE INCLUYE',
    winDesc: 'Activacion HWID (permanente) y KMS38 para ediciones Server',
    offDesc: 'Activar con Ohook o instalar Office 365, 2024 LTSC o 2021 LTSC',
    rarDesc: 'Coloca un archivo de licencia para que WinRAR deje de preguntar',
    vmwDesc: 'Copiar una clave de licencia o descargar el instalador',
    confirm: 'Quieres continuar?', yes: 'Si',
    done: 'hecho', removed: 'eliminado. Ctrl+Z para deshacer.',
    twilight: 'Crepusculo', codeRain: 'Lluvia de codigo', waves: 'Olas', still: 'Quieto',
    start: 'Inicio',
  }
};
const t = k => (LANG[S.set.lang] || LANG.en)[k] || LANG.en[k] || k;

const tabById = id => S.proj.tabs.find(t => t.id === id);
const canEdit = () => false;

// ---------- general ----------
function toast(text, kind = '') {
  const el = document.createElement('div');
  el.className = 'toast ' + kind;
  el.innerHTML = `<div class="ic">${ic(kind === 'ok' ? 'check' : kind === 'bad' ? 'alert' : 'bell')}</div><div>${esc(text)}</div>`;
  $('#toasts').append(el);
  setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 300); }, kind === 'bad' ? 6500 : 4200);
}

function confirmBox({ title, text, ok, danger = false }) {
  return new Promise(res => {
    const m = $('#modal');
    m.innerHTML = `<div class="dialog"><h3>${esc(title)}</h3><p>${text}</p><div class="acts">
      <button class="btn ghost" data-v="0">Cancel</button><button class="btn ${danger ? 'danger' : 'primary'}" data-v="1">${esc(ok)}</button></div></div>`;
    m.classList.add('on');
    const close = v => { m.classList.remove('on'); m.onclick = null; document.removeEventListener('keydown', key, true); res(v); };
    const key = e => { if (e.key === 'Escape') { e.stopPropagation(); close(false); } if (e.key === 'Enter') close(true); };
    document.addEventListener('keydown', key, true);
    m.onclick = e => { const b = e.target.closest('[data-v]'); if (b) close(b.dataset.v === '1'); else if (e.target === m) close(false); };
  });
}

const now = () => new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: false });
function log(line) {
  const el = document.createElement('div');
  const s = String(line);
  if (s.startsWith('\u00bb')) {
    el.className = 'h';
    el.innerHTML = `<span class="ts">${now()}</span>${esc(s.slice(2))}`;
  } else {
    el.textContent = s;
    if (s.includes('\u2713')) el.className = 'ok';
    if (s.includes('\u2717')) el.className = 'bad';
  }
  const box = $('#log');
  const stick = box.scrollTop + box.clientHeight >= box.scrollHeight - 30;
  box.append(el);
  while (box.children.length > 800) box.firstChild.remove();
  if (stick) box.scrollTop = box.scrollHeight;
}

function setBusy(d) {
  S.busy = Math.max(0, S.busy + d);
  $('#btnLog').classList.toggle('busy', S.busy > 0);
}

function fitText(el, max, min) {
  el.classList.remove('wrap');
  let size = max;
  el.style.fontSize = size + 'px';
  while (el.scrollWidth > el.clientWidth && size > min) { size -= 0.5; el.style.fontSize = size + 'px'; }
  if (el.scrollWidth > el.clientWidth) el.classList.add('wrap');
}

// ---------- save + undo ----------
let saveT;
function scheduleSave() {
  if (!canEdit()) return;
  clearTimeout(saveT);
  $('#tbSaved').textContent = '';
  saveT = setTimeout(async () => {
    try {
      await API().SaveProject(S.proj);
      const el = $('#tbSaved');
      el.innerHTML = `${ic('check')}Saved`;
      el.classList.remove('show'); void el.offsetWidth; el.classList.add('show');
    } catch (e) { toast('Save failed: ' + e, 'bad'); }
  }, 350);
}

function snapshot() {
  S.undo.push(JSON.stringify(S.proj));
  if (S.undo.length > 80) S.undo.shift();
  S.redo = [];
}

function mutate(fn) {
  snapshot();
  S.soft = null;
  fn();
  scheduleSave();
  render();
}

function softSet(key, fn) {
  if (S.soft !== key) { snapshot(); S.soft = key; }
  fn();
  scheduleSave();
}

function undo(redo = false) {
  const from = redo ? S.redo : S.undo, to = redo ? S.undo : S.redo;
  if (!from.length) return;
  to.push(JSON.stringify(S.proj));
  S.proj = JSON.parse(from.pop());
  S.soft = null;
  if (!tabById(S.page) && S.page !== 'settings') S.page = S.proj.tabs[0] ? S.proj.tabs[0].id : 'settings';
  applyName();
  scheduleSave();
  render();
  toast(redo ? 'Redone' : 'Undone');
}

// ---------- render ----------
function render() {
  renderNav();
  renderTools();
  renderPages();
}

function renderTools() {}

function renderNav() {
  const tabs = S.proj.tabs;
  $('#nav').innerHTML = tabs.map(t => `
    <button class="nav ${S.page === t.id ? 'on' : ''}" data-page="${t.id}"  data-dragtab="${t.id}">
      ${ic(t.icon || 'spark')}<span class="nm">${esc(t.name || 'Untitled')}</span>
      
    </button>`).join('') +
    (!tabs.length ? `<div class="nav-empty">No tabs yet</div>` : '');
  $('#navBottom').innerHTML = `<button class="nav ${S.page === 'settings' ? 'on' : ''}" data-page="settings">${ic('settings')}<span>${t('settings')}</span></button>`;
}

function ensurePage(id) {
  let el = document.getElementById('p-' + id);
  if (!el) {
    el = document.createElement('section');
    el.className = 'page';
    el.id = 'p-' + id;
    $('#pages').append(el);
  }
  return el;
}

function renderPages() {
  const keep = new Set(['p-settings', ...S.proj.tabs.map(t => 'p-' + t.id)]);
  $$('#pages > .page').forEach(p => { if (!keep.has(p.id)) p.remove(); });
  $$('#pages > .page').forEach(p => p.classList.toggle('on', p.id === 'p-' + S.page));
  if (S.page === 'settings') renderSettings();
  else if (tabById(S.page)) renderTab(tabById(S.page));
  const cur = ensurePage(S.page);
  cur.classList.add('on');
}

function goPage(id) {
  if (S.page === id) return;
  S.page = id;
  S.soft = null;
  render();
}

function renderTab(tab) {
  const el = ensurePage(tab.id);
  const scroll = el.scrollTop;
  const items = tab.items || [];
  const head = false ? `
    <div class="head tab-edit">
      <div class="te-main">
        <button class="te-icon" data-act="tabIcon" title="Change icon">${ic(tab.icon || 'spark')}</button>
        <div class="te-fields">
          <input class="te-name" data-tabname value="${esc(tab.name)}" placeholder="Tab name" spellcheck="false">
          <input class="te-desc" data-tabdesc value="${esc(tab.desc || '')}" placeholder="Short description (optional)" spellcheck="false">
        </div>
      </div>
      <div class="actions">
        <button class="btn ghost sm" data-act="dupTab">${ic('copy')}Copy</button>
        <button class="btn ghost sm del" data-act="delTab">${ic('trash')}Delete Tab</button>
      </div>
    </div>` : `
    <div class="head"><div><h1>${esc(tab.name || 'Untitled')}</h1>${tab.desc ? `<p>${esc(tab.desc)}</p>` : ''}</div></div>`;
  let body;
  if (!items.length) {
    body = `<div class="empty-state">${ic('layers')}<h3>Nothing here yet</h3><p>${''}</p></div>`;
  } else {
    body = `<div class="items " data-items="${tab.id}">
      ${items.map(it => itemHTML(tab, it)).join('')}
    </div>`;
  }
  el.innerHTML = head + body;
  el.scrollTop = scroll;
}

function colorOf(it) { return it.color || '#0891b2'; }

function itemHTML(tab, it) {
  const tools = false ? `<div class="it-tools">
      <button class="btn ghost sm icon" data-act="editItem" title="Edit">${ic('edit')}</button>
      <button class="btn ghost sm icon" data-act="dupItem" title="Duplicate">${ic('copy')}</button>
      <button class="btn ghost sm icon del" data-act="delItem" title="Delete">${ic('trash')}</button>
    </div>` : '';
  const drag = '';
  const fl = S.flash[it.id] || '';
  if (it.kind === 'text') {
    const ttl = it.i18n ? t(it.i18n) : esc(it.title || '');
    const dsc = it.i18nDesc ? t(it.i18nDesc) : (it.desc ? esc(it.desc) : '');
    return `<div class="it it-text ${dsc ? '' : 'solo'}" data-item="${it.id}" ${drag}>
      <h3>${it.icon ? ic(it.icon) : ''}${ttl}</h3>${dsc ? `<p>${dsc}</p>` : ''}${tools}</div>`;
  }
  const run = S.running[it.id];
  const top = `<div class="it-top">
      <div class="ico" style="--c:${colorOf(it)}">${ic(it.icon || (it.kind === 'toggle' ? 'toggle' : 'zap'))}</div>
      <div class="it-tx"><div class="it-name">${esc(it.title || 'Untitled')}${it.admin ? `<span class="pill adm" title="Requires admin">${ic('shield')}</span>` : ''}</div>
        ${it.desc ? `<div class="it-desc">${esc(it.desc)}</div>` : ''}</div>
      ${it.kind === 'toggle' ? `<label class="switch ${run ? 'wait' : ''}"><input type="checkbox" data-toggle ${S.states[it.id] ? 'checked' : ''} ${run ? 'disabled' : ''}><span></span></label>` : ''}
    </div>`;
  const prog = run ? `<div class="it-prog"><div class="txt"><b>${esc(cap(run.label || 'running'))}</b><span>${run.n ? `step ${run.i + 1} of ${run.n}` : ''}</span></div>
      <div class="bar ${run.n ? '' : 'indet'}"><i style="width:${run.n ? ((run.i + 0.5) / run.n * 100) : 30}%"></i></div></div>` : '';
  const bottom = it.kind === 'button' ? (run ? prog : `<div class="it-bot"><button class="btn primary" data-run >${ic(it.btnIcon || 'play')}${esc(it.label || 'Run')}</button>
      </div>`) : (run ? prog : '');
  return `<div class="card it it-${it.kind} ${it.wide ? 'wide' : ''} ${fl}" data-item="${it.id}" ${drag}>${top}${bottom}${tools}</div>`;
}

const cap = s => s ? s[0].toUpperCase() + s.slice(1) : s;

function updateCard(id) {
  const tab = S.proj.tabs.find(t => (t.items || []).some(i => i.id === id));
  if (!tab) return;
  const it = tab.items.find(i => i.id === id);
  const old = document.querySelector(`#p-${tab.id} [data-item="${id}"]`);
  if (!old) return;
  const tmp = document.createElement('div');
  tmp.innerHTML = itemHTML(tab, it);
  old.replaceWith(tmp.firstElementChild);
}

// ---------- run ----------
async function runItem(tab, it, which = '') {
  if (S.running[it.id]) return;
  if (it.admin && !S.info.Admin) {
    const ok = await confirmBox({ title: 'Admin Required', text: 'This action requires administrator privileges.<br>Restart the app as admin to continue.' + (it.desc ? `<br><br><span class="cf-desc">${esc(it.desc)}</span>` : ''), ok: 'Restart as Admin' });
    if (ok) { try { await API().RunAsAdmin(); } catch { toast(t('adminFail'), 'bad'); } }
    return;
  }
  if (it.confirm && which !== 'off') {
    const ok = await confirmBox({ title: it.title || 'Are you sure?', text: 'Do you want to proceed?' + (it.desc ? `<br><span class="cf-desc">${esc(it.desc)}</span>` : ''), ok: it.label || 'Yes' });
    if (!ok) { if (it.kind === 'toggle') updateCard(it.id); return; }
  }
  S.running[it.id] = { i: 0, n: 0, label: 'running' };
  updateCard(it.id);
  setBusy(1);
  let err;
  try { err = await API().RunItem(tab.id, it.id, which); } catch (e) { err = String(e); }
  setBusy(-1);
  delete S.running[it.id];
  if (it.kind === 'toggle' && !err) S.states[it.id] = which !== 'off';
  S.flash[it.id] = err ? 'fail' : 'done';
  updateCard(it.id);
  setTimeout(() => { delete S.flash[it.id]; }, 1200);
  if (err) toast(`${it.title}: ${err}`, 'bad');
  else toast(it.kind === 'toggle' ? `${it.title} is ${which === 'off' ? 'off' : 'on'}` : `${it.title}: done`, 'ok');
}

async function loadStates() {
  try { S.states = (await API().States()) || {}; } catch { S.states = {}; }
}

// ---------- edit tabs & items ----------
function addTab() {
  const t = { id: uid(), name: 'New Tab', icon: PICK_ICONS[(S.proj.tabs.length * 7 + 3) % PICK_ICONS.length], items: [] };
  mutate(() => { S.proj.tabs.push(t); S.page = t.id; });
  setTimeout(() => { const i = $(`#p-${t.id} [data-tabname]`); if (i) { i.focus(); i.select(); } }, 80);
}

async function delTab(tab) {
  const n = (tab.items || []).length;
  if (n && !(await confirmBox({ title: `Delete "${tab.name}"?`, text: `This tab has ${n} ${n === 1 ? 'item' : 'items'}. Press Ctrl+Z to undo.`, ok: 'Delete', danger: true }))) return;
  mutate(() => {
    const i = S.proj.tabs.indexOf(tab);
    S.proj.tabs.splice(i, 1);
    S.page = S.proj.tabs[Math.max(0, i - 1)] ? S.proj.tabs[Math.max(0, i - 1)].id : 'settings';
  });
}

function dupTab(tab) {
  const c = clone(tab);
  c.id = uid(); c.name = tab.name + ' (copy)';
  c.items.forEach(it => { it.id = uid(); });
  mutate(() => { S.proj.tabs.splice(S.proj.tabs.indexOf(tab) + 1, 0, c); S.page = c.id; });
}

function addItemMenu(btn, tab) {
  showMenu(btn, `
    <button data-kind="button">${ic('button')}<div><b>Button</b><span>Runs steps when clicked</span></div></button>
    <button data-kind="toggle">${ic('toggle')}<div><b>Toggle</b><span>On and off, with steps for both</span></div></button>
    <button data-kind="text">${ic('heading')}<div><b>Heading</b><span>Title or description between items</span></div></button>`,
    b => openEditor(tab.id, null, b.dataset.kind));
}

function dupItem(tab, it) {
  const c = clone(it); c.id = uid();
  mutate(() => tab.items.splice(tab.items.indexOf(it) + 1, 0, c));
}

async function delItem(tab, it) {
  mutate(() => tab.items.splice(tab.items.indexOf(it), 1));
  toast(`"${it.title || 'Item'}" removed. Ctrl+Z to undo.`);
}

// ---------- menu (popover) ----------
function showMenu(anchor, html, pick, cls = '') {
  const m = $('#menu');
  S.menuAnchor = anchor;
  m.className = 'on ' + cls;
  m.innerHTML = html;
  const r = anchor.getBoundingClientRect();
  m.style.left = '0px'; m.style.top = '0px';
  const mw = m.offsetWidth, mh = m.offsetHeight;
  let x = Math.min(r.left, innerWidth - mw - 12), y = r.bottom + 6;
  if (y + mh > innerHeight - 10) y = Math.max(10, r.top - mh - 6);
  m.style.left = Math.max(10, x) + 'px'; m.style.top = y + 'px';
  m.onclick = e => { const b = e.target.closest('button'); if (b) { hideMenu(); pick(b); } };
}
function hideMenu() { const m = $('#menu'); m.className = ''; m.innerHTML = ''; S.menuAnchor = null; }

function iconMenu(anchor, cur, pick) {
  showMenu(anchor, `<div class="icgrid">${PICK_ICONS.map(n => `<button data-ic="${n}" class="${n === cur ? 'on' : ''}" title="${n}">${ic(n)}</button>`).join('')}</div>`,
    b => pick(b.dataset.ic), 'wide');
}

// ---------- drag ----------
document.addEventListener('dragstart', e => {
  return e.preventDefault();
  const tabEl = e.target.closest('[data-dragtab]');
  const itEl = e.target.closest('[data-item]');
  if (itEl) S.drag = { kind: 'item', id: itEl.dataset.item, tab: S.page };
  else if (tabEl) S.drag = { kind: 'tab', id: tabEl.dataset.dragtab };
  else return;
  e.dataTransfer.effectAllowed = 'move';
  e.dataTransfer.setData('text/plain', S.drag.id);
  requestAnimationFrame(() => (itEl || tabEl).classList.add('dragging'));
});
document.addEventListener('dragend', () => { S.drag = null; $$('.dragging,.drop-before,.drop-after,.drop-into').forEach(x => x.classList.remove('dragging', 'drop-before', 'drop-after', 'drop-into')); });
document.addEventListener('dragover', e => {
  if (!S.drag) return;
  $$('.drop-before,.drop-after,.drop-into').forEach(x => x.classList.remove('drop-before', 'drop-after', 'drop-into'));
  const nav = e.target.closest('[data-dragtab]');
  if (S.drag.kind === 'tab' && nav && nav.dataset.dragtab !== S.drag.id) {
    e.preventDefault();
    const r = nav.getBoundingClientRect();
    nav.classList.add(e.clientY < r.top + r.height / 2 ? 'drop-before' : 'drop-after');
  } else if (S.drag.kind === 'item') {
    const card = e.target.closest('[data-item]');
    if (nav && nav.dataset.dragtab !== S.drag.tab) { e.preventDefault(); nav.classList.add('drop-into'); }
    else if (card && card.dataset.item !== S.drag.id) {
      e.preventDefault();
      const r = card.getBoundingClientRect();
      const vertical = card.classList.contains('it-text') || card.classList.contains('wide') ? e.clientY < r.top + r.height / 2 : e.clientX < r.left + r.width / 2;
      card.classList.add(vertical ? 'drop-before' : 'drop-after');
    } else if (e.target.closest('.items')) e.preventDefault();
  }
});
document.addEventListener('drop', e => {
  if (!S.drag) return;
  e.preventDefault();
  const d = S.drag;
  const target = $('.drop-before,.drop-after,.drop-into');
  if (!target) return;
  const after = target.classList.contains('drop-after');
  const into = target.classList.contains('drop-into');
  if (d.kind === 'tab') {
    mutate(() => {
      const tabs = S.proj.tabs, from = tabs.findIndex(t => t.id === d.id);
      const [t] = tabs.splice(from, 1);
      let to = tabs.findIndex(x => x.id === target.dataset.dragtab) + (after ? 1 : 0);
      tabs.splice(to, 0, t);
    });
  } else {
    const src = tabById(d.tab);
    const i = src.items.findIndex(x => x.id === d.id);
    if (into) {
      const dst = tabById(target.dataset.dragtab);
      mutate(() => { const [it] = src.items.splice(i, 1); dst.items.push(it); });
      toast(`Moved to "${dst.name}"`);
    } else {
      mutate(() => {
        const [it] = src.items.splice(i, 1);
        const to = src.items.findIndex(x => x.id === target.dataset.item) + (after ? 1 : 0);
        src.items.splice(to, 0, it);
      });
    }
  }
});

// ---------- settings ----------
function renderSettings() {
  const el = ensurePage('settings');
  const p = S.proj;
  const lang = S.set.lang || 'en';
  const langs = [
    { id: 'en', name: 'English', badge: 'EN' },
    { id: 'nl', name: 'Nederlands', badge: 'NL' },
    { id: 'de', name: 'Deutsch', badge: 'DE' },
    { id: 'fr', name: 'Fran\u00e7ais', badge: 'FR' },
    { id: 'es', name: 'Espa\u00f1ol', badge: 'ES' }
  ];
  const bg = S.set.bg || 'schemering';
  const bgs = [
    { id: 'schemering', name: t('twilight') },
    { id: 'regen', name: t('codeRain') },
    { id: 'golven', name: t('waves') },
    { id: 'stil', name: t('still') }
  ];
  el.innerHTML = `
    <div class="head"><div><h1>${t('settings')}</h1></div></div>
    <div class="about-header">${t('language')}</div>
    <div class="lang-grid">
      ${langs.map(l => `<div class="langopt ${lang === l.id ? 'on' : ''}" data-lang="${l.id}"><div class="lang-badge ${l.id}">${l.badge}</div><span>${l.name}</span><svg class="lang-check" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3"><path d="M5 12l5 5L20 7"/></svg></div>`).join('')}
    </div>
    <div class="about-header">${t('background')}</div>
    <div class="bg-grid">
      ${bgs.map(b => `<div class="bgopt ${bg === b.id ? 'on' : ''}" data-bg="${b.id}"><div class="pv bg-${b.id}"></div><span>${b.name}</span></div>`).join('')}
    </div>
    <div class="about-header">${t('display')}</div>
    <div class="settings-grid">
      <div class="set-card">
        <div class="set-row"><div class="tx"><b>${t('introTitle')}</b><span>${t('introDesc')}</span></div><div class="set-actions"><button class="btn ghost sm" data-act="playintro">${ic('play')} ${t('playNow')}</button><label class="switch"><input type="checkbox" data-set="intro" ${S.set.intro ? 'checked' : ''}><span></span></label></div></div>
      </div>
      <div class="set-card">
        <div class="set-row"><div class="tx"><b>${t('calmTitle')}</b><span>${t('calmDesc')}</span></div><label class="switch"><input type="checkbox" data-set="calm" ${S.set.calm ? 'checked' : ''}><span></span></label></div>
      </div>
      ${!S.info.Admin ? `<div class="set-card admin-card">
        <div class="set-row"><div class="tx"><b>${t('noAdmin')}</b><span>${t('noAdminDesc')}</span></div><button class="btn primary sm" data-act="admin">${ic('shield')} ${t('runAdmin')}</button></div>
      </div>` : `<div class="set-card admin-card">
        <div class="set-row"><div class="tx"><b>${t('yesAdmin')}</b><span>${t('yesAdminDesc')}</span></div><span class="pill ok"><i></i>${t('active')}</span></div>
      </div>`}
    </div>
    <div class="about-header">${t('about')}</div><div class="about-section">
      <div class="about-logo">${FX.logoSVG(7, 'ab')}</div>
      <div><p><b>${esc(p.name)}</b> ${t('version')} ${esc(p.version || '1.0')}</p>
      <button class="btn ghost sm about-upd" data-act="updates">${ic('refresh')} ${t('checkUpdates')}</button>
      </div>
    </div>`;
}

function applyName() {
  const n = S.proj.name || 'Nova';
  FX.setWord(n);
  $('#logo').innerHTML = FX.logoSVG(8, 'sl');
  $('#tbName').textContent = n.toUpperCase();
  document.title = n;
  try { window.runtime.WindowSetTitle(n); } catch { }
}

function applySettings() {
  BG.set(S.set.bg);
  BG.calm(S.set.calm);
  document.body.classList.toggle('calm', S.set.calm);
}

// ---------- clicks and input ----------
document.addEventListener('click', async e => {
  const el = e.target;
  if (!el.closest('#menu') && $('#menu').classList.contains('on') && !(S.menuAnchor && S.menuAnchor.contains(el))) hideMenu();
  const nav = el.closest('[data-page]');
  if (nav && !el.closest('#modal')) return goPage(nav.dataset.page);
  const tab = tabById(S.page);
  const card = el.closest('[data-item]');
  const it = card && tab ? tab.items.find(i => i.id === card.dataset.item) : null;
  const langEl = el.closest("[data-lang]");
  if (langEl) { S.set.lang = langEl.dataset.lang; saveSet(); render(); return; }
  const bgEl = el.closest("[data-bg]");
  if (bgEl) { S.set.bg = bgEl.dataset.bg; saveSet(); applySettings(); renderSettings(); return; }
  const act = el.closest('[data-act]');
  if (act && !el.closest('#modal')) {
    const a = act.dataset.act;
    if (a === 'undo') return undo();
    if (a === 'redo') return undo(true);
    if (a === 'addTab') return addTab();
    if (a === 'delTab') return delTab(tab);
    if (a === 'dupTab') return dupTab(tab);
    if (a === 'tabIcon') return iconMenu(act, tab.icon, n => mutate(() => { tab.icon = n; }));
    if (a === 'addItem') return addItemMenu(act, tab);
    if (a === 'editItem') return openEditor(tab.id, it.id);
    if (a === 'dupItem') return dupItem(tab, it);
    if (a === 'delItem') return delItem(tab, it);
    if (a === 'export') { try { const p = await API().ExportProject(); if (p) toast('Saved: ' + p, 'ok'); } catch (err) { toast('Save failed: ' + err, 'bad'); } return; }
    if (a === 'import') {
      if (!(await confirmBox({ title: 'Open project?', text: 'Your current project will be replaced. Save it first if needed.', ok: 'Choose file' }))) return;
      try {
        const p = await API().ImportProject();
        if (p) { snapshot(); S.proj = p; S.page = p.tabs[0] ? p.tabs[0].id : 'settings'; applyName(); await loadStates(); render(); toast('Project opened', 'ok'); }
      } catch (err) { toast('Open failed: ' + err, 'bad'); }
      return;
    }
    if (a === 'datadir') return API().OpenDataDir();
    if (a === 'admin') { try { await API().RunAsAdmin(); } catch { toast(t('adminFail'), 'bad'); } return; }
    if (a === 'playintro') { playIntro(); return; }
    if (a === 'updates') {
      const btn = el.closest('.about-upd') || el;
      btn.disabled = true;
      try {
        const r = await API().CheckUpdate();
        if (r.error) { toast(t('updateFail'), 'bad'); }
        else if (r.update) { toast(t('updateAvail').replace('{v}', r.latest), 'ok'); API().OpenURL(r.url); }
        else { toast(t('upToDate'), 'ok'); }
      } catch { toast(t('updateFail'), 'bad'); }
      btn.disabled = false;
      return;
    }
  }
  if (el.closest('[data-run]') && it && !false) return runItem(tab, it);
  if (card && it && false && !el.closest('.it-tools') && !el.closest('input')) return openEditor(tab.id, it.id);
});

document.addEventListener('change', e => {
  const el = e.target;
  if (el.dataset.act === 'editmode') {
    let _edit_unused = el.checked; S.set.edit = false; saveSet(); S.soft = null; hideMenu(); render();
    return;
  }
  if (el.dataset.set) { S.set[el.dataset.set] = el.checked; saveSet(); applySettings(); return; }
  if (el.matches('[data-toggle]')) {
    const tab = tabById(S.page), card = el.closest('[data-item]');
    const it = tab.items.find(i => i.id === card.dataset.item);
    runItem(tab, it, el.checked ? 'on' : 'off');
  }
});

document.addEventListener('input', e => {
  const el = e.target;
  if (el.closest('#modal')) return;
  const tab = tabById(S.page);
  if (el.matches('[data-tabname]')) {
    softSet('tabname' + tab.id, () => { tab.name = el.value; });
    const n = document.querySelector(`.nav[data-page="${tab.id}"] .nm`);
    if (n) n.textContent = el.value || 'Untitled';
  }
  if (el.matches('[data-tabdesc]')) softSet('tabdesc' + tab.id, () => { tab.desc = el.value; });
  if (el.dataset.pset) {
    softSet('p' + el.dataset.pset, () => { S.proj[el.dataset.pset] = el.value; });
    if (el.dataset.pset === 'name') { applyName(); const ab = $('.about-logo'); if (ab) ab.innerHTML = FX.logoSVG(7, 'ab'); }
  }
});
document.addEventListener('focusout', () => { S.soft = null; });

document.addEventListener('keydown', e => {
  if ($('#modal').classList.contains('on')) return;
  const typing = e.target.matches('input,textarea');
  if (e.key === 'Escape') { hideMenu(); $('#drawer').classList.remove('on'); }
  if (e.ctrlKey && !typing && canEdit() && false) {
    if (e.key === 'z') { e.preventDefault(); undo(); }
    if (e.key === 'y' || (e.shiftKey && e.key === 'Z')) { e.preventDefault(); undo(true); }
  }
});

// window
$('#btnMin').onclick = () => window.runtime.WindowMinimise();
$('#btnMax').onclick = () => window.runtime.WindowToggleMaximise();
$('#titlebar').ondblclick = e => { if (!e.target.closest('button,label')) window.runtime.WindowToggleMaximise(); };
$('#btnClose').onclick = async () => {
  if (S.busy && !(await confirmBox({ title: 'Task still running', text: 'Closing now may interrupt it.', ok: 'Close anyway', danger: true }))) return;
  if (canEdit()) { clearTimeout(saveT); try { await API().SaveProject(S.proj); } catch { } }
  window.runtime.Quit();
};
$('#btnLog').onclick = () => $('#drawer').classList.toggle('on');
$('#logClose').onclick = () => $('#drawer').classList.remove('on');
$('#logClear').onclick = () => { $('#log').innerHTML = ''; };

window.addEventListener('focus', () => { if (!false && S.proj) loadStates().then(() => { if (tabById(S.page)) renderTab(tabById(S.page)); }); });

// ---------- intro + start ----------
function playIntro() {
  const box = $('#intro');
  box.style.display = 'block';
  const finish = FX.intro(box.querySelector('canvas'), () => { box.style.display = 'none'; showShell(); });
  box.querySelector('.skip').onclick = finish;
  box.onclick = e => { if (e.target.tagName === 'CANVAS') finish(); };
}

function showShell() {
  const sh = $('#shell');
  sh.classList.remove('hide');
  sh.style.animation = 'none'; void sh.offsetWidth; sh.style.animation = '';
}

async function start() {
  BG = FX.background($('#bg'));
  applySettings();
  on('log', log);
  on('toast', s => toast(s));
  on('run', ev => {
    if (ev.id === 'test') return editorProgress(ev);
    if (S.running[ev.id]) { S.running[ev.id] = ev; updateCard(ev.id); }
  });
  try {
    S.info = await API().Info();
    S.proj = await API().Project();
  } catch (e) {
    document.body.insertAdjacentHTML('beforeend', `<p class="fatal">Failed to start: ${esc(e)}</p>`);
    return;
  }
  S.proj.tabs = S.proj.tabs || [];
  S.proj.tabs.forEach(t => { t.items = t.items || []; });
  
  document.body.classList.toggle('locked', !canEdit());
  applyName();
  $('#tbVer').textContent = 'v' + (S.proj.version || '1.0');
  const user = S.info.User || '?';
  const parts = user.split(/[\s._-]+/).filter(Boolean);
  $('#whoAv').textContent = (parts.length > 1 ? parts[0][0] + parts[1][0] : user.slice(0, 2)).toUpperCase();
  $('#whoAdm').innerHTML = S.info.Admin ? `<span class="admdot" title="Admin">${ic('shield')}</span>` : '';
  $('#whoName').textContent = user;
  $('#whoPc').textContent = S.info.PC || '';
  S.page = S.proj.tabs[0] ? S.proj.tabs[0].id : 'settings';
  await loadStates();
  render();
  let noIntro = false;
  try { noIntro = await API().NoIntro(); } catch { }
  if (S.set.intro && !noIntro) playIntro();
  else { $('#intro').style.display = 'none'; showShell(); }
  requestAnimationFrame(() => { fitText($('#whoName'), 13.5, 10); fitText($('#whoPc'), 12, 9); });
}

window.addEventListener('DOMContentLoaded', () => {
  const t0 = Date.now();
  (function wait() {
    if (window.go && window.go.main && window.runtime) return start();
    if (Date.now() - t0 > 5000) return document.body.insertAdjacentHTML('beforeend', '<p class="fatal">Failed to start.</p>');
    setTimeout(wait, 30);
  })();
});
