/* Full-screen camera scanner sheet. Uses the native BarcodeDetector where present and a vendored
   ZXing build everywhere else (iOS Safari). EAN/UPC, Code 128 (GS1-128), DataMatrix, QR, plus a manual entry fallback. */
(function (root) {
'use strict';
var libP = null;
function loadLib() {
  if (root.ZXing) return Promise.resolve(root.ZXing);
  if (libP) return libP;
  libP = new Promise(function (res, rej) {
    var s = document.createElement('script');
    s.src = 'zxing-library.min.js';
    s.onload = function () { root.ZXing ? res(root.ZXing) : rej(new Error('zxing missing')); };
    s.onerror = function () { libP = null; rej(new Error('zxing failed to load')); };
    document.head.appendChild(s);
  });
  return libP;
}
var zxReader = null;
function zxing() {
  var Z = root.ZXing; if (!Z) return null;
  if (!zxReader) {
    var hints = new Map(), F = Z.BarcodeFormat;
    hints.set(Z.DecodeHintType.POSSIBLE_FORMATS, [F.EAN_13, F.EAN_8, F.UPC_A, F.UPC_E, F.CODE_128, F.CODE_39, F.ITF, F.DATA_MATRIX, F.QR_CODE, F.RSS_14, F.RSS_EXPANDED]);
    hints.set(Z.DecodeHintType.TRY_HARDER, true);
    zxReader = new Z.MultiFormatReader(); zxReader.setHints(hints);
  }
  return zxReader;
}
/* decode a canvas with ZXing; returns {text, format} or null */
function decodeCanvas(cv) {
  var Z = root.ZXing, r = zxing(); if (!r) return null;
  try {
    var src = new Z.HTMLCanvasElementLuminanceSource(cv);
    var bmp = new Z.BinaryBitmap(new Z.HybridBinarizer(src));
    var res = r.decode(bmp);
    return { text: res.getText(), format: String(Z.BarcodeFormat[res.getBarcodeFormat()] || '') };
  } catch (e) { try { r.reset && r.reset(); } catch (e2) { } return null; }
}
async function decodeImageUrl(url) {
  await loadLib();
  var img = await new Promise(function (res, rej) { var i = new Image(); i.onload = function () { res(i); }; i.onerror = rej; i.src = url; });
  var cv = document.createElement('canvas'), sc = Math.min(1, 1400 / Math.max(img.naturalWidth, img.naturalHeight));
  cv.width = Math.round(img.naturalWidth * sc); cv.height = Math.round(img.naturalHeight * sc);
  var cx = cv.getContext('2d'); cx.fillStyle = '#fff'; cx.fillRect(0, 0, cv.width, cv.height); cx.drawImage(img, 0, 0, cv.width, cv.height);
  return decodeCanvas(cv);
}

var actx = null;
function beep() {
  try { if (navigator.vibrate) navigator.vibrate(60); } catch (e) { }
  try {
    var AC = root.AudioContext || root.webkitAudioContext; if (!AC) return;
    actx = actx || new AC(); if (actx.state === 'suspended') actx.resume();
    var o = actx.createOscillator(), g = actx.createGain();
    o.type = 'sine'; o.frequency.value = 1040; g.gain.value = 0.12;
    o.connect(g); g.connect(actx.destination); o.start(); o.stop(actx.currentTime + 0.09);
  } catch (e) { }
}
function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
var ICX = '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';
var ICT = '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M13 3L5.5 13.5H11L10 21l8.5-11.500H13z"/></svg>';

var current = null;
/* opts: {title, hint, continuous, onCode(raw)->Promise<{text,kind}|void>}  -> Promise<string|null> (last code) */
function open(opts) {
  opts = opts || {};
  if (current) current.close(null);
  return new Promise(function (resolve) {
    var host = document.getElementById('scanner');
    var prevFocus = document.activeElement;
    host.innerHTML = '<div class="scan" role="dialog" aria-modal="true" aria-label="' + esc(opts.title || 'Scan barcode') + '">' +
      '<div class="scan-top"><button type="button" class="ib" data-sc="close" aria-label="Close scanner">' + ICX + '</button><div class="scan-title">' + esc(opts.title || 'Scan barcode') + '</div><button type="button" class="ib" data-sc="torch" aria-label="Torch" aria-pressed="false" hidden>' + ICT + '</button></div>' +
      '<div class="scan-view"><video playsinline muted autoplay></video><div class="scan-frame"><i></i></div><div class="scan-msg" id="scan-msg" aria-live="polite">Starting camera…</div></div>' +
      '<div class="scan-bottom"><div class="scan-last" id="scan-last" aria-live="polite" hidden></div>' +
      '<form class="scan-manual" id="scan-form"><input type="text" id="scan-in" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="Or type / paste a code" aria-label="Barcode text"><button type="submit" class="btn pri">Use</button></form>' +
      (opts.continuous ? '<button type="button" class="btn big" data-sc="close">Done</button>' : '') + '</div></div>';
    var root_ = host.firstChild, video = root_.querySelector('video'), msg = root_.querySelector('#scan-msg'), last = root_.querySelector('#scan-last'),
      torchBtn = root_.querySelector('[data-sc=torch]'), inp = root_.querySelector('#scan-in');
    var stream = null, track = null, stopped = false, busy = false, lastCode = null, lastAt = 0, timer = null, bd = null, cv = document.createElement('canvas'), tick = 0;
    function setMsg(t) { msg.textContent = t || ''; msg.hidden = !t; }
    function finish(v) {
      if (stopped) return; stopped = true; current = null;
      clearTimeout(timer); document.removeEventListener('keydown', onKey, true); document.removeEventListener('visibilitychange', onVis);
      try { stream && stream.getTracks().forEach(function (t) { t.stop(); }); } catch (e) { }
      host.innerHTML = ''; document.body.style.overflow = '';
      try { prevFocus && prevFocus.focus && prevFocus.focus(); } catch (e) { }
      resolve(v);
    }
    current = { close: finish };
    function onKey(e) { if (e.key === 'Escape') { e.stopPropagation(); finish(lastCode); } }
    function onVis() { if (document.hidden) { if (video) video.pause(); } else { try { video.play(); } catch (e) { } } }
    document.addEventListener('keydown', onKey, true); document.addEventListener('visibilitychange', onVis);
    document.body.style.overflow = 'hidden';

    async function handle(raw, fromManual) {
      raw = String(raw || '').trim(); if (!raw || busy) return;
      var now = Date.now();
      if (!fromManual && raw === lastCode && now - lastAt < 2500) { lastAt = now; return; }
      lastCode = raw; lastAt = now; beep();
      if (!opts.continuous) { finish(raw); return; }
      busy = true; setMsg('');
      var r = null;
      try { r = opts.onCode ? await opts.onCode(raw) : null; } catch (e) { r = { text: 'Error: ' + (e && e.message || e), kind: 'bad' }; }
      if (stopped) return;
      last.hidden = false; last.className = 'scan-last ' + ((r && r.kind) || 'ok'); last.textContent = (r && r.text) || ('Read ' + raw);
      lastAt = Date.now(); busy = false;
      if (fromManual) { inp.value = ''; }
    }
    root_.addEventListener('click', function (e) {
      var b = e.target.closest('[data-sc]'); if (!b) return;
      var a = b.getAttribute('data-sc');
      if (a === 'close') finish(lastCode);
      else if (a === 'torch' && track) {
        var on = b.getAttribute('aria-pressed') !== 'true';
        track.applyConstraints({ advanced: [{ torch: on }] }).then(function () { b.setAttribute('aria-pressed', String(on)); b.classList.toggle('on', on); }).catch(function () { b.hidden = true; });
      }
    });
    root_.querySelector('#scan-form').addEventListener('submit', function (e) { e.preventDefault(); handle(inp.value, true); });

    /* camera + decode loop */
    (async function start() {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { setMsg('Camera not available here. Type the code instead.'); return; }
      try {
        if ('BarcodeDetector' in root) {
          try {
            var sup = await root.BarcodeDetector.getSupportedFormats();
            var want = ['ean_13', 'ean_8', 'upc_a', 'upc_e', 'code_128', 'code_39', 'itf', 'data_matrix', 'qr_code'].filter(function (f) { return sup.indexOf(f) >= 0; });
            if (want.length) bd = new root.BarcodeDetector({ formats: want });
          } catch (e) { bd = null; }
        }
        loadLib().catch(function () { });
        stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } } });
        if (stopped) { stream.getTracks().forEach(function (t) { t.stop(); }); return; }
        video.srcObject = stream; track = stream.getVideoTracks()[0];
        try { var caps = track.getCapabilities && track.getCapabilities(); if (caps && caps.torch) torchBtn.hidden = false; } catch (e) { }
        await video.play().catch(function () { });
        setMsg('Point the camera at a barcode or QR code');
        loop();
      } catch (e) {
        setMsg(e && e.name === 'NotAllowedError' ? 'Camera permission was denied. Type the code instead.' : 'Camera not available. Type the code instead.');
      }
    })();
    function loop() {
      if (stopped) return;
      timer = setTimeout(async function () {
        if (stopped) return;
        if (!busy && !document.hidden && video.readyState >= 2 && video.videoWidth) {
          try {
            var found = null;
            if (bd) { try { var r = await bd.detect(video); if (r && r.length) found = r[0].rawValue; } catch (e) { } }
            if (!found && root.ZXing) {
              var sc = Math.min(1, 960 / video.videoWidth);
              cv.width = Math.round(video.videoWidth * sc); cv.height = Math.round(video.videoHeight * sc);
              cv.getContext('2d', { willReadFrequently: true }).drawImage(video, 0, 0, cv.width, cv.height);
              var d = decodeCanvas(cv); if (d) found = d.text;
            }
            if (found) await handle(found, false);
          } catch (e) { }
        }
        tick++; loop();
      }, 140);
    }
  });
}

root.Scanner = { open: open, beep: beep, loadLib: loadLib, decodeCanvas: decodeCanvas, decodeImageUrl: decodeImageUrl, isOpen: function () { return !!current; } };
})(typeof window !== 'undefined' ? window : globalThis);
