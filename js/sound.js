/* SeamanOG — Peşəkar səs sistemi (Web Audio API).
   Xarici səs faylı tələb etmir: bütün səslər brauzerdə sintez olunur.

   8 SƏS PAKETİ (admin paneldə “Səslər” bölməsindən dəyişir, bütün istifadəçilərə dərhal tətbiq olunur):
     crystal  — Kristal: şüşə kimi təmiz, parlaq zənglər
     soft     — Yumşaq: marimba/taxta tonları, çox sakit
     digital  — Rəqəmsal: müasir, kəskin interfeys səsləri
     marine   — Dəniz: gəmi zəngi, sonar və duman buynuzu
     arcade   — Arcade: 8-bit oyun səsləri, sikkə və güc artımı
     aqua     — Aqua: su damcıları və qabarcıqlar
     harp     — Arfa: simli alətin zərif tellərinin səsi
     space    — Kosmos: lazer, portal və ulduz gəmisi interfeysi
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
  var CAT = { tap: 'ui', select: 'ui', nav: 'ui', open: 'ui', correct: 'answer', wrong: 'answer', finish: 'answer', error: 'answer', tick: 'tick', result: 'answer' };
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

  /* Arfa / simli alət: əsas ton + zəifləyən üst tonlar */
  function pluck(f, t, dur, peak, o) {
    var w = o && o.wet;
    voice('sine', f, t, dur, peak, { a: 0.002, wet: w });
    voice('triangle', f * 2, t, dur * 0.55, peak * 0.3, { a: 0.001, wet: w });
    voice('sine', f * 3, t, dur * 0.3, peak * 0.12, { a: 0.001, wet: w });
    hit(t, 0.015, peak * 0.3, f * 2, 'bandpass', 1.5, { wet: 0 });
  }

  /* ---------- 8 səs paketi ---------- */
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
    digital: {
      name: 'Digital', desc: 'Müasir, kəskin interfeys səsləri', wet: 0.06, bf: 440, oct: 1.7,
      blip: function (t, f) { voice('triangle', f, t, 0.05, 0.1, { a: 0.002 }); voice('square', f * 2, t, 0.02, 0.025, { lp: 5000, a: 0.001, wet: 0 }); },
      tap: function (t) { voice('square', 1900, t, 0.022, 0.07, { lp: 6000, a: 0.001, wet: 0 }); hit(t, 0.012, 0.1, 4800, 'highpass', 0.7, { wet: 0 }); },
      select: function (t) { voice('triangle', 1200, t, 0.06, 0.17, { a: 0.002 }); voice('triangle', 1800, t + 0.05, 0.09, 0.17, { a: 0.002 }); },
      nav: function (t) { voice('sine', 560, t, 0.07, 0.15, { to: 960 }); },
      open: function (t) { [660, 990, 1320].forEach(function (f, i) { voice('triangle', f, t + i * 0.05, 0.1, 0.16, { a: 0.002 }); }); },
      correct: function (t) { [1046.5, 1318.5, 1568, 2093].forEach(function (f, i) { voice('triangle', f, t + i * 0.055, 0.18, 0.18, { a: 0.002 }); voice('sawtooth', f, t + i * 0.055, 0.1, 0.04, { lp: 3000, a: 0.002 }); }); },
      wrong: function (t) { voice('sawtooth', 190, t, 0.2, 0.2, { to: 120, lp: 700, wet: 0.03 }); voice('sawtooth', 150, t + 0.14, 0.24, 0.2, { to: 90, lp: 600, wet: 0.03 }); },
      finish: function (t) { [523.3, 659.3, 784, 1046.5, 1318.5].forEach(function (f, i) { voice('square', f, t + i * 0.08, 0.22, 0.09, { lp: 3200, a: 0.003 }); voice('triangle', f * 2, t + i * 0.08, 0.2, 0.08, { a: 0.003 }); }); },
      tick: function (t) { voice('square', 3000, t, 0.012, 0.06, { lp: 7000, a: 0.001, wet: 0 }); },
      error: function (t) { voice('sawtooth', 170, t, 0.1, 0.16, { lp: 800, wet: 0 }); voice('sawtooth', 170, t + 0.14, 0.14, 0.16, { lp: 800, wet: 0 }); }
    },
    marine: {
      name: 'Marine', desc: 'Gəmi zəngi, sonar və duman buynuzu', wet: 0.3, bf: 520, oct: 1.3,
      blip: function (t, f) { voice('sine', f, t, 0.16, 0.1, { a: 0.003 }); voice('sine', f * 2.01, t, 0.07, 0.03, { a: 0.002 }); },
      tap: function (t) { metal(1760, t, 0.12, 0.1, { wet: 0.08 }); },
      select: function (t) { voice('sine', 1040, t, 0.34, 0.2, { a: 0.003 }); voice('sine', 1040, t + 0.13, 0.3, 0.07, { a: 0.003 }); },
      nav: function (t) { voice('sine', 420, t, 0.09, 0.2, { to: 900, a: 0.002, wet: 0.12 }); hit(t, 0.05, 0.03, 2400, 'bandpass', 2, { wet: 0 }); },
      open: function (t) { metal(660, t, 0.6, 0.2); },
      correct: function (t) { metal(880, t, 0.7, 0.22); metal(1318.5, t + 0.16, 0.8, 0.2); },
      wrong: function (t) { voice('sawtooth', 98, t, 0.5, 0.22, { lp: 380, a: 0.06, wet: 0.2 }); voice('sawtooth', 147, t, 0.5, 0.14, { lp: 380, a: 0.06, wet: 0.2, det: 6 }); },
      finish: function (t) { [0, 0.2, 0.4].forEach(function (d, i) { metal(784 * [1, 1.25, 1.5][i], t + d, 0.9, 0.2); }); voice('sine', 1568, t + 0.8, 0.9, 0.18, { a: 0.005 }); },
      tick: function (t) { voice('sine', 1500, t, 0.03, 0.1, { a: 0.001, wet: 0.1 }); },
      error: function (t) { voice('sawtooth', 110, t, 0.3, 0.2, { lp: 340, a: 0.04, wet: 0.15 }); }
    },
    arcade: {
      name: 'Arcade', desc: '8-bit oyun səsləri, sikkə və güc artımı', wet: 0.04, bf: 330, oct: 2,
      blip: function (t, f) { voice('square', f, t, 0.055, 0.07, { lp: 5200, a: 0.001, wet: 0 }); },
      tap: function (t) { voice('square', 880, t, 0.04, 0.09, { to: 1320, lp: 6000, a: 0.001, wet: 0 }); },
      select: function (t) { voice('square', 988, t, 0.05, 0.1, { lp: 6000, a: 0.001, wet: 0 }); voice('square', 1319, t + 0.05, 0.08, 0.1, { lp: 6000, a: 0.001, wet: 0 }); },
      nav: function (t) { voice('square', 440, t, 0.07, 0.09, { to: 880, slideT: 0.8, lp: 5000, a: 0.001, wet: 0 }); },
      open: function (t) { [523.3, 659.3, 784, 1046.5].forEach(function (f, i) { voice('square', f, t + i * 0.045, 0.06, 0.09, { lp: 5500, a: 0.001, wet: 0 }); }); },
      correct: function (t) { voice('square', 988, t, 0.07, 0.12, { lp: 6000, a: 0.001, wet: 0 }); voice('square', 1319, t + 0.07, 0.34, 0.12, { lp: 6000, a: 0.001, wet: 0.05 }); voice('triangle', 2637, t + 0.07, 0.2, 0.05, { a: 0.001, wet: 0 }); },
      wrong: function (t) { voice('square', 262, t, 0.22, 0.13, { to: 82, lp: 1800, a: 0.002, wet: 0 }); voice('sawtooth', 131, t, 0.22, 0.09, { to: 55, lp: 700, a: 0.002, wet: 0 }); },
      finish: function (t) { [523.3, 659.3, 784, 1046.5, 784, 1046.5, 1319].forEach(function (f, i) { voice('square', f, t + i * 0.075, i === 6 ? 0.45 : 0.08, 0.1, { lp: 5500, a: 0.001, wet: i === 6 ? 0.06 : 0 }); }); },
      tick: function (t) { voice('square', 1600, t, 0.02, 0.05, { lp: 6000, a: 0.001, wet: 0 }); },
      error: function (t) { voice('square', 196, t, 0.09, 0.12, { lp: 1500, a: 0.001, wet: 0 }); voice('square', 147, t + 0.11, 0.16, 0.12, { lp: 1200, a: 0.001, wet: 0 }); }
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
    harp: {
      name: 'Arfa', desc: 'Zərif simli alət: arfa tellərinin səsi', wet: 0.3, bf: 392, oct: 1.7,
      blip: function (t, f) { pluck(f, t, 0.35, 0.11); },
      tap: function (t) { pluck(1318.5, t, 0.16, 0.14); },
      select: function (t) { pluck(987.8, t, 0.3, 0.2); pluck(1318.5, t + 0.06, 0.3, 0.14); },
      nav: function (t) { pluck(784, t, 0.18, 0.15); },
      open: function (t) { [523.3, 659.3, 784, 1046.5].forEach(function (f, i) { pluck(f, t + i * 0.055, 0.5, 0.18); }); },
      correct: function (t) { [784, 987.8, 1174.7, 1568].forEach(function (f, i) { pluck(f, t + i * 0.065, 0.7, 0.2); }); },
      wrong: function (t) { pluck(220, t, 0.5, 0.3, { wet: 0.12 }); pluck(207.7, t + 0.12, 0.55, 0.28, { wet: 0.12 }); },
      finish: function (t) { [392, 523.3, 659.3, 784, 1046.5, 1318.5, 1568, 2093].forEach(function (f, i) { pluck(f, t + i * 0.07, 0.9 - i * 0.04, 0.17); }); },
      tick: function (t) { pluck(1760, t, 0.06, 0.1, { wet: 0.05 }); },
      error: function (t) { pluck(165, t, 0.3, 0.3, { wet: 0.08 }); pluck(165, t + 0.15, 0.36, 0.3, { wet: 0.08 }); }
    },
    space: {
      name: 'Kosmos', desc: 'Lazer, portal və ulduz gəmisi interfeysi', wet: 0.26, bf: 300, oct: 2,
      blip: function (t, f) { voice('triangle', f, t, 0.09, 0.09, { to: f * 1.25, a: 0.002, lp: 4500 }); voice('sine', f * 3.01, t, 0.04, 0.025, { a: 0.001, wet: 0 }); },
      tap: function (t) { voice('sine', 2600, t, 0.06, 0.13, { to: 1300, slideT: 0.5, a: 0.001, wet: 0.1 }); },
      select: function (t) { fm(880, t, 0.28, 0.17, 3.01, 2.2); voice('sine', 1760, t + 0.04, 0.2, 0.05, { to: 2640, a: 0.003 }); },
      nav: function (t) { voice('sawtooth', 260, t, 0.14, 0.08, { to: 1100, slideT: 0.9, lp: 2800, a: 0.01 }); },
      open: function (t) { hit(t, 0.35, 0.08, 400, 'bandpass', 2.5, { to: 3200, a: 0.12, wet: 0.2 }); voice('sine', 440, t + 0.12, 0.45, 0.14, { to: 880, slideT: 0.6, a: 0.02 }); voice('sine', 880, t + 0.18, 0.4, 0.1, { a: 0.02 }); },
      correct: function (t) { [0, 0.07, 0.14].forEach(function (d, i) { fm([740, 932, 1245][i], t + d, 0.6, 0.16, 3.01, 1.6); }); voice('sine', 2489, t + 0.16, 0.5, 0.05, { a: 0.005 }); },
      wrong: function (t) { voice('sawtooth', 420, t, 0.4, 0.17, { to: 70, lp: 1400, lpTo: 200, a: 0.004, wet: 0.1 }); voice('square', 105, t, 0.4, 0.07, { to: 55, lp: 500, a: 0.004, wet: 0 }); },
      finish: function (t) { hit(t, 0.7, 0.08, 300, 'bandpass', 2, { to: 4200, a: 0.3, wet: 0.25 }); [0, 0.04, 0.08, 0.12].forEach(function (d, i) { fm([523.3, 659.3, 784, 1046.5][i] , t + 0.55 + d, 1.1, 0.15, 3.01, 1.3); }); },
      tick: function (t) { voice('sine', 3400, t, 0.02, 0.09, { a: 0.001, wet: 0.1 }); },
      error: function (t) { voice('square', 110, t, 0.1, 0.12, { lp: 900, a: 0.002, wet: 0 }); voice('square', 98, t + 0.13, 0.16, 0.12, { lp: 800, a: 0.002, wet: 0 }); }
    }
  };

  /* ---------- Orijinal oyun üslublu paketlər ---------- */
  function each(t, list, step, fn) { list.forEach(function (f, i) { fn(f, t + i * step); }); }
  function mk(name, desc, wet, bf, lead, drum, m) {
    var n = function (t, list, step, dur, peak) { each(t, list, step, function (f, at) { lead(f, at, dur, peak); }); };
    PACKS[name.id] = {
      name: name.t, desc: desc, wet: wet, bf: bf, oct: 1.4,
      blip: function (t, f) { lead(f, t, 0.08, 0.08); },
      tap: function (t) { hit(t, 0.018, 0.12, 3800, 'bandpass', 2, { wet: 0 }); lead(m[0], t, 0.05, 0.09); },
      select: function (t) { drum(t, 0.35); n(t, [m[1], m[2]], 0.055, 0.12, 0.16); },
      nav: function (t) { hit(t, 0.12, 0.07, 700, 'bandpass', 1, { to: 3200, a: 0.05 }); lead(m[1], t + 0.03, 0.09, 0.1); },
      open: function (t) { drum(t, 0.45); n(t, [m[0], m[2], m[3]], 0.075, 0.22, 0.16); },
      correct: function (t) { drum(t, 0.4); n(t, [m[1], m[2], m[3], m[3] * 1.5], 0.08, 0.3, 0.18); },
      wrong: function (t) { drum(t, 0.55); n(t, [m[0] * 0.75, m[0] * 0.707, m[0] / 2], 0.14, 0.32, 0.2); },
      finish: function (t) { n(t, [m[0], m[1], m[2]], 0.13, 0.25, 0.18); drum(t + 0.42, 0.8); n(t + 0.42, [m[1], m[2], m[3]], 0, 1.2, 0.13); },
      tick: function (t) { hit(t, 0.014, 0.14, 2800, 'bandpass', 5, { wet: 0 }); },
      error: function (t) { n(t, [m[0] / 2, m[0] / 2], 0.14, 0.11, 0.22); }
    };
  }
  function kick(t, p) { voice('sine', 130, t, 0.22, p, { to: 42, a: 0.001, wet: 0.02 }); }
  mk({ id: 'coast', t: 'Qərb Sahili' }, '90-lar küçə oyunu: sürüşən sintezator və dərin bas', 0.14, 440,
    function (f, t, d, p) { voice('square', f * 0.94, t, d, p * 0.45, { to: f, slideT: 0.25, lp: 2400 }); voice('sine', f / 2, t, d, p); },
    function (t, p) { kick(t, p); hit(t + 0.02, 0.09, p * 0.4, 1600, 'bandpass', 1); }, [392, 466.2, 587.3, 784]);
  mk({ id: 'metro', t: 'Gecə Metropolu' }, 'Kinematik şəhər: tünd mis alətlər və ağır zərbə', 0.34, 330,
    function (f, t, d, p) { [-9, 9].forEach(function (det) { voice('sawtooth', f / 2, t, d * 1.4, p * 0.4, { det: det, lp: 1100, a: 0.02 }); }); fm(f, t, d, p * 0.6, 1, 1.2); },
    function (t, p) { kick(t, p * 1.2); hit(t, 0.3, p * 0.3, 220, 'lowpass', 0.8, { wet: 0.2 }); }, [293.7, 349.2, 440, 587.3]);
  mk({ id: 'neon', t: 'Neon Sürət' }, '80-lər sintveyv: parlaq arpeciolar', 0.26, 523,
    function (f, t, d, p) { voice('triangle', f, t, d, p); voice('sawtooth', f, t, d, p * 0.25, { det: 12, lp: 3000 }); },
    function (t, p) { kick(t, p * 0.8); }, [523.3, 659.3, 830.6, 1046.5]);
  mk({ id: 'console', t: 'Konsol Menyu' }, 'Müasir oyun konsolu: yığcam və təmiz seçim səsləri', 0.1, 660,
    function (f, t, d, p) { voice('sine', f, t, d, p, { a: 0.003 }); voice('sine', f * 3, t, d * 0.3, p * 0.12); },
    function (t, p) { kick(t, p * 0.4); }, [660, 880, 990, 1320]);
  /* ---------- Fayl səsləri (js/gta-sfx.js) ---------- */
  var clips = {};
  function clip(id, t, from, len, gain) {
    function go(buf) {
      var src = ctx.createBufferSource(), g = ctx.createGain();
      src.buffer = buf; g.gain.value = gain; src.connect(g); dest(g, 0);
      src.start(Math.max(t, ctx.currentTime), from || 0, len || buf.duration);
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
  function filePack(id, name, lead, drum, notes, parts) {
    mk({ id: id, t: name }, 'Sizin menyu səsiniz, qalan effektlər sintez', 0.12, 440, lead, drum, notes);
    Object.keys(parts).forEach(function (ev) { var p = parts[ev]; PACKS[id][ev] = function (t) { clip(p[0], t, p[1], p[2], p[3]); }; });
  }
  function warm(f, t, d, p) { voice('triangle', f, t, d, p); voice('sine', f / 2, t, d, p * 0.6); }
  filePack('gtasa', 'GTA San Andreas', warm, kick, [349.2, 440, 523.3, 698.5],
    { tap: ['sa', 0.185, 0.13, 0.9], select: ['sa', 0.44, 0.39, 0.9], nav: ['sa', 0.93, 0.14, 0.9], open: ['sa', 1.18, 0.18, 0.9] });
  filePack('gtamenu', 'GTA Menyu', function (f, t, d, p) { fm(f, t, d, p * 0.8, 1, 0.8); }, kick, [293.7, 370, 440, 587.3],
    { tap: ['menu', 0, 0, 2.2], select: ['menu', 0, 0, 2.6], nav: ['menu', 0, 0, 2.2] });

  /* ---------- Sərt / haker paketləri ---------- */
  function burst(t, n, gap, lo, hi, p) {
    for (var i = 0; i < n; i++) voice('square', lo + Math.random() * (hi - lo), t + i * gap, gap * 0.8, p, { a: 0.001, lp: 5200, wet: 0.02 });
  }
  function clack(t, p) { hit(t, 0.012, p, 2600, 'bandpass', 3, { wet: 0 }); hit(t + 0.018, 0.02, p * 0.6, 900, 'bandpass', 2, { wet: 0 }); }
  mk({ id: 'hacker', t: 'Haker Terminalı' }, 'Klaviatura tıqqıltısı, data axını, giriş siqnalı', 0.08, 600,
    function (f, t, d, p) { voice('square', f, t, d * 0.7, p * 0.5, { a: 0.001, lp: 4200 }); },
    function (t, p) { clack(t, p); }, [440, 880, 1174.7, 1760]);
  PACKS.hacker.tap = function (t) { clack(t, 0.45); };
  PACKS.hacker.select = function (t) { clack(t, 0.4); burst(t + 0.03, 3, 0.028, 900, 2600, 0.09); };
  PACKS.hacker.open = function (t) { burst(t, 11, 0.024, 500, 3200, 0.08); voice('square', 1760, t + 0.28, 0.12, 0.1); };
  mk({ id: 'cyber', t: 'Kiber Hücum' }, 'Kobud, ağır elektron zərbələr və həyəcan siqnalı', 0.16, 220,
    function (f, t, d, p) { [-18, 18].forEach(function (det) { voice('sawtooth', f / 2, t, d, p * 0.55, { det: det, lp: 2200, a: 0.001 }); }); },
    function (t, p) { kick(t, p * 1.3); hit(t, 0.08, p * 0.7, 1400, 'highpass', 0.7, { wet: 0.08 }); }, [220, 329.6, 440, 659.3]);
  PACKS.cyber.tap = function (t) { voice('sawtooth', 320, t, 0.05, 0.2, { to: 90, lp: 2500, a: 0.001, wet: 0 }); clack(t, 0.25); };
  PACKS.cyber.error = function (t) { [0, 0.18, 0.36].forEach(function (d) { voice('sawtooth', 620, t + d, 0.14, 0.18, { to: 310, lp: 1800 }); }); };

  var PACK_IDS = Object.keys(PACKS);

  /* ---------- Ayarlar ---------- */
  function norm(s) {
    s = s || {};
    var v = Number(s.vol);
    return {
      pack: PACKS[s.pack] ? s.pack : DEFAULT.pack,
      vol: isFinite(v) ? Math.max(0, Math.min(100, Math.round(v))) : DEFAULT.vol,
      ui: s.ui !== false, answer: s.answer !== false, tick: s.tick !== false, vibe: s.vibe !== false
    };
  }
  /* istifadəçinin öz seçimi admin ayarının üstündən tətbiq olunur */
  var USER = 'seamanog_sound_user', user = {}, base = {};
  try { user = JSON.parse(localStorage.getItem(USER)) || {}; } catch (e) {}
  function configure(s) { base = s || {}; cfg = norm(Object.assign({}, base, user)); if (master) master.gain.value = cfg.vol / 100 * 1.25; }
  function choose(patch) {
    user = patch ? Object.assign(user, patch) : {};
    try { localStorage.setItem(USER, JSON.stringify(user)); } catch (e) {}
    configure(base);
  }

  /* ---------- Çalma ---------- */
  function run(pack, name, force) {
    var c = ensure(force); if (!c || !PACKS[pack] || !PACKS[pack][name]) return;
    W = PACKS[pack].wet;
    try { PACKS[pack][name](c.currentTime + 0.005); } catch (e) {}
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
    setEnabled: setEnabled, configure: configure, choose: choose,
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
