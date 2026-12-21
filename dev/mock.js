// Nep-Go om de app in een gewone browser te bekijken.
(() => {
  const L = {};
  const emit = (n, d) => (L[n] || []).forEach(f => f(d));
  let proj = window.MOCK_EMPTY ? { id: 'x', name: 'Nova', version: '1.0', maker: '', tabs: [{ id: 't0', name: 'Start', icon: 'home', items: [] }] } : {
    id: 'abc', name: 'Fixer', version: '1.0', maker: 'F4ir',
    tabs: [
      { id: 't1', name: 'Minecraft', icon: 'game', desc: 'Snelle fixes voor Minecraft.', items: [
        { id: 'h1', kind: 'text', title: 'Mods', desc: '' },
        { id: 'i1', kind: 'button', title: 'Fix Minecraft', desc: 'Zet de goede options.txt terug.', icon: 'wrench', color: '', label: 'Fix', confirm: true,
          steps: [{ type: 'kill', path: 'javaw.exe' }, { type: 'copy', file: 'f1', fileName: 'options.txt', path: '%APPDATA%\\.minecraft' }, { type: 'msg', text: 'Klaar!' }] },
        { id: 'i2', kind: 'toggle', title: 'Sodium', desc: 'Snellere FPS-mod.', icon: 'zap', color: '#16a34a', steps: [{ type: 'copy', file: 'f2', fileName: 'sodium.jar', path: '%APPDATA%\\.minecraft\\mods' }],
          off: [{ type: 'delete', path: '%APPDATA%\\.minecraft\\mods\\sodium.jar' }], check: { type: 'file', path: '%APPDATA%\\.minecraft\\mods\\sodium.jar' } },
        { id: 'i3', kind: 'button', title: 'Mods-map openen', desc: '', icon: 'folder', color: '#2563eb', label: 'Openen', steps: [{ type: 'open', path: '%APPDATA%\\.minecraft\\mods' }] },
        { id: 'i4', kind: 'button', title: 'Cache leegmaken', desc: 'Gooit de logs en crash-reports weg.', icon: 'trash', color: '#dc2626', label: 'Leegmaken', admin: true, steps: [{ type: 'delete', path: '%APPDATA%\\.minecraft\\logs' }] },
      ] },
      { id: 't2', name: 'Discord', icon: 'chat', items: [] },
      { id: 't3', name: 'Windows', icon: 'desktop', items: [
        { id: 'i5', kind: 'button', title: 'DNS leegmaken', desc: 'Helpt als sites niet laden.', icon: 'wifi', color: '#0891b2', label: 'Uitvoeren', wide: true, steps: [{ type: 'run', shell: 'cmd', text: 'ipconfig /flushdns' }] },
      ] },
    ],
  };
  const vars = { '%APPDATA%': 'C:\\Users\\Alex\\AppData\\Roaming', '%LOCALAPPDATA%': 'C:\\Users\\Alex\\AppData\\Local', '%DESKTOP%': 'C:\\Users\\Alex\\Desktop', '%DOCUMENTS%': 'C:\\Users\\Alex\\Documents',
    '%DOWNLOADS%': 'C:\\Users\\Alex\\Downloads', '%USERPROFILE%': 'C:\\Users\\Alex', '%TEMP%': 'C:\\Users\\Alex\\AppData\\Local\\Temp', '%PROGRAMFILES%': 'C:\\Program Files', '%APPDIR%': 'C:\\Tools' };
  const wait = ms => new Promise(r => setTimeout(r, ms));
  async function run(id, steps) {
    for (let i = 0; i < steps.length; i++) {
      emit('run', { id, i, n: steps.length, label: ({ copy: 'bestand plaatsen', kill: 'programma sluiten', msg: 'melding', delete: 'verwijderen', open: 'openen', run: 'commando' })[steps[i].type] || steps[i].type });
      emit('log', '  stap ' + (i + 1));
      if (steps[i].type === 'msg') emit('toast', steps[i].text);
      await wait(window.MOCK_FAST ? 150 : 700);
    }
    emit('log', '✓ klaar');
    return '';
  }
  window.go = { main: { App: {
    Info: async () => ({ Locked: !!window.MOCK_LOCKED, Admin: false, User: 'Alex', PC: 'DESKTOP-7Q2M4K', Version: '1.0', DataDir: 'C:\\Users\\Alex\\AppData\\Roaming\\Nova', Vars: {} }),
    Project: async () => JSON.parse(JSON.stringify(proj)),
    SaveProject: async p => { proj = JSON.parse(JSON.stringify(p)); window.SAVED = (window.SAVED || 0) + 1; },
    StoreFile: async folder => ({ ID: 'f' + Date.now(), Name: folder ? 'mods' : 'options.txt', Size: folder ? 5242880 : 2048, Folder: folder }),
    FileSize: async id => id === 'kwijt' ? -1 : 2048,
    PickFolder: async () => '%APPDATA%\\.minecraft\\config',
    PickAnyFile: async () => '%DESKTOP%\\test.txt',
    Expand: async p => { for (const k in vars) p = p.split(k).join(vars[k]); return p; },
    RunItem: async (tab, id, which) => { const it = proj.tabs.find(t => t.id === tab).items.find(i => i.id === id); emit('log', '» ' + it.title); return run(id, which === 'off' ? it.off : it.steps); },
    TestSteps: async (title, steps) => { emit('log', '» Test: ' + title); return run('test', steps); },
    States: async () => ({ i2: true }),
    CheckOne: async () => ({ on: true, ok: true }),
    OpenDataDir: async () => { },
    ExportProject: async () => 'C:\\Users\\Alex\\Desktop\\Fixer.nova',
    ImportProject: async () => null,
    NoIntro: async () => !!window.MOCK_NOINTRO,
  } } };
  window.runtime = {
    EventsOn: (n, f) => { (L[n] = L[n] || []).push(f); },
    WindowMinimise() { }, WindowToggleMaximise() { }, Quit() { }, WindowSetTitle() { },
  };
})();
