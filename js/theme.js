/* SeamanOG — Tema sistemi: Day · Night · Blue
   - Seçim localStorage-də saxlanılır (seamanog_theme), səhifə açılanda <head>-dəki kiçik skript
     temanı CSS-dən əvvəl tətbiq edir (ağ/qara "yanıb-sönmə" olmur).
   - Başlıqdakı menyu (sağ yuxarı) və admin paneldəki seqment eyni API-dən istifadə edir.
   - Brauzerin ünvan zolağı rəngi (meta theme-color) və çoxlu pəncərə/tab sinxronizasiyası dəstəklənir. */
(function () {
  'use strict';
  var KEY = 'seamanog_theme';
  var DEFAULT = 'blue';
  var SVG = function (p) { return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + p + '</svg>'; };
  var THEMES = [
    { id: 'day', name: 'Day', desc: 'İşıqlı görünüş', color: '#eef3f8',
      icon: SVG('<circle cx="12" cy="12" r="4.2"/><path d="M12 2.8v2.4M12 18.8v2.4M2.8 12h2.4M18.8 12h2.4M5.5 5.5l1.7 1.7M16.8 16.8l1.7 1.7M5.5 18.5l1.7-1.7M16.8 7.2l1.7-1.7"/>') },
    { id: 'night', name: 'Night', desc: 'Qaranlıq, gözə rahat', color: '#07090c',
      icon: SVG('<path d="M20.2 14.6A8.4 8.4 0 0 1 9.4 3.8a8.4 8.4 0 1 0 10.8 10.8z"/>') },
    { id: 'blue', name: 'Blue', desc: 'Okean göyü', color: '#0a2438',
      icon: SVG('<path d="M12 3.2c3.4 4 5.8 7 5.8 10.1a5.8 5.8 0 0 1-11.6 0C6.2 10.2 8.6 7.2 12 3.2z"/><path d="M9.3 13.8a2.8 2.8 0 0 0 2.1 2.5"/>') }
  ];
  var byId = {}; THEMES.forEach(function (t) { byId[t.id] = t; });
  var root = document.documentElement;
  var subs = [];
  var REDUCED = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

  function read() { try { var v = localStorage.getItem(KEY); return byId[v] ? v : DEFAULT; } catch (e) { return DEFAULT; } }
  var current = byId[root.getAttribute('data-theme')] ? root.getAttribute('data-theme') : read();

  function paint(id, animate) {
    if (animate && !REDUCED) {
      root.classList.add('theme-anim');
      clearTimeout(paint.t); paint.t = setTimeout(function () { root.classList.remove('theme-anim'); }, 420);
    }
    root.setAttribute('data-theme', id);
    var m = document.querySelector('meta[name="theme-color"]'); if (m) m.setAttribute('content', byId[id].color);
  }

  function set(id, opts) {
    if (!byId[id]) return;
    opts = opts || {};
    var changed = id !== current;
    current = id;
    if (changed || opts.force) paint(id, changed && !opts.silent);
    if (!opts.fromStorage) { try { localStorage.setItem(KEY, id); } catch (e) {} }
    if (changed || opts.force) subs.slice().forEach(function (fn) { try { fn(id); } catch (e) {} });
  }

  window.addEventListener('storage', function (e) { if (e.key === KEY && byId[e.newValue]) set(e.newValue, { fromStorage: true }); });

  function sfx() { try { if (window.SFX) window.SFX.play('select'); } catch (e) {} }

  /* ---------- Başlıq menyusu ---------- */
  function initMenu() {
    var wrap = document.getElementById('theme'), btn = document.getElementById('themeBtn'), menu = document.getElementById('themeMenu');
    if (!wrap || !btn || !menu) return;
    menu.innerHTML = THEMES.map(function (t) {
      return '<button type="button" class="theme-opt" role="menuitemradio" data-t="' + t.id + '" aria-checked="false" tabindex="-1">' +
        '<span class="theme-sw sw-' + t.id + '">' + t.icon + '</span>' +
        '<span class="theme-tx"><b>' + t.name + '</b><small>' + t.desc + '</small></span>' +
        '<svg class="theme-ck" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></button>';
    }).join('');
    var items = [].slice.call(menu.querySelectorAll('.theme-opt'));
    var sync = function () {
      btn.setAttribute('data-cur', current);
      btn.setAttribute('title', 'Tema: ' + byId[current].name);
      btn.setAttribute('aria-label', 'Tema seçimi. Cari tema: ' + byId[current].name);
      btn.innerHTML = byId[current].icon;
      items.forEach(function (b) { var on = b.dataset.t === current; b.classList.toggle('on', on); b.setAttribute('aria-checked', on ? 'true' : 'false'); });
    };
    var isOpen = function () { return !menu.hidden; };
    var close = function (focusBtn) {
      if (!isOpen()) return;
      menu.hidden = true; btn.setAttribute('aria-expanded', 'false'); wrap.classList.remove('open');
      if (focusBtn) btn.focus();
    };
    var open = function () {
      menu.hidden = false; btn.setAttribute('aria-expanded', 'true'); wrap.classList.add('open');
      var cur = items.filter(function (b) { return b.dataset.t === current; })[0] || items[0];
      cur.tabIndex = 0; cur.focus({ preventScroll: true });
    };
    btn.addEventListener('click', function () { if (isOpen()) close(); else open(); });
    btn.addEventListener('keydown', function (e) { if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); if (!isOpen()) open(); } });
    items.forEach(function (b) {
      b.addEventListener('click', function () { set(b.dataset.t); sfx(); close(true); });
    });
    menu.addEventListener('keydown', function (e) {
      var i = items.indexOf(document.activeElement);
      if (e.key === 'ArrowDown') { e.preventDefault(); items[(i + 1) % items.length].focus(); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); items[(i - 1 + items.length) % items.length].focus(); }
      else if (e.key === 'Home') { e.preventDefault(); items[0].focus(); }
      else if (e.key === 'End') { e.preventDefault(); items[items.length - 1].focus(); }
      else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(true); }
      else if (e.key === 'Tab') close();
    });
    document.addEventListener('pointerdown', function (e) { if (isOpen() && !wrap.contains(e.target)) close(); });
    window.addEventListener('blur', function () { close(); });
    subs.push(sync); sync();
  }

  /* ---------- Admin üçün seqment (Day | Night | Blue) ---------- */
  function segmented() {
    var el = document.createElement('div');
    el.className = 'theme-seg'; el.setAttribute('role', 'radiogroup'); el.setAttribute('aria-label', 'Tema');
    el.innerHTML = THEMES.map(function (t) {
      return '<button type="button" role="radio" data-t="' + t.id + '" aria-checked="false" title="' + t.desc + '"><span class="theme-sw sw-' + t.id + '">' + t.icon + '</span><span>' + t.name + '</span></button>';
    }).join('');
    var sync = function () { [].forEach.call(el.querySelectorAll('button'), function (b) { var on = b.dataset.t === current; b.classList.toggle('on', on); b.setAttribute('aria-checked', on ? 'true' : 'false'); }); };
    el.addEventListener('click', function (e) { var b = e.target.closest('button'); if (b) { set(b.dataset.t); sfx(); } });
    var off = function (fn) { var i = subs.indexOf(fn); if (i >= 0) subs.splice(i, 1); };
    subs.push(sync); sync();
    el._dispose = function () { off(sync); };
    return el;
  }

  window.Theme = {
    list: function () { return THEMES.slice(); },
    get: function () { return current; },
    set: set,
    onChange: function (fn) { subs.push(fn); return function () { var i = subs.indexOf(fn); if (i >= 0) subs.splice(i, 1); }; },
    segmented: segmented
  };
  paint(current, false);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initMenu); else initMenu();
})();
