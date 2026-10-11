/* GS1 / barcode parsing. Pure functions, no DOM. Works in browser (window.GS1) and Node (module.exports). */
(function (root) {
'use strict';
var GS = '\x1d';
/* application identifiers we know the shape of: fixed length (n) or variable (max) */
var FIXED = { '00': 18, '01': 14, '02': 14, '03': 14, '11': 6, '12': 6, '13': 6, '15': 6, '16': 6, '17': 6, '20': 2, '31': 6, '32': 6, '33': 6, '34': 6, '35': 6, '36': 6, '41': 13 };
var VAR = { '10': 20, '21': 20, '22': 20, '30': 8, '37': 8, '240': 30, '241': 30, '242': 6, '243': 20, '250': 30, '251': 30, '253': 30, '254': 20, '255': 25, '400': 30, '401': 30, '402': 17, '403': 30, '420': 20, '421': 12, '423': 15, '710': 20, '711': 20, '712': 20, '713': 20, '714': 20, '7003': 10, '7004': 4, '8004': 30, '8006': 18, '8008': 12, '8010': 30, '8011': 12, '8012': 20, '8200': 70 };
for (var i = 90; i <= 99; i++) VAR[String(i)] = 30;

function aiInfo(s, pos) {
  var two = s.substr(pos, 2), three = s.substr(pos, 3), four = s.substr(pos, 4);
  if (FIXED[two] != null) return { ai: two, len: FIXED[two], fixed: true };
  var f4 = FIXED[four.slice(0, 2)] != null && /^3[1-6]/.test(four) ? { ai: four, len: 6, fixed: true } : null;
  if (f4) return f4;
  if (/^41\d$/.test(three)) return { ai: three, len: 13, fixed: true };
  if (VAR[two] != null) return { ai: two, max: VAR[two] };
  if (VAR[three] != null) return { ai: three, max: VAR[three] };
  if (VAR[four] != null) return { ai: four, max: VAR[four] };
  return null;
}
function stripSymbology(s) { return String(s || '').replace(/^\][A-Za-z][0-9A-Za-z]/, ''); }

function gtinCheckOk(g) {          // g: 8, 12, 13 or 14 digits
  if (!/^\d{8}$|^\d{12,14}$/.test(g)) return false;
  var d = g.split('').map(Number), chk = d.pop(), sum = 0;
  for (var i = d.length - 1, w = 3; i >= 0; i--, w = 4 - w) sum += d[i] * w;
  return (10 - sum % 10) % 10 === chk;
}
function pad14(d) { return ('00000000000000' + d).slice(-14); }

/* YYMMDD -> ISO date (DD=00 means end of month). */
function expiryISO(yymmdd) {
  if (!/^\d{6}$/.test(yymmdd)) return null;
  var yy = +yymmdd.slice(0, 2), mm = +yymmdd.slice(2, 4), dd = +yymmdd.slice(4, 6);
  if (mm < 1 || mm > 12) return null;
  var yyyy = 2000 + yy;
  if (dd === 0) dd = new Date(Date.UTC(yyyy, mm, 0)).getUTCDate();
  var dim = new Date(Date.UTC(yyyy, mm, 0)).getUTCDate();
  if (dd > dim) return null;
  return yyyy + '-' + ('0' + mm).slice(-2) + '-' + ('0' + dd).slice(-2);
}

/* parse parenthesised human readable form: (01)0931...(17)261231(10)LOT */
function parseParen(s) {
  var out = {}, re = /\((\d{2,4})\)([^(]*)/g, m, n = 0;
  while ((m = re.exec(s))) { out[m[1]] = m[2].replace(new RegExp(GS + '+$'), '').trim(); n++; }
  return n ? out : null;
}
/* parse element string (no brackets), FNC1/GS separated */
function parseElement(s) {
  var out = {}, pos = 0, n = 0;
  while (pos < s.length) {
    if (s[pos] === GS) { pos++; continue; }
    var info = aiInfo(s, pos);
    if (!info) return n && pos >= s.length ? out : null;
    pos += info.ai.length;
    var val;
    if (info.fixed) {
      val = s.substr(pos, info.len);
      if (val.length < info.len) return null;
      pos += info.len;
    } else {
      var end = s.indexOf(GS, pos);
      if (end < 0) end = s.length;
      if (end - pos > info.max) end = pos + info.max;   // no separator: take up to max (best effort)
      val = s.slice(pos, end); pos = end;
    }
    if (!val) return null;
    out[info.ai] = val; n++;
  }
  return n ? out : null;
}

/* main entry. Returns {raw, kind:'gs1'|'gtin'|'plain', key, gtin, expiry, lot, serial, ais, valid} */
function parse(input) {
  var raw = String(input == null ? '' : input);
  var s = stripSymbology(raw).replace(/[␝␀]/g, GS).replace(/<GS>/gi, GS).trim();
  var res = { raw: raw, kind: 'plain', key: '', gtin: '', expiry: '', lot: '', serial: '', ais: null, valid: false };
  if (!s) return res;
  var ais = null;
  if (s.charAt(0) === '(') ais = parseParen(s);
  else if (/^\d{2}/.test(s) && (s.indexOf(GS) >= 0 || (/^01\d{14}/.test(s) && s.length > 16) || /^(00\d{18}|02\d{14}.*)$/.test(s))) {
    // plain digits of GTIN-length (<=14) are NOT treated as element strings
    ais = parseElement(s);
  }
  if (ais) {
    res.kind = 'gs1'; res.ais = ais;
    var g = ais['01'] || ais['02'] || '';
    if (g) { res.gtin = g; res.valid = gtinCheckOk(g); }
    if (ais['17']) res.expiry = expiryISO(ais['17']) || '';
    if (ais['10']) res.lot = ais['10'];
    if (ais['21']) res.serial = ais['21'];
    res.key = g ? pad14(g) : (ais['00'] || s.replace(/\x1d/g, ''));
    return res;
  }
  if (/^\d{8}$|^\d{12,14}$/.test(s)) {
    res.kind = 'gtin'; res.gtin = pad14(s); res.valid = gtinCheckOk(s); res.key = res.gtin; return res;
  }
  res.key = s.toUpperCase().replace(/\s+/g, '');
  return res;
}
/* canonical key used to store/match item barcodes */
function key(input) { return parse(input).key; }

/* expiry status vs a reference date. returns {state:'ok'|'soon'|'expired'|'none', days:n} */
function expiryStatus(iso, now) {
  if (!iso) return { state: 'none', days: null };
  var d = new Date(iso + 'T23:59:59'), n = now ? new Date(now) : new Date();
  var days = Math.floor((d - n) / 86400000);
  if (d < n) return { state: 'expired', days: days };
  return { state: days <= 30 ? 'soon' : 'ok', days: days };
}

var GS1 = { parse: parse, key: key, expiryStatus: expiryStatus, expiryISO: expiryISO, gtinCheckOk: gtinCheckOk };
if (typeof module !== 'undefined' && module.exports) module.exports = GS1;
root.GS1 = GS1;
})(typeof window !== 'undefined' ? window : globalThis);
