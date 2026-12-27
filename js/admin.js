(function () {
'use strict';
const D = (window.EXAM && window.EXAM.categories) || [];
const Store = window.Store;
const root = document.getElementById('admin');
const CATN = { siravi: 'Sıravi heyət hazırlığı', special: 'Xüsusi hazırlıq', certdip: 'Sertifikat / Diplom' };
const DESC = {
  siravi: 'Sıravi heyət üzrə imtahan fənləri',
  special: 'Xüsusi hazırlıq kursları üzrə imtahan fənləri',
  certdip: 'Sertifikat və diplom imtahanı fənləri'
};
const L = 'ABCDEFGH';
const imgsListOf = q => Array.isArray(q.img) ? q.img.filter(Boolean) : (typeof q.img === 'string' && q.img ? [q.img] : []);
const oisListOf = (q, n) => { const a = Array.isArray(q.oi) ? q.oi : []; const out = []; for (let i = 0; i < n; i++) out.push(typeof a[i] === 'string' ? a[i] : ''); return out; };
const PAGE = 20;
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const enc = p => /^(data|db):/.test(p) ? p : p.split('/').map(encodeURIComponent).join('/');
const norm = s => String(s).toLowerCase().replace(/ə/g, 'e').replace(/ı/g, 'i').replace(/ö/g, 'o').replace(/ü/g, 'u').replace(/ş/g, 's').replace(/ç/g, 'c').replace(/ğ/g, 'g');
const nice = n => { n = n.replace(/^Sıravi heyət\s*-\s*/i, '').replace(/\s+imtahan mövzuları üzrə nümunəvi suallar$/i, '').trim(); return n.charAt(0).toLocaleUpperCase('az') + n.slice(1); };
const toast = m => window.AppToast && window.AppToast(m);
const catOf = tid => tid.split('-')[0];

let tab = 'overview';
let F = { q: '', page: 1, sel: new Set(), pick: matchMedia('(min-width: 701px)').matches, pq: '', pc: '', ps: 0 };
let unsub = null;

const NAV = [
  ['overview', 'İcmal', '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>'],
  ['stats', 'Statistika', '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>'],
  ['sections', 'Bölmələr', '<path d="M12 3l9 5-9 5-9-5z"/><path d="M3 13l9 5 9-5"/>'],
  ['sound', 'Səslər', '<path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z"/><path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11"/>'],
  ['notice', 'Notice', '<path d="M12 3v3M5 21V9l7-3 7 3v12M3 21h18M9 21v-5h6v5M12 10v2"/>'],
  ['questions', 'Suallar', '<path d="M8 6h13M8 12h13M8 18h13"/><circle cx="3.5" cy="6" r="1"/><circle cx="3.5" cy="12" r="1"/><circle cx="3.5" cy="18" r="1"/>'],
  ['backup', 'Ehtiyat', '<path d="M12 3v12M7 10l5 5 5-5"/><path d="M4 17v3h16v-3"/>']
];
const navBtns = () => NAV.map(n => `<button type="button" data-t="${n[0]}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${n[2]}</svg><span>${n[1]}</span></button>`).join('');
let themeEls = [];

function open() {
  root.innerHTML = `<div class="adm">
    <aside class="adm-side">
      <div class="adm-brand"><b>İdarəetmə paneli</b><span>BY GASHAM</span></div>
      <nav class="adm-nav" aria-label="Bölmələr">${navBtns()}</nav>
      <div class="adm-theme"><span>Tema</span><div data-theme-slot></div></div>
      <button class="btn adm-exit" data-exit>Paneldən çıx</button>
    </aside>
    <div class="adm-col">
      <header class="adm-bar">
        <div class="adm-brand"><b>İdarəetmə paneli</b><span>BY GASHAM</span></div>
        <div class="adm-bar-r"><div data-theme-slot></div>
          <button class="adm-x" data-exit aria-label="Paneldən çıx" title="Paneldən çıx"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>
      </header>
      <div class="adm-main" id="am"></div>
    </div>
    <nav class="adm-tabs" aria-label="Bölmələr">${navBtns()}</nav>
  </div><div id="adm-mdl"></div>`;
  root.hidden = false; document.body.classList.add('lock');
  tipEl = null; if (!bindTips.done) { bindTips(); bindTips.done = true; }
  try { history.pushState(Object.assign({}, history.state || {}, { adm: 1, i: ((history.state && history.state.i) || 0) + 1 }), ''); } catch (e) {}
  if (window.Stats) window.Stats.pause(); /* admin panel açıq olduqda sayma müvəqqəti dayanır */
  if (window.Theme) root.querySelectorAll('[data-theme-slot]').forEach(slot => { const el = window.Theme.segmented(); slot.appendChild(el); themeEls.push(el); });
  root.querySelectorAll('[data-exit]').forEach(b => b.onclick = close);
  root.querySelectorAll('.adm-nav, .adm-tabs').forEach(n => n.onclick = e => { const b = e.target.closest('button'); if (b) { tab = b.dataset.t; renderMain(); root.scrollTop = 0; root.scrollTop = 0; } });
  if (unsub) unsub();
  unsub = Store.subscribe(() => { if (!root.hidden && tab !== 'stats' && tab !== 'sound' && tab !== 'notice') renderMain(true); });
  renderMain();
}
function close(fromPop) {
  if (window.Notice) setTimeout(window.Notice.check, 0);
  if (liveClose) { try { liveClose(); } catch (e) {} liveClose = null; }
  tipHide(); tipEl = null;
  if (fromPop !== true && history.state && history.state.adm) { window.__admClosing = true; try { history.back(); } catch (e) { window.__admClosing = false; } }
  stopStats(); if (window.Stats) window.Stats.resume(); themeEls.forEach(el => el._dispose()); themeEls = []; const mm = $('#adm-mdl'); if (mm) mm.innerHTML = ''; root.hidden = true; root.innerHTML = ''; document.body.classList.remove('lock'); if (unsub) { unsub(); unsub = null; } }
const $ = (s, r = root) => r.querySelector(s);

function renderMain(keepScroll) {
  const am = $('#am'); if (!am) return;
  const y = root.scrollTop;
  root.querySelectorAll('.adm-nav button, .adm-tabs button').forEach(b => { const on = b.dataset.t === tab; b.classList.toggle('on', on); if (on) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
  if (tab !== 'stats') stopStats();
  ({ overview, stats, sections, sound, notice, questions, backup })[tab](am);
  if (keepScroll) root.scrollTop = y;
}

/* ---------- İcmal ---------- */
function syncInfo() {
  const s = Store.status;
  if (!Store.remote) return ['warn', 'Yerli rejim', 'Dəyişikliklər yalnız bu brauzerdə saxlanılır. Bütün istifadəçilərə canlı tətbiq üçün js/config.js faylında Firebase Realtime Database ünvanını göstərin.'];
  if (s === 'online') return ['ok', 'Bulud bağlantısı aktivdir', 'Təsdiqlənən dəyişikliklər bütün istifadəçilərdə səhifə yenilənmədən görünür.'];
  if (s === 'error') return ['bad', 'Bağlantı xətası', 'Serverə qoşulmaq alınmadı. Firebase ünvanını və qaydalarını yoxlayın.'];
  return ['warn', 'Qoşulur', 'Server ilə əlaqə qurulur.'];
}
function overview(am) {
  const c = Store.counts();
  const tq = D.reduce((n, x) => n + x.topics.reduce((m, t) => m + t.questions.length, 0), 0);
  const [sc, st, sd] = syncInfo();
  am.innerHTML = `<h1>İcmal</h1><p class="sub">Saytın ümumi vəziyyəti</p>
  <div class="a-kpis">
    <div class="a-kpi"><b>${tq.toLocaleString('az')}</b><span>PDF-lərdən gələn sual</span></div>
    <div class="a-kpi"><b>${c.edited}</b><span>Redaktə olunmuş</span></div>
    <div class="a-kpi"><b>${c.hidden}</b><span>Gizlədilmiş</span></div>
    <div class="a-kpi"><b>${c.custom}</b><span>Əlavə edilmiş</span></div></div>
  <div class="card a-sync ${sc}"><div class="dot"></div><div><b>${st}</b><p>${sd}</p></div></div>
  <h2>Bölmə statusları</h2>
  <div class="a-list">${D.map(x => { const on = Store.sectionActive(x.id); return `<div class="a-row"><div><b>${CATN[x.id]}</b><span>${x.topics.length} fənn</span></div><span class="badge ${on ? 'on' : 'off'}">${on ? 'Aktiv' : 'Deaktiv'}</span></div>`; }).join('')}</div>`;
}

/* ---------- Statistika ---------- */
let SD = { day: 'today', all: false };
let stCleanup = [], stToken = 0;
function stopStats() { stToken++; stCleanup.forEach(f => { try { f(); } catch (e) {} }); stCleanup = []; }
const fmtDay = d => d.split('-').reverse().join('.');
const fmtDur = sec => { sec = Math.max(0, Math.round(sec)); if (sec < 60) return sec + ' san'; const m = Math.floor(sec / 60); return m < 60 ? m + ' dəq' : Math.floor(m / 60) + ' saat ' + (m % 60) + ' dəq'; };
const fmtAt = ms => { const d = new Date(ms + 4 * 3600 * 1000).toISOString(); return d.slice(8, 10) + '.' + d.slice(5, 7) + '.' + d.slice(0, 4) + ' ' + d.slice(11, 16); };
const nf = n => (n || 0).toLocaleString('az');
const pct = (a, b) => b ? Math.round(a / b * 100) : 0;
const DEVN = { mobile: 'Telefon', desktop: 'Kompüter', tablet: 'Planşet' };
const TOP_N = 10;

function stBars(items) {
  if (!items.length) return '<p class="empty">Hələ məlumat yoxdur.</p>';
  const mx = Math.max(1, ...items.map(i => i.n));
  return `<div class="card st-bars">${items.map(i => `<div class="st-b"${i.tip ? ` data-tip="${esc(i.tip)}" tabindex="0"` : ''}><span class="st-l">${esc(i.l)}${i.s ? `<small>${esc(i.s)}</small>` : ''}</span><span class="st-t"><i style="width:${Math.max(3, Math.round(i.n / mx * 100))}%"></i></span><b>${nf(i.n)}</b></div>`).join('')}</div>`;
}

/* Ən çox daxil olunan fənlər: sıra, ad, çubuq, daxil olma sayı, orta nəticə, pay */
function stTopics(sm, all) {
  const total = sm.topics.reduce((n, t) => n + t.n, 0);
  if (!sm.topics.length) return '<p class="empty">Bu gün hələ heç bir fənn üzrə məşq və ya imtahan başlanmayıb.</p>';
  const list = all ? sm.topics : sm.topics.slice(0, TOP_N);
  const mx = Math.max(1, ...list.map(t => t.n));
  const rows = list.map((t, i) => {
    const share = total ? pct(t.n, total) : 0;
    const tip = `${nice(t.nm)} — ${nf(t.n)} daxil olma, payı ${share}%${t.avg == null ? '' : ', orta nəticə ' + t.avg + '%'}`;
    return `<div class="st-tr" data-tip="${esc(tip)}" tabindex="0">
      <span class="st-rk">${i + 1}</span>
      <div class="st-tn"><b>${esc(nice(t.nm))}</b><small>${esc(CATN[t.c] || '')}</small><span class="st-t"><i style="width:${Math.max(3, Math.round(t.n / mx * 100))}%"></i></span></div>
      <div class="st-tm"><span class="st-m"><b>${nf(t.n)}</b><small>Daxil olma</small></span><span class="st-m"><b>${t.avg == null ? '—' : t.avg + '%'}</b><small>Orta nəticə</small></span></div>
    </div>`;
  }).join('');
  const more = sm.topics.length > TOP_N ? `<div class="st-more"><button class="btn sm" id="st-all">${all ? 'Yalnız ilk ' + TOP_N + ' fənni göstər' : 'Bütün fənlər (' + sm.topics.length + ')'}</button></div>` : '';
  return `<div class="card st-tp">${rows}</div>${more}`;
}

function stDayHTML(sm, all) {
  const tn = sm.topics.reduce((n, t) => n + t.n, 0), fin = sm.fin.practice + sm.fin.exam;
  const startsTotal = sm.starts.practice + sm.starts.exam, enter = Math.max(tn, startsTotal);
  const peak = Math.max(...sm.hours), ph = sm.hours.indexOf(peak), hTot = sm.hours.reduce((a, b) => a + b, 0);
  const hours = `<div class="card st-hours">${sm.hours.map((n, h) => `<div class="st-h" data-tip="${String(h).padStart(2, '0')}:00–${String((h + 1) % 24).padStart(2, '0')}:00 — ${nf(n)} açılış${hTot ? ' (' + pct(n, hTot) + '%)' : ''}" tabindex="0"><i style="height:${n ? Math.max(4, Math.round(n / peak * 100)) : 0}%"></i><span>${h % 3 === 0 ? h : ''}</span></div>`).join('')}</div>`;
  const cats = Object.keys(CATN).map(k => ({ l: CATN[k], n: sm.cats[k] || 0 })).filter(x => x.n);
  const catTot = cats.reduce((n, c) => n + c.n, 0);
  const devs = Object.keys(DEVN).map(k => ({ l: DEVN[k], n: sm.dev[k] })).filter(x => x.n);
  const devTot = devs.reduce((n, c) => n + c.n, 0);
  const kpi = (v, l, tip) => `<div class="a-kpi" data-tip="${esc(tip)}" tabindex="0"><b>${v}</b><span>${l}</span></div>`;
  return `<div class="a-kpis k3">
    ${kpi(nf(sm.opens), 'Saytın açılması', 'Sayta yeni daxil olan sessiyaların sayı (səhifənin yenilənməsi yeni açılış sayılmır).')}
    ${kpi(nf(enter), 'Fənnə daxil olma', 'Məşq və ya imtahan həqiqətən başlayanda artır — fənn kartına sadəcə klik sayılmır.')}
    ${kpi(nf(fin), 'Tamamlanan test', 'Sona çatdırılıb nəticəsi göstərilən məşq və imtahanların cəmi.')}</div>
  <h2>Ən çox daxil olunan fənlər</h2>${stTopics(sm, all)}
  ${cats.length ? `<h2>Bölmələr üzrə daxil olma</h2>${stBars(cats.map(c => ({ ...c, tip: `${c.l} — ${nf(c.n)} daxil olma (${pct(c.n, catTot)}%)` })))}` : ''}
  <h2>Saat üzrə açılış</h2>${hours}${peak ? `<p class="note st-note">Ən yüklü saat: ${String(ph).padStart(2, '0')}:00–${String((ph + 1) % 24).padStart(2, '0')}:00 (${peak} açılış)</p>` : ''}
  ${devs.length ? `<h2>Cihazlar</h2>${stBars(devs.map(c => ({ ...c, tip: `${c.l} — ${nf(c.n)} açılış (${pct(c.n, devTot)}%)` })))}` : ''}`;
}

/* Günü sıfırla — təsdiq pəncərəsi (geri qaytarmaq olmur) */
function confirmReset(day, sm, onDone) {
  const S = window.Stats, m = $('#adm-mdl'), isToday = day === S.today();
  const tn = sm ? sm.topics.reduce((n, t) => n + t.n, 0) : 0;
  m.innerHTML = `<div class="mdl-bg a"><div class="mdl" role="alertdialog" aria-modal="true" aria-labelledby="rs-t">
    <h3 id="rs-t">${isToday ? 'Bu günün statistikası sıfırlansın?' : fmtDay(day) + ' tarixinin statistikası silinsin?'}</h3>
    <p><b>${fmtDay(day)}</b> tarixi üçün bütün say göstəriciləri (açılış, ziyarətçi, fənn daxil olmaları, məşq/imtahan, materiallar, saat və cihaz bölgüsü${isToday ? '' : ', arxiv qeydi'}) silinəcək${sm ? ` — hazırda ${nf(sm.opens)} açılış və ${nf(tn)} fənn daxil olması qeydə alınıb` : ''}.${isToday ? ' Sıfırdan sonra yeni fəaliyyət yenidən 0-dan sayılacaq.' : ''}</p>
    <p class="note" style="margin-top:-8px">Bu əməliyyatı geri qaytarmaq mümkün deyil.</p>
    <div class="err" id="rs-er" hidden></div>
    <div class="row end"><button class="btn" id="rs-no">Ləğv et</button><button class="btn dng" id="rs-ok">Sıfırla</button></div></div></div>`;
  const close = () => { m.innerHTML = ''; };
  $('#rs-no', m).onclick = close;
  $('.mdl-bg', m).onclick = e => { if (e.target.classList.contains('mdl-bg')) close(); };
  $('#rs-ok', m).onclick = async () => {
    const b = $('#rs-ok', m); b.disabled = true; b.textContent = 'Sıfırlanır…';
    try { await S.resetDay(day); close(); toast(fmtDay(day) + ' statistikası sıfırlandı.'); onDone(); }
    catch (e) { b.disabled = false; b.textContent = 'Sıfırla'; const er = $('#rs-er', m); er.textContent = e.message; er.hidden = false; }
  };
  $('#rs-no', m).focus();
}

function stats(am) {
  stopStats();
  const S = window.Stats, my = stToken;
  am.innerHTML = `<h1>Statistika</h1><p class="sub">Saytdan istifadə · keçmiş günlər avtomatik analiz olunub arxivə düşür</p>
  <div id="st-warn"></div>
  <div class="card st-hero" id="st-dh"></div>
  <h2>İndi saytda <span class="pill" id="st-n">0</span></h2><div class="a-list" id="st-live"></div>
  <div id="st-day"></div>
  <h2>Arxiv</h2><div class="a-list" id="st-arch"></div>
  <h2>Sistem</h2><div id="st-health"></div><div class="a-list" id="st-dev"></div>`;
  const warn = (cls, t, d) => { $('#st-warn').innerHTML = `<div class="card a-sync ${cls}"><div class="dot"></div><div><b>${t}</b><p>${d}</p></div></div>`; };
  if (!S || !S.remote) { warn('warn', 'Statistika söndürülüb', 'Statistika yalnız Firebase Realtime Database bağlantısı ilə işləyir. js/config.js faylında Firebase ünvanını yoxlayın.'); return; }
  const permErr = () => warn('bad', 'Statistika bazasına çıxış yoxdur', 'Firebase Realtime Database Rules bölməsində “exam_stats” yolu üçün oxuma və yazma icazəsi verin.');
  const live = () => stToken === my;

  /* Baza vəziyyəti: yazma xətaları gizlədilmir */
  const healthBox = $('#st-health');
  let probe = { s: 'idle', msg: '' };
  const drawHealth = () => {
    if (!live()) return;
    const h = S.health;
    let cls = 'warn', t = 'Bağlantı yoxlanılır…', d = 'Oxuma və yazma icazəsi sınaqdan keçirilir.';
    if (h.lastErr) { cls = 'bad'; t = 'Statistikanın yazılmasında xəta var'; d = `Məlumat bazaya yazıla bilmir (${esc(h.lastErr)}). Firebase Realtime Database Rules-da “exam_stats” yolu üçün <b>.read</b> və <b>.write</b> icazəsi verin — əks halda ziyarətçilərin fəaliyyəti sayılmır.`; }
    else if (probe.s === 'ok') { cls = 'ok'; t = 'Statistika bazası işləyir'; d = 'Oxuma və yazma yoxlanıldı. Ziyarətçilərin məşq və imtahanları avtomatik qeydə alınır.'; }
    else if (probe.s === 'err') { cls = 'bad'; t = 'Statistika bazasına yazmaq/oxumaq olmur'; d = esc(probe.msg) + ' Firebase Rules-da “exam_stats” yolu üçün <b>.read</b> və <b>.write</b> icazəsi verin.'; }
    healthBox.innerHTML = `<div class="card a-sync ${cls}"><div class="dot"></div><div style="flex:1"><b>${t}</b><p>${d}</p></div><button class="btn sm" id="st-test">Yenidən yoxla</button></div>`;
    $('#st-test').onclick = runProbe;
  };
  const runProbe = async () => {
    probe = { s: 'run', msg: '' }; drawHealth();
    try { await S.selfTest(); probe = { s: 'ok', msg: '' }; } catch (e) { probe = { s: 'err', msg: e.message }; }
    drawHealth();
  };
  stCleanup.push(S.onHealth(drawHealth));
  drawHealth(); runProbe();

  /* Cihazın statistikadan çıxarılması — açıq seçim */
  const drawDev = () => {
    const el = $('#st-dev'); if (!el || !live()) return;
    const on = S.excluded;
    el.innerHTML = `<div class="a-row"><div class="grow"><b>Bu cihazı statistikadan çıxar</b><span>${on ? 'Bu cihazdakı ziyarət, məşq və imtahanlar SAYILMIR.' : 'Bu cihazdakı ziyarət, məşq və imtahanlar da sayılır (öz testlərinizi yoxlaya bilərsiniz).'} Admin panel açıq olduqda sayma müvəqqəti dayanır.</span></div>
      <div class="a-sw"><span class="badge ${on ? 'off' : 'on'}">${on ? 'Çıxarılıb' : 'Sayılır'}</span><button class="sw ${on ? 'on' : ''}" role="switch" aria-checked="${on}" aria-label="Bu cihazı statistikadan çıxar" id="st-ex"><i></i></button></div></div>`;
    $('#st-ex').onclick = () => { S.setExcluded(!S.excluded); S.pause(); drawDev(); toast(S.excluded ? 'Bu cihaz statistikadan çıxarıldı.' : 'Bu cihaz statistikaya daxil edildi.'); };
  };
  drawDev();

  /* Canlı istifadəçilər */
  let on = { list: [] };
  const drawLive = () => {
    const el = $('#st-live'); if (!el || !live()) return;
    $('#st-n').textContent = on.list.length;
    el.innerHTML = on.list.length ? on.list.map(o => `<div class="a-row"><span class="st-dot"></span><div class="grow"><b>Ziyarətçi #${esc(o.v)} · ${esc(o.d)}</b><span>${esc(o.page || '—')} · saytda ${fmtDur((S.serverNow() - o.since) / 1000)}</span></div><button class="btn sm lv-btn" data-id="${esc(o.id)}" data-n="${esc('#' + o.v + ' · ' + o.d)}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7-10-7-10-7z"/><circle cx="12" cy="12" r="3"/></svg>Canlı bax</button></div>`).join('')
      : '<p class="empty">Hazırda saytda aktiv istifadəçi yoxdur.</p>';
    el.querySelectorAll('.lv-btn').forEach(b => b.onclick = () => liveView(b.dataset.id, b.dataset.n));
  };
  stCleanup.push(S.watchOnline(list => { on = { list }; drawLive(); }, permErr));
  const tm = setInterval(drawLive, 15000); stCleanup.push(() => clearInterval(tm));
  drawLive();

  /* Seçilmiş gün */
  const goToday = () => { SD.day = 'today'; SD.all = false; stopStats(); stats($('#am')); };
  const showDay = async () => {
    const dh = $('#st-dh'), box = $('#st-day'); if (!dh || !live()) return;
    const isToday = SD.day === 'today', day = isToday ? S.today() : SD.day;
    let cur = null, rst = null;
    const head = () => {
      dh.innerHTML = `<div class="st-hero-l"><span class="st-pulse${isToday ? '' : ' off'}" aria-hidden="true"></span><div><small>${isToday ? 'Bu gün · canlı' : 'Arxiv'}</small><b>${fmtDay(day)}</b>${rst ? `<span class="st-rs">Son sıfırlama: ${fmtAt(rst.at)}${rst.n > 1 ? ' · ' + rst.n + ' dəfə' : ''}</span>` : ''}</div></div>
        <div class="st-acts">${isToday ? '' : '<button class="btn sm" id="st-back">Bu günə qayıt</button>'}<button class="btn dng" id="st-reset"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 12a9 9 0 1 0 3-6.7M3 4v5h5"/></svg>${isToday ? 'Günü sıfırla' : 'Bu günü sil'}</button></div>`;
      const bk = $('#st-back'); if (bk) bk.onclick = goToday;
      $('#st-reset').onclick = () => confirmReset(day, cur, goToday);
    };
    const draw = () => {
      box.innerHTML = stDayHTML(cur, SD.all);
      const a = $('#st-all'); if (a) a.onclick = () => { SD.all = !SD.all; draw(); };
    };
    head();
    if (isToday) {
      box.innerHTML = '';
      stCleanup.push(S.watchDay(day, sm => { if (!live() || SD.day !== 'today') return; cur = sm; rst = sm.reset; head(); draw(); }, permErr));
      return;
    }
    box.innerHTML = '<p class="empty">Yüklənir…</p>';
    try {
      const sm = await S.getArchive(day); if (!live() || SD.day !== day) return;
      if (!sm) { box.innerHTML = '<p class="empty">Bu gün üçün arxiv tapılmadı.</p>'; return; }
      cur = sm; draw();
    } catch (e) { permErr(); }
  };
  showDay();

  /* Arxiv siyahısı: əvvəl keçmiş günləri arxivlə, sonra göstər */
  (async () => {
    try { await S.finalizePending(); } catch (e) { /* icazə xətası aşağıda göstərilir */ }
    try {
      const list = await S.listArchive(); if (!live()) return;
      const el = $('#st-arch');
      el.innerHTML = list.length ? list.map(a => `<div class="a-row"><div class="grow"><b>${fmtDay(a.day)}</b><span>${nf(a.opens)} açılış · ${nf(a.unique)} unikal ziyarətçi</span></div><button class="btn sm" data-d="${a.day}">Bax</button></div>`).join('')
        : '<p class="empty">Arxiv hələ boşdur. Hər günün analizi növbəti gün avtomatik arxivə yazılır.</p>';
      el.querySelectorAll('button[data-d]').forEach(b => b.onclick = () => { SD.day = b.dataset.d; SD.all = false; stopStats(); stats($('#am')); root.scrollTop = 0; });
    } catch (e) { permErr(); }
  })();
}

/* ---------- Bölmələr ---------- */
function sections(am) {
  am.innerHTML = `<h1>Bölmələr</h1><p class="sub">Deaktiv edilən bölməyə istifadəçi daxil ola bilmir və yenilənmə mesajı görür.</p>
  <div class="a-list">${D.map(x => {
    const on = Store.sectionActive(x.id), n = x.topics.reduce((m, t) => m + Store.questions(t).length, 0);
    return `<div class="a-row big"><div><b>${CATN[x.id]}</b><span>${DESC[x.id]} · ${x.topics.length} fənn · ${n.toLocaleString('az')} aktiv sual</span></div>
      <div class="a-sw"><span class="badge ${on ? 'on' : 'off'}">${on ? 'Aktiv' : 'Deaktiv'}</span>
      <button class="sw ${on ? 'on' : ''}" role="switch" aria-checked="${on}" aria-label="${CATN[x.id]}" data-c="${x.id}"><i></i></button></div></div>`;
  }).join('')}</div>`;
  am.querySelectorAll('.sw').forEach(b => b.onclick = async () => {
    const id = b.dataset.c, to = !Store.sectionActive(id);
    try { await Store.setSection(id, to); toast(`${CATN[id]} ${to ? 'aktiv edildi' : 'deaktiv edildi'}.`); } catch (e) { toast(e.message); }
  });
}

/* ---------- Səslər ---------- */
const PACK_ART = {
  gtamenu: ['#e2e8f0', '#94a3b8', '<path d="M3 12h2M7 7v10M11 4v16M15 8v8M19 10v4"/>'],
  crystal: ['#7dd3fc', '#38bdf8', '<path d="M12 3l6 6-6 12L6 9z"/><path d="M6 9h12M9 3l-3 6 6 12M15 3l3 6-6 12"/>'],
  soft: ['#fcd9a8', '#f5b942', '<circle cx="12" cy="12" r="3.2"/><path d="M5.5 8.5a8 8 0 0 0 0 7M18.5 8.5a8 8 0 0 1 0 7M2.8 6.5a12 12 0 0 0 0 11M21.2 6.5a12 12 0 0 1 0 11"/>'],
  marine: ['#93c5fd', '#3b82f6', '<path d="M12 3v3M8 8h8l-1 7a3 3 0 0 1-6 0zM5 20c2 0 2-1.5 3.5-1.5S11 20 12.5 20s2.5-1.5 4-1.5S18 20 20 20"/>'],
  aqua: ['#67e8f9', '#0ea5e9', '<path d="M12 3.5c3 3.8 5.5 6.6 5.5 9.8a5.5 5.5 0 0 1-11 0c0-3.2 2.5-6 5.5-9.8z"/><path d="M9.5 14a2.8 2.8 0 0 0 2.5 2"/>'],
};
let sndDemo = null;
function sound(am) {
  const cur = Store.sound, S = window.SFX;
  if (!S) { am.innerHTML = '<h1>Səslər</h1><p class="empty">Səs modulu yüklənməyib.</p>'; return; }
  const svg = (id) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${PACK_ART[id][2]}</svg>`;
  const rows = [
    ['ui', 'Toxunuş və naviqasiya səsləri', 'Düymə, kart və seçimlərə basanda, bölmə açılanda'],
    ['answer', 'Cavab və nəticə səsləri', 'Düzgün cavab, səhv cavab, test bitdi, xəta'],
    ['tick', 'Taymer tik-taki', 'İmtahanın son 10 saniyəsində'],
    ['vibe', 'Vibrasiya (telefon)', 'Cavab verəndə yüngül titrəmə']
  ];
  S.packs.forEach(p => { PACK_ART[p.id] = PACK_ART[p.id] || PACK_ART.crystal; });
  am.innerHTML = `<h1>Səslər</h1><p class="sub">Bütün istifadəçilər üçün səs paketi və səviyyəsi. Dəyişikliklər dərhal, səhifə yenilənmədən tətbiq olunur.</p>
  <h2>Səs paketi</h2>
  <div class="snd-packs" role="radiogroup" aria-label="Səs paketi">${S.packs.map(p => `
    <div class="card snd-pack ${cur.pack === p.id ? 'on' : ''}" role="radio" aria-checked="${cur.pack === p.id}" tabindex="0" data-p="${p.id}">
      <span class="snd-ic" style="background:linear-gradient(145deg,${PACK_ART[p.id][0]},${PACK_ART[p.id][1]})">${svg(p.id)}</span>
      <div class="snd-tx"><b>${p.name}</b><small>${p.desc}</small></div>
      <div class="snd-act"><button class="btn sm" data-demo="${p.id}" aria-label="${p.name} paketini dinlə">Dinlə</button><span class="snd-ck">${cur.pack === p.id ? 'Seçilib' : ''}</span></div>
    </div>`).join('')}</div>
  <h2>Səsləri sına</h2>
  <div class="snd-test">${S.events.map(e => `<button class="btn sm" data-e="${e.id}">${e.name}</button>`).join('')}</div>
  <p class="note st-note">Sınaq seçilmiş paketlə çalır (istifadəçi öz cihazında səsi söndürsə belə).</p>
  <h2>Nəticə səsi</h2>
  <p class="sub snd-sub">Test bitəndə faiz halqası dolarkən səs onunla birlikdə yüksəlir, dolduqda nəticəyə uyğun final səsi çalınır.</p>
  <div class="snd-test">${[['95', 'Əla · 95%'], ['80', 'Yaxşı · 80%'], ['60', 'Orta · 60%'], ['30', 'Aşağı · 30%']].map(([v, t]) => `<button class="btn sm" data-r="${v}">${t}</button>`).join('')}</div>
  <h2>Ümumi səs səviyyəsi</h2>
  <div class="card snd-vol"><svg class="snd-vi" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5zM15.5 9a4 4 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11"/></svg><input type="range" id="sv" min="0" max="100" step="1" value="${cur.vol}" aria-label="Səs səviyyəsi"><b id="svv">${cur.vol}%</b></div>
  <h2>Səs növləri</h2>
  <div class="a-list">${rows.map(([k, t, d]) => `<div class="a-row"><div class="grow"><b>${t}</b><span>${d}</span></div>
    <div class="a-sw"><span class="badge ${cur[k] ? 'on' : 'off'}">${cur[k] ? 'Aktiv' : 'Söndürülüb'}</span><button class="sw ${cur[k] ? 'on' : ''}" role="switch" aria-checked="${cur[k]}" aria-label="${t}" data-k="${k}"><i></i></button></div></div>`).join('')}</div>
  <div class="snd-foot"><button class="btn" id="sreset">Standart ayarlara qaytar</button></div>
  <p class="note st-note">Hər istifadəçi saytın yuxarısındakı dinamik düyməsi ilə səsi öz cihazında söndürə bilər. Ekrana boş toxunuş və sürüşdürmə heç vaxt səs vermir — səs yalnız düymə və itemlərə basanda çıxır.</p>`;

  const save = async (patch, msg) => { try { await Store.setSound(patch); S.configure(Store.sound); if (msg) toast(msg); } catch (e) { toast(e.message); } renderMain(true); };
  const pick = id => { if (Store.sound.pack === id) return; S.configure(Object.assign({}, Store.sound, { pack: id })); S.preview(id, 'select'); save({ pack: id }, 'Səs paketi: ' + S.packs.find(p => p.id === id).name); };
  am.querySelectorAll('.snd-pack').forEach(c => {
    c.onclick = e => { if (e.target.closest('[data-demo]')) return; pick(c.dataset.p); };
    c.onkeydown = e => { if ((e.key === 'Enter' || e.key === ' ') && e.target === c) { e.preventDefault(); pick(c.dataset.p); } };
  });
  am.querySelectorAll('[data-demo]').forEach(b => b.onclick = e => {
    e.stopPropagation(); clearTimeout(sndDemo); const id = b.dataset.demo;
    ['tap', 'select', 'correct', 'wrong'].forEach((n, i) => setTimeout(() => S.preview(id, n), i * 700));
  });
  am.querySelectorAll('.snd-test [data-e]').forEach(b => b.onclick = () => S.preview(Store.sound.pack, b.dataset.e));
  am.querySelectorAll('.snd-test [data-r]').forEach(b => b.onclick = () => S.previewResult(Store.sound.pack, +b.dataset.r));
  const sv = $('#sv', am), svv = $('#svv', am); let last = 0;
  sv.oninput = () => {
    svv.textContent = sv.value + '%'; S.configure(Object.assign({}, Store.sound, { vol: +sv.value }));
    const n = performance.now(); if (n - last > 160) { last = n; S.preview(Store.sound.pack, 'select'); }
  };
  sv.onchange = () => save({ vol: +sv.value }, 'Səs səviyyəsi: ' + sv.value + '%');
  am.querySelectorAll('.sw[data-k]').forEach(b => b.onclick = () => {
    const k = b.dataset.k, to = !Store.sound[k];
    if (to) { if (k === 'vibe') { try { navigator.vibrate && navigator.vibrate(40); } catch (e) {} } else S.preview(Store.sound.pack, k === 'ui' ? 'select' : k === 'answer' ? 'correct' : 'tick'); }
    save({ [k]: to });
  });
  $('#sreset', am).onclick = () => { save(S.defaults, 'Standart səs ayarları bərpa olundu.'); S.preview(S.defaults.pack, 'correct'); };
}

/* ---------- Fənn JSON-u ---------- */
const FORMAT = 'seamanog-fenn';
const topicList = () => D.flatMap(c => c.topics.map(t => ({ c, t, name: nice(t.name) })));
const today = () => new Date().toISOString().slice(0, 10);
const num = n => n.toLocaleString('az');
function saveFile(name, data) {
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
  a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
/* Server cavabı gəlməmiş fayl yaratmaq/tətbiq etmək köhnə məlumatla işləmək deməkdir */
function synced() {
  if (Store.loading) { toast('Məlumat hələ yüklənir, bir az gözləyin.'); return false; }
  return Store.status !== 'error' || confirm('Server ilə əlaqədə xəta var, məlumat tam olmaya bilər. Davam edilsin?');
}
function toEntry(q) {
  if (q.kind === 'dc') return { id: q.id, type: 'open', question: q.q, answer: q.answer || '' };
  const e = { id: q.id, type: 'test', question: q.q, correct: q.a >= 0 ? q.o[q.a] : null, wrong: q.o.filter((_, i) => i !== q.a) };
  if (q.oi && q.oi.some(Boolean)) e.imageOptions = true;
  if (imgsListOf(q).length) e.hasImage = true;
  return e;
}
function downloadSelected() {
  const list = topicList().filter(x => !F.sel.size || F.sel.has(x.t.id));
  if (!list.length || !synced()) return;
  saveFile(`${list.length === 1 ? 'fenn-' + list[0].t.id : 'fennler-' + list.length}-${today()}.json`, {
    format: FORMAT, version: 2,
    instructions: 'AI üçün: "format", "topicId", "id" və "type" sahələrini dəyişmə. "question" və "correct" olduğu kimi qalmalıdır. Yalnız "wrong" variantlarını yaxşılaşdır və sayını saxla. imageOptions olan suallara toxunma. Cavabı yalnız JSON kimi qaytar.',
    topics: list.map(x => ({ topicId: x.t.id, section: CATN[x.c.id], topic: x.name, questions: Store.adminList(x.t).map(toEntry) }))
  });
  toast(`${list.length} fənn endirildi.`);
}
function planTopic(data, f) {
  const rows = new Map(Store.adminList(f.t).map(q => [q.id, q]));
  const str = v => String(v == null ? '' : v).trim();
  const p = { f, ops: [], bad: [], added: 0, core: 0 }, seen = new Set();
  data.questions.forEach((e, n) => {
    const old = e && e.id ? rows.get(e.id) : null;
    const fail = why => p.bad.push(`${(e && e.id) || f.name + ' №' + (n + 1)}: ${why}`);
    if (!e || (e.id && !old)) return fail('bu fənndə belə id yoxdur');
    if (old && seen.has(e.id)) return fail('id təkrarlanır');
    seen.add(e.id);
    const kind = old ? old.kind : (e.type === 'open' ? 'dc' : 'mcq');
    const rec = { q: str(e.question), kind };
    if (!rec.q) return fail('sual mətni boşdur');
    let core = !!old && rec.q !== old.q.trim();
    if (kind === 'dc') {
      rec.answer = str(e.answer);
      if (old && rec.answer !== str(old.answer)) core = true;
      if (old && !core) return;
    } else if (old && old.oi && old.oi.some(Boolean)) {
      if (!core) return;
      rec.o = old.o.slice(); rec.a = old.a; rec.oi = old.oi;
    } else {
      if (!Array.isArray(e.wrong)) return fail('"wrong" siyahısı yoxdur');
      const correct = e.correct == null ? null : str(e.correct), wrong = e.wrong.map(str);
      /* dəyişməyən sual yoxlanılmır: bazadakı mövcud təkrar variantlar xəta sayılmasın */
      if (old && !core) {
        const cur = old.o.map(str);
        if (correct === (old.a >= 0 ? cur[old.a] : null) && JSON.stringify(wrong) === JSON.stringify(cur.filter((_, i) => i !== old.a))) return;
      }
      if (!wrong.length || wrong.some(x => !x) || correct === '') return fail('boş variant var');
      const all = correct === null ? wrong : [correct, ...wrong];
      if (new Set(all.map(norm)).size < all.length) return fail('variantlar təkrarlanır');
      const a = correct === null ? -1 : Math.min(old && old.a >= 0 ? old.a : 0, wrong.length);
      rec.o = wrong.slice(); if (a >= 0) rec.o.splice(a, 0, correct); rec.a = a;
      if (old) {
        if (!core && rec.a === old.a && rec.o.length === old.o.length && rec.o.every((x, i) => x === old.o[i].trim())) return;
        if (correct !== (old.a >= 0 ? old.o[old.a].trim() : null)) core = true;
      }
    }
    if (core) p.core++;
    if (!old) { p.added++; p.ops.push([['custom', f.t.id, Store.newCustomId() + n], { ...rec, hidden: false }]); }
    else if (old.custom) p.ops.push([['custom', f.t.id, old.id], { ...rec, img: old.img, hidden: old.hidden }]);
    else p.ops.push([['overrides', old.id], rec]);
  });
  return p;
}
async function importData(data) {
  if (!synced()) return;
  const list = Array.isArray(data.topics) ? data.topics : [data];
  const all = topicList(), plans = [], missing = [], used = new Set();
  list.forEach(d => {
    const f = d && (all.find(x => x.t.id === d.topicId) || all.find(x => x.name === d.topic));
    if (!f || used.has(f.t.id) || !Array.isArray(d.questions)) { missing.push((d && (d.topic || d.topicId)) || '?'); return; }
    used.add(f.t.id); plans.push(planTopic(d, f));
  });
  const ops = plans.flatMap(p => p.ops), bad = plans.flatMap(p => p.bad);
  const added = plans.reduce((n, p) => n + p.added, 0), core = plans.reduce((n, p) => n + p.core, 0);
  const some = (a, k) => a.slice(0, k).join('\n') + (a.length > k ? `\n... və daha ${a.length - k}` : '');
  const warn = (missing.length ? `\n\nTanınmayan və ya təkrar fənn: ${missing.length}\n${some(missing, 3)}` : '') + (bad.length ? `\n\nBuraxılacaq xətalı sual: ${bad.length}\n${some(bad, 4)}` : '');
  if (!ops.length) return alert('Dəyişiklik tapılmadı.' + warn);
  const lines = plans.filter(p => p.ops.length).map(p => `• ${p.f.name}: ${p.ops.length}`);
  if (!confirm(`${some(lines, 8)}\n\nYenilənəcək: ${ops.length - added}\nYeni sual: ${added}\nSual mətni və ya DÜZGÜN cavabı dəyişən: ${core}${warn}\n\nTətbiq edilsin?`)) return;
  try {
    await Store.saveMany(ops);
    F.sel = new Set(plans.filter(p => p.ops.length).map(p => p.f.t.id)); F.page = 1; F.q = ''; renderMain();
    toast(`${ops.length} sual yeniləndi.`);
  } catch (e) { toast(e.message); }
}
async function readJSON(input) {
  const file = input.files[0]; input.value = '';
  if (!file) return null;
  try {
    const v = JSON.parse((await file.text()).replace(/^\uFEFF/, '').replace(/^\s*```(json)?|```\s*$/g, ''));
    if (v && typeof v === 'object') return v;
  } catch (e) {}
  toast('Fayl oxuna bilmədi: JSON formatı yanlışdır.'); return null;
}
/* Bütün admin dəyişiklikləri: bərpa üçün tam vəziyyət + oxunaqlı siyahı */
async function exportChanges() {
  if (!synced()) return;
  const changes = [];
  topicList().forEach(x => Store.adminList(x.t).forEach(q => {
    const type = [q.edited && 'redaktə', q.custom && 'əlavə', q.hidden && 'gizli'].filter(Boolean);
    if (!type.length) return;
    const base = q.edited && Store.original(q.id);
    changes.push({ section: CATN[x.c.id], topic: x.name, type, current: toEntry(q), ...(base ? { original: toEntry(base) } : {}) });
  }));
  const images = {};
  for (const ref of new Set(Store.exportJSON().match(/db:[\w-]+/g) || [])) {
    try { images[ref.slice(3)] = await window.Media.get(ref.slice(3)); } catch (e) { toast('Bir şəkil nüsxəyə düşmədi.'); }
  }
  saveFile(`deyisiklikler-${today()}.json`, { ...JSON.parse(Store.exportJSON()), exportedAt: new Date().toISOString(), summary: Store.counts(), changes, images });
  toast(`${changes.length} sual dəyişikliyi və parametrlər endirildi.`);
}

/* ---------- Suallar ---------- */
function topicsOf(cat) { const c = D.find(x => x.id === cat); return c ? c.topics : []; }
function questions(am) {
  const all = topicList(), focus = document.activeElement && document.activeElement.id, scroll = F.ps || 0;
  am.innerHTML = `<div class="a-top"><div><h1>Suallar</h1><p class="sub">Fənləri seçin, sualları redaktə edin və ya JSON ilə toplu yeniləyin.</p></div><button class="btn pri" id="anew">Yeni sual</button></div>
  <div class="card fp">
    <div class="fp-bar"><div id="tsum"></div><button class="btn pri" id="tfind" aria-expanded="${F.pick}">Fənn seç</button></div>
    <div class="fp-chips" id="tchips"></div>
    <div class="fp-json" id="tdrop">
      <button type="button" class="fp-tile" id="tdl"><b></b><span></span></button>
      <label class="fp-tile" for="tup" tabindex="0" id="tupl"><b>JSON yüklə</b><span>Faylı seçin və ya bura sürüşdürün</span></label>
      <input id="tup" type="file" accept=".json,application/json" hidden>
    </div>
  </div>
  <div id="tpick" class="fp-pick" role="group" aria-label="Fənn seçimi" ${F.pick ? '' : 'hidden'}>
    <div class="fp-head"><b>Fənn seçimi</b><button type="button" class="btn sm" data-close>Bağla</button></div>
    <input id="tq" class="fp-in" type="search" placeholder="Fənn adı ilə axtar" aria-label="Fənn axtar" value="${esc(F.pq)}">
    <div class="seg fp-cats">${[['', 'Hamısı'], ...D.map(c => [c.id, CATN[c.id]])].map(a => `<button type="button" data-cat="${a[0]}" class="${a[0] === F.pc ? 'on' : ''}">${a[1]}</button>`).join('')}</div>
    <div class="fp-acts"><button type="button" class="btn sm" id="tall"></button><button type="button" class="btn sm" id="tnone">Seçimi təmizlə</button></div>
    <div class="fp-list" id="tlist"></div>
    <button type="button" class="btn pri fp-done" data-close></button>
  </div>
  <div class="qs-bar card"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/></svg>
    <input id="fq" type="search" placeholder="Sual, variant, cavab və ya ID üzrə axtar" aria-label="Sual axtar" value="${esc(F.q)}"><span id="fn" aria-live="polite"></span></div>
  <div id="qlist"></div>`;
  const shown = () => { const v = norm(F.pq.trim()); return all.filter(x => (!F.pc || x.c.id === F.pc) && (!v || norm(x.name).includes(v))); };
  const drawSel = () => {
    const sel = all.filter(x => F.sel.has(x.t.id)), n = sel.reduce((m, x) => m + Store.adminList(x.t).length, 0);
    $('#tsum').innerHTML = `<span class="note">Seçim</span><b>${!sel.length ? 'Fənn seçilməyib' : sel.length === all.length ? `Bütün fənlər · ${num(n)} sual` : `${sel.length} fənn · ${num(n)} sual`}</b>`;
    $('#tdl b').textContent = 'JSON endir'; $('#tdl span').textContent = sel.length ? `Seçilmiş ${sel.length} fənn` : `Bütün ${all.length} fənn`;
    $('.fp-done').textContent = sel.length ? `Sualları göstər (${num(n)})` : 'Bütün sualları göstər';
    $('#tchips').innerHTML = sel.length === all.length ? '' : sel.slice(0, 6).map(x => `<button type="button" class="fp-chip" data-x="${x.t.id}" title="${esc(x.name)} — seçimdən çıxar"><span>${esc(x.name)}</span>×</button>`).join('') + (sel.length > 6 ? `<span class="note">+${sel.length - 6} fənn</span>` : '');
  };
  const drawPick = () => {
    const list = shown(), top = $('#tlist').scrollTop;
    $('#tall').textContent = list.length === all.length ? `Hamısını seç (${all.length})` : `Göstərilənləri seç (${list.length})`;
    $('#tlist').innerHTML = D.map(c => {
      const g = list.filter(x => x.c.id === c.id); if (!g.length) return '';
      const on = g.filter(x => F.sel.has(x.t.id)).length;
      return `<label class="fp-g"><input type="checkbox" data-g="${c.id}" ${on === g.length ? 'checked' : ''}><span>${CATN[c.id]}</span><em>${on}/${g.length}</em></label>` +
        g.map(x => `<label class="fp-i"><input type="checkbox" data-t="${x.t.id}" ${F.sel.has(x.t.id) ? 'checked' : ''}><span>${esc(x.name)}</span><em>${Store.adminList(x.t).length}</em></label>`).join('');
    }).join('') || '<p class="empty">Belə fənn tapılmadı.</p>';
    $('#tlist').scrollTop = top;
  };
  const drawList = () => {
    let items = [];
    all.filter(x => !F.sel.size || F.sel.has(x.t.id)).forEach(x => Store.adminList(x.t).forEach(q => items.push({ ...q, tname: x.name })));
    const f = norm(F.q.trim());
    if (f) items = items.filter(q => norm(q.id + ' ' + q.q + ' ' + (q.o || []).join(' ') + ' ' + (q.answer || '')).includes(f));
    const pages = Math.max(1, Math.ceil(items.length / PAGE)); if (F.page > pages) F.page = pages;
    const view = items.slice((F.page - 1) * PAGE, F.page * PAGE);
    $('#fn').textContent = `${num(items.length)} sual`;
    $('#qlist').innerHTML = `<div class="a-qs">${view.map(q => {
    const dc = q.kind === 'dc';
    const imArr = imgsListOf(q);
    const ois = dc ? [] : oisListOf(q, q.o.length);
    const hasAnyIm = imArr.length || ois.some(Boolean);
    let bodyHtml = '';
    if (dc) {
      bodyHtml = `<div class="qi-dc"><b>Cavab:</b> ${q.answer ? `<span class="qi-dc-a">${esc(q.answer)}</span>` : '<span class="qi-muted">Cavab mətni qeyd olunmayıb</span>'}</div>`;
    } else {
      bodyHtml = `<ul class="qi-o">${q.o.map((o, k) => `<li class="${q.a >= 0 && k === q.a ? 'right' : ''}"><span class="k">${L[k] || (k + 1)}</span><span class="answer-text${ois[k] ? ' has-im' : ''}">${o ? `<span>${esc(o)}</span>` : ''}${ois[k] ? `<img class="qi-im" src="${enc(ois[k])}" alt="Variant şəkli" loading="lazy">` : ''}</span>${q.a >= 0 && k === q.a ? '<span class="answer-mark">Düzgün cavab</span>' : ''}</li>`).join('')}</ul>`;
    }
    return `<div class="qi ${q.hidden ? 'hid' : ''}"><div class="qi-h"><span class="id">${esc(q.id)}</span><span class="qi-t">${esc(q.tname)}</span>
      <span class="tag ${dc ? 'cu' : 'im'}">${dc ? 'Açıq sual' : 'Test'}</span>${q.custom ? '<span class="tag cu">Əlavə</span>' : ''}${q.edited ? '<span class="tag ed">Redaktə</span>' : ''}${q.hidden ? '<span class="tag hd">Gizli</span>' : ''}${hasAnyIm ? '<span class="tag im">Şəkilli</span>' : ''}</div>
    <div class="qi-q">${esc(q.q)}</div>
    ${imArr.length ? `<div class="qimgs qi-imgs">${imArr.map(s => `<img src="${enc(s)}" alt="" loading="lazy">`).join('')}</div>` : ''}
    ${bodyHtml}
    <div class="qi-act"><button class="btn" data-e="${esc(q.id)}" data-t="${esc(q.topicId)}">Redaktə et</button>
      <button class="btn" data-h="${esc(q.id)}" data-t="${esc(q.topicId)}" data-v="${q.hidden ? 0 : 1}">${q.hidden ? 'Göstər' : 'Gizlət'}</button></div></div>`;
  }).join('') || '<p class="empty">Sual tapılmadı.</p>'}</div>
      ${pages > 1 ? `<div class="pager"><button class="btn" id="pp" ${F.page === 1 ? 'disabled' : ''}>Əvvəlki</button><span>${F.page} / ${pages}</span><button class="btn" id="pn" ${F.page === pages ? 'disabled' : ''}>Növbəti</button></div>` : ''}`;
    const pp = $('#pp'), pn = $('#pn'); if (pp) pp.onclick = () => { F.page--; drawList(); root.scrollTop = 0; }; if (pn) pn.onclick = () => { F.page++; drawList(); root.scrollTop = 0; };
    am.querySelectorAll('[data-e]').forEach(b => b.onclick = () => { const t = topicsOf(catOf(b.dataset.t)).find(x => x.id === b.dataset.t); editor(Store.adminList(t).find(x => x.id === b.dataset.e), b.dataset.t); });
  am.querySelectorAll('[data-h]').forEach(b => b.onclick = async () => {
    const id = b.dataset.h, v = b.dataset.v === '1', tid = b.dataset.t;
    try {
      const t = topicsOf(catOf(tid)).find(x => x.id === tid);
      const row = t ? Store.adminList(t).find(x => x.id === id) : null;
      /* Base id-ləri ('certdip-...') 'c' hərfi ilə başlasa da custom deyil — yalnız row.custom əsasında ayrılaşdırılır! */
      if (row && row.custom) {
        await Store.saveCustom(tid, id, { q: row.q, kind: row.kind, o: row.o, a: row.a, answer: row.answer, oi: row.oi, img: row.img, hidden: v });
      } else {
        await Store.setHidden(id, v);
      }
      toast(v ? 'Sual istifadəçilərdən gizlədildi.' : 'Sual yenidən göstərilir.');
    } catch (e) { toast(e.message); }
  });
  };
  const pick = (ids, on) => { ids.forEach(id => on ? F.sel.add(id) : F.sel.delete(id)); F.page = 1; drawSel(); drawPick(); drawList(); };
  const openPick = on => { F.pick = on; $('#tpick').hidden = !on; $('#tfind').setAttribute('aria-expanded', on); };
  $('#tfind').onclick = () => { openPick(!F.pick); if (F.pick && matchMedia('(min-width: 701px)').matches) $('#tq').focus(); };
  am.querySelectorAll('[data-close]').forEach(b => b.onclick = () => { openPick(false); $('#tfind').focus(); });
  $('#tpick').onkeydown = e => { if (e.key === 'Escape') { e.stopPropagation(); openPick(false); $('#tfind').focus(); } };
  $('#tupl').onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); $('#tup').click(); } };
  $('#tq').oninput = e => { F.pq = e.target.value; drawPick(); };
  am.querySelectorAll('[data-cat]').forEach(b => b.onclick = () => { F.pc = b.dataset.cat; am.querySelectorAll('[data-cat]').forEach(x => x.classList.toggle('on', x === b)); drawPick(); });
  $('#tall').onclick = () => pick(shown().map(x => x.t.id), true);
  $('#tnone').onclick = () => pick([...F.sel], false);
  $('#tlist').onchange = e => { const d = e.target.dataset; pick(d.g ? shown().filter(x => x.c.id === d.g).map(x => x.t.id) : [d.t], e.target.checked); };
  $('#tlist').onscroll = e => { F.ps = e.target.scrollTop; };
  $('#tchips').onclick = e => { const id = e.target.closest('[data-x]')?.dataset.x; if (id) pick([id], false); };
  $('#tdl').onclick = downloadSelected;
  const upload = async input => {
    const data = await readJSON(input); if (!data) return;
    if (data.format !== FORMAT) return toast('Bu fənn JSON faylı deyil. Tam nüsxəni "Ehtiyat" bölməsindən bərpa edin.');
    importData(data);
  };
  $('#tup').onchange = e => upload(e.target);
  const drop = $('#tdrop');
  drop.ondragover = e => { e.preventDefault(); drop.classList.add('over'); };
  drop.ondragleave = () => drop.classList.remove('over');
  drop.ondrop = e => { e.preventDefault(); drop.classList.remove('over'); upload({ files: e.dataTransfer.files, value: '' }); };
  let timer;
  $('#fq').oninput = e => { F.q = e.target.value; F.page = 1; clearTimeout(timer); timer = setTimeout(() => { if (document.contains(e.target)) drawList(); }, 180); };
  $('#anew').onclick = () => { if (F.sel.size !== 1) { toast('Yeni sual üçün yalnız bir fənn seçin.'); return; } editor(null, [...F.sel][0]); };
  drawSel(); drawPick(); drawList(); $('#tlist').scrollTop = scroll;
  if (focus === 'fq' || focus === 'tq') { const el = $('#' + focus); el.focus(); el.setSelectionRange(el.value.length, el.value.length); }
}

/* ---------- Redaktə pəncərəsi ---------- */
function editor(q, tid) {
  const isNew = !q;
  const MIN = 2, MAX = Math.max(8, q && q.o ? q.o.length : 8);
  const topic = topicsOf(catOf(tid)).find(t => t.id === tid);
  let kind = q ? (q.kind === 'dc' ? 'dc' : 'mcq') : 'mcq';
  let rows = q && kind === 'mcq'
    ? (q.o || []).map((t, i) => ({ t: String(t == null ? '' : t), im: (Array.isArray(q.oi) && typeof q.oi[i] === 'string') ? q.oi[i] : '' }))
    : ['', '', '', ''].map(t => ({ t, im: '' }));
  let a = (q && kind === 'mcq' && typeof q.a === 'number') ? q.a : (kind === 'mcq' ? 0 : -1);
  let noAns = (kind === 'mcq' && a === -1);
  if (!noAns && !(a >= 0 && a < rows.length)) a = rows.length ? 0 : -1;
  let qText = q ? q.q : '';
  let ansText = q && typeof q.answer === 'string' ? q.answer : '';
  let imgs = q ? imgsListOf(q) : [], imgDirty = false;
  const m = $('#adm-mdl');

  const sync = () => {
    const eqEl = $('#eq', m); if (eqEl) qText = eqEl.value;
    const eaEl = $('#eans', m); if (eaEl) ansText = eaEl.value;
    const anEl = $('#anone', m); if (anEl) noAns = !!anEl.checked;
    m.querySelectorAll('.oi').forEach(i => { const idx = +i.dataset.i; if (rows[idx]) rows[idx].t = i.value; });
    if (!noAns) {
      const rc = m.querySelector('input[name=ca]:checked');
      if (rc) a = +rc.value;
    }
  };

  const draw = () => {
    const kindBar = isNew
      ? `<div class="seg nt-kind ed-kind">${[['mcq', 'Test (variantlı)'], ['dc', 'Açıq sual (DC)']].map(kv => `<button type="button" data-kind="${kv[0]}" class="${kind === kv[0] ? 'on' : ''}">${kv[1]}</button>`).join('')}</div>`
      : `<div class="note">Sual növü: <b>${kind === 'dc' ? 'Açıq sual (DC)' : 'Test (variantlı)'}</b></div>`;
    let midHtml = '';
    if (kind === 'dc') {
      midHtml = `<label class="f">Düzgün cavab mətni <span class="note">(açıq sual — istifadəçi mətni göstərəcək)</span><textarea id="eans" rows="4">${esc(ansText)}</textarea></label>`;
    } else {
      midHtml = `<div class="f">Cavab variantları <span class="note">Düzgün cavabı işarələyin · variant sayı ${MIN}–${MAX} ola bilər</span></div>
      <label class="dc-check"><input type="checkbox" id="anone" ${noAns ? 'checked' : ''}><span>Düzgün cavab işarələnməyib (mənbədə cavab yoxdur · a = -1)</span></label>
      <div class="orows">${rows.map((r, i) => `<div class="orow"><label class="rad"><input type="radio" name="ca" value="${i}" ${!noAns && i === a ? 'checked' : ''} ${noAns ? 'disabled' : ''}><span class="k">${L[i] || (i + 1)}</span></label>
        <div class="orow-c"><input type="text" class="oi" data-i="${i}" value="${esc(r.t)}" placeholder="Variant ${L[i] || (i + 1)}">${r.im ? `<img class="oed-im" src="${enc(r.im)}" alt="Variant şəkli">` : ''}</div>${rows.length > MIN ? `<button type="button" class="btn sm dng ed-rm" data-rm="${i}" aria-label="Variantı sil" title="Variantı sil"><svg class="ei" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5"/></svg></button>` : ''}</div>`).join('')}</div>
      ${rows.length < MAX ? '<button class="btn sm ed-add" id="addo">Variant əlavə et</button>' : ''}`;
    }
    const old = $('.qed-b', m), top = old ? old.scrollTop : 0;
    m.innerHTML = `<div class="mdl-bg a"><div class="mdl wide qed" role="dialog" aria-modal="true"><header class="qed-h"><div>
      <h3>${isNew ? 'Yeni sual' : 'Sualı redaktə et'}</h3><div class="note">${esc(nice(topic.name))}${!isNew ? ' · ' + esc(q.id) : ''}</div></div><button type="button" class="qed-x" data-x aria-label="Bağla">✕</button></header><div class="qed-b">
      ${kindBar}
      <label class="f">Sual mətni<textarea id="eq" rows="4">${esc(qText)}</textarea></label>
      <div class="f">Sualın şəkli</div>
      <div class="ed-imgs">${imgs.map((s, i) => `<figure><img src="${enc(s)}" alt="Sual şəkli"><figcaption><label class="btn sm"><svg class="ei" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9a8 8 0 0 1 14-3l2 2M20 4v4h-4M20 15a8 8 0 0 1-14 3l-2-2M4 20v-4h4"/></svg><span>Dəyiş</span><input type="file" accept="image/*" data-up="${i}" hidden></label><button type="button" class="btn sm dng" data-ir="${i}"><svg class="ei" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5"/></svg><span>Sil</span></button></figcaption></figure>`).join('')}
      <label class="btn sm ed-up"><svg class="ei" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 16V4M7 9l5-5 5 5M4 16v4h16v-4"/></svg><span>Şəkil yüklə</span><small>Qalereyadan və ya fayllardan seçin</small><input type="file" accept="image/*" data-up="${imgs.length}" hidden></label></div>
      ${midHtml}
      <div class="err" id="er" hidden></div>
      </div><div class="row end">
        ${q && q.edited ? '<button class="btn" id="rst">Orijinala qaytar</button>' : ''}${q && q.custom ? '<button class="btn dng" id="del">Sualı sil</button>' : ''}
        <span class="sp"></span><button class="btn" id="cl">Ləğv et</button><button class="btn pri" id="sv">Təsdiqlə</button></div></div></div>`;

    if (old) { $('.qed', m).style.animation = 'none'; $('.qed-b', m).scrollTop = top; }
    $('[data-x]', m).onclick = () => { m.innerHTML = ''; };
    m.querySelectorAll('[data-kind]').forEach(b => b.onclick = () => {
      if (kind === b.dataset.kind) return;
      sync();
      kind = b.dataset.kind;
      if (kind === 'mcq') {
        while (rows.length < MIN) rows.push({ t: '', im: '' });
        if (noAns) { a = 0; noAns = false; }
        else if (!(a >= 0 && a < rows.length)) a = 0;
      } else {
        a = -1; noAns = false;
      }
      draw();
    });
    m.querySelectorAll('[data-up]').forEach(inp => inp.onchange = async () => {
      const file = inp.files[0]; if (!file) return;
      try { const data = await window.Media.compress(file); sync(); imgs[+inp.dataset.up] = data; imgDirty = true; draw(); } catch (e) { err(e.message); }
    });
    m.querySelectorAll('[data-ir]').forEach(b => b.onclick = () => { sync(); imgs.splice(+b.dataset.ir, 1); imgDirty = true; draw(); });
    const anEl = $('#anone', m);
    if (anEl) anEl.onchange = () => { sync(); if (!noAns && !(a >= 0 && a < rows.length)) a = 0; draw(); };
    $('#cl', m).onclick = () => { m.innerHTML = ''; };
    $('.mdl-bg', m).onclick = e => { if (e.target.classList.contains('mdl-bg')) m.innerHTML = ''; };
    m.querySelectorAll('[data-rm]').forEach(b => b.onclick = () => {
      sync(); const i = +b.dataset.rm;
      rows.splice(i, 1);
      if (a === i) a = 0; else if (a > i) a--;
      draw();
    });
    const ad = $('#addo', m); if (ad) ad.onclick = () => { sync(); rows.push({ t: '', im: '' }); draw(); };
    const rst = $('#rst', m); if (rst) rst.onclick = async () => { if (!confirm('Sual orijinal PDF məlumatına qaytarılsın?')) return; try { await Store.resetQuestion(q.id); m.innerHTML = ''; toast('Sual orijinal vəziyyətə qaytarıldı.'); } catch (e) { toast(e.message); } };
    const del = $('#del', m); if (del) del.onclick = async () => { if (!confirm('Əlavə edilmiş sual silinsin?')) return; try { await Store.deleteCustom(tid, q.id); m.innerHTML = ''; toast('Sual silindi.'); } catch (e) { toast(e.message); } };
    $('#sv', m).onclick = save;
  };

  const err = msg => { const e = $('#er', m); e.textContent = msg; e.hidden = false; };

  async function save() {
    sync();
    const text = String(qText).replace(/\r\n?/g, '\n').replace(/[ \t\u00a0]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim();
    if (!text) return err('Sual mətni boş ola bilməz.');
    let payload = null;
    if (kind === 'dc') {
      const ansClean = String(ansText).replace(/\r\n?/g, '\n').trim();
      payload = { q: text, kind: 'dc', o: [], a: -1, answer: ansClean };
    } else {
      const o = rows.map(r => String(r.t).replace(/\s+/g, ' ').trim());
      const oiArr = rows.map(r => r.im || '');
      if (rows.length < MIN) return err(`Variantların sayı ən azı ${MIN} olmalıdır.`);
      if (rows.length > MAX) return err(`Variantların sayı ${MAX}-dan çox ola bilməz.`);
      for (let i = 0; i < rows.length; i++) {
        if (!o[i] && !oiArr[i]) return err(`Variant ${L[i] || (i + 1)} boşdur — mətn daxil edin.`);
      }
      if (isNew) {
        const seen = new Set();
        for (let i = 0; i < o.length; i++) {
          if (!o[i]) continue;
          const k = norm(o[i]);
          if (seen.has(k)) return err('Variantlar bir-birini təkrarlamamalıdır.');
          seen.add(k);
        }
      }
      const fa = noAns ? -1 : a;
      if (!noAns && !(fa >= 0 && fa < o.length)) return err('Düzgün cavabı seçin.');
      payload = { q: text, kind: 'mcq', o, a: fa };
      if (oiArr.some(x => x)) payload.oi = oiArr;
    }
    const btn = $('#sv', m); btn.disabled = true;
    try {
      for (let i = 0; i < imgs.length; i++) if (imgs[i].startsWith('data:')) imgs[i] = await window.Media.put(imgs[i]);
      if (imgDirty || !q || q.custom) { payload.img = imgs; if (!imgs.length) payload.noImg = true; }
      if (isNew) await Store.saveCustom(tid, Store.newCustomId(), Object.assign({ hidden: false }, payload));
      else if (q.custom) await Store.saveCustom(tid, q.id, Object.assign({ hidden: q.hidden }, payload));
      else await Store.saveQuestion(q.id, payload);
      m.innerHTML = '';
      toast(Store.remote ? 'Dəyişiklik təsdiqləndi və bütün istifadəçilərdə yeniləndi.' : 'Dəyişiklik təsdiqləndi və bu brauzerdə tətbiq olundu.');
    } catch (e) { btn.disabled = false; err(e.message); }
  }
  draw();
}

/* ---------- Ehtiyat nüsxə ---------- */
function backup(am) {
  am.innerHTML = `<h1>Ehtiyat nüsxə</h1><p class="sub">Admin dəyişikliklərini (redaktələr, gizlətmələr, əlavə suallar, bölmə statusları) saxlayın və ya bərpa edin.</p>
  <div class="a-list">
    <div class="a-row big"><div><b>Dəyişiklikləri yüklə</b><span>${Store.counts().edited} redaktə, ${Store.counts().hidden} gizli, ${Store.counts().custom} əlavə sual və bütün parametrlər</span></div><button class="btn pri" id="bx">Yüklə</button></div>
    <div class="a-row big"><div><b>JSON faylından bərpa et</b><span>Tam nüsxə bütün cari dəyişiklikləri əvəz edir. Fənn JSON-u isə yalnız həmin fənni yeniləyir</span></div><label class="btn" for="bi">Fayl seç</label><input id="bi" type="file" accept="application/json" hidden></div>
    <div class="a-row big"><div><b>Bütün dəyişiklikləri sıfırla</b><span>Suallar PDF-lərdən gələn ilkin vəziyyətə qayıdır, bütün bölmələr aktiv olur</span></div><button class="btn dng" id="br">Sıfırla</button></div></div>`;
  $('#bx').onclick = exportChanges;
  $('#bi').onchange = async e => {
    const raw = await readJSON(e.target); if (!raw) return;
    if (raw.format === FORMAT) return importData(raw);
    /* tanınmayan fayl bütün dəyişiklikləri silməsin */
    if (!['settings', 'overrides', 'hidden', 'custom', 'sound', 'notice'].some(k => k in raw)) return toast('Bu fayl ehtiyat nüsxə deyil.');
    if (!confirm('Cari dəyişikliklər fayldakı məlumatla əvəz olunsun?')) return;
    try { for (const [id, v] of Object.entries(raw.images || {})) await window.Media.put(v, id).catch(() => {}); await Store.importJSON(raw); toast('Ehtiyat nüsxə bərpa olundu.'); } catch (er) { toast(er.message); }
  };
  $('#br').onclick = async () => { if (!confirm('Bütün admin dəyişiklikləri silinsin?')) return; try { await Store.resetAll(); toast('Bütün dəyişikliklər sıfırlandı.'); } catch (e) { toast(e.message); } };
}


/* ---------- Qısa məlumat (tooltip): üzərinə gələndə (PC) və ya toxunanda (telefon) ---------- */
let tipEl = null, tipT = 0;
function tipHide() { if (tipEl) tipEl.classList.remove('on'); }
function tipShow(el, sticky) {
  const t = el && el.dataset.tip; if (!t) return;
  if (!tipEl || !tipEl.isConnected) { tipEl = document.createElement('div'); tipEl.className = 'st-tip'; tipEl.setAttribute('role', 'tooltip'); root.appendChild(tipEl); }
  tipEl.textContent = t; tipEl.style.left = '0px'; tipEl.style.top = '0px'; tipEl.classList.add('on');
  const r = el.getBoundingClientRect(), w = tipEl.offsetWidth, h = tipEl.offsetHeight, vw = document.documentElement.clientWidth;
  let x = r.left + r.width / 2 - w / 2; x = Math.max(10, Math.min(vw - w - 10, x));
  let y = r.top - h - 10; if (y < 10) y = r.bottom + 10;
  tipEl.style.left = x + 'px'; tipEl.style.top = y + 'px';
  clearTimeout(tipT); if (sticky) tipT = setTimeout(tipHide, 3200);
}
function bindTips() {
  root.addEventListener('pointerover', e => { if (e.pointerType === 'mouse') { const el = e.target.closest('[data-tip]'); if (el) tipShow(el); } });
  root.addEventListener('pointerout', e => { if (e.pointerType === 'mouse' && e.target.closest('[data-tip]')) tipHide(); });
  root.addEventListener('click', e => { const el = e.target.closest('[data-tip]'); if (el) tipShow(el, true); else tipHide(); });
  root.addEventListener('focusin', e => { const el = e.target.closest && e.target.closest('[data-tip]'); if (el) tipShow(el); });
  root.addEventListener('focusout', tipHide);
  root.addEventListener('scroll', tipHide, { passive: true });
}

/* ---------- Canlı ekran: seçilmiş cihazın ekranı real vaxtda ---------- */
function liveView(id, label) {
  const S = window.Stats; if (!S || !S.remote) { toast('Canlı ekran üçün Firebase bağlantısı lazımdır.'); return; }
  const ref = S.liveRef(id); if (!ref) return;
  const hostEl = document.createElement('div'); hostEl.id = 'lv'; hostEl.className = 'lv';
  hostEl.innerHTML = `<div class="lv-bar"><div class="lv-ttl"><span class="lv-st" id="lv-st"></span><div><b>${esc(label || 'Cihaz')}</b><small id="lv-sub">Bağlanır…</small></div></div>
      <button class="lv-x" id="lv-x" aria-label="Bağla (Esc)" title="Bağla (Esc)"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>
    <div class="lv-body"><div class="lv-stage" id="lv-stage"><div class="lv-wait" id="lv-wait"><span class="lv-spin"></span><p>Cihazdan ekran gözlənilir…</p></div>
      <div class="lv-dev" id="lv-dev" hidden><iframe id="lv-fr" title="İstifadəçi ekranı" sandbox="allow-same-origin" tabindex="-1"></iframe><div class="lv-ptr" id="lv-ptr" hidden><i></i></div><div class="lv-tag" id="lv-tag" hidden></div></div></div>
      <aside class="lv-feed"><h4>Son hərəkətlər</h4><ol id="lv-log"><li class="empty">Hələ hərəkət yoxdur.</li></ol></aside></div>`;
  root.appendChild(hostEl);
  const $l = q => hostEl.querySelector(q);
  const fr = $l('#lv-fr'), dev = $l('#lv-dev'), stage = $l('#lv-stage'), ptr = $l('#lv-ptr'), tag = $l('#lv-tag');
  let lastBig = false, alive = true, size = { w: 390, h: 800 }, lastHtml = null, lastF = null, ready = false, offline = false, tagT = 0, gotAny = false;

  /* iframe skeleti: saytın öz CSS-i, animasiyalar söndürülmüş, toxunuşlar bağlı */
  const links = Array.from(document.head.querySelectorAll('link[rel="stylesheet"]')).map(l => l.outerHTML).join('');
  fr.srcdoc = `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">${links}
    <style>*,*::before,*::after{animation:none!important;transition:none!important;caret-color:transparent!important}.reveal{opacity:1!important;transform:none!important}html,body{pointer-events:none!important;scrollbar-width:none}::-webkit-scrollbar{display:none}#toast{transition:none!important}</style></head><body></body></html>`;
  fr.onload = () => { ready = true; if (lastF) apply(lastF); };

  function fit() {
    const sw = stage.clientWidth - 24, sh = stage.clientHeight - 24;
    const k = Math.min(1, sw / size.w, sh / size.h);
    dev.style.width = size.w + 'px'; dev.style.height = size.h + 'px';
    dev.style.transform = `scale(${k})`; dev.style.margin = `${(size.h * k - size.h) / 2}px ${(size.w * k - size.w) / 2}px`;
  }
  function apply(f) {
    lastF = f; if (!ready) return;
    gotAny = true; $l('#lv-wait').hidden = true; dev.hidden = false;
    if (f.w && f.h && (f.w !== size.w || f.h !== size.h)) { size = { w: f.w, h: f.h }; fit(); }
    const d = fr.contentDocument; if (!d || !d.body) return;
    d.documentElement.setAttribute('data-theme', f.th || 'blue');
    d.body.className = f.bc || '';
    if (typeof f.html === 'string' && f.html.length > 20 && f.html !== lastHtml) { d.body.innerHTML = f.html; lastHtml = f.html; }
    lastBig = !!f.big && lastHtml === null;
    try { fr.contentWindow.scrollTo(f.sx || 0, f.sy || 0); } catch (e) {}
    setSub();
  }
  function setSub(txt) {
    const st = $l('#lv-st'), sub = $l('#lv-sub');
    st.className = 'lv-st' + (offline ? ' off' : gotAny ? ' on' : '');
    sub.textContent = txt || (lastBig ? 'Ekran nüsxəsi çox böyükdür və ya alına bilmədi' : offline ? 'Cihaz saytdan ayrılıb' : gotAny ? 'Canlı · ' + size.w + '×' + size.h + (lastF && lastF.tab ? ' · ' + (lastF.tab === 'materials' ? 'Materiallar' : 'İmtahan') : '') : 'Bağlanır…');
  }

  /* baxış işarəsi: hər 5 saniyədən bir (cihaz yalnız bu zaman ekran göndərir) */
  const beat = () => { try { ref.child('w').set(S.serverNow()); } catch (e) {} };
  beat(); const bt = setInterval(beat, 5000);
  const offF = ref.child('f').on('value', s => { const v = s.val(); if (v) apply(v); });
  const offP = ref.child('p').on('value', s => {
    const p = s.val(); if (!p || !dev || dev.hidden) return;
    ptr.hidden = false; ptr.style.left = (p.x * 100) + '%'; ptr.style.top = (p.y * 100) + '%';
    ptr.className = 'lv-ptr ' + (p.m === 'touch' ? 'touch' : 'mouse') + (p.k === 'down' ? ' down' : '');
    if (p.k === 'down') {
      ptr.firstElementChild.style.animation = 'none'; void ptr.offsetWidth; ptr.firstElementChild.style.animation = '';
      if (p.el) { tag.textContent = p.el; tag.hidden = false; tag.style.left = (p.x * 100) + '%'; tag.style.top = (p.y * 100) + '%'; tag.classList.toggle('flip', p.y > .8); clearTimeout(tagT); tagT = setTimeout(() => { tag.hidden = true; }, 2600); }
    }
    if (p.k === 'up' && p.m === 'touch') setTimeout(() => { if (ptr.className.indexOf('down') < 0) ptr.hidden = true; }, 700);
  });
  const offA = ref.child('a').on('value', s => {
    const a = s.val(), arr = Array.isArray(a) ? a : (a ? Object.keys(a).map(k => a[k]) : []);
    const ol = $l('#lv-log'); if (!ol) return;
    ol.innerHTML = arr.length ? arr.slice().reverse().map(x => `<li><time>${fmtAt(x.t).slice(11)}</time><span>${esc(x.x)}</span></li>`).join('') : '<li class="empty">Hələ hərəkət yoxdur.</li>';
  });
  /* cihaz saytdan çıxıbsa bildir */
  const offO = S.watchOnline(list => { offline = !list.some(o => o.id === id); setSub(); }, () => {});

  function closeLv() {
    if (!alive) return; alive = false;
    clearInterval(bt); clearTimeout(tagT);
    try { ref.child('f').off('value', offF); ref.child('p').off('value', offP); ref.child('a').off('value', offA); ref.child('w').remove(); } catch (e) {}
    try { offO(); } catch (e) {}
    window.removeEventListener('resize', fit); document.removeEventListener('keydown', onKey, true);
    hostEl.remove();
  }
  const onKey = e => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); closeLv(); } };
  document.addEventListener('keydown', onKey, true);
  window.addEventListener('resize', fit);
  $l('#lv-x').onclick = closeLv;
  liveClose = closeLv;
  requestAnimationFrame(() => { hostEl.classList.add('in'); fit(); });
  setTimeout(() => { if (alive && !gotAny) { $l('#lv-wait p').textContent = 'Cihazdan cavab gəlmir. İstifadəçi saytı açıq saxlamalıdır (səhifə arxa planda olarsa gecikmə ola bilər).'; } }, 9000);
}
let liveClose = null;

/* ---------- Notice to Mariners ---------- */
function notice(am) {
  const N = window.Notice, cur = Store.notice;
  if (!N) { am.innerHTML = '<h1>Notice to Mariners</h1><p class="empty">Modul yüklənməyib.</p>'; return; }
  const draft = { kind: cur ? cur.kind : 'info', title: cur ? cur.title : '', text: cur ? cur.text : '' };
  am.innerHTML = `<h1>Notice to Mariners</h1><p class="sub">Yazdığınız məlumat <b>aktiv olanlar daxil bütün istifadəçilərə</b> dərhal məcburi pəncərə kimi göstərilir. Təsdiq edilənə qədər sayt bağlı qalır.</p>
  <div class="card a-row big"><div><b>Restart All</b><span>Saytda aktiv olan bütün istifadəçilərin səhifəsini yenidən yükləyir</span></div><button class="btn dng" id="nt-rs">Restart All</button></div>
  <div class="card a-sync ${cur ? 'ok' : 'warn'}" id="nt-state"></div>
  <div class="nt-grid">
    <div class="card nt-form">
      <div class="f"><label>Növ</label><div class="seg nt-kind" id="nt-kind">${Object.keys(N.KINDS).map(k => `<button type="button" data-k="${k}" class="${draft.kind === k ? 'on' : ''}">${N.KINDS[k].name}</button>`).join('')}</div></div>
      <div class="f"><label for="nt-t">Başlıq</label><input id="nt-t" maxlength="120" placeholder="Məs: İmtahan suallarında yenilənmə" value="${esc(draft.title)}"></div>
      <div class="f"><label for="nt-x">Mətn</label><textarea id="nt-x" rows="7" maxlength="2000" placeholder="Bildirişin mətni…">${esc(draft.text)}</textarea><small class="nt-cnt" id="nt-c"></small></div>
      <div class="err" id="nt-er" hidden></div>
      <div class="row end nt-acts"><button class="btn dng" id="nt-del"${cur ? '' : ' hidden'}>Notice-i sil</button><span class="sp"></span><button class="btn pri" id="nt-save">${cur ? 'Yenilə və hamıya yenidən göstər' : 'Yayımla'}</button></div>
    </div>
    <div class="nt-prev"><h2>Önbaxış</h2><div class="mn-prev" id="nt-pv"></div><p class="note st-note">Hər dəfə “Yayımla/Yenilə” basanda bildiriş yeni sayılır və bütün istifadəçilərə sayta növbəti daxil olanda yenidən göstərilir. Silib yenisini yaratmaq da eyni nəticəni verir.</p></div>
  </div>`;
  const $a = q => am.querySelector(q);
  const state = () => {
    const c = Store.notice;
    $a('#nt-state').innerHTML = `<div class="dot"></div><div><b>${c ? 'Aktiv notice var' : 'Hazırda aktiv notice yoxdur'}</b><p>${c ? `${esc(N.numOf(c))} · ${esc(N.dateOf(c))} · ${esc(N.KINDS[c.kind].name)} — istifadəçilər tərəfindən təsdiqlənənə qədər sayta ilk girişdə görünür.` : 'Aşağıdakı formanı doldurub yayımlasanız, saytı açan hər kəs bildirişi görəcək.'}</p></div>`;
    $a('#nt-state').className = 'card a-sync ' + (c ? 'ok' : 'warn');
  };
  const prev = () => {
    $a('#nt-c').textContent = draft.text.length + ' / 2000';
    $a('#nt-pv').innerHTML = (draft.title.trim() || draft.text.trim()) ? N.card({ id: cur ? cur.id : 'abc', kind: draft.kind, title: draft.title.trim(), text: draft.text, ts: cur ? cur.ts : Date.now() }, true) : '<p class="empty">Başlıq və mətn yazdıqca önbaxış burada görünəcək.</p>';
  };
  state(); prev();
  if (cur && Store.remote) firebase.database().ref(`${(window.APP_CONFIG || {}).statsPath || 'exam_stats'}/ack/${cur.id}`).once('value').then(s => {
    const el = $a('#nt-state p'); if (el) el.textContent += ` Təsdiq edən cihaz: ${s.numChildren()}.`;
  }).catch(() => {});
  $a('#nt-rs').onclick = async () => {
    if (!confirm('Bütün aktiv istifadəçilərin səhifəsi yenidən yüklənəcək. Davam edən imtahanlar sıfırlana bilər. Davam edilsin?')) return;
    const b = $a('#nt-rs'); b.disabled = true;
    try { await Store.restartAll(); toast('Restart siqnalı göndərildi.'); } catch (e) { toast(e.message); }
    setTimeout(() => { b.disabled = false; }, 10000);
  };
  $a('#nt-kind').onclick = e => { const b = e.target.closest('button'); if (!b) return; draft.kind = b.dataset.k; $a('#nt-kind').querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); prev(); };
  $a('#nt-t').oninput = e => { draft.title = e.target.value; prev(); };
  $a('#nt-x').oninput = e => { draft.text = e.target.value; prev(); };
  const err = m => { const er = $a('#nt-er'); er.textContent = m; er.hidden = !m; };
  $a('#nt-save').onclick = async () => {
    err(''); if (!draft.title.trim() && !draft.text.trim()) { err('Başlıq və ya mətn yazın.'); return; }
    const b = $a('#nt-save'); b.disabled = true;
    try { await Store.setNotice({ kind: draft.kind, title: draft.title.trim(), text: draft.text.trim() }); toast('Notice yayımlandı. Aktiv istifadəçilərdə dərhal açılacaq.'); notice(am); }
    catch (e) { err(e.message); b.disabled = false; }
  };
  $a('#nt-del').onclick = async () => {
    if (!confirm('Notice silinsin? İstifadəçilər artıq görməyəcək.')) return;
    try { await Store.clearNotice(); toast('Notice silindi.'); notice(am); } catch (e) { err(e.message); }
  };
}

window.Admin = { open, close, isOpen: () => !root.hidden };
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !root.hidden && !$('#adm-mdl').innerHTML && !$('#lv')) close(); });
})();
