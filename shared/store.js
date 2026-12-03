/*
  Participants store. One row per participant. Every row has an `id` field (the 5-digit ID) and
  lives in a document named "<name>_<id>" (shared/naming.js; rows made before that are named just
  "<id>"). Issued IDs are also kept one per document in ids/{id}, so an ID is never handed out twice.

    DP_STORE.create({ name, dance, hair, outfit })  ->  Promise<{ id }>
    DP_STORE.get(id)                                ->  Promise<row | null>
    DP_STORE.bridge.register(name, files)           ->  Promise<{ id }>     upload page: photos in, ID out
    DP_STORE.bridge.waiting()                       ->  Promise<[{ id, name }]>   people who have not chosen yet
    DP_STORE.bridge.select(id, { dance, hair, outfit })  ->  Promise        the choice, through the server
    DP_STORE.watch(cb, n)                           ->  unsubscribe()
                                                        cb(rows) with the newest n rows, now and on
                                                        every change; each row has id and createdAt (ms)
    DP_STORE.adminShow.watch(cb)                    ->  unsubscribe()
                                                        cb(ids | null) now and on every change: the IDs the
                                                        staff wall (?s=admin) keeps; null = nothing chosen yet
    DP_STORE.adminShow.write(ids)                   ->  Promise   (shared by every device that opens ?s=admin;
                                                        ids are in display order; only signed-in staff may write)
    DP_STORE.auth.required                          ->  true when ?s=admin asks for a staff sign-in (Firebase)
    DP_STORE.auth.check()                           ->  Promise<{ email } | null>   the signed-in staff account, if any
    DP_STORE.auth.signIn(email, password)           ->  Promise<{ email }>   rejects with code 'dp/not-admin' for an
                                                        account that is not in admins/, or the Firebase auth/... code
    DP_STORE.auth.signOut()                         ->  Promise

  Two back ends with the same API:
    firebase  shared/firebase-config.js is filled in (or ?emu=localhost for the
              Firebase Emulator Suite). Rows live in Firestore at participants/{name_id}.
    local     nothing configured. Rows live in this browser's localStorage, so the
              screens can be tried without Firebase. IDs are then only unique
              within this one browser.

  Row fields: id, name, dance, hair, outfit, status ("created"), createdAt, updatedAt.
  Other stations (photo and voice, generation) add their own fields to the same
  row, found by its ID.
*/
(function () {
  'use strict';

  var cfg = window.DP_FIREBASE || {};
  var emu = new URLSearchParams(location.search).get('emu') || cfg.emulator || '';
  var live = !!((cfg.apiKey && cfg.projectId) || emu);
  var SDK = 'https://www.gstatic.com/firebasejs/10.14.1/';
  var TIMEOUT = 20000;

  function randomId() {
    var span = 90000, n;
    try {
      var buf = new Uint32Array(1), max = Math.floor(4294967296 / span) * span;
      do { crypto.getRandomValues(buf); } while (buf[0] >= max);   /* no modulo bias */
      n = buf[0] % span;
    } catch (e) { n = Math.floor(Math.random() * span); }
    return String(10000 + n);
  }

  function validId(v) { return /^[1-9]\d{4}$/.test(v || '') ? String(v) : ''; }

  function withTimeout(promise, label) {
    return new Promise(function (resolve, reject) {
      var t = setTimeout(function () { reject(new Error(label + ' timed out')); }, TIMEOUT);
      promise.then(function (v) { clearTimeout(t); resolve(v); }, function (e) { clearTimeout(t); reject(e); });
    });
  }

  function loadScript(src) {
    return new Promise(function (resolve, reject) {
      var s = document.createElement('script');
      s.src = src; s.onload = resolve; s.onerror = function () { reject(new Error('load ' + src)); };
      document.head.appendChild(s);
    });
  }

  function cleanSel(sel) {
    return {
      name: String(sel.name || '').replace(/[^A-Za-z]/g, '').slice(0, 14),   /* English letters only */
      dance: sel.dance || '', hair: sel.hair || '', outfit: sel.outfit || ''
    };
  }

  function cleanIds(ids) {
    var seen = {}, out = [];
    (ids || []).forEach(function (v) { v = String(v); if (v && !seen[v]) { seen[v] = 1; out.push(v); } });
    return out.slice(0, 500);
  }

  /* A row as the screens use it: id added, createdAt as milliseconds. */
  function withId(id, d) {
    var t = d.createdAt;
    d.createdAt = t && t.toMillis ? t.toMillis() : Number(t) || 0;
    d.id = validId(d.id) || id;           /* the id field; rows made before it existed are named by their ID */
    return d;
  }

  /* ---------- Firebase ---------- */
  var connecting = null;
  function connect() {
    if (!live) return Promise.resolve(null);
    if (connecting) return connecting;
    connecting = Promise.resolve().then(function () {
      if (window.firebase && firebase.firestore) return;
      return loadScript(SDK + 'firebase-app-compat.js')
        .then(function () { return loadScript(SDK + 'firebase-auth-compat.js'); })
        .then(function () { return loadScript(SDK + 'firebase-firestore-compat.js'); });
    }).then(function () {
      var c = cfg.apiKey ? cfg : { apiKey: 'demo', projectId: 'demo-dance' };
      if (!firebase.apps.length) firebase.initializeApp(c);
      var db = firebase.firestore(), au = firebase.auth();
      if (emu) { db.useEmulator(emu, 8080); au.useEmulator('http://' + emu + ':9099'); }
      /* Keep a staff session across page loads: wait for the saved sign-in to be restored, and only sign in
         anonymously (everyone else) when there is none. */
      return new Promise(function (ok) {
        var off = au.onAuthStateChanged(function (u) { off(); ok(u); });
      }).then(function (u) { return u || au.signInAnonymously(); })
        .then(function () { return { db: db }; });
    });
    connecting.catch(function () { connecting = null; });   /* a failed connect can be retried */
    return connecting;
  }

  /* The staff account signed in now: not anonymous, and listed in admins/<lower-case email>. null otherwise. */
  function staffOf(c) {
    var u = firebase.auth().currentUser;
    if (!u || u.isAnonymous || !u.email) return Promise.resolve(null);
    return c.db.collection('admins').doc(u.email.toLowerCase()).get()
      .then(function (snap) { return snap.exists ? { email: u.email } : null; });
  }

  var fb = {
    auth: {
      required: true,
      check: function () {
        return connect().then(staffOf).catch(function (e) {
          if (window.console) console.warn('admin: cannot check the staff sign-in', e);
          return null;
        });
      },
      signIn: function (email, password) {
        return connect().then(function (c) {
          var au = firebase.auth();
          return au.signInWithEmailAndPassword(String(email || '').trim(), String(password || ''))
            .then(function () { return staffOf(c); })
            .then(function (staff) {
              if (staff) return staff;
              /* a real account, but not staff: leave it, and go back to the anonymous session everyone uses */
              return au.signOut().then(function () { return au.signInAnonymously(); }).then(function () {
                var e = new Error('not an admin'); e.code = 'dp/not-admin'; throw e;
              });
            });
        });
      },
      signOut: function () {
        return connect().then(function () {
          var au = firebase.auth();
          return au.signOut().then(function () { return au.signInAnonymously(); });
        });
      }
    },
    create: function (sel) {
      var data = cleanSel(sel);
      return connect().then(function (c) {
        var now = firebase.firestore.FieldValue.serverTimestamp;
        function attempt(left) {
          var id = randomId();
          var idRef = c.db.collection('ids').doc(id);
          var oldRef = c.db.collection('participants').doc(id);           /* a row made before ids/ existed */
          var ref = c.db.collection('participants').doc(window.DP_NAMING.docName(data, id));
          return c.db.runTransaction(function (tx) {
            return tx.get(idRef).then(function (taken) {
              if (taken.exists) throw new Error('taken');                 /* issued already: pick another */
              return tx.get(oldRef);
            }).then(function (old) {
              if (old.exists) throw new Error('taken');
              tx.set(idRef, { createdAt: now() });
              tx.set(ref, {
                id: id, name: data.name, dance: data.dance, hair: data.hair, outfit: data.outfit,
                status: 'created', createdAt: now(), updatedAt: now()
              });
            });
          }).then(function () { return { id: id }; }, function (e) {
            if (e && e.message === 'taken' && left > 0) return attempt(left - 1);
            throw e;
          });
        }
        return attempt(30);
      });
    },
    get: function (id) {
      /* by the id field; a row made before names were added is found by its document name */
      return connect().then(function (c) {
        return c.db.collection('participants').where('id', '==', id).limit(1).get().then(function (res) {
          var hit = null;
          res.forEach(function (d) { hit = d; });
          return hit || c.db.collection('participants').doc(id).get();
        });
      }).then(function (snap) {
        if (!snap || !snap.exists) return null;
        var d = snap.data();
        if (!d.id) d.id = id;
        return d;
      });
    },
    adminShow: {
      watch: function (cb) {
        var off = function () {}, dead = false;
        connect().then(function (c) {
          if (dead) return;
          off = c.db.collection('config').doc('adminShow').onSnapshot(function (snap) {
            var d = snap.exists ? snap.data() : null;
            cb(d && Array.isArray(d.ids) ? cleanIds(d.ids) : null);
          }, function (e) { cb(undefined, e); });
        }).catch(function (e) { if (!dead) cb(undefined, e); });
        return function () { dead = true; off(); };
      },
      write: function (ids) {
        return connect().then(function (c) {
          return c.db.collection('config').doc('adminShow').set({
            ids: cleanIds(ids), updatedAt: firebase.firestore.FieldValue.serverTimestamp()
          });
        });
      }
    },
    watch: function (cb, n) {
      var off = function () {}, dead = false;
      connect().then(function (c) {
        if (dead) return;
        off = c.db.collection('participants').orderBy('createdAt', 'desc').limit(n)
          .onSnapshot(function (snap) {
            var rows = [];
            snap.forEach(function (d) { rows.push(withId(d.id, d.data({ serverTimestamps: 'estimate' }))); });
            cb(rows);
          }, function (e) { cb(null, e); });
      }).catch(function (e) { if (!dead) cb(null, e); });
      return function () { dead = true; off(); };
    }
  };

  /* ---------- local stand-in ---------- */
  var LKEY = 'dp-participants', AKEY = 'dp-admin-show';
  function lread() { try { return JSON.parse(localStorage.getItem(LKEY) || '{}') || {}; } catch (e) { return {}; } }

  var local = {
    auth: {                                   /* nothing to protect without Firebase */
      required: false,
      check: function () { return Promise.resolve({ email: 'local' }); },
      signIn: function () { return Promise.resolve({ email: 'local' }); },
      signOut: function () { return Promise.resolve(); }
    },
    create: function (sel) {
      var all = lread(), id, i, d = cleanSel(sel);
      for (i = 0; i < 1000; i++) { id = randomId(); if (!all[id]) break; }
      all[id] = { name: d.name, dance: d.dance, hair: d.hair, outfit: d.outfit,
        status: 'created', createdAt: Date.now(), updatedAt: Date.now() };
      try { localStorage.setItem(LKEY, JSON.stringify(all)); } catch (e) { /* ignore */ }
      return Promise.resolve({ id: id });
    },
    get: function (id) { return Promise.resolve(lread()[id] || null); },
    adminShow: {
      watch: function (cb) {
        var last;
        function tick() {
          var raw = null, v = null;
          try { raw = localStorage.getItem(AKEY); v = raw == null ? null : JSON.parse(raw); } catch (e) { v = null; }
          if (raw === last) return;
          last = raw;
          cb(Array.isArray(v) ? cleanIds(v) : null);
        }
        tick();
        var t = setInterval(tick, 2000);
        return function () { clearInterval(t); };
      },
      write: function (ids) {
        try { localStorage.setItem(AKEY, JSON.stringify(cleanIds(ids))); } catch (e) { /* ignore */ }
        return Promise.resolve();
      }
    },
    watch: function (cb, n) {
      var last = '';
      function tick() {
        var all = lread(), key = JSON.stringify(all);
        if (key === last) return;
        last = key;
        var rows = Object.keys(all).map(function (id) { return withId(id, Object.assign({}, all[id])); });
        rows.sort(function (a, b) { return b.createdAt - a.createdAt; });
        cb(rows.slice(0, n));
      }
      tick();
      var t = setInterval(tick, 2000);
      return function () { clearInterval(t); };
    }
  };

  var be = live ? fb : local;

  /* The bridge server answers on the same address as this page: photo upload, the list of people who still
     have to choose, and the choice itself. Nothing here talks to Firebase. */
  function bridgeCall(path, opts, ms) {
    var ctl = window.AbortController ? new AbortController() : null;
    var timer = ctl ? setTimeout(function () { ctl.abort(); }, ms || 20000) : null;
    opts = opts || {};
    if (ctl) opts.signal = ctl.signal;
    return fetch(path, opts).then(function (r) {
      if (timer) clearTimeout(timer);
      return r.json().catch(function () { return {}; }).then(function (j) {
        if (!r.ok) {
          var e = new Error(typeof j.detail === 'string' ? j.detail : 'HTTP ' + r.status);
          e.status = r.status;
          throw e;
        }
        return j;
      });
    }, function (err) { if (timer) clearTimeout(timer); throw err; });
  }

  var bridge = {
    /* [{ id, name, photos, at }] newest first: photos are on the server, the choice is not made yet */
    waiting: function () { return bridgeCall('/waiting').then(function (j) { return j.waiting || []; }); },
    /* the dance and style of one person; the server saves it on their row and starts the job */
    select: function (id, sel) {
      return bridgeCall('/select/' + encodeURIComponent(id), {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ dance: sel.dance, hair: sel.hair, outfit: sel.outfit })
      });
    },
    /* name + photo files -> { id, name, photos, bytes, seconds }: the server issues the ID and saves INBOX_DIR/Name_ID.
       onProgress(sentBytes, totalBytes) is called while the photos travel. */
    register: function (name, files, onProgress) {
      return new Promise(function (resolve, reject) {
        var fd = new FormData(), bytes = 0, xhr = new XMLHttpRequest(), t0 = Date.now();
        fd.append('name', name);
        for (var i = 0; i < files.length; i++) { fd.append('images', files[i], files[i].name); bytes += files[i].size; }
        xhr.open('POST', '/register');
        xhr.timeout = 300000;
        xhr.upload.onprogress = function (e) { if (onProgress && e.lengthComputable) onProgress(e.loaded, e.total); };
        xhr.onload = function () {
          var j = {};
          try { j = JSON.parse(xhr.responseText); } catch (e) { /* not JSON */ }
          if (xhr.status >= 200 && xhr.status < 300) { j.bytes = bytes; j.seconds = (Date.now() - t0) / 1000; resolve(j); return; }
          var err = new Error(typeof j.detail === 'string' ? j.detail : 'HTTP ' + xhr.status);
          err.status = xhr.status;
          reject(err);
        };
        xhr.onerror = xhr.ontimeout = function () { reject(new Error('network')); };
        xhr.send(fd);
      });
    }
  };

  window.DP_STORE = {
    mode: live ? 'firebase' : 'local',
    bridge: bridge,
    validId: validId,
    connect: connect,
    create: function (sel) { return withTimeout(be.create(sel), 'create'); },
    get: function (id) { return withTimeout(be.get(id), 'get'); },
    watch: function (cb, n) { return be.watch(cb, n || 300); },
    auth: {
      required: be.auth.required,
      check: function () { return be.auth.check(); },
      signIn: function (email, password) { return withTimeout(be.auth.signIn(email, password), 'sign-in'); },
      signOut: function () { return withTimeout(be.auth.signOut(), 'sign-out'); }
    },
    adminShow: {
      watch: function (cb) { return be.adminShow.watch(cb); },
      write: function (ids) { return withTimeout(be.adminShow.write(ids), 'adminShow'); }
    }
  };
})();
