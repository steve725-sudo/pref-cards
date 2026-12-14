/* Offline-first sync with Supabase. Local IndexedDB is the source of truth for the UI; this module
   pushes the outbox, pulls newer server rows (last-writer-wins) and moves photo/PDF blobs to Storage. */
(function (root) {
'use strict';
var SUPABASE_URL = 'https://frfybzvpibdkiemfqxbh.supabase.co';
var SUPABASE_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImZyZnlienZwaWJka2llbWZxeGJoIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Nzc2Njg0NTcsImV4cCI6MjA5MzI0NDQ1N30.Zi3jhnceILl8U_fILEPyxkfN9YQXgTKQbjkCnIhhM9Y';
var TABLE = 'pc_records', BUCKET = 'pc-photos';
var PAGE = 1000, CHUNK = 100, OVERLAP_MS = 120000;

function extOf(type) { return /jpeg|jpg/i.test(type) ? 'jpg' : /png/i.test(type) ? 'png' : /pdf/i.test(type) ? 'pdf' : /webp/i.test(type) ? 'webp' : 'bin'; }
function isNetErr(e) { var m = String(e && (e.message || e.error_description || e) || ''); return /failed to fetch|networkerror|network request|load failed|timeout|offline|ERR_INTERNET/i.test(m); }
function readBytes(blob) {
  if (!blob) return Promise.resolve(null);
  if (blob.arrayBuffer) return blob.arrayBuffer();
  return new Promise(function (res, rej) { var fr = new FileReader(); fr.onload = function () { res(fr.result); }; fr.onerror = function () { rej(fr.error || new Error('read failed')); }; fr.readAsArrayBuffer(blob); });
}

function create(opts) {
  var store = opts.store, client = opts.client || null, win = opts.window || root;
  var S = { status: 'signedout', user: null, lastSync: null, lastError: '', running: false, pending: 0, detail: '', ready: false, recovery: false };
  var subs = [], debounceT = null, again = false, intervalT = null, blobInflight = new Map(), started = false;
  var blobIssues = { unreadable: [], msg: '' };

  function pendingCount() { return store.outboxSize() + store.blobList().filter(function (b) { return b.deleted || !b.uploaded; }).length; }
  function compute() {
    var online = typeof navigator === 'undefined' || navigator.onLine !== false;
    S.pending = pendingCount();
    if (!S.user) S.status = 'signedout';
    else if (S.running) S.status = 'syncing';
    else if (!online) S.status = 'offline';
    else if (S.lastError) S.status = S.netErr ? 'offline' : 'error';
    else S.status = 'synced';
  }
  function emit() { compute(); subs.forEach(function (f) { try { f(S); } catch (e) { } }); }
  function onState(f) { subs.push(f); return function () { var i = subs.indexOf(f); if (i >= 0) subs.splice(i, 1); }; }

  function getClient() {
    if (client) return client;
    if (!win.supabase || !win.supabase.createClient) throw new Error('Supabase library not loaded');
    client = win.supabase.createClient(SUPABASE_URL, SUPABASE_KEY, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } });
    return client;
  }

  async function init() {
    await store.ready;
    var c = getClient();
    S.lastSync = store.getMeta('lastSync', null);
    try { var r = await c.auth.getSession(); S.user = r && r.data && r.data.session ? r.data.session.user : null; } catch (e) { S.user = null; }
    c.auth.onAuthStateChange(function (evt, session) {
      var u = session ? session.user : null, was = S.user && S.user.id;
      S.user = u;
      if (evt === 'PASSWORD_RECOVERY') { S.recovery = true; }
      if (evt === 'SIGNED_OUT') { S.lastError = ''; }
      emit();
      if (u && (!was || u.id !== was)) setTimeout(function () { sync('auth'); }, 0);
    });
    S.ready = true;
    if (!started) {
      started = true;
      store.onWrite(function () { schedule(2000); });
      win.addEventListener('online', function () { S.netErr = false; sync('online'); });
      win.addEventListener('offline', emit);
      if (win.document) win.document.addEventListener('visibilitychange', function () { if (!win.document.hidden) sync('visible'); });
      intervalT = setInterval(function () { if (!win.document || !win.document.hidden) sync('timer'); }, 60000);
    }
    emit();
    if (S.user) sync('start');
  }
  function schedule(ms) { clearTimeout(debounceT); debounceT = setTimeout(function () { sync('write'); }, ms); }

  /* ---- auth ---- */
  async function signUp(email, password) {
    var r = await getClient().auth.signUp({ email: email, password: password, options: { emailRedirectTo: win.location.origin + win.location.pathname } });
    if (r.error) return { error: r.error };
    return { needsConfirm: !(r.data && r.data.session), user: r.data && r.data.user };
  }
  async function signIn(email, password) {
    var r = await getClient().auth.signInWithPassword({ email: email, password: password });
    if (r.error) return { error: r.error };
    return { user: r.data.user };
  }
  async function signOut() { var r = await getClient().auth.signOut(); S.user = null; S.lastError = ''; emit(); return r; }
  async function resetPassword(email) {
    return getClient().auth.resetPasswordForEmail(email, { redirectTo: win.location.origin + win.location.pathname });
  }
  async function updatePassword(pw) { var r = await getClient().auth.updateUser({ password: pw }); if (!r.error) S.recovery = false; return r; }

  /* ---- sync ---- */
  async function ensureContext(uid) {
    var prev = store.getMeta('syncUser', null);
    if (prev !== uid) {            // first sign-in here, or a different account: merge everything local, pull everything remote
      await store.markAllDirty();
      await store.setMeta('lastPulledAt', null);
      await store.setMeta('syncUser', uid);
    }
  }
  async function pushBlobs(uid) {
    var c = getClient(), errs = 0;
    var list = store.blobList();
    blobIssues = { unreadable: [], msg: '' };
    for (var i = 0; i < list.length; i++) {
      var b = list[i], path = uid + '/' + b.id + '.' + extOf(b.type);
      try {
        if (b.deleted) {
          var d = await c.storage.from(BUCKET).remove([path]);
          if (d && d.error) throw d.error;
          await store.blobDone(b.id, 'purged');
        } else if (!b.uploaded) {
          var row = await store.getBlob(b.id);
          if (!row) { await store.blobDone(b.id, 'purged'); continue; }
          /* Send the bytes, not the stored Blob. A file iOS has lost reads back empty and would otherwise
             go up as an empty request ("No content provided"); this names it instead. */
          var bytes = null;
          try { bytes = await readBytes(row.blob); } catch (e) { bytes = null; }
          if (!bytes || !bytes.byteLength) { errs++; blobIssues.unreadable.push(b.name || (/pdf/i.test(b.type) ? 'a PDF' : 'a photo')); continue; }
          var u = await c.storage.from(BUCKET).upload(path, bytes, { contentType: b.type, upsert: true });
          if (u && u.error) throw u.error;
          await store.blobDone(b.id, 'uploaded');
        }
      } catch (e) {
        errs++; if (isNetErr(e)) throw e;
        var m = (e && (e.message || e.error)) || String(e);
        if (!blobIssues.msg) blobIssues.msg = m;
        S.detail = 'Upload failed: ' + m;
      }
    }
    return errs;
  }
  function blobMessage() {
    var u = blobIssues.unreadable, out = [];
    if (u.length) {
      var names = u.slice(0, 3).map(function (n) { return /^a (PDF|photo)$/.test(n) ? n : '“' + n + '”'; }).join(', ') + (u.length > 3 ? ' and ' + (u.length - 3) + ' more' : '');
      out.push('This device can no longer read ' + names + '. ' + (u.length > 1 ? 'On each card, remove the file, save, then add it again.' : 'On its card, remove it, save, then add it again.'));
    }
    if (blobIssues.msg) out.push('Upload failed: ' + blobIssues.msg);
    return out.join(' ') || 'Some photos or files could not be uploaded.';
  }
  async function pushRecords(uid) {
    var c = getClient(), list = store.outboxList(), n = 0;
    for (var i = 0; i < list.length; i += CHUNK) {
      var part = list.slice(i, i + CHUNK);
      var rows = part.map(function (e) {
        var row = store.getRow(e.collection, e.id), del = !row || row.deleted;
        return { owner: uid, collection: e.collection, id: e.id, data: del ? { updatedAt: e.updatedAt } : row.data, deleted: del };
      });
      var r = await c.from(TABLE).upsert(rows, { onConflict: 'owner,collection,id' });
      if (r && r.error) throw r.error;
      await store.ackPushed(part); n += part.length;
    }
    return n;
  }
  async function pull() {
    var c = getClient(), last = store.getMeta('lastPulledAt', null), max = last, applied = 0;
    var since = last ? new Date(Date.parse(last) - OVERLAP_MS).toISOString() : null;
    for (var from = 0; ; from += PAGE) {
      var q = c.from(TABLE).select('collection,id,data,deleted,updated_at');
      if (since) q = q.gt('updated_at', since);
      q = q.order('updated_at', { ascending: true }).order('collection', { ascending: true }).order('id', { ascending: true }).range(from, from + PAGE - 1);
      var r = await q;
      if (r.error) throw r.error;
      var rows = r.data || [];
      var batch = rows.map(function (x) {
        var ts = x.data && typeof x.data.updatedAt === 'number' ? x.data.updatedAt : Date.parse(x.updated_at);
        if (!max || Date.parse(x.updated_at) > Date.parse(max)) max = x.updated_at;
        return { collection: x.collection, id: x.id, data: x.deleted ? null : x.data, deleted: !!x.deleted, ts: ts };
      });
      applied += await store.applyRemote(batch);
      if (rows.length < PAGE) break;
    }
    if (max !== last) await store.setMeta('lastPulledAt', max);
    return applied;
  }

  async function sync(reason) {
    if (!S.user || !S.ready) return;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) { emit(); return; }
    if (S.running) { again = true; return; }
    S.running = true; S.lastError = ''; S.netErr = false; S.detail = ''; emit();
    var uid = S.user.id, pushed = 0, pulled = 0, blobErrs = 0;
    try {
      await ensureContext(uid);
      blobErrs = await pushBlobs(uid);
      pushed = await pushRecords(uid);
      pulled = await pull();
      S.lastSync = new Date().toISOString(); await store.setMeta('lastSync', S.lastSync);
      S.detail = 'Pushed ' + pushed + ', pulled ' + pulled + (blobErrs ? ', ' + blobErrs + ' files failed' : '') + '.';
      if (blobErrs) S.lastError = blobMessage();
    } catch (e) {
      S.netErr = isNetErr(e);
      S.lastError = (e && (e.message || e.error_description)) || String(e);
      if (e && /JWT|token|not authenticated|401/i.test(S.lastError) && !S.netErr) S.lastError += ' Try signing in again.';
    }
    S.running = false; emit();
    if (again) { again = false; schedule(500); }
    return { pushed: pushed, pulled: pulled };
  }

  /* ---- blobs on demand ---- */
  async function fetchBlob(id, type) {
    if (store.hasBlob(id)) { var r0 = await store.getBlob(id); return r0 ? r0.blob : null; }
    if (!S.user || !S.ready || (typeof navigator !== 'undefined' && navigator.onLine === false)) return null;
    if (blobInflight.has(id)) return blobInflight.get(id);
    var p = (async function () {
      var c = getClient(), tries = type ? [type] : ['image/jpeg', 'application/pdf', 'image/png'];
      for (var i = 0; i < tries.length; i++) {
        try {
          var r = await c.storage.from(BUCKET).download(S.user.id + '/' + id + '.' + extOf(tries[i]));
          if (r && r.data) { await store.putBlob(r.data, { id: id, type: r.data.type && r.data.type !== 'application/octet-stream' ? r.data.type : tries[i], uploaded: true }); return r.data; }
        } catch (e) { }
      }
      return null;
    })();
    blobInflight.set(id, p);
    try { return await p; } finally { blobInflight.delete(id); }
  }

  return {
    state: S, init: init, onState: onState, sync: sync, fetchBlob: fetchBlob,
    signUp: signUp, signIn: signIn, signOut: signOut, resetPassword: resetPassword, updatePassword: updatePassword,
    _pull: pull, _pushRecords: pushRecords, _pushBlobs: pushBlobs
  };
}
root.PCSyncFactory = create;
})(typeof window !== 'undefined' ? window : globalThis);
