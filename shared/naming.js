/*
  How a participant's Firestore document is named. The only place to change it.

    DP_NAMING.docName({ name, dance, hair, outfit }, id)  ->  "Minji_48213"

  Settings (edit here):
    doc        the pattern. {id} {name} {dance} {hair} {outfit}. It must END with {id}:
               the Firestore rules accept a document named "<anything>_<id>" or just "<id>".
               "{name}_{id}" -> Minji_48213      "{id}" -> 48213 (the old naming)
    maxBytes   longest cleaned name part (UTF-8 bytes)

  Cleaning (same as bridge/naming.py on the server): letters and digits of any language stay,
  everything else (spaces, "/", ".", emoji ...) becomes "_", repeated "_" are merged, "_" and "-" at
  the ends are dropped. So a name can never break out of the document path. A name that cleans to
  nothing leaves just the ID.

  Keep `doc` equal to "naming.doc" in the bridge's config.json (the server only uses it to make test
  rows with bridge.seed; the web page makes the real documents). The ID itself is always also stored
  in the document's `id` field: everything else looks people up by that field, never by the name.
*/
(function () {
  'use strict';

  var SETTINGS = {
    doc: '{name}_{id}',
    maxBytes: 100
  };

  var cfg = (window.DP_NAMING_CONFIG && typeof window.DP_NAMING_CONFIG === 'object') ? window.DP_NAMING_CONFIG : {};
  var pattern = typeof cfg.doc === 'string' && cfg.doc ? cfg.doc : SETTINGS.doc;
  var maxBytes = parseInt(cfg.maxBytes, 10) > 0 ? parseInt(cfg.maxBytes, 10) : SETTINGS.maxBytes;

  function byteLength(s) {
    try { return new TextEncoder().encode(s).length; } catch (e) { return unescape(encodeURIComponent(s)).length; }
  }

  function clean(text, limit) {
    var t = String(text == null ? '' : text);
    try { t = t.normalize('NFC'); } catch (e) { /* old browser: leave as is */ }
    var out = '', chars = Array.from(t), i;
    for (i = 0; i < chars.length; i++) {
      out += (/^[\p{L}\p{N}_-]$/u.test(chars[i])) ? chars[i] : '_';
    }
    out = out.replace(/_+/g, '_').replace(/^[_-]+|[_-]+$/g, '');
    chars = Array.from(out);
    while (chars.length && byteLength(chars.join('')) > limit) chars.pop();
    return chars.join('');
  }

  function render(pat, id, row, limit) {
    if (pat.indexOf('{id}') < 0) pat += '_{id}';
    row = row || {};
    var vals = {
      name: clean(row.name, limit), dance: clean(row.dance, limit),
      hair: clean(row.hair, limit), outfit: clean(row.outfit, limit), id: String(id)
    };
    var out = pat;
    Object.keys(vals).forEach(function (k) { out = out.split('{' + k + '}').join(vals[k]); });
    out = out.replace(/_+/g, '_').replace(/^[_-]+|[_-]+$/g, '');
    return out || String(id);
  }

  function docName(row, id) {
    var name = render(pattern, id, row, maxBytes);
    /* the rules need "<anything>_<id>" or "<id>"; anything else would be refused, so fall back to the ID */
    var sid = String(id);
    if (name !== sid && name.slice(-(sid.length + 1)) !== '_' + sid) {
      if (window.console) console.warn('naming: the pattern "' + pattern + '" must end with {id}; using the ID alone');
      return sid;
    }
    return name;
  }

  window.DP_NAMING = { pattern: pattern, clean: clean, render: render, docName: docName };
})();
