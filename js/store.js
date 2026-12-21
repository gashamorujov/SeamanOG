/* SeamanOG admin məlumatlarının Firebase Realtime Database qatı. */
(function () {
  'use strict';
  const cfg = window.APP_CONFIG || {};
  const KEY = 'exam_admin_v1';
  const CATS = (window.EXAM && window.EXAM.categories) || [];
  const firebaseCfg = cfg.firebase;
  const REMOTE = !!(firebaseCfg && firebaseCfg.databaseURL && window.firebase && firebase.database);
  const SOUND_PACKS = ['crystal', 'soft', 'digital', 'marine', 'arcade', 'aqua', 'harp', 'space'];
  let st = blank();
  let status = REMOTE ? 'connecting' : 'local';
  const subs = new Set();
  function normSound(s) {
    s = s || {}; const v = Number(s.vol);
    return { pack: SOUND_PACKS.includes(s.pack) ? s.pack : 'crystal', vol: isFinite(v) ? Math.max(0, Math.min(100, Math.round(v))) : 80, ui: s.ui !== false, answer: s.answer !== false, tick: s.tick !== false, vibe: s.vibe !== false };
  }
  function blank() { return { settings: {}, overrides: {}, hidden: {}, custom: {}, sound: normSound() }; }
  const arr = v => Array.isArray(v) ? v : (v && typeof v === 'object' ? Object.keys(v).sort((a, b) => a - b).map(k => v[k]) : []);
  function normalize(raw) {
    raw = raw || {};
    const o = blank();
    o.sound = normSound(raw.sound);
    for (const [k, v] of Object.entries(raw.settings || {})) if (v && typeof v === 'object') o.settings[k] = { active: v.active !== false };
    for (const [id, v] of Object.entries(raw.overrides || {})) if (v && typeof v.q === 'string') o.overrides[id] = { q: v.q, o: arr(v.o).map(String), a: Number(v.a), ts: v.ts || 0 };
    for (const [id, v] of Object.entries(raw.hidden || {})) if (v) o.hidden[id] = true;
    for (const [tid, m] of Object.entries(raw.custom || {})) {
      o.custom[tid] = {};
      for (const [id, v] of Object.entries(m || {})) if (v && typeof v.q === 'string') o.custom[tid][id] = { q: v.q, o: arr(v.o).map(String), a: Number(v.a), hidden: !!v.hidden, ts: v.ts || 0 };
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
      const ov = st.overrides[q.id];
      out.push(ov ? { id: q.id, q: ov.q, o: ov.o, a: ov.a, img: q.img || [] } : q);
    }
    const cu = st.custom[topic.id] || {};
    for (const id of Object.keys(cu)) { const c = cu[id]; if (!c.hidden) out.push({ id, q: c.q, o: c.o, a: c.a, img: [] }); }
    return out;
  }
  function adminList(topic) {
    const out = [];
    for (const q of topic.questions) {
      const ov = st.overrides[q.id];
      out.push({ id: q.id, topicId: topic.id, q: ov ? ov.q : q.q, o: ov ? ov.o : q.o, a: ov ? ov.a : q.a, img: q.img || [], edited: !!ov, hidden: !!st.hidden[q.id], custom: false });
    }
    const cu = st.custom[topic.id] || {};
    for (const id of Object.keys(cu)) { const c = cu[id]; out.push({ id, topicId: topic.id, q: c.q, o: c.o, a: c.a, img: [], edited: false, hidden: !!c.hidden, custom: true }); }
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
    sectionActive(id) { return !(st.settings[id] && st.settings[id].active === false); },
    setSection(id, active) { return mutate(['settings', id], { active: !!active }); },
    questions: effective, adminList, original,
    saveQuestion(id, d) { return mutate(['overrides', id], { q: d.q, o: d.o, a: d.a, ts: Date.now() }); },
    resetQuestion(id) { return mutate(['overrides', id], undefined); },
    setHidden(id, v) { return mutate(['hidden', id], v ? true : undefined); },
    newCustomId() { return 'c' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); },
    saveCustom(tid, id, d) { return mutate(['custom', tid, id], { q: d.q, o: d.o, a: d.a, hidden: !!d.hidden, ts: Date.now() }); },
    deleteCustom(tid, id) { return mutate(['custom', tid, id], undefined); },
    counts() { let edited = Object.keys(st.overrides).length, hidden = Object.keys(st.hidden).length, custom = 0; for (const m of Object.values(st.custom)) custom += Object.keys(m).length; return { edited, hidden, custom }; },
    exportJSON() { return JSON.stringify(st, null, 1); },
    async importJSON(raw) { const n = normalize(raw); st = n; emit(); if (!REMOTE || !rootRef) { saveLocal(); return; } try { await rootRef.set(n); } catch (e) { status = 'error'; emit(); throw new Error('Firebase-ə backup yazmaq alınmadı.'); } },
    async resetAll() { st = blank(); emit(); if (!REMOTE || !rootRef) { saveLocal(); return; } try { await rootRef.remove(); } catch (e) { status = 'error'; emit(); throw new Error('Firebase məlumatlarını silmək alınmadı.'); } },
    ready: null
  };
  if (REMOTE && rootRef) {
    api.ready = new Promise(resolve => {
      let first = true;
      rootRef.on('value', snap => { st = normalize(snap.val()); status = 'online'; emit(); if (first) { first = false; resolve(); } }, error => { status = 'error'; console.error('Firebase Realtime Database:', error); emit(); if (first) { first = false; resolve(); } });
    });
  } else {
    loadLocal(); api.ready = Promise.resolve();
    window.addEventListener('storage', e => { if (e.key === KEY) { loadLocal(); emit(); } });
  }
  window.Store = api;
})();
