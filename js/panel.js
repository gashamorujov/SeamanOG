/* İstifadəçi paneli: səs paketi, səs ayarları və tema */
(function () {
  'use strict';
  document.addEventListener('DOMContentLoaded', function () {
    var snd = document.getElementById('soundBtn'); if (!snd || !window.SFX) return;
    var btn = document.createElement('button');
    btn.type = 'button'; btn.className = 'snd-btn'; btn.title = 'İstifadəçi paneli'; btn.setAttribute('aria-label', btn.title);
    btn.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/></svg>';
    snd.parentNode.insertBefore(btn, snd);
    var dlg = document.createElement('dialog'); dlg.className = 'up'; dlg.setAttribute('aria-label', 'İstifadəçi paneli');
    document.body.appendChild(dlg);
    var SW = [['on', 'Səs'], ['ui', 'Menyu səsləri'], ['answer', 'Cavab səsləri'], ['tick', 'Taymer'], ['vibe', 'Vibrasiya']];
    function render() {
      var c = SFX.config, theme = document.documentElement.getAttribute('data-theme');
      dlg.innerHTML = '<header><h2>İstifadəçi paneli</h2><button type="button" class="btn sm" data-close>Bağla</button></header>' +
        '<h3>Səs mövzusu</h3><div class="up-packs">' + SFX.packs.map(function (p) {
          return '<button type="button" data-pack="' + p.id + '" aria-pressed="' + (p.id === c.pack) + '"><b>' + p.name + '</b><small>' + p.desc + '</small><span class="up-eq" aria-hidden="true"><i></i><i></i><i></i><i></i></span></button>';
        }).join('') + '</div><h3>Sınaq</h3><div class="up-row">' + SFX.events.map(function (e) {
          return '<button type="button" class="btn sm" data-ev="' + e.id + '">' + e.name + '</button>';
        }).join('') + '</div><h3>Ayarlar</h3><label class="up-line">Səs səviyyəsi<input type="range" min="0" max="100" value="' + c.vol + '"></label>' +
        SW.map(function (s) { return '<label class="up-line">' + s[1] + '<input type="checkbox" data-sw="' + s[0] + '"' + ((s[0] === 'on' ? SFX.enabled : c[s[0]]) ? ' checked' : '') + '></label>'; }).join('') +
        '<h3>Görünüş</h3><div class="up-row">' + [['day', 'Day'], ['night', 'Night'], ['blue', 'Blue']].map(function (t) {
          return '<button type="button" class="btn sm" data-th="' + t[0] + '" aria-pressed="' + (t[0] === theme) + '">' + t[1] + '</button>';
        }).join('') + '</div><button type="button" class="btn sm up-reset" data-reset>Standart səs ayarları</button>';
    }
    function redraw(sel) { var y = dlg.scrollTop; render(); dlg.scrollTop = y; var el = sel && dlg.querySelector(sel); if (el) el.focus({ preventScroll: true }); }
    btn.addEventListener('click', function () { render(); dlg.showModal(); });
    dlg.addEventListener('click', function (e) {
      if (e.target === dlg) return dlg.close();
      var el = e.target.closest('button'); if (!el) return;
      var d = el.dataset;
      if ('close' in d) dlg.close();
      else if (d.pack) {
        SFX.choose({ pack: d.pack }); redraw('[data-pack="' + d.pack + '"]');
        var card = dlg.querySelector('[data-pack="' + d.pack + '"]');
        card.classList.add('playing'); setTimeout(function () { card.classList.remove('playing'); }, 900);
        SFX.preview(d.pack, 'open');
      } else if (d.ev) SFX.preview(SFX.config.pack, d.ev);
      else if (d.th) { window.Theme.set(d.th); redraw('[data-th="' + d.th + '"]'); }
      else if ('reset' in d) { SFX.choose(null); redraw('[data-reset]'); }
    });
    dlg.addEventListener('change', function (e) {
      var t = e.target, o = {};
      if (t.type === 'range') { SFX.choose({ vol: +t.value }); SFX.preview(SFX.config.pack, 'select'); }
      else if (t.dataset.sw === 'on') SFX.setEnabled(t.checked);
      else if (t.dataset.sw) { o[t.dataset.sw] = t.checked; SFX.choose(o); }
    });
  });
})();
