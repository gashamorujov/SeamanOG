/* Notice to Mariners — admin yazır, istifadəçi sayta ilk daxil olanda bir dəfə görür və təsdiq edir. */
(function () {
  'use strict';
  const ACK = 'seamanog_notice_ack';
  const KINDS = {
    info: { label: 'MƏLUMAT', name: 'Məlumat' },
    important: { label: 'MÜHÜM', name: 'Mühüm' },
    urgent: { label: 'TƏCİLİ', name: 'Təcili' }
  };
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const pad = n => String(n).padStart(2, '0');
  let memAck = null;
  const getAck = () => { try { return localStorage.getItem(ACK); } catch (e) { return memAck; } };
  const setAck = id => { memAck = id; try { localStorage.setItem(ACK, id); } catch (e) {} };

  const ROSE = '<svg class="mn-rose" viewBox="0 0 100 100" fill="none" stroke="currentColor" stroke-width="1.2" aria-hidden="true"><circle cx="50" cy="50" r="44"/><circle cx="50" cy="50" r="34" stroke-dasharray="2 4"/><path d="M50 6l6 38 38 6-38 6-6 38-6-38-38-6 38-6z" fill="currentColor" fill-opacity=".14"/><path d="M50 18v64M18 50h64" stroke-opacity=".5"/><circle cx="50" cy="50" r="3" fill="currentColor"/></svg>';

  function numOf(n) {
    const d = new Date(n.ts || Date.now());
    return '№ ' + d.getFullYear() + '/' + pad(d.getMonth() + 1) + '-' + String(parseInt(n.id, 36) % 1000 || 1).padStart(3, '0');
  }
  function dateOf(n) { const d = new Date(n.ts || Date.now()); return pad(d.getDate()) + '.' + pad(d.getMonth() + 1) + '.' + d.getFullYear(); }

  /* kartın HTML-i (həm istifadəçi, həm admin önbaxışı üçün) */
  function card(n, preview) {
    const k = KINDS[n.kind] || KINDS.info;
    return `<article class="mn" data-kind="${n.kind in KINDS ? n.kind : 'info'}" role="alertdialog" aria-modal="${preview ? 'false' : 'true'}" aria-labelledby="mn-h">
      <div class="mn-flags" aria-hidden="true">${'<i></i>'.repeat(14)}</div>
      <header class="mn-head">${ROSE}<div><span class="mn-eye">SeamanOG · Dənizçilərə bildiriş</span><h2 id="mn-h">NOTICE TO MARINERS</h2></div></header>
      <div class="mn-meta"><span class="mn-no">${esc(numOf(n))}</span><span>${esc(dateOf(n))}</span><span class="mn-kind">${k.label}</span></div>
      <div class="mn-body">${n.title ? `<h3 class="mn-title">${esc(n.title)}</h3>` : ''}<div class="mn-text">${esc(n.text || '')}</div></div>
      <div class="mn-slot" aria-hidden="true"></div>
      <footer class="mn-foot"><button type="button" class="btn pri mn-ok"${preview ? ' tabindex="-1"' : ''}><span class="mn-lbl"><span class="mn-l1">Təsdiq edirəm</span><span class="mn-l2" aria-hidden="true">Təsdiqləndi</span></span></button><span class="mn-hint">Oxudum və məlumatlandım</span></footer>
    </article>`;
  }

  const HIT = 300; /* möhürün kağıza dəydiyi an (ms) — CSS və səs ilə eynidir */
  /* Möhür bir dəfə canvas-a çəkilir; animasiya zamanı yalnız transform/opacity dəyişir */
  function makeStamp(date, color) {
    const wrap = document.createElement('div');
    wrap.className = 'stp'; wrap.setAttribute('aria-hidden', 'true');
    wrap.innerHTML = '<div class="stp-shadow"></div>';
    const cv = document.createElement('canvas'), k = Math.min(window.devicePixelRatio || 1, 2) * 154 / 200;
    cv.className = 'stp-ink'; cv.width = cv.height = Math.round(200 * k); wrap.appendChild(cv);
    const c = cv.getContext('2d'); if (!c) return wrap;
    c.scale(k, k); c.fillStyle = c.strokeStyle = color; c.textAlign = 'center';
    const font = s => { c.font = '700 ' + s + 'px Georgia, serif'; };
    const ring = (r, w, a0, a1) => { c.lineWidth = w; c.beginPath(); c.arc(100, 100, r, a0 || 0, a1 || Math.PI * 2); c.stroke(); };
    ring(95, 5); ring(88, 1.5); ring(62, 2, Math.PI * 1.07, Math.PI * 1.93); ring(62, 2, Math.PI * .1, Math.PI * .9);
    const arc = (text, r, top) => {
      const w = [...text].map(ch => c.measureText(ch).width + 2), dir = top ? 1 : -1;
      let a = (top ? -Math.PI / 2 : Math.PI / 2) - dir * w.reduce((s, x) => s + x, 0) / r / 2;
      [...text].forEach((ch, i) => {
        a += dir * w[i] / r / 2;
        c.save(); c.translate(100 + r * Math.cos(a), 100 + r * Math.sin(a)); c.rotate(a + dir * Math.PI / 2); c.fillText(ch, 0, 0); c.restore();
        a += dir * w[i] / r / 2;
      });
    };
    font(13); arc('SEAMANOG', 72, true);
    font(10); arc('NOTICE TO MARINERS', 82, false);
    font(30); c.fillText('⚓︎', 100, 78);
    c.lineWidth = 3.5; c.strokeRect(14, 86, 172, 34);
    font(20); c.fillText('TƏSDİQ EDİLDİ', 100, 110, 156);
    font(13); c.fillText(date, 100, 142);
    /* rezin möhür dənəvərliyi */
    c.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < 1100; i++) {
      c.globalAlpha = .3 + Math.random() * .6;
      c.fillRect(Math.random() * 200, Math.random() * 200, .6 + Math.random() * 1.6, .6 + Math.random() * 1.6);
    }
    return wrap;
  }
  let box = null, boxId = '', busy = false, guard = null, held = [];
  const cfg = window.APP_CONFIG || {};
  const hold = el => { if (el !== box && el.nodeType === 1 && !el.inert) { el.inert = true; held.push(el); } };
  const keys = e => {
    e.stopImmediatePropagation();
    const ok = box.querySelector('.mn-ok');
    if (e.key === 'Tab') { e.preventDefault(); ok.focus(); }
  };
  function close() {
    if (!box) return;
    guard.disconnect(); window.removeEventListener('keydown', keys, true);
    held.forEach(el => { el.inert = false; }); held = [];
    box.remove(); box = null; boxId = ''; document.body.classList.remove('mn-lock');
  }
  /* cihaz üzrə təsdiq serverdə də qeyd olunur (admin sayı görür) */
  function record(id) {
    try {
      let v = localStorage.getItem('seamanog_vid');
      if (!v) { v = Math.random().toString(36).slice(2, 12); localStorage.setItem('seamanog_vid', v); }
      if (window.Store.remote) firebase.database().ref(`${cfg.statsPath || 'exam_stats'}/ack/${id}/${v.replace(/[.#$\[\]\/]/g, '')}`).set(firebase.database.ServerValue.TIMESTAMP).catch(() => {});
    } catch (e) {}
  }
  function show(n) {
    const SFX = window.SFX || { play() {} };
    box = document.createElement('div'); boxId = n.id;
    box.id = 'mariners'; box.innerHTML = card(n, false);
    const host = box, ok = host.querySelector('.mn-ok'), mn = host.querySelector('.mn');
    document.body.appendChild(host); document.body.classList.add('mn-lock');
    const stamp = makeStamp(dateOf({ ts: Date.now() }), getComputedStyle(mn.querySelector('.mn-slot')).color);
    [...document.body.children].forEach(hold);
    guard = new MutationObserver(l => l.forEach(m => m.addedNodes.forEach(hold))); guard.observe(document.body, { childList: true });
    window.addEventListener('keydown', keys, true);
    requestAnimationFrame(() => host.classList.add('in'));
    setTimeout(() => SFX.play('open'), 120);
    setTimeout(() => { if (!ok.disabled) ok.focus({ preventScroll: true }); }, 500);
    ok.addEventListener('click', () => {
      if (busy) return; busy = true; ok.disabled = true;
      mn.classList.add('confirmed', 'stamping');
      const slot = mn.querySelector('.mn-slot');
      slot.scrollIntoView({ block: 'nearest' });
      slot.appendChild(stamp);
      if (SFX.stamp) SFX.stamp(HIT / 1000);
      setTimeout(() => { if (navigator.vibrate && (!SFX.config || SFX.config.vibe)) navigator.vibrate(45); }, HIT);
      setTimeout(() => host.classList.add('out'), 1900);
      setTimeout(() => { setAck(n.id); record(n.id); busy = false; close(); check(); }, 2350);
    });
  }
  function check() {
    const Store = window.Store;
    if (busy || !Store || Store.loading || (window.Admin && window.Admin.isOpen())) return;
    const n = Store.notice;
    if (!n || n.id === getAck()) return close();
    if (boxId === n.id) return;
    close(); show(n);
  }
  /* açılışda və sonradan real vaxtda */
  function init(Store) { Store.subscribe(check); Store.ready.then(check); }
  window.Notice = { KINDS, card, init, check, getAck, numOf, dateOf };
})();
