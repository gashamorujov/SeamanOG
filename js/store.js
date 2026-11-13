/* Verilənlər qatı: admin dəyişiklikləri (override), bölmə statusları, gizlədilmiş və əlavə sualları saxlayır.
   Firebase Realtime Database (REST + canlı axın) və ya yerli brauzer yaddaşı ilə işləyir. */
(function () {
  'use strict';
  const cfg = window.APP_CONFIG || {};
  const KEY = 'exam_admin_v1';
  const REMOTE = !!(cfg.databaseURL && /^https:\/\//.test(cfg.databaseURL));
  const BASE = REMOTE ? cfg.databaseURL.replace(/\/+$/, '') + '/' + (cfg.path || 'exam_admin') : null;
  const CATS = (window.EXAM && window.EXAM.categories) || [];
  let st = blank();
  let status = REMOTE ? 'connecting' : 'local';
  const subs = new Set();

  function blank() { return { settings: {}, overrides: {}, hidden: {}, custom: {} }; }
  const arr = v => Array.isArray(v) ? v : (v && typeof v === 'object' ? Object.keys(v).sort((a, b) => a - b).map(k => v[k]) : []);

  function normalize(raw) {
    raw = raw || {};
    const o = blank();
    for (const [k, v] of Object.entries(raw.settings || {})) if (v && typeof v === 'object') o.settings[k] = { active: v.active !== false };
    for (const [id, v] of Object.entries(raw.overrides || {})) {
      if (v && typeof v.q === 'string') o.overrides[id] = { q: v.q, o: arr(v.o).map(String), a: Number(v.a), ts: v.ts || 0 };
    }
    for (const [id, v] of Object.entries(raw.hidden || {})) if (v) o.hidden[id] = true;
    for (const [tid, m] of Object.entries(raw.custom || {})) {
      o.custom[tid] = {};
      for (const [id, v] of Object.entries(m || {})) {
        if (v && typeof v.q === 'string') o.custom[tid][id] = { q: v.q, o: arr(v.o).map(String), a: Number(v.a), hidden: !!v.hidden, ts: v.ts || 0 };
      }
    }
    return o;
  }

  function emit() { subs.forEach(fn => { try { fn(st); } catch (e) { console.error(e); } }); }
  function saveLocal() { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) { } }

  function loadLocal() {
    try { st = normalize(JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) { st = blank(); }
  }

  async function fetchRemote() {
    const r = await fetch(BASE + '.json', { cache: 'no-store' });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    st = normalize(await r.json());
    status = 'online';
    emit();
  }

  let rt = null;
  function refetchSoon() { clearTimeout(rt); rt = setTimeout(() => fetchRemote().catch(() => { status = 'error'; emit(); }), 120); }

  function openStream() {
    if (!window.EventSource) { setInterval(refetchSoon, 8000); return; }
    const es = new EventSource(BASE + '.json');
    es.addEventListener('put', refetchSoon);
    es.addEventListener('patch', refetchSoon);
    es.onerror = () => { status = 'error'; emit(); };
    es.onopen = () => { status = 'online'; emit(); };
    document.addEventListener('visibilitychange', () => { if (!document.hidden) refetchSoon(); });
  }

  function setPath(path, value) {
    let o = st;
    for (let i = 0; i < path.length - 1; i++) { o[path[i]] = o[path[i]] || {}; o = o[path[i]]; }
    const last = path[path.length - 1];
    if (value === undefined) delete o[last]; else o[last] = value;
  }

  async function mutate(path, value) {
    setPath(path, value);
    if (path[0] === 'custom' && path.length === 2 && value === undefined) { /* tək sual silinməsi */ }
    emit();
    if (!REMOTE) { saveLocal(); return; }
    const url = BASE + '/' + path.map(encodeURIComponent).join('/') + '.json';
    try {
      const r = await fetch(url, value === undefined ? { method: 'DELETE' } : { method: 'PUT', body: JSON.stringify(value) });
      if (!r.ok) throw new Error('HTTP ' + r.status);
    } catch (e) {
      status = 'error'; emit(); refetchSoon();
      throw new Error('Serverə yazmaq alınmadı. Firebase qaydalarını və URL-i yoxlayın.');
    }
  }

  function effective(topic) {
    const out = [];
    for (const q of topic.questions) {
      if (st.hidden[q.id]) continue;
      const ov = st.overrides[q.id];
      out.push(ov ? { id: q.id, q: ov.q, o: ov.o, a: ov.a, img: q.img || [] } : q);
    }
    const cu = st.custom[topic.id] || {};
    for (const id of Object.keys(cu)) {
      const c = cu[id];
      if (!c.hidden) out.push({ id, q: c.q, o: c.o, a: c.a, img: [] });
    }
    return out;
  }

  function adminList(topic) {
    const out = [];
    for (const q of topic.questions) {
      const ov = st.overrides[q.id];
      out.push({ id: q.id, topicId: topic.id, q: ov ? ov.q : q.q, o: ov ? ov.o : q.o, a: ov ? ov.a : q.a, img: q.img || [], edited: !!ov, hidden: !!st.hidden[q.id], custom: false });
    }
    const cu = st.custom[topic.id] || {};
    for (const id of Object.keys(cu)) {
      const c = cu[id];
      out.push({ id, topicId: topic.id, q: c.q, o: c.o, a: c.a, img: [], edited: false, hidden: !!c.hidden, custom: true });
    }
    return out;
  }

  function original(id) {
    for (const c of CATS) for (const t of c.topics) for (const q of t.questions) if (q.id === id) return q;
    return null;
  }

  const api = {
    remote: REMOTE,
    get status() { return status; },
    get state() { return st; },
    subscribe(fn) { subs.add(fn); return () => subs.delete(fn); },
    sectionActive(id) { return !(st.settings[id] && st.settings[id].active === false); },
    setSection(id, active) { return mutate(['settings', id], { active: !!active }); },
    questions: effective,
    adminList,
    original,
    saveQuestion(id, d) { return mutate(['overrides', id], { q: d.q, o: d.o, a: d.a, ts: Date.now() }); },
    resetQuestion(id) { return mutate(['overrides', id], undefined); },
    setHidden(id, v) { return mutate(['hidden', id], v ? true : undefined); },
    newCustomId() { return 'c' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); },
    saveCustom(tid, id, d) { return mutate(['custom', tid, id], { q: d.q, o: d.o, a: d.a, hidden: !!d.hidden, ts: Date.now() }); },
    deleteCustom(tid, id) { return mutate(['custom', tid, id], undefined); },
    counts() {
      let edited = Object.keys(st.overrides).length, hidden = Object.keys(st.hidden).length, custom = 0;
      for (const m of Object.values(st.custom)) custom += Object.keys(m).length;
      return { edited, hidden, custom };
    },
    exportJSON() { return JSON.stringify(st, null, 1); },
    async importJSON(raw) {
      const n = normalize(raw);
      st = n; emit();
      if (!REMOTE) { saveLocal(); return; }
      const r = await fetch(BASE + '.json', { method: 'PUT', body: JSON.stringify(n) });
      if (!r.ok) throw new Error('Serverə yazmaq alınmadı.');
    },
    async resetAll() {
      st = blank(); emit();
      if (!REMOTE) { saveLocal(); return; }
      const r = await fetch(BASE + '.json', { method: 'DELETE' });
      if (!r.ok) throw new Error('Serverə yazmaq alınmadı.');
    },
    ready: null
  };

  if (REMOTE) {
    api.ready = fetchRemote().catch(() => { status = 'error'; emit(); }).then(openStream);
  } else {
    loadLocal();
    api.ready = Promise.resolve();
    window.addEventListener('storage', e => { if (e.key === KEY) { loadLocal(); emit(); } });
  }
  window.Store = api;
})();
