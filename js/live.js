/* Canlı ekran: admin seçilmiş cihaza “Canlı bax” basanda həmin cihaz öz ekranının (DOM) nüsxəsini,
   sürüşmə mövqeyini və toxunuşlarını Firebase vasitəsilə real vaxtda göndərir.
   Yalnız admin baxdığı müddətdə (watch ürək döyüntüsü gəlirsə) göndərilir — digər vaxtlarda heç nə yazılmır. */
(function () {
  'use strict';
  const WATCH_TTL = 14000;       /* admin hər 5 san-dən bir “baxıram” işarəsi yazır */
  const MAX_HTML = 380000;       /* bundan böyük nüsxə göndərilmir */
  const MIN_GAP = 350;           /* iki nüsxə arasında minimum fasilə (ms) */
  const MOVE_GAP = 140;
  let ref = null, key = '', on = false, timer = null, mo = null, lastSend = 0, pend = 0, lastW = 0, actLog = [], lastMove = 0, pressed = false, lastM = 0, seenC = null, badgeT = 0;

  const trim = (s, n) => String(s || '').replace(/\s+/g, ' ').trim().slice(0, n);
  function describe(el) {
    if (!el || !el.closest) return '';
    const t = el.closest('button, a, .opt, .topic, .cat, .tab, input, label, select, textarea, .mode-card, [role="button"], [role="radio"], .sw, h1, h2, h3, p, li, .qtext');
    if (!t) return 'Boş sahə';
    if (t.matches('.opt')) { const k = t.querySelector('.k, .opt-k'); return 'Variant ' + trim(k ? k.textContent : '', 3) + ': ' + trim(t.textContent.replace(/^[A-E]\s*/, ''), 60); }
    if (t.matches('.topic')) return 'Fənn kartı: ' + trim((t.querySelector('.t') || t).textContent, 60);
    if (t.matches('.cat')) return 'Bölmə kartı: ' + trim((t.querySelector('.cat-t') || t).textContent, 60);
    if (t.matches('.tab')) return 'Menyu: ' + trim(t.textContent, 40);
    if (t.matches('input, textarea')) return 'Yazı sahəsi' + (t.placeholder ? ': ' + trim(t.placeholder, 30) : '');
    if (t.matches('button, a, [role="button"]')) { const x = trim(t.getAttribute('aria-label') || t.textContent, 50); return (t.matches('a') ? 'Keçid: ' : 'Düymə: ') + (x || 'ikon'); }
    return 'Mətn: ' + trim(t.textContent, 50);
  }

  /* Ekranın təmiz nüsxəsi (skriptlər, admin, giriş sahələrinin dəyərləri düzgün) */
  function snapshot(slim) {
    const body = document.body, clone = body.cloneNode(true);
    if (slim) clone.querySelectorAll('.rv, .review, .rv-list').forEach(el => { Array.from(el.children).slice(25).forEach(n => n.remove()); });
    clone.querySelectorAll('script, noscript, #admin, #adm-mdl, iframe, video, audio, canvas').forEach(n => n.remove());
    const src = body.querySelectorAll('input, textarea'), dst = clone.querySelectorAll('input, textarea');
    if (src.length === dst.length) src.forEach((n, i) => {
      if (n.type === 'password') { dst[i].setAttribute('value', ''); return; }
      if (n.tagName === 'TEXTAREA') dst[i].textContent = n.value; else dst[i].setAttribute('value', n.value);
    });
    return clone.innerHTML;
  }
  function frame() {
    if (!on || !ref) return;
    const now = Date.now(); if (now - lastSend < MIN_GAP) { schedule(); return; }
    lastSend = now;
    let html = null;
    try { html = snapshot(); } catch (e) { html = null; }
    if (html && html.length > MAX_HTML) { try { html = snapshot(true); } catch (e) { html = null; } }
    const tab = document.querySelector('.tab.active');
    const f = {
      t: firebase.database.ServerValue.TIMESTAMP, w: innerWidth, h: innerHeight,
      sx: Math.round(scrollX), sy: Math.round(scrollY), th: document.documentElement.getAttribute('data-theme') || 'blue',
      bc: document.body.className || '', tab: tab ? tab.dataset.tab : '', title: document.title
    };
    if (html && html.length <= MAX_HTML) f.html = html; else f.big = true;      /* boş/xətalı nüsxə heç vaxt göndərilmir */
    ref.child('f').set(f).catch(() => {});
  }
  function schedule() { if (pend) return; pend = setTimeout(() => { pend = 0; frame(); }, MIN_GAP); }

  function pointer(e, kind) {
    if (!on || !ref || !e.isTrusted) return;
    const now = Date.now();
    if (kind === 'move' && now - lastMove < MOVE_GAP) return;
    if (kind === 'move') lastMove = now;
    const p = { x: +(e.clientX / innerWidth).toFixed(4), y: +(e.clientY / innerHeight).toFixed(4), k: kind, t: now, m: e.pointerType === 'touch' ? 'touch' : 'mouse' };
    if (kind === 'down') p.el = describe(e.target);
    ref.child('p').set(p).catch(() => {});
  }
  function logAct(txt) {
    if (!on || !ref || !txt) return;
    actLog.push({ t: Date.now(), x: txt }); if (actLog.length > 14) actLog.shift();
    ref.child('a').set(actLog).catch(() => {});
  }

  function start() {
    if (on) return; on = true; actLog = [];
    try { ref.onDisconnect().remove(); } catch (e) {}
    mo = new MutationObserver(recs => { if (recs.some(r => !(r.type === 'attributes' && r.attributeName === 'style' && r.target.closest && r.target.closest('.cat, .btn, .tab')))) schedule(); });
    mo.observe(document.body, { subtree: true, childList: true, attributes: true, characterData: true });
    addEventListener('scroll', schedule, { passive: true });
    addEventListener('resize', schedule);
    frame();
  }
  function stop() {
    if (!on) return; on = false;
    if (mo) { mo.disconnect(); mo = null; }
    removeEventListener('scroll', schedule); removeEventListener('resize', schedule);
    clearTimeout(pend); pend = 0;
    try { ref.remove(); } catch (e) {}
  }

  document.addEventListener('pointerdown', e => { pressed = true; pointer(e, 'down'); }, true);
  document.addEventListener('pointermove', e => { if (pressed || e.pointerType === 'mouse') pointer(e, 'move'); }, true);
  document.addEventListener('pointerup', e => { pressed = false; pointer(e, 'up'); }, true);
  document.addEventListener('pointercancel', () => { pressed = false; }, true);
  document.addEventListener('click', e => { if (on && e.isTrusted) logAct(describe(e.target)); }, true);
  document.addEventListener('keydown', e => { if (on && e.isTrusted && ['Escape', 'Enter', 'ArrowLeft', 'ArrowRight', '1', '2', '3', '4', '5'].includes(e.key)) logAct('Klaviatura: ' + e.key); }, true);
  addEventListener('popstate', () => logAct('Geri / irəli düyməsi'));


  /* ---------- Edit mode: admin yalnız “edit” aktiv olanda (m işarəsi təzədirsə) cihaza müdaxilə edə bilir ---------- */
  function editOn() { const S = window.Stats; return !!(on && lastM && S && (S.serverNow() - lastM) < WATCH_TTL); }
  function badge(txt) {
    let b = document.getElementById('adm-ctl-badge');
    if (!b) { b = document.createElement('div'); b.id = 'adm-ctl-badge'; b.setAttribute('aria-live', 'polite'); b.style.cssText = 'position:fixed;left:50%;top:max(10px,env(safe-area-inset-top));transform:translateX(-50%);z-index:2147483000;padding:7px 14px;border-radius:999px;background:rgba(10,20,34,.92);color:#fff;font:600 12px/1.2 system-ui,sans-serif;border:1px solid rgba(255,255,255,.25);box-shadow:0 6px 24px rgba(0,0,0,.4);pointer-events:none;transition:opacity .3s'; document.body.appendChild(b); }
    b.textContent = txt; b.style.opacity = '1'; clearTimeout(badgeT); badgeT = setTimeout(() => { b.style.opacity = '0'; }, 2600);
  }
  function ripple(x, y) {
    const r = document.createElement('div');
    r.style.cssText = 'position:fixed;z-index:2147483000;pointer-events:none;width:40px;height:40px;margin:-20px 0 0 -20px;border-radius:50%;border:3px solid #fff;background:rgba(255,160,0,.5);left:' + x + 'px;top:' + y + 'px;transition:transform .5s ease-out,opacity .5s;transform:scale(.4)';
    document.body.appendChild(r); requestAnimationFrame(() => { r.style.transform = 'scale(1.6)'; r.style.opacity = '0'; }); setTimeout(() => r.remove(), 600);
  }
  function setVal(el, v) {
    const proto = el.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
    const d = Object.getOwnPropertyDescriptor(proto, 'value'); if (d && d.set) d.set.call(el, v); else el.value = v;
    el.dispatchEvent(new Event('input', { bubbles: true }));
  }
  function runCmd(c) {
    if (!c || !editOn()) return;
    if (c.type === 'click') {
      const x = c.x * innerWidth, y = c.y * innerHeight;
      const el = document.elementFromPoint(x, y); if (!el) return;
      const label = describe(el); ripple(x, y); badge('Admin müdaxilə edir');
      const o = { bubbles: true, cancelable: true, composed: true, clientX: x, clientY: y, view: window };
      try { el.dispatchEvent(new PointerEvent('pointerdown', Object.assign({ pointerType: 'mouse', isPrimary: true }, o))); el.dispatchEvent(new MouseEvent('mousedown', o)); } catch (e) {}
      if (el.focus && el.matches && el.matches('input, textarea, select, [contenteditable]')) el.focus();
      try { el.dispatchEvent(new PointerEvent('pointerup', Object.assign({ pointerType: 'mouse', isPrimary: true }, o))); el.dispatchEvent(new MouseEvent('mouseup', o)); } catch (e) {}
      if (typeof el.click === 'function') el.click(); else el.dispatchEvent(new MouseEvent('click', o));
      logAct('Admin: ' + label);
    } else if (c.type === 'scroll') {
      badge('Admin müdaxilə edir'); window.scrollBy(0, +c.dy || 0);
    } else if (c.type === 'key') {
      const a = document.activeElement, k = String(c.k || '');
      if (a && a.matches && a.matches('input:not([type=password]), textarea')) {
        if (k === 'Backspace') setVal(a, a.value.slice(0, -1));
        else if (k.length === 1) setVal(a, a.value + k);
        else if (k === 'Enter') a.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
      } else if (k === 'Escape' || k === 'Enter') document.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true }));
      badge('Admin müdaxilə edir'); logAct('Admin klaviatura: ' + (k.length === 1 ? k : k));
    }
  }

  /* admin “baxıram” işarəsini izləyir */
  function init() {
    const S = window.Stats; if (!S || !S.remote) return false;
    key = S.sessionKey(); if (!key) return false;
    ref = S.liveRef(key); if (!ref) return false;
    ref.child('w').on('value', s => { lastW = s.val() || 0; check(); if (on) frame(); });   /* admin hər 5 san “baxıram” yazır — statik ekran da təzələnir */
    ref.child('m').on('value', s => { lastM = s.val() || 0; });
    let cInit = false; ref.child('c').on('value', s => { const c = s.val(); if (!cInit) { cInit = true; if (c) seenC = c.id; return; } if (!c || c.id === seenC) return; seenC = c.id; runCmd(c); });
    setInterval(check, 4000);
    setInterval(() => { if (on) frame(); }, 4000);
    return true;
  }
  function check() {
    const S = window.Stats;
    const fresh = lastW && (S.serverNow() - lastW) < WATCH_TTL && S.active;
    if (fresh) start(); else stop();
  }
  let tries = 0;
  const boot = setInterval(() => { if (init() || ++tries > 20) clearInterval(boot); }, 1000);
})();
