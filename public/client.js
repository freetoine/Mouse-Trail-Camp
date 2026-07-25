/* Le Camp des Curseurs — logique client */
(() => {
  const svg = document.getElementById('map');
  const cursorLayer = document.getElementById('cursor-layer');
  const fxLayer = document.getElementById('fx-layer');
  const onlineEl = document.getElementById('online');
  const hintEl = document.getElementById('hint');

  const SVG_NS = 'http://www.w3.org/2000/svg';
  const ARROW = 'M0 0 L0 26 L5.8 20.3 L9.8 29 L13.8 27.2 L9.8 18.5 L18 18.5 Z';
  const WORLD = { w: 2400, h: 1600 };

  // ---------- Préférences ----------
  let myColor = localStorage.getItem('cp-color') || '#ff5533';
  let myName = localStorage.getItem('cp-name') || '';
  let myHat = localStorage.getItem('cp-hat') || '';
  let myGlasses = localStorage.getItem('cp-glasses') || '';
  // Collection de coquillages (monnaie de la boutique)
  const myShells = new Set(JSON.parse(localStorage.getItem('cp-shells') || '[]'));
  let shellsSpent = +localStorage.getItem('cp-shells-spent') || 0;
  const owned = JSON.parse(localStorage.getItem('cp-owned') || '{}');
  if (myHat) owned[myHat] = true;      // les accessoires deja equipes restent acquis
  if (myGlasses) owned[myGlasses] = true;
  localStorage.setItem('cp-owned', JSON.stringify(owned));
  const shellBalance = () => myShells.size - shellsSpent;

  // ---------- Caméra fluide (interpolation + zoom molette) ----------
  const cam = { x: 0, y: 0 };          // position affichée (lissée)
  const camT = { x: 0, y: 0 };         // position cible
  let vw = 1000, vh = 640;             // zoom affiché (lissé)
  let vwT = 1000;                      // zoom cible

  const viewH = (w) => (innerWidth ? w * innerHeight / innerWidth : w * 0.64);
  function clampTarget() {
    if (!innerWidth || !innerHeight) return;
    vwT = Math.max(720, Math.min(1500, vwT));
    if (viewH(vwT) > WORLD.h) vwT = WORLD.h * innerWidth / innerHeight;
    if (vwT > WORLD.w) vwT = WORLD.w;
    camT.x = Math.max(0, Math.min(WORLD.w - vwT, camT.x));
    camT.y = Math.max(0, Math.min(WORLD.h - viewH(vwT), camT.y));
  }
  function applyView() {
    svg.setAttribute('viewBox', `${cam.x.toFixed(1)} ${cam.y.toFixed(1)} ${vw.toFixed(1)} ${vh.toFixed(1)}`);
  }
  function stepCamera() {
    vw += (vwT - vw) * 0.14;
    vh = viewH(vw);
    cam.x += (camT.x - cam.x) * 0.16;
    cam.y += (camT.y - cam.y) * 0.16;
    applyView();
  }
  camT.x = cam.x = (WORLD.w - vw) / 2;
  camT.y = cam.y = (WORLD.h - viewH(vw)) / 2;
  vh = viewH(vw);
  applyView();
  window.addEventListener('resize', () => { clampTarget(); });

  // Zoom léger à la molette, centré sur le curseur
  window.addEventListener('wheel', (e) => {
    if (e.target.closest && (e.target.closest('#settings-panel') || e.target.closest('#shop-panel'))) return;
    e.preventDefault();
    const w = toWorld(e.clientX, e.clientY);
    vwT *= e.deltaY > 0 ? 1.13 : 0.885;
    clampTarget();
    camT.x = w.x - (e.clientX / innerWidth) * vwT;
    camT.y = w.y - (e.clientY / innerHeight) * viewH(vwT);
    clampTarget();
  }, { passive: false });

  // ---------- Engrenage (fidèle à l'image : 10 dents arrondies) ----------
  (() => {
    const teeth = 10, ro = 58, ri = 40, half = 9.5, gap = 14.5;
    let d = '';
    const pt = (r, deg) => {
      const rad = (deg - 90) * Math.PI / 180;
      return `${(r * Math.cos(rad)).toFixed(1)} ${(r * Math.sin(rad)).toFixed(1)}`;
    };
    for (let i = 0; i < teeth; i++) {
      const a = i * (360 / teeth);
      d += (i === 0 ? 'M' : 'L') + pt(ri, a - gap) + ' ';
      d += 'L' + pt(ro, a - half) + ' L' + pt(ro, a + half) + ' L' + pt(ri, a + gap) + ' ';
    }
    d += 'Z';
    const shadow = document.getElementById('gear-shadow');
    shadow.setAttribute('d', d);
    shadow.setAttribute('fill', '#55524a');
    const main = document.getElementById('gear-main');
    main.setAttribute('d', d);
    main.setAttribute('fill', '#c9c5bb');
    main.setAttribute('stroke', '#3b3b3b');
    main.setAttribute('stroke-width', '6');
    main.setAttribute('stroke-linejoin', 'round');
  })();

  // ---------- Mâts à drapeau détaillés ----------
  document.querySelectorAll('.flagpole').forEach((g) => {
    g.innerHTML = `
      <ellipse cx="0" cy="8" rx="30" ry="9" fill="#2c4a1e" opacity="0.35"/>
      <path d="M-20 6 Q-22 -6 -10 -4 L10 -4 Q22 -6 20 6 Q0 14 -20 6 Z" fill="#b8b2a6" stroke="#6e675c" stroke-width="3.5"/>
      <rect x="-3.5" y="-108" width="7" height="106" rx="3.5" fill="#8a5730" stroke="#4a3020" stroke-width="3"/>
      <circle cx="0" cy="-111" r="6" fill="#f2b632" stroke="#9a6a12" stroke-width="3"/>
      <path class="flag-rope" d="M6 -100 Q10 -60 6 -20" stroke="#e8dcc0" stroke-width="2.5" fill="none"/>
      <g class="flag-cloth-wrap">
        <path class="flag-cloth" d="M5 -102 L58 -94 L48 -80 L58 -66 L5 -58 Z"
              fill="#b0aa9e" stroke="#4a3020" stroke-width="3.5" stroke-linejoin="round"/>
      </g>`;
  });

  // ---------- Décor généré (déterministe : identique pour tous) ----------
  (() => {
    let seed = 42;
    const rand = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
    const layer = document.getElementById('decor-layer');
    const ZONES = [
      [120, 440, 130, 130], [140, 960, 180, 190], [60, 1120, 120, 180],
      [560, 200, 300, 110], [560, 500, 280, 120], [1080, 210, 200, 110],
      [1620, 490, 240, 160], [640, 880, 300, 160], [1370, 690, 150, 100],
      [1370, 1060, 130, 90], [1140, 1270, 150, 90], [2210, 100, 170, 280]
    ];
    const KINDS = ['#d-tuft', '#d-tuft', '#d-tick', '#d-flower', '#d-tulip', '#d-tick', '#d-heart', '#d-tuft'];
    for (const [zx, zy, zw, zh] of ZONES) {
      const n = Math.round((zw * zh) / 6200);
      for (let i = 0; i < n; i++) {
        const u = document.createElementNS(SVG_NS, 'use');
        u.setAttribute('href', KINDS[Math.floor(rand() * KINDS.length)]);
        u.setAttribute('x', Math.round(zx + rand() * zw));
        u.setAttribute('y', Math.round(zy + rand() * zh));
        layer.appendChild(u);
      }
    }
  })();

  // ---------- Lampes de la grotte (trous du masque) ----------
  const caveHoles = [];
  (() => {
    const holder = document.getElementById('cave-holes');
    for (let i = 0; i < 16; i++) {
      const c = document.createElementNS(SVG_NS, 'circle');
      c.setAttribute('r', '78');
      c.setAttribute('cx', '-999');
      c.setAttribute('cy', '-999');
      c.setAttribute('fill', 'url(#grad-lamp)');
      holder.appendChild(c);
      caveHoles.push(c);
    }
  })();
  const CAVE = { cx: 270, cy: 760, rx: 170, ry: 115 };
  function inCave(x, y) {
    const dx = (x - CAVE.cx) / CAVE.rx, dy = (y - CAVE.cy) / CAVE.ry;
    return dx * dx + dy * dy < 1;
  }

  // ---------- Conversion écran -> monde ----------
  function toWorld(clientX, clientY) {
    const m = svg.getScreenCTM();
    if (!m) return { x: 0, y: 0 };
    const w = new DOMPoint(clientX, clientY).matrixTransform(m.inverse());
    return { x: Math.round(w.x), y: Math.round(w.y) };
  }

  // ---------- Accessoires de curseur (boutique) ----------
  const HATS = {
    cap: `<path d="M-9 3 Q-9 -9 0 -9 Q9 -9 9 3 Z" fill="#e0483c" stroke="#a83228" stroke-width="2.5"/>
          <path d="M7 1 L17 4 L7 6.5 Z" fill="#a83228"/>`,
    party: `<path d="M-8 4 L0 -14 L8 4 Z" fill="#c85cd6" stroke="#9440a8" stroke-width="2.5" stroke-linejoin="round"/>
            <path d="M-5 -2 L6 -6" stroke="#f7d354" stroke-width="2"/>
            <circle cx="0" cy="-14" r="3" fill="#f7d354"/>`,
    crown: `<path d="M-8 4 L-8 -6 L-4 -1 L0 -9 L4 -1 L8 -6 L8 4 Z" fill="#f2b632" stroke="#c78d1e" stroke-width="2" stroke-linejoin="round"/>
            <circle cx="0" cy="1" r="1.8" fill="#e0483c"/>`
  };
  const GLASSES = {
    sun: `<circle cx="-5" cy="0" r="4.5" fill="#3b3b3b" stroke="#1e1e1e" stroke-width="2"/>
          <circle cx="5" cy="0" r="4.5" fill="#3b3b3b" stroke="#1e1e1e" stroke-width="2"/>
          <line x1="-1" y1="-1" x2="1" y2="-1" stroke="#1e1e1e" stroke-width="2"/>`,
    star: `<path d="M-5 -5 l1.6 3.2 3.5 0.5 -2.5 2.5 0.6 3.5 -3.2 -1.7 -3.2 1.7 0.6 -3.5 -2.5 -2.5 3.5 -0.5 Z" fill="#f2b632" stroke="#c78d1e" stroke-width="1.6"/>
          <path d="M5 -5 l1.6 3.2 3.5 0.5 -2.5 2.5 0.6 3.5 -3.2 -1.7 -3.2 1.7 0.6 -3.5 -2.5 -2.5 3.5 -0.5 Z" fill="#f2b632" stroke="#c78d1e" stroke-width="1.6"/>`
  };
  function setCursorAcc(el, hat, glasses) {
    const acc = el.querySelector('.acc');
    acc.innerHTML =
      (GLASSES[glasses] ? `<g transform="translate(5,10) rotate(-32)">${GLASSES[glasses]}</g>` : '') +
      (HATS[hat] ? `<g transform="translate(1,-4) rotate(-32)">${HATS[hat]}</g>` : '');
  }

  // ---------- Curseurs ----------
  function makeCursorEl(color, name, isMe) {
    const g = document.createElementNS(SVG_NS, 'g');
    g.setAttribute('class', 'cursor' + (isMe ? ' me' : ' remote'));
    // ombre portee douce sous la fleche
    const shadow = document.createElementNS(SVG_NS, 'ellipse');
    shadow.setAttribute('cx', '10');
    shadow.setAttribute('cy', '31');
    shadow.setAttribute('rx', '10');
    shadow.setAttribute('ry', '3.5');
    shadow.setAttribute('fill', '#2f6b28');
    shadow.setAttribute('opacity', '0.22');
    // fleche + accessoires dans un groupe interne (pour le rebond au clic)
    const inner = document.createElementNS(SVG_NS, 'g');
    inner.setAttribute('class', 'cur-inner');
    const path = document.createElementNS(SVG_NS, 'path');
    path.setAttribute('d', ARROW);
    path.setAttribute('fill', color);
    path.setAttribute('stroke', '#fff');
    path.setAttribute('stroke-width', '2.5');
    path.setAttribute('stroke-linejoin', 'round');
    const acc = document.createElementNS(SVG_NS, 'g');
    acc.setAttribute('class', 'acc');
    inner.appendChild(path);
    inner.appendChild(acc);
    const label = document.createElementNS(SVG_NS, 'text');
    label.setAttribute('x', '21');
    label.setAttribute('y', '38');
    label.setAttribute('fill', color);
    label.textContent = name || '';
    g.appendChild(shadow);
    g.appendChild(inner);
    g.appendChild(label);
    cursorLayer.appendChild(g);
    return g;
  }

  const me = { x: -100, y: -100, el: makeCursorEl(myColor, myName, true) };
  setCursorAcc(me.el, myHat, myGlasses);
  const remotes = new Map();

  function setCursorColor(el, color) {
    el.querySelector('path').setAttribute('fill', color);
    el.querySelector('text').setAttribute('fill', color);
  }

  function updateOnline() {
    const n = remotes.size + 1;
    onlineEl.textContent = n + (n > 1 ? ' campeurs' : ' campeur');
  }

  // ---------- Réseau ----------
  let ws = null, myId = null;
  let lastSent = { x: -1, y: -1, at: 0 };

  function wsSend(msg) {
    if (ws && ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(msg));
  }
  function sendHello() {
    wsSend({ t: 'hello', color: myColor, name: myName, hat: myHat, glasses: myGlasses });
  }

  function connect() {
    try {
      const proto = location.protocol === 'https:' ? 'wss:' : 'ws:';
      ws = new WebSocket(`${proto}//${location.host}`);
    } catch {
      ws = null;
      setTimeout(connect, 3000);
      return;
    }
    ws.onopen = () => sendHello();
    ws.onmessage = (e) => {
      let msg;
      try { msg = JSON.parse(e.data); } catch { return; }
      switch (msg.t) {
        case 'welcome':
          myId = msg.id;
          applyWorld(msg.world);
          for (const p of msg.players) addRemote(p);
          updateOnline();
          break;
        case 'move': {
          const r = remotes.get(msg.id);
          if (r) { r.tx = msg.x; r.ty = msg.y; }
          else addRemote({ id: msg.id, x: msg.x, y: msg.y, color: '#999', name: '' });
          break;
        }
        case 'meta': {
          let r = remotes.get(msg.id);
          if (!r) r = addRemote({ id: msg.id, x: -100, y: -100, color: msg.color, name: msg.name });
          r.color = msg.color;
          setCursorColor(r.el, msg.color);
          setCursorAcc(r.el, msg.hat, msg.glasses);
          r.el.querySelector('text').textContent = msg.name || '';
          break;
        }
        case 'leave': {
          const r = remotes.get(msg.id);
          if (r) { r.el.remove(); remotes.delete(msg.id); updateOnline(); }
          break;
        }
        case 'evt':
          handleRemoteEvent(msg);
          break;
      }
    };
    ws.onclose = () => {
      for (const r of remotes.values()) r.el.remove();
      remotes.clear();
      updateOnline();
      setTimeout(connect, 2000);
    };
    ws.onerror = () => { try { ws.close(); } catch {} };
  }

  function addRemote(p) {
    const r = {
      el: makeCursorEl(p.color, p.name, false),
      x: p.x, y: p.y, tx: p.x, ty: p.y,
      color: p.color, name: p.name,
      lastRipple: 0
    };
    setCursorAcc(r.el, p.hat, p.glasses);
    remotes.set(p.id, r);
    updateOnline();
    return r;
  }

  connect();

  // ---------- Souris + défilement aux bords + clavier ----------
  const pointer = { x: innerWidth / 2, y: innerHeight / 2, inside: false };
  const keys = new Set();

  window.addEventListener('pointermove', (e) => {
    pointer.x = e.clientX; pointer.y = e.clientY; pointer.inside = true;
  });
  document.addEventListener('mouseleave', () => { pointer.inside = false; });
  window.addEventListener('keydown', (e) => {
    if (e.target.tagName === 'INPUT') return;
    keys.add(e.key.toLowerCase());
  });
  window.addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));
  window.addEventListener('blur', () => keys.clear());

  const panel = document.getElementById('settings-panel');
  const btn = document.getElementById('settings-btn');

  function overUi() {
    const shopP = document.getElementById('shop-panel');
    for (const el of [panel.classList.contains('hidden') ? null : panel, btn,
                      document.getElementById('music-btn'),
                      shopP.classList.contains('hidden') ? null : shopP]) {
      if (!el) continue;
      const r = el.getBoundingClientRect();
      if (pointer.x >= r.left - 8 && pointer.x <= r.right + 8 &&
          pointer.y >= r.top - 8 && pointer.y <= r.bottom + 8) return true;
    }
    return false;
  }

  let hintShown = true;
  function panCamera() {
    const MARGIN = 70, MAX_SPEED = 13;
    let dx = 0, dy = 0;
    if (pointer.inside && !overUi()) {
      if (pointer.x < MARGIN) dx = -MAX_SPEED * (1 - pointer.x / MARGIN);
      else if (pointer.x > innerWidth - MARGIN) dx = MAX_SPEED * (1 - (innerWidth - pointer.x) / MARGIN);
      if (pointer.y < MARGIN) dy = -MAX_SPEED * (1 - pointer.y / MARGIN);
      else if (pointer.y > innerHeight - MARGIN) dy = MAX_SPEED * (1 - (innerHeight - pointer.y) / MARGIN);
    }
    const K = 10;
    if (keys.has('arrowleft') || keys.has('q')) dx -= K;
    if (keys.has('arrowright') || keys.has('d')) dx += K;
    if (keys.has('arrowup') || keys.has('z')) dy -= K;
    if (keys.has('arrowdown') || keys.has('s')) dy += K;
    if (dx || dy) {
      camT.x += dx; camT.y += dy;
      clampTarget();
      if (hintShown) { hintShown = false; hintEl.classList.add('fade'); }
    }
  }

  // ---------- Sons (WebAudio) ----------
  let audioCtx = null;
  function beep(freq, dur, type = 'sine', vol = 0.15, slideTo = null) {
    try {
      audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
      const o = audioCtx.createOscillator();
      const g = audioCtx.createGain();
      o.type = type;
      o.frequency.setValueAtTime(freq, audioCtx.currentTime);
      if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, audioCtx.currentTime + dur);
      g.gain.setValueAtTime(vol, audioCtx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + dur);
      o.connect(g).connect(audioCtx.destination);
      o.start();
      o.stop(audioCtx.currentTime + dur);
    } catch { /* audio indisponible */ }
  }
  const sfx = {
    ding: () => { beep(880, 0.8); beep(1318, 0.6, 'sine', 0.08); },
    boom: () => beep(85, 0.5, 'sawtooth', 0.25, 40),
    pop: () => beep(500, 0.12, 'triangle', 0.2, 60),
    creak: () => beep(160, 0.4, 'square', 0.05, 320),
    crackle: () => beep(120, 0.25, 'sawtooth', 0.08, 60),
    chime: () => beep(660, 0.3, 'sine', 0.12, 990),
    plouf: () => beep(420, 0.3, 'sine', 0.15, 90),
    toc: () => beep(220, 0.09, 'triangle', 0.18),
    quack: () => beep(260, 0.18, 'square', 0.12, 140),
    whee: () => beep(400, 0.55, 'sine', 0.13, 900),
    boing: () => beep(300, 0.25, 'triangle', 0.18, 90),
    sparkle: () => beep(1100, 0.25, 'sine', 0.1, 1600),
    screech: () => beep(900, 0.2, 'sawtooth', 0.07, 1500),
    plop: () => beep(340, 0.12, 'sine', 0.15, 180),
    click: () => beep(700, 0.08, 'sine', 0.1),
    shell: () => { beep(780, 0.15, 'sine', 0.14); setTimeout(() => beep(1170, 0.25, 'sine', 0.12), 110); },
    buy: () => { beep(660, 0.12, 'sine', 0.15); setTimeout(() => beep(990, 0.22, 'sine', 0.14), 120); },
    deny: () => beep(140, 0.28, 'square', 0.1, 90)
  };

  // ---------- Éléments interactifs ----------
  const campfireEl = document.getElementById('campfire');
  const fireFlames = document.getElementById('fire-flames');
  const fireGlow = document.getElementById('fire-glow');
  const chestEl = document.getElementById('chest');
  const crystalEl = document.getElementById('crystal');
  const bellEl = document.getElementById('bell');
  const duckEl = document.getElementById('duck');
  const seesawEl = document.getElementById('seesaw');
  const batEl = document.getElementById('bat');
  let fireLevel = 0;
  let chestOpen = false;
  let crystalOn = false;
  let seesawSide = 1;

  function retrigger(el, cls, dur) {
    el.classList.remove(cls);
    void el.getBoundingClientRect();
    el.classList.add(cls);
    setTimeout(() => el.classList.remove(cls), dur);
  }

  function applyFire(level) {
    fireLevel = level;
    fireFlames.setAttribute('class', level > 0 ? `f${level}` : '');
    fireFlames.style.opacity = level > 0 ? 1 : 0;
    fireGlow.classList.toggle('lit', level > 0);
    fireGlow.style.opacity = level > 0 ? 0.4 + level * 0.18 : 0;
  }
  function applyChest(open) {
    chestOpen = open;
    chestEl.classList.toggle('open', open);
  }
  function applyCrystal(on) {
    crystalOn = on;
    crystalEl.classList.toggle('on', on);
  }
  function applyFlag(cid, color) {
    const f = document.querySelector(`.flagpole[data-cid="${cid}"] .flag-cloth`);
    if (f) f.setAttribute('fill', color);
  }
  function applySeesaw(side) {
    seesawSide = side;
    seesawEl.classList.toggle('left', side === -1);
  }
  function ringBell() { retrigger(bellEl, 'ringing', 900); sfx.ding(); }
  function quackDuck() { retrigger(duckEl, 'quack', 800); sfx.quack(); }

  function applyWorld(world) {
    applyCrystal(!!world.crystal);
    applyChest(!!world.chest);
    applyFire(world.fire || 0);
    for (const [cid, color] of Object.entries(world.flags || {})) applyFlag(cid, color);
  }

  // ---------- Particules ----------
  function particle(x, y, opts) {
    const { text = null, r = 4, fill = '#fff', vx = 0, vy = -40, dur = 1000, grav = 0,
            fontSize = 26, ring = false, rTo = 0, stroke = '#c8ecfa' } = opts || {};
    let el;
    if (text) {
      el = document.createElementNS(SVG_NS, 'text');
      el.textContent = text;
      el.setAttribute('font-size', fontSize);
      el.setAttribute('text-anchor', 'middle');
      if (opts && opts.fill) el.setAttribute('fill', opts.fill);
    } else {
      el = document.createElementNS(SVG_NS, 'circle');
      el.setAttribute('r', r);
      if (ring) {
        el.setAttribute('fill', 'none');
        el.setAttribute('stroke', stroke);
        el.setAttribute('stroke-width', '3.5');
      } else {
        el.setAttribute('fill', fill);
      }
    }
    fxLayer.appendChild(el);
    const t0 = performance.now();
    (function anim(now) {
      const k = Math.min(1, (now - t0) / dur);
      const px = x + vx * k;
      const py = y + vy * k + grav * k * k;
      if (text) { el.setAttribute('x', px); el.setAttribute('y', py); }
      else {
        el.setAttribute('cx', px); el.setAttribute('cy', py);
        if (rTo) el.setAttribute('r', r + (rTo - r) * k);
      }
      el.setAttribute('opacity', 1 - k);
      if (k < 1) requestAnimationFrame(anim);
      else el.remove();
    })(t0);
  }

  // Étincelles du feu de camp
  let lastSpark = 0;
  function spawnFireSparks(now) {
    if (fireLevel <= 0) return;
    const interval = 420 - fireLevel * 100;
    if (now - lastSpark < interval) return;
    lastSpark = now;
    particle(1700 + (Math.random() * 30 - 15), 580, {
      r: 2.5 + Math.random() * 2,
      fill: Math.random() < 0.5 ? '#ffd23e' : '#f7941d',
      vx: Math.random() * 24 - 12,
      vy: -(40 + Math.random() * 40 + fireLevel * 12),
      dur: 900 + Math.random() * 500
    });
  }

  // ---------- Toboggans : une bille glisse au survol ----------
  const SLIDE_PATHS = {
    big: document.getElementById('slide-path-big'),
    small: document.getElementById('slide-path-small')
  };
  // Le toboggan CAPTURE ton curseur : il glisse le long de la pente sous tes yeux,
  // puis revient en douceur vers ta souris. Les autres joueurs te voient glisser.
  const slideCooldown = { big: 0, small: 0 };
  const ride = { active: false, path: null, len: 0, t0: 0, dur: 0, backAt: 0, fromX: 0, fromY: 0 };
  function startRide(id) {
    const pathEl = SLIDE_PATHS[id];
    if (!pathEl || ride.active) return;
    const now = performance.now();
    if (now - slideCooldown[id] < 1500) return;
    const start = pathEl.getPointAtLength(0);
    if (Math.hypot(me.x - start.x, me.y - start.y) > 75) return; // il faut etre en HAUT
    slideCooldown[id] = now;
    ride.active = true;
    ride.path = pathEl;
    ride.len = pathEl.getTotalLength();
    ride.t0 = now;
    ride.dur = 550 + ride.len * 2.4;
    ride.backAt = 0;
    sfx.whee();
  }
  document.getElementById('slide-big').addEventListener('pointermove', () => startRide('big'));
  document.getElementById('slide-small').addEventListener('pointermove', () => startRide('small'));

  // ---------- Piscine : nage + ballon ----------
  const POOL = { x1: 2055, y1: 705, x2: 2250, y2: 872 };
  const inPool = (x, y) => x > POOL.x1 && x < POOL.x2 && y > POOL.y1 && y < POOL.y2;
  let myLastRipple = 0;
  function swimRipple(x, y) {
    particle(x, y, { ring: true, r: 6, rTo: 26, vy: 0, dur: 850 });
  }

  // Ballons poussables : plage (piscine) et foot (terrain)
  const BALLS = {
    beach: {
      el: document.getElementById('beachball'),
      x: 2140, y: 800, vx: 0, vy: 0, rot: 0, r: 24, kick: 9,
      bounds: POOL, onKick: (b) => { sfx.plop(); swimRipple(b.x, b.y); }
    },
    soccer: {
      el: document.getElementById('soccerball'),
      x: 1590, y: 1465, vx: 0, vy: 0, rot: 0, r: 18, kick: 12,
      bounds: { x1: 1394, y1: 1382, x2: 1786, y2: 1548 }, onKick: () => sfx.toc()
    }
  };
  function stepBalls() {
    for (const b of Object.values(BALLS)) {
      b.x += b.vx; b.y += b.vy;
      b.rot += Math.hypot(b.vx, b.vy) * 2.4;
      b.vx *= 0.985; b.vy *= 0.985;
      const { x1, y1, x2, y2 } = b.bounds;
      if (b.x < x1 + b.r) { b.x = x1 + b.r; b.vx = Math.abs(b.vx) * 0.75; }
      if (b.x > x2 - b.r) { b.x = x2 - b.r; b.vx = -Math.abs(b.vx) * 0.75; }
      if (b.y < y1 + b.r) { b.y = y1 + b.r; b.vy = Math.abs(b.vy) * 0.75; }
      if (b.y > y2 - b.r) { b.y = y2 - b.r; b.vy = -Math.abs(b.vy) * 0.75; }
      b.el.setAttribute('transform', `translate(${b.x.toFixed(1)} ${b.y.toFixed(1)}) rotate(${b.rot.toFixed(1)})`);
    }
  }
  for (const [which, b] of Object.entries(BALLS)) {
    b.el.addEventListener('pointerdown', () => {
      const dx = b.x - me.x, dy = b.y - me.y;
      const d = Math.hypot(dx, dy) || 1;
      b.vx = (dx / d) * b.kick;
      b.vy = (dy / d) * b.kick;
      b.onKick(b);
      wsSend({ t: 'evt', name: 'ball', which, x: b.x, y: b.y, vx: b.vx, vy: b.vy });
    });
  }

  // ---------- Fontaine, DJ, plongeoir ----------
  const fountainEl = document.getElementById('fountain');
  function spurtFountain() {
    sfx.plouf();
    retrigger(fountainEl, 'spurt', 900);
    for (let i = 0; i < 7; i++) {
      particle(850 + Math.random() * 20 - 10, 990, {
        r: 3, fill: '#c8ecfa',
        vx: Math.random() * 60 - 30, vy: -(40 + Math.random() * 50), grav: 80,
        dur: 800
      });
    }
  }
  const djEl = document.getElementById('dj');
  let djUntil = 0;
  function djParty() {
    djEl.classList.add('party');
    djUntil = performance.now() + 4200;
    setTimeout(() => { if (performance.now() >= djUntil) djEl.classList.remove('party'); }, 4300);
    const NOTES = [392, 494, 587, 494, 659, 587, 494, 392];
    NOTES.forEach((f, i) => setTimeout(() => beep(f, 0.22, 'square', 0.09), i * 380));
    for (let i = 0; i < 10; i++) {
      setTimeout(() => particle(1510 + Math.random() * 220 - 110, 1090, {
        text: Math.random() < 0.5 ? '🎵' : '🎶',
        vx: Math.random() * 40 - 20, vy: -(50 + Math.random() * 30), dur: 1600
      }), i * 320);
    }
  }
  function diveSplash() {
    sfx.plouf();
    particle(2140, 860, { ring: true, r: 8, rTo: 44, vy: 0, dur: 900 });
    for (let i = 0; i < 10; i++) {
      particle(2140, 862, {
        r: 3.5, fill: '#c8ecfa',
        vx: Math.random() * 90 - 45, vy: -(35 + Math.random() * 55), grav: 90,
        dur: 750
      });
    }
  }
  // Arrosoir : arrose le potager, les plants frétillent
  function waterGarden() {
    sfx.plouf();
    for (let i = 0; i < 9; i++) {
      particle(800 + Math.random() * 30 - 60, 275, {
        r: 3, fill: '#7fdcff',
        vx: -(30 + Math.random() * 50), vy: -(10 + Math.random() * 30), grav: 90,
        dur: 750
      });
    }
    setTimeout(() => {
      for (let i = 0; i < 4; i++) {
        particle(650 + Math.random() * 200 - 100, 230, { text: '✨', fontSize: 16, vy: -30, dur: 900 });
      }
    }, 500);
  }
  document.getElementById('watering').addEventListener('pointerdown', () => {
    waterGarden();
    wsSend({ t: 'evt', name: 'water' });
  });

  fountainEl.addEventListener('pointerdown', () => {
    spurtFountain();
    wsSend({ t: 'evt', name: 'fountain' });
  });
  djEl.addEventListener('pointerdown', () => {
    djParty();
    wsSend({ t: 'evt', name: 'dj' });
  });
  document.getElementById('diving').addEventListener('pointerdown', () => {
    diveSplash();
    wsSend({ t: 'evt', name: 'dive' });
  });

  // ---------- Grotte : lumière, gemmes, chauve-souris ----------
  const gemCooldown = [0, 0, 0];
  const GEM_POS = [{ x: 195, y: 760 }, { x: 320, y: 720 }, { x: 270, y: 830 }];
  const GEM_COLORS = ['#e86ec2', '#67c153', '#5fc8ee'];
  function sparkleGem(i) {
    sfx.sparkle();
    const g = GEM_POS[i] || GEM_POS[0];
    for (let j = 0; j < 6; j++) {
      particle(g.x, g.y - 6, {
        text: '✦', fontSize: 13 + Math.random() * 8,
        vx: Math.random() * 70 - 35, vy: -(20 + Math.random() * 45),
        dur: 900
      });
    }
  }
  document.querySelectorAll('.gem').forEach((gEl) => {
    gEl.addEventListener('pointerenter', () => {
      const i = +gEl.dataset.gid;
      const now = performance.now();
      if (now - gemCooldown[i] < 800) return;
      gemCooldown[i] = now;
      sparkleGem(i);
      wsSend({ t: 'evt', name: 'gem', i });
    });
  });

  let lastBat = -99999;
  let wasInCave = false;
  function flyBat() {
    sfx.screech();
    batEl.setAttribute('opacity', '1');
    const from = { x: 340, y: 830 };
    const to = { x: 620 + Math.random() * 200, y: 250 };
    const t0 = performance.now(), dur = 2200;
    (function fly(now) {
      const k = Math.min(1, (now - t0) / dur);
      const x = from.x + (to.x - from.x) * k + Math.sin(k * 14) * 26;
      const y = from.y + (to.y - from.y) * (k * k * (3 - 2 * k));
      batEl.setAttribute('transform', `translate(${x} ${y})`);
      batEl.setAttribute('opacity', k > 0.85 ? String((1 - k) / 0.15) : '1');
      if (k < 1) requestAnimationFrame(fly);
      else batEl.setAttribute('opacity', '0');
    })(t0);
  }

  // ---------- Feu d'artifice ----------
  const LAUNCHER = { x: 2120, y: 1115 };
  function launchFirework(tx, ty, color) {
    sfx.boom();
    const rocket = document.createElementNS(SVG_NS, 'g');
    rocket.innerHTML = `<rect x="-4" y="-14" width="8" height="22" rx="4" fill="${color}" stroke="#4a3020" stroke-width="2.5"/>
                        <path d="M-4 -12 L0 -22 L4 -12 Z" fill="#4a3020"/>`;
    fxLayer.appendChild(rocket);
    const t0 = performance.now(), dur = 750;
    (function fly(now) {
      const k = Math.min(1, (now - t0) / dur);
      const x = LAUNCHER.x + (tx - LAUNCHER.x) * k;
      const y = LAUNCHER.y + (ty - LAUNCHER.y) * (k * (2 - k));
      rocket.setAttribute('transform', `translate(${x} ${y})`);
      if (Math.random() < 0.5) particle(x, y + 12, { r: 2, fill: '#ffd23e', vy: 20, dur: 400 });
      if (k < 1) requestAnimationFrame(fly);
      else { rocket.remove(); explode(tx, ty, color); }
    })(t0);
  }
  function explode(x, y, color) {
    sfx.pop();
    for (let i = 0; i < 22; i++) {
      const a = (i / 22) * Math.PI * 2 + Math.random() * 0.2;
      const sp = 70 + Math.random() * 80;
      particle(x, y, {
        r: 3.5 + Math.random() * 3.5,
        fill: i % 4 === 0 ? '#fff' : color,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        grav: 45,
        dur: 900 + Math.random() * 300
      });
    }
    for (let i = 0; i < 5; i++) {
      particle(x, y, { text: '✦', fontSize: 20 + Math.random() * 14, fill: '#fff3c4', vx: Math.random() * 90 - 45, vy: Math.random() * 90 - 45, dur: 1100 });
    }
    particle(x, y, { ring: true, r: 12, rTo: 100, vy: 0, dur: 750, stroke: color });
  }

  // Puits : plouf + gouttes
  function wellSplash() {
    sfx.plouf();
    for (let i = 0; i < 6; i++) {
      particle(1250 + Math.random() * 24 - 12, 645, {
        r: 3, fill: '#7fdcff',
        vx: Math.random() * 50 - 25, vy: -(30 + Math.random() * 35), grav: 70,
        dur: 700
      });
    }
  }

  // Tentes
  const TENTS = [{ x: 1650, y: 395 }, { x: 1855, y: 410 }, { x: 1790, y: 625 }];
  const TENT_EMOJI = ['💤', '🎵', '⭐', '👀', '🦟'];
  function pokeTent(i) {
    sfx.toc();
    const t = TENTS[i] || TENTS[0];
    const tentEl = document.getElementById(`tent-${i}`);
    if (tentEl) retrigger(tentEl, 'poked', 500);
    particle(t.x, t.y, {
      text: TENT_EMOJI[Math.floor(Math.random() * TENT_EMOJI.length)],
      vy: -45, dur: 1400
    });
  }

  function handleRemoteEvent(msg) {
    switch (msg.name) {
      case 'fire': applyFire(msg.level); sfx.crackle(); break;
      case 'chest': applyChest(!!msg.open); sfx.creak(); break;
      case 'crystal': applyCrystal(!!msg.on); sfx.chime(); break;
      case 'flag': applyFlag(msg.id, msg.color); sfx.click(); break;
      case 'bell': ringBell(); break;
      case 'firework': launchFirework(msg.x, msg.y, msg.color); break;
      case 'well': wellSplash(); break;
      case 'tent': pokeTent(msg.i); break;
      case 'duck': quackDuck(); break;
      case 'seesaw': applySeesaw(msg.side); break;
      case 'ball': {
        const b = BALLS[msg.which] || BALLS.beach;
        b.x = msg.x; b.y = msg.y; b.vx = msg.vx; b.vy = msg.vy;
        break;
      }
      case 'gem': sparkleGem(msg.i); break;
      case 'bat': flyBat(); break;
      case 'fountain': spurtFountain(); break;
      case 'water': waterGarden(); break;
      case 'dj': djParty(); break;
      case 'dive': diveSplash(); break;
    }
  }

  // ---------- Clics / survols locaux ----------
  campfireEl.addEventListener('pointerdown', () => {
    applyFire((fireLevel + 1) % 4); sfx.crackle();
    wsSend({ t: 'evt', name: 'fire', level: fireLevel });
  });
  chestEl.addEventListener('pointerdown', () => {
    applyChest(!chestOpen); sfx.creak();
    wsSend({ t: 'evt', name: 'chest', open: chestOpen });
  });
  crystalEl.addEventListener('pointerdown', () => {
    applyCrystal(!crystalOn); sfx.chime();
    wsSend({ t: 'evt', name: 'crystal', on: crystalOn });
  });
  bellEl.addEventListener('pointerdown', () => {
    ringBell();
    wsSend({ t: 'evt', name: 'bell' });
  });
  duckEl.addEventListener('pointerdown', () => {
    quackDuck();
    wsSend({ t: 'evt', name: 'duck' });
  });
  // Bascule : au survol, elle penche du côté du curseur
  seesawEl.addEventListener('pointermove', (e) => {
    const w = toWorld(e.clientX, e.clientY);
    const side = w.x < 1090 ? -1 : 1;
    if (side !== seesawSide) {
      applySeesaw(side);
      sfx.boing();
      wsSend({ t: 'evt', name: 'seesaw', side });
    }
  });
  document.getElementById('fireworks').addEventListener('pointerdown', () => {
    const tx = 1950 + Math.random() * 380;
    const ty = 780 + Math.random() * 180;
    launchFirework(tx, ty, myColor);
    wsSend({ t: 'evt', name: 'firework', x: tx, y: ty, color: myColor });
  });
  document.getElementById('well').addEventListener('pointerdown', () => {
    wellSplash();
    wsSend({ t: 'evt', name: 'well' });
  });
  document.querySelectorAll('.tent').forEach((tEl) => {
    tEl.addEventListener('pointerdown', () => {
      const i = +tEl.dataset.tid;
      pokeTent(i);
      wsSend({ t: 'evt', name: 'tent', i });
    });
  });
  document.querySelectorAll('.flagpole').forEach((f) => {
    f.addEventListener('pointerdown', () => {
      applyFlag(f.dataset.cid, myColor); sfx.click();
      wsSend({ t: 'evt', name: 'flag', id: f.dataset.cid, color: myColor });
    });
  });

  // ---------- Boucle d'animation ----------
  function tick() {
    const now = performance.now();
    panCamera();
    stepCamera();
    if (ride.active) {
      // ton curseur est pris par le toboggan !
      const k = Math.min(1, (now - ride.t0) / ride.dur);
      const ease = k * k * (3 - 2 * k) * 0.3 + k * 0.7; // accelere en descendant
      const p = ride.path.getPointAtLength(ease * ride.len);
      me.x = Math.round(p.x); me.y = Math.round(p.y);
      if (Math.random() < 0.35) {
        particle(me.x + Math.random() * 14 - 7, me.y + 6, { r: 2.5, fill: '#fff', vy: 14, dur: 350 });
      }
      if (k >= 1) {
        ride.active = false;
        ride.backAt = now + 220;      // petite pause en bas...
        ride.fromX = me.x; ride.fromY = me.y;
        sfx.boing();
        for (let i = 0; i < 6; i++) {
          particle(me.x + 8, me.y + 8, {
            r: 3.5, fill: '#e8d5a3',
            vx: Math.random() * 70 - 20, vy: -(15 + Math.random() * 30), grav: 55, dur: 600
          });
        }
      }
    } else if (ride.backAt && pointer.inside) {
      // ...puis retour en douceur vers la souris
      const rk = (now - ride.backAt) / 280;
      const w = toWorld(pointer.x, pointer.y);
      if (rk >= 1) { ride.backAt = 0; me.x = w.x; me.y = w.y; }
      else if (rk > 0) {
        const e = rk * rk * (3 - 2 * rk);
        me.x = Math.round(ride.fromX + (w.x - ride.fromX) * e);
        me.y = Math.round(ride.fromY + (w.y - ride.fromY) * e);
      }
    } else if (pointer.inside) {
      const w = toWorld(pointer.x, pointer.y);
      me.x = w.x; me.y = w.y;
    } else {
      me.x = -100; me.y = -100;
    }
    me.el.setAttribute('transform', `translate(${me.x} ${me.y})`);
    if (now - lastSent.at > 45 && (me.x !== lastSent.x || me.y !== lastSent.y)) {
      lastSent = { x: me.x, y: me.y, at: now };
      wsSend({ t: 'move', x: me.x, y: me.y });
    }
    for (const r of remotes.values()) {
      r.x += (r.tx - r.x) * 0.3;
      r.y += (r.ty - r.y) * 0.3;
      r.el.setAttribute('transform', `translate(${r.x.toFixed(1)} ${r.y.toFixed(1)})`);
    }

    // Piscine : ondes de nage sous chaque curseur dans l'eau
    if (inPool(me.x, me.y) && now - myLastRipple > 260) {
      myLastRipple = now;
      swimRipple(me.x, me.y);
    }
    for (const r of remotes.values()) {
      if (inPool(r.x, r.y) && now - r.lastRipple > 260) {
        r.lastRipple = now;
        swimRipple(r.x, r.y);
      }
    }
    stepBalls();

    // Grotte : lampes des curseurs présents à l'intérieur
    let h = 0;
    const meIn = inCave(me.x, me.y);
    if (meIn) { caveHoles[h].setAttribute('cx', me.x); caveHoles[h].setAttribute('cy', me.y); h++; }
    for (const r of remotes.values()) {
      if (h >= caveHoles.length) break;
      if (inCave(r.x, r.y)) { caveHoles[h].setAttribute('cx', r.x); caveHoles[h].setAttribute('cy', r.y); h++; }
    }
    for (; h < caveHoles.length; h++) {
      if (caveHoles[h].getAttribute('cx') !== '-999') {
        caveHoles[h].setAttribute('cx', '-999'); caveHoles[h].setAttribute('cy', '-999');
      }
    }
    // La chauve-souris s'envole quand on entre dans la grotte
    if (meIn && !wasInCave && now - lastBat > 9000) {
      lastBat = now;
      flyBat();
      wsSend({ t: 'evt', name: 'bat' });
    }
    wasInCave = meIn;

    spawnFireSparks(now);
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);

  // ---------- Panneau de paramètres ----------
  const swatchesEl = document.getElementById('swatches');
  const customColor = document.getElementById('custom-color');
  const pseudoInput = document.getElementById('pseudo');

  const PALETTE = ['#ff5533', '#f0862c', '#f2b632', '#67c153', '#2e9e8f', '#4d8fd1',
                   '#7a5cf0', '#c85cd6', '#e86ec2', '#8b5e3c', '#3d3d3d', '#f5f0e6'];

  function applyMyColor(color) {
    myColor = color;
    localStorage.setItem('cp-color', color);
    setCursorColor(me.el, color);
    if (/^#[0-9a-f]{6}$/i.test(color)) customColor.value = color;
    document.querySelectorAll('.swatch').forEach(s =>
      s.classList.toggle('selected', s.dataset.color === color));
    sendHello();
  }

  for (const c of PALETTE) {
    const s = document.createElement('button');
    s.className = 'swatch';
    s.dataset.color = c;
    s.style.background = c;
    s.addEventListener('click', () => applyMyColor(c));
    swatchesEl.appendChild(s);
  }
  customColor.addEventListener('input', () => applyMyColor(customColor.value));

  pseudoInput.value = myName;
  pseudoInput.addEventListener('input', () => {
    myName = pseudoInput.value.slice(0, 16);
    localStorage.setItem('cp-name', myName);
    me.el.querySelector('text').textContent = myName;
    sendHello();
  });

  // ---------- Coquillages ----------
  const shellsChip = document.getElementById('shells-chip');
  const shellEls = document.querySelectorAll('.shell');
  const SHELL_TOTAL = shellEls.length;
  function updateShellsUI() {
    shellsChip.textContent = `🐚 ${myShells.size}/${SHELL_TOTAL}`;
    const bal = document.getElementById('shell-balance');
    if (bal) bal.textContent = '🐚 ' + shellBalance();
  }
  shellEls.forEach((sEl) => {
    const sid = sEl.dataset.sid;
    if (myShells.has(sid)) sEl.classList.add('got');
    sEl.addEventListener('pointerdown', () => {
      if (myShells.has(sid)) return;
      myShells.add(sid);
      localStorage.setItem('cp-shells', JSON.stringify([...myShells]));
      sEl.classList.add('got');
      sfx.shell();
      const m = /translate\((-?\d+)[ ,]+(-?\d+)\)/.exec(sEl.getAttribute('transform'));
      if (m) {
        const sx = +m[1], sy = +m[2];
        for (let i = 0; i < 8; i++) {
          particle(sx, sy - 4, {
            text: '✦', fontSize: 12 + Math.random() * 10, fill: '#fff3c4',
            vx: Math.random() * 90 - 45, vy: -(20 + Math.random() * 50), dur: 900
          });
        }
        particle(sx, sy - 24, { text: '🐚', fontSize: 22, vy: -55, dur: 1100 });
      }
      retrigger(shellsChip, 'bump', 200);
      updateShellsUI();
      refreshShopSelection();
    });
  });

  // ---------- Boutique (payante en coquillages) ----------
  const shopPanel = document.getElementById('shop-panel');
  const PRICES = { cap: 2, sun: 2, star: 3, party: 4, crown: 6 };
  function refreshShopSelection() {
    updateShellsUI();
    document.querySelectorAll('.shop-row').forEach((row) => {
      const current = row.dataset.slot === 'hat' ? myHat : myGlasses;
      row.querySelectorAll('.shop-item').forEach((b) => {
        const val = b.dataset.val;
        b.classList.toggle('selected', val === current);
        if (val) {
          const isOwned = !!owned[val];
          b.classList.toggle('locked', !isOwned);
          b.classList.toggle('owned', isOwned);
          let p = b.querySelector('.price');
          if (!p) { p = document.createElement('span'); p.className = 'price'; b.appendChild(p); }
          p.textContent = isOwned ? '✓' : `${PRICES[val]} 🐚`;
        }
      });
    });
  }
  document.getElementById('shop').addEventListener('pointerdown', (e) => {
    e.stopPropagation();
    shopPanel.classList.toggle('hidden');
    refreshShopSelection();
  });
  document.querySelectorAll('.shop-row').forEach((row) => {
    row.querySelectorAll('.shop-item').forEach((btnEl) => {
      btnEl.addEventListener('click', () => {
        const val = btnEl.dataset.val;
        // Achat si pas encore possede
        if (val && !owned[val]) {
          if (shellBalance() >= PRICES[val]) {
            shellsSpent += PRICES[val];
            localStorage.setItem('cp-shells-spent', shellsSpent);
            owned[val] = true;
            localStorage.setItem('cp-owned', JSON.stringify(owned));
            sfx.buy();
          } else {
            retrigger(btnEl, 'deny', 400);
            sfx.deny();
            refreshShopSelection();
            return;
          }
        }
        if (row.dataset.slot === 'hat') {
          myHat = val;
          localStorage.setItem('cp-hat', myHat);
        } else {
          myGlasses = val;
          localStorage.setItem('cp-glasses', myGlasses);
        }
        setCursorAcc(me.el, myHat, myGlasses);
        refreshShopSelection();
        sfx.chime();
        sendHello();
      });
    });
  });

  // ---------- Musique d'ambiance ----------
  const bgm = document.getElementById('bgm');
  const musicBtn = document.getElementById('music-btn');
  bgm.volume = 0.3;
  let musicOn = localStorage.getItem('cp-music') !== '0';
  function renderMusicBtn() {
    musicBtn.textContent = musicOn ? '🎵' : '🔇';
    musicBtn.classList.toggle('off', !musicOn);
  }
  renderMusicBtn();
  function tryPlayMusic() { if (musicOn && bgm.paused) bgm.play().catch(() => {}); }
  musicBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    musicOn = !musicOn;
    localStorage.setItem('cp-music', musicOn ? '1' : '0');
    renderMusicBtn();
    if (musicOn) bgm.play().catch(() => {}); else bgm.pause();
  });
  window.addEventListener('pointerdown', tryPlayMusic);
  // petit rebond du curseur au clic
  window.addEventListener('pointerdown', () => retrigger(me.el, 'poke', 200));

  // ---------- Ambiance : fumee, feuilles, reflets ----------
  setInterval(() => {
    particle(415 + Math.random() * 8 - 4, 158, {
      r: 5, rTo: 14, fill: '#d6d2c6',
      vx: 10 + Math.random() * 8, vy: -(26 + Math.random() * 10), dur: 2800
    });
  }, 1700);
  const LEAF_SPOTS = [[300, 130], [750, 125], [1500, 115], [2100, 95], [95, 700],
                      [140, 1300], [700, 1520], [1600, 1545], [2340, 900], [2330, 1400]];
  setInterval(() => {
    const [lx, ly] = LEAF_SPOTS[Math.floor(Math.random() * LEAF_SPOTS.length)];
    particle(lx + Math.random() * 80 - 40, ly, {
      text: '🍃', fontSize: 15,
      vx: Math.random() * 50 - 25, vy: 55, grav: 20, dur: 2400
    });
  }, 2600);
  const WATER_SPOTS = [[480, 1280, 220, 110], [2150, 790, 85, 65], [505, 520, 22, 240]];
  setInterval(() => {
    const [wx, wy, rx, ry] = WATER_SPOTS[Math.floor(Math.random() * WATER_SPOTS.length)];
    particle(wx + (Math.random() * 2 - 1) * rx, wy + (Math.random() * 2 - 1) * ry, {
      text: '✦', fontSize: 11 + Math.random() * 8, fill: '#ffffff', vy: -6, dur: 1000
    });
  }, 1400);
  document.addEventListener('pointerdown', (e) => {
    if (!shopPanel.classList.contains('hidden') && !shopPanel.contains(e.target) &&
        !document.getElementById('shop').contains(e.target)) {
      shopPanel.classList.add('hidden');
    }
  });

  btn.addEventListener('click', (e) => {
    e.stopPropagation();
    panel.classList.toggle('hidden');
  });
  document.addEventListener('pointerdown', (e) => {
    if (!panel.classList.contains('hidden') &&
        !panel.contains(e.target) && !btn.contains(e.target)) {
      panel.classList.add('hidden');
    }
  });

  // État initial
  applyMyColor(myColor);
  updateOnline();
  updateShellsUI();
})();
