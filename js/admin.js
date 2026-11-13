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
const PAGE = 20;
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const enc = p => p.split('/').map(encodeURIComponent).join('/');
const norm = s => String(s).toLowerCase().replace(/ə/g, 'e').replace(/ı/g, 'i').replace(/ö/g, 'o').replace(/ü/g, 'u').replace(/ş/g, 's').replace(/ç/g, 'c').replace(/ğ/g, 'g');
const nice = n => { n = n.replace(/^Sıravi heyət\s*-\s*/i, '').replace(/\s+imtahan mövzuları üzrə nümunəvi suallar$/i, '').trim(); return n.charAt(0).toLocaleUpperCase('az') + n.slice(1); };
const toast = m => window.AppToast && window.AppToast(m);
const catOf = tid => tid.split('-')[0];

let tab = 'overview';
let F = { cat: 'special', topic: '', q: '', status: 'all', page: 1 };
let unsub = null;

function open() {
  root.innerHTML = `<div class="adm">
    <aside class="adm-side">
      <div class="adm-brand"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="5" r="2"/><path d="M12 7v14M7.5 11h9M5 15c0 3.3 3.1 6 7 6s7-2.7 7-6"/></svg><div><b>İdarəetmə paneli</b><span>Dənizçi İmtahan</span></div></div>
      <nav class="adm-nav" id="anav">
        <button data-t="overview">İcmal</button><button data-t="sections">Bölmələr</button><button data-t="questions">Suallar</button><button data-t="backup">Ehtiyat nüsxə</button>
      </nav>
      <button class="btn adm-exit" id="aexit">Paneldən çıx</button>
    </aside>
    <div class="adm-main" id="am"></div></div><div id="adm-mdl"></div>`;
  root.hidden = false; document.body.classList.add('lock');
  $('#aexit').onclick = close;
  $('#anav').onclick = e => { const b = e.target.closest('button'); if (b) { tab = b.dataset.t; renderMain(); $('#am').scrollTop = 0; } };
  if (unsub) unsub();
  unsub = Store.subscribe(() => { if (!root.hidden) renderMain(true); });
  renderMain();
}
function close() { root.hidden = true; root.innerHTML = ''; document.body.classList.remove('lock'); if (unsub) { unsub(); unsub = null; } }
const $ = (s, r = root) => r.querySelector(s);

function renderMain(keepScroll) {
  const am = $('#am'); if (!am) return;
  const y = am.scrollTop;
  document.querySelectorAll('#anav button').forEach(b => b.classList.toggle('on', b.dataset.t === tab));
  ({ overview, sections, questions, backup })[tab](am);
  if (keepScroll) am.scrollTop = y;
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

/* ---------- Suallar ---------- */
function topicsOf(cat) { const c = D.find(x => x.id === cat); return c ? c.topics : []; }
function questions(am) {
  const topics = topicsOf(F.cat);
  if (F.topic && !topics.some(t => t.id === F.topic)) F.topic = '';
  let items = [];
  (F.topic ? topics.filter(t => t.id === F.topic) : topics).forEach(t => Store.adminList(t).forEach(q => items.push({ ...q, tname: nice(t.name) })));
  const f = norm(F.q.trim());
  if (f) items = items.filter(q => norm(q.q + ' ' + q.o.join(' ')).includes(f));
  if (F.status === 'edited') items = items.filter(q => q.edited);
  else if (F.status === 'hidden') items = items.filter(q => q.hidden);
  else if (F.status === 'custom') items = items.filter(q => q.custom);
  const pages = Math.max(1, Math.ceil(items.length / PAGE)); if (F.page > pages) F.page = pages;
  const view = items.slice((F.page - 1) * PAGE, F.page * PAGE);
  am.innerHTML = `<div class="a-top"><div><h1>Suallar</h1><p class="sub">Sualı və variantlarını dəyişin. Təsdiqlədikdən sonra dəyişiklik hər yerdə avtomatik tətbiq olunur.</p></div>
    <button class="btn pri" id="anew">Yeni sual</button></div>
  <div class="a-filters card">
    <label>Bölmə<select id="fc">${D.map(x => `<option value="${x.id}" ${x.id === F.cat ? 'selected' : ''}>${CATN[x.id]}</option>`).join('')}</select></label>
    <label>Fənn<select id="ft"><option value="">Bütün fənlər</option>${topics.map(t => `<option value="${t.id}" ${t.id === F.topic ? 'selected' : ''}>${esc(nice(t.name))} (${t.questions.length})</option>`).join('')}</select></label>
    <label>Status<select id="fs">${[['all', 'Hamısı'], ['edited', 'Redaktə olunmuş'], ['hidden', 'Gizlədilmiş'], ['custom', 'Əlavə edilmiş']].map(a => `<option value="${a[0]}" ${F.status === a[0] ? 'selected' : ''}>${a[1]}</option>`).join('')}</select></label>
    <label class="grow">Axtarış<input id="fq" type="search" placeholder="Sual və ya variant mətni" value="${esc(F.q)}"></label></div>
  <div class="note">${items.length.toLocaleString('az')} nəticə</div>
  <div class="a-qs">${view.map(q => `<div class="qi ${q.hidden ? 'hid' : ''}"><div class="qi-h"><span class="id">${esc(q.id)}</span><span class="qi-t">${esc(q.tname)}</span>
      ${q.custom ? '<span class="tag cu">Əlavə</span>' : ''}${q.edited ? '<span class="tag ed">Redaktə</span>' : ''}${q.hidden ? '<span class="tag hd">Gizli</span>' : ''}${q.img.length ? '<span class="tag im">Şəkilli</span>' : ''}</div>
    <div class="qi-q">${esc(q.q)}</div>
    <ul class="qi-o">${q.o.map((o, k) => `<li class="${k === q.a ? 'right' : ''}"><span class="k">${L[k]}</span>${esc(o)}</li>`).join('')}</ul>
    <div class="qi-act"><button class="btn" data-e="${esc(q.id)}" data-t="${esc(q.topicId)}">Redaktə et</button>
      <button class="btn" data-h="${esc(q.id)}" data-t="${esc(q.topicId)}" data-v="${q.hidden ? 0 : 1}">${q.hidden ? 'Göstər' : 'Gizlət'}</button></div></div>`).join('') || '<p class="empty">Sual tapılmadı.</p>'}</div>
  ${pages > 1 ? `<div class="pager"><button class="btn" id="pp" ${F.page === 1 ? 'disabled' : ''}>Əvvəlki</button><span>${F.page} / ${pages}</span><button class="btn" id="pn" ${F.page === pages ? 'disabled' : ''}>Növbəti</button></div>` : ''}`;
  $('#fc').onchange = e => { F.cat = e.target.value; F.topic = ''; F.page = 1; renderMain(); };
  $('#ft').onchange = e => { F.topic = e.target.value; F.page = 1; renderMain(); };
  $('#fs').onchange = e => { F.status = e.target.value; F.page = 1; renderMain(); };
  const fq = $('#fq'); fq.oninput = () => { F.q = fq.value; F.page = 1; const p = fq.selectionStart; renderMain(); const n = $('#fq'); n.focus(); n.setSelectionRange(p, p); };
  $('#anew').onclick = () => { if (!F.topic) { toast('Əvvəlcə fənn seçin.'); return; } editor(null, F.topic); };
  const pp = $('#pp'), pn = $('#pn'); if (pp) pp.onclick = () => { F.page--; renderMain(); $('#am').scrollTop = 0; }; if (pn) pn.onclick = () => { F.page++; renderMain(); $('#am').scrollTop = 0; };
  am.querySelectorAll('[data-e]').forEach(b => b.onclick = () => { const t = topicsOf(catOf(b.dataset.t)).find(x => x.id === b.dataset.t); editor(Store.adminList(t).find(x => x.id === b.dataset.e), b.dataset.t); });
  am.querySelectorAll('[data-h]').forEach(b => b.onclick = async () => {
    const id = b.dataset.h, v = b.dataset.v === '1', tid = b.dataset.t;
    try {
      if (id.startsWith('c')) { const t = topicsOf(catOf(tid)).find(x => x.id === tid); const q = Store.adminList(t).find(x => x.id === id); await Store.saveCustom(tid, id, { q: q.q, o: q.o, a: q.a, hidden: v }); }
      else await Store.setHidden(id, v);
      toast(v ? 'Sual istifadəçilərdən gizlədildi.' : 'Sual yenidən göstərilir.');
    } catch (e) { toast(e.message); }
  });
}

/* ---------- Redaktə pəncərəsi ---------- */
function editor(q, tid) {
  const cat = catOf(tid), strict = cat !== 'certdip';
  const MIN = strict ? 4 : 2, MAX = 4;
  const isNew = !q;
  const topic = topicsOf(cat).find(t => t.id === tid);
  let opts = q ? q.o.slice() : ['', '', '', ''];
  let a = q ? q.a : 0;
  while (opts.length < MIN) opts.push('');
  const m = $('#adm-mdl');
  const draw = () => {
    m.innerHTML = `<div class="mdl-bg a"><div class="mdl wide" role="dialog" aria-modal="true">
      <h3>${isNew ? 'Yeni sual' : 'Sualı redaktə et'}</h3><div class="note">${esc(nice(topic.name))}${!isNew ? ' · ' + esc(q.id) : ''}</div>
      <label class="f">Sual mətni<textarea id="eq" rows="3">${esc(q ? q.q : '')}</textarea></label>
      ${q && q.img.length ? `<div class="qimgs">${q.img.map(s => `<img src="${enc(s)}" alt="">`).join('')}</div><p class="note">Sualın şəkli dəyişdirilmir.</p>` : ''}
      <div class="f">Cavab variantları <span class="note">Düzgün cavabı işarələyin · ${strict ? 'variantların sayı 4 olmalıdır' : 'variantların sayı ən çox 4 ola bilər'}</span></div>
      <div class="orows">${opts.map((o, i) => `<div class="orow"><label class="rad"><input type="radio" name="ca" value="${i}" ${i === a ? 'checked' : ''}><span class="k">${L[i]}</span></label>
        <input type="text" class="oi" data-i="${i}" value="${esc(o)}" placeholder="Variant ${L[i]}">${opts.length > MIN ? `<button class="btn sm" data-rm="${i}">Sil</button>` : ''}</div>`).join('')}</div>
      ${opts.length < MAX ? '<button class="btn sm" id="addo">Variant əlavə et</button>' : ''}
      <div class="err" id="er" hidden></div>
      <div class="row end">
        ${q && q.edited ? '<button class="btn" id="rst">Orijinala qaytar</button>' : ''}${q && q.custom ? '<button class="btn dng" id="del">Sualı sil</button>' : ''}
        <span class="sp"></span><button class="btn" id="cl">Ləğv et</button><button class="btn pri" id="sv">Təsdiqlə</button></div></div></div>`;
    $('#cl', m).onclick = () => { m.innerHTML = ''; };
    $('.mdl-bg', m).onclick = e => { if (e.target.classList.contains('mdl-bg')) m.innerHTML = ''; };
    m.querySelectorAll('.oi').forEach(i => i.oninput = () => { opts[+i.dataset.i] = i.value; });
    m.querySelectorAll('input[name=ca]').forEach(r => r.onchange = () => { a = +r.value; });
    m.querySelectorAll('[data-rm]').forEach(b => b.onclick = () => { sync(); const i = +b.dataset.rm; opts.splice(i, 1); if (a === i) a = 0; else if (a > i) a--; draw(); });
    const ad = $('#addo', m); if (ad) ad.onclick = () => { sync(); opts.push(''); draw(); };
    const rst = $('#rst', m); if (rst) rst.onclick = async () => { if (!confirm('Sual orijinal PDF məlumatına qaytarılsın?')) return; try { await Store.resetQuestion(q.id); m.innerHTML = ''; toast('Sual orijinal vəziyyətə qaytarıldı.'); } catch (e) { toast(e.message); } };
    const del = $('#del', m); if (del) del.onclick = async () => { if (!confirm('Əlavə edilmiş sual silinsin?')) return; try { await Store.deleteCustom(tid, q.id); m.innerHTML = ''; toast('Sual silindi.'); } catch (e) { toast(e.message); } };
    $('#sv', m).onclick = save;
  };
  const sync = () => { opts = [...m.querySelectorAll('.oi')].map(i => i.value); const t = $('#eq', m); if (t) q = Object.assign({}, q || { img: [], o: [], a: 0 }, { q: t.value }); };
  const err = msg => { const e = $('#er', m); e.textContent = msg; e.hidden = false; };
  async function save() {
    sync();
    const text = $('#eq', m).value.replace(/\s+/g, ' ').trim();
    const o = opts.map(x => x.replace(/\s+/g, ' ').trim());
    if (!text) return err('Sual mətni boş ola bilməz.');
    if (o.some(x => !x)) return err('Bütün variantlar doldurulmalıdır.');
    if (strict && o.length !== 4) return err('Variantların sayı dəqiq 4 olmalıdır.');
    if (o.length > 4) return err('Variantların sayı 4-dən çox ola bilməz. Artıq variantı silin.');
    if (new Set(o.map(x => norm(x).replace(/\s+/g, ''))).size !== o.length) return err('Variantlar bir-birini təkrarlamamalıdır.');
    if (!(a >= 0 && a < o.length)) return err('Düzgün cavabı seçin.');
    const orig = q && !q.custom && !isNew ? Store.original(q.id) : null;
    const btn = $('#sv', m); btn.disabled = true;
    try {
      if (isNew) await Store.saveCustom(tid, Store.newCustomId(), { q: text, o, a });
      else if (q.custom) await Store.saveCustom(tid, q.id, { q: text, o, a, hidden: q.hidden });
      else await Store.saveQuestion(q.id, { q: text, o, a });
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
    <div class="a-row big"><div><b>Dəyişiklikləri yüklə</b><span>JSON faylı kimi kompüterə saxlanılır</span></div><button class="btn pri" id="bx">Yüklə</button></div>
    <div class="a-row big"><div><b>Ehtiyat nüsxədən bərpa et</b><span>Əvvəl yüklənmiş JSON faylı seçin. Cari dəyişikliklər əvəz olunur</span></div><label class="btn" for="bi">Fayl seç</label><input id="bi" type="file" accept="application/json" hidden></div>
    <div class="a-row big"><div><b>Bütün dəyişiklikləri sıfırla</b><span>Suallar PDF-lərdən gələn ilkin vəziyyətə qayıdır, bütün bölmələr aktiv olur</span></div><button class="btn dng" id="br">Sıfırla</button></div></div>`;
  $('#bx').onclick = () => {
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([Store.exportJSON()], { type: 'application/json' }));
    a.download = 'imtahan-admin-' + new Date().toISOString().slice(0, 10) + '.json'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };
  $('#bi').onchange = async e => {
    const f = e.target.files[0]; if (!f) return;
    try { const raw = JSON.parse(await f.text()); if (!confirm('Cari dəyişikliklər fayldakı məlumatla əvəz olunsun?')) return; await Store.importJSON(raw); toast('Ehtiyat nüsxə bərpa olundu.'); }
    catch (er) { toast('Fayl oxuna bilmədi və ya format yanlışdır.'); }
    e.target.value = '';
  };
  $('#br').onclick = async () => { if (!confirm('Bütün admin dəyişiklikləri silinsin?')) return; try { await Store.resetAll(); toast('Bütün dəyişikliklər sıfırlandı.'); } catch (e) { toast(e.message); } };
}

window.Admin = { open, close };
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !root.hidden && !$('#adm-mdl').innerHTML) close(); });
})();
