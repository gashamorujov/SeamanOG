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
  const ANCHOR = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="5" r="2.2"/><path d="M12 7.2V21M8 11h8M4.5 14c.5 4 3.5 7 7.5 7s7-3 7.5-7"/></svg>';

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
      <footer class="mn-foot"><button type="button" class="btn pri mn-ok"${preview ? ' tabindex="-1"' : ''}>${ANCHOR}<span>Təsdiq edirəm</span></button><span class="mn-hint">Oxudum və məlumatlandım</span></footer>
      <div class="mn-stamp" aria-hidden="true">QƏBUL EDİLDİ</div>
    </article>`;
  }

  let shown = false;
  function show(n) {
    if (shown || !n) return; shown = true;
    const SFX = window.SFX || { play() {} };
    const host = document.createElement('div');
    host.id = 'mariners'; host.innerHTML = card(n, false);
    document.body.appendChild(host); document.body.classList.add('lock');
    const ok = host.querySelector('.mn-ok'), mn = host.querySelector('.mn');
    requestAnimationFrame(() => host.classList.add('in'));
    setTimeout(() => SFX.play('open'), 120);
    setTimeout(() => { try { ok.focus({ preventScroll: true }); } catch (e) {} }, 500);
    let done = false;
    ok.addEventListener('click', () => {
      if (done) return; done = true;
      setAck(n.id); SFX.play('correct');
      mn.classList.add('stamped');
      setTimeout(() => { host.classList.remove('in'); host.classList.add('out'); }, 800);
      setTimeout(() => { host.remove(); document.body.classList.remove('lock'); }, 1250);
    });
    /* fokus pəncərənin içində qalsın */
    host.addEventListener('keydown', e => { if (e.key === 'Tab') { e.preventDefault(); ok.focus(); } });
  }

  /* Sayt açılanda: server cavabı gələndən sonra, bu notice hələ təsdiqlənməyibsə göstər */
  function init(Store) {
    const go = () => { const n = Store.notice; if (n && n.id !== getAck()) show(n); };
    if (Store.loading) Store.ready.then(go); else go();
  }
  window.Notice = { KINDS, card, init, getAck, numOf, dateOf };
})();
