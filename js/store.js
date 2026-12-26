/* SeamanOG admin məlumatlarının Firebase Realtime Database qatı. */
(function () {
  'use strict';
  const cfg = window.APP_CONFIG || {};
  const KEY = 'exam_admin_v1';
  const CATS = (window.EXAM && window.EXAM.categories) || [];
  const firebaseCfg = cfg.firebase;
  const REMOTE = !!(firebaseCfg && firebaseCfg.databaseURL && window.firebase && firebase.database);
  const SOUND_PACKS = ['hacker', 'cyber', 'gtasa', 'gtamenu', 'coast', 'metro', 'neon', 'console', 'crystal', 'soft', 'digital', 'marine', 'arcade', 'aqua', 'harp', 'space'];
  let st = blank();
  let status = REMOTE ? 'connecting' : 'local';
  /* Bölmələrin aktivliyi serverdən ilk cavab gələnə qədər MƏLUM DEYİL — o vaxta qədər heç bir girişə icazə verilmir */
  let synced = !REMOTE;
  const subs = new Set();
  function normSound(s) {
    s = s || {}; const v = Number(s.vol);
    return { pack: SOUND_PACKS.includes(s.pack) ? s.pack : 'crystal', vol: isFinite(v) ? Math.max(0, Math.min(100, Math.round(v))) : 80, ui: s.ui !== false, answer: s.answer !== false, tick: s.tick !== false, vibe: s.vibe !== false };
  }
  const NOTICE_KINDS = ['info', 'important', 'urgent'];
  function normNotice(n) {
    if (!n || typeof n !== 'object' || !n.id || (!n.title && !n.text)) return null;
    return { id: String(n.id), kind: NOTICE_KINDS.includes(n.kind) ? n.kind : 'info', title: String(n.title || '').slice(0, 120), text: String(n.text || '').slice(0, 2000), ts: Number(n.ts) || 0 };
  }
  function blank() { return { settings: {}, overrides: {}, hidden: {}, custom: {}, sound: normSound(), notice: null, restart: null }; }
  const arr = v => Array.isArray(v) ? v : (v && typeof v === 'object' ? Object.keys(v).sort((a, b) => a - b).map(k => v[k]) : []);
  const imgsArr = v => arr(v).map(x => String(x || '')).filter(Boolean);
  const kindOf = q => (q && q.kind === 'dc') ? 'dc' : 'mcq';
  function normA(a) { const n = (a === null || a === undefined || a === '') ? NaN : Number(a); return isFinite(n) ? Math.trunc(n) : -1; }
  function padOis(oiSrc, o) {
    const raw = arr(oiSrc);
    return o.map((_, i) => String(raw[i] == null ? '' : raw[i]));
  }
  /* Təmiz, Firebase-ə yazıla bilən (undefined olmayan) qeyd yaradır */
  function cleanRec(v, withHidden) {
    v = v || {};
    const kind = v.kind === 'dc' ? 'dc' : 'mcq';
    const r = { q: String(v.q == null ? '' : v.q), kind, ts: Number(v.ts) || 0 };
    if (kind === 'dc') {
      r.o = []; r.a = -1;
      r.answer = String(v.answer == null ? '' : v.answer);
    } else {
      r.o = arr(v.o).map(x => String(x == null ? '' : x));
      r.a = normA(v.a);
      if (v.oi !== undefined && v.oi !== null) r.oi = padOis(v.oi, r.o);
    }
    const im = imgsArr(v.img);
    if (im.length) r.img = im; else if (v.noImg) r.noImg = true;
    if (withHidden) r.hidden = !!v.hidden;
    return r;
  }
  /* Baza sualı üçün override tətbiq olunmuş variant (img sualın orijinal şəkli, oi isə variant şəkilləri ilə eynilərimisaz qorunur) */
  const ovImg = (q, ov) => ov.img && ov.img.length ? imgsArr(ov.img) : ov.noImg ? [] : imgsArr(q.img);
  /* mətn yenilənəndə əvvəl dəyişdirilmiş şəkil itməsin */
  const keepImg = (id, d) => { const p = st.overrides[id]; return p && d.img === undefined ? Object.assign({}, d, { img: p.img, noImg: p.noImg }) : d; };
  function fromBase(q, ov) {
    if (!ov) return q;
    const kind = ov.kind ? ov.kind : kindOf(q);
    if (kind === 'dc') {
      return { id: q.id, q: ov.q, kind: 'dc', o: [], a: -1, answer: ov.answer != null ? ov.answer : (q.answer || ''), img: ovImg(q, ov) };
    }
    const o = Array.isArray(ov.o) ? ov.o.map(String) : (q.o || []).slice();
    const res = { id: q.id, q: ov.q, kind: 'mcq', o, a: normA(ov.a), img: ovImg(q, ov) };
    if (ov.oi || q.oi) res.oi = padOis(ov.oi || q.oi, o);
    return res;
  }
  function fromCustom(id, c) {
    const kind = c.kind === 'dc' ? 'dc' : 'mcq';
    const base = { id, q: c.q, kind, img: imgsArr(c.img) };
    if (kind === 'dc') { base.o = []; base.a = -1; base.answer = c.answer || ''; }
    else { base.o = (c.o || []).map(String); base.a = normA(c.a); if (c.oi) base.oi = padOis(c.oi, base.o); }
    return base;
  }
  function normAdminRow(e, topicId, edited, hidden, customFlag) {
    const kind = e.kind === 'dc' ? 'dc' : 'mcq';
    const r = { id: e.id, topicId, q: e.q, kind, o: (e.o || []).map(String), a: kind === 'dc' ? -1 : normA(e.a), answer: kind === 'dc' ? (e.answer || '') : (e.answer || ''), img: imgsArr(e.img), edited: !!edited, hidden: !!hidden, custom: !!customFlag };
    if (kind === 'mcq' && e.oi) r.oi = padOis(e.oi, r.o);
    return r;
  }
  function normalize(raw) {
    raw = raw || {};
    const o = blank();
    o.sound = normSound(raw.sound);
    o.notice = normNotice(raw.notice);
    o.restart = raw.restart && raw.restart.id ? { id: String(raw.restart.id), ts: Number(raw.restart.ts) || 0 } : null;
    for (const [k, v] of Object.entries(raw.settings || {})) if (v && typeof v === 'object') o.settings[k] = { active: v.active !== false };
    for (const [id, v] of Object.entries(raw.overrides || {})) if (v && typeof v.q === 'string') o.overrides[id] = cleanRec(v, false);
    for (const [id, v] of Object.entries(raw.hidden || {})) if (v) o.hidden[id] = true;
    for (const [tid, m] of Object.entries(raw.custom || {})) {
      o.custom[tid] = {};
      for (const [id, v] of Object.entries(m || {})) if (v && typeof v.q === 'string') o.custom[tid][id] = cleanRec(v, true);
    }
    return o;
  }
  function emit() { subs.forEach(fn => { try { fn(st); } catch (e) { console.error(e); } }); }
  function saveLocal() { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {} }
  function loadLocal() { try { st = normalize(JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) { st = blank(); } }
  let rootRef = null;
  if (REMOTE) {
    try {
      const app = firebase.apps.length ? firebase.app() : firebase.initializeApp(firebaseCfg);
      rootRef = app.database().ref(cfg.path || 'exam_admin');
    } catch (e) { status = 'error'; console.error('Firebase başlatılmadı:', e); }
  }
  function setPath(path, value) {
    let o = st;
    for (let i = 0; i < path.length - 1; i++) { o[path[i]] = o[path[i]] || {}; o = o[path[i]]; }
    const last = path[path.length - 1];
    if (value === undefined) delete o[last]; else o[last] = value;
  }
  async function mutate(path, value) {
    setPath(path, value); emit();
    if (!REMOTE || !rootRef) { saveLocal(); return; }
    try {
      let ref = rootRef;
      path.forEach(part => { ref = ref.child(part); });
      if (value === undefined) await ref.remove(); else await ref.set(value);
    } catch (e) { status = 'error'; emit(); throw new Error('Firebase-ə yazmaq alınmadı. Realtime Database qaydalarını yoxlayın.'); }
  }
  function effective(topic) {
    const out = [];
    for (const q of topic.questions) {
      if (st.hidden[q.id]) continue;
      const e = fromBase(q, st.overrides[q.id]);
      out.push(e);
    }
    const cu = st.custom[topic.id] || {};
    for (const id of Object.keys(cu)) { const c = cu[id]; if (!c.hidden) out.push(fromCustom(id, c)); }
    return out;
  }
  function adminList(topic) {
    const out = [];
    for (const q of topic.questions) {
      const e = fromBase(q, st.overrides[q.id]);
      out.push(normAdminRow(e, topic.id, !!st.overrides[q.id], !!st.hidden[q.id], false));
    }
    const cu = st.custom[topic.id] || {};
    for (const id of Object.keys(cu)) {
      const e = fromCustom(id, cu[id]);
      out.push(normAdminRow(e, topic.id, false, !!cu[id].hidden, true));
    }
    return out;
  }
  function original(id) { for (const c of CATS) for (const t of c.topics) for (const q of t.questions) if (q.id === id) return q; return null; }
  const api = {
    remote: REMOTE,
    get status() { return status; },
    get state() { return st; },
    subscribe(fn) { subs.add(fn); return () => subs.delete(fn); },
    get sound() { return st.sound; },
    setSound(patch) { return mutate(['sound'], normSound(Object.assign({}, st.sound, patch))); },
    get loading() { return !synced; },
    sectionActive(id) { return synced && !(st.settings[id] && st.settings[id].active === false); },
    get notice() { return st.notice; },
    get confirmed() { return !REMOTE || status === 'online'; },
    restartAll() {
      const id = Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
      try { sessionStorage.setItem('seamanog_restart', id); } catch (e) {}
      return mutate(['restart'], { id, ts: Date.now() });
    },
    setNotice(d) { return mutate(['notice'], normNotice({ id: Date.now().toString(36) + Math.random().toString(36).slice(2, 5), kind: d.kind, title: d.title, text: d.text, ts: Date.now() })); },
    clearNotice() { return mutate(['notice'], undefined); },
    setSection(id, active) { return mutate(['settings', id], { active: !!active }); },
    questions: effective, adminList, original,
    saveQuestion(id, d) {
      d = keepImg(id, d || {});
      const baseQ = original(id);
      const kind = d.kind || (baseQ ? kindOf(baseQ) : 'mcq');
      const oiVal = kind === 'mcq' ? (d.oi !== undefined ? d.oi : (baseQ ? baseQ.oi : undefined)) : undefined;
      const rec = cleanRec(Object.assign({}, d, { kind, o: kind === 'dc' ? [] : d.o, a: kind === 'dc' ? -1 : d.a, answer: kind === 'dc' ? (d.answer || '') : undefined, oi: oiVal }));
      if (kind === 'dc') delete rec.oi; else if (oiVal === undefined) delete rec.oi;
      return mutate(['overrides', id], rec);
    },
    resetQuestion(id) { return mutate(['overrides', id], undefined); },
    setHidden(id, v) { return mutate(['hidden', id], v ? true : undefined); },
    newCustomId() { return 'c' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); },
    saveCustom(tid, id, d) { d = d || {}; return mutate(['custom', tid, id], cleanRec(d, true)); },
    deleteCustom(tid, id) { return mutate(['custom', tid, id], undefined); },
    counts() { let edited = Object.keys(st.overrides).length, hidden = Object.keys(st.hidden).length, custom = 0; for (const m of Object.values(st.custom)) custom += Object.keys(m).length; return { edited, hidden, custom }; },
    exportJSON() { return JSON.stringify(st, null, 1); },
    async importJSON(raw) { const n = normalize(raw); n.restart = st.restart; st = n; emit(); if (!REMOTE || !rootRef) { saveLocal(); return; } try { await rootRef.set(n); } catch (e) { status = 'error'; emit(); throw new Error('Firebase-ə backup yazmaq alınmadı.'); } },
    async resetAll() { st = blank(); emit(); if (!REMOTE || !rootRef) { saveLocal(); return; } try { await rootRef.remove(); } catch (e) { status = 'error'; emit(); throw new Error('Firebase məlumatlarını silmək alınmadı.'); } },
    /* Bir neçə qeydi tək əməliyyatla yazır: [[['overrides', id], rec], ...] */
    async saveMany(list) {
      const up = {};
      for (const [path, v] of list) { const rec = cleanRec(path[0] === 'overrides' ? keepImg(path[1], v) : v, path[0] === 'custom'); up[path.join('/')] = rec; }
      if (REMOTE && rootRef) {
        try { await rootRef.update(up); } catch (e) { throw new Error('Firebase-ə yazmaq alınmadı. Realtime Database qaydalarını yoxlayın.'); }
      }
      for (const [path] of list) setPath(path, up[path.join('/')]);
      emit(); if (!REMOTE || !rootRef) saveLocal();
    },
    ready: null
  };
  if (REMOTE && rootRef) {
    api.ready = new Promise(resolve => {
      let first = true;
      const done = () => { synced = true; if (first) { first = false; resolve(); } };
      /* Şəbəkə yoxdursa sayt 10 saniyədən sonra yenə də açılsın (server cavabı gəlsə dərhal üzərinə yazılır) */
      setTimeout(() => { if (!synced) { done(); emit(); } }, 10000);
      rootRef.on('value', snap => { st = normalize(snap.val()); status = 'online'; done(); emit(); }, error => { status = 'error'; console.error('Firebase Realtime Database:', error); done(); emit(); });
    });
  } else {
    loadLocal(); api.ready = Promise.resolve();
    window.addEventListener('storage', e => { if (e.key === KEY) { loadLocal(); emit(); } });
  }
  window.Store = api;
})();
