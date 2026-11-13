(function () {
'use strict';
const D = (window.EXAM && window.EXAM.categories) || [];
const Store = window.Store;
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
const DURATION = 40 * 60;
const L = 'ABCDEFGH';
const REDUCED = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

const $ = (s, r = document) => r.querySelector(s);
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const enc = p => p.split('/').map(encodeURIComponent).join('/');
const norm = s => String(s).toLowerCase().replace(/ə/g, 'e').replace(/ı/g, 'i').replace(/ö/g, 'o').replace(/ü/g, 'u').replace(/ş/g, 's').replace(/ç/g, 'c').replace(/ğ/g, 'g');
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
  m.innerHTML = `<div class="mdl-bg"><div class="mdl" role="dialog" aria-modal="true"><h3>${esc(title)}</h3><p>${esc(body)}</p><button class="btn pri" id="mx">${esc(btn || 'Bağla')}</button></div></div>`;
  m.hidden = false;
  const close = () => { m.hidden = true; m.innerHTML = ''; };
  $('#mx').onclick = close; $('.mdl-bg', m).onclick = e => { if (e.target.classList.contains('mdl-bg')) close(); };
}

/* ---------- tabs ---------- */
document.querySelectorAll('.tab').forEach(b => b.addEventListener('click', () => {
  document.querySelectorAll('.tab').forEach(x => x.classList.toggle('active', x === b));
  document.querySelectorAll('.panel').forEach(p => p.classList.toggle('active', p.id === b.dataset.tab));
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
const S = { mode: 'practice', count: 40, filter: '', cat: null };
let V = 'cats';           // cats | topics | quiz | result
let Q = null;
const exam = $('#exam');

const allTopics = () => D.flatMap(c => c.topics.map(t => ({ c, t })));
const qcount = t => Store.questions(t).length;
const SET_ICONS = {
  practice: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M18.4 5.6l-2.1 2.1M7.7 16.3l-2.1 2.1"/><circle cx="12" cy="12" r="4"/></svg>',
  exam: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 3.5h10a2 2 0 0 1 2 2v13a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-13a2 2 0 0 1 2-2Z"/><path d="M9 3.5v-1h6v1M8.5 10.5l2 2 5-5M8 17h8"/></svg>',
  count: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5h14v14H5zM8 9h8M8 13h8M8 17h5"/></svg>'
};

function setupFrame(inner) {
  exam.innerHTML = `
  <div class="hero">
    <div class="eyebrow">SeamanOG platforması</div>
    <h1>İmtahan</h1>
    <p class="sub">Bölməni seçin, fənni açın və ${DURATION / 60} dəqiqəlik imtahana başlayın.</p>
    <label class="searchbox"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg>
    <input id="sq" type="search" autocomplete="off" placeholder="Fənn axtar" value="${esc(S.filter)}"></label>
  </div>
  <div class="panel-opts card">
    <div class="settings-head"><div><span class="eyebrow">İmtahan ayarları</span></div><span class="settings-status">${S.mode === 'practice' ? 'Məşqə hazırsınız' : 'İmtahana hazırsınız'}</span></div>
    <div class="settings-grid">
      <div class="choice-block"><div class="lbl">Rejim</div><div class="seg" id="sMode"><button data-v="practice" class="choice ${S.mode === 'practice' ? 'on' : ''}"><span class="choice-icon">${SET_ICONS.practice}</span><span class="choice-title">Məşq</span><small>Dərhal nəticə</small></button><button data-v="exam" class="choice ${S.mode === 'exam' ? 'on' : ''}"><span class="choice-icon">${SET_ICONS.exam}</span><span class="choice-title">İmtahan</span><small>Nəticə sonda</small></button></div></div>
      <div class="choice-block"><div class="lbl">Sual sayı</div><div class="seg count-seg" id="sCount">${[20, 40, 60, 0].map(n => `<button data-v="${n}" class="choice ${S.count === n ? 'on' : ''}"><span class="choice-icon">${SET_ICONS.count}</span><span class="choice-title">${n || 'Hamısı'}</span><small>${n ? 'sual' : 'mövcud suallar'}</small></button>`).join('')}</div></div>
    </div>
    <p class="note settings-note"><span class="settings-dot"></span>${S.mode === 'practice' ? 'Məşq rejimində cavab verdikdən sonra düzgün cavab dərhal göstərilir.' : 'İmtahan rejimində düzgün cavablar yalnız imtahan bitdikdən sonra açıqlanır.'}<b>${DURATION / 60} dəqiqə</b></p>
  </div>
  <div id="body">${inner}</div>`;
  $('#sMode').onclick = e => { const b = e.target.closest('button'); if (b) { S.mode = b.dataset.v; renderSetup(); } };
  $('#sCount').onclick = e => { const b = e.target.closest('button'); if (b) { S.count = +b.dataset.v; renderSetup(); } };
  bindSearch($('#sq'), v => { S.filter = v; refreshBody(); });
}

function topicCard(c, t, extra) {
  return `<button class="topic" data-c="${c.id}" data-t="${t.id}"><span class="t">${esc(nice(t.name))}</span><span class="m"><span class="pill">${qcount(t)} sual</span>${extra || ''}<svg class="go" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg></span></button>`;
}

function bodyHTML() {
  const f = norm(S.filter.trim());
  if (f) {
    let h = '';
    D.forEach(c => {
      const ts = c.topics.filter(t => norm(nice(t.name)).includes(f));
      if (!ts.length) return;
      h += `<h2>${esc(CAT[c.id].title)}${Store.sectionActive(c.id) ? '' : ' <span class="badge off">Yenilənir</span>'}</h2><div class="grid">${ts.map(t => topicCard(c, t)).join('')}</div>`;
    });
    return h || '<p class="empty">Axtarışa uyğun fənn tapılmadı.</p>';
  }
  if (V === 'topics' && S.cat) {
    const c = D.find(x => x.id === S.cat);
    let h = `<div class="crumb"><button class="btn" id="back">Bölmələr</button><span class="crumb-t">${esc(CAT[c.id].title)}</span></div>`;
    if (!Store.sectionActive(c.id)) return h + `<div class="notice"><b>${esc(CAT[c.id].title)}</b><p>${esc(MSG)}</p></div>`;
    h += `<div class="grid">${c.topics.map(t => topicCard(c, t)).join('')}</div>`;
    return h;
  }
  return `<div class="cat-grid">${D.map(c => {
    const on = Store.sectionActive(c.id), tn = c.topics.reduce((n, t) => n + qcount(t), 0);
    return `<button class="cat ${on ? '' : 'off'}" data-c="${c.id}"><span class="cat-ic">${ICON[c.id]}</span><span class="cat-t">${esc(CAT[c.id].title)}</span><span class="cat-d">${esc(CAT[c.id].desc)}</span>
      <span class="cat-m"><span>${c.topics.length} fənn</span><span>${tn.toLocaleString('az')} sual</span></span><span class="badge ${on ? 'on' : 'off'}">${on ? 'Aktiv' : 'Yenilənir'}</span></button>`;
  }).join('')}</div>`;
}

function bindBody() {
  const back = $('#back'); if (back) back.onclick = () => { V = 'cats'; S.cat = null; refreshBody(); };
  exam.querySelectorAll('.cat').forEach(b => b.onclick = () => {
    const id = b.dataset.c;
    if (!Store.sectionActive(id)) { modal(CAT[id].title, MSG); return; }
    V = 'topics'; S.cat = id; refreshBody(); window.scrollTo(0, 0);
  });
  exam.querySelectorAll('.topic').forEach(b => b.onclick = () => {
    const c = D.find(x => x.id === b.dataset.c);
    if (!Store.sectionActive(c.id)) { modal(CAT[c.id].title, MSG); return; }
    const t = c.topics.find(x => x.id === b.dataset.t); begin(c.id, nice(t.name), Store.questions(t));
  });
}

function refreshBody() { const b = $('#body'); if (!b) return; b.innerHTML = bodyHTML(); bindBody(); }
function renderSetup() { stopTimer(); Q = null; if (V === 'quiz' || V === 'result') V = S.cat ? 'topics' : 'cats'; setupFrame(bodyHTML()); bindBody(); }

/* ---------- exam: start ---------- */
const FIXED = /D[üu]zg[üu]n cavab|yuxar[ıi]dak[ıi]|hamısı|heç biri|bütün|\b[A-F]\s*(və|,|-)\s*[A-F]\b/i;
function prep(q) {
  let o = q.o.map((t, i) => ({ t, c: i === q.a }));
  if (!o.some(x => FIXED.test(x.t))) o = shuffle(o);
  return { id: q.id, q: q.q, img: q.img || [], o, pick: null };
}

async function begin(cat, title, pool, reuse) {
  if (!pool.length) { toast('Bu fənn üzrə aktiv sual yoxdur.'); return; }
  let qs = reuse ? pool : shuffle(pool);
  if (!reuse && S.count && qs.length > S.count) qs = qs.slice(0, S.count);
  const items = reuse ? qs.map(x => ({ ...x, pick: null })) : qs.map(prep);
  const info = { cat, title, count: items.length, mode: S.mode === 'practice' ? 'Məşq rejimi' : 'İmtahan rejimi' };
  await playIntro(info);
  Q = { cat, title, mode: S.mode, items, i: 0, pool, start: Date.now(), deadline: Date.now() + DURATION * 1000, timer: null };
  V = 'quiz';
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

function playIntro(info) {
  return new Promise(async resolve => {
    const words = info.title.split(/\s+/).map((w, i) => `<span class="w" style="--i:${i}">${esc(w)}</span>`).join(' ');
    const ov = overlayOpen(`<div class="ov intro" role="dialog" aria-label="İmtahan başlayır"><div class="ov-bg"></div>${WAVES}
      <button class="ov-skip" id="skip">Keç</button>
      <div class="ov-in">${COMPASS}
        <div class="ov-cat">${esc(CAT[info.cat].title)}</div>
        <h2 class="ov-title">${words}</h2><div class="ov-line"></div>
        <div class="ov-chips"><span>${DURATION / 60} dəqiqə</span><span>${info.count} sual</span><span>${esc(info.mode)}</span></div>
        <div class="ov-count"><svg viewBox="0 0 80 80" class="cring"><circle cx="40" cy="40" r="34"/></svg><b id="cn"></b></div>
        <div class="ov-go" id="go">Hazırlaşın</div></div></div>`);
    let skipped = false;
    $('#skip').onclick = () => { skipped = true; };
    const step = async ms => { const end = Date.now() + (REDUCED ? 60 : ms); while (Date.now() < end && !skipped) await new Promise(r => setTimeout(r, 40)); };
    await step(2400);
    for (const n of ['3', '2', '1']) {
      if (skipped) break;
      const cn = $('#cn'); cn.textContent = n; cn.classList.remove('pop'); void cn.offsetWidth; cn.classList.add('pop');
      $('.cring', ov).classList.remove('tick'); void ov.offsetWidth; $('.cring', ov).classList.add('tick');
      await step(750);
    }
    if (!skipped) { $('#cn').textContent = ''; $('#go').textContent = 'Uğurlar'; $('#go').classList.add('show'); await step(650); }
    await overlayClose(); resolve();
  });
}

async function playFinish(title) {
  overlayOpen(`<div class="ov calc"><div class="ov-bg"></div>${WAVES}<div class="ov-in">${COMPASS}
    <div class="ov-cat">İmtahan tamamlandı</div><h2 class="ov-title small"><span class="w" style="--i:0">${esc(title)}</span></h2>
    <div class="calc-bars"><i></i><i></i><i></i><i></i></div><div class="ov-go show">Nəticələr hesablanır</div></div></div>`);
  await wait(1900); await overlayClose();
}

/* ---------- timer ---------- */
function stopTimer() { if (Q && Q.timer) { clearInterval(Q.timer); Q.timer = null; } }
function startTimer() { stopTimer(); Q.timer = setInterval(tick, 500); tick(); }
function tick() {
  if (!Q || V !== 'quiz') return;
  const left = Math.ceil((Q.deadline - Date.now()) / 1000);
  const el = $('#tm');
  if (el) { el.textContent = mmss(left); const b = el.closest('.timer'); b.classList.toggle('warn', left <= 600 && left > 300); b.classList.toggle('crit', left <= 300); }
  if (left <= 0) { stopTimer(); toast('Vaxt bitdi. İmtahan avtomatik tamamlandı.'); finish(); }
}

/* ---------- exam: quiz ---------- */
function renderQ() {
  const it = Q.items[Q.i], n = Q.items.length, prac = Q.mode === 'practice';
  const locked = prac && it.pick !== null;
  const answered = Q.items.filter(x => x.pick !== null).length;
  const left = Math.max(0, Math.ceil((Q.deadline - Date.now()) / 1000));
  const y = window.scrollY;
  const legend = prac
    ? `<span><i class="lg cur"></i>Cari</span><span><i class="lg ok"></i>Düzgün</span><span><i class="lg bad"></i>Yanlış</span><span><i class="lg"></i>Cavabsız</span>`
    : `<span><i class="lg cur"></i>Cari</span><span><i class="lg done"></i>Cavablanıb</span><span><i class="lg"></i>Cavabsız</span>`;
  let h = `<div class="qbar"><button class="btn sm" id="qx" aria-label="Çıxış">&larr; Çıxış</button><div class="qtitle">${esc(Q.title)}</div>
    <div class="timer ${left <= 300 ? 'crit' : left <= 600 ? 'warn' : ''}"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2M9.5 3h5"/></svg><span id="tm">${mmss(left)}</span></div></div>
  <div class="card qcard"><div class="qhead"><span class="qno">Sual <b>${Q.i + 1}</b> / ${n}</span><span class="qans">Cavablanıb: <b>${answered}</b> / ${n}</span></div>
  <div class="bar"><i style="width:${(Q.i + 1) / n * 100}%"></i></div>
  <p class="qtext">${esc(it.q)}</p>`;
  if (it.img.length) h += `<div class="qimgs">${it.img.map(s => `<img src="${enc(s)}" alt="Sual şəkli" loading="lazy">`).join('')}</div>`;
  h += `<div class="opts">` + it.o.map((o, k) => {
    let cls = 'opt';
    if (locked) { if (o.c) cls += ' ok'; else if (it.pick === k) cls += ' bad'; } else if (it.pick === k) cls += ' sel';
    return `<button class="${cls}" data-k="${k}" ${locked ? 'disabled' : ''}><span class="k">${L[k]}</span><span class="ot">${esc(o.t)}</span></button>`;
  }).join('') + `</div>
  <div class="nav"><button class="btn" id="pv" ${Q.i === 0 ? 'disabled' : ''}>&larr; Əvvəlki</button>
  ${Q.i < n - 1 ? `<button class="btn pri" id="nx">Növbəti &rarr;</button>` : `<button class="btn pri" id="fin">İmtahanı bitir</button>`}</div></div>
  <section class="card qnav" aria-label="Sual naviqasiyası">
    <div class="qnav-h"><div class="qnav-t"><h3>Suallar</h3><span class="qnav-c">${answered} / ${n}</span></div><div class="legend">${legend}</div></div>
    <div class="pal">` + Q.items.map((x, k) => {
    let c = ''; if (x.pick !== null) c = prac ? (x.o[x.pick].c ? 'ok' : 'bad') : 'done';
    return `<button class="${c} ${k === Q.i ? 'cur' : ''}" data-j="${k}" aria-label="Sual ${k + 1}" ${k === Q.i ? 'aria-current="true"' : ''}>${k + 1}</button>`;
  }).join('') + `</div>
    ${Q.i < n - 1 || answered < n ? `<div class="qnav-f"><button class="btn sm" id="fin2">İmtahanı bitir</button></div>` : ''}
  </section>`;
  exam.innerHTML = h;
  window.scrollTo(0, y);
  $('#qx').onclick = () => { if (!answered || confirm('İmtahan dayandırılsın? Nəticələr itəcək.')) renderSetup(); };
  exam.querySelectorAll('.opt').forEach(b => b.onclick = () => pick(+b.dataset.k));
  exam.querySelectorAll('.pal button').forEach(b => b.onclick = () => { Q.i = +b.dataset.j; renderQ(); window.scrollTo(0, 0); });
  $('#pv').onclick = () => { Q.i--; renderQ(); window.scrollTo(0, 0); };
  const nx = $('#nx');
  if (nx) nx.onclick = () => { Q.i++; renderQ(); window.scrollTo(0, 0); };
  const tryFinish = () => {
    const miss = n - Q.items.filter(x => x.pick !== null).length;
    if (miss && !confirm(`${miss} sual cavablandırılmayıb. İmtahan bitirilsin?`)) return;
    finish();
  };
  const fin = $('#fin'), fin2 = $('#fin2');
  if (fin) fin.onclick = tryFinish;
  if (fin2) fin2.onclick = tryFinish;
}

function pick(k) {
  const it = Q.items[Q.i];
  if (Q.mode === 'practice' && it.pick !== null) return;
  it.pick = k; renderQ();
}

/* ---------- exam: result ---------- */
async function finish() {
  if (!Q || V === 'result') return;
  stopTimer();
  Q.elapsed = Math.min(DURATION, Math.round((Date.now() - Q.start) / 1000));
  V = 'result';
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
  const st = x => x.pick === null ? 'skip' : (x.o[x.pick].c ? 'ok' : 'bad');
  const ok = Q.items.filter(x => st(x) === 'ok').length, skip = Q.items.filter(x => st(x) === 'skip').length, bad = n - ok - skip;
  const pct = Math.round(ok / n * 100), [vt, vs] = verdict(pct);
  const C = 2 * Math.PI * 52;
  const wrongPool = Q.items.filter(x => st(x) !== 'ok');
  const list = Q.items.map((x, i) => ({ x, i, s: st(x) })).filter(r => filter === 'all' || r.s === filter);
  const lbl = { ok: 'Düzgün', bad: 'Yanlış', skip: 'Cavabsız' };
  exam.innerHTML = `
  <div class="res">
    <div class="res-hero card">
      <div class="res-sub">${esc(CAT[Q.cat].title)}</div>
      <h1 class="res-title">${esc(Q.title)}</h1>
      <div class="res-main">
        <div class="ring"><svg viewBox="0 0 120 120"><circle class="bg" cx="60" cy="60" r="52"/><circle class="fg ${pct >= 75 ? 'good' : pct >= 50 ? 'mid' : 'low'}" cx="60" cy="60" r="52" stroke-dasharray="${C}" stroke-dashoffset="${C}"/></svg>
          <div class="ring-n"><b id="pc">0</b><span>%</span></div></div>
        <div class="res-txt"><div class="verdict">${vt}</div><p>${vs}</p>
          <div class="stack"><i class="s-ok" style="--w:${ok / n * 100}%"></i><i class="s-bad" style="--w:${bad / n * 100}%"></i><i class="s-skip" style="--w:${skip / n * 100}%"></i></div></div>
      </div>
      <div class="kpis">
        <div class="kpi ok"><b>${ok}</b><span>Düzgün</span></div><div class="kpi bad"><b>${bad}</b><span>Yanlış</span></div>
        <div class="kpi skip"><b>${skip}</b><span>Cavabsız</span></div><div class="kpi"><b>${mmss(Q.elapsed)}</b><span>Sərf olunan vaxt</span></div>
        <div class="kpi"><b>${n}</b><span>Ümumi sual</span></div><div class="kpi"><b>${mmss(Math.round(Q.elapsed / n))}</b><span>Orta vaxt (sual)</span></div>
      </div>
      <div class="row"><button class="btn pri" id="again">Yenidən başla</button>
        ${wrongPool.length ? `<button class="btn" id="retry">Səhvləri təkrar et (${wrongPool.length})</button>` : ''}<button class="btn" id="home">Fənnlərə qayıt</button></div>
    </div>
    <h2>Təfərrüatlar</h2>
    <div class="seg" id="rf">${[['all', 'Hamısı', n], ['ok', 'Düzgün', ok], ['bad', 'Yanlış', bad], ['skip', 'Cavabsız', skip]].map(a => `<button data-v="${a[0]}" class="${filter === a[0] ? 'on' : ''}">${a[1]} (${a[2]})</button>`).join('')}</div>
    <div class="rev">${list.length ? list.map((r, idx) => `<div class="card rv ${r.s}" style="--d:${Math.min(idx, 12) * 50}ms">
      <div class="rv-h"><span class="rv-n">Sual ${r.i + 1}</span><span class="tag ${r.s}">${lbl[r.s]}</span></div>
      <div class="rv-q">${esc(r.x.q)}</div>
      ${r.x.img.length ? `<div class="qimgs">${r.x.img.map(s => `<img src="${enc(s)}" alt="" loading="lazy">`).join('')}</div>` : ''}
      <ul class="rv-o">${r.x.o.map((o, k) => `<li class="${o.c ? 'right' : (r.x.pick === k ? 'wrong' : '')}"><span class="k">${L[k]}</span><span>${esc(o.t)}</span>${o.c ? '<em>Düzgün cavab</em>' : (r.x.pick === k ? '<em>Sizin cavab</em>' : '')}</li>`).join('')}</ul></div>`).join('') : '<p class="empty">Bu qrupda sual yoxdur.</p>'}</div>
  </div>`;
  window.scrollTo(0, 0);
  if (filter === 'all') {
    requestAnimationFrame(() => requestAnimationFrame(() => {
      const fg = $('.ring .fg'); if (fg) fg.style.strokeDashoffset = C * (1 - pct / 100);
      countUp($('#pc'), pct, 1600);
      exam.querySelectorAll('.stack i').forEach(i => i.classList.add('go'));
    }));
  } else {
    const fg = $('.ring .fg'); fg.style.transition = 'none'; fg.style.strokeDashoffset = C * (1 - pct / 100); $('#pc').textContent = pct;
    exam.querySelectorAll('.stack i').forEach(i => { i.style.transition = 'none'; i.classList.add('go'); });
    exam.querySelector('.res-hero').classList.add('static');
  }
  $('#rf').onclick = e => { const b = e.target.closest('button'); if (b) { const y = window.scrollY; renderResult(b.dataset.v); window.scrollTo(0, y); } };
  $('#again').onclick = () => begin(Q.cat, Q.title, Q.pool);
  const r = $('#retry'); if (r) r.onclick = () => { const q = Q; begin(q.cat, q.title + ' · Səhvlər', wrongPool.map(x => ({ id: x.id, q: x.q, img: x.img, o: x.o.map(o => ({ ...o })) })), true); };
  $('#home').onclick = renderSetup;
}

document.addEventListener('keydown', e => {
  if (V !== 'quiz' || !Q || !$('#exam').classList.contains('active') || !$('.qtext')) return;
  if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;
  const k = '1234'.indexOf(e.key);
  if (k >= 0 && k < Q.items[Q.i].o.length) pick(k);
  else if (e.key === 'ArrowRight' && Q.i < Q.items.length - 1) { Q.i++; renderQ(); }
  else if (e.key === 'ArrowLeft' && Q.i > 0) { Q.i--; renderQ(); }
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
  bindSearch($('#mq'), v => { mf = v; $('#mbody').innerHTML = matBody(); });
}

/* ---------- live updates from admin ---------- */
Store.subscribe(() => { if (V === 'cats' || V === 'topics') refreshBody(); });
renderSetup(); renderMat();
})();
