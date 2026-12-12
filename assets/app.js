/* Roof Rain Check — interface. The arithmetic lives in rwh_model.js. */
(function () {
  'use strict';

  // Feedback: set FEEDBACK_ENDPOINT to a Formspree (or similar) form URL to receive feedback
  // without the visitor's email app. Left empty, the form opens a pre-filled email instead.
  var FEEDBACK_ENDPOINT = '';
  var FEEDBACK_EMAIL = 'zarifoeishik@gmail.com';
  var SITE = 'https://zarifoeishik22.github.io/rwh-typology-screening/';
  var SITE_SHORT = 'zarifoeishik22.github.io/rwh-typology-screening';

  var $ = function (id) { return document.getElementById(id); };
  var P = RWH.PAPER_ASSUMPTIONS;
  var f0 = new Intl.NumberFormat('en-GB', { maximumFractionDigits: 0 });
  var f1 = new Intl.NumberFormat('en-GB', { maximumFractionDigits: 1 });
  var f2 = new Intl.NumberFormat('en-GB', { maximumFractionDigits: 2 });
  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  var SAMPLES = {
    F56: { w: 39, a: 6133.1, loc: 'dhaka' },
    F11: { w: 321, a: 28180.19, loc: 'dhaka' },
    F39: { w: 350, a: 6386.59, loc: 'dhaka' }
  };
  var RATING = { Surplus: 3, Balanced: 2, Deficit: 1 };
  var VERDICT = {
    Surplus: ['A rain-ready roof', 'In a typical year, the rain landing on this roof adds up to more than the factory uses for toilets, cleaning and washing.'],
    Balanced: ['A strong contender', 'Rain on this roof could cover between half and all of the factory’s yearly non-potable water.'],
    Deficit: ['Helpful, but not enough alone', 'Rain could cover less than half of the yearly non-potable water. It would need other sources too, or more catchment such as paved yards.']
  };
  var BANDS = [['Low', 'up to 100 workers'], ['Medium', '101 to 1,000 workers'], ['High', 'over 1,000 workers']];
  var SIZES = [['Small', 'under 1,719 m²'], ['Medium', '1,719 to 5,109 m²'], ['Large', '5,109 m² or more']];
  var TYPE_TEXT = {
    T1: 'Few workers and a small roof. Demand is low, so in most of these factories the roof catches more rain in a year than they need. The most promising common type.',
    T2: 'Few workers and a medium roof: a large surplus. Only two factories in the sample, so treat the median loosely.',
    T3: 'Few workers and a large roof did not occur among the 67 factories. The arithmetic points to a large surplus, but there is no factory here to back it up.',
    T4: 'The most common type: 27 of the 67 factories. A few hundred workers under a small roof means rain covers only a fifth of demand at the median. Worth doing alongside other sources, not instead of them.',
    T5: 'Medium workforce and a medium roof, sitting right on the line between balanced and surplus. Small differences in local rainfall can tip these factories either way.',
    T6: 'Medium workforce under a large roof: the biggest surplus in the sample. In a shared industrial cluster, roofs like these could supply neighbours. Two factories only.',
    T7: 'Large workforce, small roof. Rain covers only a small slice of demand, so harvesting is a minor supplement here.',
    T8: 'Large workforce, medium roof. Still well short of demand at the median; harvesting needs to be paired with reuse or other supply.',
    T9: 'Large workforce and a large roof. The big roof offsets part of the big demand, landing these factories in the balanced zone at the median.'
  };
  var QUIPS = [
    'Counting raindrops…', 'Asking the monsoon nicely…', 'Measuring the roof with a very long tape…',
    'Checking the gutters are not full of leaves…', 'Comparing with 67 factories…', 'Converting square feet, carefully…',
    'Persuading the clouds to cooperate…', 'Doing the sums twice, just in case…', 'Nearly there, this never takes long…'
  ];
  var RATE_WORDS = ['', 'Not useful', 'Needs work', 'Okay', 'Useful', 'Very useful'];

  var state = { a: Object.assign({}, P), input: null, r: null, unit: 'sft', roofRaw: null, selType: null };

  /* ---------- helpers ---------- */
  function num(id) { var v = $(id).value.trim().replace(/,/g, ''); return v === '' ? undefined : Number(v); }
  function radio(name) { var el = document.querySelector('input[name="' + name + '"]:checked'); return el ? el.value : undefined; }
  function setRadio(name, v) { var el = document.querySelector('input[name="' + name + '"][value="' + v + '"]'); if (el) el.checked = true; }
  function vol(m3) { return f0.format(m3) + ' m³'; }
  function co2(kg, t) { return t ? f2.format(kg / 1000) + ' t' : f1.format(kg) + ' kg'; }
  function dropsSvg(n, of, cls) {
    var s = '';
    for (var i = 0; i < of; i++) s += '<svg class="' + (i < n ? '' : 'off') + '" viewBox="0 0 24 32"><use href="#i-drop"/></svg>';
    return s;
  }
  function changedAssumptions() { return Object.keys(P).some(function (k) { return state.a[k] !== P[k]; }); }
  function store(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* storage unavailable */ } }

  /* ---------- views ---------- */
  var VIEWS = ['home', 'result', 'types', 'method', 'about', 'feedback'];
  var currentView = null;
  function show(view, focus) {
    if (VIEWS.indexOf(view) < 0) view = 'home';
    VIEWS.forEach(function (v) { $('view-' + v).hidden = v !== view; });
    document.querySelectorAll('.tabs a').forEach(function (a) {
      if (a.dataset.go === view) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    });
    if (view === 'home') rain.start(); else rain.stop();
    if (view === 'types') renderTypes();
    var changed = currentView !== view;
    currentView = view;
    if (changed) window.scrollTo(0, 0);
    if (focus && changed) {
      var h = $('view-' + view).querySelector('h1:not([hidden])');
      if (view === 'result' && state.r) h = $('resTitle');
      if (view === 'result' && !state.r) h = $('noResult').querySelector('h1');
      if (h) h.focus({ preventScroll: true });
    }
  }
  function route(focus) { show((location.hash || '#home').slice(1), focus); }
  window.addEventListener('hashchange', function () { route(true); });

  /* ---------- theme ---------- */
  function applyTheme(t) {
    document.documentElement.setAttribute('data-theme', t);
    var dark = t === 'dark';
    $('themeBtn').setAttribute('aria-pressed', String(dark));
    $('themeLabel').textContent = dark ? 'Light mode' : 'Dark mode';
    $('themeBtn').setAttribute('aria-label', dark ? 'Switch to light mode' : 'Switch to dark mode');
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', dark ? '#0d1b2a' : '#e7f2fa');
    rain.recolour();
  }
  $('themeBtn').addEventListener('click', function () {
    var t = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
    applyTheme(t); store('rrc-theme', t);
  });

  /* ---------- rain ---------- */
  var rain = (function () {
    var c = $('rain'), ctx = c.getContext('2d'), drops = [], splashes = [], w = 0, h = 0, raf = 0, running = false, paused = false, colour = '';
    function recolour() { colour = getComputedStyle(document.documentElement).getPropertyValue('--rain').trim() || 'rgba(40,104,170,.5)'; if (!running) frame(true); }
    function size() {
      var dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = c.clientWidth; h = c.clientHeight;
      c.width = Math.round(w * dpr); c.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      var n = Math.min(170, Math.round(w * h / 8000));
      drops = [];
      for (var i = 0; i < n; i++) drops.push(newDrop(true));
    }
    function landY() { var sk = $('skyline'); return h - (sk ? sk.getBoundingClientRect().height * (0.45 + Math.random() * 0.35) : 80); }
    function newDrop(anywhere) {
      var sp = 7 + Math.random() * 7;
      return { x: Math.random() * (w + 120) - 60, y: anywhere ? Math.random() * h : -30 - Math.random() * h * 0.3, len: 10 + sp * 1.3, sp: sp, land: landY() };
    }
    function frame(still) {
      ctx.clearRect(0, 0, w, h);
      ctx.strokeStyle = colour; ctx.lineWidth = 1.6; ctx.lineCap = 'round';
      ctx.beginPath();
      for (var i = 0; i < drops.length; i++) {
        var d = drops[i];
        ctx.moveTo(d.x, d.y); ctx.lineTo(d.x - d.len * 0.18, d.y + d.len);
        if (!still) {
          d.y += d.sp; d.x -= d.sp * 0.18;
          if (d.y + d.len >= d.land) { if (splashes.length < 60) splashes.push({ x: d.x, y: d.land, r: 1, life: 1 }); drops[i] = newDrop(false); }
        }
      }
      ctx.stroke();
      for (var j = splashes.length - 1; j >= 0; j--) {
        var s = splashes[j];
        ctx.globalAlpha = Math.max(0, s.life);
        ctx.beginPath(); ctx.ellipse(s.x, s.y, s.r * 2.2, s.r * 0.7, 0, 0, Math.PI * 2); ctx.stroke();
        ctx.globalAlpha = 1;
        if (!still) { s.r += 0.45; s.life -= 0.06; if (s.life <= 0) splashes.splice(j, 1); }
      }
    }
    function loop() { if (!running) return; frame(false); raf = requestAnimationFrame(loop); }
    function start() {
      if (!w) size();
      if (reduceMotion.matches || paused || document.hidden) { running = false; frame(true); return; }
      if (running) return;
      running = true; raf = requestAnimationFrame(loop);
    }
    function stop() { running = false; cancelAnimationFrame(raf); }
    window.addEventListener('resize', function () { size(); if (!running) frame(true); });
    document.addEventListener('visibilitychange', function () { if (document.hidden) stop(); else if (currentView === 'home') start(); });
    $('rainBtn').addEventListener('click', function () {
      paused = !paused;
      this.setAttribute('aria-pressed', String(paused));
      this.textContent = paused ? 'Play rain' : 'Pause rain';
      if (paused) { stop(); frame(true); } else start();
    });
    if (reduceMotion.matches) $('rainBtn').hidden = true;
    return { start: start, stop: stop, recolour: recolour, size: size };
  })();

  /* ---------- the check form ---------- */
  $('checkForm').addEventListener('change', function (e) {
    if (e.target.name === 'loc') { $('rainBox').hidden = radio('loc') !== 'custom'; }
  });
  document.querySelectorAll('[data-sample]').forEach(function (b) {
    b.addEventListener('click', function () {
      var s = SAMPLES[b.dataset.sample];
      $('workers').value = s.w; $('roof').value = s.a; setRadio('u', 'sft'); setRadio('loc', s.loc); $('rainBox').hidden = true;
      calculate();
    });
  });
  $('checkForm').addEventListener('submit', function (e) { e.preventDefault(); calculate(); });

  function readForm() {
    var unit = radio('u'), roof = num('roof'), loc = radio('loc');
    var input = { workers: num('workers'), region: loc, rainfallMm: num('rainMm') };
    if (roof !== undefined) input.roofAreaM2 = unit === 'sft' ? roof * RWH.SFT_TO_M2 : roof;
    return { input: input, unit: unit, roof: roof };
  }

  function calculate() {
    var f = readForm(), msgs = [];
    var wOk = f.input.workers > 0, aOk = f.roof > 0;
    $('workers').setAttribute('aria-invalid', String(!wOk));
    $('roof').setAttribute('aria-invalid', String(!aOk));
    if (!wOk) msgs.push('Enter the number of workers.');
    if (!aOk) msgs.push('Enter the roof area.');
    if (f.input.region === 'custom' && !(f.input.rainfallMm > 0)) { msgs.push('Enter yearly rainfall for that place.'); $('rainMm').setAttribute('aria-invalid', 'true'); }
    else $('rainMm').setAttribute('aria-invalid', 'false');
    $('formMsg').textContent = msgs.join(' ');
    if (msgs.length) { (wOk ? (aOk ? $('rainMm') : $('roof')) : $('workers')).focus(); return; }
    var r = RWH.screen(f.input, state.a);
    if (!r.ok) { $('formMsg').textContent = r.errors.join(' '); return; }
    state.input = f.input; state.unit = f.unit; state.roofRaw = f.roof; state.r = r;
    loading(function () {
      renderResult(true);
      writeUrl();
      if (location.hash === '#result') route(true); else location.hash = 'result';
    });
  }

  /* ---------- loading screen ---------- */
  var loadTimer = 0, quipTimer = 0, loadDone = null;
  function loading(done) {
    var dur = reduceMotion.matches ? 600 : 2000 + Math.random() * 1000;
    var el = $('loading');
    loadDone = done;
    el.style.setProperty('--dur', dur + 'ms');
    el.hidden = false; el.classList.remove('run'); void el.offsetWidth; el.classList.add('run');
    var used = [], pick = function () {
      var i; do { i = Math.floor(Math.random() * QUIPS.length); } while (used.indexOf(i) >= 0 && used.length < QUIPS.length);
      used.push(i); $('quip').textContent = QUIPS[i];
    };
    pick();
    quipTimer = setInterval(pick, 800);
    $('skipLoad').focus({ preventScroll: true });
    loadTimer = setTimeout(finishLoading, dur);
  }
  function finishLoading() {
    clearTimeout(loadTimer); clearInterval(quipTimer);
    var el = $('loading'); el.hidden = true; el.classList.remove('run');
    var d = loadDone; loadDone = null; if (d) d();
  }
  $('skipLoad').addEventListener('click', finishLoading);
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && !$('loading').hidden) finishLoading();
    if (e.key === 'Tab' && !$('loading').hidden) { e.preventDefault(); $('skipLoad').focus(); }
  });

  /* ---------- result ---------- */
  function renderResult(animate) {
    var r = state.r; if (!r) return;
    var zone = r.coverageBand, rating = RATING[zone];
    $('noResult').hidden = true; $('result').hidden = false;
    $('tabResult').classList.remove('dim');
    var res = $('result');
    res.classList.remove('enter'); if (animate) { void res.offsetWidth; res.classList.add('enter'); }

    $('score').className = 'score z-' + zone;
    $('scoreType').textContent = 'Type ' + r.typology + ': ' + r.workforceBand.toLowerCase() + ' workforce, ' + r.roofSize.toLowerCase() + ' roof';
    $('scoreDrops').innerHTML = dropsSvg(rating, 3);
    $('scoreDrops').setAttribute('aria-label', 'Rain rating ' + rating + ' of 3');
    $('pct').textContent = f0.format(r.coveragePct) + '%';
    $('zonePill').innerHTML = '<span class="drops-s z-' + zone + '" aria-hidden="true">' + dropsSvg(rating, 3) + '</span>' + zone + ' zone';
    $('zonePill').className = 'zone-pill z-' + zone;

    var top = 184 - 150 * Math.min(r.coveragePct, 100) / 100;
    var water = $('tankWater');
    if (animate && !reduceMotion.matches) { water.style.transition = 'none'; water.style.transform = 'translateY(184px)'; void water.getBoundingClientRect(); water.style.transition = ''; }
    requestAnimationFrame(function () { water.style.transform = 'translateY(' + top + 'px)'; });
    $('overflow').classList.toggle('on', r.coveragePct > 100);

    $('resTitle').textContent = VERDICT[zone][0];
    $('verdictSub').textContent = VERDICT[zone][1];
    $('customNote').hidden = !changedAssumptions();

    $('sQ').innerHTML = vol(r.harvestM3) + '<small>from ' + f0.format(r.usableRoofM2) + ' m² of usable roof and ' + f0.format(r.rainfallMm) + ' mm of rain</small>';
    $('sD').innerHTML = vol(r.demandM3) + '<small>for ' + f0.format(state.input.workers) + ' workers at ' + f1.format(r.assumptions.litresPerPersonPerDay * r.assumptions.workingDays / 1000) + ' m³ each</small>';
    $('sS').innerHTML = vol(r.substitutedM3) + '<small>the rain caught, capped at what is needed</small>';
    if (r.emissionKg === null) {
      $('sEmBox').hidden = false;
      $('sEm').innerHTML = 'Not estimated<small>emission factors cover Dhaka and Chattogram only</small>';
    } else {
      var t = Math.max(r.emissionKg, r.emissionKgHigh) >= 1000;
      $('sEmBox').hidden = false;
      $('sEm').innerHTML = co2(r.emissionKg, t) + '<small>range ' + co2(r.emissionKgLow, t) + ' to ' + co2(r.emissionKgHigh, t) + ', from avoided pumping</small>';
    }
    var jars = r.harvestM3 * 1000 / 20, step = jars >= 10000 ? 1000 : jars >= 1000 ? 100 : 10;
    $('fun').innerHTML = 'That is about <b>' + f0.format(Math.max(step, Math.round(jars / step) * step)) + '</b> twenty-litre water jars of rain a year.';
    var r100 = RWH.roofForCoverage(100, state.input.workers, r.rainfallMm, r.assumptions);
    var ratio = r100 / r.totalRoofM2;
    $('need').textContent = r.coveragePct < 100
      ? 'To cover all of it, the roof would need to be about ' + f0.format(r100) + ' m², ' + (ratio < 2 ? f0.format((ratio - 1) * 100) + '% bigger than today.' : f1.format(ratio) + ' times its size today.')
      : 'Even a roof of about ' + f0.format(r100) + ' m², ' + f0.format(ratio * 100) + '% of today’s, would cover the yearly need.';

    // mini matrix
    var g = '';
    for (var i = 1; i <= 9; i++) {
      var id = 'T' + i, s = RWH.SAMPLE[id];
      var cls = s.n ? 'z-' + RWH.coverageBand(s.medianCoverage) : 'none';
      g += '<span class="' + cls + (id === r.typology ? ' here' : '') + '">' + id + '</span>';
    }
    $('miniGrid').innerHTML = g;
    var smp = r.sample, txt;
    if (!r.atPaperAssumptions) txt = 'With your own assumptions, compare against the type medians with care.';
    else if (!smp.n) txt = r.typology + ' never appeared among the 67 factories studied, so there is nothing to compare with.';
    else {
      var gap = r.coveragePct - smp.medianCoverage;
      txt = smp.n + ' of the 67 factories studied were ' + r.typology + ', with a median of ' + f0.format(smp.medianCoverage) + '%. This one sits ' +
        (Math.abs(gap) < 1 ? 'right at' : gap > 0 ? 'above' : 'below') + ' that median.' + (smp.n < 5 ? ' Few factories share this type, so read the median loosely.' : '');
    }
    if (state.input.region === 'custom') txt += ' Outside Dhaka and Chattogram, results are an extrapolation.';
    $('miniText').textContent = txt;
    state.selType = r.typology;
  }

  /* ---------- share card ---------- */
  var CARD = { sky: '#cfe5f4', ink: '#0f2438', ink2: '#44586a', card: '#ffffff', water: '#3f8fd8', roof: '#5c7a92', wall: '#dbe8f2',
    zone: { Surplus: ['#1f5fd1', '#dfe9fb', '#1f5fd1'], Balanced: ['#8a5a00', '#fbefd3', '#f2b02e'], Deficit: ['#b0256f', '#f8e1ee', '#b0256f'] } };
  function rr(x, c, X, Y, W, H, R) { x.beginPath(); x.moveTo(X + R, Y); x.arcTo(X + W, Y, X + W, Y + H, R); x.arcTo(X + W, Y + H, X, Y + H, R); x.arcTo(X, Y + H, X, Y, R); x.arcTo(X, Y, X + W, Y, R); x.closePath(); }
  function dropPath(x, cx, top, s) { x.beginPath(); x.moveTo(cx, top); x.bezierCurveTo(cx, top, cx - 10 * s, top + 11.7 * s, cx - 10 * s, top + 18.5 * s); x.arc(cx, top + 18.5 * s, 10 * s, Math.PI, 0, true); x.bezierCurveTo(cx + 10 * s, top + 11.7 * s, cx, top, cx, top); x.closePath(); }
  function wrap(x, text, X, Y, maxW, lh) {
    var words = text.split(' '), line = '', y = Y;
    for (var i = 0; i < words.length; i++) {
      var test = line ? line + ' ' + words[i] : words[i];
      if (x.measureText(test).width > maxW && line) { x.fillText(line, X, y); line = words[i]; y += lh; } else line = test;
    }
    x.fillText(line, X, y); return y;
  }
  function drawCard() {
    var r = state.r, zone = r.coverageBand, Z = CARD.zone[zone];
    var c = $('cardCanvas'), x = c.getContext('2d'), W = 1080, H = 1080;
    var sans = '"Atkinson Hyperlegible Next", system-ui, sans-serif', disp = 'Fredoka, system-ui, sans-serif';
    var g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, CARD.sky); g.addColorStop(1, Z[1]);
    x.fillStyle = g; x.fillRect(0, 0, W, H);
    // rain
    x.strokeStyle = 'rgba(40,104,170,.35)'; x.lineWidth = 3; x.lineCap = 'round';
    var seed = 7; var rnd = function () { seed = (seed * 9301 + 49297) % 233280; return seed / 233280; };
    x.beginPath();
    for (var i = 0; i < 90; i++) { var rx = rnd() * (W + 100), ry = rnd() * H, l = 18 + rnd() * 24; x.moveTo(rx, ry); x.lineTo(rx - l * 0.2, ry + l); }
    x.stroke();
    // skyline
    x.fillStyle = CARD.roof; x.beginPath(); x.moveTo(0, H);
    var base = H - 70; x.lineTo(0, base);
    for (var k = 0; k < 9; k++) { var sx = k * 120; x.lineTo(sx + 120, base - 46); x.lineTo(sx + 120, base); }
    x.lineTo(W, H); x.closePath(); x.fill();
    x.fillStyle = CARD.wall; x.fillRect(0, base, W, 70);
    // brand
    x.fillStyle = CARD.ink; x.font = '600 44px ' + disp; x.textBaseline = 'alphabetic'; x.fillText('Roof Rain Check', 72, 104);
    // rating drops top right
    for (var d = 0; d < 3; d++) {
      dropPath(x, W - 220 + d * 58, 58, 2.1);
      x.fillStyle = d < RATING[zone] ? Z[2] : 'rgba(255,255,255,.7)'; x.fill();
      x.lineWidth = 4; x.strokeStyle = d < RATING[zone] ? Z[0] : CARD.ink2; x.stroke();
    }
    // panel
    var px = 64, py = 140, pw = W - 128, ph = 700;
    x.fillStyle = CARD.ink; rr(x, 0, px + 12, py + 12, pw, ph, 44); x.fill();
    x.fillStyle = CARD.card; rr(x, 0, px, py, pw, ph, 44); x.fill();
    x.lineWidth = 5; x.strokeStyle = CARD.ink; x.stroke();
    // tank
    var tx = px + 56, ty = py + 104, tw = 230, th = 300;
    x.save(); rr(x, 0, tx, ty, tw, th, 40); x.clip();
    x.fillStyle = '#e7f2fa'; x.fillRect(tx, ty, tw, th);
    var lvl = Math.min(r.coveragePct, 100) / 100, wy = ty + th - th * lvl;
    x.fillStyle = CARD.water; x.beginPath(); x.moveTo(tx, wy);
    for (var q = 0; q <= 6; q++) { x.quadraticCurveTo(tx + q * 40 + 20, wy + (q % 2 ? 10 : -10), tx + q * 40 + 40, wy); }
    x.lineTo(tx + tw + 40, ty + th); x.lineTo(tx, ty + th); x.closePath(); x.fill();
    x.restore();
    rr(x, 0, tx, ty, tw, th, 40); x.lineWidth = 7; x.strokeStyle = CARD.ink; x.stroke();
    x.fillStyle = CARD.ink; rr(x, 0, tx + 60, ty - 26, tw - 120, 26, 10); x.fill();
    if (r.coveragePct > 100) { [[tx + 34, ty - 70], [tx + tw - 40, ty - 74], [tx + tw / 2 + 4, ty - 82]].forEach(function (p) { dropPath(x, p[0], p[1], 1.6); x.fillStyle = CARD.water; x.fill(); }); }
    // big number
    var nx = tx + tw + 56, maxW = px + pw - nx - 50;
    var pctText = f0.format(r.coveragePct) + '%', fs = 190;
    x.font = '700 ' + fs + 'px ' + disp; while (x.measureText(pctText).width > maxW && fs > 90) { fs -= 6; x.font = '700 ' + fs + 'px ' + disp; }
    x.fillStyle = CARD.ink; x.fillText(pctText, nx, ty + fs * 0.78);
    x.font = '400 36px ' + sans; x.fillStyle = CARD.ink2;
    var yEnd = wrap(x, 'of this factory’s yearly non-potable water could come from its roof', nx, ty + fs * 0.78 + 58, maxW, 46);
    // zone pill
    var pillY = yEnd + 34, label = zone + ' zone';
    x.font = '600 36px ' + disp; var lw = x.measureText(label).width + 56;
    rr(x, 0, nx, pillY, lw, 60, 30); x.fillStyle = Z[1]; x.fill(); x.lineWidth = 4; x.strokeStyle = Z[0]; x.stroke();
    x.fillStyle = Z[0]; x.fillText(label, nx + 28, pillY + 42);
    // lower facts
    var fy = Math.max(ty + th + 86, pillY + 60 + 66);
    x.fillStyle = CARD.ink; x.font = '600 40px ' + disp;
    x.fillText('Type ' + r.typology + ': ' + r.workforceBand.toLowerCase() + ' workforce, ' + r.roofSize.toLowerCase() + ' roof', px + 56, fy);
    x.font = '400 34px ' + sans; x.fillStyle = CARD.ink2;
    var facts = f0.format(r.harvestM3) + ' m³ of rain a year';
    if (r.emissionKg !== null) facts += '   •   ' + co2(r.emissionKg, r.emissionKg >= 1000) + ' CO₂e avoided';
    x.fillText(facts, px + 56, fy + 54);
    x.font = '400 27px ' + sans;
    wrap(x, 'Theoretical yearly estimate. Storage and dry-season gaps are not modelled.', px + 56, fy + 110, pw - 112, 36);
    // footer
    x.fillStyle = CARD.ink; x.font = '600 32px ' + disp; x.fillText('Check yours: ' + SITE_SHORT, 72, H - 150);
    x.font = '400 24px ' + sans; x.fillStyle = CARD.ink;
    x.fillText('Oeishik, Islam & Bhattacharya (2026), Water Resources and Industry', 72, H - 24);
    return c;
  }
  function cardBlob() {
    return Promise.all([document.fonts.load('700 100px Fredoka'), document.fonts.load('400 30px "Atkinson Hyperlegible Next"')])
      .catch(function () {}).then(function () {
        var c = drawCard();
        return new Promise(function (res) { c.toBlob(res, 'image/png'); });
      });
  }
  function cardName() { return 'roof-rain-check-' + state.r.typology + '-' + Math.round(state.r.coveragePct) + 'pc.png'; }
  function say(t) { $('shareStatus').textContent = t; }
  function flash(btn, t) { var o = btn.dataset.label || btn.textContent; btn.dataset.label = o; btn.textContent = t; say(t); setTimeout(function () { btn.textContent = o; }, 2200); }

  $('dlCard').addEventListener('click', function () {
    var btn = this;
    cardBlob().then(function (b) {
      var url = URL.createObjectURL(b), a = document.createElement('a');
      a.href = url; a.download = cardName(); document.body.appendChild(a); a.click(); a.remove();
      setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
      flash(btn, 'Card downloaded');
    });
  });
  function shareText() { return 'My factory’s roof could cover ' + f0.format(state.r.coveragePct) + '% of its non-potable water (type ' + state.r.typology + ', ' + state.r.coverageBand.toLowerCase() + ' zone). Check yours:'; }
  (function setupShare() {
    try {
      var probe = new File([new Blob(['x'], { type: 'image/png' })], 'x.png', { type: 'image/png' });
      if (navigator.canShare && navigator.canShare({ files: [probe] })) $('shareBtn').hidden = false;
    } catch (e) { /* no file sharing */ }
  })();
  $('shareBtn').addEventListener('click', function () {
    cardBlob().then(function (b) {
      var file = new File([b], cardName(), { type: 'image/png' });
      return navigator.share({ files: [file], title: 'Roof Rain Check', text: shareText() + ' ' + location.href });
    }).catch(function () { /* cancelled */ });
  });
  function copyText(text, btn, done) {
    var ok = function () { flash(btn, done); }, fail = function () { flash(btn, 'Copy failed'); };
    if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(text).then(ok, fail);
    else {
      var ta = document.createElement('textarea'); ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select(); var s = false; try { s = document.execCommand('copy'); } catch (e) {} ta.remove(); s ? ok() : fail();
    }
  }
  $('copyLink').addEventListener('click', function () { copyText(location.href, this, 'Link copied'); });
  $('copyCite').addEventListener('click', function () { copyText($('citation').textContent.replace(/\s+/g, ' ').trim(), this, 'Citation copied'); });

  /* ---------- address bar ---------- */
  function writeUrl() {
    if (!state.input) return;
    var q = new URLSearchParams();
    q.set('w', state.input.workers); q.set('a', state.roofRaw); q.set('u', state.unit); q.set('loc', state.input.region);
    if (state.input.region === 'custom') q.set('p', state.input.rainfallMm);
    if (changedAssumptions()) { q.set('us', state.a.usableFraction); q.set('c', state.a.runoffCoefficient); q.set('l', state.a.litresPerPersonPerDay); q.set('days', state.a.workingDays); }
    try { history.replaceState(null, '', '?' + q.toString() + location.hash); } catch (e) {}
  }
  function readUrl() {
    var q = new URLSearchParams(location.search);
    ['us', 'c', 'l', 'days'].forEach(function (k, i) {
      var key = ['usableFraction', 'runoffCoefficient', 'litresPerPersonPerDay', 'workingDays'][i];
      if (q.has(k) && isFinite(Number(q.get(k)))) state.a[key] = Number(q.get(k));
    });
    if (!q.has('w') || !q.has('a')) return;
    $('workers').value = q.get('w'); $('roof').value = q.get('a');
    setRadio('u', q.get('u') === 'm2' ? 'm2' : 'sft');
    setRadio('loc', ['dhaka', 'chattogram', 'custom'].indexOf(q.get('loc')) >= 0 ? q.get('loc') : 'dhaka');
    if (q.has('p')) $('rainMm').value = q.get('p');
    $('rainBox').hidden = radio('loc') !== 'custom';
    var f = readForm(), r = RWH.screen(f.input, state.a);
    if (r.ok) { state.input = f.input; state.unit = f.unit; state.roofRaw = f.roof; state.r = r; renderResult(false); }
  }

  /* ---------- types ---------- */
  function renderTypes() {
    if (!state.selType) state.selType = 'T4';
    var html = '<span></span>';
    SIZES.forEach(function (s) { html += '<div class="hd">' + s[0] + ' roof<small>' + s[1] + '</small></div>'; });
    BANDS.forEach(function (b, ri) {
      html += '<div class="rh">' + b[0] + '<small>' + b[1] + '</small></div>';
      SIZES.forEach(function (s, ci) {
        var id = 'T' + (ri * 3 + ci + 1), smp = RWH.SAMPLE[id];
        var z = smp.n ? RWH.coverageBand(smp.medianCoverage) : null;
        html += '<button type="button" class="tcell ' + (z ? 'z-' + z : 'none') + '" data-t="' + id + '" aria-pressed="' + (id === state.selType) + '">' +
          '<span class="tid">' + id + '</span>' +
          (z ? '<span class="tmed">' + f0.format(smp.medianCoverage) + '%</span><span class="tn">' + smp.n + ' factor' + (smp.n === 1 ? 'y' : 'ies') + '<span class="sr">, ' + z.toLowerCase() + ' zone</span></span>'
             : '<span class="tmed">Not seen</span><span class="tn">0 factories</span>') +
          '</button>';
      });
    });
    $('tgrid').innerHTML = html;
    $('tgrid').querySelectorAll('.tcell').forEach(function (b) {
      b.addEventListener('click', function () {
        state.selType = b.dataset.t;
        $('tgrid').querySelectorAll('.tcell').forEach(function (o) { o.setAttribute('aria-pressed', String(o === b)); });
        renderTypeDetail();
      });
    });
    renderTypeDetail();
  }
  function renderTypeDetail() {
    var id = state.selType, i = Number(id.slice(1)) - 1, b = BANDS[Math.floor(i / 3)], s = SIZES[i % 3], smp = RWH.SAMPLE[id];
    var z = smp.n ? RWH.coverageBand(smp.medianCoverage) : null;
    var h = '<h2>' + id + ': ' + b[0].toLowerCase() + ' workforce, ' + s[0].toLowerCase() + ' roof</h2>' +
      '<p class="tsub">' + b[1].charAt(0).toUpperCase() + b[1].slice(1) + ', roof ' + s[1] + '</p>';
    if (z) h += '<div class="tfig z-' + z + '"><span class="drops">' + dropsSvg(RATING[z], 3) + '</span><b>' + f0.format(smp.medianCoverage) + '%</b><span>median, ' + smp.n + ' of 67 factories<br>' + z + ' zone</span></div>';
    h += '<p>' + TYPE_TEXT[id] + '</p>';
    if (state.r && state.r.typology === id) h += '<p><b>The factory you checked is this type.</b> <a href="#result" data-go="result">Back to your result</a></p>';
    $('tdetail').className = 'tdetail' + (z ? ' z-' + z : '');
    $('tdetail').innerHTML = h;
  }

  /* ---------- assumptions ---------- */
  function fillAssumptions() { $('aU').value = state.a.usableFraction; $('aC').value = state.a.runoffCoefficient; $('aL').value = state.a.litresPerPersonPerDay; $('aD').value = state.a.workingDays; }
  function onAssume() {
    var a = { usableFraction: num('aU'), runoffCoefficient: num('aC'), litresPerPersonPerDay: num('aL'), workingDays: num('aD') };
    var ok = a.usableFraction > 0 && a.usableFraction <= 1 && a.runoffCoefficient > 0 && a.runoffCoefficient <= 1 && a.litresPerPersonPerDay > 0 && a.workingDays >= 1 && a.workingDays <= 366;
    if (!ok) { $('aNote').textContent = 'Shares must be between 0 and 1, litres above 0 and days between 1 and 366.'; $('aNote').className = 'assume-note changed'; return; }
    state.a = a;
    var ch = changedAssumptions();
    $('aNote').textContent = ch ? 'Changed from the paper. Results now use your values.' : 'These are the paper’s values.';
    $('aNote').className = 'assume-note' + (ch ? ' changed' : '');
    if (state.input) { state.r = RWH.screen(state.input, state.a); renderResult(false); writeUrl(); }
  }
  ['aU', 'aC', 'aL', 'aD'].forEach(function (id) { $(id).addEventListener('input', onAssume); });
  $('resetA').addEventListener('click', function () { state.a = Object.assign({}, P); fillAssumptions(); onAssume(); });

  /* ---------- feedback ---------- */
  $('fbHow').textContent = FEEDBACK_ENDPOINT
    ? 'Your feedback goes straight to the research team.'
    : 'Sending opens your email app with the message filled in; press send there to finish.';
  $('rate').addEventListener('change', function () {
    var v = Number(radio('rating')) || 0;
    this.className = 'rate' + (v ? ' has-' + v : '');
    $('rateWord').textContent = RATE_WORDS[v];
  });
  $('fbForm').addEventListener('submit', function (e) {
    e.preventDefault();
    var data = {
      rating: radio('rating') || '', role: $('fbRole').value, worked: $('fbGood').value.trim(), problems: $('fbBad').value.trim(),
      email: $('fbEmail').value.trim(), contact: $('fbContact').checked ? 'yes' : 'no',
      lastResultType: state.r ? state.r.typology + ' (' + state.r.coverageBand + ')' : 'none', page: SITE
    };
    var msg = '';
    if (!data.rating && !data.worked && !data.problems) msg = 'Pick a rating or write a comment first.';
    else if (data.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email)) msg = 'That email address looks incomplete.';
    else if (data.contact === 'yes' && !data.email) msg = 'Add your email so we can reply, or untick the box.';
    $('fbMsg').textContent = msg;
    if (msg) return;
    var done = function (text) {
      $('fbForm').hidden = true; $('fbDone').hidden = false; $('fbDoneText').textContent = text; $('fbDone').focus();
    };
    var mail = function () {
      var body = 'Rating: ' + (data.rating || '-') + ' of 5\nRole: ' + (data.role || '-') + '\n\nWhat worked:\n' + (data.worked || '-') +
        '\n\nWhat was confusing, broken or missing:\n' + (data.problems || '-') + '\n\nContact me: ' + data.contact + (data.email ? ' (' + data.email + ')' : '') +
        '\nLast result: ' + data.lastResultType + '\n';
      location.href = 'mailto:' + FEEDBACK_EMAIL + '?subject=' + encodeURIComponent('Roof Rain Check feedback') + '&body=' + encodeURIComponent(body);
      done('Your email app should have opened with the message ready. Press send there to finish.');
    };
    if (!FEEDBACK_ENDPOINT) { mail(); return; }
    $('fbSend').disabled = true;
    fetch(FEEDBACK_ENDPOINT, { method: 'POST', headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' }, body: JSON.stringify(data) })
      .then(function (res) { if (!res.ok) throw new Error(res.status); done('Your feedback is with the research team.'); })
      .catch(function () { $('fbSend').disabled = false; mail(); });
  });

  /* ---------- start ---------- */
  document.querySelectorAll('[data-go]').forEach(function (a) {
    a.addEventListener('click', function () { if (location.hash === '#' + a.dataset.go) route(true); });
  });
  $('tabResult').classList.add('dim');
  document.querySelectorAll('.legend .drops-s').forEach(function (el) {
    var z = el.className.match(/z-(\w+)/)[1]; el.innerHTML = dropsSvg(RATING[z], 3);
  });
  $('checkForm').addEventListener('input', function () { $('formMsg').textContent = ''; });
  $('fbForm').addEventListener('input', function () { $('fbMsg').textContent = ''; });
  $('rate').addEventListener('change', function () { $('fbMsg').textContent = ''; });
  fillAssumptions();
  readUrl();
  applyTheme(document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light');
  rain.size();
  route(false);
})();
