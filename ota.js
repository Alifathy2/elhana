/*
 * EL HANA IPTV - ota.js  (محمّل الإقلاع الموثوق)
 * © 2026 ali fathy. All rights reserved.
 *
 * هذا الملف يوضع داخل حزمة التطبيق (ipk / wgt) ولا يتحدّث عن بُعد، لأنه "نقطة الثقة":
 *  1) يشغّل app.js المرفق مع الحزمة افتراضيًا.
 *  2) لو فيه تحديث مخزّن (elhana.ota) يتأكد من توقيعه الرقمي (ECDSA P-256 / SHA-256)
 *     بالمفتاح العام الموجود هنا، ولو سليم وأحدث من نسخة الحزمة يشغّله.
 *  3) لو التوقيع غلط، أو التحديث أقدم، أو التطبيق وقع في الإقلاع السابق (elhana.otaTry)،
 *     يمسح التحديث ويرجع للنسخة الأصلية.
 *
 * المفتاح العام يُكتب تلقائيًا بواسطة: node tools/keygen.js
 */
(function () {
  'use strict';

  var EH_PUB = 'BH/6rTO6GSw0NFXgOLXxube2L77Na3olgwylxIEgUl4eieyTve6BUKozE3VTzDvAeoOJ2NIhIs7YSkIIg4nEqs0=';   // base64 لنقطة P-256 غير المضغوطة (65 بايت)
  var K_OTA = 'elhana.ota', K_TRY = 'elhana.otaTry', K_BASE = 'elhana.otabase';
  var NAMES = ['app.js', 'index.html', 'style.css'];
  var VER_RE = /^\d+(\.\d+){1,3}$/;

  function ls(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function lsSet(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  function lsDel(k) { try { localStorage.removeItem(k); } catch (e) {} }
  function cmpVer(a, b) {
    var x = String(a).split('.'), y = String(b).split('.'), n = Math.max(x.length, y.length);
    for (var i = 0; i < n; i++) { var p = +x[i] || 0, q = +y[i] || 0; if (p !== q) return p > q ? 1 : -1; }
    return 0;
  }
  function discard() { lsDel(K_OTA); lsDel(K_TRY); lsDel(K_BASE); }

  /* ---------- التحقق من التوقيع ---------- */
  function utf8(s) {
    if (window.TextEncoder) return new TextEncoder().encode(s);
    var b = unescape(encodeURIComponent(s)), u = new Uint8Array(b.length);
    for (var i = 0; i < b.length; i++) u[i] = b.charCodeAt(i);
    return u;
  }
  function b64(s) { var r = atob(s), u = new Uint8Array(r.length); for (var i = 0; i < r.length; i++) u[i] = r.charCodeAt(i); return u; }
  function hex(buf) { var v = new Uint8Array(buf), h = ''; for (var i = 0; i < v.length; i++) h += (v[i] < 16 ? '0' : '') + v[i].toString(16); return h; }
  function verify(version, texts, sigB64) {
    return new Promise(function (resolve) {
      try {
        var subtle = window.crypto && window.crypto.subtle;
        if (!subtle || typeof sigB64 !== 'string' || !VER_RE.test(String(version))) { resolve(false); return; }
        var pub = b64(EH_PUB), sig = b64(sigB64);
        if (pub.length !== 65 || pub[0] !== 4 || sig.length !== 64) { resolve(false); return; }
        Promise.all(NAMES.map(function (n) {
          var t = String(texts[n] || '').replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
          return subtle.digest('SHA-256', utf8(t)).then(hex);
        })).then(function (hs) {
          var m = 'elhana-ota-v1\n' + version + '\n' + NAMES.map(function (n, i) { return n + ':' + hs[i]; }).join('\n');
          return subtle.importKey('raw', pub, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']).then(function (k) {
            return subtle.verify({ name: 'ECDSA', hash: { name: 'SHA-256' } }, k, sig, utf8(m));
          });
        }).then(function (ok) { resolve(ok === true); }, function () { resolve(false); });
      } catch (e) { resolve(false); }
    });
  }

  /* ---------- تشغيل ---------- */
  function startBundled() {
    var s = document.createElement('script');
    s.src = 'app.js';
    s.onerror = function () {
      var d = document.createElement('div');
      d.style.cssText = 'position:fixed;inset:0;background:#090e1c;color:#fff;font:32px sans-serif;display:flex;align-items:center;justify-content:center';
      d.textContent = 'El Hana IPTV: could not load app.js';
      document.body.appendChild(d);
    };
    document.body.appendChild(s);
  }

  function startOta(o) {
    try {
      var doc = new DOMParser().parseFromString(o.index, 'text/html');
      var sc = doc.querySelectorAll('script');
      for (var i = 0; i < sc.length; i++) sc[i].parentNode.removeChild(sc[i]);
      var de = doc.documentElement, ro = document.documentElement;
      if (de.getAttribute('lang')) ro.setAttribute('lang', de.getAttribute('lang'));
      if (de.getAttribute('dir')) ro.setAttribute('dir', de.getAttribute('dir'));
      document.body.innerHTML = doc.body.innerHTML;
      var st = document.createElement('style');
      st.textContent = o.css;
      document.head.appendChild(st);
      window.EH_VER = o.version;
      window.EH_OTA = true;
      var js = document.createElement('script');
      js.textContent = o.js;
      document.body.appendChild(js);
    } catch (e) {
      discard();
      window.EH_OTA = false;
      startBundled();
    }
  }

  function boot() {
    var meta = document.querySelector('meta[name="app-version"]');
    var bundled = (meta && meta.getAttribute('content')) || '0.0.0';
    window.EH_VER = bundled;
    window.EH_OTA = false;

    var raw = ls(K_OTA);
    if (!raw) { startBundled(); return; }

    // التطبيق وقع في المرة السابقة قبل ما يكمل الإقلاع (app.js بيمسح العلامة لما ينجح)
    if (ls(K_TRY)) { discard(); startBundled(); return; }

    var o = null;
    try { o = JSON.parse(raw); } catch (e) { o = null; }
    if (!o || typeof o !== 'object' || !VER_RE.test(String(o.version)) ||
        typeof o.index !== 'string' || typeof o.css !== 'string' || typeof o.js !== 'string' || typeof o.sig !== 'string' ||
        cmpVer(o.version, bundled) <= 0) {
      discard(); startBundled(); return;
    }

    var texts = { 'app.js': o.js, 'index.html': o.index, 'style.css': o.css };
    verify(o.version, texts, o.sig).then(function (ok) {
      if (!ok) { discard(); startBundled(); return; }
      lsSet(K_TRY, '1');
      startOta(o);
    });
  }

  boot();
})();
