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
const L = 'ABCDEFGHIJ';
const REDUCED = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

const $ = (s, r = document) => r.querySelector(s);
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const enc = p => p.split('/').map(encodeURIComponent).join('/');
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
    S.mode = b.dataset.mode; SFX.play('select'); renderSetup();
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

/* ---------- 5-ci (yaxın) variant generatoru — İmtahan rejimi ----------
   Düzgün cavaba yaxın, amma səhv olan əlavə variant seçir:
   1) Rəqəmsal cavablarda yaxın ədədlər (±10%, ±20%...)
   2) Eyni fənnin digər suallarının səhv variantlarından oxşarlıqla ən yaxını
   3) Bölmə səviyyəsində ehtiyat hovuz */
const FIXED = /D[üu]zg[üu]n cavab|yuxar[ıi]dak[ıi]|hamısı|heç biri|bütün|\b[A-F]\s*(və|,|-)\s*[A-F]\b/i;
const toks = s => norm(s).replace(/[^a-z0-9\s]/g, ' ').split(/\s+/).filter(w => w.length > 2);
const numsOf = s => (String(s).match(/-?\d+(?:[.,]\d+)?/g) || []).map(x => parseFloat(x.replace(',', '.')));

function jaccard(a, b) {
  const A = new Set(toks(a)), B = new Set(toks(b));
  if (!A.size || !B.size) return 0;
  let inter = 0; A.forEach(w => { if (B.has(w)) inter++; });
  return inter / new Set([...A, ...B]).size;
}

/* ---------- 5-ci (yaxın) variant generatoru ----------
   Prinsip: əlavə variant sualın digər variantları ilə eyni "görünüşdə" olmalıdır —
   rəqəmsal seriyada sıraya uyğun ədəd, eyni format/vahid/uzunluq/üslub; amma
   düzgün cavaba yaxın və yanlış. Sualın bütün variantları birlikdə analiz olunur. */
const FORBID = /hamısı|heç biri|yuxar[ıi]dak[ıi]|a[şs]a[ğg][ıi]dak[ıi]|bütün|D[üu]zg[üu]n cavab|\b[A-F]\s*(və|,|-)\s*[A-F]\b|idiot|geri zəkalı|axmaq|eşşək|əclaf|səfeh|nasist|faşist/i;

/* Dil profili: azərbaycan xüsusi hərfləri → 'az', əks halda 'en'.
   Qarışıq dilli variantlar (AZ suala EN cavab və əksinə) yolverilməzdir. */
function langOf(s) { return /[əıöüşçğ]/i.test(String(s)) ? 'az' : 'en'; }

/* Kök sinfi: negativ (aiddir deyil/xaricdir), identifikasiya (adı/tərcüməsi),
   posMember (hansılar...aiddir) — posMember-da digər sualların cavabları
   yanlış kimi istifadə oluna bilər, yalnız mutasiyalar icazəlidir. */
function stemKind(qs) {
  const s = String(qs || '').toLowerCase();
  if (/aiddir deyil|aid deyil|xaricdir|istisnadır|deyildir/.test(s)) return 'negative';
  if (/tərcüməsi|adlanır|simvolu|mənası|nə adlanır|hansı işarə|göstəricisidir/.test(s)) return 'ident';
  if (/\bhansılar\b|\bhansıları\b|\başağıdakılardan hansı\b/.test(s) && /\baiddir\b|\baid\b/.test(s)) return 'posMember';
  return 'plain';
}

function words(s) { return String(s).trim().split(/\s+/).filter(Boolean); }

function shapeOf(s) {
  const w = words(s);
  return {
    n: w.length,
    chars: String(s).trim().length,
    hasNum: /\d/.test(s),
    last: w.length ? w[w.length - 1].toLowerCase() : ''
  };
}

/* Sualın variant dəstinin "ölçüsü": ədədlilik, uzunluq aralığı, ortaq son söz */
function setShape(opts) {
  const S = opts.map(shapeOf);
  const numCount = S.filter(x => x.hasNum).length;
  const lastCount = {};
  S.forEach(x => { if (x.last) lastCount[x.last] = (lastCount[x.last] || 0) + 1; });
  let majLast = null, majN = 0;
  for (const k in lastCount) if (lastCount[k] > majN) { majN = lastCount[k]; majLast = k; }
  return {
    minN: Math.min(...S.map(x => x.n)),
    maxN: Math.max(...S.map(x => x.n)),
    minC: Math.min(...S.map(x => x.chars)),
    maxC: Math.max(...S.map(x => x.chars)),
    hasNum: numCount >= Math.ceil(S.length / 2),
    majLast: majN >= 2 ? majLast : null
  };
}

/* Namizəd variant dəstinin görünüşünə uyğundurmu? (əsas filtr) */
function fitsShape(cand, sh, relax) {
  if (FORBID.test(cand)) return false;
  const c = shapeOf(cand);
  if (c.hasNum !== sh.hasNum) return false;
  const widen = relax ? 2 : 1;
  if (c.n < sh.minN - widen || c.n > sh.maxN + widen) return false;
  if (c.chars < sh.minC * (relax ? 0.35 : 0.5) || c.chars > sh.maxC * (relax ? 2 : 1.6)) return false;
  if (!relax && sh.majLast && c.last !== sh.majLast) return false;
  return true;
}

/* Namizədin qiyməti: düzgün cavaba yaxınlıq + dəstə uyğunluğu + mövzu əlaqəsi */
function scoreCandidate(cand, correct, qTok, sh) {
  const c = shapeOf(cand);
  let s = 0;
  const jc = jaccard(cand, correct);
  s += Math.min(jc, 0.62) * 44;          /* düzgün cavaba yaxın olsun */
  s -= Math.max(0, jc - 0.78) * 120;     /* çox oxşarsa (parafraz riski) uzaqlaş */
  const ct = toks(correct), xt = toks(cand);
  if (ct[0] && xt[0] && ct[0] === xt[0]) s += 14;
  if (ct.length && xt.length && ct[ct.length - 1] === xt[xt.length - 1]) s += 12;
  let qo = 0;
  for (const w of xt) if (qTok.has(w)) qo++;
  s += Math.min(qo, 4) * 4.5;            /* sual mövzusu ilə əlaqə */
  const avgN = (sh.minN + sh.maxN) / 2;
  s += Math.max(0, 12 - Math.abs(c.n - avgN) * 5);      /* söz sayı uyğunluğu */
  s += Math.max(0, 10 - Math.abs(c.chars - (sh.minC + sh.maxC) / 2) / 5); /* uzunluq uyğunluğu */
  if (sh.majLast && c.last === sh.majLast) s += 10;
  return s;
}

function decimalsOf(v) { return (String(v).split('.')[1] || '').length; }
function gcdInt(a, b) { while (b) { const t = a % b; a = b; b = t; } return a; }

/* Rəqəmsal seriya: variantlar ədədlərdəndirsə, əlavə variant həmin sıraya uyğun
   ədəd olur (məs. 10/20/30/60 -> 40), eyni format və vahidlə. */
function ladderVariants(q, sh, correct, taken, need) {
  const m = String(correct).match(/-?\d+(?:[.,]\d+)?/);
  if (!m || String(correct).length > 48) return [];
  const n = parseFloat(m[0].replace(',', '.'));
  const sep = m[0].includes(',') ? ',' : '.';
  const uniq = [...new Set(q.o.flatMap(numsOf))].sort((a, b) => a - b);
  const diffs = [];
  for (let i = 1; i < uniq.length; i++) diffs.push(uniq[i] - uniq[i - 1]);
  diffs.sort((a, b) => a - b);
  const step = diffs.length ? diffs[Math.floor(diffs.length / 2)] : Math.max(Math.abs(n) * 0.1, 1);
  let gran = 0;
  for (const d of diffs) gran = gcdInt(gran, Math.round(d * 1000));
  gran = gran / 1000;
  /* şablon: dəstə ən uyğun variant (eyni vahid/son söz) — düzgün cavab deyilsə onu dəyiş */
  const optShapes = q.o.map(shapeOf);
  let tmplIdx = q.a;
  if (sh.majLast && optShapes[q.a].last !== sh.majLast) {
    const k = optShapes.findIndex((x, i) => i !== q.a && x.last === sh.majLast && x.hasNum);
    if (k >= 0) tmplIdx = k;
  }
  const template = q.o[tmplIdx];
  const tm = String(template).match(/-?\d+(?:[.,]\d+)?/);
  if (!tm) return [];
  const dec = decimalsOf(tm[0].replace(',', '.'));
  const vals = [];
  const push = v => {
    if (!isFinite(v)) return;
    const r = dec ? parseFloat(v.toFixed(dec)) : Math.round(v);
    if (uniq.some(u => Math.abs(u - r) < 1e-9)) return;
    if (vals.some(x => Math.abs(x.v - r) < 1e-9)) return;
    if (r <= 0 && uniq.every(u => u > 0)) return;  /* məsələn "0 saat" mənasız olardı */
    let rank = Math.abs(r - n);
    if (gran > 1e-9 && Math.abs(r / gran - Math.round(r / gran)) > 1e-6) rank += gran * 1.25;
    vals.push({ v: r, rank });
  };
  for (let i = 1; i < uniq.length; i++) push((uniq[i - 1] + uniq[i]) / 2);  /* sıradakı boşluqlar */
  if (uniq.length) { push(uniq[0] - step); push(uniq[uniq.length - 1] + step); }
  for (const k of [0.5, 1, 1.5, 2, 2.5, 3, 4]) { push(n - step * k); push(n + step * k); }
  vals.sort((a, b) => a.rank - b.rank);
  const out = [];
  for (const { v } of vals) {
    if (out.length >= need) break;
    const txt = String(template).replace(tm[0], String(v).replace('.', sep));
    if (taken.has(keyOf(txt))) continue;
    out.push(txt); taken.add(keyOf(txt));
  }
  return out;
}

/* Çoxsaylı nömrəli cavablar (məs. "-300C +200C", "50 kHs-dən 100 kHs"):
   hər nömrəni yerində saxlayıb ayrıca dəyiş — vahidlər/mətn toxunulmur. */
function multiNumVariants(correct, taken, need) {
  const re = /-?\d+(?:[.,]\d+)?/g;
  const ms = [...String(correct).matchAll(re)];
  if (ms.length < 1) return [];
  const out = [];
  const origNums = ms.map(m => parseFloat(m[0].replace(',', '.')));
  const steps = [1, -1, 2, -2, 0.5, -0.5, 1.5, -1.5, 3, -3, 5, -5, 0.2, -0.2, 2.5, -2.5, 8, -8, 10, -10];
  for (let mi = 0; mi < ms.length && out.length < need; mi++) {
    const n = origNums[mi];
    const dec = (ms[mi][0].split('.')[1] || ms[mi][0].split(',')[1] || '').length;
    const intN = Number.isInteger(n);
    for (const k of steps) {
      if (out.length >= need) break;
      let v = intN && Math.abs(n) >= 30 ? n + k * Math.max(1, Math.round(Math.abs(n) / 10)) : n + k;
      if (intN && Math.abs(n) < 30) v = n + k; /* kiçik tam ədədlərdə mütləq addım */
      v = dec ? parseFloat(v.toFixed(dec)) : (intN ? Math.round(v) : v);
      if (!isFinite(v) || v === n) continue;
      if (origNums.some((o, j) => j !== mi && Math.abs(o - v) < 1e-9)) continue;
      const numStr = String(v).replace('.', ms[mi][0].includes(',') ? ',' : '.');
      const rebuilt = (() => {
        const s = String(correct); let res = '', cur = 0;
        for (let j = 0; j < ms.length; j++) {
          const st = ms[j].index, en = st + ms[j][0].length;
          res += s.slice(cur, st) + (j === mi ? numStr : ms[j][0]);
          cur = en;
        }
        return res + s.slice(cur);
      })();
      const k2 = keyOf(rebuilt);
      if (!k2 || taken.has(k2)) continue;
      if (out.some(o => keyOf(o) === k2)) continue;
      out.push(rebuilt); taken.add(k2);
    }
  }
  return out;
}

/* Son ehtiyat: köhnə ±10–30% rəqəmsal dəyişiklik */
function legacyNumeric(correct, taken, need) {
  const m = String(correct).match(/-?\d+(?:[.,]\d+)?/);
  if (!m) return [];
  const n = parseFloat(m[0].replace(',', '.'));
  const dec = decimalsOf(m[0].replace(',', '.'));
  const sep = m[0].includes(',') ? ',' : '.';
  const steps = [0.9, 1.1, 0.8, 1.2, 0.75, 1.25, 0.85, 1.15, 0.7, 1.3];
  const out = [];
  for (const k of steps) {
    let v = n * k;
    v = dec ? parseFloat(v.toFixed(dec)) : Math.round(v);
    if (v === n || !isFinite(v)) continue;
    const txt = String(correct).replace(m[0], String(v).replace('.', sep));
    if (taken.has(keyOf(txt))) continue;
    out.push(txt);
    if (out.length >= need) break;
  }
  return out;
}

function collectPool(pool, excludeId) {
  const seen = new Set(), out = [];
  for (const q of pool) {
    if (q.id === excludeId) continue;
    q.o.forEach((t, i) => {
      if (i === q.a) return;
      const k = keyOf(t);
      if (!k || seen.has(k)) return;
      seen.add(k); out.push(t);
    });
  }
  return out;
}

/* Düzgün cavabın təklikdə bir sözünün dəyişdirilməsi — variant dəsti ilə eyni
   görünüşdə, düzgün cavaba çox yaxın, amma yanlış variant. Dəyişdiriləcək söz
   digər variantlardan götürülür (məs. "sazan, kütüm" -> "nərə, kütüm"). */
const SWAP_STOP = /^(ilə|ile|və|ve|üçün|ucun|daha|çox|cox|bir|bu|ki|olan|olur|deyil|isə|ise|qədər|qeder|yuxarı|yuxari|aşağı|asagi|yalnız|yalniz|ən|en|az|çox|hem|həm|lakin|amma|yaxud|da|də|ki)$/i;
const punct = s => {
  const m = String(s).match(/^([^\p{L}\p{N}]*)(.*?)([^\p{L}\p{N}]*)$/u);
  return m ? { pre: m[1], core: m[2], post: m[3] } : { pre: '', core: String(s), post: '' };
};

function mutationCandidates(q, correct) {
  /* yesno: qütb çevrilişi + bədən fərqləri — həmişə yanlış, suala tam uyğun */
  if (/^(bəli|xeyr)\b/i.test(String(correct).trim())) {
    const flip = /^bəli/i.test(String(correct).trim()) ? 'Xeyr' : 'Bəli';
    const body = String(correct).replace(/^(bəli|xeyr)[, ]*/i, '').trim();
    const out = [flip];
    if (body) {
      out.push(flip + ', ' + body);
      out.push((/^bəli/i.test(correct) ? 'Xeyr' : 'Bəli') + ', yalnız ' + body);
      out.push('Xeyr, ' + body.replace(/\.$/, '') + ' olmamalıdır');
    } else {
      out.push(flip + ', çünki bu düzgün deyil', flip + ', heç bir halda', flip + ', qeyd olunan şərtlərdə');
    }
    return out.filter(t => keyOf(t) && keyOf(t) !== keyOf(correct));
  }
  const cw = words(correct);
  if (cw.length < 2) return [];
  const otherOpts = q.o.filter((_, oi) => oi !== q.a);
  /* struktur sözlər: digər variantların yarıdan çoxunda təkrarlananlar
     (məs. "elektrik", "avadanlıqları") — onları dəyişdirmək mənasızdır */
  const structural = core => otherOpts.filter(o => words(o).some(w => punct(w).core.toLowerCase() === core.toLowerCase())).length >= Math.ceil(otherOpts.length / 2);
  /* mənbə sözlər: digər variantların sözləri (eyni mövqe üstünlüklü) */
  const src = [];
  otherOpts.forEach(o => {
    words(o).forEach((wd, pi) => {
      const p = punct(wd), core = p.core;
      if (core.length < 3 || SWAP_STOP.test(core) || structural(core) || /^\d/.test(core) || FORBID.test(core)) return;
      src.push({ core, pos: pi, len: core.length });
    });
  });
  if (!src.length) return [];
  const out = [], seen = new Set(q.o.map(keyOf));
  for (let i = 0; i < cw.length - 1; i++) { /* son söz toxunulmur — vahid/üslub qorunur */
    const p = punct(cw[i]), core = p.core;
    if (core.length < 3 || SWAP_STOP.test(core) || structural(core) || /^\d/.test(core)) continue;
    if (/[(\[{«"'“]/.test(p.pre) || /[)\]}»"'”]/.test(p.post)) continue; /* mötərizədaxili sözlər toxunulmur */
    const ranked = src
      .filter(x => x.core.toLowerCase() !== core.toLowerCase())
      .map(x => ({
        ...x,
        /* eyni mövqe > oxşar uzunluq > eyni şəkilçi sonluğu (dilin qrammatik uyğunluğu) */
        d: (x.pos === i ? 0 : 20) + Math.abs(x.len - core.length)
          + (x.core.slice(-2).toLowerCase() === core.slice(-2).toLowerCase() ? 0 : 10)
      }))
      .sort((a, b) => a.d - b.d);
    const used = new Set();
    for (const x of ranked) {
      if (out.length >= 10) return out;
      const key = x.core.toLowerCase();
      if (used.has(key)) continue;
      used.add(key);
      const txt = cw.map((t, j) => j === i ? (p.pre + x.core + p.post) : t).join(' ');
      const k = keyOf(txt);
      if (k && !seen.has(k)) { seen.add(k); out.push(txt); }
      if (used.size >= 2) break; /* hər yuva üçün ən yaxşı 2 dəyişiklik */
    }
  }
  return out;
}

/* Simvol səviyyəsində oxşarlıq (ikiqat hərf cütlükləri) — orfoqrafik təkrarları tutmaq üçün */
function charSim(a, b) {
  const A = keyOf(a).replace(/[^a-z0-9]/g, ''), B = keyOf(b).replace(/[^a-z0-9]/g, '');
  if (A.length < 3 || B.length < 3) return A === B ? 1 : 0;
  const ga = new Set(), gb = new Set();
  for (let i = 0; i < A.length - 1; i++) ga.add(A.slice(i, i + 2));
  for (let i = 0; i < B.length - 1; i++) gb.add(B.slice(i, i + 2));
  let inter = 0;
  ga.forEach(g => { if (gb.has(g)) inter++; });
  return 2 * inter / (ga.size + gb.size);
}

function closeDistractors(q, pool, catId, need) {
  const correct = q.o[q.a];
  const taken = new Set(q.o.map(keyOf));
  taken.add(keyOf(correct));
  const sh = setShape(q.o);
  const qTok = new Set(toks(q.q || ''));
  const cTok = new Set(toks(correct));
  const out = [];

  /* 1) Rəqəmsal seriya — variantlar ədədlərdəndirsə, sıraya uyğun ədəd əlavə et */
  if (sh.hasNum) {
    ladderVariants(q, sh, correct, taken, need).forEach(t => out.push(t));
    if (out.length >= need) return out.slice(0, need);
  }

  /* Namizəd düzgün cavaba/suala ən azı bir sözlə bağlıdır? (cümlə tipli dəstlərdə vacib).
     Prefiks uyğunluğu: "siqnal" ~ "siqnalı" kimi şəkilçili formalar da sayılır. */
  const linked = t => {
    for (const wtok of toks(t)) {
      if (qTok.has(wtok) || cTok.has(wtok)) return true;
      const pre = wtok.slice(0, 5);
      if (pre.length >= 4) {
        for (const z of qTok) if (z.startsWith(pre)) return true;
        for (const z of cTok) if (z.startsWith(pre)) return true;
      }
    }
    return false;
  };
  const needsLink = relax => relax || sh.maxN >= 5;

  /* 2) Üsluba uyğun namizədlər: düzgün cavabın tək-söz mutasiyaları + fənn hovuzu.
     Mutasiyalar şəkil baxımından dəstə zəmanətlə uyğundur, düzgün cavaba ən yaxınıdır. */
  const mutList = mutationCandidates(q, correct);
  const muts = new Set(mutList.map(keyOf));
  const pickFrom = (cands, relax) => {
    const scored = [];
    for (const t of cands) {
      const k = keyOf(t);
      if (!k || taken.has(k)) continue;
      if (langOf(t) !== langOf(correct)) continue; /* qarışıq dil yolverilməz */
      if (!fitsShape(t, sh, relax)) continue;
      if (needsLink(relax) && !linked(t)) continue;
      const mut = muts.has(k);
      let nearDup = false;
      for (let oi = 0; oi < q.o.length; oi++) {
        if (oi === q.a && mut) continue; /* mutasiya düzgün cavaba bilərəkdən yaxındır */
        if (jaccard(q.o[oi], t) > 0.7 || charSim(q.o[oi], t) > 0.9) { nearDup = true; break; }
      }
      if (nearDup || (!mut && jaccard(correct, t) > 0.88)) continue;
      if (out.some(o => jaccard(o, t) > 0.72 || charSim(o, t) > 0.9)) continue;
      scored.push({ t, s: scoreCandidate(t, correct, qTok, sh) - (mut ? 12 : 0) });
    }
    scored.sort((a, b) => b.s - a.s);
    for (const c of scored) {
      if (out.length >= need) break;
      if (out.some(o => jaccard(o, c.t) > 0.72 || charSim(o, c.t) > 0.9)) continue;
      out.push(c.t); taken.add(keyOf(c.t));
    }
  };

  const topicPool = collectPool(pool, q.id);
  const cat = D.find(x => x.id === catId);
  const catPool = () => collectPool(cat ? cat.topics.flatMap(t => Store.questions(t)) : [], q.id);
  /* posMember ("hansılar...aiddir"): digər sualların yanlışları həqiqi üzv ola bilər —
     yalnız düzgün cavabın mutasiyaları istifadə olunur. ident suallarında da
     bazis sözləri risklidir — əvvəl mutasiyalar, sonra hovuz. */
  const kind = stemKind(q.q);
  const borrow = kind !== 'posMember';
  pickFrom(mutList, false);
  if (borrow && out.length < need) pickFrom(topicPool, false);
  if (borrow && out.length < need) pickFrom(catPool(), false);
  if (borrow && out.length < need) pickFrom(collectPool(D.flatMap(c => c.topics.flatMap(t => Store.questions(t))), q.id), false);
  if (out.length < need) pickFrom(mutList, true);
  if (borrow && out.length < need) pickFrom(topicPool, true);
  if (borrow && out.length < need) pickFrom(catPool(), true);
  /* 3) Son ehtiyat: nömrə mutasiyaları (əvvəl bütün nömrələr, sonra köhnə üsul) */
  if (out.length < need && numsOf(correct).length) {
    multiNumVariants(correct, taken, need - out.length).forEach(t => { out.push(t); });
    if (out.length < need) legacyNumeric(correct, taken, need - out.length).forEach(t => { out.push(t); taken.add(keyOf(t)); });
  }
  return out.slice(0, need);
}

function prep(q, pool, catId, examMode) {
  const eqKey = t => String(t).toLowerCase().replace(/\s+/g, '').replace(/[.;]+$/, '');
  const okKey = eqKey(q.o[q.a]);
  let o = q.o.map((t, i) => ({ t, c: i === q.a || (q.also || []).includes(i) || eqKey(t) === okKey }));
  /* Hər iki rejimdə 5 variant: düzgün cavaba yaxın əlavə variantlar */
  /* Sertifikat/Diplom: variantlar PDF-dəki kimi qalır (əlavə variant yoxdur) */
  if (o.length < 5 && catId !== 'certdip') {
    const extra = closeDistractors(q, pool, catId, 5 - o.length);
    extra.forEach(t => o.push({ t, c: false }));
  }
  const letterOpts = o.every(x => /^[A-ZƏÇ]$|cavab yoxdur/i.test(String(x.t).trim())) && o.some(x => /^[A-ZƏÇ]$/.test(String(x.t).trim()));   /* şəkildəki A/B/C/D hərfləri — qarışdırılmır */
  if (!letterOpts && !o.some(x => FIXED.test(x.t))) o = shuffle(o);
  return { id: q.id, q: q.q, img: q.img || [], o, pick: null };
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
    items = opts.fixedItems.map(x => ({ ...x, pick: null }));
  } else if (mode === 'exam') {
    /* İmtahan: random 20 sual, hər birində 5 variant */
    items = shuffle(pool).slice(0, EXAM_COUNT).map(q => prep(q, pool, cat, true));
  } else {
    /* Məşq: fənnin bütün sualları */
    items = shuffle(pool).map(q => prep(q, pool, cat, false));
  }
  const info = {
    cat, title, count: items.length, mode,
    chips: mode === 'exam'
      ? [`${EXAM_SECONDS / 60} dəqiqə`, `${items.length} sual`, cat === 'certdip' ? 'PDF variantları' : '5 variant', 'İmtahan rejimi']
      : ['Bütün suallar', cat === 'certdip' ? 'PDF variantları' : '5 variant', 'Vaxt limiti yoxdur', 'Məşq rejimi']
  };
  SFX.play('open');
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

function playIntro(info) {
  return new Promise(async resolve => {
    const words = info.title.split(/\s+/).map((w, i) => `<span class="w" style="--i:${i}">${esc(w)}</span>`).join(' ');
    const ov = overlayOpen(`<div class="ov intro" role="dialog" aria-label="İmtahan başlayır"><div class="ov-bg"></div>${WAVES}
      <button class="ov-skip" id="skip">Keç</button>
      <div class="ov-in">${COMPASS}
        <div class="ov-cat">${esc(CAT[info.cat].title)}</div>
        <h2 class="ov-title">${words}</h2><div class="ov-line"></div>
        <div class="ov-chips">${info.chips.map(c => `<span>${esc(c)}</span>`).join('')}</div>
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
      SFX.play('tick');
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

/* ---------- exam: quiz ---------- */
function renderQ() {
  const it = Q.items[Q.i], n = Q.items.length, prac = Q.mode === 'practice';
  const locked = prac && it.pick !== null;
  const answered = Q.items.filter(x => x.pick !== null).length;
  const timeVal = prac ? mmss((Date.now() - Q.start) / 1000) : mmss(Math.max(0, (Q.deadline - Date.now()) / 1000));
  const timeLbl = prac ? 'Keçən vaxt' : 'Qalan vaxt';
  const y = window.scrollY;
  const legend = prac
    ? `<span><i class="lg cur"></i>Cari</span><span><i class="lg ok"></i>Düzgün</span><span><i class="lg bad"></i>Yanlış</span><span><i class="lg"></i>Cavabsız</span>`
    : `<span><i class="lg cur"></i>Cari</span><span><i class="lg done"></i>Cavablanıb</span><span><i class="lg"></i>Cavabsız</span>`;
  let h = `<div class="qbar"><button class="btn sm" id="qx" aria-label="Çıxış">Çıxış</button><div class="qtitle">${esc(Q.title)}</div>
    <div class="timer" title="${timeLbl}"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2M9.5 3h5"/></svg><span id="tm">${timeVal}</span></div></div>
  <div class="card qcard"><div class="qhead"><span class="qno">Sual <b>${Q.i + 1}</b> / ${n}</span><span class="qans">Cavablanıb: <b>${answered}</b> / ${n}</span></div>
  <div class="bar"><i style="width:${(Q.i + 1) / n * 100}%"></i></div>
  <p class="qtext">${esc(it.q)}</p>`;
  if (it.img.length) h += `<div class="qimgs">${it.img.map(s => `<img src="${enc(s)}" alt="Sual şəkli" loading="lazy">`).join('')}</div>`;
  h += `<div class="opts">` + it.o.map((o, k) => {
    let cls = 'opt';
    if (locked) { if (o.c) cls += ' ok'; else if (it.pick === k) cls += ' bad'; } else if (it.pick === k) cls += ' sel';
    return `<button class="${cls}" data-k="${k}" ${locked ? 'disabled' : ''}><span class="k">${L[k]}</span><span class="ot">${esc(o.t)}</span></button>`;
  }).join('') + `</div>
  <div class="nav"><button class="btn" id="pv" ${Q.i === 0 ? 'disabled' : ''}>Əvvəlki</button>
  ${Q.i < n - 1 ? `<button class="btn pri" id="nx">Növbəti</button>` : `<button class="btn pri" id="fin">İmtahanı bitir</button>`}</div></div>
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
  $('#qx').onclick = () => { if (!answered || confirm('İmtahan dayandırılsın? Nəticələr itəcək.')) { SFX.play('nav'); H.back(renderSetup); } };
  exam.querySelectorAll('.opt').forEach(b => b.onclick = () => pick(+b.dataset.k, b));
  exam.querySelectorAll('.pal button').forEach(b => b.onclick = () => { Q.i = +b.dataset.j; SFX.play('nav'); renderQ(); window.scrollTo(0, 0); });
  $('#pv').onclick = () => { Q.i--; SFX.play('nav'); renderQ(); window.scrollTo(0, 0); };
  const nx = $('#nx');
  if (nx) nx.onclick = () => { Q.i++; SFX.play('nav'); renderQ(); window.scrollTo(0, 0); };
  const tryFinish = () => {
    const miss = n - Q.items.filter(x => x.pick !== null).length;
    if (miss && !confirm(`${miss} sual cavablandırılmayıb. İmtahan bitirilsin?`)) return;
    finish();
  };
  const fin = $('#fin'), fin2 = $('#fin2');
  if (fin) fin.onclick = tryFinish;
  if (fin2) fin2.onclick = tryFinish;
}

function pick(k, btn) {
  const it = Q.items[Q.i];
  if (Q.mode === 'practice' && it.pick !== null) return;
  it.pick = k;
  if (Q.mode === 'practice') {
    const ok = it.o[k].c;
    SFX.play(ok ? 'correct' : 'wrong');
    SFX.vibrate(ok ? [30] : [60, 40, 60]);
    if (ok && btn && window.FX) {
      const r = btn.getBoundingClientRect();
      FX.burst(r.left + r.width / 2, r.top + r.height / 2, 26, FX.okColors ? FX.okColors() : undefined);
    }
  } else {
    SFX.play('select');
  }
  renderQ();
}

/* ---------- exam: result ---------- */
async function finish() {
  if (!Q || V === 'result') return;
  stopTimer();
  Q.elapsed = Math.round((Date.now() - Q.start) / 1000);
  V = 'result'; H.replace();
  Stats.finish(Q.mode, Q.items.length ? Q.items.filter(x => x.pick !== null && x.o[x.pick].c).length / Q.items.length * 100 : 0, Q.cat, Q.tid, Q.tname);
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
  const st = x => x.pick === null ? 'skip' : (x.o[x.pick].c ? 'ok' : 'bad');
  const ok = Q.items.filter(x => st(x) === 'ok').length, skip = Q.items.filter(x => st(x) === 'skip').length, bad = n - ok - skip;
  const pct = Math.round(ok / n * 100), [vt, vs] = verdict(pct);
  const C = 2 * Math.PI * 52;
  const wrongPool = Q.items.filter(x => st(x) !== 'ok');
  const list = Q.items.map((x, i) => ({ x, i, s: st(x) })).filter(r => filter === 'all' || r.s === filter);
  const lbl = { ok: 'Düzgün', bad: 'Yanlış', skip: 'Cavabsız' };
  const modeLine = Q.mode === 'exam'
    ? `İmtahan rejimi · ${n} random sual · limit ${mmss(EXAM_SECONDS)}`
    : `Məşq rejimi · bütün suallar (${n})`;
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
      SFX.result(pct, 1600);                       /* səs halqanın dolması ilə sinxron, sonda nəticəyə uyğun final */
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
  const r = $('#retry'); if (r) r.onclick = () => { const q = Q; begin(q.cat, q.baseTitle + ' · Səhvlər', q.pool, { baseTitle: q.baseTitle, mode: q.mode, tid: q.tid, tname: q.tname, fixedItems: wrongPool.map(x => ({ id: x.id, q: x.q, img: x.img, o: x.o.map(o => ({ ...o })) })) }); };
  $('#home').onclick = () => { SFX.play('nav'); H.back(renderSetup); };
}

document.addEventListener('keydown', e => {
  if (V !== 'quiz' || !Q || !$('#exam').classList.contains('active') || !$('.qtext')) return;
  if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;
  const k = '12345'.indexOf(e.key);
  if (k >= 0 && k < Q.items[Q.i].o.length) pick(k, exam.querySelectorAll('.opt')[k]);
  else if (e.key === 'ArrowRight' && Q.i < Q.items.length - 1) { Q.i++; SFX.play('nav'); renderQ(); }
  else if (e.key === 'ArrowLeft' && Q.i > 0) { Q.i--; SFX.play('nav'); renderQ(); }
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
  if (V === 'quiz' && Q && !H.ok && Q.items.some(x => x.pick !== null)) {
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
