/* 03 Editorial - big video, very little copy. Main screen carries BPM / length;
   the gallery is a full-bleed video wall, 12 per page, 4 columns by 3 rows.
   Setup, gallery, and the personal video are separate screens with no links
   between them. */
DP.register({
  id: '03',
  fonts: 'https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&family=Space+Grotesk:wght@500;600;700&display=swap',
  genMs: 1500,
  revealMs: 3600,
  turn: { out: 520, 'in': 950 },
  perPage: 12,
  cols: 4,

  heartSvg: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12.1 20.3s-6.4-4.1-8.9-7.8C1.3 9.7 1.8 6.5 4.3 5.1c2.1-1.2 4.4-.6 6.5 1.8l1.2 1.4 1.2-1.4c2.1-2.4 4.4-3 6.5-1.8 2.5 1.4 3 4.6 1.1 7.4-2.5 3.7-8.7 7.8-8.7 7.8z"/></svg>',

  voteIdleMs: 60000,

  setup: function (DP) {
    var d = DP.data;
    /* an item marked galleryOnly in data.js is only a name for gallery tiles: people cannot pick it */
    var pickable = function (list) { return list.filter(function (x) { return !x.galleryOnly; }); };
    var dances = pickable(d.dances);
    return '<div class="body">' + '<div class="strips">' + DP.each(dances, function (x) {
        return '<button class="strip" data-act="dance" data-id="' + x.id + '">' + DP.danceSlot(x) +
          '<span class="strip__cap"><i>' + x.no + ' / ' + DP.pad(dances.length) + '</i><b>' + x.title + '</b>' +
          '<em class="strip__meta"><span>' + x.bpm + ' BPM</span><span>' + x.len + '</span><span>' + x.mood + '</span></em></span></button>';
      }) + '</div>' +
      '<p class="topline"><span class="brand-dot"></span>Choose a dance</p>' +

      /* after a dance is chosen: that dance fills the screen, options sit in a tray */
      '<div class="exbg"></div>' +
      '<div class="head"><h2 class="head__title">' + DP.t('dance.title') + '</h2>' +
        '<p class="head__meta">' + DP.t('dance.bpm') + ' BPM &middot; ' + DP.t('dance.len') + '</p></div>' +
      '<button class="link backbtn" data-act="back">&larr; All dances</button>' +
      '<section class="tray">' +
        '<div class="grp grp-hair"><p class="lbl">Hair</p><div class="thumbs">' + DP.each(pickable(d.hairs), function (h) {
          return '<button class="th" data-act="hair" data-id="' + h.id + '">' + DP.hairSlot(h) + '<b>' + h.title + '</b></button>';
        }) + '</div></div>' +
        '<div class="grp"><p class="lbl">Outfit</p><div class="thumbs">' + DP.each(pickable(d.outfits), function (o) {
          return '<button class="th" data-act="outfit" data-id="' + o.id + '"' +
            (o.dances ? ' data-dances="' + DP.esc(o.dances.join(' ')) + '"' : '') + '>' +
            DP.outfitSlot(o) + '<b>' + o.title + '</b></button>';
        }) + '</div></div>' +
        '<div class="grp grp-name">' + (DP.state.id
          ? '<p class="lbl">You<small class="lbl__note">ID ' + DP.esc(DP.state.id) + '</small></p>' +
            '<p class="namefix" data-text="name" data-empty="&hellip;"></p>'
          : '<p class="lbl">Your name<small class="lbl__note">English letters only</small></p>' +
            '<input class="namein" data-bind="name" maxlength="14" placeholder="Your name" lang="en" inputmode="text" autocapitalize="words" autocomplete="off" autocorrect="off" spellcheck="false" aria-label="Your name, English letters only">') +
          '<button class="roll" data-act="create">Create &rarr;</button></div>' +
      '</section></div>';
  },

  /* ---------- sound ----------
     Pick step: hovering a dance strip plays that dance out loud and mutes the others.
     A browser may block sound until the first click; pressing a strip unlocks it
     in that same press, before the dance is selected.
     Style / name plays the chosen dance. Gallery hover plays that tile only. */
  audioOn: false,
  lastDance: null,
  inStyle: false,
  hotTile: null,
  counts: null,

  play: function (v, withSound) {
    if (!v) return;
    var token = (v._snd = (v._snd || 0) + 1);
    try {
      v.muted = !withSound;
      if (withSound) v.volume = 1;
      var pr = v.play();
      if (pr && pr.catch) pr.catch(function () {
        if (v._snd !== token) return;
        v.muted = true;
        v.play().catch(function () {});
      });
    } catch (e) { /* ignore */ }
  },

  /* The sound switch was turned back on: give the sound back to the video the
     visitor is on (the dance under the pointer, the hovered gallery tile, or
     the example clip while styling), which would otherwise stay muted until
     the pointer left and came back. */
  soundBack: function (root, DP) {
    this.audioOn = true;
    var s = DP.params.s, v;
    if (s === 'setup') {
      if (DP.state.step === 'pick') {
        v = root.querySelector('.strip:hover video');
        if (v) this.hear(root, v);
      } else {
        v = root.querySelector('.exbg video');
        if (v) this.play(v, true);
      }
    } else if (s === 'gallery' || s === 'admin') {
      var t = this.hotTile && root.contains(this.hotTile) ? this.hotTile : root.querySelector('.tile:hover');
      if (t) this.hearTile(root, t);
    } else if (s === 'thanks') {
      v = root.querySelector('.thx__frame video');
      if (v) this.play(v, true);
    }
  },

  hear: function (root, vid) {
    root.querySelectorAll('.strip video').forEach(function (v) { if (v !== vid) v.muted = true; });
    if (vid) this.play(vid, true);
  },

  hearTile: function (root, tile) {
    root.querySelectorAll('.tile video').forEach(function (v) { v.muted = true; });
    if (!tile) return;
    var vid = tile.querySelector('video');
    if (vid) this.play(vid, this.audioOn);
  },

  init: function (root, DP) {
    var self = this;
    if (DP.params.s === 'upload') { this.initUpload(root, DP); return; }
    if (DP.params.s === 'who') { this.initWho(root, DP); return; }
    if (DP.params.s === 'thanks') {
      if (DP.setSound) DP.setSound(false);
      root.querySelectorAll('video').forEach(function (v) { v.muted = true; });
      return;
    }
    if (DP.params.s === 'setup') {
      root.addEventListener('pointerdown', function (ev) {
        self.audioOn = true;
        if (DP.state.step !== 'pick') return;
        var strip = ev.target.closest && ev.target.closest('.strip');
        if (strip) self.hear(root, strip.querySelector('video'));
      }, true);
      root.querySelectorAll('.strip').forEach(function (el) {
        el.addEventListener('pointerenter', function (ev) {
          if (ev.pointerType !== 'mouse' || DP.state.step !== 'pick') return;
          self.hear(root, el.querySelector('video'));
        });
        el.addEventListener('pointerleave', function (ev) {
          if (ev.pointerType !== 'mouse') return;
          self.hear(root, null);
        });
      });
      return;
    }
    if (!this.counts) this.counts = this.readCounts();
    if (DP.params.s === 'result') {
      this.paintHearts(root);
      this.bootFirebase(root);
      this.resultSound(root);
      return;
    }
    if (DP.params.s === 'mine') {
      this.askInit(root, DP);
      return;
    }
    if (DP.params.s === 'admin') {
      this.adminEditing = false;
      this.dragEnd(root);
      this.applyLayout(root);
      this.paintHearts(root);
      this.paintAdmin(root);
      this.bootFirebase(root);
      this.gateInit(root, DP);
      if (!this.adminBound) {
        this.adminBound = true;
        this.bindAdmin(root, DP);
      }
      return;
    }
    if (DP.params.s !== 'gallery') return;
    this.endVote(root, true);
    this.applyLayout(root);
    this.paintHearts(root);
    this.paintVote(root);
    if (!this.galleryBound) {
      this.galleryBound = true;
      this.bindGallery(root, DP);
    }
    this.bootFirebase(root);
  },

  update: function (root, DP) {
    if (DP.params.s === 'result') {
      this.paintHearts(root);
      if (this.db) this.watchVotes(root);
      return;
    }
    if (DP.params.s === 'admin') {
      this.stageTiles(root);
      this.syncPageBox(root, DP);
      this.applyLayout(root);
      this.paintHearts(root);
      this.paintAdmin(root);
      if (this.db) this.watchVotes(root);
      if (!this.hotTile || !root.contains(this.hotTile)) {
        this.hotTile = null;
        root.querySelectorAll('.tile video').forEach(function (v) { v.muted = true; });
      }
      return;
    }
    if (DP.params.s === 'gallery') {
      this.stageTiles(root);
      this.syncPageBox(root, DP);
      this.applyLayout(root);
      this.paintHearts(root);
      this.paintVote(root);
      if (this.db) this.watchVotes(root);
      if (!this.hotTile || !root.contains(this.hotTile)) {
        this.hotTile = null;
        root.querySelectorAll('.tile video').forEach(function (v) { v.muted = true; });
      }
      return;
    }
    if (DP.params.s !== 'setup') return;
    var d = DP.state.dance;
    /* Slots are drawn before a dance exists, so fill the chosen dance when it changes. */
    if (d !== this.lastDance) {
      this.lastDance = d;
      var ex = root.querySelector('.exbg');
      if (ex) ex.innerHTML = DP.sourceSlot();
      this.inStyle = false;
    }
    var styling = DP.state.step !== 'pick' && !!d;
    var exv = root.querySelector('.exbg video');
    if (styling) {
      root.querySelectorAll('.strip video').forEach(function (v) { v.muted = true; });
      if (exv && !this.inStyle) {
        exv.currentTime = 0;
        this.audioOn = false;
        if (DP.setSound) DP.setSound(false);
        this.play(exv, false);
      }
    } else if (exv) {
      exv.muted = true;
    }
    this.inStyle = styling;
  },

  result: function (DP) {
    return '<div class="body"><div class="frame">' + DP.resultSlot() + '</div>' +
      '<button type="button" class="unmute" data-unmute>&#9835; Tap for sound</button>' +
      '<p class="gen">One moment</p>' +
      '<section class="col">' +
        '<h1 class="name rv" style="--d:0">' + DP.t('name') + '</h1>' +
        '<dl class="facts rv" style="--d:1">' +
          '<div><dt>Dance</dt><dd>' + DP.t('dance.title') + '</dd></div>' +
          '<div class="fact-hair"><dt>Hair</dt><dd>' + DP.t('hair.title') + '</dd></div>' +
          '<div><dt>Outfit</dt><dd>' + DP.t('outfit.title') + '</dd></div>' +
        '</dl>' +
        '<p class="likes rv" style="--d:2"><span class="heart heart--static" data-entry="' + DP.sel().entry + '">' +
          this.heartSvg + '<b>0</b></span><small>likes</small></p>' +
      '</section></div>';
  },

  /* Photo station. Three looks in #stage[data-look]: name -> photos -> done (busy while uploading).
     The name is English letters only; the ID comes back from the server once the photos are in. */
  upload: function (DP) {
    return '<div class="body"><section class="up">' +
      '<p class="thx__tag"><span class="brand-dot"></span>Photo station</p>' +
      '<div class="up__step" data-up="name">' +
        '<h1 class="ask__h">Your name</h1>' +
        '<input class="ask__q" data-up-name type="text" maxlength="14" lang="en" inputmode="text" autocapitalize="words" ' +
          'autocomplete="off" autocorrect="off" spellcheck="false" placeholder="English letters only" aria-label="Your name, English letters only">' +
        '<p class="ask__msg" role="status" data-up-msg></p>' +
        '<button type="button" class="up__btn" data-up-next disabled>Next &rarr;</button>' +
      '</div>' +
      '<div class="up__step" data-up="photos">' +
        '<h1 class="ask__h">Add your photos</h1>' +
        '<div class="drop" data-drop tabindex="0" role="button" aria-label="Drop photos here or press to choose">' +
          '<b>Drop photos here</b><span>or press to choose files &middot; JPEG, PNG or WebP</span>' +
          '<input type="file" multiple accept="image/jpeg,image/png,image/webp" hidden data-file>' +
        '</div>' +
        '<ul class="pics" data-pics></ul>' +
        '<p class="ask__msg" role="status" data-up-msg2></p>' +
        '<div class="up__prog" data-up-prog hidden><i data-up-prog-bar></i></div>' +
        '<div class="up__bar"><button type="button" class="link" data-up-back>&larr; Change name</button>' +
          '<button type="button" class="up__btn" data-up-send disabled>Upload</button></div>' +
      '</div>' +
      '<div class="up__step" data-up="done">' +
        '<h1 class="thx__h">Got it</h1>' +
        '<p class="thx__name" data-up-who></p>' +
        '<div class="thx__id"><span class="thx__idl">Your ID</span><span class="thx__idn" data-up-id>&ndash; &ndash; &ndash; &ndash; &ndash;</span></div>' +
        '<p class="thx__p">Remember this ID.<br>Next, choose your dance at the selection station.</p>' +
        '<button type="button" class="thx__home" data-up-again>Next person</button>' +
      '</div>' +
      '<div class="up__got"><ul class="up__grid" data-up-grid></ul><p class="up__cap" data-up-cap></p></div>' +
    '</section></div>';
  },

  /* Selection station, first screen: everyone whose photos are in and who has not chosen yet.
     Type a name or ID, pick yourself, and the dance selection opens for that ID. */
  who: function (DP) {
    return '<div class="body"><section class="ask">' +
      '<p class="thx__tag"><span class="brand-dot"></span>Selection station</p>' +
      '<h1 class="ask__h">Find your name</h1>' +
      '<input class="ask__q" data-q type="text" autocomplete="off" autocapitalize="off" spellcheck="false" maxlength="20" ' +
        'placeholder="Type your name or ID" aria-label="Search by name or ID">' +
      '<p class="ask__msg" role="status" data-msg></p>' +
      '<p class="ask__head"><span>Waiting to choose</span><span data-count></span></p>' +
      '<ul class="list" data-list></ul>' +
    '</section></div>';
  },

  /* The result monitor. A volunteer types an ID (or a name) in the search box;
     below it the newest participants are listed. Picking one shows that
     person's video and a QR that opens the file. Nothing here leads to setup
     or the gallery. The look is kept in #stage[data-look] = ask | wait | found | pending. */
  mine: function (DP) {
    return '<div class="body">' +
      '<section class="ask">' +
        '<p class="thx__tag"><span class="brand-dot"></span>Result station</p>' +
        '<h1 class="ask__h">Find your video</h1>' +
        '<input class="ask__q" data-q type="text" autocomplete="off" autocapitalize="off" spellcheck="false" maxlength="20" ' +
          'placeholder="Type your ID or name" aria-label="Search by ID or name">' +
        '<p class="ask__msg" role="status" data-msg></p>' +
        '<p class="ask__head"><span data-head>Newest first</span><span data-count></span></p>' +
        '<ul class="list" data-list></ul>' +
      '</section>' +
      '<div class="frame" data-frame>' + (this.legacyEntry() ? DP.resultSlot() : '') + '</div>' +
      '<button type="button" class="unmute" data-unmute>&#9835; Tap for sound</button>' +
      '<section class="col">' +
        '<h1 class="name">' + DP.t('name') + '</h1>' +
        '<dl class="facts">' +
          '<div><dt>Dance</dt><dd>' + DP.t('dance.title') + '</dd></div>' +
          '<div class="fact-hair"><dt>Hair</dt><dd>' + DP.t('hair.title') + '</dd></div>' +
          '<div><dt>Outfit</dt><dd>' + DP.t('outfit.title') + '</dd></div>' +
        '</dl>' +
        '<p class="pend">Your video is still being made.<br>It will appear here when it is ready.</p>' +
        '<div class="keep">' +
          '<div class="keep__row"><span class="qr" data-qr role="img" aria-label="QR code to download this video"></span>' +
            '<p>Scan to download your video.</p></div>' +
          '<p class="keep-note">All your data including this generated video will be deleted after the event. Please download your idol video before 09 Dec, 10pm.</p></div>' +
        '<button type="button" class="thx__home next" data-k="next">Back to search</button>' +
      '</section></div>';
  },

  /* Shown after "Create" on the selection monitor. The generated video is
     shown on a different screen, so this one only asks them to wait. */
  thanks: function (DP) {
    return '<div class="body">' +
      '<section class="thx">' +
        '<p class="thx__tag"><span class="brand-dot"></span>Submitted</p>' +
        '<h1 class="thx__h">Thank you</h1>' +
        '<p class="thx__name">' + DP.t('name') + '</p>' +
        '<div class="thx__id"><span class="thx__idl">Your ID</span><span class="thx__idn">' + DP.t('id', '\u2013 \u2013 \u2013 \u2013 \u2013') + '</span></div>' +
        '<p class="thx__p">Remember this ID.<br>You will need it at the other stations.</p>' +
        '<dl class="facts">' +
          '<div><dt>Dance</dt><dd>' + DP.t('dance.title') + '</dd></div>' +
          '<div class="fact-hair"><dt>Hair</dt><dd>' + DP.t('hair.title') + '</dd></div>' +
          '<div><dt>Outfit</dt><dd>' + DP.t('outfit.title') + '</dd></div>' +
        '</dl>' +
        '<button type="button" class="thx__home" data-act="restart">Next person</button>' +
      '</section>' +
      '<div class="thx__frame">' + DP.sourceSlot() + '</div>' +
    '</div>';
  },

  gallery: function (DP) {
    return '<nav class="nav">' +
      '<button type="button" class="nav__reset" data-reset-votes>Reset votes</button>' +
      '</nav><div class="body"><div class="wall" data-grid></div>' +
      '<p class="wall__empty">Videos will appear here<small>as soon as they are ready</small></p>' +
      '<p class="wall__brand"><span class="brand-dot"></span>The debut wall &mdash; ' + DP.t('total') + ' videos</p>' +
      '<div class="wall__pager">' +
        '<span class="wall__layouts wall__sort">' +
          '<button type="button" data-sort="new" aria-pressed="true">Newest</button>' +
          '<button type="button" data-sort="liked" aria-pressed="false">Most liked</button>' +
        '</span>' +
        '<button data-act="page" data-dir="-1" aria-label="Previous page">&larr;</button>' +
        '<b class="pg"><input class="pg__in" data-page-in type="text" inputmode="numeric" autocomplete="off" maxlength="3" ' +
          'title="Type a page number" aria-label="Go to page" value="' + this.pad2(DP.state.page + 1) + '"> / ' + DP.t('pages2') + '</b>' +
        '<button data-act="page" data-dir="1" aria-label="Next page">&rarr;</button></div>' +
      '<div class="vote">' +
        '<button type="button" class="vote__start" data-vote-act="start">' + this.heartSvg + 'Vote for your favorite idol</button>' +
        '<div class="vote__bar" role="group" aria-label="Voting">' +
          '<p class="vote__hint">Tap the videos you like<small><b class="vote__n">0</b> selected</small></p>' +
          '<button type="button" class="vote__cancel" data-vote-act="cancel">Cancel</button>' +
          '<button type="button" class="vote__ok" data-vote-act="confirm" disabled>Confirm</button>' +
        '</div>' +
        '<p class="vote__thanks" role="status">Thanks! Your votes are in.</p>' +
      '</div></div>';
  },

  /* Staff wall. Same tiles as the gallery, without voting. Until Choose videos
     is confirmed, every video is shown. Done keeps only the ticked ones. */
  admin: function (DP) {
    return '<nav class="nav">' +
      '<button type="button" class="nav__out" data-admin-act="signout" title="Sign out">Sign out</button>' +
      '<button type="button" class="nav__pick" data-admin-act="choose">Choose videos</button>' +
      '</nav><div class="body"><div class="wall" data-grid></div>' +
      '<p class="wall__empty">Videos will appear here<small>as soon as they are ready</small></p>' +
      '<p class="wall__brand"><span class="brand-dot"></span>The debut wall &mdash; ' + DP.t('total') + ' videos' +
        '<span class="wall__hint"> &middot; Drag a video to change the order</span></p>' +
      '<div class="wall__pager">' +
        '<span class="wall__layouts wall__sort">' +
          '<button type="button" data-sort="custom" aria-pressed="true">My order</button>' +
          '<button type="button" data-sort="new" aria-pressed="false">Newest</button>' +
          '<button type="button" data-sort="liked" aria-pressed="false">Most liked</button>' +
        '</span>' +
        '<button data-act="page" data-dir="-1" aria-label="Previous page">&larr;</button>' +
        '<b class="pg"><input class="pg__in" data-page-in type="text" inputmode="numeric" autocomplete="off" maxlength="3" ' +
          'title="Type a page number" aria-label="Go to page" value="' + this.pad2(DP.state.page + 1) + '"> / ' + DP.t('pages2') + '</b>' +
        '<button data-act="page" data-dir="1" aria-label="Next page">&rarr;</button></div>' +
      '<p class="admin__note" role="status">Could not save to the cloud yet<small>This device shows your change. Try again when the connection is back.</small></p>' +
      '<div class="pickbar">' +
        '<p class="pickbar__hint">Tap the videos to show<small><b class="pickbar__n">0</b> selected</small></p>' +
        '<button type="button" class="pickbar__cancel" data-admin-act="cancel">Cancel</button>' +
        '<button type="button" class="pickbar__ok" data-admin-act="done">Done</button>' +
      '</div>' +
      /* Staff sign-in. Covers the wall until a staff account is signed in (Firebase only; see shared/store.js). */
      '<div class="gate" role="dialog" aria-label="Staff sign-in">' +
        '<p class="gate__wait">Checking sign-in&hellip;</p>' +
        '<form class="gate__form" data-gate-form novalidate>' +
          '<p class="eyebrow"><span class="brand-dot"></span>Staff only</p>' +
          '<h2 class="gate__title">Sign in to the<br>admin wall</h2>' +
          '<input class="gate__in" type="email" name="email" placeholder="Email" autocomplete="username" autocapitalize="off" spellcheck="false" aria-label="Email">' +
          '<input class="gate__in" type="password" name="password" placeholder="Password" autocomplete="current-password" aria-label="Password">' +
          '<button type="submit" class="gate__go">Sign in</button>' +
          '<p class="gate__msg" role="alert"></p>' +
        '</form>' +
      '</div></div>';
  },

  adminEditing: false,
  adminPicks: {},
  gate: { state: null, email: '' },     /* null = not asked yet; 'ok' | 'login' */
  gateAsk: 0,
  dragId: null,
  dragTimer: 0,
  dragArrow: null,

  pad2: function (n) { return (n < 10 ? '0' : '') + n; },

  /* The page number in the pager is a box: type 1, 01, 5 ... and press Enter to go straight there.
     A number past the end goes to the last page; anything else puts the current number back. */
  syncPageBox: function (root, DP) {
    var box = root.querySelector('[data-page-in]');
    if (box && box !== document.activeElement) box.value = this.pad2(DP.state.page + 1);
  },
  jumpPage: function (root, DP, box) {
    var n = parseInt(String(box.value).replace(/\D/g, ''), 10), self = this;
    if (!isNaN(n)) {
      n = Math.max(1, Math.min(DP.pages(), n));
      box.value = this.pad2(n);
      DP.setPage(n - 1);
    }
    /* once the page has turned (or if it did not), show the real page number again */
    setTimeout(function () { self.syncPageBox(root, DP); }, 1600);
  },

  /* Full-bleed video tile; the name sits in a lower-third, the heart at the bottom right. */
  tile: function (e, i, DP) {
    /* data-src, not src: stageTiles() starts the videos a few at a time. */
    return DP.entrySlot(e).replace('<video src="', '<video data-src="') +
      '<span class="g-lt">' + (e.latest ? '<i>New</i>' : '') + '<b>' + DP.esc(e.name) + '</b><em>' + e.dance.title + '</em></span>' +
      '<span class="heart" data-entry="' + e.entry + '" aria-label="Likes">' + this.heartSvg + '<b>0</b></span>' +
      '<span class="pick" aria-hidden="true"></span>';
  },

  /* Loading the wall. Twelve videos started at once share one link, so every tile stays empty
     until they have all downloaded a lot. Start WINDOW of them at a time instead: a tile shows
     its first picture as soon as it has one, and the next one starts then. Tiles still waiting
     show a soft shimmer. A tile that takes longer than SLOW ms stops holding up the others. */
  WINDOW: 4,
  SLOW: 6000,
  stageTiles: function (root) {
    var self = this, queue = [], active = 0;
    root.querySelectorAll('.tile video[data-src]').forEach(function (v) {
      if (v.getAttribute('src') || v.dataset.staged) return;   /* update() runs again and again */
      v.dataset.staged = '1';
      var tile = v.closest('.tile');
      if (tile) tile.classList.add('is-loading');
      queue.push(v);
    });
    function begin(v) {
      var freed = false, timer;
      function free() { if (freed) return; freed = true; active--; clearTimeout(timer); pump(); }
      function shown() {
        var tile = v.closest('.tile');
        if (tile) tile.classList.remove('is-loading');
        free();
      }
      active++;
      v.addEventListener('loadeddata', shown, { once: true });
      v.addEventListener('error', shown, { once: true });
      timer = setTimeout(free, self.SLOW);
      v.src = v.getAttribute('data-src');
    }
    function pump() {
      while (active < self.WINDOW && queue.length) {
        var v = queue.shift();
        if (root.contains(v)) begin(v);          /* the page may have changed while it waited */
      }
    }
    pump();
  },

  likes: function (id) {
    if (!this.counts) this.counts = this.readCounts();
    return Number(this.counts[id]) || 0;
  },

  empty: function () {
    return '';
  },

  /* ---------- result sound ----------
     The result video plays with sound. A browser may refuse that on a fresh
     page; the video then plays muted and a "Tap for sound" button appears.
     Any tap on the page turns the sound on. */
  resultSound: function (root) {
    var v = root.querySelector('.frame video');
    if (root._sndH) root.removeEventListener('pointerdown', root._sndH, true);
    root._sndH = null;
    delete root.dataset.silent;
    if (!v) return;
    var sync = function () {
      if (v.muted || v.paused) root.dataset.silent = '1';
      else delete root.dataset.silent;
    };
    ['playing', 'pause', 'volumechange'].forEach(function (ev) { v.addEventListener(ev, sync); });
    this.play(v, true);
    setTimeout(sync, 500);
    root._sndH = function () {
      if (!root.dataset.silent) return;
      v.muted = false;
      v.volume = 1;
      v.play().catch(function () {});
    };
    root.addEventListener('pointerdown', root._sndH, true);
  },

  /* ---------- gallery layout ----------
     The wall is fixed at 4 columns by 3 rows. */
  applyLayout: function (root) {
    var mode = window.DP ? DP.getSort() : 'new';
    root.querySelectorAll('.wall__sort [data-sort]').forEach(function (btn) {
      var on = btn.dataset.sort === mode;
      btn.classList.toggle('is-on', on);
      btn.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
  },

  bindGallery: function (root, DP) {
    var self = this;
    root.addEventListener('focusin', function (ev) {
      if (ev.target.matches && ev.target.matches('[data-page-in]')) ev.target.select();
    });
    root.addEventListener('input', function (ev) {
      if (ev.target.matches && ev.target.matches('[data-page-in]')) ev.target.value = ev.target.value.replace(/\D/g, '');
    });
    root.addEventListener('change', function (ev) {
      if (ev.target.matches && ev.target.matches('[data-page-in]')) self.jumpPage(root, DP, ev.target);
    });
    root.addEventListener('keydown', function (ev) {
      if (!ev.target.matches || !ev.target.matches('[data-page-in]')) return;
      ev.stopPropagation();                       /* core treats Enter in a field as "create" */
      if (ev.key === 'Enter') { self.jumpPage(root, DP, ev.target); ev.target.blur(); }
      else if (ev.key === 'Escape') { ev.target.value = self.pad2(DP.state.page + 1); ev.target.blur(); }
    });
    root.addEventListener('pointerdown', function () {
      self.audioOn = true;
      if (root.dataset.screen === 'gallery' && self.hotTile) self.hearTile(root, self.hotTile);
    }, true);
    root.addEventListener('pointerover', function (ev) {
      if (root.dataset.screen !== 'gallery' || ev.pointerType !== 'mouse') return;
      var tile = ev.target.closest && ev.target.closest('.tile');
      if (!tile || tile === self.hotTile) return;
      self.hotTile = tile;
      self.hearTile(root, tile);
    });
    root.addEventListener('pointerout', function (ev) {
      if (root.dataset.screen !== 'gallery') return;
      var tile = ev.target.closest && ev.target.closest('.tile');
      if (!tile || self.hotTile !== tile) return;
      var to = ev.relatedTarget;
      if (to && tile.contains(to)) return;
      self.hotTile = null;
      self.hearTile(root, null);
    });
    root.addEventListener('click', function (ev) {
      if (root.dataset.screen !== 'gallery') return;
      var rst = ev.target.closest && ev.target.closest('[data-reset-votes]');
      if (rst) { self.resetVotes(root, rst); return; }
      var sortBtn = ev.target.closest && ev.target.closest('.wall__sort [data-sort]');
      if (sortBtn) { DP.setSort(sortBtn.dataset.sort); return; }
      var vb = ev.target.closest && ev.target.closest('[data-vote-act]');
      if (vb) { self.voteAction(root, vb.dataset.voteAct); return; }
      var tile = ev.target.closest && ev.target.closest('.tile[data-entry]');
      if (!tile || !self.voting) return;
      self.togglePick(root, tile.dataset.entry);
    });
    root.addEventListener('pointerdown', function () { if (self.voting) self.armIdle(root); }, true);
  },

  /* ---------- staff sign-in ----------
     Without Firebase there is nothing to protect, so the wall opens as before. With Firebase, the wall stays
     covered until a Firebase Authentication account that is listed in the admins collection is signed in.
     This cover only keeps visitors out of the way: what actually stops others from changing the wall is the
     Firestore rule on config/adminShow (firebase/firestore.rules), which checks the same list. */
  gateSet: function (root, state, email) {
    this.gate = { state: state, email: email || '' };
    root.dataset.gate = state;
    var out = root.querySelector('.nav__out');
    if (out) out.title = email ? 'Sign out ' + email : 'Sign out';
    this.paintAdmin(root);
  },

  gateInit: function (root, DP) {
    var self = this, auth = window.DP_STORE && DP_STORE.auth;
    if (!auth || !auth.required) { root.dataset.gate = 'ok'; root.dataset.gateOff = '1'; return; }
    if (this.gate.state === 'ok') { this.gateSet(root, 'ok', this.gate.email); return; }
    root.dataset.gate = 'checking';
    var asked = ++this.gateAsk || (this.gateAsk = 1);
    auth.check().then(function (staff) {
      if (asked !== self.gateAsk || !root.isConnected) return;
      self.gateSet(root, staff ? 'ok' : 'login', staff && staff.email);
      if (!staff) self.gateFocus(root);
    });
  },

  gateFocus: function (root) {
    var el = root.querySelector('.gate__in');
    if (el) setTimeout(function () { try { el.focus(); } catch (e) { /* ignore */ } }, 50);
  },

  gateMessage: function (e) {
    var c = e && e.code || '';
    if (c === 'dp/not-admin') return 'This account is not on the staff list.';
    if (/invalid-credential|wrong-password|user-not-found|invalid-email|missing-password|missing-email/.test(c)) return 'Email or password is not right.';
    if (/too-many-requests/.test(c)) return 'Too many tries. Wait a minute and try again.';
    if (/user-disabled/.test(c)) return 'This account is disabled.';
    if (/network|timed out/i.test(c + ' ' + (e && e.message || ''))) return 'Cannot reach the server. Check the connection and try again.';
    return 'Could not sign in.';
  },

  gateSubmit: function (root, DP, form) {
    var self = this, msg = form.querySelector('.gate__msg'), go = form.querySelector('.gate__go');
    var email = form.elements.email.value.trim(), pass = form.elements.password.value;
    msg.textContent = '';
    if (!email || !pass) { msg.textContent = 'Enter your email and password.'; return; }
    go.disabled = true; form.dataset.busy = '1';
    DP_STORE.auth.signIn(email, pass).then(function (staff) {
      form.reset();
      self.gateSet(root, 'ok', staff && staff.email);
    }, function (e) {
      if (window.console) console.warn('admin: sign-in failed', e && e.code || e);
      msg.textContent = self.gateMessage(e);
      form.elements.password.value = '';
    }).then(function () { go.disabled = false; delete form.dataset.busy; });
  },

  /* ---------- reorder by dragging ----------
     Native drag and drop (a mouse or a pen; touch screens do not start a drag). The picked-up tile is
     remembered in this.dragId and not in the event, because turning the page removes it from the page
     and its dragend never arrives. Holding a tile over the page arrows turns the page. */
  dragEnd: function (root) {
    this.dragId = null;
    clearInterval(this.dragTimer); this.dragTimer = 0; this.dragArrow = null;
    delete root.dataset.drag;
    root.querySelectorAll('.tile.is-dragging, .tile.is-over').forEach(function (t) { t.classList.remove('is-dragging', 'is-over'); });
  },

  bindDrag: function (root, DP) {
    var self = this;
    function ours() { return root.dataset.screen === 'admin'; }
    root.addEventListener('dragstart', function (ev) {
      if (!ours()) return;
      var tile = ev.target.closest && ev.target.closest('.tile[data-entry]');
      if (!tile || !self.canReorder(root)) { ev.preventDefault(); return; }
      self.dragId = String(tile.dataset.entry);
      ev.dataTransfer.effectAllowed = 'move';
      try { ev.dataTransfer.setData('text/plain', self.dragId); } catch (e) { /* ignore */ }
      tile.classList.add('is-dragging');
      root.dataset.drag = 'on';
    });
    function over(ev) {
      if (!ours() || self.dragId == null) return;
      var arrow = ev.target.closest && ev.target.closest('.wall__pager [data-act="page"]');
      var tile = ev.target.closest && ev.target.closest('.tile');
      root.querySelectorAll('.tile.is-over').forEach(function (t) { if (t !== tile) t.classList.remove('is-over'); });
      if (arrow !== self.dragArrow) {                   /* leaving or entering an arrow: (re)start the page timer */
        clearInterval(self.dragTimer); self.dragTimer = 0; self.dragArrow = arrow || null;
        if (arrow) {
          var dir = parseInt(arrow.dataset.dir, 10);
          self.dragTimer = setInterval(function () { DP.turn(dir); }, 900);
        }
      }
      if (tile && tile.dataset.entry !== self.dragId) tile.classList.add('is-over');
      if (tile || arrow) { ev.preventDefault(); ev.dataTransfer.dropEffect = tile ? 'move' : 'none'; }
    }
    root.addEventListener('dragenter', over);
    root.addEventListener('dragover', over);
    root.addEventListener('dragleave', function (ev) {
      if (!ours()) return;
      var tile = ev.target.closest && ev.target.closest('.tile');
      if (tile && !(ev.relatedTarget && tile.contains(ev.relatedTarget))) tile.classList.remove('is-over');
    });
    root.addEventListener('drop', function (ev) {
      if (!ours() || self.dragId == null) return;
      var tile = ev.target.closest && ev.target.closest('.tile');
      var src = self.dragId;
      ev.preventDefault();
      self.dragEnd(root);
      if (!tile) return;
      var dst = tile.dataset.entry ? String(tile.dataset.entry) : null;      /* an empty slot = the end */
      delete root.dataset.adminSave;
      Promise.resolve(DP.moveAdmin(src, dst)).then(null, function (e) {
        if (window.console) console.warn('admin: could not save the new order', e);
        root.dataset.adminSave = 'failed';
      });
    });
    root.addEventListener('dragend', function () { if (ours()) self.dragEnd(root); });
    /* a drag that ended where no event reached us (the tile was removed by a page turn): the mouse is back */
    root.addEventListener('pointermove', function () { if (self.dragId != null) self.dragEnd(root); });
  },

  canReorder: function (root) {
    return root.dataset.gate === 'ok' && !!window.DP && DP.adminCanReorder();
  },

  bindAdmin: function (root, DP) {
    var self = this;
    this.bindDrag(root, DP);
    root.addEventListener('submit', function (ev) {
      if (root.dataset.screen !== 'admin' || !ev.target.matches || !ev.target.matches('[data-gate-form]')) return;
      ev.preventDefault();
      self.gateSubmit(root, DP, ev.target);
    });
    root.addEventListener('focusin', function (ev) {
      if (root.dataset.screen !== 'admin') return;
      if (ev.target.matches && ev.target.matches('[data-page-in]')) ev.target.select();
    });
    root.addEventListener('input', function (ev) {
      if (root.dataset.screen !== 'admin') return;
      if (ev.target.matches && ev.target.matches('[data-page-in]')) ev.target.value = ev.target.value.replace(/\D/g, '');
    });
    root.addEventListener('change', function (ev) {
      if (root.dataset.screen !== 'admin') return;
      if (ev.target.matches && ev.target.matches('[data-page-in]')) self.jumpPage(root, DP, ev.target);
    });
    root.addEventListener('keydown', function (ev) {
      if (root.dataset.screen !== 'admin') return;
      if (!ev.target.matches || !ev.target.matches('[data-page-in]')) return;
      ev.stopPropagation();
      if (ev.key === 'Enter') { self.jumpPage(root, DP, ev.target); ev.target.blur(); }
      else if (ev.key === 'Escape') { ev.target.value = self.pad2(DP.state.page + 1); ev.target.blur(); }
    });
    root.addEventListener('pointerdown', function () {
      if (root.dataset.screen !== 'admin') return;
      self.audioOn = true;
      if (self.hotTile) self.hearTile(root, self.hotTile);
    }, true);
    root.addEventListener('pointerover', function (ev) {
      if (root.dataset.screen !== 'admin' || ev.pointerType !== 'mouse') return;
      var tile = ev.target.closest && ev.target.closest('.tile');
      if (!tile || tile === self.hotTile) return;
      self.hotTile = tile;
      self.hearTile(root, tile);
    });
    root.addEventListener('pointerout', function (ev) {
      if (root.dataset.screen !== 'admin') return;
      var tile = ev.target.closest && ev.target.closest('.tile');
      if (!tile || self.hotTile !== tile) return;
      var to = ev.relatedTarget;
      if (to && tile.contains(to)) return;
      self.hotTile = null;
      self.hearTile(root, null);
    });
    root.addEventListener('click', function (ev) {
      if (root.dataset.screen !== 'admin') return;
      var sortBtn = ev.target.closest && ev.target.closest('.wall__sort [data-sort]');
      if (sortBtn) { DP.setSort(sortBtn.dataset.sort); return; }
      var act = ev.target.closest && ev.target.closest('[data-admin-act]');
      if (act) { self.adminAction(root, DP, act.dataset.adminAct); return; }
      var tile = ev.target.closest && ev.target.closest('.tile[data-entry]');
      if (!tile || !self.adminEditing || root.dataset.gate !== 'ok') return;
      var id = String(tile.dataset.entry);
      if (self.adminPicks[id]) delete self.adminPicks[id];
      else self.adminPicks[id] = true;
      self.paintAdmin(root);
    });
  },

  adminAction: function (root, DP, what) {
    var self = this;
    if (what === 'signout') {
      this.adminEditing = false;
      this.adminPicks = {};
      this.dragEnd(root);
      DP.setAdminEdit(false);
      Promise.resolve(DP_STORE.auth.signOut()).then(null, function (e) {
        if (window.console) console.warn('admin: sign-out failed', e);
      }).then(function () {
        self.gateSet(root, 'login');
        self.gateFocus(root);
      });
      return;
    }
    if (root.dataset.gate !== 'ok') return;                 /* the sign-in cover is up: nothing to do behind it */
    if (what === 'choose') {
      this.adminPicks = {};
      var saved = DP.adminShown();
      if (saved) saved.forEach(function (id) { self.adminPicks[String(id)] = true; });
      this.adminEditing = true;
      delete root.dataset.adminSave;
      DP.setAdminEdit(true);
    } else if (what === 'cancel') {
      this.adminEditing = false;
      this.adminPicks = {};
      DP.setAdminEdit(false);
    } else if (what === 'done') {
      var saving = DP.writeAdminShow(DP.adminMerge(this.adminPicks));
      delete root.dataset.adminSave;
      Promise.resolve(saving).then(null, function (e) {
        if (window.console) console.warn('admin: could not save the chosen videos', e);
        root.dataset.adminSave = 'failed';
      });
      this.adminEditing = false;
      this.adminPicks = {};
      DP.setAdminEdit(false);
    }
  },

  paintAdmin: function (root) {
    var self = this;
    var n = Object.keys(this.adminPicks).length;
    if (this.adminEditing) root.dataset.pick = 'on';
    else delete root.dataset.pick;
    root.querySelectorAll('.tile[data-entry]').forEach(function (t) {
      t.classList.toggle('is-picked', !!(self.adminEditing && self.adminPicks[String(t.dataset.entry)]));
    });
    var out = root.querySelector('.pickbar__n');
    if (out) out.textContent = String(n);
    /* Tiles can be dragged when the order may be changed (My order, videos chosen, not ticking). */
    var can = this.canReorder(root);
    if (can) root.dataset.reorder = 'on'; else delete root.dataset.reorder;
    root.querySelectorAll('.tile[data-entry]').forEach(function (t) {
      if (can) t.setAttribute('draggable', 'true'); else t.removeAttribute('draggable');
    });
  },

  /* ---------- votes ----------
     Browsing does not open a video. Vote mode ("Vote for your favorite idol")
     is the only time a tap does anything: it picks or un-picks videos, and
     Confirm adds one vote to each picked video. The screen is shared, so
     nothing is remembered per person: a video is picked once per Confirm. Without Firebase the totals stay in this
     browser. With a config in shared/firebase-config.js the same Confirm also
     adds 1 per video in Firestore. */
  readCounts: function () {
    try {
      var v = JSON.parse(localStorage.getItem('dp-vote-counts') || '{}');
      return v && typeof v === 'object' ? v : {};
    } catch (e) { return {}; }
  },

  writeCounts: function () {
    try { localStorage.setItem('dp-vote-counts', JSON.stringify(this.counts || {})); } catch (e) { /* ignore */ }
  },

  paintHearts: function (root) {
    var self = this;
    root.querySelectorAll('.heart').forEach(function (btn) {
      var id = btn.dataset.entry;
      var n = self.counts && self.counts[id];
      var count = Number(n) || 0;
      var on = count > 0;
      btn.classList.toggle('is-on', on);
      btn.setAttribute('aria-pressed', on ? 'true' : 'false');
      var label = btn.querySelector('b');
      if (label) label.textContent = String(count);
    });
  },

  /* One listener on the whole votes collection: every video's total stays
     current, which "Most liked" needs, not only the ones on this page. */
  watchVotes: function (root) {
    var self = this;
    if (!this.db || this.watching) return;
    this.watching = true;
    this.db.collection('votes').onSnapshot(function (snap) {
      /* Firebase is the truth: start from what the collection holds now, so a video whose votes document was
         deleted goes back to 0 (a total kept in this browser from earlier would otherwise stay on screen). */
      var next = {};
      snap.forEach(function (doc) { next[doc.id] = Number(doc.data().count) || 0; });
      self.counts = next;
      self.writeCounts();
      self.paintHearts(root);
      if (window.DP && DP.getSort() === 'liked') DP.setSort('liked', true);
    }, function () { self.watching = false; });
  },

  /* Staff tool for test runs. Press twice within 4 seconds. Clears the totals
     kept in this browser. Totals stored in Firebase are cleared in the Firebase
     console (the rules only let a client move a count by 1). */
  resetVotes: function (root, btn) {
    var self = this;
    var label = 'Reset votes';
    var cfg = window.DP_FIREBASE;
    clearTimeout(this.resetTimer);
    if (cfg && cfg.apiKey && cfg.projectId) {
      btn.textContent = 'Votes are in Firebase: delete the votes collection there';
      this.resetTimer = setTimeout(function () { btn.textContent = label; }, 5000);
      return;
    }
    if (!btn.hasAttribute('data-armed')) {
      btn.setAttribute('data-armed', '');
      btn.textContent = 'Tap again to reset';
      this.resetTimer = setTimeout(function () {
        btn.removeAttribute('data-armed');
        btn.textContent = label;
      }, 4000);
      return;
    }
    btn.removeAttribute('data-armed');
    this.counts = {};
    this.picks = {};
    try { localStorage.removeItem('dp-vote-counts'); } catch (e) { /* ignore */ }
    this.paintHearts(root);
    this.paintVote(root);
    if (window.DP) DP.setSort(DP.getSort(), true);
    btn.textContent = 'Votes reset';
    this.resetTimer = setTimeout(function () { btn.textContent = label; }, 1800);
  },

  voting: false,
  picks: {},
  idleTimer: null,
  thanksTimer: null,

  voteAction: function (root, what) {
    if (what === 'start') {
      this.voting = true;
      this.picks = {};
      this.armIdle(root);
      this.paintVote(root);
    } else if (what === 'cancel') {
      this.endVote(root);
    } else if (what === 'confirm') {
      this.confirmVotes(root);
    }
  },

  endVote: function (root, quiet) {
    this.voting = false;
    this.picks = {};
    clearTimeout(this.idleTimer);
    if (!quiet) this.paintVote(root);
    else root.dataset.vote = 'off';
  },

  /* A forgotten vote screen falls back to browsing after a minute. */
  armIdle: function (root) {
    var self = this;
    clearTimeout(this.idleTimer);
    this.idleTimer = setTimeout(function () { self.endVote(root); }, this.voteIdleMs);
  },

  togglePick: function (root, id) {
    if (this.picks[id]) delete this.picks[id];
    else this.picks[id] = true;
    this.paintVote(root);
  },

  paintVote: function (root) {
    var self = this;
    var n = Object.keys(this.picks).length;
    root.dataset.vote = this.voting ? 'on' : 'off';
    root.querySelectorAll('.tile[data-entry]').forEach(function (t) {
      var id = t.dataset.entry;
      t.classList.toggle('is-picked', !!self.picks[id]);
    });
    var out = root.querySelector('.vote__n');
    if (out) out.textContent = String(n);
    var ok = root.querySelector('.vote__ok');
    if (ok) ok.disabled = n === 0;
  },

  confirmVotes: function (root) {
    var self = this;
    var ids = Object.keys(this.picks);
    if (!ids.length) return;
    if (!this.counts) this.counts = this.readCounts();
    ids.forEach(function (id) {
      self.counts[id] = (Number(self.counts[id]) || 0) + 1;
    });
    this.writeCounts();
    this.pushRemote(ids);
    this.endVote(root);
    if (window.DP && DP.getSort() === 'liked') DP.setSort('liked', true);
    root.dataset.thanks = '1';
    clearTimeout(this.thanksTimer);
    this.thanksTimer = setTimeout(function () { delete root.dataset.thanks; }, 3200);
  },

  /* One transaction per video; a failed one is taken back locally. */
  pushRemote: function (ids) {
    var self = this;
    var remote = this.db && window.firebase && firebase.auth && firebase.auth().currentUser;
    if (!remote) return;
    ids.forEach(function (id) {
      var ref = self.db.collection('votes').doc(id);
      self.db.runTransaction(function (tx) {
        return tx.get(ref).then(function (snap) {
          if (!snap.exists) { tx.set(ref, { count: 1 }); return; }
          tx.update(ref, { count: (Number(snap.data().count) || 0) + 1 });
        });
      }).catch(function () {
        self.counts[id] = Math.max(0, (Number(self.counts[id]) || 1) - 1);
        self.writeCounts();
      });
    });
  },

  /* Draws a scannable QR for this screen's video. Loaded only here. */
  paintQr: function (root, link) {
    var vid = root.querySelector('.frame video');
    var src = link != null ? link : (vid && vid.getAttribute('src'));
    var box = root.querySelector('[data-qr]');
    if (!box) return;
    if (!src) { box.innerHTML = ''; return; }
    var url = new URL(src, location.href).href;
    /* a finished video lives at .../v/<token>/output.mp4; the QR opens the page next to it (.../v/<token>/):
       a preview and a download button. Any other address (the example clips) is encoded as it is. */
    url = url.replace(/(\/v\/[A-Za-z0-9_-]+\/)output\.mp4(?=$|[?#])/, '$1');
    var draw = function () {
      if (typeof qrcode !== 'function') return;
      var qr = qrcode(0, 'M');
      qr.addData(url);
      qr.make();
      box.innerHTML = qr.createSvgTag({ cellSize: 4, margin: 0, scalable: true });
    };
    if (typeof qrcode === 'function') { draw(); return; }
    var s = document.createElement('script');
    s.src = 'shared/qrcode.js';
    s.onload = draw;
    document.head.appendChild(s);
  },

  /* ---------- result station: search -> video ----------
     The list comes from DP_STORE.watch (newest 300 rows, live). Typing filters
     it by ID or name. A full 5-digit ID that is not in the list (an old row)
     is looked up with DP_STORE.get. A row shows its video from row.videoUrl.
     A row without videoUrl yet is "pending": the screen asks the store again
     every few seconds and switches over when it appears. */
  legacyEntry: function () {
    return !!new URLSearchParams(location.search).get('entry');
  },

  setLook: function (root, look) {
    root.dataset.look = look;
    this.armIdle(root);
  },

  armIdle: function (root) {
    var self = this, look = root.dataset.look;
    clearTimeout(this.idleT);
    if (look === 'wait' || this.legacyEntry()) return;
    var raw = new URLSearchParams(location.search).get('idle');
    var sec = raw === null ? (look === 'ask' ? 60 : look === 'pending' ? 300 : 90) : Number(raw);
    if (!(sec > 0)) return;
    if (look === 'ask' && !this.q) return;
    this.idleT = setTimeout(function () { self.toAsk(root); }, sec * 1000);
  },

  askInit: function (root, DP) {
    var self = this;
    this.q = '';
    this.hi = -1;
    this.token = 0;
    this.rows = this.rows || null;
    root.querySelectorAll('video').forEach(function (v) { v.muted = true; });
    if (!root._askBound) {
      root._askBound = true;
      var box = root.querySelector('[data-q]');
      box.addEventListener('input', function () {
        self.q = box.value.trim();
        self.hi = -1;
        self.paintList(root);
        self.armIdle(root);
      });
      box.addEventListener('keydown', function (ev) {
        /* core.js treats Enter in a text box as "Create"; keep it out of here. */
        ev.stopPropagation();
        if (ev.key === 'Enter') self.submit(root);
        else if (ev.key === 'ArrowDown') self.moveHi(root, 1);
        else if (ev.key === 'ArrowUp') self.moveHi(root, -1);
        else if (ev.key === 'Escape') { box.value = ''; self.q = ''; self.hi = -1; self.paintList(root); }
        else return;
        ev.preventDefault();
      });
      root.addEventListener('click', function (ev) {
        var b = ev.target.closest && ev.target.closest('[data-k]');
        if (b) { self.toAsk(root); return; }
        var li = ev.target.closest && ev.target.closest('[data-id]');
        if (li && root.dataset.look === 'ask') self.open(root, li.dataset.id);
      });
      root.addEventListener('pointerdown', function (ev) {
        self.armIdle(root);
        if (root.dataset.look === 'ask' && !(ev.target.closest && ev.target.closest('[data-id]'))) {
          setTimeout(function () { box.focus(); }, 0);
        }
      }, true);
      /* A key pressed while nothing is focused goes to the search box. */
      document.addEventListener('keydown', function (ev) {
        if (root.dataset.screen !== 'mine' || root.dataset.look !== 'ask') return;
        if (ev.ctrlKey || ev.metaKey || ev.altKey || ev.key.length !== 1) return;
        if (document.activeElement !== box) box.focus();
      });
      setInterval(function () {
        if (root.dataset.screen === 'mine' && root.dataset.look === 'ask') self.paintList(root);
      }, 20000);
    }
    /* Old link: index.html?s=mine&entry=142 shows that gallery video at once. */
    if (this.legacyEntry()) {
      this.setLook(root, 'found');
      this.resultSound(root);
      this.paintQr(root);
      return;
    }
    /* index.html?s=mine&id=12345 opens that ID straight away. */
    var pre = DP.state.id;
    this.clearPerson();
    this.setLook(root, 'ask');
    this.paintList(root);
    this.focusBox(root);
    if (this.unwatch) this.unwatch();
    this.listErr = false;
    this.unwatch = DP_STORE.watch(function (rows, err) {
      if (err) { self.listErr = true; self.paintList(root); return; }
      self.listErr = false;
      self.rows = rows;
      if (root.dataset.look === 'ask') self.paintList(root);
    }, 300);
    if (pre) this.open(root, pre);
  },

  /* ---------- photo station ---------- */
  initUpload: function (root, DP) {
    var self = this, files = [], busy = false;
    var name = root.querySelector('[data-up-name]'), next = root.querySelector('[data-up-next]');
    var msg = root.querySelector('[data-up-msg]'), msg2 = root.querySelector('[data-up-msg2]');
    var drop = root.querySelector('[data-drop]'), pick = root.querySelector('[data-file]');
    var pics = root.querySelector('[data-pics]'), send = root.querySelector('[data-up-send]');
    var LIMIT = 10, MB = 20, OK = /^image\/(jpeg|png|webp)$/;
    function look(v) { root.dataset.look = v; }
    function say(el, text, bad) { el.textContent = text; el.classList.toggle('is-bad', !!bad); }
    function paint() {
      pics.innerHTML = files.map(function (f, i) {
        return '<li><img alt="" src="' + f.url + '"><button type="button" data-rm="' + i + '" aria-label="Remove photo ' + (i + 1) + '">&times;</button></li>';
      }).join('');
      send.disabled = busy || !files.length;
      say(msg2, files.length ? files.length + (files.length === 1 ? ' photo' : ' photos') + ' ready' : '', false);
    }
    function add(list) {
      var bad = '';
      Array.prototype.forEach.call(list, function (f) {
        if (!OK.test(f.type)) { bad = f.name + ' is not a JPEG, PNG or WebP image.'; return; }
        if (f.size > MB * 1024 * 1024) { bad = f.name + ' is larger than ' + MB + ' MB.'; return; }
        if (files.length >= LIMIT) { bad = 'At most ' + LIMIT + ' photos.'; return; }
        files.push({ file: f, url: URL.createObjectURL(f) });
      });
      paint();
      if (bad) say(msg2, bad, true);
    }
    function reset() {
      (self.sentPics || []).forEach(function (f) { URL.revokeObjectURL(f.url); });
      self.sentPics = [];
      root.querySelector('[data-up-grid]').innerHTML = '';
      files.forEach(function (f) { URL.revokeObjectURL(f.url); });
      files = []; busy = false; name.value = ''; next.disabled = true;
      say(msg, '', false); paint(); look('name'); name.focus();
    }
    name.addEventListener('input', function () {
      var clean = DP.cleanName(name.value);
      if (clean !== name.value) { say(msg, 'English letters only (A\u2013Z).', true); name.value = clean; }
      else say(msg, '', false);
      next.disabled = !clean;
    });
    function toPhotos() {
      if (!name.value) return;
      look('photos');
      self.upName = name.value;
    }
    next.addEventListener('click', toPhotos);
    name.addEventListener('keydown', function (ev) { if (ev.key === 'Enter') toPhotos(); });
    root.querySelector('[data-up-back]').addEventListener('click', function () { look('name'); name.focus(); });
    drop.addEventListener('click', function () { pick.click(); });
    drop.addEventListener('keydown', function (ev) { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); pick.click(); } });
    pick.addEventListener('change', function () { add(pick.files); pick.value = ''; });
    ['dragenter', 'dragover'].forEach(function (n) {
      drop.addEventListener(n, function (ev) { ev.preventDefault(); drop.classList.add('is-over'); });
    });
    ['dragleave', 'drop'].forEach(function (n) {
      drop.addEventListener(n, function (ev) { ev.preventDefault(); drop.classList.remove('is-over'); });
    });
    drop.addEventListener('drop', function (ev) { if (ev.dataTransfer) add(ev.dataTransfer.files); });
    /* a photo dropped beside the box must not make the browser open it */
    ['dragover', 'drop'].forEach(function (n) { window.addEventListener(n, function (ev) { ev.preventDefault(); }); });
    pics.addEventListener('click', function (ev) {
      var b = ev.target.closest && ev.target.closest('[data-rm]');
      if (!b || busy) return;
      var gone = files.splice(Number(b.dataset.rm), 1)[0];
      if (gone) URL.revokeObjectURL(gone.url);
      paint();
    });
    var prog = root.querySelector('[data-up-prog]'), bar = root.querySelector('[data-up-prog-bar]');
    function mb(n) { return (n / 1048576).toFixed(n >= 10485760 ? 0 : 1); }
    send.addEventListener('click', function () {
      if (busy || !files.length) return;
      busy = true; send.disabled = true; send.textContent = 'Uploading\u2026';
      prog.hidden = false; bar.style.width = '0%';
      say(msg2, 'Uploading\u2026 0%', false);
      var sent = files.slice();
      DP_STORE.bridge.register(self.upName, sent.map(function (f) { return f.file; }), function (done, total) {
        var pct = Math.min(100, Math.round(done * 100 / total));
        bar.style.width = pct + '%';
        say(msg2, done >= total ? 'Saving\u2026' : 'Uploading ' + pct + '% \u00b7 ' + mb(done) + ' of ' + mb(total) + ' MB', false);
      }).then(function (r) {
        root.querySelector('[data-up-who]').textContent = r.name;
        root.querySelector('[data-up-id]').textContent = r.id;
        root.style.setProperty('--name-len', Math.max(4, String(r.name).length));
        var n = sent.length;       /* the photos stay on screen on the right: proof that they arrived */
        var grid = root.querySelector('[data-up-grid]');
        grid.className = 'up__grid up__grid--' + (n === 1 ? 1 : n <= 4 ? 2 : 3);
        grid.innerHTML = sent.map(function (f) { return '<li><img alt="" src="' + f.url + '"></li>'; }).join('');
        root.querySelector('[data-up-cap]').textContent =
          n + (n === 1 ? ' photo' : ' photos') + ' received \u00b7 ' + mb(r.bytes) + ' MB \u00b7 ' + Math.max(1, Math.round(r.seconds)) + ' s';
        files = []; busy = false; send.textContent = 'Upload'; prog.hidden = true;
        look('done');
        self.sentPics = sent;
      }).catch(function (e) {
        busy = false; send.textContent = 'Upload'; prog.hidden = true; paint();
        say(msg2, e && e.status && e.status < 500 && e.message ? e.message : 'No connection. Please try again.', true);
      });
    });
    root.querySelector('[data-up-again]').addEventListener('click', reset);
    look('name');
    name.focus();
  },

  /* ---------- selection list ---------- */
  initWho: function (root, DP) {
    var self = this, rows = null, q = '', hi = -1, failed = false;
    var box = root.querySelector('[data-q]'), list = root.querySelector('[data-list]');
    var msg = root.querySelector('[data-msg]'), count = root.querySelector('[data-count]');
    function hits() {
      var s = q.toLowerCase();
      return (rows || []).filter(function (r) { return !s || r.id.indexOf(s) >= 0 || String(r.name).toLowerCase().indexOf(s) >= 0; });
    }
    function paint() {
      var all = rows || [], found = hits(), text = '';
      if (failed && !rows) text = 'Cannot load the list. Check the connection.';
      else if (rows && !all.length) text = 'No one is waiting. Add your photos at the photo station first.';
      else if (rows && !found.length) text = 'No match. Did you add your photos at the photo station?';
      if (hi >= found.length) hi = found.length - 1;
      list.innerHTML = found.map(function (r, i) {
        return '<li data-id="' + DP.esc(r.id) + '" data-name="' + DP.esc(r.name) + '"' + (i === hi ? ' class="is-hi"' : '') + '>' +
          '<b>' + DP.esc(r.name) + '</b><span class="list__id">' + DP.esc(r.id) + '</span>' +
          '<span class="list__dn"></span><span class="list__ago">added ' + self.ago(r.at) + '</span></li>';
      }).join('');
      msg.textContent = text;
      count.textContent = rows ? (q ? found.length + ' of ' + all.length : all.length + ' waiting') : '';
      var on = list.querySelector('.is-hi');
      if (on && on.scrollIntoView) on.scrollIntoView({ block: 'nearest' });
    }
    function open(id, name) {
      if (!id) return;
      location.href = '?c=' + DP.params.c + '&s=setup&id=' + encodeURIComponent(id) + '&name=' + encodeURIComponent(name || '');
    }
    function load() {
      DP_STORE.bridge.waiting().then(function (r) { rows = r; failed = false; paint(); },
        function () { failed = true; paint(); });
    }
    box.addEventListener('input', function () { q = box.value.trim(); hi = -1; paint(); });
    box.addEventListener('keydown', function (ev) {
      var n = hits().length;
      if (ev.key === 'ArrowDown' && n) { hi = Math.min(n - 1, hi + 1); paint(); ev.preventDefault(); }
      else if (ev.key === 'ArrowUp' && n) { hi = Math.max(0, hi - 1); paint(); ev.preventDefault(); }
      else if (ev.key === 'Enter') {
        var found = hits(), pick = found[hi >= 0 ? hi : 0];
        if (pick && (hi >= 0 || found.length === 1 || /^[1-9]\d{4}$/.test(q))) open(pick.id, pick.name);
      }
    });
    list.addEventListener('click', function (ev) {
      var li = ev.target.closest && ev.target.closest('[data-id]');
      if (li) open(li.dataset.id, li.dataset.name);
    });
    document.addEventListener('keydown', function (ev) {
      if (ev.ctrlKey || ev.metaKey || ev.altKey || ev.key.length !== 1) return;
      if (document.activeElement !== box) box.focus();
    });
    paint();
    load();
    setInterval(load, 5000);
    box.focus();
  },

  focusBox: function (root) {
    var box = root.querySelector('[data-q]');
    if (!box) return;
    box.value = this.q || '';
    box.focus();
  },

  clearPerson: function () {
    var S = window.DP.state;
    S.id = ''; S.name = ''; S.dance = null; S.hair = null; S.outfit = null;
  },

  ago: function (ms) {
    if (!ms) return '';
    var m = Math.max(0, Math.floor((Date.now() - ms) / 60000));
    if (m < 1) return 'just now';
    if (m < 60) return m + ' min ago';
    var h = Math.floor(m / 60);
    if (h < 24) return h + ' hr ago';
    var d = Math.floor(h / 24);
    return d + (d === 1 ? ' day ago' : ' days ago');
  },

  matches: function () {
    var q = (this.q || '').toLowerCase(), rows = this.rows || [];
    if (!q) return rows;
    return rows.filter(function (r) {
      return r.id.indexOf(q) >= 0 || String(r.name || '').toLowerCase().indexOf(q) >= 0;
    });
  },

  paintList: function (root) {
    var DP = window.DP, self = this, list = root.querySelector('[data-list]');
    if (!list) return;
    var all = this.rows, hits = all ? this.matches() : [];
    var msg = '';
    if (this.listErr && !all) msg = 'Cannot load the list. You can still type a 5-digit ID.';
    else if (all && !all.length) msg = 'No one has created a video yet.';
    else if (all && !hits.length) msg = /^[1-9]\d{4}$/.test(this.q) ? 'Not in the recent list. Press Enter to look up this ID.' : 'No match.';
    if (this.hi >= hits.length) this.hi = hits.length - 1;
    list.innerHTML = hits.map(function (r, i) {
      var d = DP.byId(DP.data.dances, r.dance);
      var ready = !!(r.videoUrl) || r.status === 'done';
      return '<li data-id="' + DP.esc(r.id) + '"' + (i === self.hi ? ' class="is-hi"' : '') + '>' +
        '<b>' + DP.esc(r.name) + '</b>' +
        '<span class="list__id">' + DP.esc(r.id) + '</span>' +
        '<span class="list__dn">' + (d ? DP.esc(d.short) : '') + '</span>' +
        '<span class="list__ago">created ' + self.ago(r.createdAt) + '</span>' +
        '<i class="list__st' + (ready ? ' is-ready' : '') + '" title="' + (ready ? 'Video ready' : 'Being made') + '"></i>' +
      '</li>';
    }).join('');
    var m = root.querySelector('[data-msg]');
    m.textContent = msg;
    m.classList.toggle('is-bad', false);
    root.querySelector('[data-count]').textContent = all ? (this.q ? hits.length + ' of ' + all.length : all.length + ' total') : '';
    var hi = list.querySelector('.is-hi');
    if (hi && hi.scrollIntoView) hi.scrollIntoView({ block: 'nearest' });
  },

  moveHi: function (root, dir) {
    var n = this.matches().length;
    if (!n) return;
    this.hi = Math.max(0, Math.min(n - 1, (this.hi < 0 ? (dir > 0 ? 0 : n - 1) : this.hi + dir)));
    this.paintList(root);
  },

  say: function (root, text, bad) {
    var m = root.querySelector('[data-msg]');
    m.textContent = text;
    m.classList.toggle('is-bad', !!bad);
  },

  submit: function (root) {
    var q = this.q || '';
    if (!q) return;
    if (/^[1-9]\d{4}$/.test(q)) { this.open(root, q); return; }
    var hits = this.matches();
    if (!hits.length) return;
    this.open(root, hits[this.hi >= 0 ? this.hi : 0].id);
  },

  /* Show one participant: from the live list if present, else look the ID up. */
  open: function (root, id) {
    var self = this, rows = this.rows || [], i, row = null;
    if (DP_STORE.validId(id) !== id) return;
    for (i = 0; i < rows.length; i++) if (rows[i].id === id) row = rows[i];
    if (row) { this.show(root, id, row); return; }
    var token = ++this.token;
    this.setLook(root, 'wait');
    this.say(root, 'Looking for ' + id + '…');
    DP_STORE.get(id).then(function (r) {
      if (token !== self.token) return;
      if (!r) {
        self.setLook(root, 'ask');
        self.say(root, 'No one has the ID ' + id + '. Check the number and try again.', true);
        return;
      }
      self.show(root, id, r);
    }).catch(function () {
      if (token !== self.token) return;
      self.setLook(root, 'ask');
      self.say(root, 'No connection. Please try again.', true);
    });
  },

  /* The video address of a row. The field is videoUrl; a few other spellings are
     accepted. Spaces and quotes around the value are ignored. Only an https
     address or a path on this site is used (not gs:// or javascript:). */
  videoOf: function (row, DP) {
    var u = '', keys = ['videoUrl', 'videoURL', 'video_url', 'video', 'url'], i;
    for (i = 0; i < keys.length && !u; i++) if (row && typeof row[keys[i]] === 'string') u = row[keys[i]];
    u = u.trim().replace(/^["'\u201c\u201d]+|["'\u201c\u201d]+$/g, '');
    if (u) {
      if (/^https?:\/\/\S+$/i.test(u) || /^[A-Za-z0-9_][^\s:]*$/.test(u)) return u;
      if (window.console) console.warn('videoUrl is not usable (use an https address):', u);
    }
    /* Trying the screens without a back end: use the dance's example clip. */
    var demo = new URLSearchParams(location.search).get('demo') === '1' || DP_STORE.mode === 'local';
    if (!demo) return '';
    var d = DP.byId(DP.data.dances, row && row.dance);
    return (d && d.example) || DP.data.participant.src;
  },

  show: function (root, id, row) {
    var self = this, DP = window.DP, S = DP.state, D = DP.data;
    clearInterval(this.pollT);
    S.id = id;
    S.name = String(row.name || '').slice(0, 14);
    S.dance = DP.byId(D.dances, row.dance) ? row.dance : null;
    S.hair = DP.byId(D.hairs, row.hair) ? row.hair : null;
    S.outfit = DP.byId(D.outfits, row.outfit) ? row.outfit : null;
    var url = this.videoOf(row, DP);
    var frame = root.querySelector('[data-frame]');
    var d = DP.byId(D.dances, S.dance);
    if (url) {
      frame.innerHTML = DP.slot({ label: 'Result video', sub: DP.esc(S.name), src: url, tone: 1 });
      this.setLook(root, 'found');
      DP.apply();
      this.resultSound(root);
      this.paintQr(root, url);
      return;
    }
    /* Row exists, video not ready: show the chosen dance and keep asking. */
    frame.innerHTML = DP.slot({ label: 'Dance video', sub: d ? DP.esc(d.title) : '', src: d ? d.src : '', tone: 0 });
    frame.querySelectorAll('video').forEach(function (v) { v.muted = true; });
    this.setLook(root, 'pending');
    DP.apply();
    this.resultSound(root);
    delete root.dataset.silent;
    this.paintQr(root, '');
    this.pollT = setInterval(function () {
      if (root.dataset.look !== 'pending') { clearInterval(self.pollT); return; }
      DP_STORE.get(id).then(function (r) {
        if (root.dataset.look === 'pending' && r && self.videoOf(r, DP)) self.show(root, id, r);
      }).catch(function () { /* try again next time */ });
    }, 5000);
  },

  toAsk: function (root) {
    var DP = window.DP;
    clearInterval(this.pollT);
    this.token++;
    this.q = '';
    this.hi = -1;
    root.querySelectorAll('.frame video').forEach(function (v) { v.pause(); });
    var frame = root.querySelector('[data-frame]');
    if (frame) frame.innerHTML = '';
    this.resultSound(root);
    this.clearPerson();
    DP.apply();
    this.setLook(root, 'ask');
    this.paintList(root);
    this.focusBox(root);
  },

  loadScript: function (src) {
    return new Promise(function (resolve, reject) {
      var s = document.createElement('script');
      s.src = src;
      s.onload = function () { resolve(); };
      s.onerror = function () { reject(new Error(src)); };
      document.head.appendChild(s);
    });
  },

  bootFirebase: function (root) {
    if (this.fbStarted || DP_STORE.mode !== 'firebase') return;
    this.fbStarted = true;
    var self = this;
    /* shared/store.js loads the SDK once, signs in anonymously and hands back the database. */
    DP_STORE.connect().then(function (c) {
      self.db = c.db;
      self.watchVotes(root);
    }).catch(function () { /* hearts stay visible; counts are not stored */ });
  }
});
