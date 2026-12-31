(() => {
  const root = document.documentElement;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fine = matchMedia('(pointer: fine)').matches;
  const desk = matchMedia('(min-width: 1101px)');
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, p) => a + (b - a) * p;
  const ease = p => (p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2);
  const pad2 = n => String(n).padStart(2, '0');
  const store = { get: k => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch {} } };
  // visitor counter (GoatCounter): a blocked or slow script must never break the page
  const track = (path, title) => { try { window.goatcounter?.count?.({ path, title, event: true }); } catch {} };
  // one script for both pages: Arabic at /, English at /en/
  const EN = root.lang === 'en', tr = (ar, en) => (EN ? en : ar);
  const COLORS = { o: '#ff6a1f', g: '#3dffa0', a: '#3dc5ff' };

  /* ---------- Timecode helpers (25 fps since the page opened) ---------- */
  const T0 = performance.now();
  const tcAt = (ms) => {
    const f = Math.floor(ms / 40);
    return `${pad2(Math.floor(f / 90000) % 24)}:${pad2(Math.floor(f / 1500) % 60)}:${pad2(Math.floor(f / 25) % 60)}:${pad2(f % 25)}`;
  };

  /* ---------- Intro slate ---------- */
  const slate = document.getElementById('slate');
  const slateTc = document.getElementById('slateTc');
  let seen = false; try { seen = sessionStorage.getItem('mh-slate'); sessionStorage.setItem('mh-slate', '1'); } catch {}
  scrollTo({ top: 0, behavior: 'instant' });
  const s0 = performance.now();
  const roll = now => { slateTc.textContent = tcAt((now - s0) * 1.6); if (!slate.classList.contains('gone')) requestAnimationFrame(roll); };
  requestAnimationFrame(roll);
  const slateOut = (wait = 0) => { setTimeout(() => slate.classList.add('out'), wait); setTimeout(() => slate.classList.add('gone'), reduce ? wait : wait + 800); };
  // who closes the slate is decided next to the music code: on its own, or by the visitor's first tap

  /* ---------- Section bars (V1 | 01 / NAME | in → out) ---------- */
  const STEP = 40; // px of scroll = 1 second of "timeline"
  const fmt = sec => `${pad2(Math.floor(sec / 60))}:${pad2(sec % 60)}`;
  const secs = [...document.querySelectorAll('.sec[data-track]')];
  const navAr = {};
  document.querySelectorAll('.nav a').forEach(a => navAr[a.getAttribute('href').slice(1)] = a.textContent.trim());
  secs.forEach((s, i) => {
    const c = COLORS[s.dataset.color] || COLORS.o;
    const bar = document.createElement('div');
    bar.className = 'sbar mono';
    bar.style.setProperty('--c', c);
    bar.innerHTML = `<span class="sb-track"><i></i>${s.dataset.track}</span>
      <span class="sb-title"><b>${pad2(i + 1)}</b><span class="decode">/ ${s.dataset.en}</span></span>
      <span class="sb-ar">${navAr[s.id] || ''}</span>
      <span class="sb-tc"></span><span class="sb-fill"></span>`;
    s.prepend(bar);
  });
  const updateBars = () => {
    secs.forEach(s => {
      const top = s.offsetTop, h = s.offsetHeight;
      s.querySelector('.sb-tc').textContent = `${fmt(Math.round(top / STEP))} → ${fmt(Math.round((top + h) / STEP))}`;
    });
  };

  /* ---------- Header state, progress, timecodes ---------- */
  const top = document.querySelector('.top');
  const tcHero = document.getElementById('tcHero');
  const tcMini = document.getElementById('tcMini');
  const tickTc = () => { const s = tcAt(performance.now() - T0); tcHero.textContent = s; tcMini.textContent = s; setTimeout(tickTc, 40); };
  tickTc();

  /* ---------- Active nav link ---------- */
  const links = [...document.querySelectorAll('.nav a')];
  const navObserver = new IntersectionObserver(entries => {
    entries.forEach(e => { if (e.isIntersecting) links.forEach(a => a.classList.toggle('active', a.getAttribute('href') === '#' + e.target.id)); });
  }, { rootMargin: '-45% 0px -50% 0px' });
  document.querySelectorAll('main section[id]').forEach(s => navObserver.observe(s));

  /* ---------- Reveal on scroll ---------- */
  const revealObserver = new IntersectionObserver(entries => {
    entries.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); revealObserver.unobserve(e.target); } });
  }, { threshold: 0.12 });
  document.querySelectorAll('.reveal, .mark').forEach(el => revealObserver.observe(el));
  document.querySelectorAll('.tools li').forEach((li, k) => li.style.setProperty('--k', k));

  /* ---------- Labels decode like a timecode readout ---------- */
  const GLYPHS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789/:#';
  const decode = el => {
    if (reduce) return;
    const final = el.dataset.final || (el.dataset.final = el.textContent);
    const t0 = performance.now(), dur = 600;
    const step = now => {
      const p = Math.min((now - t0) / dur, 1), lock = Math.floor(final.length * p);
      el.textContent = [...final].map((ch, i) => (i < lock || ch === ' ' ? ch : GLYPHS[(Math.random() * GLYPHS.length) | 0])).join('');
      if (p < 1) requestAnimationFrame(step); else el.textContent = final;
    };
    requestAnimationFrame(step);
  };
  const decodeObserver = new IntersectionObserver(entries => {
    entries.forEach(e => { if (!e.isIntersecting) return; decodeObserver.unobserve(e.target); decode(e.target); });
  }, { rootMargin: '0px 0px -10% 0px' });
  document.querySelectorAll('.decode, .eyebrow, .svc-en, .tag:not(:has(.geo)), .credits-head').forEach(el => decodeObserver.observe(el));

  /* ---------- Count-up stats ---------- */
  const countObserver = new IntersectionObserver(entries => {
    entries.forEach(e => {
      if (!e.isIntersecting) return;
      const el = e.target, end = +el.dataset.count, t0 = performance.now(), dur = 1400;
      const tick = now => { const p = Math.min((now - t0) / dur, 1); el.textContent = Math.round(end * (1 - Math.pow(1 - p, 3))); if (p < 1) requestAnimationFrame(tick); };
      requestAnimationFrame(tick);
      countObserver.unobserve(el);
    });
  }, { threshold: 0.6 });
  document.querySelectorAll('[data-count]').forEach(el => countObserver.observe(el));

  /* ---------- Prompt that "renders" (the AI side) ---------- */
  const prompts = tr(['اعمل ريلز يوقف السكرول في أول 3 ثواني', 'حوّل حلقة البودكاست لـ 10 مقاطع قصيرة', 'برومو سينمائي لبراند عقاري في الرياض', 'فويس أوفر بالذكاء الاصطناعي + ترجمة متحركة'], ['Make a reel that stops the scroll in the first 3 seconds', 'Turn a podcast episode into 10 short clips', 'A cinematic promo for a real estate brand in Riyadh', 'AI voice over + animated captions']);
  const pText = document.getElementById('promptText'), pStatus = document.getElementById('promptStatus');
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  (async () => {
    for (let pi = 0; ; pi++) {
      const s = prompts[pi % prompts.length];
      pStatus.textContent = '';
      for (let i = 1; i <= s.length; i++) { pText.textContent = s.slice(0, i); await sleep(reduce ? 0 : 45); }
      await sleep(400);
      for (const st of ['rendering ▒░░', 'rendering ▒▒░', 'rendering ▒▒▒']) { pStatus.textContent = st; await sleep(350); }
      pStatus.textContent = '✓ done';
      await sleep(1800);
      for (let i = s.length; i >= 0; i--) { pText.textContent = s.slice(0, i); await sleep(reduce ? 0 : 14); }
    }
  })();

  /* ---------- Portrait scan: RAW ↔ AI ---------- */
  const scan = document.getElementById('scan'), scanPct = document.getElementById('scanPct');
  let scanHover = false, phase = 0, sx = 50;
  const setX = v => { sx = v; scan.style.setProperty('--x', v + '%'); scanPct.textContent = Math.round(v) + '%'; };
  scan.addEventListener('pointermove', e => { scanHover = true; const r = scan.getBoundingClientRect(); setX(clamp(((e.clientX - r.left) / r.width) * 100, 0, 100)); });
  scan.addEventListener('pointerleave', () => { scanHover = false; phase = Math.asin(clamp((sx - 50) / 42, -1, 1)); });

  /* ---------- Rings behind the portrait (one canvas) ---------- */
  const ringCv = document.getElementById('rings'), rctx = ringCv.getContext('2d');
  const RINGS = [
    { r: 0.46, w: 2.2, dash: [2, 10], c: '#4a4642', a: 1, per: 90, dir: 1 },
    { r: 0.42, w: 1, dash: [140, 600], c: '#ff6a1f', a: .9, per: 22, dir: 1, cap: 'round' },
    { r: 0.38, w: .7, dash: [3, 9], c: '#3dffa0', a: .45, per: 60, dir: -1 },
    { r: 0.33, w: .8, dash: [260, 520], c: '#3dffa0', a: .7, per: 36, dir: -1 },
    { r: 0.495, w: .8, dash: [320, 900], c: '#ff3b30', a: .55, per: 70, dir: 1 }
  ];
  let cw = 0;
  const sizeRings = () => { cw = ringCv.clientWidth; const d = Math.min(devicePixelRatio || 1, 2); ringCv.width = ringCv.height = Math.round(cw * d); rctx.setTransform(d, 0, 0, d, 0, 0); };
  const drawRings = now => {
    rctx.clearRect(0, 0, cw, cw);
    for (const g of RINGS) {
      rctx.save(); rctx.translate(cw / 2, cw / 2);
      rctx.rotate(reduce ? 0 : (now / 1000 / g.per) * Math.PI * 2 * g.dir);
      rctx.globalAlpha = g.a; rctx.strokeStyle = g.c; rctx.lineWidth = g.w; rctx.lineCap = g.cap || 'butt';
      rctx.setLineDash(g.dash); rctx.beginPath(); rctx.arc(0, 0, g.r * cw, 0, Math.PI * 2); rctx.stroke(); rctx.restore();
    }
  };
  sizeRings();

  /* ---------- Clips orbit the portrait ---------- */
  const orbit = document.getElementById('orbit');
  const clipEls = [...document.querySelectorAll('.clip')];
  const orbEls = clipEls.filter(el => el.hasAttribute('data-orb')); // a few covers only, the rest would crowd the portrait
  const orbs = orbEls.map((el, i) => {
    const wide = el.matches('.feature-player, .wide');
    const d = document.createElement('div');
    d.className = 'orb';
    const w = wide ? 150 : 76, h = wide ? 84 : 135;
    d.style.width = w + 'px'; d.style.height = h + 'px';
    d.innerHTML = `<span>CLIP ${pad2(i + 1)}</span>`;
    orbit.appendChild(d);
    return { d, w, h, ring: i % 2, base: (i / orbEls.length) * Math.PI * 2 };
  });
  orbEls.forEach((el, i) => { orbs[i].d.style.backgroundImage = `url(${el.querySelector('video').poster})`; });
  const ORB = [{ rx: .62, ry: .2, sp: .16 }, { rx: .78, ry: .3, sp: -.1 }];
  const drawOrbit = now => {
    const W = orbit.clientWidth, H = orbit.clientHeight;
    const t = reduce ? 0 : now / 1000;
    orbs.forEach(o => {
      const R = ORB[o.ring], a = o.base + t * R.sp;
      const z = Math.sin(a);                 // -1 back … 1 front
      const x = W / 2 + Math.cos(a) * R.rx * W - o.w / 2;
      const y = H / 2 + z * R.ry * H - o.h / 2 - (o.ring ? 40 : -20);
      const s = 0.62 + (z + 1) * 0.24;
      o.d.style.transform = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0) scale(${s.toFixed(3)}) rotate(${(Math.cos(a) * -6).toFixed(1)}deg)`;
      o.d.style.zIndex = z > 0 ? 5 : 1;
      o.d.style.filter = z > 0 ? 'none' : `blur(${(-z * 2.2).toFixed(1)}px) brightness(${(0.75 + z * 0.25).toFixed(2)})`;
    });
  };

  /* ---------- Wordmark words rise toward the pointer ---------- */
  const heroEl = document.getElementById('hero');
  if (fine && !reduce) {
    heroEl.addEventListener('pointermove', e => {
      document.querySelectorAll('#wordmark .w').forEach(w => {
        const r = w.getBoundingClientRect();
        const d = Math.hypot(e.clientX - (r.left + r.width / 2), e.clientY - (r.top + r.height / 2));
        const k = Math.max(0, 1 - d / 420);
        w.style.translate = `0 ${(-k * 16).toFixed(1)}px`;
        w.style.scale = `1 ${(1 + k * 0.08).toFixed(3)}`;
        w.classList.toggle('hot', k > 0.72);
      });
    });
    heroEl.addEventListener('pointerleave', () => document.querySelectorAll('#wordmark .w').forEach(w => { w.style.translate = ''; w.style.scale = ''; w.classList.remove('hot'); }));
  }

  /* ---------- Side ruler: playhead, clips, zoom-out minimap ---------- */
  const ruler = document.getElementById('ruler');
  const rTrack = document.getElementById('rulerTrack');
  const rHead = document.getElementById('rulerHead');
  const rView = document.getElementById('rulerView');
  const rNames = document.getElementById('rulerNames');
  const rHover = document.getElementById('rulerHover');
  const odo = document.getElementById('odo');
  const allSecs = [heroEl, ...secs];
  const PAD = 70, SPREAD = 26;
  const cur = { s: SPREAD, y: 0, head: 0 };
  let maxScroll = 1, rOpen = false, rClips = [], nameEls = [];
  odo.innerHTML = [0, 1, 2].map(() => `<span class="odo-d"><span>${[...'0123456789'].map(d => `<i>${d}</i>`).join('')}</span></span>`).join('') + '<span>%</span>';
  const odoCols = [...odo.querySelectorAll('.odo-d > span')];
  let lastPct = -1;
  const setOdo = pct => { if (pct === lastPct) return; lastPct = pct; String(pct).padStart(3, '0').split('').forEach((d, i) => odoCols[i].style.transform = `translateY(${-d}em)`); };

  const secSpans = () => allSecs.map(s => ({ s, a: clamp(s.offsetTop / maxScroll), b: clamp((s.offsetTop + s.offsetHeight) / maxScroll) }));
  const buildRuler = () => {
    maxScroll = Math.max(1, document.documentElement.scrollHeight - innerHeight);
    let html = '';
    for (let i = 0; i <= 100; i++) html += `<span class="tick${i % 5 ? '' : ' major'}" style="--i:${i}">${i % 5 ? '' : `<b>${i}</b>`}</span>`;
    const sp = secSpans();
    sp.forEach(({ s, a, b }) => { html += `<span class="ruler-clip" style="--a:${a};--b:${b};--c:${COLORS[s.dataset.color] || COLORS.o}"></span>`; });
    rTrack.innerHTML = html;
    rNames.innerHTML = sp.map(({ s }) => `<span>${s.dataset.train}<small>${s.dataset.track || 'HERO'}</small></span>`).join('');
    nameEls = [...rNames.children].map((el, i) => ({ el, a: sp[i].a }));
    updateBars();
  };

  ruler.addEventListener('pointerenter', () => { rOpen = true; ruler.classList.add('open'); });
  ruler.addEventListener('pointerleave', () => { rOpen = false; ruler.classList.remove('open'); rHover.classList.remove('on'); });
  const pctFromY = y => clamp((y - PAD) / (innerHeight - PAD * 2));
  ruler.addEventListener('pointermove', e => {
    if (!rOpen) return;
    const p = pctFromY(e.clientY);
    rHover.style.transform = `translateY(${e.clientY}px)`; rHover.dataset.pct = Math.round(p * 100) + '%'; rHover.classList.add('on');
  });
  ruler.addEventListener('click', e => { root.style.scrollBehavior = 'smooth'; scrollTo({ top: pctFromY(e.clientY) * maxScroll, behavior: 'smooth' }); });

  const updateRuler = () => {
    const p = clamp(scrollY / maxScroll);
    // spread + offset: closed = big spacing scrolling past a fixed playhead; open = whole page fits
    const openS = (innerHeight - PAD * 2) / 100;
    const tS = rOpen ? openS : SPREAD;
    const headY = rOpen ? PAD + p * 100 * openS : innerHeight * 0.5;
    const tY = rOpen ? PAD : headY - p * 100 * SPREAD;
    cur.s = lerp(cur.s, tS, 0.18); cur.y = lerp(cur.y, tY, 0.18); cur.head = lerp(cur.head, headY, 0.25);
    rTrack.style.setProperty('--s', cur.s.toFixed(3));
    rTrack.style.transform = `translateY(${cur.y.toFixed(1)}px)`;
    rHead.style.transform = `translateY(${cur.head.toFixed(1)}px)`;
    setOdo(Math.round(p * 100));
    if (rOpen) {
      // the part of the page on screen right now, from this scroll position down one screen
      const y0 = PAD + p * 100 * openS;
      const y1 = Math.min(PAD + 100 * openS, y0 + (innerHeight / maxScroll) * 100 * openS);
      rView.style.top = y0 + 'px';
      rView.style.height = Math.max(6, y1 - y0) + 'px';
      let idx = 0; nameEls.forEach((n, i) => { if (p >= n.a - 0.001) idx = i; });
      nameEls.forEach((n, i) => { n.el.style.top = (PAD + n.a * 100 * openS + 4) + 'px'; n.el.classList.toggle('cur', i === idx); });
    }
    top.style.setProperty('--prog', (p * 100).toFixed(2) + '%');
    top.classList.toggle('scrolled', scrollY > 40);
    // section bar fill shows how far through each clip we are
    secs.forEach(s => {
      const r = s.getBoundingClientRect();
      s.firstElementChild.style.setProperty('--p', clamp((innerHeight * 0.6 - r.top) / r.height).toFixed(3));
    });
  };

  /* ---------- Mobile timeline ---------- */
  const mtlClips = document.getElementById('mtlClips'), mtlHead = document.getElementById('mtlHead');
  const buildMtl = () => {
    mtlClips.innerHTML = secSpans().map(({ s, a, b }) => `<i style="left:${a * 100}%;width:calc(${(b - a) * 100}% - 2px);background:${COLORS[s.dataset.color] || COLORS.o}"></i>`).join('');
  };

  /* ---------- Section-title train ---------- */
  // Each section's English name waits small at the bottom of the gutter. As its section
  // scrolls in, the letters slide onto the ruler, climb it, then turn and settle large at
  // the top; finished sections shrink into a stack above.
  const train = document.getElementById('train');
  const BASE = 40, SMALL = 0.42, GAP = 20, TOPY = 86, RAIL = -6, STAG = 0.07;
  let tItems = [];
  const buildTrain = () => {
    train.innerHTML = '';
    tItems = allSecs.map(sec => {
      const letters = [...sec.dataset.train].map(ch => {
        const s = document.createElement('span');
        s.className = 'train-ch'; s.textContent = ch; s.setAttribute('aria-hidden', 'true');
        s.addEventListener('click', () => scrollTo({ top: sec === heroEl ? 0 : sec.offsetTop + 2, behavior: 'smooth' }));
        train.appendChild(s);
        return s;
      });
      let acc = 0;
      const offs = letters.map(l => { const o = acc; acc += l.offsetWidth; return o; });
      return { sec, letters, offs, width: acc };
    });
  };
  const sectionP = s => { if (s === heroEl) return 1; const r = s.getBoundingClientRect(); return clamp((innerHeight - r.top) / (innerHeight * 0.72)); };
  const updateTrain = () => {
    if (!desk.matches) return;
    const H = innerHeight, n = tItems.length;
    const ps = tItems.map(t => sectionP(t.sec));
    tItems.forEach((t, k) => {
      const p = ps[k], d = k + 1 < n ? ps[k + 1] : 0;
      const yDone = TOPY + k * GAP;
      const yWait = H - 34 - (n - 1 - k) * GAP - BASE * SMALL;
      const m = t.letters.length;
      t.letters.forEach((el, j) => {
        let x, y, s, rot = 0;
        if (p >= 1) {
          s = lerp(1, SMALL, ease(d)); x = t.offs[j] * s; y = yDone;
        } else {
          const pj = clamp(p * (1 + (m - 1) * STAG) - j * STAG);
          const xw = t.offs[j] * SMALL + 26, xa = t.offs[j];
          if (pj < 0.15) { const q = ease(pj / 0.15); x = lerp(xw, RAIL, q); y = yWait; s = SMALL; rot = lerp(0, -90, q); }
          else if (pj < 0.75) { const q = ease((pj - 0.15) / 0.6); x = RAIL; y = lerp(yWait, yDone, q); s = lerp(SMALL, SMALL * 1.35, q); rot = -90; }
          else { const q = ease((pj - 0.75) / 0.25); x = lerp(RAIL, xa, q); y = yDone; s = lerp(SMALL * 1.35, 1, q); rot = lerp(-90, 0, q); }
          // while climbing, the letter turns around its own base so it reads along the rail
          if (rot) y += BASE * s;
        }
        el.style.transform = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0) rotate(${rot.toFixed(1)}deg) scale(${s.toFixed(3)})`;
        const active = p >= 1 && d < 0.5;
        el.classList.toggle('dim', !active && !(p > 0 && p < 1));
        el.classList.toggle('hot', p > 0 && p < 1);
      });
    });
  };

  /* ---------- Work: filter by business field (built from the .field blocks) ---------- */
  const fields = [...document.querySelectorAll('.field')], fieldsBar = document.getElementById('fieldsBar');
  const countIn = els => els.reduce((n, f) => n + f.querySelectorAll('.clip').length, 0);
  const addChip = (key, name, n) => {
    const b = document.createElement('button');
    b.type = 'button'; b.dataset.key = key; b.setAttribute('aria-pressed', String(key === 'all'));
    b.innerHTML = `${name} <i class="mono">${n}</i>`;
    b.addEventListener('click', () => {
      [...fieldsBar.children].forEach(c => c.setAttribute('aria-pressed', String(c === b)));
      fields.forEach(f => { f.hidden = key !== 'all' && f.dataset.field !== key; });
    });
    fieldsBar.appendChild(b);
  };
  addChip('all', tr('الكل', 'All'), countIn(fields));
  fields.forEach(f => addChip(f.dataset.field, f.querySelector('.field-head h3').textContent, countIn([f])));

  /* ---------- Reels: hover plays muted preview + scrub bar ---------- */
  document.querySelectorAll('.reel, .feature-player').forEach(card => {
    const v = card.querySelector('video'), bar = card.querySelector('.scrub i');
    card.addEventListener('mouseenter', () => { v.play().catch(() => {}); });
    card.addEventListener('mouseleave', () => { v.pause(); });
    v.addEventListener('timeupdate', () => { if (bar && v.duration) bar.style.width = (v.currentTime / v.duration) * 100 + '%'; });
  });

  /* ---------- Touch screens have no hover: clips preview while they are in view ---------- */
  if (!matchMedia('(hover: hover)').matches && !reduce) {
    const clipView = new IntersectionObserver(es => es.forEach(e => { e.isIntersecting ? e.target.play().catch(() => {}) : e.target.pause(); }), { threshold: 0.6 });
    document.querySelectorAll('.clip video').forEach(v => clipView.observe(v));
  }

  /* ---------- Phone menu ---------- */
  const menuBtn = document.getElementById('menuBtn'), navEl = document.getElementById('nav');
  const setMenu = open => { navEl.classList.toggle('open', open); menuBtn.setAttribute('aria-expanded', String(open)); };
  menuBtn.addEventListener('click', () => setMenu(!navEl.classList.contains('open')));
  document.addEventListener('click', e => { if (e.target.closest('.nav a') || !e.target.closest('.top')) setMenu(false); });

  /* ---------- Cards lean toward the pointer ---------- */
  if (fine && !reduce) {
    document.querySelectorAll('.tilt').forEach(el => {
      el.addEventListener('pointermove', e => {
        const r = el.getBoundingClientRect();
        const px = (e.clientX - r.left) / r.width - 0.5, py = (e.clientY - r.top) / r.height - 0.5;
        el.style.setProperty('--ry', (px * 8).toFixed(2) + 'deg'); el.style.setProperty('--rx', (-py * 8).toFixed(2) + 'deg');
      });
      el.addEventListener('pointerleave', () => { el.style.setProperty('--ry', '0deg'); el.style.setProperty('--rx', '0deg'); });
    });
    /* buttons lean too (magnetic) */
    document.querySelectorAll('.mag').forEach(b => {
      b.addEventListener('pointermove', e => { const r = b.getBoundingClientRect(); b.style.transform = `translate(${((e.clientX - r.left - r.width / 2) * 0.25).toFixed(1)}px,${((e.clientY - r.top - r.height / 2) * 0.35).toFixed(1)}px)`; });
      b.addEventListener('pointerleave', () => { b.style.transform = ''; });
    });
  }

  /* ---------- Cursor: a viewfinder that turns into a PLAY badge over clips ---------- */
  if (fine && !reduce) {
    const c = document.createElement('div');
    c.className = 'cursor'; c.innerHTML = `<div></div><i></i><b>▶ ${tr('تشغيل', 'PLAY')}</b>`;
    document.body.appendChild(c); document.body.classList.add('has-cursor');
    let x = innerWidth / 2, y = innerHeight / 2, tx = x, ty = y, raf = 0;
    const follow = () => { x += (tx - x) * 0.24; y += (ty - y) * 0.24; c.style.transform = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0)`; raf = Math.abs(tx - x) + Math.abs(ty - y) > 0.3 ? requestAnimationFrame(follow) : 0; };
    addEventListener('pointermove', e => { tx = e.clientX; ty = e.clientY; c.classList.add('on'); if (!raf) raf = requestAnimationFrame(follow); }, { passive: true });
    document.documentElement.addEventListener('pointerleave', () => c.classList.remove('on'));
    document.addEventListener('pointerover', e => {
      const clip = e.target.closest('.clip'), hot = e.target.closest('a, button, select, input, textarea, label, .ruler, .train-ch, .scan');
      c.classList.toggle('play', !!clip); c.classList.toggle('link', !clip && !!hot);
    });
  }

  /* ---------- Lightbox with sound ---------- */
  /* ---------- Background music: on by default, but browsers only allow sound after the first click/tap/key ---------- */
  const musicBtn = document.getElementById('musicBtn');
  const music = new Audio((EN ? '../' : '') + 'assets/audio/background-2.m4a');
  music.loop = true; music.preload = 'none';
  // a mute lasts for this visit (both languages); every new visit starts with music
  let muted = null; try { muted = sessionStorage.getItem('mh-music'); } catch {}
  let musicOn = muted !== 'off', musicHold = false, fadeId = 0;
  const showMusic = () => {
    const playing = musicOn && !music.paused;
    musicBtn.classList.toggle('on', playing);
    musicBtn.querySelector('.m-label').textContent = playing ? tr('كتم الصوت', 'Mute music') : tr('تشغيل الصوت', 'Play music');
    musicBtn.setAttribute('aria-label', musicBtn.textContent);
  };
  const playMusic = () => {
    if (!musicOn || musicHold || document.hidden || !music.paused) return Promise.resolve(true);
    clearInterval(fadeId); music.volume = 0;
    return music.play().then(() => {
      dropGesture();
      if (!musicOn || musicHold || document.hidden) { music.pause(); return true; }
      fadeId = setInterval(() => { music.volume = Math.min(1, music.volume + 0.05); if (music.volume >= 1) clearInterval(fadeId); }, 60);
      return true;
    }).catch(e => e.name !== 'NotAllowedError'); // false = the browser wants a tap first
  };
  const holdMusic = hold => { musicHold = hold; if (hold) { clearInterval(fadeId); music.pause(); } else playMusic(); };
  const onGesture = e => { if (!e.target.closest?.('#musicBtn, #slateMute')) playMusic(); };
  const dropGesture = () => ['pointerup', 'touchend', 'click', 'keydown'].forEach(t => document.removeEventListener(t, onGesture));
  ['pointerup', 'touchend', 'click', 'keydown'].forEach(t => document.addEventListener(t, onGesture));
  ['play', 'pause'].forEach(t => music.addEventListener(t, showMusic));
  musicBtn.addEventListener('click', () => {
    musicOn = music.paused; try { sessionStorage.setItem('mh-music', musicOn ? 'on' : 'off'); } catch {}
    if (musicOn) playMusic(); else { clearInterval(fadeId); music.pause(); }
    showMusic();
  });
  document.addEventListener('visibilitychange', () => { if (document.hidden) music.pause(); else if (!musicHold && music.currentTime > 0) playMusic(); });
  showMusic();

  /* ---------- Entry: if the browser blocks sound, the slate waits for one tap, and that tap starts the music ---------- */
  const page = [document.getElementById('main'), top];
  const enter = sound => {
    if (!slate.classList.contains('wait')) return;
    slate.classList.remove('wait'); page.forEach(el => { el.inert = false; }); root.style.overflow = '';
    if (sound) playMusic();
    else { musicOn = false; try { sessionStorage.setItem('mh-music', 'off'); } catch {} showMusic(); }
    slateOut();
  };
  const gate = () => {
    slate.removeAttribute('aria-hidden'); slate.classList.add('wait');
    page.forEach(el => { el.inert = true; }); root.style.overflow = 'hidden';
    document.getElementById('slateGo').focus({ preventScroll: true });
  };
  slate.addEventListener('click', e => enter(!e.target.closest('#slateMute')));
  document.addEventListener('keydown', e => { if (e.key === 'Escape') enter(false); });
  // switching language is one visit: no second gate, the next tap brings the music back
  let switched = false; try { switched = sessionStorage.getItem('mh-lang'); sessionStorage.removeItem('mh-lang'); } catch {}
  document.querySelectorAll('.lang-btn').forEach(a => a.addEventListener('click', () => { try { sessionStorage.setItem('mh-lang', '1'); } catch {} }));
  const boot = () => {
    if (document.hidden) { document.addEventListener('visibilitychange', boot, { once: true }); return; }
    // a refusal comes back at once; no answer in 400 ms means the music is only loading
    Promise.race([playMusic(), new Promise(r => setTimeout(r, 400, true))]).then(ok => {
      if (!ok && !switched) gate(); else slateOut(seen || reduce ? 0 : 1250);
    });
  };
  boot();

  const lb = document.getElementById('lightbox'), lbVideo = document.getElementById('lbVideo'), lbTitle = document.getElementById('lbTitle');
  const openLb = (src, title) => {
    holdMusic(true); // the clip has its own sound
    track('video-' + src.split('/').pop().replace('.mp4', ''), title);
    document.querySelectorAll('.clip video').forEach(v => v.pause());
    lbVideo.src = src; lbTitle.textContent = title || ''; lb.hidden = false; document.body.style.overflow = 'hidden';
    lbVideo.play().catch(() => {});
  };
  const closeLb = () => { lbVideo.pause(); lbVideo.removeAttribute('src'); lbVideo.load(); lb.hidden = true; document.body.style.overflow = ''; holdMusic(false); };
  clipEls.forEach(el => el.addEventListener('click', () => openLb(el.dataset.src, el.dataset.title)));
  // no "save video" menu, long-press or drag on the clips (a deterrent only: the watermark is the real protection)
  ['contextmenu', 'dragstart'].forEach(t => document.addEventListener(t, e => { if (e.target.closest?.('.clip, .lightbox, .scan, .orbit, .steps')) e.preventDefault(); }));
  lb.addEventListener('click', e => { if (e.target === lb || e.target.closest('.lb-close')) closeLb(); });

  /* ---------- About quote lights up word by word, like subtitles ---------- */
  const quote = document.getElementById('quote');
  quote.innerHTML = quote.textContent.trim().split(/\s+/).map(w => `<span class="w">${w}</span>`).join(' ');
  const qWords = [...quote.querySelectorAll('.w')];
  const lightQuote = () => {
    const r = quote.getBoundingClientRect();
    const p = clamp((innerHeight * 0.85 - r.top) / (r.height + innerHeight * 0.35));
    const n = Math.round(p * qWords.length);
    qWords.forEach((w, i) => { w.classList.toggle('lit', i < n); w.classList.toggle('now', i === n - 1 && p < 1); });
  };

  /* ---------- End credits roll in one after another ---------- */
  const credits = document.getElementById('credits');
  credits.querySelectorAll('.credits-list div').forEach((d, k) => d.style.setProperty('--k', k));
  new IntersectionObserver(([e], o) => { if (e.isIntersecting) { credits.classList.add('in'); o.disconnect(); } }, { rootMargin: '0px 0px -10% 0px' }).observe(credits);

  /* ---------- Grade the site (LUTs) ---------- */
  const LUTS = { none: 'Original', teal: 'Teal & Orange', noir: 'Noir', film: 'Warm Film', bleach: 'Bleach Bypass', matrix: 'AI Matrix' };
  const gradeBtn = document.getElementById('gradeBtn'), gradePanel = document.getElementById('gradePanel'), gradeName = document.getElementById('gradeName'), wipe = document.getElementById('wipe');
  const setLut = key => {
    if (key === 'none') delete root.dataset.lut; else root.dataset.lut = key;
    gradeName.textContent = LUTS[key];
    document.querySelectorAll('.g-item').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.lut === key)));
    store.set('mh-lut', key);
  };
  const applyLut = key => {
    if (!LUTS[key] || (root.dataset.lut || 'none') === key) return;
    if (!document.startViewTransition || reduce) { setLut(key); return; }
    document.getElementById('wipeName').textContent = `LUT · ${LUTS[key]}`;
    wipe.classList.remove('run'); void wipe.offsetWidth; wipe.classList.add('run');
    document.startViewTransition(() => setLut(key)).finished.finally(() => wipe.classList.remove('run'));
  };
  const toggleGrade = open => { gradePanel.hidden = !open; gradeBtn.setAttribute('aria-expanded', String(open)); };
  gradeBtn.addEventListener('click', () => toggleGrade(gradePanel.hidden));
  document.querySelectorAll('.g-item').forEach(b => b.addEventListener('click', () => { applyLut(b.dataset.lut); toggleGrade(false); }));
  document.addEventListener('click', e => { if (!e.target.closest('#grade')) toggleGrade(false); });
  setLut(LUTS[store.get('mh-lut')] ? store.get('mh-lut') : 'none');

  /* ---------- J / K / L shuttle, like Premiere ---------- */
  const shuttleEl = document.getElementById('shuttle');
  const SPEEDS = [0, 3, 7, 15, 32];
  let shuttle = 0, sRaf = 0, sHide = 0;
  const showShuttle = () => {
    const n = Math.abs(shuttle);
    shuttleEl.innerHTML = shuttle === 0 ? '❚❚ &nbsp;K' : `${shuttle > 0 ? '▶▶' : '◀◀'} &nbsp;${2 ** (n - 1)}×`;
    shuttleEl.classList.add('show'); clearTimeout(sHide);
    if (shuttle === 0) sHide = setTimeout(() => shuttleEl.classList.remove('show'), 900);
  };
  const runShuttle = () => {
    const before = scrollY;
    scrollBy(0, Math.sign(shuttle) * SPEEDS[Math.abs(shuttle)]);
    if (shuttle !== 0 && scrollY === before) { shuttle = 0; showShuttle(); }
    sRaf = shuttle ? requestAnimationFrame(runShuttle) : 0;
    if (!shuttle) root.style.scrollBehavior = '';
  };
  const tip = document.getElementById('tip');
  const hideTip = () => { tip.hidden = true; store.set('mh-tip', '1'); };
  addEventListener('keydown', e => {
    if (e.key === 'Escape') { if (!lb.hidden) closeLb(); toggleGrade(false); return; }
    if (e.metaKey || e.ctrlKey || e.altKey || e.target.closest('input, textarea, select')) return;
    const code = e.code; // works on an Arabic keyboard layout too
    if (code !== 'KeyJ' && code !== 'KeyK' && code !== 'KeyL') return;
    if (!tip.hidden) hideTip();
    if (code === 'KeyK') shuttle = 0;
    if (code === 'KeyL') shuttle = shuttle <= 0 ? 1 : Math.min(shuttle + 1, 4);
    if (code === 'KeyJ') shuttle = shuttle >= 0 ? -1 : Math.max(shuttle - 1, -4);
    showShuttle();
    if (shuttle && !sRaf) { root.style.scrollBehavior = 'auto'; sRaf = requestAnimationFrame(runShuttle); }
  });
  if (fine && !store.get('mh-tip')) setTimeout(() => { tip.hidden = false; setTimeout(() => { tip.hidden = true; }, 9000); }, 4500);
  document.getElementById('tipClose').addEventListener('click', hideTip);

  /* ---------- Tab title pauses while the visitor is away ---------- */
  const baseTitle = document.title;
  document.addEventListener('visibilitychange', () => { document.title = document.hidden ? tr('❚❚ متوقف مؤقتًا — محمد حسام', '❚❚ Paused — Mohamed Hossam') : baseTitle; });

  /* ---------- Brief form → render bar → WhatsApp ---------- */
  document.getElementById('brief').addEventListener('submit', e => {
    e.preventDefault();
    const f = new FormData(e.target), btn = e.target.querySelector('.render-btn');
    const text = (EN ? `Hi Mohamed, I'm ${f.get('name')}\nI need: ${f.get('service')}\nPlatform: ${f.get('platform')}\n${f.get('msg') || ''}` : `أهلًا محمد، أنا ${f.get('name')}\nمحتاج: ${f.get('service')}\nالمنصة: ${f.get('platform')}\n${f.get('msg') || ''}`).trim();
    const url = 'https://wa.me/201069454698?text=' + encodeURIComponent(text);
    track('whatsapp-brief', tr('رسالة واتساب', 'WhatsApp brief'));
    btn.classList.remove('go'); void btn.offsetWidth; btn.classList.add('go');
    btn.querySelector('.rb-text').textContent = tr('جاري التصدير…', 'Rendering…');
    setTimeout(() => { window.open(url, '_blank', 'noopener'); btn.querySelector('.rb-text').textContent = tr('ابعت على واتساب', 'Send on WhatsApp'); btn.classList.remove('go'); }, 1100);
  });

  /* ---------- One loop for everything that follows scroll / time ---------- */
  const frame = now => {
    if (!scanHover && !reduce) { phase += 0.012; setX(50 + Math.sin(phase) * 42); }
    const heroVisible = scrollY < innerHeight * 1.2;
    if (heroVisible) { drawRings(now); drawOrbit(now); }
    if (desk.matches) { updateRuler(); updateTrain(); }
    else {
      const p = clamp(scrollY / maxScroll);
      mtlHead.style.left = `calc(${(p * 100).toFixed(2)}% - 1px)`;
      top.classList.toggle('scrolled', scrollY > 40);
      top.style.setProperty('--prog', (p * 100).toFixed(2) + '%');
    }
    lightQuote();
    requestAnimationFrame(frame);
  };

  const rebuild = () => { sizeRings(); buildRuler(); buildMtl(); buildTrain(); };
  addEventListener('resize', rebuild);
  (document.fonts ? document.fonts.ready : Promise.resolve()).then(() => { rebuild(); requestAnimationFrame(frame); });
  addEventListener('load', rebuild);
  // videos loading their size later change the page height
  let roT = 0;
  new ResizeObserver(() => { clearTimeout(roT); roT = setTimeout(() => { buildRuler(); buildMtl(); }, 200); }).observe(document.body);
})();
