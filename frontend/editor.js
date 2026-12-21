// Editor: één knop, schakelaar of kopje aanpassen.
'use strict';

let E = null;

function newItem(kind) {
  const base = { id: uid(), kind, title: '', desc: '', icon: '', color: '' };
  if (kind === 'button') return Object.assign(base, { label: 'Run', steps: [] });
  if (kind === 'toggle') return Object.assign(base, { steps: [], off: [], check: { type: 'none' } });
  return base;
}

function newStep(type) {
  const s = { type };
  if (type === 'run') s.shell = 'cmd';
  if (type === 'reg') { s.mode = 'sz'; s.path = 'HKCU\\Software\\'; }
  if (type === 'wait') s.seconds = 2;
  return s;
}

function openEditor(tabId, itemId, kind) {
  const tab = tabById(tabId);
  const it = itemId ? tab.items.find(i => i.id === itemId) : newItem(kind);
  E = { tabId, id: itemId, item: clone(it), list: 'steps', status: '', testing: false, open: new Set() };
  if (!itemId) E.open.add(0);
  renderEditor(true);
}

function closeEditor() {
  const m = $('#modal');
  m.classList.remove('on');
  m.innerHTML = '';
  E = null;
  document.removeEventListener('keydown', edKey, true);
}

function edKey(e) {
  if (!E) return;
  if (e.key === 'Escape') {
    e.stopPropagation();
    if ($('#menu').classList.contains('on')) hideMenu(); else if (!document.querySelector('.over')) askClose();
  }
  if (e.key === 's' && e.ctrlKey) { e.preventDefault(); saveEditor(); }
}

async function askClose() {
  const tab = tabById(E.tabId);
  const orig = E.id ? JSON.stringify(tab.items.find(i => i.id === E.id)) : null;
  if (orig !== JSON.stringify(E.item) && (E.id || E.item.title || (E.item.steps || []).length)) {
    const keep = await confirmBoxKeep('Save changes?', 'You have unsaved changes.', 'Save', 'Discard');
    if (keep === null) return;
    if (keep) return saveEditor();
  }
  closeEditor();
}

function saveEditor() {
  const tab = tabById(E.tabId);
  const it = E.item;
  if (it.kind !== 'text' && !it.title.trim()) {
    const f = $('#modal [data-f=title]');
    f.classList.add('err'); f.focus();
    return;
  }
  mutate(() => {
    if (E.id) tab.items[tab.items.findIndex(i => i.id === E.id)] = it;
    else tab.items.push(it);
  });
  const isNew = !E.id;
  closeEditor();
  toast(isNew ? 'Added' : 'Saved', 'ok');
}

const KIND_NAME = { button: 'Button', toggle: 'Toggle', text: 'Heading' };

function renderEditor(first) {
  const m = $('#modal');
  const it = E.item;
  const scroll = first ? 0 : (m.querySelector('.ed-body') || {}).scrollTop || 0;
  const list = it.kind === 'toggle' ? E.list : 'steps';
  const steps = it[list] || (it[list] = []);
  m.innerHTML = `<div class="dialog editor">
    <div class="ed-head">
      <div class="ico" style="--c:${colorOf(it)}">${ic(it.icon || (it.kind === 'toggle' ? 'toggle' : it.kind === 'text' ? 'heading' : 'zap'))}</div>
      <div><h3>${E.id ? 'Edit' : 'New'}: ${KIND_NAME[it.kind].toLowerCase()}</h3><p>${it.kind === 'text' ? 'A title with optional description between your items.' : 'Set the name and what it does.'}</p></div>
      <div class="seg">${['button', 'toggle', 'text'].map(k => `<button class="${it.kind === k ? 'on' : ''}" data-ekind="${k}">${ic(k === 'text' ? 'heading' : k)}${KIND_NAME[k]}</button>`).join('')}</div>
    </div>
    <div class="ed-body">
      <div class="ed-grid">
        <label class="fld"><span>${it.kind === 'text' ? 'Title' : 'Name'}</span><input data-f="title" value="${esc(it.title)}" placeholder="${it.kind === 'text' ? 'Bijv. Minecraft' : 'Bijv. Fix Minecraft'}" spellcheck="false"></label>
        ${it.kind === 'button' ? `<label class="fld"><span>Button label</span><input data-f="label" value="${esc(it.label || '')}" placeholder="Run" spellcheck="false"></label>` : '<div></div>'}
        <label class="fld full"><span>Description <em>(optional)</em></span><textarea data-f="desc" rows="2" placeholder="What does it do? Shown below the title.">${esc(it.desc || '')}</textarea></label>
      </div>
      <div class="ed-row">
        <div class="fld"><span>Icon</span><button class="btn icpick" data-eact="icon">${ic(it.icon || (it.kind === 'text' ? 'heading' : 'zap'))}<span>${it.icon ? 'Change icon' : 'Choose icon'}</span></button>${it.kind === 'text' && it.icon ? `<button class="btn ghost sm" data-eact="noicon">No icon</button>` : ''}</div>
        ${it.kind !== 'text' ? `<div class="fld"><span>Color</span><div class="swatches">${COLORS.map(c => `<button class="sw ${(it.color || '') === c.id ? 'on' : ''}" data-color="${c.id}" title="${c.name}" style="--c:${c.c}"></button>`).join('')}</div></div>` : ''}
      </div>
      ${it.kind !== 'text' ? `<div class="opts">
        ${opt('confirm', 'Confirm first', 'Asks "are you sure?" before running.')}
        ${opt('admin', 'Run as admin', 'Needed for Program Files or HKLM.')}
        ${opt('wide', 'Wide', 'Takes up two columns.')}
      </div>` : ''}
      ${it.kind === 'text' ? '' : `
      <div class="ed-steps">
        <div class="ed-steps-head">
          ${it.kind === 'toggle' ? `<div class="seg small">
            <button class="${list === 'steps' ? 'on' : ''}" data-elist="steps">When turned on <i>${(it.steps || []).length}</i></button>
            <button class="${list === 'off' ? 'on' : ''}" data-elist="off">When turned off <i>${(it.off || []).length}</i></button></div>`
          : `<h4>What does the button do?</h4>`}
          <span class="faint">${steps.length ? 'Runs top to bottom.' : ''}</span>
        </div>
        <div class="steps">${steps.map((s, i) => stepHTML(s, i, steps.length)).join('')}</div>
        <button class="add-step" data-eact="addStep">${ic('plus')}Add step</button>
      </div>
      ${it.kind === 'toggle' ? checkHTML(it.check || (it.check = { type: 'none' })) : ''}`}
    </div>
    <div class="ed-foot">
      ${it.kind !== 'text' ? `<button class="btn" data-eact="test" ${E.testing ? 'disabled' : ''}>${ic('play')}${it.kind === 'toggle' ? (list === 'off' ? 'Test off' : 'Test on') : 'Test'}</button>
      <div class="ed-status ${E.status.startsWith('✓') ? 'ok' : E.status.startsWith('✗') ? 'bad' : ''}">${esc(E.status)}</div>` : '<div class="ed-status"></div>'}
      <button class="btn ghost" data-eact="cancel">Cancel</button>
      <button class="btn primary" data-eact="save">${ic('check')}Save</button>
    </div>
  </div>`;
  m.classList.add('on');
  m.querySelector('.ed-body').scrollTop = scroll;
  if (first) {
    document.addEventListener('keydown', edKey, true);
    setTimeout(() => { const f = m.querySelector('[data-f=title]'); if (f && !E.item.title) f.focus(); }, 60);
  }
  m.querySelectorAll('[data-prev]').forEach(updatePreview);
  m.querySelectorAll('[data-fsize]').forEach(async el => {
    const n = await API().FileSize(el.dataset.fsize);
    el.textContent = n < 0 ? 'file missing, choose again' : humanSize(n);
    el.classList.toggle('bad', n < 0);
  });
}

function opt(f, name, hint) {
  return `<label class="opt ${E.item[f] ? 'on' : ''}"><span class="check ${E.item[f] ? 'on' : ''}">${ic('check')}</span><input type="checkbox" data-f="${f}" ${E.item[f] ? 'checked' : ''} hidden><div><b>${name}</b><span>${hint}</span></div></label>`;
}

function humanSize(n) {
  if (n >= 1 << 30) return (n / (1 << 30)).toFixed(1) + ' GB';
  if (n >= 1 << 20) return (n / (1 << 20)).toFixed(1) + ' MB';
  if (n >= 1024) return Math.round(n / 1024) + ' KB';
  return n + ' bytes';
}

// ---------- stappen ----------
function stepSummary(s) {
  const p = v => (v || '').trim();
  switch (s.type) {
    case 'copy': return s.file ? `${s.name || s.fileName} naar ${p(s.path) || '?'}` : 'no file selected';
    case 'write': return p(s.path) || 'no file set';
    case 'delete': case 'mkdir': return p(s.path) || '?';
    case 'rename': return `${p(s.path) || '?'} wordt ${p(s.value) || '?'}`;
    case 'open': return p(s.path) || '?';
    case 'run': return (s.shell === 'powershell' ? 'PowerShell: ' : 'cmd: ') + (p(s.text).split('\n')[0] || '?');
    case 'reg': return s.mode === 'delkey' ? `delete key: ${p(s.path)}` : `${p(s.path).replace(/[\\]+$/, '')}\\${s.name || ''}${s.mode === 'delete' ? ' delete' : ' = ' + (s.value || '')}`;
    case 'kill': return p(s.path) || '?';
    case 'download': return p(s.value) || '?';
    case 'msg': return p(s.text) || '?';
    case 'wait': return `${s.seconds || 0} seconds`;
  }
  return '';
}

function stepHTML(s, i, n) {
  const t = STEP[s.type] || { name: s.type, icon: 'spark' };
  const open = E.open.has(i);
  return `<div class="step ${open ? 'open' : ''}" data-step="${i}">
    <div class="step-head" data-eact="toggleStep">
      <span class="num">${i + 1}</span><span class="sic">${ic(t.icon)}</span>
      <div class="st-tx"><b>${t.name}</b><span>${esc(stepSummary(s))}</span></div>
      <div class="st-btns">
        <button class="btn ghost sm icon" data-eact="stepUp" title="Up" ${i ? '' : 'disabled'}>${ic('up')}</button>
        <button class="btn ghost sm icon" data-eact="stepDown" title="Down" ${i < n - 1 ? '' : 'disabled'}>${ic('arrowdown')}</button>
        <button class="btn ghost sm icon" data-eact="stepDup" title="Duplicate">${ic('copy')}</button>
        <button class="btn ghost sm icon del" data-eact="stepDel" title="Delete">${ic('trash')}</button>
      </div>
    </div>
    ${open ? `<div class="step-body">${stepFields(s, i)}</div>` : ''}
  </div>`;
}

const key = (i, f) => `${i}:${f}`;
function inp(i, f, v, ph = '', cls = '') { return `<input class="${cls}" data-s="${key(i, f)}" value="${esc(v || '')}" placeholder="${esc(ph)}" spellcheck="false">`; }
function area(i, f, v, ph = '', rows = 4) { return `<textarea class="mono" data-s="${key(i, f)}" rows="${rows}" placeholder="${esc(ph)}" spellcheck="false">${esc(v || '')}</textarea>`; }
function sel(i, f, v, opts) { return `<select data-s="${key(i, f)}">${opts.map(([k, n]) => `<option value="${k}" ${(v || opts[0][0]) === k ? 'selected' : ''}>${n}</option>`).join('')}</select>`; }
function chk(i, f, v, label) { return `<label class="mini-chk"><input type="checkbox" data-s="${key(i, f)}" ${v ? 'checked' : ''}><span class="check ${v ? 'on' : ''}">${ic('check')}</span>${label}</label>`; }
function fld(label, html, full = true) { return `<label class="fld ${full ? 'full' : ''}"><span>${label}</span>${html}</label>`; }

// pad-veld met bladeren, snelle plekken en "wordt op deze pc"
function pathFld(label, i, f, v, browse, ph) {
  return `<div class="fld full"><span>${label}</span>
    <div class="pathrow">${inp(i, f, v, ph || 'Bijv. %APPDATA%\\.minecraft\\mods', 'mono')}
      ${browse === 'folder' || browse === 'both' ? `<button class="btn sm" data-browse="folder" data-key="${key(i, f)}">${ic('folder')}Map</button>` : ''}
      ${browse === 'file' || browse === 'both' ? `<button class="btn sm" data-browse="file" data-key="${key(i, f)}">${ic('file')}Bestand</button>` : ''}
    </div>
    <div class="chips-s">${VARS.map(x => `<button class="vchip" data-var="${x.v}" data-key="${key(i, f)}" title="${x.v}">${x.n}</button>`).join('')}</div>
    <div class="prev" data-prev="${key(i, f)}"></div></div>`;
}

function stepFields(s, i) {
  switch (s.type) {
    case 'copy': return `
      <div class="fld full"><span>What file should be placed?</span>
        ${s.file ? `<div class="filechip">${ic(s.folder ? 'folder' : 'file')}<div><b>${esc(s.fileName)}</b><span data-fsize="${s.file}">...</span></div>
          <button class="btn sm" data-pick="file">Change file</button><button class="btn sm" data-pick="folder">Change folder</button></div>`
        : `<div class="pick2"><button class="btn primary" data-pick="file">${ic('file')}Choose file</button><button class="btn" data-pick="folder">${ic('folder')}Choose folder</button>
          <span class="faint">Er wordt een kopie in de app bewaard. Het origineel mag je daarna deletegooien.</span></div>`}
      </div>
      ${pathFld('Destination folder', i, 'path', s.path, 'folder')}
      <div class="ed-grid">
        ${fld('Name on PC <em>(empty = same name)</em>', inp(i, 'name', s.name, s.fileName || ''), false)}
        ${s.folder ? fld('How to place?', sel(i, 'mode', s.mode, [['', 'As folder (target\name)'], ['into', 'Contents into target folder']]), false) : '<div></div>'}
      </div>
      ${chk(i, 'keep', s.keep, 'Do not overwrite if it already exists')}`;
    case 'write': return `
      ${pathFld('Which file?', i, 'path', s.path, 'file', 'Bijv. %APPDATA%\\.minecraft\\options.txt')}
      ${fld('Text', area(i, 'text', s.text, 'The text to write to the file', 6))}
      ${fld('How?', sel(i, 'mode', s.mode, [['', 'Replace file with this text'], ['append', 'Text onderaan toevoegen']]), false)}`;
    case 'delete': return pathFld('Wat moet delete?', i, 'path', s.path, 'both', 'Bijv. %TEMP%\\oude-map') + '<p class="hint">Cannot delete entire drives, Windows or user folders (safety).</p>';
    case 'mkdir': return pathFld('Which folder?', i, 'path', s.path, 'folder');
    case 'rename': return pathFld('What?', i, 'path', s.path, 'both') + fld('Newe naam <em>(of volledig pad om te verplaatsen)</em>', inp(i, 'value', s.value, 'Bijv. mods-oud'));
    case 'open': return pathFld('What to open? <em>(website, program, folder or file)</em>', i, 'path', s.path, 'both', 'Bijv. https://... of %LOCALAPPDATA%\\Discord\\Update.exe')
      + fld('Extra arguments <em>(optional)</em>', inp(i, 'args', s.args, 'Bijv. --processStart Discord.exe', 'mono'));
    case 'run': return `
      <div class="ed-grid">${fld('Type', sel(i, 'shell', s.shell, [['cmd', 'Command Prompt (cmd)'], ['powershell', 'PowerShell']]), false)}
        ${fld('Window', sel(i, 'win', s.noWait ? (s.hidden ? 'bgh' : 'bg') : 'wait', [['wait', 'Hidden, wait until done'], ['bg', 'Visible window, do not wait'], ['bgh', 'Hidden, do not wait']]), false)}</div>
      ${fld('Command', area(i, 'text', s.text, s.shell === 'powershell' ? 'Bijv. Get-Process discord | Stop-Process' : 'Bijv. ipconfig /flushdns', 5))}
      ${pathFld('Run in folder <em>(optional)</em>', i, 'path', s.path, 'folder', '')}`;
    case 'reg': return `
      ${fld('Key', inp(i, 'path', s.path, 'Bijv. HKCU\\Software\\Mijn programma', 'mono'))}
      <div class="ed-grid">
        ${fld('Action', sel(i, 'mode', s.mode, [['sz', 'Text zetten (REG_SZ)'], ['dword', 'Set number (DWORD)'], ['qword', 'Set large number (QWORD)'], ['expand', 'Text met %variabelen%'], ['delete', 'Delete value'], ['delkey', 'Delete entire key']]), false)}
        ${s.mode === 'delkey' ? '<div></div>' : fld('Value name', inp(i, 'name', s.name, 'Bijv. Enabled', 'mono'), false)}
      </div>
      ${['delete', 'delkey'].includes(s.mode) ? '' : fld('Value', inp(i, 'value', s.value, s.mode === 'dword' || s.mode === 'qword' ? 'Bijv. 1 of 0x1' : 'Bijv. aan', 'mono'))}
      ${s.mode === 'delkey' ? '<p class="hint">Haalt de delete key met alles erin. Alleen als hij geen andere sleutels bevat.</p>' : ''}
      <p class="hint">HKLM (system-wide) only works with "Run as admin" enabled.</p>`;
    case 'kill': return fld('Which process?', inp(i, 'path', s.path, 'Bijv. Discord.exe', 'mono')) + '<p class="hint">The name as shown in Task Manager Details. If not running, the button continues.</p>';
    case 'download': return fld('URL', inp(i, 'value', s.value, 'https://...', 'mono')) + pathFld('Destination folder', i, 'path', s.path, 'folder', '%DOWNLOADS%')
      + fld('Name <em>(empty = from URL)</em>', inp(i, 'name', s.name, ''));
    case 'msg': return fld('Text', inp(i, 'text', s.text, 'Bijv. Klaar! Start Minecraft opnieuw.'));
    case 'wait': return fld('Seconden', `<input type="number" min="0" max="600" step="0.5" data-s="${key(i, 'seconds')}" value="${s.seconds ?? 2}">`, false);
  }
  return '';
}

function checkHTML(c) {
  const t = c.type || 'none';
  return `<div class="ed-check">
    <h4>How does the toggle check its state?</h4>
    <div class="ed-grid">
      ${`<label class="fld"><span>Check method</span><select data-c="type">${[['none', 'Remember last state'], ['file', 'On if a file or folder exists'], ['nofile', 'On if a file or folder does NOT exist'], ['reg', 'On if a registry value matches'], ['process', 'On if a process is running']]
        .map(([k, n]) => `<option value="${k}" ${t === k ? 'selected' : ''}>${n}</option>`).join('')}</select></label>`}
      <div class="fld"><span>&nbsp;</span><button class="btn sm" data-eact="checkNow">${ic('eye')}Check now</button> <span class="ck-res"></span></div>
    </div>
    ${t === 'file' || t === 'nofile' ? cpath(c) : ''}
    ${t === 'reg' ? `<label class="fld full"><span>Key</span><input class="mono" data-c="path" value="${esc(c.path || '')}" placeholder="HKCU\\Software\\..." spellcheck="false"></label>
      <div class="ed-grid"><label class="fld"><span>Name</span><input class="mono" data-c="name" value="${esc(c.name || '')}" spellcheck="false"></label>
      <label class="fld"><span>Value <em>(empty = if it exists)</em></span><input class="mono" data-c="value" value="${esc(c.value || '')}" spellcheck="false"></label></div>` : ''}
    ${t === 'process' ? `<label class="fld full"><span>Process</span><input class="mono" data-c="path" value="${esc(c.path || '')}" placeholder="Bijv. Discord.exe" spellcheck="false"></label>` : ''}
  </div>`;
}

function cpath(c) {
  return `<div class="fld full"><span>Path</span><div class="pathrow"><input class="mono" data-c="path" value="${esc(c.path || '')}" placeholder="Bijv. %APPDATA%\\.minecraft\\mods\\sodium.jar" spellcheck="false">
    <button class="btn sm" data-browse="file" data-key="c:path">${ic('file')}Bestand</button></div>
    <div class="chips-s">${VARS.map(x => `<button class="vchip" data-var="${x.v}" data-key="c:path">${x.n}</button>`).join('')}</div>
    <div class="prev" data-prev="c:path"></div></div>`;
}

// ---------- waarden lezen/schrijven ----------
function curSteps() { return E.item[E.item.kind === 'toggle' ? E.list : 'steps']; }

function getVal(k) {
  if (k.startsWith('c:')) return (E.item.check || {})[k.slice(2)] || '';
  const [i, f] = k.split(':');
  return curSteps()[+i][f] || '';
}
function setVal(k, v) {
  if (k.startsWith('c:')) { E.item.check[k.slice(2)] = v; return; }
  const [i, f] = k.split(':');
  const s = curSteps()[+i];
  if (f === 'win') { s.noWait = v !== 'wait'; s.hidden = v === 'bgh'; return; }
  if (f === 'seconds') { s.seconds = parseFloat(v) || 0; return; }
  s[f] = v;
}

let prevT = {};
function updatePreview(el) {
  const k = el.dataset.prev;
  clearTimeout(prevT[k]);
  prevT[k] = setTimeout(async () => {
    const v = getVal(k);
    if (!v || !v.includes('%')) { el.textContent = ''; return; }
    const x = await API().Expand(v);
    el.innerHTML = x && x !== v ? `On this PC: <b>${esc(x)}</b>` : '';
  }, 200);
}

function refreshHead(i) {
  const st = document.querySelector(`#modal [data-step="${i}"] .st-tx span`);
  if (st) st.textContent = stepSummary(curSteps()[i]);
}

$('#modal').addEventListener('input', e => {
  if (!E) return;
  const el = e.target;
  if (el.dataset.f) {
    E.item[el.dataset.f] = el.type === 'checkbox' ? el.checked : el.value;
    el.classList.remove('err');
    if (el.type === 'checkbox') renderEditor();
  }
  if (el.dataset.s) {
    setVal(el.dataset.s, el.type === 'checkbox' ? el.checked : el.value);
    const i = +el.dataset.s.split(':')[0];
    refreshHead(i);
    const p = document.querySelector(`#modal [data-prev="${el.dataset.s}"]`);
    if (p) updatePreview(p);
    if (el.tagName === 'SELECT' || el.type === 'checkbox') renderEditor();
  }
  if (el.dataset.c) {
    E.item.check[el.dataset.c] = el.value;
    const p = document.querySelector(`#modal [data-prev="c:${el.dataset.c}"]`);
    if (p) updatePreview(p);
    if (el.tagName === 'SELECT') renderEditor();
  }
});

$('#modal').addEventListener('click', async e => {
  if (!E) return;
  const el = e.target;
  if (el === $('#modal')) return askClose();
  const stepEl = el.closest('[data-step]');
  const i = stepEl ? +stepEl.dataset.step : -1;
  const steps = curSteps && E.item.kind !== 'text' ? curSteps() : [];
  const kind = el.closest('[data-ekind]');
  if (kind) {
    const k = kind.dataset.ekind, it = E.item;
    if (k === it.kind) return;
    it.kind = k;
    if (k === 'button') { it.label = it.label || 'Run'; it.steps = it.steps || []; }
    if (k === 'toggle') { it.steps = it.steps || []; it.off = it.off || []; it.check = it.check || { type: 'none' }; E.list = 'steps'; }
    return renderEditor();
  }
  const lst = el.closest('[data-elist]');
  if (lst) { E.list = lst.dataset.elist; E.open = new Set(); E.status = ''; return renderEditor(); }
  const col = el.closest('[data-color]');
  if (col) { E.item.color = col.dataset.color; return renderEditor(); }
  const v = el.closest('[data-var]');
  if (v) {
    const k = v.dataset.key, cur = getVal(k);
    let nv = cur.match(/^%[^%]+%/) ? cur.replace(/^%[^%]+%/, v.dataset.var) : (cur ? v.dataset.var + '\\' + cur.replace(/^[\\/]+/, '') : v.dataset.var + '\\');
    setVal(k, nv);
    const input = document.querySelector(`#modal [data-s="${k}"], #modal [data-c="${k.slice(2)}"]`);
    if (input) { input.value = nv; input.focus(); input.setSelectionRange(nv.length, nv.length); }
    if (i >= 0) refreshHead(i);
    const p = document.querySelector(`#modal [data-prev="${k}"]`);
    if (p) updatePreview(p);
    return;
  }
  const br = el.closest('[data-browse]');
  if (br) {
    try {
      const p = br.dataset.browse === 'folder' ? await API().PickFolder() : await API().PickAnyFile();
      if (p) { setVal(br.dataset.key, p); renderEditor(); }
    } catch (err) { toast(String(err), 'bad'); }
    return;
  }
  const pk = el.closest('[data-pick]');
  if (pk) {
    try {
      const f = await API().StoreFile(pk.dataset.pick === 'folder');
      if (f) {
        const s = steps[i];
        s.file = f.ID; s.fileName = f.Name; s.folder = f.Folder;
        if (!f.Folder) delete s.mode;
        renderEditor();
      }
    } catch (err) { toast('Failed to store file: ' + err, 'bad'); }
    return;
  }
  const a = el.closest('[data-eact]');
  if (!a) return;
  switch (a.dataset.eact) {
    case 'cancel': return askClose();
    case 'save': return saveEditor();
    case 'icon': return iconMenu(a, E.item.icon, n => { E.item.icon = n; renderEditor(); });
    case 'noicon': E.item.icon = ''; return renderEditor();
    case 'addStep':
      return showMenu(a, `<div class="steplist">${STEP_TYPES.map(t => `<button data-type="${t.id}">${ic(t.icon)}<div><b>${t.name}</b><span>${t.hint}</span></div></button>`).join('')}</div>`, b => {
        steps.push(newStep(b.dataset.type));
        E.open = new Set([steps.length - 1]);
        renderEditor();
        setTimeout(() => {
          const last = $('#modal .step:last-child');
          if (last) { last.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); const f = last.querySelector('input,textarea'); if (f && b.dataset.type !== 'copy') f.focus(); }
        }, 50);
      }, 'wide steps-menu');
    case 'toggleStep':
      if (el.closest('.st-btns')) return;
      E.open.has(i) ? E.open.delete(i) : E.open.add(i);
      return renderEditor();
    case 'stepUp': case 'stepDown': {
      const j = a.dataset.eact === 'stepUp' ? i - 1 : i + 1;
      [steps[i], steps[j]] = [steps[j], steps[i]];
      const oi = E.open.has(i), oj = E.open.has(j);
      E.open.delete(i); E.open.delete(j);
      if (oi) E.open.add(j); if (oj) E.open.add(i);
      return renderEditor();
    }
    case 'stepDup': steps.splice(i + 1, 0, clone(steps[i])); E.open = new Set([i + 1]); return renderEditor();
    case 'stepDel': steps.splice(i, 1); E.open = new Set([...E.open].filter(x => x !== i).map(x => x > i ? x - 1 : x)); return renderEditor();
    case 'checkNow': {
      const r = await API().CheckOne(E.item.check);
      const out = $('#modal .ck-res');
      if (out) out.innerHTML = !r.ok ? '<span class="faint">No check, it remembers the last state.</span>' : r.on ? '<span class="pill ok">Currently on</span>' : '<span class="pill">Currently off</span>';
      return;
    }
    case 'test': {
      if (!steps.length) { E.status = '✗ Add a step first'; return renderEditor(); }
      if (!(await confirmBoxKeep('Run for real?', 'Test voert de stappen echt uit op deze pc.', 'Run'))) return;
      E.testing = true; E.status = 'Running...';
      renderEditor();
      setBusy(1);
      let err;
      try { err = await API().TestSteps(E.item.title || 'test', steps, !!E.item.admin); } catch (x) { err = String(x); }
      setBusy(-1);
      if (!E) return;
      E.testing = false;
      E.status = err ? '✗ ' + err : '✓ Success';
      return renderEditor();
    }
  }
});

// bevestigen zonder de editor te sluiten (tijdelijk erboven)
function confirmBoxKeep(title, text, ok, no) {
  return new Promise(res => {
    const box = document.createElement('div');
    box.className = 'over';
    box.innerHTML = `<div class="dialog"><h3>${esc(title)}</h3><p>${esc(text)}</p><div class="acts">${no ? `<button class="btn ghost" data-v="x">Cancel</button>` : ''}<button class="btn ghost" data-v="0">${esc(no || 'Cancel')}</button><button class="btn primary" data-v="1">${esc(ok)}</button></div></div>`;
    document.body.append(box);
    const done = v => { box.remove(); document.removeEventListener('keydown', k, true); res(v); };
    const k = e => { if (e.key === 'Escape') { e.stopPropagation(); done(no ? null : false); } if (e.key === 'Enter') { e.preventDefault(); done(true); } };
    document.addEventListener('keydown', k, true);
    box.onclick = e => { const b = e.target.closest('[data-v]'); if (b) done(b.dataset.v === 'x' ? null : b.dataset.v === '1'); else if (e.target === box) done(no ? null : false); };
  });
}

function editorProgress(ev) {
  if (!E) return;
  E.status = `Step ${ev.i + 1} of ${ev.n}: ${ev.label}`;
  const st = $('#modal .ed-status');
  if (st) st.textContent = E.status;
}
