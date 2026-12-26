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
  const seal = date => `<svg class="stp-ink" viewBox="0 0 200 200">
    <defs><filter id="stp-f" x="-10%" y="-10%" width="120%" height="120%"><feTurbulence type="fractalNoise" baseFrequency=".85" numOctaves="3" seed="7" result="n"/>
      <feDisplacementMap in="SourceGraphic" in2="n" scale="3.2" result="d"/><feColorMatrix in="n" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -2.6 2.45" result="m"/><feComposite in="d" in2="m" operator="in" result="g"/><feTurbulence type="fractalNoise" baseFrequency=".028" numOctaves="2" seed="11" result="p"/><feColorMatrix in="p" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -2.6 2.25" result="pm"/><feComposite in="g" in2="pm" operator="in" result="i"/><feGaussianBlur in="i" stdDeviation="1.4" result="bl"/><feComponentTransfer in="bl" result="halo"><feFuncA type="linear" slope=".3"/></feComponentTransfer><feMerge><feMergeNode in="halo"/><feMergeNode in="i"/></feMerge></filter>
      <path id="stp-t" d="M26 100a74 74 0 0 1 148 0"/><path id="stp-b" d="M18 100a82 82 0 0 0 164 0"/></defs>
    <g filter="url(#stp-f)" fill="currentColor" font-family="Georgia, 'Times New Roman', serif" font-weight="700" text-anchor="middle">
      <g fill="none" stroke="currentColor"><circle cx="100" cy="100" r="95" stroke-width="5"/><circle cx="100" cy="100" r="88" stroke-width="1.5"/><path d="M39.6 86a62 62 0 0 1 120.8 0M158.7 120a62 62 0 0 1-117.4 0" stroke-width="2"/></g>
      <text font-size="13" letter-spacing="3"><textPath href="#stp-t" startOffset="50%">SEAMANOG</textPath></text>
      <text font-size="10" letter-spacing="1.5"><textPath href="#stp-b" startOffset="50%">NOTICE TO MARINERS</textPath></text>
      <text x="100" y="78" font-size="30">⚓︎</text>
      <rect x="14" y="86" width="172" height="34" rx="4" fill="none" stroke="currentColor" stroke-width="3.5"/>
      <text x="100" y="110" font-size="20" textLength="156" lengthAdjust="spacingAndGlyphs">TƏSDİQ EDİLDİ</text>
      <text x="100" y="142" font-size="13" letter-spacing="1">${date}</text></g></svg>`;
  const stampHTML = date => `<div class="stp" aria-hidden="true"><div class="stp-shadow"></div>${seal(date)}</div>`;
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
      slot.insertAdjacentHTML('beforeend', stampHTML(dateOf({ ts: Date.now() })));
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
