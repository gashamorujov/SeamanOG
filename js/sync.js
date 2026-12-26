/* Sual şəkilləri (ayrıca Firebase yolu, lazım olanda yüklənir) və "Restart All" siqnalı */
(function () {
  'use strict';
  const cfg = window.APP_CONFIG || {}, PATH = cfg.imagePath || 'exam_images', cache = {};
  const OK = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/;
  const ref = id => firebase.database().ref(PATH + '/' + id);
  const get = id => cache[id] || (cache[id] = (Store.remote ? ref(id).once('value').then(s => s.val()) : Promise.resolve(localStorage.getItem(PATH + id)))
    .then(v => { if (!OK.test(v || '')) throw new Error('Şəkil tapılmadı'); return v; }).catch(e => { delete cache[id]; throw e; }));
  async function put(data, id) {
    if (!OK.test(data)) throw new Error('Şəkil formatı yanlışdır.');
    id = id || Store.newCustomId();
    try { if (Store.remote) await ref(id).set(data); else localStorage.setItem(PATH + id, data); }
    catch (e) { throw new Error('Şəkil yazılmadı. Firebase Rules-da "' + PATH + '" icazəsini əlavə edin (README).'); }
    cache[id] = Promise.resolve(data); return 'db:' + id;
  }
  async function compress(file) {
    if (!/^image\//.test(file.type) || file.size > 15e6) throw new Error('15 MB-a qədər şəkil faylı seçin.');
    const bmp = await createImageBitmap(file).catch(() => { throw new Error('Bu şəkil formatı oxunmadı.'); });
    for (let max = 1280, q = .85; max > 300; max *= .8, q -= .05) {
      const k = Math.min(1, max / Math.max(bmp.width, bmp.height)), c = document.createElement('canvas');
      c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
      const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(bmp, 0, 0, c.width, c.height);
      const out = c.toDataURL('image/jpeg', q); if (out.length < 320000) return out;
    }
    throw new Error('Şəkli kiçiltmək alınmadı.');
  }
  /* src="db:ID" olan hər <img> avtomatik doldurulur */
  const fill = img => { const s = img.getAttribute('src') || ''; if (s.startsWith('db:')) get(s.slice(3)).then(v => { if (img.getAttribute('src') === s) img.src = v; }).catch(() => { img.alt = 'Şəkil yüklənmədi'; }); };
  new MutationObserver(list => list.forEach(m => m.addedNodes.forEach(n => {
    if (n.nodeType !== 1) return;
    if (n.tagName === 'IMG') fill(n); else n.querySelectorAll('img[src^="db:"]').forEach(fill);
  }))).observe(document.documentElement, { childList: true, subtree: true });
  window.Media = { get, put, compress };

  const KEY = 'seamanog_restart';
  let base;
  function check() {
    if (!Store.confirmed) return;
    const id = (Store.state.restart && Store.state.restart.id) || '';
    if (base === undefined) { base = id; return; }
    if (!id || id === base) return;
    base = id;
    try { if (sessionStorage.getItem(KEY) === id) return; sessionStorage.setItem(KEY, id); } catch (e) {}
    const box = document.createElement('div'); box.className = 'rs-over'; box.setAttribute('role', 'status'); box.textContent = 'Sistem yenilənir…'; document.body.appendChild(box);
    setTimeout(() => { const u = new URL(location.href); u.searchParams.set('r', id); location.replace(u.href); }, 700 + Math.random() * 1500);
  }
  Store.subscribe(check); Store.ready.then(check);
})();
