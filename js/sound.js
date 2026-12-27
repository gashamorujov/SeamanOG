/* SeamanOG — Peşəkar səs sistemi (Web Audio API).
   Xarici səs faylı tələb etmir: bütün səslər brauzerdə sintez olunur.

   5 SƏS PAKETİ (admin paneldə “Səslər” bölməsindən dəyişir, bütün istifadəçilərə dərhal tətbiq olunur):
     crystal  — Kristal: şüşə kimi təmiz, parlaq zənglər
     soft     — Yumşaq: marimba/taxta tonları, çox sakit
     marine   — Dəniz: gəmi zəngi, sonar və duman buynuzu
     aqua     — Aqua: su damcıları və qabarcıqlar
     gtamenu  — GTA Menyu
   Hər paketdə eyni hadisələr var: tap, select, nav, open, correct, wrong, finish, tick, error.
   NƏTİCƏ SƏSİ: SFX.result(faiz, ms) — faiz halqası dolarkən səs eyni əyri ilə yüksəlir, dolanda isə nəticənin
   səviyyəsinə (90+ / 75+ / 50+ / aşağı) uyğun final səsi çalınır.

   TOXUNUŞ QAYDASI: səs yalnız düymə / kart / seçim kimi interaktiv elementə BASILIB buraxıldıqda (click) çıxır.
   Ekrana boş toxunuş, sürüşdürmə (scroll) və uzun basma səs vermir — telefonda ekranı sürüşdürəndə səs çıxmır.

   İstifadə: SFX.play('tap' | 'select' | 'nav' | 'open' | 'correct' | 'wrong' | 'finish' | 'tick' | 'error') */
(function () {
  'use strict';
  var KEY = 'seamanog_sound';
  var DEFAULT = { pack: 'crystal', vol: 80, ui: true, answer: true, tick: true, vibe: true };
  var CAT = { tap: 'ui', select: 'ui', nav: 'ui', open: 'ui', correct: 'answer', wrong: 'answer', finish: 'answer', error: 'answer', tick: 'tick', go: 'tick', mode: 'ui', pick: 'ui', next: 'ui', prev: 'ui', start: 'ui', result: 'answer' };
  var FALLBACK = { mode: 'select', pick: 'select', next: 'nav', prev: 'nav', start: 'open' };
  var enabled = true;
  try { enabled = localStorage.getItem(KEY) !== 'off'; } catch (e) {}
  var cfg = Object.assign({}, DEFAULT);

  var ctx = null, master = null, reverbIn = null, noiseBuf = null, lastPlay = 0, lastName = '', W = 0;

  /* ---------- Audio mühərriki ---------- */
  function ensure(force) {
    if (!enabled && !force) return null;
    try {
      if (!ctx) {
        var AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return null;
        ctx = new AC();
        master = ctx.createGain();
        var lim = ctx.createDynamicsCompressor();             /* limiter: yüksək səsdə cızıltı olmasın */
        lim.threshold.value = -10; lim.knee.value = 8; lim.ratio.value = 10; lim.attack.value = 0.002; lim.release.value = 0.15;
        master.connect(lim); lim.connect(ctx.destination);
        /* yüngül otaq akustikası (reverb): sintez olunmuş impuls cavabı */
        var len = Math.floor(ctx.sampleRate * 1.3), imp = ctx.createBuffer(2, len, ctx.sampleRate);
        for (var ch = 0; ch < 2; ch++) { var d = imp.getChannelData(ch); for (var i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.6); }
        var conv = ctx.createConvolver(); conv.buffer = imp;
        reverbIn = ctx.createGain(); reverbIn.connect(conv); conv.connect(master);
        /* ağ küy bufferi (klik / whoosh üçün) */
        var nl = ctx.sampleRate; noiseBuf = ctx.createBuffer(1, nl, ctx.sampleRate);
        var nd = noiseBuf.getChannelData(0); for (var j = 0; j < nl; j++) nd[j] = Math.random() * 2 - 1;
      }
      master.gain.value = Math.max(0, Math.min(100, cfg.vol)) / 100 * 1.25;
      if (ctx.state === 'suspended') ctx.resume();
      return ctx;
    } catch (e) { return null; }
  }

  function dest(g, wet) {
    g.connect(master);
    if (reverbIn && wet > 0) { var s = ctx.createGain(); s.gain.value = wet; g.connect(s); s.connect(reverbIn); }
  }

  /* Əsas ton: a = attack, to = tezlik sürüşməsi, lp = aşağı keçid filtri, det = detune */
  function voice(type, f, t, dur, peak, o) {
    o = o || {};
    var osc = ctx.createOscillator(), g = ctx.createGain(), a = o.a || 0.004;
    osc.type = type; osc.frequency.setValueAtTime(f, t);
    if (o.to) osc.frequency.exponentialRampToValueAtTime(o.to, t + dur * (o.slideT || 1));
    if (o.det) osc.detune.value = o.det;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(Math.max(peak, 0.0002), t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    if (o.lp) {
      var fl = ctx.createBiquadFilter(); fl.type = 'lowpass'; fl.frequency.setValueAtTime(o.lp, t); fl.Q.value = o.q || 0.7;
      if (o.lpTo) fl.frequency.exponentialRampToValueAtTime(o.lpTo, t + dur);
      osc.connect(fl); fl.connect(g);
    } else osc.connect(g);
    dest(g, o.wet != null ? o.wet : W);
    osc.start(t); osc.stop(t + dur + 0.06);
  }

  /* Qısa küy partlayışı — klik / hava səsi */
  function hit(t, dur, peak, freq, type, q, o) {
    o = o || {};
    var src = ctx.createBufferSource(); src.buffer = noiseBuf; src.loop = true;
    var f = ctx.createBiquadFilter(); f.type = type || 'bandpass'; f.frequency.setValueAtTime(freq, t); f.Q.value = q || 1;
    if (o.to) f.frequency.exponentialRampToValueAtTime(o.to, t + dur);
    var g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(Math.max(peak, 0.0002), t + (o.a || 0.002));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f); f.connect(g); dest(g, o.wet != null ? o.wet : W * 0.5);
    src.start(t, Math.random() * 0.5); src.stop(t + dur + 0.05);
  }

  /* FM zəng: təmiz, şüşə kimi tembr */
  function fm(f, t, dur, peak, ratio, idx, o) {
    o = o || {};
    var car = ctx.createOscillator(), mod = ctx.createOscillator(), mg = ctx.createGain(), g = ctx.createGain();
    car.type = 'sine'; mod.type = 'sine'; car.frequency.value = f; mod.frequency.value = f * ratio;
    mg.gain.setValueAtTime(idx * f, t); mg.gain.exponentialRampToValueAtTime(Math.max(f * 0.02, 1), t + dur * 0.7);
    mod.connect(mg); mg.connect(car.frequency);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(peak, t + 0.003); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    car.connect(g); dest(g, o.wet != null ? o.wet : W);
    car.start(t); mod.start(t); car.stop(t + dur + 0.06); mod.stop(t + dur + 0.06);
  }

  /* Marimba / taxta: əsas ton + 4x və 10x üst tonlar, çox qısa */
  function wood(f, t, dur, peak, o) {
    voice('sine', f, t, dur, peak, { a: 0.002, wet: o && o.wet });
    voice('sine', f * 4, t, dur * 0.22, peak * 0.32, { a: 0.001, wet: o && o.wet });
    voice('sine', f * 10, t, 0.025, peak * 0.1, { a: 0.001, wet: 0 });
    hit(t, 0.02, peak * 0.35, f * 3, 'bandpass', 2, { wet: 0 });
  }

  /* Metal / gəmi zəngi: qeyri-harmonik üst tonlar */
  function metal(f, t, dur, peak, o) {
    var P = [[1, 1, 1], [2.76, 0.5, 0.7], [5.4, 0.26, 0.45], [8.93, 0.12, 0.28]];
    for (var i = 0; i < P.length; i++) voice('sine', f * P[i][0], t, dur * P[i][2], peak * P[i][1], { a: 0.002, wet: o && o.wet });
    hit(t, 0.012, peak * 0.5, f * 4, 'highpass', 0.8, { wet: 0 });
  }

  /* ---------- 5 səs paketi ---------- */
  var PACKS = {
    crystal: {
      name: 'Crystal', desc: 'Şüşə kimi təmiz, parlaq zənglər', wet: 0.24, bf: 740, oct: 1.5,
      blip: function (t, f) { fm(f, t, 0.14, 0.09, 2, 1.0); },
      tap: function (t) { hit(t, 0.022, 0.16, 5200, 'highpass', 0.7, { wet: 0 }); voice('sine', 2400, t, 0.05, 0.16, { to: 1700, a: 0.001 }); },
      select: function (t) { fm(1568, t, 0.22, 0.2, 2, 1.4); voice('sine', 3136, t, 0.08, 0.05); },
      nav: function (t) { voice('sine', 880, t, 0.08, 0.13, { to: 1180 }); hit(t, 0.06, 0.04, 3400, 'bandpass', 1.5, { to: 1400 }); },
      open: function (t) { fm(1046.5, t, 0.2, 0.18, 2, 1.2); fm(1568, t + 0.075, 0.3, 0.18, 2, 1.2); },
      correct: function (t) { fm(1318.5, t, 0.5, 0.24, 2, 1.1); fm(1661.2, t + 0.08, 0.55, 0.22, 2, 1.1); voice('sine', 2637, t + 0.08, 0.3, 0.05); },
      wrong: function (t) { voice('sine', 311, t, 0.34, 0.26, { to: 233, lp: 900, wet: 0.1 }); fm(392, t, 0.26, 0.08, 1.41, 2.4, { wet: 0.05 }); },
      finish: function (t) { [1046.5, 1318.5, 1568, 2093].forEach(function (f, i) { fm(f, t + i * 0.1, 0.7 - i * 0.04, 0.2, 2, 1.1); }); },
      tick: function (t) { voice('sine', 2600, t, 0.025, 0.1, { a: 0.001, wet: 0 }); },
      error: function (t) { voice('sine', 392, t, 0.16, 0.2, { to: 330, lp: 1200 }); voice('sine', 294, t + 0.13, 0.22, 0.2, { to: 247, lp: 1000 }); }
    },
    soft: {
      name: 'Soft', desc: 'Yumşaq marimba və taxta tonları, çox sakit', wet: 0.09, bf: 392, oct: 1.6,
      blip: function (t, f) { wood(f, t, 0.11, 0.1); },
      tap: function (t) { voice('sine', 760, t, 0.04, 0.2, { to: 520, a: 0.001, wet: 0 }); hit(t, 0.018, 0.08, 1700, 'bandpass', 2, { wet: 0 }); },
      select: function (t) { wood(659.3, t, 0.2, 0.22); },
      nav: function (t) { wood(523.3, t, 0.12, 0.14); },
      open: function (t) { wood(523.3, t, 0.18, 0.2); wood(784, t + 0.08, 0.26, 0.2); },
      correct: function (t) { wood(784, t, 0.3, 0.24); wood(987.8, t + 0.07, 0.3, 0.22); wood(1174.7, t + 0.14, 0.4, 0.22); },
      wrong: function (t) { wood(233.1, t, 0.36, 0.3, { wet: 0.05 }); wood(207.7, t + 0.12, 0.42, 0.28, { wet: 0.05 }); },
      finish: function (t) { [523.3, 587.3, 659.3, 784, 880, 1046.5].forEach(function (f, i) { wood(f, t + i * 0.085, 0.5, 0.2); }); },
      tick: function (t) { voice('sine', 1250, t, 0.03, 0.14, { a: 0.001, wet: 0 }); hit(t, 0.012, 0.06, 2400, 'bandpass', 3, { wet: 0 }); },
      error: function (t) { wood(185, t, 0.24, 0.3, { wet: 0.04 }); wood(185, t + 0.14, 0.3, 0.3, { wet: 0.04 }); }
    },
    marine: {
      name: 'Marine', desc: 'Gəmi zəngi, sonar və duman buynuzu', wet: 0.3, bf: 520, oct: 1.3,
      blip: function (t, f) { voice('sine', f, t, 0.16, 0.1, { a: 0.003 }); voice('sine', f * 2.01, t, 0.07, 0.03, { a: 0.002 }); },
      tap: function (t) { metal(1760, t, 0.12, 0.1, { wet: 0.08 }); },
      select: function (t) { voice('sine', 1040, t, 0.34, 0.2, { a: 0.003 }); voice('sine', 1040, t + 0.13, 0.3, 0.07, { a: 0.003 }); },
      nav: function (t) { voice('sine', 420, t, 0.09, 0.2, { to: 900, a: 0.002, wet: 0.12 }); hit(t, 0.05, 0.03, 2400, 'bandpass', 2, { wet: 0 }); },
      open: function (t) { this.nav(t); },
      correct: function (t) { voice('sine', 660, t, 0.14, 0.18, { a: 0.006 }); voice('sine', 990, t + 0.09, 0.26, 0.18, { a: 0.006 }); },
      wrong: function (t) { voice('sine', 330, t, 0.16, 0.2, { a: 0.008 }); voice('sine', 247, t + 0.11, 0.28, 0.2, { a: 0.008 }); },
      finish: function (t) { [0, 0.2, 0.4].forEach(function (d, i) { metal(784 * [1, 1.25, 1.5][i], t + d, 0.9, 0.2); }); voice('sine', 1568, t + 0.8, 0.9, 0.18, { a: 0.005 }); },
      tick: function (t) { voice('sine', 1500, t, 0.03, 0.1, { a: 0.001, wet: 0.1 }); },
      error: function (t) { voice('sine', 294, t, 0.1, 0.2, { a: 0.006 }); voice('sine', 294, t + 0.14, 0.16, 0.2, { a: 0.006 }); }
    },
    aqua: {
      name: 'Aqua', desc: 'Su damcıları və yumşaq qabarcıqlar', wet: 0.22, bf: 420, oct: 1.7,
      blip: function (t, f) { voice('sine', f, t, 0.09, 0.12, { to: f * 1.5, slideT: 0.6, a: 0.002 }); },
      tap: function (t) { voice('sine', 620, t, 0.07, 0.2, { to: 1250, slideT: 0.55, a: 0.002 }); },
      select: function (t) { voice('sine', 760, t, 0.12, 0.2, { to: 1620, slideT: 0.5, a: 0.002 }); voice('sine', 1520, t + 0.05, 0.1, 0.06, { to: 2300, a: 0.002 }); },
      nav: function (t) { voice('sine', 480, t, 0.08, 0.16, { to: 820, slideT: 0.6, a: 0.002 }); hit(t, 0.05, 0.025, 2600, 'bandpass', 2, { wet: 0 }); },
      open: function (t) { voice('sine', 520, t, 0.1, 0.18, { to: 1000, slideT: 0.5, a: 0.002 }); voice('sine', 780, t + 0.09, 0.14, 0.18, { to: 1560, slideT: 0.5, a: 0.002 }); },
      correct: function (t) { [660, 880, 1175].forEach(function (f, i) { voice('sine', f, t + i * 0.085, 0.2, 0.2, { to: f * 1.9, slideT: 0.4, a: 0.002 }); voice('sine', f * 3, t + i * 0.085, 0.07, 0.04, { a: 0.001 }); }); },
      wrong: function (t) { voice('sine', 330, t, 0.3, 0.26, { to: 150, slideT: 0.9, a: 0.004, wet: 0.12 }); hit(t, 0.14, 0.05, 500, 'lowpass', 1, { to: 180 }); },
      finish: function (t) { [523, 659, 784, 988, 1175, 1568].forEach(function (f, i) { voice('sine', f, t + i * 0.08, 0.24, 0.17, { to: f * 1.6, slideT: 0.4, a: 0.002 }); }); voice('sine', 2093, t + 0.5, 0.7, 0.07, { a: 0.004 }); },
      tick: function (t) { voice('sine', 1500, t, 0.03, 0.12, { to: 1900, a: 0.001, wet: 0.05 }); },
      error: function (t) { voice('sine', 300, t, 0.14, 0.22, { to: 180, a: 0.003 }); voice('sine', 260, t + 0.15, 0.18, 0.22, { to: 140, a: 0.003 }); }
    },

  };

  /* ---------- Fayl səsləri (js/gta-sfx.js) ---------- */
  var clips = {};
  function clip(id, t, from, len, gain, rate) {
    var off = Math.max(0, t - ctx.currentTime);
    function go(buf) {
      var src = ctx.createBufferSource(), g = ctx.createGain();
      src.buffer = buf; src.playbackRate.value = rate || 1; g.gain.value = gain; src.connect(g); dest(g, 0);
      if (id === 'sa' && buf.lead === undefined) { var d = buf.getChannelData(0), n = 0; while (n < d.length && Math.abs(d[n]) < 0.03) n++; buf.lead = n / buf.sampleRate; }
      src.start(ctx.currentTime + off, id === 'sa' ? buf.lead + (from || 0) : from || 0, len || buf.duration);
    }
    var c = clips[id];
    if (c && c.duration) return go(c);
    if (!window.GTA_SFX) return;
    if (!c) c = clips[id] = new Promise(function (ok, no) {
      var bin = atob(window.GTA_SFX[id]), a = new Uint8Array(bin.length);
      for (var i = 0; i < bin.length; i++) a[i] = bin.charCodeAt(i);
      ctx.decodeAudioData(a.buffer, ok, no);
    }).then(function (buf) { return (clips[id] = buf); });
    c.then(go).catch(function () {});
  }
  /* GTA Menyu: menyu klikləri fayldan, cavab və sayım səsləri sadə, yumşaq tonlardır */
  function sa(t, rate, len, gain) { clip('sa', t, 0, len || 0.17, gain || 1.1, rate); }
  function note(f, t, dur, peak) { voice('triangle', f, t, dur, peak, { a: 0.006, lp: 2600, wet: 0.08 }); voice('sine', f * 2, t, dur * 0.5, peak * 0.18, { a: 0.004, wet: 0.05 }); }
  PACKS.gtamenu = {
    name: 'GTA Menyu', desc: 'GTA menyu və San Andreas səsləri bir paketdə', wet: 0.12, bf: 440, oct: 1.4,
    tap: function (t) { clip('menu', t, 0, 0, 2.2); },
    select: function (t) { clip('menu', t, 0, 0, 2.6); },
    nav: function (t) { sa(t, 1); },
    open: function (t) { sa(t, 1); sa(t + 0.09, 1.5); },
    /* rejim, variant, Əvvəlki / Növbəti = bölmə açılışı səsi */
    mode: function (t) { this.open(t); },
    start: function (t) { this.open(t); },
    pick: function (t) { this.open(t); },
    next: function (t) { this.open(t); },
    prev: function (t) { this.open(t); },
    correct: function (t) { clip('menu', t, 0, 0, 1.2); note(659.3, t + 0.02, 0.16, 0.2); note(987.8, t + 0.11, 0.34, 0.2); },
    wrong: function (t) { clip('menu', t, 0, 0, 1.2); note(311.1, t + 0.02, 0.18, 0.22); note(233.1, t + 0.13, 0.34, 0.22); },
    finish: function (t) { [1, 1.26, 1.5, 2].forEach(function (r, i) { sa(t + i * 0.12, r); }); },
    tick: function (t) { voice('sine', 880, t, 0.11, 0.2, { a: 0.003, wet: 0.04 }); voice('sine', 1760, t, 0.05, 0.05, { a: 0.002, wet: 0 }); },
    go: function (t) { voice('sine', 1318.5, t, 0.45, 0.2, { a: 0.006, wet: 0.14 }); voice('sine', 1975.5, t, 0.3, 0.06, { a: 0.006 }); },
    error: function (t) { note(196, t, 0.12, 0.22); note(196, t + 0.15, 0.2, 0.22); },
    blip: function (t, f) { sa(t, Math.max(0.6, Math.min(2.2, f / 440)), 0.07, 0.5); }
  };

  var PACK_IDS = Object.keys(PACKS);

  /* ---------- Ayarlar ---------- */
  function norm(s) {
    s = s || {};
    if (['gtasa', 'metro', 'console', 'cyber'].indexOf(s.pack) >= 0) s = Object.assign({}, s, { pack: 'gtamenu' });
    var v = Number(s.vol);
    return {
      pack: PACKS[s.pack] ? s.pack : DEFAULT.pack,
      vol: isFinite(v) ? Math.max(0, Math.min(100, Math.round(v))) : DEFAULT.vol,
      ui: s.ui !== false, answer: s.answer !== false, tick: s.tick !== false, vibe: s.vibe !== false
    };
  }
  /* Səs paketi yalnız admin paneldən seçilir */
  try { localStorage.removeItem('seamanog_sound_user'); } catch (e) {}
  function configure(s) { cfg = norm(s); if (master) master.gain.value = cfg.vol / 100 * 1.25; }

  /* ---------- Çalma ---------- */
  function run(pack, name, force) {
    var c = ensure(force); var P = PACKS[pack]; if (P && !P[name]) name = FALLBACK[name];
    if (!c || !P || !P[name]) return;
    W = PACKS[pack].wet;
    try { P[name](c.currentTime + 0.005); } catch (e) {}
  }
  function play(name) {
    if (!enabled || !CAT[name] || !cfg[CAT[name]] || cfg.vol <= 0) return;
    var now = performance.now();
    if (name === lastName && now - lastPlay < 60) return;      /* eyni səsin üst-üstə düşməsinə qarşı */
    lastPlay = now; lastName = name;
    run(cfg.pack, name, false);
  }
  /* Admin üçün sınaq: istifadəçi səsi söndürsə də, kateqoriya bağlı olsa da çalır */
  function preview(pack, name) { lastPlay = performance.now(); run(pack || cfg.pack, name, true); }

  /* ---------- Nəticə səsi ----------
     Faiz halqası dolarkən (countUp ilə eyni ease-out əyrisi) yüksələn zərbələr çalınır,
     dolduqdan sonra nəticə səviyyəsinə uyğun final səsi gəlir.
     pct ≥ 90: tam fanfar · ≥ 75: qələbə · ≥ 50: təsdiq · aşağı: yumşaq “təkrar et” siqnalı. */
  function result(pct, ms) {
    if (!enabled || !cfg.answer || cfg.vol <= 0) return;
    pct = Math.max(0, Math.min(100, Number(pct) || 0)); ms = ms > 200 ? ms : 1600;
    var c = ensure(false); if (!c) return;
    var P = PACKS[cfg.pack]; if (!P) return;
    W = P.wet;
    var dur = ms / 1000, t0 = c.currentTime + 0.03, span = 0.35 + 0.65 * pct / 100;
    lastPlay = performance.now(); lastName = 'result';
    try {
      var N = pct <= 0 ? 0 : Math.max(8, Math.min(34, Math.round(pct / 3)));
      for (var i = 1; i <= N; i++) {
        var u = i / N, tau = 1 - Math.cbrt(1 - u);                 /* countUp: p = 1-(1-τ)^3 */
        P.blip(t0 + tau * dur, P.bf * Math.pow(2, P.oct * u * span), u);
      }
      if (N) {                                                       /* altdan yüksələn yumşaq “dolma” tonu */
        var o = c.createOscillator(), g = c.createGain(), fl = c.createBiquadFilter();
        o.type = 'triangle'; fl.type = 'lowpass'; fl.frequency.value = 1800;
        var f0 = P.bf / 2, f1 = f0 * Math.pow(2, P.oct * span);
        o.frequency.setValueAtTime(f0, t0);
        for (var k = 1; k <= 12; k++) { var uu = k / 12; o.frequency.exponentialRampToValueAtTime(f0 * Math.pow(f1 / f0, uu), t0 + (1 - Math.cbrt(1 - uu)) * dur); }
        g.gain.setValueAtTime(0.0001, t0); g.gain.linearRampToValueAtTime(0.045, t0 + 0.12);
        g.gain.setValueAtTime(0.045, t0 + dur - 0.05); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur + 0.12);
        o.connect(fl); fl.connect(g); dest(g, W * 0.4); o.start(t0); o.stop(t0 + dur + 0.2);
      }
      var te = t0 + dur + 0.02;
      if (pct >= 90) { P.finish(te); P.correct(te + 0.32); }
      else if (pct >= 75) P.finish(te);
      else if (pct >= 50) P.correct(te);
      else P.wrong(te);
    } catch (e) {}
  }
  /* Admin sınağı: səviyyəni seçib eyni ardıcıllığı çalır (istifadəçi ayarlarından asılı olmayaraq) */
  function previewResult(pack, pct) {
    var keep = { en: enabled, c: cfg };
    enabled = true; cfg = Object.assign({}, cfg, { answer: true, vol: Math.max(cfg.vol, 1) });
    var oldPack = cfg.pack; cfg.pack = pack || oldPack;
    try { ensure(true); result(pct, 1600); } finally { enabled = keep.en; cfg = keep.c; }
  }

  /* Peçat səsi: qısa hava axını → ağır zərbə → rezinin kağıza şappıltısı → masanın əks-sədası.
     Zərbə anı animasiya ilə eyni audio saatına bağlanır. */
  function stamp(hitAt) {
    if (!enabled || !cfg.answer || cfg.vol <= 0) return;
    var c = ensure(false); if (!c) return;
    var h = c.currentTime + (hitAt || 0.36);
    lastPlay = performance.now(); lastName = 'stamp';
    try {
      hit(h - 0.17, 0.17, 0.09, 300, 'bandpass', 0.8, { to: 2200, a: 0.15, wet: 0.02 });
      voice('sine', 150, h, 0.36, 1, { to: 36, a: 0.001, wet: 0.05 });
      voice('triangle', 85, h, 0.24, 0.65, { to: 45, a: 0.001, wet: 0.04 });
      hit(h, 0.028, 0.75, 2600, 'highpass', 0.7, { a: 0.001, wet: 0.1 });
      hit(h, 0.09, 0.8, 750, 'bandpass', 1.1, { a: 0.001, wet: 0.16 });
      hit(h + 0.012, 0.16, 0.35, 260, 'lowpass', 0.8, { wet: 0.08 });
      wood(190, h + 0.004, 0.12, 0.3, { wet: 0.18 });
      /* rezinin kağızdan qopması */
      hit(h + 0.19, 0.035, 0.16, 2100, 'bandpass', 2.5, { wet: 0.04 });
    } catch (e) {}
  }

  function setEnabled(v) {
    enabled = !!v;
    try { localStorage.setItem(KEY, enabled ? 'on' : 'off'); } catch (e) {}
    syncBtn();
    if (enabled) play('select');
  }
  function syncBtn() {
    var b = document.getElementById('soundBtn'); if (!b) return;
    b.classList.toggle('off', !enabled);
    b.setAttribute('aria-pressed', enabled ? 'true' : 'false');
    b.title = enabled ? 'Səsi söndür' : 'Səsi yandır';
    var on = b.querySelector('.ic-on'), off = b.querySelector('.ic-off');
    if (on) on.style.display = enabled ? '' : 'none';
    if (off) off.style.display = enabled ? 'none' : '';
  }
  function vibrate(p) { try { if (cfg.vibe && navigator.vibrate) navigator.vibrate(p); } catch (e) {} }

  /* ---------- Ümumi toxunuş səsi ----------
     Yalnız tam “klik” (basıb buraxma) olduqda və yalnız interaktiv elementdə. Sürüşdürmə/boş toxunuş səssizdir.
     Elementin öz səsi (düzgün/səhv/nav…) artıq çalıbsa təkrar “tap” çalınmır. */
  var SEL = 'button, a[href], [role="button"], [role="menuitemradio"], [role="radio"], [role="switch"], .opt, .cat, .topic, .tab, .pal button, .sw, summary, label.chk';
  document.addEventListener('click', function (e) {
    if (!e.isTrusted) return;                                  /* proqramla çağırılan kliklər səs vermir */
    var t = e.target.closest && e.target.closest(SEL);
    if (!t || t.disabled || t.getAttribute('aria-disabled') === 'true') return;
    if (e.target.closest('input[type="text"], input[type="search"], textarea, select')) return;
    if (performance.now() - lastPlay < 130) return;
    play('tap');
  });

  /* Brauzer səsi yalnız istifadəçi jestindən sonra açır — ilk toxunuşda mühərriki hazırla (səssiz) */
  function unlock() { ensure(); }
  document.addEventListener('pointerup', unlock, { once: true, passive: true });

  document.addEventListener('DOMContentLoaded', function () {
    var b = document.getElementById('soundBtn');
    if (b) b.addEventListener('click', function () { setEnabled(!enabled); });
    syncBtn();
    /* Admin ayarları (Store) — dəyişəndə dərhal tətbiq olunur */
    if (window.Store) {
      var apply = function () { configure(window.Store.sound); };
      apply(); window.Store.subscribe(apply);
    }
  });

  window.SFX = {
    play: play, stamp: stamp, preview: preview, result: result, previewResult: previewResult, vibrate: vibrate,
    get enabled() { return enabled; },
    setEnabled: setEnabled, configure: configure,
    get config() { return Object.assign({}, cfg); },
    defaults: DEFAULT, normalize: norm,
    packs: PACK_IDS.map(function (id) { return { id: id, name: PACKS[id].name, desc: PACKS[id].desc }; }),
    events: [
      { id: 'tap', name: 'Toxunma' }, { id: 'select', name: 'Seçim' }, { id: 'nav', name: 'Naviqasiya' }, { id: 'open', name: 'Bölmə açılışı' },
      { id: 'correct', name: 'Düzgün cavab' }, { id: 'wrong', name: 'Səhv cavab' }, { id: 'finish', name: 'Test bitdi' },
      { id: 'tick', name: 'Taymer tik' }, { id: 'error', name: 'Xəta' }
    ]
  };
})();
