(function () {
'use strict';
const D = (window.EXAM && window.EXAM.categories) || [];
const Store = window.Store;
const SFX = window.SFX || { play() {}, vibrate() {} };
const Stats = window.Stats || { page() {}, tab() {}, topic() {}, finish() {} };
const FX = window.FX || { burst() {}, confetti() {} };
const CAT = {
  siravi: { title: 'Sıravi heyət hazırlığı', desc: 'Gəmi sıravi heyəti üçün imtahan mövzuları' },
  special: { title: 'Xüsusi hazırlıq', desc: 'Xüsusi hazırlıq kursları üzrə fənnlər' },
  certdip: { title: 'Sertifikat / Diplom', desc: 'Sertifikat və diplom imtahanı fənnləri' }
};
const ICON = {
  siravi: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M5 5h14v14H5z"/><path d="M8 9h8M8 13h8M8 17h5"/></svg>',
  special: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l7 3v5c0 4.5-3 8.3-7 10-4-1.7-7-5.5-7-10V6z"/><path d="M9 12l2 2 4-4"/></svg>',
  certdip: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="9" r="5"/><path d="M8.5 13.5L7 21l5-3 5 3-1.5-7.5"/></svg>'
};
const MSG = 'Hal hazırda bu bölümə yenilənir. Tezliklə işlək vəziyyətdə olacaq.';
/* İmtahan rejimi qaydaları: random 20 sual, 20 dəqiqə, hər sualda 5 variant */
const EXAM_COUNT = 20;
const EXAM_SECONDS = 20 * 60;
const L = 'ABCDEFGH';
const optL = k => L[k] || String(k + 1);
const REDUCED = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

const $ = (s, r = document) => r.querySelector(s);
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const enc = p => /^(data|db):/.test(p) ? p : p.split('/').map(encodeURIComponent).join('/');
const norm = s => String(s).toLowerCase().replace(/ə/g, 'e').replace(/ı/g, 'i').replace(/ö/g, 'o').replace(/ü/g, 'u').replace(/ş/g, 's').replace(/ç/g, 'c').replace(/ğ/g, 'g');
const keyOf = s => norm(s).replace(/\s+/g, ' ').trim();
const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const nice = n => { n = n.replace(/^Sıravi heyət\s*-\s*/i, '').replace(/\s+imtahan mövzuları üzrə nümunəvi suallar$/i, '').trim(); return n.charAt(0).toLocaleUpperCase('az') + n.slice(1); };
const fmtSize = b => b > 1048576 ? (b / 1048576).toFixed(1) + ' MB' : Math.round(b / 1024) + ' KB';
const mmss = s => { s = Math.max(0, Math.round(s)); return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0'); };
const wait = ms => new Promise(r => setTimeout(r, REDUCED ? Math.min(ms, 80) : ms));

function toast(msg) {
  const t = $('#toast'); t.textContent = msg; t.classList.add('show');
  clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('show'), 2600);
}
window.AppToast = toast;

function modal(title, body, btn) {
  const m = $('#modal');
  const IC = '<span class="mdl-ic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="11" width="14" height="9" rx="2.5"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg></span>';
  m.innerHTML = `<div class="mdl-bg"><div class="mdl note" role="dialog" aria-modal="true">${IC}<h3>${esc(title)}</h3><p>${esc(body)}</p><button class="btn pri" id="mx">${esc(btn || 'Bağla')}</button></div></div>`;
  m.hidden = false;
  const close = () => { m.hidden = true; m.innerHTML = ''; };
  $('#mx').onclick = close; $('.mdl-bg', m).onclick = e => { if (e.target.classList.contains('mdl-bg')) close(); };
}

/* Bölmə qapısı: server cavabı gələnə qədər və ya bölmə deaktivdirsə HEÇ BİR giriş yoxdur */
function gate(id) {
  if (Store.loading) { SFX.play('error'); toast('Bölmələrin vəziyyəti yoxlanılır, bir saniyə gözləyin…'); return false; }
  if (!Store.sectionActive(id)) { SFX.play('error'); modal(CAT[id].title, MSG); return false; }
  return true;
}

/* ---------- brauzer tarixçəsi (geri/irəli düymələri saytdan çıxarmır, əvvəlki hissəyə qaytarır) ---------- */
const H = {
  i: 0, ok: false,
  tab() { const a = document.querySelector('.tab.active'); return a ? a.dataset.tab : 'exam'; },
  snap() { return { app: 1, i: H.i, v: V === 'result' ? 'result' : V, cat: S.cat, tab: H.tab() }; },
  push() { try { H.i++; history.pushState(H.snap(), ''); } catch (e) {} },
  replace() { try { history.replaceState(H.snap(), ''); } catch (e) {} },
  /* tətbiqin öz “geri” düymələri: tarixçədə əvvəlki qeyd varsa ora qayıt, yoxdursa birbaşa göstər */
  back(fallback) { if (history.state && history.state.app && history.state.i > 0) { H.ok = true; history.back(); } else fallback(); }
};
if ('scrollRestoration' in history) history.scrollRestoration = 'manual';

/* ---------- tabs ---------- */
function setTab(name) {
  document.querySelectorAll('.tab').forEach(x => { const on = x.dataset.tab === name; x.classList.toggle('active', on); x.setAttribute('aria-selected', on); });
  document.querySelectorAll('.panel').forEach(p => p.classList.toggle('active', p.id === name));
}
document.querySelectorAll('.tab').forEach(b => b.addEventListener('click', () => {
  if (b.classList.contains('active')) return;
  setTab(b.dataset.tab); H.push();
  SFX.play('nav');
  Stats.tab(b.dataset.tab);
  window.scrollTo(0, 0);
}));

/* ---------- search helper (gizli giriş) ---------- */
function bindSearch(input, onText) {
  input.addEventListener('input', () => {
    if (input.value.trim() === '1006') {
      input.value = ''; onText('');
      if (window.Admin) window.Admin.open();
      return;
    }
    onText(input.value);
  });
}

/* ---------- exam: setup ---------- */
const S = { mode: 'practice', filter: '', cat: null };
let V = 'cats';           // cats | topics | quiz | result
let Q = null;
const exam = $('#exam');

const allTopics = () => D.flatMap(c => c.topics.map(t => ({ c, t })));
const qcount = t => Store.questions(t).length;
const modeName = () => S.mode === 'exam' ? 'İmtahan rejimi' : 'Məşq rejimi';

function setupFrame(inner) {
  const isExam = S.mode === 'exam';
  exam.innerHTML = `
  <div class="hero slim">
    <label class="searchbox wide"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg>
    <input id="sq" type="search" autocomplete="off" placeholder="Fənn axtar" value="${esc(S.filter)}"></label>
  </div>
  <div class="mode-grid" role="radiogroup" aria-label="Rejim seçimi">
    <button class="mode-card ${!isExam ? 'on' : ''}" data-mode="practice" role="radio" aria-checked="${!isExam}">
      <span class="mode-ic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20V4a2 2 0 0 0-2-2H6.5A2.5 2.5 0 0 0 4 4.5z"/><path d="M4 19.5A2.5 2.5 0 0 0 6.5 22H20v-5"/></svg></span>
      <span class="mode-t">Məşq</span>
    </button>
    <button class="mode-card ${isExam ? 'on' : ''}" data-mode="exam" role="radio" aria-checked="${isExam}">
      <span class="mode-ic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2M9.5 3h5"/></svg></span>
      <span class="mode-t">İmtahan</span>
    </button>
  </div>
  <div id="body">${inner}</div>`;
  exam.querySelectorAll('.mode-card').forEach(b => b.onclick = () => {
    if (S.mode === b.dataset.mode) return;
    S.mode = b.dataset.mode; SFX.play('mode'); renderSetup();
  });
  bindSearch($('#sq'), v => { S.filter = v; refreshBody(); });
}

function topicCard(c, t) {
  return `<button class="topic reveal" data-c="${c.id}" data-t="${t.id}"><span class="t">${esc(nice(t.name))}</span><span class="enter">Daxil ol</span></button>`;
}

function bodyHTML() {
  const f = norm(S.filter.trim());
  if (f) {
    let h = '';
    D.forEach(c => {
      const ts = c.topics.filter(t => norm(nice(t.name)).includes(f));
      if (!ts.length) return;
      h += `<h2>${esc(CAT[c.id].title)}${Store.loading || Store.sectionActive(c.id) ? '' : ' <span class="badge off">Yenilənir</span>'}</h2><div class="grid">${ts.map(t => topicCard(c, t)).join('')}</div>`;
    });
    return h || '<p class="empty">Axtarışa uyğun fənn tapılmadı.</p>';
  }
  if (V === 'topics' && S.cat) {
    const c = D.find(x => x.id === S.cat);
    let h = `<div class="crumb"><button class="btn" id="back">Bölmələr</button><span class="crumb-t">${esc(CAT[c.id].title)}</span></div>`;
    if (Store.loading) return h + `<div class="notice"><b>${esc(CAT[c.id].title)}</b><p>Bölmənin vəziyyəti yoxlanılır…</p></div>`;
    if (!Store.sectionActive(c.id)) return h + `<div class="notice"><b>${esc(CAT[c.id].title)}</b><p>${esc(MSG)}</p></div>`;
    h += `<div class="grid">${c.topics.map(t => topicCard(c, t)).join('')}</div>`;
    return h;
  }
  return `<div class="cat-grid">${D.map(c => {
    const wt = Store.loading, on = wt || Store.sectionActive(c.id), tn = c.topics.reduce((n, t) => n + qcount(t), 0);
    return `<button class="cat reveal ${on ? '' : 'off'}${wt ? ' wait' : ''}" data-c="${c.id}"><span class="cat-ic">${ICON[c.id]}</span><span class="cat-t">${esc(CAT[c.id].title)}</span><span class="cat-d">${esc(CAT[c.id].desc)}</span>
      <span class="cat-m"><span>${c.topics.length} fənn</span><span>${tn.toLocaleString('az')} sual</span></span><span class="badge ${wt ? 'wait' : on ? 'on' : 'off'}">${wt ? 'Yoxlanılır' : on ? 'Aktiv' : 'Yenilənir'}</span></button>`;
  }).join('')}</div>`;
}

function bindBody() {
  const back = $('#back'); if (back) back.onclick = () => { SFX.play('nav'); H.back(() => { V = 'cats'; S.cat = null; refreshBody(); }); };
  exam.querySelectorAll('.cat').forEach(b => b.onclick = () => {
    const id = b.dataset.c;
    if (!gate(id)) return;
    V = 'topics'; S.cat = id; H.push(); SFX.play('open'); Stats.page('Bölmə: ' + CAT[id].title); refreshBody(); window.scrollTo(0, 0);
  });
  exam.querySelectorAll('.topic').forEach(b => b.onclick = () => {
    const c = D.find(x => x.id === b.dataset.c);
    if (!gate(c.id)) return;
    const t = c.topics.find(x => x.id === b.dataset.t);
    begin(c.id, nice(t.name), Store.questions(t), { mode: S.mode, tid: t.id, tname: nice(t.name) });
  });
  if (window.FXObserve) window.FXObserve(exam);
}

function refreshBody() { const b = $('#body'); if (!b) return; b.innerHTML = bodyHTML(); bindBody(); }
function renderSetup() { Stats.page(S.cat ? 'Bölmə: ' + CAT[S.cat].title : 'İmtahan bölməsi'); stopTimer(); Q = null; if (V === 'quiz' || V === 'result') V = S.cat ? 'topics' : 'cats'; setupFrame(bodyHTML()); bindBody(); }

/* ---------- İmtahan elementlərinin hazırlanması (PDF-dən gələn real variantlar və açıq suallar) ----------
   Heç bir süni/yeni variant yaradılmır; variantlar shuffle olunanda onlara aid oi şəkilləri və düzgün cavab
   işarəsi (c) həmin variantın öz obyekti daxilində olduğundan birlikdə qarışır. */
const FIXED = /D[üu]zg[üu]n cavab|yuxar[ıi]dak[ıi]|hamısı|heç biri|bütün|\b[A-F]\s*(və|,|-)\s*[A-F]\b/i;
const imgsOf = q => {
  if (!q) return [];
  const v = q.img;
  if (Array.isArray(v)) return v.filter(x => typeof x === 'string' && x);
  return (typeof v === 'string' && v) ? [v] : [];
};
const oisOf = (q, n) => {
  const src = (q && Array.isArray(q.oi)) ? q.oi : [];
  const out = [];
  for (let i = 0; i < n; i++) out.push(typeof src[i] === 'string' ? src[i] : '');
  return out;
};

function prep(q, pool, catId, examMode) {
  const kind = q.kind === 'dc' ? 'dc' : 'mcq';
  const img = imgsOf(q);
  if (kind === 'dc') {
    return { id: q.id, kind: 'dc', q: String(q.q || ''), img, o: [], a: -1, answer: typeof q.answer === 'string' ? q.answer : '',
      typed: '', revealed: false, okSelf: null, pick: null };
  }
  const rawO = Array.isArray(q.o) ? q.o : [];
  const oi = oisOf(q, rawO.length);
  let o = rawO.map((t, i) => ({ t: String(t == null ? '' : t), im: oi[i] || '', c: q.a !== -1 && i === q.a }));
  if (!o.some(x => FIXED.test(x.t))) o = shuffle(o);
  const a = o.findIndex(x => x.c);
  return { id: q.id, kind: 'mcq', q: String(q.q || ''), img, o, a: (typeof a === 'number' ? a : -1), answer: '',
    typed: '', revealed: false, okSelf: null, pick: null };
}

function resetForRun(x) {
  const isD = x.kind === 'dc';
  return {
    id: x.id, kind: isD ? 'dc' : 'mcq', q: String(x.q || ''), img: Array.isArray(x.img) ? x.img.slice() : imgsOf(x),
    answer: typeof x.answer === 'string' ? x.answer : '',
    o: isD ? [] : (x.o || []).map(o => ({ t: o.t, im: o.im || '', c: !!o.c })),
    a: isD ? -1 : (typeof x.a === 'number' ? x.a : -1),
    typed: '', revealed: false, okSelf: null, pick: null
  };
}

/* ---------- exam: start ---------- */
let starting = false;
async function begin(cat, title, pool, opts) {
  opts = opts || {};
  if (starting) return;
  if (!gate(cat)) return;
  const mode = opts.mode || S.mode;
  if (!pool.length && !opts.fixedItems) { toast('Bu fənn üzrə aktiv sual yoxdur.'); SFX.play('error'); return; }
  starting = true;
  let items;
  if (opts.fixedItems) {
    items = opts.fixedItems.map(x => resetForRun(x));
  } else if (mode === 'exam') {
    /* İmtahan: random 20 sual */
    items = shuffle(pool).slice(0, EXAM_COUNT).map(q => prep(q, pool, cat, true));
  } else {
    /* Məşq: fənnin bütün sualları */
    items = shuffle(pool).map(q => prep(q, pool, cat, false));
  }
  const info = {
    cat, title, count: items.length, mode,
    chips: mode === 'exam'
      ? [`${EXAM_SECONDS / 60} dəqiqə`, `${items.length} sual`, 'İmtahan rejimi']
      : ['Bütün suallar', 'Vaxt limiti yoxdur', 'Məşq rejimi']
  };
  SFX.play('start');
  try { await playIntro(info); } finally { starting = false; }
  /* Giriş animasiyası zamanı admin bölməni bağlaya bilər — yenidən yoxla */
  if (!Store.sectionActive(cat)) { renderSetup(); gate(cat); return; }
  Q = {
    cat, title, mode, items, i: 0, pool,
    tid: opts.tid || null, tname: opts.tname || title, baseTitle: opts.baseTitle || title,
    start: Date.now(),
    deadline: mode === 'exam' ? Date.now() + EXAM_SECONDS * 1000 : null,
    timer: null, lastTickSec: -1
  };
  V = 'quiz'; H.push();
  /* Statistika: məşq/imtahan HƏQİQƏTƏN başladı (hər başlanğıc — o cümlədən təkrar — bir dəfə) */
  if (Q.tid) Stats.start(cat, Q.tid, Q.tname, mode);
  Stats.page((mode === 'exam' ? 'İmtahan: ' : 'Məşq: ') + title);
  startTimer(); renderQ(); window.scrollTo(0, 0);
}

/* ---------- animations ---------- */
const COMPASS = `<svg class="compass" viewBox="0 0 160 160" fill="none" stroke="currentColor" stroke-width="1.4" aria-hidden="true">
<circle class="c1" cx="80" cy="80" r="72"/><circle class="c2" cx="80" cy="80" r="58" stroke-dasharray="3 7"/>
<g class="ticks">${Array.from({ length: 24 }, (_, i) => `<line x1="80" y1="${i % 6 === 0 ? 4 : 9}" x2="80" y2="16" transform="rotate(${i * 15} 80 80)"/>`).join('')}</g>
<path class="needle" d="M80 30 L88 80 L80 130 L72 80 Z"/><circle cx="80" cy="80" r="3.5" fill="currentColor" stroke="none"/></svg>`;
const WAVES = `<svg class="ov-waves" viewBox="0 0 1440 220" preserveAspectRatio="none" aria-hidden="true">
<path class="wv wv1" d="M0 110 C180 50 360 170 540 110 S900 50 1080 110 S1260 170 1440 110 L1440 220 L0 220Z"/>
<path class="wv wv2" d="M0 140 C200 90 380 190 560 140 S920 90 1100 140 S1280 190 1440 140 L1440 220 L0 220Z"/></svg>`;

function overlayOpen(html) {
  const ov = $('#overlay'); ov.innerHTML = html; ov.hidden = false; document.body.classList.add('lock'); return ov;
}
async function overlayClose() {
  const ov = $('#overlay'); const el = ov.firstElementChild; if (el) el.classList.add('out');
  await wait(450); ov.innerHTML = ''; ov.hidden = true; document.body.classList.remove('lock');
}

function seaScope() {
  let t = '';
  for (let d = 0; d < 360; d += 10) t += `<line x1="100" y1="6" x2="100" y2="${d % 90 ? 11 : 16}" transform="rotate(${d} 100 100)"/>`;
  return `<div class="sea-scope"><i class="sea-sweep"></i><svg viewBox="0 0 200 200" aria-hidden="true"><g class="sea-grid">${t}<circle cx="100" cy="100" r="94"/><circle cx="100" cy="100" r="68"/><circle cx="100" cy="100" r="42"/><path d="M100 18V182M18 100H182"/></g>
    <g class="sea-deg"><text x="100" y="28">000</text><text x="171" y="103">090</text><text x="100" y="179">180</text><text x="29" y="103">270</text></g></svg>
    <svg viewBox="0 0 80 80" class="cring" aria-hidden="true"><circle cx="40" cy="40" r="34"/></svg><b id="cn"></b></div>`;
}
const SHIP = '<svg class="sea-ship" viewBox="0 0 220 60" aria-hidden="true"><path d="M4 36h206l-18 20H20zM150 36V14h30v22zM158 14V5h8v9zM24 36V24h26v12zM54 36V24h26v12zM84 36V24h26v12zM114 36V24h26v12z"/></svg>';

/* Fənn adına uyğun emblem: [açar sözlər, rəng, SVG] */
const SUBJECTS = [
  [/aşpaz/, '#fb923c', '<path d="M7 14a4 4 0 1 1 1-7.9 4.5 4.5 0 0 1 8 0A4 4 0 1 1 17 14v6H7zM7 17h10"/>'],
  [/tibb/, '#f87171', '<path d="M9 3h6v6h6v6h-6v6H9v-6H3V9h6z"/>'],
  [/xəritə|radar|arpa/, '#34d399', '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4.5"/><path d="M12 12l6.4-6.4M12 3v2M3 12h2M12 19v2"/>'],
  [/kran/, '#fbbf24', '<path d="M6 21V4h3v17M3 21h9M6 4l14 4H9M9 4l-3 4M17 8v6m-2 0h4v3h-4z"/>'],
  [/elektri|elektron|volt|gərginli|generator/, '#facc15', '<path d="M13 2 4 14h7l-1 8 10-13h-7z"/>'],
  [/soyuducu|qazan|buxar|qaz/, '#f97316', '<path d="M12 2c1 4 6 6 6 12a6 6 0 0 1-12 0c0-3 2-4 2-7 2 1 3 3 3 5 2-2 2-6 1-10z"/>'],
  [/neft|kimy|tanker|marpol/, '#22d3ee', '<path d="M12 3s7 7.500 7 12a7 7 0 0 1-14 0c0-4.500 7-12 7-12zM9 15a3 3 0 0 0 3 3"/>'],
  [/xilas|axtarış|safety|təhlükəsiz|survival/, '#fb7185', '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4"/><path d="m5.600 5.600 3.600 3.600m5.600 5.600 3.600 3.600m0-12.800-3.600 3.600m-5.600 5.600-3.600 3.600"/>'],
  [/isps|əmniyyət/, '#60a5fa', '<path d="M12 3 4 6v6c0 5 3.500 7.500 8 9 4.500-1.500 8-4 8-9V6zM8.500 12l2.500 2.500 4.500-5"/>'],
  [/rabitə|gmdss/, '#a78bfa', '<path d="M12 10v11M8 21h8M8.500 12.500a5 5 0 1 1 7 0M5.500 15a9 9 0 1 1 13 0"/><circle cx="12" cy="9" r="1"/>'],
  [/ingilis|english/, '#38bdf8', '<path d="M3 5h18v12H11l-5 4v-4H3zM7 9h10M7 13h6"/>'],
  [/hüquq|konvensiya|colreg|qayda|məcəllə/, '#e2c275', '<path d="M12 3v18M7 21h10M4 7h16M4 7l-2.500 6a3 3 0 0 0 5 0zM20 7l-2.500 6a3 3 0 0 0 5 0z"/>'],
  [/astronom|meteorolog|naviqasiya/, '#818cf8', '<circle cx="12" cy="12" r="9"/><path d="m15.500 8.500-2 5-5 2 2-5z"/>'],
  [/konstruksiya|dayanaql|dayanıql/, '#94a3b8', '<path d="M3 20h18L12 4zM12 4v16M7.500 12h9"/>'],
  [/mexani|mexanizm|motor|mühərrik|energeti/, '#2dd4bf', '<circle cx="12" cy="12" r="3"/><circle cx="12" cy="12" r="7"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2"/>'],
  [/matros|sürücü|idarə|manevr|kapitan|körpü/, '#7dd3fc', '<circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2"/><path d="M12 2v8M12 14v8M2 12h8M14 12h8M5 5l5.500 5.500M13.500 13.500 19 19M19 5l-5.500 5.500M10.500 13.500 5 19"/>']
];
const ANCHOR = '<circle cx="12" cy="5" r="2.500"/><path d="M12 7.500V21M8 11h8M4 14c1 5 4.500 7 8 7s7-2 8-7"/>';

function playIntro(info) {
  return new Promise(async resolve => {
    const name = String(info.title + ' ' + CAT[info.cat].title).toLocaleLowerCase('az');
    const own = String(info.title).toLocaleLowerCase('az');
    const hit = SUBJECTS.find(x => x[0].test(own)) || SUBJECTS.find(x => x[0].test(name));
    const color = hit ? hit[1] : '#f5b942';
    const art = (hit ? hit[2] : ANCHOR).replace(/<(path|circle) /g, '<$1 pathLength="1" ');
    const ov = overlayOpen(`<div class="ov subj" style="--sc:${color}" role="dialog" aria-label="İmtahan başlayır">
      <button class="ov-skip" id="skip">Keç</button>
      <div class="sj-card">
        <div class="sj-emb"><svg viewBox="0 0 24 24" aria-hidden="true">${art}</svg></div>
        <p class="sj-cat">${esc(CAT[info.cat].title)}</p><h2>${esc(info.title)}</h2>
        <ul>${info.chips.map(c => `<li>${esc(c)}</li>`).join('')}</ul>
        <div class="sj-bar"><i></i></div>
        <div class="sj-go" id="go" aria-live="polite">Hazırlaşın</div>
      </div></div>`);
    let skipped = false;
    $('#skip').onclick = () => { skipped = true; };
    const step = async ms => { const end = Date.now() + (REDUCED ? 60 : ms); while (Date.now() < end && !skipped) await new Promise(r => setTimeout(r, 40)); };
    await step(1500);
    for (const n of ['3', '2', '1']) {
      if (skipped) break;
      $('#go').textContent = n; SFX.play('tick');
      await step(600);
    }
    if (!skipped) { $('#go').textContent = 'Uğurlar!'; SFX.play('go'); await step(500); }
    await overlayClose(); resolve();
  });
}

async function playFinish(title) {
  const { n, ok, pct } = scoreStats();
  const SWEEP = 1800, size = Math.max(2.2, Math.min(6, 26 / Math.sqrt(n)));
  /* sonar: hər sual bir siqnaldır, şüa üzərindən keçəndə yanır */
  const blips = Q.items.map((x, i) => {
    const a = (i * 137.508) % 360, r = Math.sqrt(2200 + 5600 * (i + .5) / n), rad = (a - 90) * Math.PI / 180;
    return `<circle class="bl ${statusOf(x)}" cx="${(r * Math.cos(rad)).toFixed(1)}" cy="${(r * Math.sin(rad)).toFixed(1)}" r="${size.toFixed(1)}" style="animation-delay:${Math.round(200 + a / 360 * SWEEP)}ms"/>`;
  }).join('');
  overlayOpen(`<div class="ov calc"><div class="ov-bg"></div><div class="ov-in fin ${pct >= 75 ? 'good' : pct >= 50 ? 'mid' : 'low'}">
    <h2 class="ov-title small">${esc(title)}</h2>
    <svg class="radar" viewBox="-100 -100 200 200" role="img" aria-label="${n} sualdan ${ok} düzgün, ${pct} faiz">
      <circle class="grid" r="96"/><circle class="grid" r="68"/><path class="grid" d="M-96 0H96M0-96V96"/>
      <g class="sweep"><path d="M0 0V-96A96 96 0 0 0-33-90.2Z"/><path d="M0 0V-96A96 96 0 0 0-61.7-73.5Z"/><path d="M0 0V-96A96 96 0 0 0-83.1-48Z"/></g>
      ${blips}
      <circle class="pulse" r="96"/><circle class="core" r="40"/>
      <text class="pc" y="4"><tspan id="finN">0</tspan><tspan class="u">%</tspan></text><text class="sm" y="21">${ok} / ${n}</text>
    </svg>
    <p class="fin-v">${verdict(pct)[0]}</p></div></div>`);
  setTimeout(() => { const el = $('#finN'); if (el) countUp(el, pct, SWEEP); }, 200);
  await wait(3300); await overlayClose();
}

/* ---------- timer ----------
   İmtahan: 20 dəqiqə geri sayım, vaxt bitəndə avtomatik bitir.
   Məşq: vaxt limiti yoxdur, keçən vaxt irəli sayılır. */
function stopTimer() { if (Q && Q.timer) { clearInterval(Q.timer); Q.timer = null; } }
function startTimer() { stopTimer(); Q.timer = setInterval(tick, 500); tick(); }
function tick() {
  if (!Q || V !== 'quiz') return;
  const el = $('#tm');
  if (Q.mode === 'exam') {
    const left = Math.ceil((Q.deadline - Date.now()) / 1000);
    if (el) {
      el.textContent = mmss(left);
      const b = el.closest('.timer');
      b.classList.toggle('warn', left <= 600 && left > 300);
      b.classList.toggle('crit', left <= 300);
    }
    if (left <= 10 && left > 0 && left !== Q.lastTickSec) { Q.lastTickSec = left; SFX.play('tick'); }
    if (left <= 0) { stopTimer(); SFX.play('error'); toast('Vaxt bitdi. İmtahan avtomatik tamamlandı.'); finish(); }
  } else if (el) {
    el.textContent = mmss((Date.now() - Q.start) / 1000);
  }
}

/* ---------- exam: quiz (variantlı MCQ, a:-1 MCQ və açıq cavablı kind:'dc' sualları) ---------- */
const isDC = it => it.kind === 'dc';
function isDone(it) {
  if (isDC(it)) return it.okSelf !== null && it.okSelf !== undefined;
  return it.pick !== null;
}
function statusOf(it) {
  if (isDC(it)) {
    if (it.okSelf === true) return 'ok';
    if (it.okSelf === false) return 'bad';
    return 'skip';
  }
  if (it.a === -1) return it.pick === null ? 'skip' : 'na';
  if (it.pick === null) return 'skip';
  return (it.o[it.pick] && it.o[it.pick].c) ? 'ok' : 'bad';
}
function scoreStats() {
  const n = Q.items.length;
  let ok = 0, bad = 0, skip = 0, na = 0;
  Q.items.forEach(x => { const st = statusOf(x); if (st === 'ok') ok++; else if (st === 'bad') bad++; else if (st === 'na') na++; else skip++; });
  const pct = n ? Math.round(ok / n * 100) : 0;
  return { n, ok, bad, skip, na, pct };
}

function optInnerHtml(t, im, imCls) {
  const txt = t ? `<span class="ot-tx">${esc(t)}</span>` : '';
  const pic = im ? `<img class="${imCls}" src="${enc(im)}" alt="Variant şəkli" loading="lazy">` : '';
  return (txt + pic) || '<span class="ot-tx"></span>';
}

function renderQ() {
  const it = Q.items[Q.i], n = Q.items.length, prac = Q.mode === 'practice';
  const dc = isDC(it);
  const locked = !dc && prac && it.a !== -1 && it.pick !== null;
  const answered = Q.items.filter(isDone).length;
  const timeVal = prac ? mmss((Date.now() - Q.start) / 1000) : mmss(Math.max(0, (Q.deadline - Date.now()) / 1000));
  const timeLbl = prac ? 'Keçən vaxt' : 'Qalan vaxt';
  const y = window.scrollY;
  const legend = prac
    ? `<span><i class="lg cur"></i>Cari</span><span><i class="lg ok"></i>Düzgün</span><span><i class="lg bad"></i>Yanlış</span><span><i class="lg"></i>Cavabsız</span>`
    : `<span><i class="lg cur"></i>Cari</span><span><i class="lg"></i>Cavabsız</span>`;
  let h = `<div class="qbar"><button class="btn sm" id="qx" aria-label="Çıxış">Çıxış</button><div class="qtitle">${esc(Q.title)}</div>
    <div class="timer" title="${timeLbl}"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2M9.5 3h5"/></svg><span id="tm">${timeVal}</span></div></div>
  <div class="card qcard"><div class="qhead"><span class="qno">Sual <b>${Q.i + 1}</b> / ${n}</span><span class="qans">Cavablanıb: <b>${answered}</b> / ${n}</span></div>
  <div class="bar"><i style="width:${(Q.i + 1) / n * 100}%"></i></div>
  <p class="qtext">${esc(it.q)}</p>`;
  if (it.img.length) h += `<div class="qimgs">${it.img.map(s => `<img src="${enc(s)}" alt="Sual şəkli" loading="lazy">`).join('')}</div>`;

  if (dc) {
    h += `<div class="dc-wrap">
      <label class="dc-lbl" for="dcIn">Cavabınız (istəyə bağlı):</label>
      <textarea id="dcIn" class="dc-in" rows="2" placeholder="Cavabı buraya yazın…">${esc(it.typed || '')}</textarea>
      <div class="dc-btns"><button class="btn ${it.revealed ? '' : 'pri'}" id="dcReveal">${it.revealed ? 'Cavabı gizlət' : 'Düzgün cavabı göstər'}</button></div>`;
    if (it.revealed) {
      const hasAns = !!it.answer;
      h += `<div class="dc-ans">
        <div class="dc-ans-k">Düzgün cavab:</div>
        <div class="dc-ans-v">${hasAns ? esc(it.answer) : '<span class="dc-muted">Bu sual üçün hazır cavab mətni mənbədə qeyd olunmayıb — özünüzü qiymətləndirə bilərsiniz.</span>'}</div>
      </div>
      <div class="dc-grade"><span>Özünüzü qiymətləndirin:</span><button class="btn ${it.okSelf === true ? 'dc-ok-on' : ''}" data-dc="1">Bildim</button><button class="btn ${it.okSelf === false ? 'dc-bad-on' : ''}" data-dc="0">Bilmədim</button></div>`;
    }
    h += `</div>`;
  } else {
    h += `<div class="opts">` + it.o.map((o, k) => {
      let cls = 'opt';
      if (locked) { if (o.c) cls += ' ok'; else if (it.pick === k) cls += ' bad'; }
      else if (it.pick === k) cls += ' sel';
      const hasIm = !!o.im;
      return `<button class="${cls}" data-k="${k}" ${locked ? 'disabled' : ''}><span class="k">${optL(k)}</span><span class="ot${hasIm ? ' has-im' : ''}">${optInnerHtml(o.t, o.im, 'opt-im')}</span></button>`;
    }).join('') + `</div>`;
    if (it.a === -1) h += `<p class="note dc-note">Bu sualın düzgün variantı mənbə PDF-də mavi ilə işarələnməyib — seçdiyiniz variant yadda saxlanılır.</p>`;
  }

  h += `<div class="nav"><button class="btn" id="pv" ${Q.i === 0 ? 'disabled' : ''}>Əvvəlki</button>
  ${Q.i < n - 1 ? `<button class="btn pri" id="nx">Növbəti</button>` : `<button class="btn pri" id="fin">İmtahanı bitir</button>`}</div></div>
  <section class="card qnav" aria-label="Sual naviqasiyası">
    <div class="qnav-h"><div class="qnav-t"><h3>Suallar</h3><span class="qnav-c">${answered} / ${n}</span></div><div class="legend">${legend}</div></div>
    <div class="pal">` + Q.items.map((x, k) => {
    let c = '';
    if (isDC(x)) {
      if (x.okSelf === true && prac) c = 'ok';
      else if (x.okSelf === false && prac) c = 'bad';
      else if (x.okSelf !== null && x.okSelf !== undefined) c = 'done';
    } else if (x.pick !== null) {
      c = (prac && x.a !== -1) ? (x.o[x.pick] && x.o[x.pick].c ? 'ok' : 'bad') : 'done';
    }
    return `<button class="${c} ${k === Q.i ? 'cur' : ''}" data-j="${k}" aria-label="Sual ${k + 1}" ${k === Q.i ? 'aria-current="true"' : ''}>${k + 1}</button>`;
  }).join('') + `</div>
    ${Q.i < n - 1 || answered < n ? `<div class="qnav-f"><button class="btn sm" id="fin2">İmtahanı bitir</button></div>` : ''}
  </section>`;
  exam.innerHTML = h;
  window.scrollTo(0, y);
  const ta = $('#dcIn', exam);
  if (ta) ta.addEventListener('input', () => { it.typed = ta.value; });
  const rev = $('#dcReveal', exam);
  if (rev) rev.onclick = () => { it.typed = ta ? ta.value : it.typed; it.revealed = !it.revealed; SFX.play('nav'); renderQ(); };
  exam.querySelectorAll('[data-dc]').forEach(b => b.onclick = () => {
    it.typed = ta ? ta.value : it.typed;
    it.okSelf = b.dataset.dc === '1'; it.revealed = true;
    SFX.play(prac ? (it.okSelf ? 'correct' : 'wrong') : 'select');
    renderQ();
  });
  $('#qx').onclick = () => { if (!answered || confirm('İmtahan dayandırılsın? Nəticələr itəcək.')) { SFX.play('nav'); H.back(renderSetup); } };
  exam.querySelectorAll('.opt').forEach(b => b.onclick = () => pick(+b.dataset.k, b));
  exam.querySelectorAll('.pal button').forEach(b => b.onclick = () => { Q.i = +b.dataset.j; SFX.play('nav'); renderQ(); window.scrollTo(0, 0); });
  $('#pv').onclick = () => { Q.i--; SFX.play('prev'); renderQ(); window.scrollTo(0, 0); };
  const nx = $('#nx');
  if (nx) nx.onclick = () => { Q.i++; SFX.play('next'); renderQ(); window.scrollTo(0, 0); };
  const tryFinish = () => {
    const miss = n - Q.items.filter(isDone).length;
    if (miss && !confirm(`${miss} sual cavablandırılmayıb. İmtahan bitirilsin?`)) return;
    finish();
  };
  const fin = $('#fin'), fin2 = $('#fin2');
  if (fin) fin.onclick = tryFinish;
  if (fin2) fin2.onclick = tryFinish;
}

function pick(k, btn) {
  const it = Q.items[Q.i];
  if (!it || isDC(it) || !it.o || !it.o[k]) return;
  if (Q.mode === 'practice' && it.a !== -1 && it.pick !== null) return;
  it.pick = k;
  if (Q.mode === 'practice' && it.a !== -1) {
    const ok = it.o[k].c;
    SFX.play(ok ? 'correct' : 'wrong');
    SFX.vibrate(ok ? [30] : [60, 40, 60]);
    if (ok && btn && window.FX) {
      const r = btn.getBoundingClientRect();
      FX.burst(r.left + r.width / 2, r.top + r.height / 2, 26, FX.okColors ? FX.okColors() : undefined);
    }
  } else {
    SFX.play('pick');
  }
  renderQ();
}

/* ---------- exam: result ---------- */
async function finish() {
  if (!Q || V === 'result') return;
  stopTimer();
  Q.elapsed = Math.round((Date.now() - Q.start) / 1000);
  V = 'result'; H.replace();
  Stats.finish(Q.mode, scoreStats().pct, Q.cat, Q.tid, Q.tname);
  Stats.page('Nəticə: ' + Q.title);
  await playFinish(Q.title);
  renderResult('all');
}

function verdict(p) {
  if (p >= 90) return ['Əla nəticə', 'Mövzunu mükəmməl bilirsiniz.'];
  if (p >= 75) return ['Yaxşı nəticə', 'Bilik səviyyəniz yaxşıdır, qısa təkrar kifayətdir.'];
  if (p >= 50) return ['Orta nəticə', 'Səhv cavabladığınız mövzuları təkrarlayın.'];
  return ['Təkrar tövsiyə olunur', 'Materiallar bölməsindəki PDF-ləri oxuyub yenidən cəhd edin.'];
}

function countUp(el, to, ms) {
  if (REDUCED) { el.textContent = to; return; }
  const t0 = performance.now();
  const f = t => { const p = Math.min(1, (t - t0) / ms); el.textContent = Math.round(to * (1 - Math.pow(1 - p, 3))); if (p < 1) requestAnimationFrame(f); };
  requestAnimationFrame(f);
}

function renderResult(filter) {
  const n = Q.items.length;
  const { ok, bad, skip, na, pct } = scoreStats();
  const [vt, vs] = verdict(pct);
  const C = 2 * Math.PI * 52;
  const list = Q.items.map((x, i) => ({ x, i, s: statusOf(x) })).filter(r => filter === 'all' || r.s === filter);
  const lbl = { ok: 'Düzgün', bad: 'Yanlış', skip: 'Cavabsız', na: 'Cavab naməlum' };
  const modeLine = Q.mode === 'exam'
    ? `İmtahan rejimi · ${n} random sual · limit ${mmss(EXAM_SECONDS)}`
    : `Məşq rejimi · bütün suallar (${n})`;
  const filterBtns = [['all', 'Hamısı', n], ['ok', 'Düzgün', ok], ['bad', 'Yanlış', bad], ['skip', 'Cavabsız', skip]];
  if (na > 0) filterBtns.push(['na', 'Cavab naməlum', na]);
  /* GTA Menyu paketində: oyun üslublu 20 bölməli zolaq */
  const bar = window.SFX && SFX.config.pack === 'gtamenu'
    ? `<div class="gbar" aria-hidden="true">${Array.from({ length: 20 }, (_, k) => {
        const m = (k + .5) / 20 * n;
        return `<i class="${m < ok ? 'ok' : m < ok + bad ? 'bad' : m < ok + bad + skip ? 'skip' : 'na'}" style="--d:${k * 70}ms"></i>`;
      }).join('')}</div>`
    : `<div class="stack"><i class="s-ok" style="--w:${n ? ok / n * 100 : 0}%"></i><i class="s-bad" style="--w:${n ? bad / n * 100 : 0}%"></i><i class="s-skip" style="--w:${n ? skip / n * 100 : 0}%"></i></div>`;
  exam.innerHTML = `
  <div class="res">
    <div class="res-hero card">
      <div class="res-sub">${esc(CAT[Q.cat].title)}</div>
      <h1 class="res-title">${esc(Q.title)}</h1>
      <div class="res-mode">${esc(modeLine)}</div>
      <div class="res-main">
        <div class="ring"><svg viewBox="0 0 120 120"><circle class="bg" cx="60" cy="60" r="52"/><circle class="fg ${pct >= 75 ? 'good' : pct >= 50 ? 'mid' : 'low'}" cx="60" cy="60" r="52" stroke-dasharray="${C}" stroke-dashoffset="${C}"/></svg>
          <div class="ring-n"><b id="pc">0</b><span>%</span></div></div>
        <div class="res-txt"><div class="verdict">${vt}</div><p>${vs}</p>
          ${bar}</div>
      </div>
      <div class="kpis">
        <div class="kpi ok"><b>${ok}</b><span>Düzgün</span></div><div class="kpi bad"><b>${bad}</b><span>Yanlış</span></div>
        <div class="kpi skip"><b>${skip}</b><span>Cavabsız</span></div>${na > 0 ? `<div class="kpi na"><b>${na}</b><span>Cavab naməlum</span></div>` : ''}<div class="kpi"><b>${mmss(Q.elapsed)}</b><span>Sərf olunan vaxt</span></div>
        <div class="kpi"><b>${n}</b><span>Ümumi sual</span></div><div class="kpi"><b>${mmss(Math.round(Q.elapsed / Math.max(1, n)))}</b><span>Orta vaxt (sual)</span></div>
      </div>
      <div class="row"><button class="btn pri" id="again">Yenidən başla</button>
        <button class="btn" id="home">Fənnlərə qayıt</button></div>
    </div>
    <h2>Təfərrüatlar</h2>
    <div class="seg" id="rf">${filterBtns.map(a => `<button data-v="${a[0]}" class="${filter === a[0] ? 'on' : ''}">${a[1]} (${a[2]})</button>`).join('')}</div>
    <div class="rev">${list.length ? list.map((r, idx) => `<div class="card rv ${r.s}" style="--d:${Math.min(idx, 12) * 50}ms">
      <div class="rv-h"><span class="rv-n">Sual ${r.i + 1}</span><span class="tag ${r.s}">${lbl[r.s]}</span></div>
      <div class="rv-q">${esc(r.x.q)}</div>
      ${r.x.img.length ? `<div class="qimgs">${r.x.img.map(s => `<img src="${enc(s)}" alt="" loading="lazy">`).join('')}</div>` : ''}
      ${isDC(r.x)
        ? `<div class="rv-dc">${r.x.typed && r.x.typed.trim() ? `<div class="rv-dc-row"><b>Sizin cavabınız:</b> ${esc(r.x.typed)}</div>` : ''}<div class="rv-dc-row"><b>Düzgün cavab:</b> ${r.x.answer ? esc(r.x.answer) : '<span class="dc-muted">Mənbədə cavab mətni verilməyib.</span>'}</div></div>`
        : `<ul class="rv-o">${r.x.o.map((o, k) => {
            const cls = o.c ? 'right' : (r.x.pick === k ? (r.x.a === -1 ? 'na-pick' : 'wrong') : '');
            const em = o.c ? '<em>Düzgün cavab</em>' : (r.x.pick === k ? '<em>Sizin cavab</em>' : '');
            return `<li class="${cls}"><span class="k">${optL(k)}</span><span class="rv-ot${o.im ? ' has-im' : ''}">${optInnerHtml(o.t, o.im, 'rv-im')}</span>${em}</li>`;
          }).join('')}</ul>${r.x.a === -1 ? '<p class="note dc-note">Bu sualın düzgün variantı mənbə PDF-də mavi ilə işarələnməyib.</p>' : ''}`}
    </div>`).join('') : '<p class="empty">Bu qrupda sual yoxdur.</p>'}</div>
  </div>`;
  window.scrollTo(0, 0);
  if (filter === 'all') {
    requestAnimationFrame(() => requestAnimationFrame(() => {
      const fg = $('.ring .fg'); if (fg) fg.style.strokeDashoffset = C * (1 - pct / 100);
      countUp($('#pc'), pct, 1600);
      SFX.result(pct, 1600);
      exam.querySelectorAll('.stack i').forEach(i => i.classList.add('go'));
    }));
    if (pct >= 75) setTimeout(() => FX.confetti(), 500);
  } else {
    const fg = $('.ring .fg'); fg.style.transition = 'none'; fg.style.strokeDashoffset = C * (1 - pct / 100); $('#pc').textContent = pct;
    exam.querySelectorAll('.stack i').forEach(i => { i.style.transition = 'none'; i.classList.add('go'); });
    exam.querySelector('.res-hero').classList.add('static');
  }
  $('#rf').onclick = e => { const b = e.target.closest('button'); if (b) { const y = window.scrollY; SFX.play('nav'); renderResult(b.dataset.v); window.scrollTo(0, y); } };
  $('#again').onclick = () => begin(Q.cat, Q.baseTitle, Q.pool, { mode: Q.mode, tid: Q.tid, tname: Q.tname });
  $('#home').onclick = () => { SFX.play('nav'); H.back(renderSetup); };
}

document.addEventListener('keydown', e => {
  if (V !== 'quiz' || !Q || !$('#exam').classList.contains('active') || !$('.qtext')) return;
  if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;
  const it = Q.items[Q.i];
  const k = '123456789'.indexOf(e.key);
  if (it && !isDC(it) && k >= 0 && k < it.o.length) pick(k, exam.querySelectorAll('.opt')[k]);
  else if (e.key === 'ArrowRight' && Q.i < Q.items.length - 1) { Q.i++; SFX.play('next'); renderQ(); }
  else if (e.key === 'ArrowLeft' && Q.i > 0) { Q.i--; SFX.play('prev'); renderQ(); }
});

/* ---------- materials ---------- */
const mat = $('#materials'); let mf = '';
function matBody() {
  const f = norm(mf.trim()); let h = '';
  D.forEach(c => {
    const ts = c.topics.filter(t => !f || norm(nice(t.name)).includes(f)); if (!ts.length) return;
    h += `<h2>${esc(CAT[c.id].title)} <span class="pill">${ts.length}</span></h2><div class="mats">` + ts.map(t => {
      const u = enc(t.pdf);
      return `<div class="mat"><div><div class="t">${esc(nice(t.name))}</div><div class="m">PDF · ${fmtSize(t.size)}</div></div>
      <div class="acts"><a class="btn pri" href="${u}" target="_blank" rel="noopener">Aç</a><a class="btn" href="${u}" download>Yüklə</a></div></div>`;
    }).join('') + `</div>`;
  });
  return h || '<p class="empty">Axtarışa uyğun sənəd tapılmadı.</p>';
}
function renderMat() {
  mat.innerHTML = `<div class="hero"><div class="eyebrow">PDF kitabxana</div><h1>Materiallar</h1><p class="sub">Sənədi açmaq üçün “Aç”, yadda saxlamaq üçün “Yüklə” düyməsini istifadə edin.</p>
  <label class="searchbox"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg>
  <input id="mq" type="search" autocomplete="off" placeholder="Sənəd axtar" value="${esc(mf)}"></label></div><div id="mbody">${matBody()}</div>`;
  bindSearch($('#mq'), v => { mf = v; $('#mbody').innerHTML = matBody(); if (window.FXObserve) window.FXObserve(mat); });
}

/* ---------- live updates from admin ---------- */
Store.subscribe(() => { if (V === 'cats' || V === 'topics') refreshBody(); });
/* ---------- başlığın hündürlüyü (sticky sual paneli başlığın altında dayansın) ---------- */
(function () {
  const top = document.querySelector('.top'); if (!top) return;
  const set = () => document.documentElement.style.setProperty('--top-h', top.offsetHeight + 'px');
  set();
  if ('ResizeObserver' in window) new ResizeObserver(set).observe(top); else window.addEventListener('resize', set);
})();
renderSetup(); renderMat();
H.replace();
if (window.Notice) window.Notice.init(Store);
window.addEventListener('popstate', e => {
  const st = e.state;
  if (window.Admin && window.Admin.isOpen && window.Admin.isOpen()) { window.Admin.close(true); if (st && st.i != null) H.i = st.i; return; }
  if (window.__admClosing) { window.__admClosing = false; if (st && st.i != null) H.i = st.i; return; }
  if (!st || !st.app) { H.i = 0; H.replace(); return; }
  /* Davam edən imtahandan geri çıxış: cavab verilibsə təsdiq istə */
  if (V === 'quiz' && Q && !H.ok && Q.items.some(isDone)) {
    if (!confirm('İmtahan dayandırılsın? Nəticələr itəcək.')) { history.pushState({ app: 1, i: ++H.i, v: 'quiz', cat: S.cat, tab: H.tab() }, ''); return; }
  }
  H.ok = false; H.i = st.i;
  if (st.tab !== H.tab()) setTab(st.tab);
  if (st.tab === 'exam') {
    /* quiz/result halına qayıdış mümkün deyil (Q yoxdur) — bölmə siyahısına göstər */
    S.cat = st.cat && D.some(c => c.id === st.cat) && Store.sectionActive(st.cat) ? st.cat : null;
    V = S.cat ? 'topics' : 'cats';
    if (st.v === 'quiz' || st.v === 'result') H.replace();
    renderSetup();
  }
  window.scrollTo(0, 0);
});
/* Server cavabı gələn kimi siyahı yenilənsin (“Yoxlanılır” → real vəziyyət) */
if (Store.loading) Store.ready.then(() => { if (V === 'cats' || V === 'topics') refreshBody(); });
})();
