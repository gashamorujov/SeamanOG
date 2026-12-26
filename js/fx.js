/* SeamanOG — Kreativ toxunma animasiyaları.
   Hissəcik partlaması, konfetti və scroll animasiyası.
   Xüsusi kursor yoxdur — sadə, donmadan işləyən interfeys (performans prioritetdir).
   prefers-reduced-motion aktivdirsə bütün animasiyalar söndürülür. */
(function () {
  'use strict';
  var REDUCED = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var FINE = window.matchMedia && matchMedia('(pointer: fine)').matches;

  /* ---------- Hissəcik sistemi (canvas) ---------- */
  var cv = null, cx = null, parts = [], raf = null;
  function ensureCanvas() {
    if (cv) return true;
    cv = document.createElement('canvas');
    cv.className = 'fx-canvas';
    document.body.appendChild(cv);
    cx = cv.getContext('2d');
    if (!cx) { cv.remove(); cv = null; return false; }
    resize();
    window.addEventListener('resize', resize);
    return true;
  }
  function resize() {
    if (!cv) return;
    cv.width = window.innerWidth; cv.height = window.innerHeight;
  }
  function run() {
    if (raf) return;
    (function step() {
      cx.clearRect(0, 0, cv.width, cv.height);
      parts = parts.filter(function (p) { return p.life > 0; });
      for (var i = 0; i < parts.length; i++) {
        var p = parts[i];
        p.vy += p.g; p.x += p.vx; p.y += p.vy; p.vx *= 0.985; p.life -= p.decay;
        cx.globalAlpha = Math.max(0, Math.min(1, p.life));
        cx.fillStyle = p.color;
        if (p.shape === 'rect') { cx.fillRect(p.x, p.y, p.size, p.size * 0.6); }
        else { cx.beginPath(); cx.arc(p.x, p.y, p.size, 0, 6.283); cx.fill(); }
      }
      cx.globalAlpha = 1;
      if (parts.length) raf = requestAnimationFrame(step);
      else { raf = null; cx.clearRect(0, 0, cv.width, cv.height); }
    })();
  }
  /* Rənglər aktiv temadan oxunur (Day temasında ağ hissəciklər görünməz olardı) */
  function tok(n, d) { try { return getComputedStyle(document.documentElement).getPropertyValue(n).trim() || d; } catch (e) { return d; } }
  function palette() { return [tok('--acc2', '#38bdf8'), tok('--teal', '#2dd4bf'), tok('--acc', '#f59e0b'), tok('--ok', '#34d399'), '#818cf8', tok('--tx', '#ffffff')]; }
  function okPalette() { return [tok('--ok', '#34d399'), tok('--teal', '#0ea5b7'), tok('--tx', '#ffffff')]; }
  function burst(x, y, count, colors) {
    if (REDUCED || !ensureCanvas()) return;
    count = count || 22;
    colors = colors || palette();
    for (var i = 0; i < count; i++) {
      var a = Math.random() * Math.PI * 2, sp = 2 + Math.random() * 5.5;
      parts.push({
        x: x, y: y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 2.2,
        g: 0.16, size: 2 + Math.random() * 3.5, life: 1, decay: 0.012 + Math.random() * 0.02,
        color: colors[Math.floor(Math.random() * colors.length)],
        shape: Math.random() > 0.5 ? 'rect' : 'circ'
      });
    }
    run();
  }
  function confetti() {
    if (REDUCED || !ensureCanvas()) return;
    var w = window.innerWidth, COLORS = palette();
    for (var i = 0; i < 130; i++) {
      parts.push({
        x: Math.random() * w, y: -20 - Math.random() * window.innerHeight * 0.4,
        vx: (Math.random() - 0.5) * 2.4, vy: 2 + Math.random() * 3.4,
        g: 0.05, size: 4 + Math.random() * 5, life: 1, decay: 0.004 + Math.random() * 0.006,
        color: COLORS[Math.floor(Math.random() * COLORS.length)], shape: 'rect'
      });
    }
    run();
  }

  /* Düzgün cavabda düymə mərkəzindən partlama */
  document.addEventListener('click', function (e) {
    var el = e.target.closest && e.target.closest('.opt.ok');
    if (!el) return;
    var r = el.getBoundingClientRect();
    burst(r.left + r.width / 2, r.top + r.height / 2, 26, okPalette());
  });

  /* ---------- Scroll reveal ---------- */
  function initReveal() {
    if (REDUCED || !('IntersectionObserver' in window)) return;
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (en) { if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); } });
    }, { threshold: 0.08 });
    document.addEventListener('DOMContentLoaded', function () {
      document.querySelectorAll('.reveal').forEach(function (el) { io.observe(el); });
    });
    /* Dinamik əlavə olunan kartlar üçün müşahidəçi */
    window.FXObserve = function (root) {
      (root || document).querySelectorAll('.reveal:not(.in)').forEach(function (el) { io.observe(el); });
    };
  }

  document.addEventListener('DOMContentLoaded', function () {
    initReveal();
  });

  window.FX = { burst: burst, confetti: confetti, okColors: okPalette };
})();
