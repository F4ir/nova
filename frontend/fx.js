// Logo, intro en achtergronden.
'use strict';

const FX = (() => {
  const GLYPHS = {
    A: ['.###.', '#...#', '#####', '#...#', '#...#'], B: ['####.', '#...#', '####.', '#...#', '####.'],
    C: ['.####', '#....', '#....', '#....', '.####'], D: ['####.', '#...#', '#...#', '#...#', '####.'],
    E: ['#####', '#....', '####.', '#....', '#####'], F: ['#####', '#....', '####.', '#....', '#....'],
    G: ['.####', '#....', '#..##', '#...#', '.####'], H: ['#...#', '#...#', '#####', '#...#', '#...#'],
    I: ['###', '.#.', '.#.', '.#.', '###'], J: ['..###', '...#.', '...#.', '#..#.', '.##..'],
    K: ['#...#', '#..#.', '###..', '#..#.', '#...#'], L: ['#....', '#....', '#....', '#....', '#####'],
    M: ['#...#', '##.##', '#.#.#', '#...#', '#...#'], N: ['#...#', '##..#', '#.#.#', '#..##', '#...#'],
    O: ['.###.', '#...#', '#...#', '#...#', '.###.'], P: ['####.', '#...#', '####.', '#....', '#....'],
    Q: ['.###.', '#...#', '#.#.#', '#..#.', '.##.#'], R: ['####.', '#...#', '####.', '#..#.', '#...#'],
    S: ['.####', '#....', '.###.', '....#', '####.'], T: ['#####', '..#..', '..#..', '..#..', '..#..'],
    U: ['#...#', '#...#', '#...#', '#...#', '.###.'], V: ['#...#', '#...#', '#...#', '.#.#.', '..#..'],
    W: ['#...#', '#...#', '#.#.#', '##.##', '#...#'], X: ['#...#', '.#.#.', '..#..', '.#.#.', '#...#'],
    Y: ['#...#', '.#.#.', '..#..', '..#..', '..#..'], Z: ['#####', '...#.', '..#..', '.#...', '#####'],
    0: ['.###.', '#..##', '#.#.#', '##..#', '.###.'], 1: ['.#.', '##.', '.#.', '.#.', '###'],
    2: ['####.', '....#', '.###.', '#....', '#####'], 3: ['####.', '....#', '.###.', '....#', '####.'],
    4: ['#...#', '#...#', '#####', '....#', '....#'], 5: ['#####', '#....', '####.', '....#', '####.'],
    6: ['.###.', '#....', '####.', '#...#', '.###.'], 7: ['#####', '....#', '...#.', '..#..', '..#..'],
    8: ['.###.', '#...#', '.###.', '#...#', '.###.'], 9: ['.###.', '#...#', '.####', '....#', '.###.'],
    ' ': ['..', '..', '..', '..', '..'], '-': ['...', '...', '###', '...', '...'], '.': ['.', '.', '.', '.', '#'],
    '!': ['#', '#', '#', '.', '#'], '?': ['###.', '...#', '.##.', '....', '.#..'], '+': ['...', '.#.', '###', '.#.', '...'],
  };
  const ACC = { 'A\u0301': 'A', 'A\u0300': 'A', 'A\u0308': 'A', 'E\u0301': 'E', 'E\u0300': 'E', 'E\u0308': 'E', 'I\u0308': 'I', 'I\u0301': 'I', 'O\u0301': 'O', 'O\u0308': 'O', 'U\u0308': 'U', 'U\u0301': 'U' };
  let WORD = 'NOVA';
  function setWord(w) {
    w = String(w || '').toUpperCase().split('').map(c => ACC[c] || c).filter(c => GLYPHS[c]).join('').trim();
    WORD = w || 'NOVA';
  }

  function logoCells() {
    const cells = [];
    let x = 0;
    for (const ch of WORD) {
      const g = GLYPHS[ch];
      g.forEach((row, y) => [...row].forEach((c, gx) => { if (c === '#') cells.push([x + gx, y]); }));
      x += g[0].length + 1;
    }
    return { cells, w: x - 1, h: 5 };
  }

  function logoSVG(size = 8, id = 'lg') {
    const { cells, w, h } = logoCells();
    const s = size, gap = Math.max(0.6, s * 0.07);
    const rects = (dx, dy, fill) => cells.map(([x, y]) =>
      `<rect x="${x * s + dx}" y="${y * s + dy}" width="${s - gap}" height="${s - gap}" rx="${s * 0.14}" fill="${fill}"/>`).join('');
    const W = (w + 1) * s + s * 0.4, H = h * s + s * 0.4;
    return `<svg class="pixlogo" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="${id}g" x1="0" x2="1" y1="0" y2="1">
          <stop offset="0" stop-color="#67e8f9"/><stop offset=".55" stop-color="#22d3ee"/><stop offset="1" stop-color="#06b6d4"/>
        </linearGradient>
        <linearGradient id="${id}s" x1="0" x2="1">
          <stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".5" stop-color="#fff" stop-opacity=".75"/><stop offset="1" stop-color="#fff" stop-opacity="0"/>
        </linearGradient>
        <clipPath id="${id}c">${rects(0, 0, '#000')}</clipPath>
      </defs>
      <g opacity=".55">${rects(s * 0.4, s * 0.4, '#0c3040')}</g>
      <g>${rects(0, 0, `url(#${id}g)`)}</g>
      <g clip-path="url(#${id}c)"><g class="shine"><rect x="${-W * 0.45}" y="0" width="${W * 0.3}" height="${H}" fill="url(#${id}s)" transform="skewX(-20)"/></g></g>
    </svg>`;
  }

  // ---------- helpers ----------
  const hash = (x, y, s = 0) => {
    let h = (x * 374761393 + y * 668265263 + s * 2246822519) >>> 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0;
    return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
  };
  const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const RAMP = ' .:-=+*#%@';
  const rampCh = b => b <= 0 ? ' ' : RAMP[Math.min(RAMP.length - 1, Math.floor(b * (RAMP.length - 1)))];
  const mix = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * Math.min(1, Math.max(0, t))));
  const rgba = (c, a = 1) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;
  const CYAN = [34, 211, 238], TEAL = [6, 182, 212], BLUE = [14, 165, 233], WHITE = [232, 244, 248];

  function fit(cv) {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = cv.clientWidth, h = cv.clientHeight;
    if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) {
      cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
    }
    const ctx = cv.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { ctx, w, h };
  }

  // ---------- intro: hexagon grid pulse -> logo assembles ----------
  function intro(cv, done) {
    const T_HEX = 3.2, T_LOGO = 2.0, TOTAL = T_HEX + T_LOGO;
    const start = performance.now();
    let raf, finished = false;
    const { cells, w: lw, h: lh } = logoCells();
    const parts = cells.map(([x, y], i) => ({ x, y, angle: hash(i, 1, 3) * 6.28, dist: 0.3 + hash(i, 2, 3) * 0.7, d: hash(i, 3, 3) }));

    function frame(now) {
      const t = (now - start) / 1000;
      const { ctx, w, h } = fit(cv);
      ctx.fillStyle = '#040a0e';
      ctx.fillRect(0, 0, w, h);

      if (t < T_HEX + 0.5) {
        const fade = 1 - sm(T_HEX - 0.2, T_HEX + 0.5, t);
        const cx = w / 2, cy = h / 2;
        const hexR = 22;
        const dx = hexR * 1.75, dy = hexR * 1.52;
        const cols = Math.ceil(w / dx) + 2, rows = Math.ceil(h / dy) + 2;
        const pulse = t * 320;
        const pulse2 = (t - 0.6) * 280;
        const pulse3 = (t - 1.3) * 240;

        for (let row = -1; row < rows; row++) {
          for (let col = -1; col < cols; col++) {
            const hx = col * dx + (row % 2) * dx * 0.5;
            const hy = row * dy;
            const dist = Math.hypot(hx - cx, hy - cy);

            let brightness = 0;
            const p1 = 1 - Math.abs(dist - pulse) / 80;
            const p2 = 1 - Math.abs(dist - pulse2) / 60;
            const p3 = 1 - Math.abs(dist - pulse3) / 50;
            if (p1 > 0) brightness += p1 * 0.6;
            if (t > 0.6 && p2 > 0) brightness += p2 * 0.4;
            if (t > 1.3 && p3 > 0) brightness += p3 * 0.3;

            const ambient = sm(0.4, 2.0, t) * 0.08 * (1 - dist / Math.max(w, h));
            brightness += ambient;

            if (brightness < 0.02) continue;
            brightness = Math.min(1, brightness) * fade;

            const col2 = mix(TEAL, CYAN, brightness);
            ctx.strokeStyle = rgba(col2, brightness * 0.7);
            ctx.lineWidth = 0.8 + brightness;
            ctx.beginPath();
            for (let i = 0; i < 6; i++) {
              const a = Math.PI / 3 * i - Math.PI / 6;
              const r = hexR * 0.5 * (0.6 + 0.4 * sm(0, 0.3, brightness));
              const px = hx + Math.cos(a) * r;
              const py = hy + Math.sin(a) * r;
              i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py);
            }
            ctx.closePath();
            ctx.stroke();

            if (brightness > 0.5) {
              ctx.fillStyle = rgba(CYAN, (brightness - 0.5) * 0.3);
              ctx.fill();
            }

            if (brightness > 0.7 && hash(col, row, 42) > 0.7) {
              ctx.fillStyle = rgba(WHITE, (brightness - 0.7) * 2);
              ctx.beginPath();
              ctx.arc(hx, hy, 1.5, 0, 6.283);
              ctx.fill();
            }
          }
        }

        // connection lines between bright hexagons near center
        if (t > 1.0 && t < T_HEX) {
          const lineAlpha = sm(1.0, 1.8, t) * sm(T_HEX, T_HEX - 0.8, t) * fade;
          ctx.strokeStyle = rgba(CYAN, lineAlpha * 0.15);
          ctx.lineWidth = 0.5;
          const nd = Math.min(w, h) * 0.3;
          for (let i = 0; i < 20; i++) {
            const a1 = hash(i, 0, 99) * 6.28, r1 = hash(i, 1, 99) * nd;
            const a2 = hash(i, 2, 99) * 6.28, r2 = hash(i, 3, 99) * nd;
            ctx.beginPath();
            ctx.moveTo(cx + Math.cos(a1) * r1, cy + Math.sin(a1) * r1);
            ctx.lineTo(cx + Math.cos(a2) * r2, cy + Math.sin(a2) * r2);
            ctx.stroke();
          }
        }

        // center glow
        const glowR = sm(0, 1.5, t) * Math.min(w, h) * 0.25;
        if (glowR > 2) {
          const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, glowR);
          g.addColorStop(0, rgba(CYAN, 0.12 * fade));
          g.addColorStop(0.5, rgba(TEAL, 0.05 * fade));
          g.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = g;
          ctx.fillRect(cx - glowR, cy - glowR, glowR * 2, glowR * 2);
        }
      }

      // logo assembles from orbiting particles
      const lt = t - T_HEX + 0.3;
      if (lt > 0) {
        const s = Math.min(26, w / (lw + 8));
        const ox = (w - lw * s) / 2, oy = (h - lh * s) / 2 - s;
        const out = sm(T_LOGO - 0.5, T_LOGO, lt);
        for (const p of parts) {
          const k = sm(p.d * 0.3, 0.7 + p.d * 0.3, lt);
          const e = 1 - (1 - k) ** 3;
          const radius = (1 - e) * Math.min(w, h) * 0.5;
          const angle = p.angle + (1 - e) * 4;
          const cx = w / 2, cy = h / 2;
          const fx = cx + Math.cos(angle) * radius;
          const fy = cy + Math.sin(angle) * radius;
          const tx = ox + p.x * s, ty = oy + p.y * s;
          const x = fx + (tx - fx) * e, y = fy + (ty - fy) * e;
          const col = mix([6, 182, 212], [103, 232, 249], p.x / lw);
          ctx.globalAlpha = (0.15 + 0.85 * k) * (1 - out);
          ctx.shadowColor = rgba(col, 0.9); ctx.shadowBlur = 16 * k;
          ctx.fillStyle = rgba(col);
          const r = s * 0.86;
          ctx.beginPath(); ctx.roundRect(x, y, r, r, s * 0.18); ctx.fill();
        }
        ctx.shadowBlur = 0;
        ctx.globalAlpha = 1;
      }

      cv.parentElement.style.opacity = t > TOTAL - 0.35 ? String(1 - sm(TOTAL - 0.35, TOTAL, t)) : '1';
      if (t >= TOTAL) return finish();
      raf = requestAnimationFrame(frame);
    }
    function finish() {
      if (finished) return;
      finished = true;
      cancelAnimationFrame(raf);
      done();
    }
    raf = requestAnimationFrame(frame);
    return finish;
  }

  // ---------- achtergronden ----------
  const MODES = ['schemering', 'regen', 'golven', 'stil'];

  function background(cv) {
    let mode = 'schemering', calm = false, raf, last = 0;
    let stars = [], drops = [], meteors = [], W = 0, H = 0;

    function setup(w, h) {
      W = w; H = h;
      stars = Array.from({ length: Math.round(w * h / 5200) }, (_, i) => ({
        x: hash(i, 1) * w, y: Math.pow(hash(i, 2), 1.6) * h * 0.85, r: 0.4 + hash(i, 3) * 1.1,
        sp: 0.6 + hash(i, 4) * 2.2, ph: hash(i, 5) * 6.28, c: hash(i, 6),
      }));
      const cols = Math.ceil(w / 16);
      drops = Array.from({ length: cols }, (_, i) => ({ y: -hash(i, 9) * h * 1.5, v: 40 + hash(i, 10) * 110, len: 6 + Math.floor(hash(i, 11) * 18), s: i }));
    }

    function draw(now) {
      raf = requestAnimationFrame(draw);
      if (document.hidden) return;
      const fps = calm ? 12 : 30;
      if (now - last < 1000 / fps) return;
      const dt = Math.min(0.1, (now - last) / 1000 || 0.03);
      last = now;
      const t = now / 1000;
      const { ctx, w, h } = fit(cv);
      if (w !== W || h !== H) setup(w, h);
      ctx.clearRect(0, 0, w, h);
      if (mode === 'stil') return;

      if (mode === 'schemering') {
        for (const s of stars) {
          const tw = 0.55 + 0.45 * Math.sin(t * s.sp + s.ph);
          const fadeLow = 1 - sm(h * 0.45, h * 0.85, s.y);
          ctx.fillStyle = rgba(mix([120, 200, 220], WHITE, s.c), (0.25 + 0.6 * tw) * fadeLow);
          ctx.beginPath(); ctx.arc(s.x, s.y, s.r * (0.8 + 0.3 * tw), 0, 6.283); ctx.fill();
        }
        if (!calm && Math.random() < dt * 0.12) meteors.push({ x: Math.random() * w * 0.8 + w * 0.2, y: Math.random() * h * 0.35, life: 0 });
        meteors = meteors.filter(m => (m.life += dt) < 1.1);
        for (const m of meteors) {
          const k = m.life / 1.1, x = m.x - k * 320, y = m.y + k * 140;
          const g = ctx.createLinearGradient(x, y, x + 120, y - 52);
          g.addColorStop(0, `rgba(200,245,255,${0.9 * (1 - k)})`); g.addColorStop(1, 'rgba(200,245,255,0)');
          ctx.strokeStyle = g; ctx.lineWidth = 1.6;
          ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 120, y - 52); ctx.stroke();
        }
        const cw = 11, ch = 16;
        ctx.font = `600 13px "Cascadia Code", Consolas, monospace`;
        ctx.textBaseline = 'top';
        const y0 = Math.floor(h * 0.6 / ch);
        for (let y = y0; y < Math.ceil(h / ch); y++) {
          const depth = (y - y0) / (h / ch - y0);
          for (let x = 0; x < Math.ceil(w / cw); x++) {
            const fx = x * 0.045 + t * (0.05 + depth * 0.08), fy = y * 0.16;
            let v = Math.sin(fx * 1.7 + Math.sin(fy * 1.3 + t * 0.07) * 1.4) + Math.sin(fx * 0.9 - fy * 0.8) * 0.8 + Math.sin(fx * 3.1 + fy * 2.2) * 0.35;
            v = (v + 2.15) / 4.3 * (0.35 + 0.75 * depth);
            if (v < 0.42) continue;
            const b = (v - 0.42) / 0.58;
            ctx.fillStyle = rgba(mix([10, 80, 100], [34, 211, 238], depth * 0.8 + b * 0.3), 0.08 + 0.32 * b);
            ctx.fillText(rampCh(Math.min(1, b * 0.9 + 0.1)), x * cw, y * ch);
          }
        }
      } else if (mode === 'regen') {
        ctx.font = `600 14px "Cascadia Code", Consolas, monospace`;
        ctx.textBaseline = 'top';
        const CH = '01<>/\\|=+*{}[]#$%&?!:;NOVA';
        for (const d of drops) {
          d.y += d.v * dt;
          if (d.y - d.len * 16 > h) { d.y = -Math.random() * h * 0.6; d.v = 40 + Math.random() * 110; }
          const x = d.s * 16;
          for (let j = 0; j < d.len; j++) {
            const y = Math.floor(d.y / 16) * 16 - j * 16;
            if (y < -16 || y > h) continue;
            const f = 1 - j / d.len;
            const c = j === 0 ? WHITE : mix([8, 50, 70], TEAL, f);
            ctx.fillStyle = rgba(c, j === 0 ? 0.85 : 0.12 + 0.45 * f);
            ctx.fillText(CH[Math.floor(hash(d.s, y / 16, j === 0 ? Math.floor(t * 8) : 3) * CH.length)], x, y);
          }
        }
      } else if (mode === 'golven') {
        const cw = 11, ch = 16;
        ctx.font = `600 13px "Cascadia Code", Consolas, monospace`;
        ctx.textBaseline = 'top';
        for (let y = 0; y < Math.ceil(h / ch); y++) for (let x = 0; x < Math.ceil(w / cw); x++) {
          const fx = x, fy = y * 1.45;
          let v = Math.sin(fx * 0.06 + t * 0.8) + Math.sin(fy * 0.09 - t * 0.6) + Math.sin((fx + fy) * 0.04 + t * 0.45);
          v = (v + 3) / 6;
          if (v < 0.5) continue;
          const b = (v - 0.5) / 0.5;
          ctx.fillStyle = rgba(mix([8, 60, 90], CYAN, b), 0.06 + 0.32 * b);
          ctx.fillText(rampCh(b * 0.85 + 0.1), x * cw, y * ch);
        }
      }
    }
    raf = requestAnimationFrame(draw);
    return {
      set(m) { mode = MODES.includes(m) ? m : 'schemering'; },
      calm(v) { calm = v; },
    };
  }

  return { logoSVG, intro, background, MODES, setWord };
})();
