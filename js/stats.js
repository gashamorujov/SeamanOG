/* SeamanOG — Ziyarət statistikası (Firebase Realtime Database).
   - Canlı iştirak (kim indi saytdadır): online/{sid}
   - Gündəlik sayğaclar: daily/{gün}
   - Gündəlik analiz arxivi: archive/{gün}  (keçmiş günlər avtomatik arxivlənir)
   - Sıfırlama jurnalı: meta/resets/{gün}
   Şəxsi məlumat yığılmır: ziyarətçi yalnız təsadüfi kodla (#A7K2) və cihaz/brauzer növü ilə tanınır.

   DƏQİQLİK QAYDALARI
   • Fənn sayğacı yalnız məşq/imtahan HƏQİQƏTƏN başlayanda (sual ekranı açılanda) artır —
     fənn kartına kliklə yox. “Yenidən başla” və “Səhvləri təkrar et” də ayrıca başlanğıc sayılır.
   • Hər fənn üçün məşq / imtahan / tamamlanan / unikal ziyarətçi / orta nəticə ayrıca saxlanılır.
   • Yazma xətası (məs. Firebase Rules) gizlədilmir: admin paneldə qırmızı xəbərdarlıq göstərilir.
   • Admin panel açıq olduqda sayma müvəqqəti dayanır; cihazı həmişəlik çıxarmaq yalnız admin
     paneldəki açıq düymə ilə olur (susmaqla deyil). */
(function () {
  'use strict';
  var cfg = window.APP_CONFIG || {};
  var ROOT = cfg.statsPath || 'exam_stats';
  var TZ_SHIFT = 4 * 3600 * 1000;          /* Bakı vaxtı (UTC+4) — gün sərhədi */
  var BEAT = 30000;                         /* ürək döyüntüsü */
  var ONLINE_TTL = 180000;                  /* bu müddətdən çox görünməyən "online" sayılmır */
  var EXCL_KEY = 'seamanog_stats_exclude';  /* cihazın açıq şəkildə çıxarılması */
  var LEGACY_OFF_KEY = 'seamanog_nostats';  /* köhnə versiyada admin açan cihaz susmaqla həmişəlik çıxarılırdı */
  var VID_KEY = 'seamanog_vid';
  var SID_KEY = 'seamanog_sid';

  var db = null, root = null, offset = 0, vid = '', sid = '', presence = null;
  var excluded = false, paused = false, started = false, beatTimer = null, lastBeat = 0, curPage = 'Ana səhifə';
  var health = { ok: 0, err: 0, lastErr: '', lastOkAt: 0 }, healthSubs = [];
  try { localStorage.removeItem(LEGACY_OFF_KEY); } catch (e) {}
  try { excluded = localStorage.getItem(EXCL_KEY) === '1'; } catch (e) {}

  var SV = window.firebase && firebase.database && firebase.database.ServerValue;
  var inc = function (n) { n = (n == null ? 1 : n); return SV ? SV.increment(n) : n; };   /* inc(0) = 0 (köhnə versiyada 1 olurdu) */
  var blocked = function () { return excluded || paused; };

  function rid(n) { var s = ''; while (s.length < n) s += Math.random().toString(36).slice(2); return s.slice(0, n); }
  function dayKey(ms) { return new Date((ms == null ? now() : ms) + TZ_SHIFT).toISOString().slice(0, 10); }
  function hourOf(ms) { return new Date((ms == null ? now() : ms) + TZ_SHIFT).getUTCHours(); }
  function now() { return Date.now() + offset; }
  function key(s) { return String(s).replace(/[.#$\[\]\/\s]+/g, '_').slice(0, 90) || '_'; }
  function ref(p) { return root.child(p); }

  function device() {
    var ua = navigator.userAgent || '';
    var type = /iPad|Tablet|PlayBook|Silk/i.test(ua) || (/Android/i.test(ua) && !/Mobile/i.test(ua)) ? 'tablet'
      : /Mobi|Android|iPhone|iPod/i.test(ua) ? 'mobile' : 'desktop';
    var os = /Windows/i.test(ua) ? 'Windows' : /Android/i.test(ua) ? 'Android' : /iPhone|iPad|iPod/i.test(ua) ? 'iOS'
      : /Mac OS X|Macintosh/i.test(ua) ? 'macOS' : /Linux/i.test(ua) ? 'Linux' : '';
    var br = /Edg\//i.test(ua) ? 'Edge' : /OPR\/|Opera/i.test(ua) ? 'Opera' : /SamsungBrowser/i.test(ua) ? 'Samsung Internet'
      : /Firefox|FxiOS/i.test(ua) ? 'Firefox' : /Chrome|CriOS/i.test(ua) ? 'Chrome' : /Safari/i.test(ua) ? 'Safari' : 'Brauzer';
    var label = (type === 'mobile' ? 'Telefon' : type === 'tablet' ? 'Planşet' : 'Kompüter') + ' · ' + br + (os ? ' (' + os + ')' : '');
    return { type: type, label: label };
  }

  /* ---------- yazma əməliyyatları ---------- */
  function emitHealth() { healthSubs.slice().forEach(function (fn) { try { fn(health); } catch (e) {} }); }
  function noteOk() { health.ok++; health.lastOkAt = Date.now(); if (health.lastErr) { health.lastErr = ''; emitHealth(); } }
  function noteErr(e) {
    health.err++; health.lastErr = (e && (e.code || e.message)) ? String(e.code || e.message) : 'naməlum xəta'; emitHealth();
  }
  function upd(paths) {
    if (!root || blocked()) return;
    try { root.update(paths).then(noteOk, noteErr); } catch (e) { noteErr(e); }
  }

  function announce() {
    if (!presence || blocked()) return;
    var dev = device();
    try {
      presence.onDisconnect().remove();
      presence.update({ v: vid.slice(0, 4).toUpperCase(), d: dev.label, page: curPage, seen: SV.TIMESTAMP });
      presence.child('since').transaction(function (c) { return c || SV.TIMESTAMP; });
    } catch (e) {}
  }

  function begin() {
    if (started || !root || blocked()) return;
    started = true;
    try { vid = localStorage.getItem(VID_KEY) || ''; if (!vid) { vid = rid(10); localStorage.setItem(VID_KEY, vid); } } catch (e) { vid = vid || rid(10); }
    var isNew = false;
    try { sid = sessionStorage.getItem(SID_KEY) || ''; if (!sid) { sid = rid(12); sessionStorage.setItem(SID_KEY, sid); isNew = true; } } catch (e) { sid = rid(12); isNew = true; }

    /* Yeni sessiya = saytın bir açılışı */
    if (isNew) {
      var d = dayKey(), dev = device(), p = {};
      p['daily/' + d + '/opens'] = inc();
      p['daily/' + d + '/visitors/' + key(vid)] = inc();
      p['daily/' + d + '/hours/' + hourOf()] = inc();
      p['daily/' + d + '/dev/' + dev.type] = inc();
      p['daily/' + d + '/tabs/exam'] = inc();
      upd(p);
      try { ref('meta/days/' + d).transaction(function (c) { return c || 1; }).catch(function () {}); } catch (e) {}
    }

    /* Canlı iştirak */
    presence = ref('online/' + key(sid));
    db.ref('.info/connected').on('value', function (s) { if (s.val() === true) announce(); });
    lastBeat = Date.now();
    beatTimer = setInterval(beat, BEAT);
    document.addEventListener('visibilitychange', function () { if (!document.hidden) beat(); });
    setTimeout(function () { finalizePending().catch(function () {}); }, 6000);
  }

  function beat() {
    if (blocked() || !presence) { lastBeat = Date.now(); return; }
    var t = Date.now(), dt = Math.min(60, Math.round((t - lastBeat) / 1000)); lastBeat = t;
    try { presence.update({ seen: SV.TIMESTAMP, page: curPage }); } catch (e) {}
    if (!document.hidden && dt > 0) { var p = {}; p['daily/' + dayKey() + '/secs'] = inc(dt); upd(p); }
  }

  function page(label) {
    curPage = label || curPage;
    if (!presence || blocked()) return;
    try { presence.update({ page: curPage, seen: SV.TIMESTAMP }); } catch (e) {}
  }

  function tab(name) {
    var p = {}; p['daily/' + dayKey() + '/tabs/' + key(name)] = inc(); upd(p);
    page(name === 'materials' ? 'Materiallar' : 'İmtahan bölməsi');
  }

  /* Məşq / imtahan HƏQİQƏTƏN başladı (sual ekranı açıldı). Hər çağırış = bir başlanğıc. */
  function start(catId, topicId, name, mode) {
    var d = dayKey(), k = key(topicId), m = mode === 'exam' ? 'exam' : 'practice', f = m === 'exam' ? 'e' : 'p', p = {};
    var base = 'daily/' + d + '/topics/' + k + '/';
    p[base + 'n'] = inc();
    p[base + f] = inc();
    p[base + 'nm'] = String(name).slice(0, 160);
    p[base + 'c'] = String(catId);
    if (vid) p[base + 'v/' + key(vid)] = true;
    p['daily/' + d + '/starts/' + m] = inc();
    upd(p);
  }

  /* Test tamamlandı (nəticə ekranı). Fənn məlumatı verilərsə fənn üzrə də yazılır. */
  function finish(mode, percent, catId, topicId, name) {
    var d = dayKey(), m = mode === 'exam' ? 'exam' : 'practice', f = m === 'exam' ? 'fe' : 'fp', p = {};
    var pc = Math.max(0, Math.min(100, Math.round(percent || 0)));
    p['daily/' + d + '/fin/' + m] = inc();
    p['daily/' + d + '/sc/' + m] = inc(pc);
    if (topicId) {
      var base = 'daily/' + d + '/topics/' + key(topicId) + '/';
      p[base + f] = inc();
      p[base + 'ss'] = inc(pc);
      p[base + 'nm'] = String(name || topicId).slice(0, 160);
      p[base + 'c'] = String(catId || '');
    }
    upd(p);
  }

  function material(name) {
    var d = dayKey(), k = key(name), p = {};
    p['daily/' + d + '/mats/' + k + '/n'] = inc();
    p['daily/' + d + '/mats/' + k + '/nm'] = String(name).slice(0, 160);
    upd(p);
  }

  /* Materiallar: "Aç" / "Yüklə" kliklərini say */
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('.mat a.btn'); if (!a) return;
    var t = a.closest('.mat').querySelector('.t'); if (t) material(t.textContent.trim());
  });

  /* ---------- sayma nəzarəti ---------- */
  /* Admin panel açıq olduqda sayma müvəqqəti dayanır (admin işlərinin statistikaya qarışmaması üçün). */
  function pause() {
    paused = true;
    try { if (presence) presence.remove(); } catch (e) {}
  }
  function resume() {
    paused = false;
    if (!started) { begin(); return; }
    lastBeat = Date.now(); announce();
  }
  /* Cihazı həmişəlik çıxar / geri qaytar — yalnız admin paneldəki açıq seçimlə. */
  function setExcluded(v) {
    excluded = !!v;
    try { if (excluded) localStorage.setItem(EXCL_KEY, '1'); else localStorage.removeItem(EXCL_KEY); } catch (e) {}
    if (excluded) { try { if (presence) presence.remove(); } catch (e) {} } else if (!paused) resume();
  }

  /* ---------- analiz ---------- */
  function num(v) { return typeof v === 'number' && isFinite(v) ? v : 0; }
  function summarize(raw, day) {
    raw = raw || {};
    var opens = num(raw.opens), secs = num(raw.secs);
    var s = {
      day: day || '', opens: opens, unique: Object.keys(raw.visitors || {}).length,
      secs: secs, avg: opens ? Math.round(secs / opens) : 0,
      starts: { practice: num((raw.starts || {}).practice), exam: num((raw.starts || {}).exam) },
      fin: { practice: num((raw.fin || {}).practice), exam: num((raw.fin || {}).exam) },
      score: { practice: 0, exam: 0 },
      tabs: { exam: num((raw.tabs || {}).exam), materials: num((raw.tabs || {}).materials) },
      dev: { mobile: num((raw.dev || {}).mobile), desktop: num((raw.dev || {}).desktop), tablet: num((raw.dev || {}).tablet) },
      hours: [], topics: [], mats: [], cats: {}
    };
    ['practice', 'exam'].forEach(function (m) {
      var n = s.fin[m]; s.score[m] = n ? Math.round(num((raw.sc || {})[m]) / n) : 0;
    });
    for (var h = 0; h < 24; h++) s.hours.push(num((raw.hours || {})[h]));
    Object.keys(raw.topics || {}).forEach(function (k) {
      var t = raw.topics[k] || {};
      var p = num(t.p), e = num(t.e), n = (p || e) ? p + e : num(t.n);   /* köhnə qeydlərdə yalnız "n" var */
      var fp = num(t.fp), fe = num(t.fe);
      if (!n && !fp && !fe) return;
      var fin = fp + fe;
      s.topics.push({
        k: k, nm: t.nm || k, c: t.c || '', n: n, p: p, e: e, fp: fp, fe: fe,
        u: t.v && typeof t.v === 'object' ? Object.keys(t.v).length : num(t.u),
        avg: fin ? Math.round(num(t.ss) / fin) : null
      });
    });
    s.topics.sort(function (a, b) { return b.n - a.n || (b.fp + b.fe) - (a.fp + a.fe) || String(a.nm).localeCompare(String(b.nm), 'az'); });
    s.topics = s.topics.slice(0, 150);
    s.topics.forEach(function (t) { if (t.c) s.cats[t.c] = (s.cats[t.c] || 0) + t.n; });
    Object.keys(raw.mats || {}).forEach(function (k) {
      var t = raw.mats[k] || {}; if (num(t.n)) s.mats.push({ nm: t.nm || k, n: num(t.n) });
    });
    s.mats.sort(function (a, b) { return b.n - a.n; }); s.mats = s.mats.slice(0, 30);
    return s;
  }

  /* Keçmiş günləri analiz edib arxivə yaz. Hər gün yalnız bir dəfə, istənilən ziyarətçi/admin tərəfindən. */
  async function finalizePending() {
    if (!root) return 0;
    var snap = await ref('meta/days').once('value'), days = snap.val() || {}, today = dayKey(), n = 0;
    var pend = Object.keys(days).filter(function (d) {
      var c = days[d]; return d < today && (c === 1 || (typeof c === 'number' && c > 10 && Date.now() - c > 300000));
    }).sort().slice(0, 31);
    for (var i = 0; i < pend.length; i++) {
      var d = pend[i];
      var res = await ref('meta/days/' + d).transaction(function (c) {
        return (c === 1 || (typeof c === 'number' && c > 10 && Date.now() - c > 300000)) ? Date.now() : undefined;
      });
      if (!res.committed) continue;
      try {
        var raw = (await ref('daily/' + d).once('value')).val();
        if (raw) {
          var sm = summarize(raw, d); sm.madeAt = Date.now();
          await ref('archive/' + d).set(sm);
          await ref('meta/arch/' + d).set({ o: sm.opens, u: sm.unique });
        }
        await ref('meta/days/' + d).set(2); n++;
      } catch (e) { try { await ref('meta/days/' + d).set(1); } catch (e2) {} throw e; }
    }
    return n;
  }

  /* ---------- günü sıfırla ---------- */
  /* Seçilmiş günün bütün statistikasını silir (sayğaclar, arxiv, qeydlər). Geri qaytarmaq olmur.
     Bu gün üçün canlı sayğaclar silinir və sıfırdan davam edir; keçmiş gün üçün arxiv də silinir. */
  async function resetDay(day) {
    if (!root) throw new Error('Firebase bağlantısı yoxdur.');
    day = day || dayKey();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) throw new Error('Gün formatı yanlışdır.');
    var p = {};
    p['daily/' + day] = null;
    p['archive/' + day] = null;
    p['meta/arch/' + day] = null;
    if (day < dayKey()) p['meta/days/' + day] = 2;     /* keçmiş gün yenidən arxivlənməsin */
    else p['meta/days/' + day] = 1;                    /* bu gün: sabah yenidən arxivlənə bilsin */
    p['meta/resets/' + day + '/at'] = SV ? SV.TIMESTAMP : Date.now();
    p['meta/resets/' + day + '/n'] = inc();
    try { await root.update(p); noteOk(); } catch (e) { noteErr(e); throw new Error('Sıfırlama alınmadı: Firebase Rules-da “' + ROOT + '” yolu üçün yazma icazəsi yoxdur.'); }
  }

  /* ---------- admin üçün oxuma ---------- */
  function watchOnline(cb, err) {
    if (!root) return function () {};
    var r = ref('online'), fn = r.on('value', function (s) {
      var v = s.val() || {}, t = now(), out = [];
      Object.keys(v).forEach(function (k) {
        var o = v[k] || {}; if (!o.seen || t - o.seen > ONLINE_TTL) return;
        out.push({ id: k, v: o.v || '----', d: o.d || '', page: o.page || '', since: o.since || o.seen, seen: o.seen });
      });
      out.sort(function (a, b) { return a.since - b.since; });
      cb(out, t);
    }, function (e) { if (err) err(e); });
    return function () { r.off('value', fn); };
  }
  function watchDay(day, cb, err) {
    if (!root) return function () {};
    var last = null, rs = null;
    var fire = function () { if (last) { last.reset = rs; cb(last); } };
    var r1 = ref('daily/' + day), r2 = ref('meta/resets/' + day);
    var f1 = r1.on('value', function (s) { last = summarize(s.val(), day); fire(); }, function (e) { if (err) err(e); });
    var f2 = r2.on('value', function (s) { var v = s.val(); rs = v && v.at ? { at: v.at, n: num(v.n) } : null; fire(); }, function () {});
    return function () { r1.off('value', f1); r2.off('value', f2); };
  }
  async function listArchive() {
    var v = (await ref('meta/arch').once('value')).val() || {};
    return Object.keys(v).sort().reverse().map(function (d) { return { day: d, opens: num(v[d].o), unique: num(v[d].u) }; });
  }
  function arr(v) { return Array.isArray(v) ? v : (v && typeof v === 'object' ? Object.keys(v).map(function (k) { return v[k]; }) : []); }
  /* Arxivdə artıq hazır analiz saxlanılır — yenidən hesablanmır, yalnız Firebase formatı düzəldilir */
  function fromArchive(v, day) {
    var e = summarize({}, day), o = {};
    Object.keys(e).forEach(function (k) { o[k] = v[k] != null ? v[k] : e[k]; });
    ['starts', 'fin', 'score', 'tabs', 'dev', 'cats'].forEach(function (k) { o[k] = Object.assign({}, e[k], v[k] || {}); });
    o.hours = e.hours.map(function (z, i) { return num(arr(v.hours)[i]); });
    o.topics = arr(v.topics); o.mats = arr(v.mats);
    return o;
  }
  async function getArchive(day) { var v = (await ref('archive/' + day).once('value')).val(); return v ? fromArchive(v, day) : null; }

  /* Bağlantı yoxlaması: yaz → oxu → sil. Rules problemini açıq göstərmək üçün. */
  async function selfTest() {
    if (!root) throw new Error('Firebase bağlantısı yoxdur.');
    var t = ref('meta/ping'), v = Date.now();
    try { await t.set(v); } catch (e) { noteErr(e); throw new Error('Yazma icazəsi yoxdur (' + (e.code || e.message) + ').'); }
    var got; try { got = (await t.once('value')).val(); } catch (e) { throw new Error('Oxuma icazəsi yoxdur (' + (e.code || e.message) + ').'); }
    try { await t.remove(); } catch (e) {}
    if (got !== v) throw new Error('Yazılan dəyər oxunmadı.');
    noteOk(); return true;
  }

  /* ---------- başlanğıc ---------- */
  var REMOTE = !!(cfg.firebase && cfg.firebase.databaseURL && window.firebase && firebase.database);
  if (REMOTE) {
    try {
      var app = firebase.apps.length ? firebase.app() : firebase.initializeApp(cfg.firebase);
      db = app.database(); root = db.ref(ROOT);
      db.ref('.info/serverTimeOffset').on('value', function (s) { offset = s.val() || 0; });
    } catch (e) { root = null; }
  }
  var Stats = {
    get remote() { return !!root; },
    get excluded() { return excluded; },
    get paused() { return paused; },
    get health() { return health; },
    onHealth: function (fn) { healthSubs.push(fn); return function () { var i = healthSubs.indexOf(fn); if (i >= 0) healthSubs.splice(i, 1); }; },
    today: function () { return dayKey(); },
    serverNow: now,
    page: page, tab: tab, start: start, topic: start, finish: finish, material: material,
    pause: pause, resume: resume, setExcluded: setExcluded, disable: pause,
    summarize: summarize, finalizePending: finalizePending, resetDay: resetDay, selfTest: selfTest,
    watchOnline: watchOnline, watchDay: watchDay, listArchive: listArchive, getArchive: getArchive,
    /* Canlı ekran modulu üçün: sessiya açarı və bazaya çıxış */
    sessionKey: function () { return sid ? key(sid) : ''; },
    liveRef: function (p) { return root ? ref('live/' + p) : null; },
    get active() { return started && !blocked() && !!presence; }
  };
  window.Stats = Stats;
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', begin); else begin();
})();
