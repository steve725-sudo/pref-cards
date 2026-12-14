/* Local, IndexedDB-backed store that mimics the claude.ai `db` / `assets` / `user` / `downloads`
   capabilities the app was written against. Everything is local-first; sync.js reads the outbox. */
(function (root) {
'use strict';

var DB_NAME = 'pc-store', DB_VER = 1;
var idb = null;
var all = new Map();          // key -> row {collection,id,data,deleted,ts}
var live = {};                // collection -> Map(id -> row) of non-deleted rows
var outbox = new Map();       // key -> {collection,id,updatedAt}
var meta = new Map();
var blobMeta = new Map();     // id -> {id,type,name,size,uploaded,deleted}
var listeners = [];           // {coll, kind, fn, prev, ...}
var dirtyColls = new Set();
var flushT = null;
var writeHooks = [];
var hookTimerOk = true;

var K = function (c, i) { return c + '\u0000' + i; };
function err(code, msg) { var e = new Error(msg || code); e.code = code; return e; }
function clone(o) { return o == null ? o : JSON.parse(JSON.stringify(o)); }
function eq(a, b) { return JSON.stringify(a) === JSON.stringify(b); }
function isObj(o) { return o && typeof o === 'object' && !Array.isArray(o); }

/* ---------- IndexedDB plumbing ---------- */
function openDb() {
  return new Promise(function (res, rej) {
    var rq = indexedDB.open(DB_NAME, DB_VER);
    rq.onupgradeneeded = function () {
      var d = rq.result;
      if (!d.objectStoreNames.contains('records')) d.createObjectStore('records', { keyPath: ['collection', 'id'] });
      if (!d.objectStoreNames.contains('meta')) d.createObjectStore('meta', { keyPath: 'key' });
      if (!d.objectStoreNames.contains('outbox')) d.createObjectStore('outbox', { keyPath: ['collection', 'id'] });
      if (!d.objectStoreNames.contains('blobs')) d.createObjectStore('blobs', { keyPath: 'id' });
    };
    rq.onsuccess = function () { res(rq.result); };
    rq.onerror = function () { rej(rq.error || err('unavailable', 'IndexedDB failed')); };
    rq.onblocked = function () { rej(err('unavailable', 'IndexedDB blocked')); };
  });
}
function getAllFrom(store) {
  return new Promise(function (res, rej) {
    var rq = idb.transaction(store, 'readonly').objectStore(store).getAll();
    rq.onsuccess = function () { res(rq.result || []); };
    rq.onerror = function () { rej(rq.error); };
  });
}
/* ops: [store, 'put'|'delete', valueOrKey] */
function run(ops) {
  return new Promise(function (res, rej) {
    if (!ops.length) { res(); return; }
    var names = {}; ops.forEach(function (o) { names[o[0]] = 1; });
    var tx = idb.transaction(Object.keys(names), 'readwrite');
    ops.forEach(function (o) { var s = tx.objectStore(o[0]); if (o[1] === 'put') s.put(o[2]); else s.delete(o[2]); });
    tx.oncomplete = function () { res(); };
    tx.onerror = function () { rej(tx.error || err('unavailable', 'write failed')); };
    tx.onabort = function () { rej(tx.error || err('unavailable', 'write aborted')); };
  });
}

/* ---------- in-memory mirrors ---------- */
function setRow(row) {
  var k = K(row.collection, row.id);
  all.set(k, row);
  var m = live[row.collection] || (live[row.collection] = new Map());
  if (row.deleted) m.delete(row.id); else m.set(row.id, row);
}
function dropRow(coll, id) {
  all.delete(K(coll, id));
  if (live[coll]) live[coll].delete(id);
}
function markDirty(coll) {
  dirtyColls.add(coll);
  if (!flushT) flushT = setTimeout(flush, 0);
}
function fireWrite() { writeHooks.forEach(function (f) { try { f(); } catch (e) { } }); }

/* ---------- snapshots ---------- */
function mkDoc(id, row) {
  var data = row && !row.deleted ? row.data : undefined;
  var pend = outbox.has(K(row ? row.collection : '', id));
  return { id: id, exists: !!data, data: function () { return data; }, metadata: { fromCache: false, hasPendingWrites: pend } };
}
function getPath(o, p) { return String(p).split('.').reduce(function (a, k) { return a == null ? a : a[k]; }, o); }
function cmp(a, b) { if (a === b) return 0; if (a == null) return -1; if (b == null) return 1; return a < b ? -1 : 1; }
function passes(d, w) {
  var v = getPath(d, w[0]), x = w[2];
  switch (w[1]) {
    case '==': return eq(v, x);
    case '!=': return !eq(v, x);
    case '<': return v != null && v < x;
    case '<=': return v != null && v <= x;
    case '>': return v != null && v > x;
    case '>=': return v != null && v >= x;
    case 'in': return Array.isArray(x) && x.some(function (y) { return eq(v, y); });
    case 'array-contains': return Array.isArray(v) && v.some(function (y) { return eq(y, x); });
  }
  return false;
}
function queryRows(q) {
  var m = live[q.coll] || new Map(), rows = [];
  m.forEach(function (row) {
    for (var i = 0; i < q.wheres.length; i++) if (!passes(row.data, q.wheres[i])) return;
    rows.push(row);
  });
  if (q.orders.length) rows.sort(function (a, b) {
    for (var i = 0; i < q.orders.length; i++) {
      var o = q.orders[i], c = cmp(getPath(a.data, o[0]), getPath(b.data, o[0]));
      if (c) return o[1] === 'desc' ? -c : c;
    }
    return cmp(a.id, b.id);
  }); else rows.sort(function (a, b) { return cmp(a.id, b.id); });
  if (q.lim != null) rows = rows.slice(0, q.lim);
  return rows;
}
function buildQuerySnap(q, prev) {
  var rows = queryRows(q), docs = rows.map(function (r) { return mkDoc(r.id, r); });
  var cur = new Map(); rows.forEach(function (r) { cur.set(r.id, r.data); });
  var changes = [], oldOrder = prev ? Array.from(prev.keys()) : [];
  docs.forEach(function (d, i) {
    if (!prev || !prev.has(d.id)) changes.push({ type: 'added', doc: d, oldIndex: -1, newIndex: i });
    else if (prev.get(d.id) !== cur.get(d.id)) changes.push({ type: 'modified', doc: d, oldIndex: oldOrder.indexOf(d.id), newIndex: i });
  });
  if (prev) prev.forEach(function (data, id) {
    if (!cur.has(id)) changes.push({ type: 'removed', doc: { id: id, exists: true, data: function () { return data; }, metadata: { fromCache: false, hasPendingWrites: false } }, oldIndex: oldOrder.indexOf(id), newIndex: -1 });
  });
  return { snap: { docs: docs, size: docs.length, empty: !docs.length, docChanges: function () { return changes; }, metadata: { fromCache: false, hasPendingWrites: outbox.size > 0 } }, cur: cur, changed: !prev || changes.length > 0 };
}
function deliver(l, first) {
  if (l.dead) return;
  try {
    if (l.kind === 'doc') {
      var row = all.get(K(l.coll, l.id)), data = row && !row.deleted ? row.data : undefined;
      if (!first && data === l.prevData) return;
      l.prevData = data;
      l.fn(mkDoc(l.id, row || { collection: l.coll }));
    } else {
      var r = buildQuerySnap(l.q, l.prev);
      if (!first && !r.changed) return;
      l.prev = r.cur; l.fn(r.snap);
    }
  } catch (e) { if (root.console) console.error(e); }
}
function flush() {
  flushT = null;
  var cs = Array.from(dirtyColls); dirtyColls.clear();
  listeners.slice().forEach(function (l) { if (cs.indexOf(l.coll) >= 0) deliver(l, false); });
}
function addListener(l, errFn) {
  l.errFn = errFn;
  listeners.push(l);
  var go = function () { deliver(l, true); };
  if (ready.done) setTimeout(go, 0); else ready.promise.then(go, function (e) { if (errFn) errFn(e); });
  return function () { l.dead = true; var i = listeners.indexOf(l); if (i >= 0) listeners.splice(i, 1); };
}

/* ---------- writes ---------- */
function checkData(d) { if (!isObj(d)) throw err('invalid_argument', 'document must be an object'); }
function stampData(d, keep) {
  var o = clone(d);
  if (!keep || typeof o.updatedAt !== 'number') o.updatedAt = Date.now();
  return o;
}
var lastTs = 0;
function nowTs() { var t = Date.now(); if (t <= lastTs) t = lastTs + 1; lastTs = t; return t; }

async function localWrite(coll, id, data) {          // data=null -> tombstone
  await ready.promise;
  var ts = nowTs(), row;
  if (data) { var o = stampData(data); o.updatedAt = ts; row = { collection: coll, id: id, data: o, deleted: false, ts: ts }; }
  else row = { collection: coll, id: id, data: null, deleted: true, ts: ts };
  var ob = { collection: coll, id: id, updatedAt: ts };
  await run([['records', 'put', row], ['outbox', 'put', ob]]);
  setRow(row); outbox.set(K(coll, id), ob); markDirty(coll); fireWrite();
}
/* many local writes in one transaction. items: [{coll,id,data|null}] */
async function localBatch(items) {
  await ready.promise;
  var ops = [], rows = [], obs = [];
  items.forEach(function (it) {
    var ts = nowTs(), row;
    if (it.data) { checkData(it.data); var o = clone(it.data); o.updatedAt = ts; row = { collection: it.coll, id: it.id, data: o, deleted: false, ts: ts }; }
    else row = { collection: it.coll, id: it.id, data: null, deleted: true, ts: ts };
    var ob = { collection: it.coll, id: it.id, updatedAt: ts };
    ops.push(['records', 'put', row], ['outbox', 'put', ob]); rows.push(row); obs.push(ob);
  });
  await run(ops);
  rows.forEach(setRow); obs.forEach(function (ob) { outbox.set(K(ob.collection, ob.id), ob); markDirty(ob.collection); });
  fireWrite();
}
/* apply rows pulled from the server. rows: [{collection,id,data|null,deleted,ts}] -> number applied */
async function applyRemote(rows) {
  await ready.promise;
  var ops = [], todo = [], n = 0;
  rows.forEach(function (r) {
    var k = K(r.collection, r.id), cur = all.get(k), ob = outbox.get(k);
    if (!r.deleted && cur && !cur.deleted && !ob && eq(cur.data, r.data)) return;       // identical, nothing to do
    if (r.deleted && !cur && !ob) return;
    if (ob && cur && cur.ts > r.ts) return;                                              // local is dirty and newer -> keep, will push
    if (r.deleted) { ops.push(['records', 'delete', [r.collection, r.id]]); }
    else ops.push(['records', 'put', { collection: r.collection, id: r.id, data: r.data, deleted: false, ts: r.ts }]);
    if (ob) ops.push(['outbox', 'delete', [r.collection, r.id]]);
    todo.push(r); n++;
  });
  await run(ops);
  todo.forEach(function (r) {
    if (r.deleted) dropRow(r.collection, r.id); else setRow({ collection: r.collection, id: r.id, data: r.data, deleted: false, ts: r.ts });
    outbox.delete(K(r.collection, r.id)); markDirty(r.collection);
  });
  return n;
}
/* after a successful push: clear outbox entries that have not changed since, purge pushed tombstones */
async function ackPushed(entries) {
  var ops = [], done = [];
  entries.forEach(function (e) {
    var k = K(e.collection, e.id), cur = outbox.get(k);
    if (!cur || cur.updatedAt !== e.updatedAt) return;
    ops.push(['outbox', 'delete', [e.collection, e.id]]);
    var row = all.get(k); if (row && row.deleted) ops.push(['records', 'delete', [e.collection, e.id]]);
    done.push(e);
  });
  await run(ops);
  done.forEach(function (e) {
    var k = K(e.collection, e.id); outbox.delete(k);
    var row = all.get(k); if (row && row.deleted) dropRow(e.collection, e.id);
  });
  if (done.length) Array.from(new Set(done.map(function (e) { return e.collection; }))).forEach(markDirty);
}
async function markAllDirty() {
  await ready.promise;
  var ops = [], obs = [];
  all.forEach(function (row) { var ob = { collection: row.collection, id: row.id, updatedAt: row.ts }; ops.push(['outbox', 'put', ob]); obs.push(ob); });
  await run(ops); obs.forEach(function (ob) { outbox.set(K(ob.collection, ob.id), ob); });
  var bs = [];
  blobMeta.forEach(function (b) { if (!b.deleted) { b.uploaded = false; bs.push(b); } });
  await persistBlobMeta(bs);
}

/* ---------- refs ---------- */
function splitPath(path, wantDoc) {
  var seg = String(path).split('/').filter(function (s) { return s !== ''; });
  if (!seg.length || (wantDoc ? seg.length % 2 : !(seg.length % 2))) throw new TypeError('Invalid ' + (wantDoc ? 'document' : 'collection') + ' path: ' + path);
  seg.forEach(function (s) { if (s === '.' || s === '..' || !/^[A-Za-z0-9_\-.~:@+]{1,200}$/.test(s)) throw new TypeError('Invalid path segment: ' + s); });
  return seg;
}
function mergeDeep(a, b) {
  var o = clone(a) || {};
  Object.keys(b).forEach(function (k) { o[k] = isObj(b[k]) && isObj(o[k]) ? mergeDeep(o[k], b[k]) : clone(b[k]); });
  return o;
}
function docRef(path) {
  var seg = splitPath(path, true), id = seg.pop(), coll = seg.join('/');
  return {
    id: id, path: coll + '/' + id,
    get: async function () { await ready.promise; var r = all.get(K(coll, id)); return mkDoc(id, r || { collection: coll }); },
    set: async function (d) { checkData(d); await localWrite(coll, id, d); },
    update: async function (d) {
      checkData(d); await ready.promise;
      var r = all.get(K(coll, id));
      if (!r || r.deleted) throw err('invalid_argument', 'document does not exist');
      await localWrite(coll, id, mergeDeep(r.data, d));
    },
    delete: async function () { await localWrite(coll, id, null); },
    collection: function (sub) { return collRef(coll + '/' + id + '/' + sub); },
    onSnapshot: function (next, errFn) { return addListener({ kind: 'doc', coll: coll, id: id, fn: next }, errFn); }
  };
}
function collRef(path, st) {
  var seg = splitPath(path, false), coll = seg.join('/');
  var q = st || { coll: coll, wheres: [], orders: [], lim: null };
  function derive(f) { var n = { coll: q.coll, wheres: q.wheres.slice(), orders: q.orders.slice(), lim: q.lim }; f(n); return collRef(coll, n); }
  return {
    id: seg[seg.length - 1], path: coll,
    doc: function (id) { return docRef(coll + '/' + id); },
    add: async function (d) { var id = Date.now().toString(36) + Math.random().toString(36).slice(2, 8); await docRef(coll + '/' + id).set(d); return docRef(coll + '/' + id); },
    where: function (f, op, v) { return derive(function (n) { n.wheres.push([f, op, v]); }); },
    orderBy: function (f, dir) { return derive(function (n) { n.orders.push([f, dir === 'desc' ? 'desc' : 'asc']); }); },
    limit: function (n_) { return derive(function (n) { n.lim = n_; }); },
    get: async function () { await ready.promise; return buildQuerySnap(q, null).snap; },
    onSnapshot: function (next, errFn) { return addListener({ kind: 'query', coll: coll, q: q, fn: next }, errFn); }
  };
}

/* ---------- meta ---------- */
async function setMeta(k, v) { await ready.promise; await run([['meta', 'put', { key: k, value: v }]]); meta.set(k, v); }
function getMeta(k, d) { return meta.has(k) ? meta.get(k) : d; }

/* ---------- blobs ---------- */
function persistBlobMeta(list) { return list.length ? ensureBlobRows(list) : Promise.resolve(); }
async function ensureBlobRows(list) {
  // rewrite rows keeping the stored Blob
  var rows = await Promise.all(list.map(getBlobRow));
  var ops = [];
  rows.forEach(function (r, i) { if (r) { Object.assign(r, { uploaded: list[i].uploaded, deleted: !!list[i].deleted }); ops.push(['blobs', 'put', r]); } });
  await run(ops);
}
function getBlobRow(b) {
  return new Promise(function (res, rej) {
    var rq = idb.transaction('blobs', 'readonly').objectStore('blobs').get(b.id);
    rq.onsuccess = function () { res(rq.result || null); }; rq.onerror = function () { rej(rq.error); };
  });
}
function newBlobId() {
  var a = new Uint8Array(16);
  (root.crypto || root.msCrypto).getRandomValues(a);
  return Array.prototype.map.call(a, function (x) { return ('0' + x.toString(16)).slice(-2); }).join('');
}
async function putBlob(blob, o) {
  await ready.promise; o = o || {};
  var id = o.id || newBlobId();
  var row = { id: id, blob: blob, type: o.type || blob.type || 'application/octet-stream', name: o.name || '', size: blob.size, uploaded: !!o.uploaded, deleted: false };
  await run([['blobs', 'put', row]]);
  blobMeta.set(id, { id: id, type: row.type, name: row.name, size: row.size, uploaded: row.uploaded, deleted: false });
  fireWrite();
  return id;
}
async function getBlob(id) { await ready.promise; var m = blobMeta.get(id); if (!m || m.deleted) return null; var r = await getBlobRow({ id: id }); return r && r.blob ? r : null; }
function hasBlob(id) { var m = blobMeta.get(id); return !!(m && !m.deleted); }
async function deleteBlob(id) {
  await ready.promise; var m = blobMeta.get(id); if (!m) return;
  if (!m.uploaded) { await run([['blobs', 'delete', id]]); blobMeta.delete(id); return; }
  await run([['blobs', 'put', { id: id, blob: null, type: m.type, name: m.name, size: 0, uploaded: true, deleted: true }]]);
  m.deleted = true; fireWrite();
}
async function blobDone(id, how) {            // how: 'uploaded' | 'purged'
  var m = blobMeta.get(id); if (!m) return;
  if (how === 'purged') { await run([['blobs', 'delete', id]]); blobMeta.delete(id); return; }
  var r = await getBlobRow({ id: id }); if (!r) return; r.uploaded = true; await run([['blobs', 'put', r]]); m.uploaded = true;
}
function blobList() { return Array.from(blobMeta.values()); }

/* ---------- init ---------- */
var ready = { done: false, promise: null };
ready.promise = (async function () {
  idb = await openDb();
  var recs = await getAllFrom('records'), obs = await getAllFrom('outbox'), ms = await getAllFrom('meta'), bs = await getAllFrom('blobs');
  recs.forEach(setRow);
  obs.forEach(function (o) { outbox.set(K(o.collection, o.id), o); });
  ms.forEach(function (m) { meta.set(m.key, m.value); });
  bs.forEach(function (b) { blobMeta.set(b.id, { id: b.id, type: b.type, name: b.name, size: b.size, uploaded: !!b.uploaded, deleted: !!b.deleted }); });
  if (!meta.get('localUserId')) { var u = 'local-' + newBlobId().slice(0, 16); await run([['meta', 'put', { key: 'localUserId', value: u }]]); meta.set('localUserId', u); }
  ready.done = true;
})();

var db = { doc: docRef, collection: collRef };

var Store = {
  ready: ready.promise, db: db,
  getMeta: getMeta, setMeta: setMeta,
  batch: localBatch, applyRemote: applyRemote, ackPushed: ackPushed, markAllDirty: markAllDirty,
  outboxList: function () { return Array.from(outbox.values()); },
  outboxSize: function () { return outbox.size; },
  getRow: function (c, i) { return all.get(K(c, i)) || null; },
  rowsOf: function (c) { return Array.from((live[c] || new Map()).values()); },
  onWrite: function (f) { writeHooks.push(f); },
  putBlob: putBlob, getBlob: getBlob, hasBlob: hasBlob, deleteBlob: deleteBlob, blobDone: blobDone, blobList: blobList,
  localUserId: function () { return getMeta('localUserId', 'local'); },
  /* test helper: wipe everything */
  _wipe: async function () {
    await ready.promise;
    var ops = [];
    all.forEach(function (r) { ops.push(['records', 'delete', [r.collection, r.id]]); });
    outbox.forEach(function (o) { ops.push(['outbox', 'delete', [o.collection, o.id]]); });
    blobMeta.forEach(function (b) { ops.push(['blobs', 'delete', b.id]); });
    await run(ops); all.clear(); Object.keys(live).forEach(function (k) { live[k].clear(); }); outbox.clear(); blobMeta.clear();
    Object.keys(live).forEach(markDirty);
  }
};

/* ---------- claude.use shim ---------- */
function readBytes(blob) {
  if (blob.arrayBuffer) return blob.arrayBuffer();
  return new Promise(function (res, rej) { var fr = new FileReader(); fr.onload = function () { res(fr.result); }; fr.onerror = function () { rej(fr.error || new Error('read failed')); }; fr.readAsArrayBuffer(blob); });
}
function isIOS() { return /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1); }
var assets = {
  upload: async function (blob, o) {
    o = o || {};
    if (!blob || typeof blob.size !== 'number') throw err('invalid_request', 'not a file');
    if (blob.size > 30 * 1024 * 1024) throw err('too_large', 'file too large');
    var type = o.type || blob.type || 'application/octet-stream', name = o.name || blob.name || '';
    /* Copy the bytes now. iOS Safari can keep a picked File in IndexedDB only as a pointer to a temporary
       file; once iOS clears that file the stored copy reads back empty and uploads as an empty body. */
    var buf;
    try { buf = await readBytes(blob); } catch (e) { throw err('unreadable', 'file could not be read'); }
    if (!buf || !buf.byteLength) throw err('unreadable', 'file is empty');
    var copy = new Blob([buf], { type: type });
    var id = await putBlob(copy, { type: type, name: name });
    return { id: id, url: '', sizeBytes: copy.size, contentType: type };
  },
  delete: async function (id) { await deleteBlob(id); return { deleted: true }; },
  list: async function () { return { assets: blobList().map(function (b) { return { id: b.id, url: '', contentType: b.type, sizeBytes: b.size, createdAt: '' }; }), usage: {} }; }
};
var user = {
  isOwner: async function () { return true; }, canEdit: async function () { return true; }, can: async function () { return true; },
  id: async function () { await ready.promise; return Store.localUserId(); },
  me: async function () { await ready.promise; return { id: Store.localUserId(), name: 'You', avatarUrl: '', color: '#0d4a52', email: null, isOwner: true, canEdit: true }; }
};
var downloads = {
  save: async function (o) {
    var blob = o.data instanceof Blob ? o.data : new Blob([o.data], { type: /\.json$/i.test(o.filename) ? 'application/json' : /\.csv$/i.test(o.filename) ? 'text/csv' : /\.html?$/i.test(o.filename) ? 'text/html' : 'text/plain' });
    if (isIOS() && navigator.canShare && navigator.share) {
      try {
        var f = new File([blob], o.filename, { type: blob.type });
        if (navigator.canShare({ files: [f] })) { await navigator.share({ files: [f], title: o.filename }); return { status: 'saved' }; }
      } catch (e) { if (e && e.name === 'AbortError') throw err('declined', 'cancelled'); }
    }
    var url = URL.createObjectURL(blob), a = document.createElement('a');
    a.href = url; a.download = o.filename; a.style.display = 'none'; document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(url); a.remove(); }, 4000);
    return { status: 'saved' };
  }
};
root.claude = {
  use: async function (name) {
    if (name === 'db') { await ready.promise; return db; }
    if (name === 'user') return user;
    if (name === 'downloads') return downloads;
    if (name === 'assets') { await ready.promise; return assets; }
    return null;   // 'sample' (AI) is not available offline
  }
};
root.PCStore = Store;
})(typeof window !== 'undefined' ? window : globalThis);
