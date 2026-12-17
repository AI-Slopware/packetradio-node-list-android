/* Packet Radio Nodes — UI-Logik (classic script, keine Module) */
(function () {
  'use strict';

  var DICT = {
    de: {
      title: 'Packet Radio Nodes',
      subtitle: 'Nodes · Digipeater · BBS — nach Standort sortiert',
      search: 'Rufzeichen, QTH, Kommentar …',
      refresh: 'Aktualisieren',
      all: 'Alle', nodes: 'Nodes', digis: 'Digipeater', bbs: 'BBS',
      qthLabel: 'Standort / QTH', qthPh: 'JO30au oder 50.9, 10.3', apply: 'Setzen', clear: 'Klar',
      empty: 'Keine Treffer.', more: 'Mehr anzeigen',
      source: 'Quelle: nodes.ukpacketradio.network',
      statusBase: '{n} Einträge · Quelle: {src}',
      posGps: 'GPS/Netz', posManual: 'manuell', posNone: 'kein Standort',
      noSort: 'Kein Standort → alphabetisch sortiert.',
      refreshOk: 'Live-Daten geladen · {n} Einträge',
      refreshing: 'Lade Live-Daten …',
      refreshFail: 'Aktualisierung fehlgeschlagen ({s}). Zeige gespeicherte Daten.',
      locating: 'Standort wird ermittelt …',
      locateFail: 'Standort nicht verfügbar: {e}',
      qthBad: 'QTH nicht erkannt. BitteLocator (z. B. JO30au) oder „lat, lon" eingeben.',
      qthSet: 'Standort manuell gesetzt: {q}',
      qthCleared: 'Manueller Standort entfernt.',
      unknown: 'unbekannt',
      detail: { qth: 'QTH', coords: 'Koordinaten', port: 'Port', software: 'Software',
        reported: 'Gemeldet', band: 'Band', mode: 'Mode', modulation: 'Modulation',
        bitrate: 'Bitrate', usage: 'Nutzung', type: 'Typ' }
    },
    en: {
      title: 'Packet Radio Nodes',
      subtitle: 'Nodes · digipeaters · BBS — sorted by location',
      search: 'Callsign, QTH, comment …',
      refresh: 'Refresh',
      all: 'All', nodes: 'Nodes', digis: 'Digipeaters', bbs: 'BBS',
      qthLabel: 'Location / QTH', qthPh: 'JO30au or 50.9, 10.3', apply: 'Apply', clear: 'Clear',
      empty: 'No matches.', more: 'Show more',
      source: 'Source: nodes.ukpacketradio.network',
      statusBase: '{n} entries · source: {src}',
      posGps: 'GPS/network', posManual: 'manual', posNone: 'no location',
      noSort: 'No location → sorted alphabetically.',
      refreshOk: 'Live data loaded · {n} entries',
      refreshing: 'Loading live data …',
      refreshFail: 'Refresh failed ({s}). Showing saved data.',
      locating: 'Getting location …',
      locateFail: 'Location unavailable: {e}',
      qthBad: 'QTH not recognised. Enter a locator (e.g. JO30au) or "lat, lon".',
      qthSet: 'Location set manually: {q}',
      qthCleared: 'Manual location cleared.',
      unknown: 'unknown',
      detail: { qth: 'QTH', coords: 'Coordinates', port: 'Port', software: 'Software',
        reported: 'Reported', band: 'Band', mode: 'Mode', modulation: 'Modulation',
        bitrate: 'Bitrate', usage: 'Usage', type: 'Type' }
    }
  };

  var lang = /^de\b/i.test(navigator.language || '') ? 'de' : 'en';
  var L = DICT[lang];
  function lookup(dict, key) {
    return String(key).split('.').reduce(function (o, p) {
      return o === undefined || o === null ? undefined : o[p];
    }, dict);
  }
  function tr(key) {
    var v = lookup(L, key);
    if (v === undefined) v = lookup(DICT.de, key);
    return v;
  }
  function fmt(tpl, vars) {
    return String(tpl || '').replace(/\{(\w+)\}/g, function (m, k) {
      return vars[k] === undefined ? '' : String(vars[k]);
    });
  }

  var API = 'https://nodes.ukpacketradio.network/api/nodedata';
  var CACHE_KEY = 'packetnodes.live';
  var QTH_KEY = 'packetnodes.qth';
  var MAX_CACHE_MS = 12 * 60 * 60 * 1000;
  var PAGE = 150;

  var state = {
    rows: [], filter: 'all', query: '', limit: PAGE,
    pos: null, src: 'csv', lastLoc: null
  };
  var bridge = window.AndroidBridge || null;
  var reqCounter = 0;

  function $(id) { return document.getElementById(id); }
  function bridgeCall(name, args) {
    if (!bridge || typeof bridge[name] !== 'function') return null;
    try { return bridge[name].apply(bridge, args); } catch (e) { return null; }
  }
  function setStatus(text) { var el = $('status'); if (el) el.textContent = text; }
  function statusBase() {
    return fmt(tr('statusBase'), {
      n: state.rows.length,
      src: state.src === 'live' ? 'API (live)' : 'CSV'
    });
  }

  function parseQth(text) {
    if (!text) return null;
    var s = text.trim();
    var g = window.Nodes && Nodes.gridToLatLon(s);
    if (g) return g;
    var m = s.match(/^\s*(-?\d{1,2}(?:\.\d+)?)\s*[,;]\s*(-?\d{1,3}(?:\.\d+)?)\s*$/);
    if (m && Math.abs(+m[1]) <= 90 && Math.abs(+m[2]) <= 180) {
      return { lat: +m[1], lon: +m[2] };
    }
    return null;
  }

  function position() {
    var manual = parseQth(localStorage.getItem(QTH_KEY) || '');
    if (manual) return { lat: manual.lat, lon: manual.lon, source: tr('posManual') };
    if (state.lastLoc && typeof state.lastLoc.lat === 'number' && typeof state.lastLoc.lon === 'number') {
      return { lat: state.lastLoc.lat, lon: state.lastLoc.lon, source: tr('posGps') };
    }
    return null;
  }

  function readLiveCache() {
    try {
      var c = JSON.parse(localStorage.getItem(CACHE_KEY) || 'null');
      if (c && c.rows && c.ts && Date.now() - c.ts < MAX_CACHE_MS) return c.rows;
    } catch (e) { /* ignore */ }
    return null;
  }

  function loadInitialRows() {
    var cached = readLiveCache();
    if (cached && cached.length) { state.rows = cached; state.src = 'live'; return; }
    var csv = window.NODES_CSV || '';
    state.rows = window.Nodes ? Nodes.parseCsv(csv) : [];
    state.src = 'csv';
  }

  function visibleRows() {
    var q = state.query.toLowerCase();
    var out = state.rows.filter(function (r) {
      if (state.filter !== 'all' && (r.type || 'node') !== state.filter) return false;
      if (!q) return true;
      return [r.callsign, r.qth, r.comment, r.freq, r.baud, r.software, r.port, r.mode]
        .join(' ').toLowerCase().indexOf(q) !== -1;
    });
    var pos = state.pos;
    if (pos) {
      out = Nodes.sortByDistance(out, pos.lat, pos.lon);
    } else {
      out = out.slice().sort(function (a, b) {
        return String(a.callsign || '').localeCompare(String(b.callsign || ''));
      });
    }
    return out;
  }

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined && text !== null) n.textContent = String(text);
    return n;
  }

  function cardFor(r) {
    var card = el('div', 'card');
    card.setAttribute('data-type', r.type || 'node');
    var top = el('div', 'top');
    top.appendChild(el('span', 'name', r.callsign || '—'));
    top.appendChild(el('span', 'badge', tr((r.type || 'node') === 'digi' ? 'digis' :
      (r.type === 'bbs' ? 'bbs' : 'nodes'))));
    var pos = state.pos;
    var dist = (pos && typeof r.lat === 'number' && typeof r.lon === 'number')
      ? Nodes.distanceKm(pos.lat, pos.lon, r.lat, r.lon) : null;
    if (dist !== null) top.appendChild(el('span', 'dist', dist.toFixed(1) + ' km'));
    card.appendChild(top);

    var meta = el('div', 'meta');
    meta.appendChild(el('span', '', tr('detail.qth') + ': '));
    var qv = el('b', '', r.qth || tr('unknown'));
    meta.lastChild.appendChild(qv);
    meta.appendChild(el('span', '', 'Freq: '));
    meta.lastChild.appendChild(el('b', '', Nodes.formatFreq(r)));
    meta.appendChild(el('span', '', 'Baud: '));
    meta.lastChild.appendChild(el('b', '', r.baud ? r.baud : '—'));
    card.appendChild(meta);
    if (r.comment) card.appendChild(el('div', 'comment', r.comment));

    var det = el('div', 'detail');
    var fields = [
      ['port', r.port], ['software', r.software], ['reported', r.reported],
      ['band', r.band], ['mode', r.mode], ['modulation', r.modulation],
      ['bitrate', r.bitrate], ['usage', r.usage],
      ['coords', (typeof r.lat === 'number' ? r.lat + ', ' + r.lon : tr('unknown'))]
    ];
    fields.forEach(function (f) {
      if (!f[1]) return;
      var wrap = el('span', '', tr('detail.' + f[0]) + ': ');
      wrap.appendChild(el('b', '', f[1]));
      det.appendChild(wrap);
    });
    card.appendChild(det);
    card.addEventListener('click', function () { card.classList.toggle('open'); });
    return card;
  }

  function render() {
    var list = $('list');
    if (!list) return;
    var rows = visibleRows();
    var frag = document.createDocumentFragment();
    rows.slice(0, state.limit).forEach(function (r) { frag.appendChild(cardFor(r)); });
    list.replaceChildren(frag);
    $('empty').hidden = rows.length > 0;
    var more = $('btn-more');
    more.hidden = rows.length <= state.limit;
    more.textContent = fmt(tr('more') + ' (+' + PAGE + ')', {});
    var pos = state.pos;
    setStatus(statusBase() + ' · ' + (pos ? pos.source + ' ' + pos.lat.toFixed(3) + ', ' + pos.lon.toFixed(3)
      : tr('posNone')) + (pos ? '' : ' · ' + tr('noSort')));
  }

  function applyI18n() {
    Array.prototype.forEach.call(document.querySelectorAll('[data-i18n]'), function (n) {
      var v = tr(n.getAttribute('data-i18n'));
      if (typeof v === 'string') n.textContent = v;
    });
    Array.prototype.forEach.call(document.querySelectorAll('[data-i18n-ph]'), function (n) {
      n.placeholder = tr(n.getAttribute('data-i18n-ph'));
    });
  }

  function refreshLocation() {
    setStatus(tr('locating'));
    if (bridge) {
      bridgeCall('refreshLocation', []);
    } else if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(function (p) {
        window.onLocation(JSON.stringify({ lat: p.coords.latitude, lon: p.coords.longitude,
          accuracy: p.coords.accuracy, source: 'gps' }));
      }, function (e) {
        window.onLocation(JSON.stringify({ lat: null, lon: null, error: e.message }));
      }, { timeout: 10000, maximumAge: 60000 });
    } else {
      window.onLocation(JSON.stringify({ lat: null, lon: null, error: tr('unknown') }));
    }
  }

  window.onLocation = function (json) {
    try {
      var loc = typeof json === 'string' ? JSON.parse(json) : json;
      if (typeof loc.lat === 'number' && typeof loc.lon === 'number') {
        state.lastLoc = loc;
        state.pos = { lat: loc.lat, lon: loc.lon, source: tr('posGps') };
        setStatus(statusBase() + ' · ' + tr('posGps') + ' ' + loc.lat.toFixed(3) + ', ' + loc.lon.toFixed(3));
      } else {
        setStatus(fmt(tr('locateFail'), { e: loc.error || tr('unknown') }));
      }
    } catch (e) {
      setStatus(fmt(tr('locateFail'), { e: e.message }));
    }
    render();
  };

  function refreshData() {
    if (!bridge) { setStatus(tr('refreshFail').replace(/\{s\}/, 'bridge')); return; }
    setStatus(tr('refreshing'));
    var id = 'nodes-' + (++reqCounter);
    bridgeCall('request', [id, 'GET', API, '{}', '']);
  }

  window.bridgeCallback = function (id, ok, status, responseText) {
    if (String(id).indexOf('nodes-') !== 0) return;
    if (!ok || !(status >= 200 && status < 400)) {
      setStatus(fmt(tr('refreshFail'), { s: status }));
      return;
    }
    try {
      var json = JSON.parse(responseText);
      var rows = Nodes.rowsFromApi(json);
      if (!rows.length) throw new Error('empty');
      state.rows = rows;
      state.src = 'live';
      state.limit = PAGE;
      try { localStorage.setItem(CACHE_KEY, JSON.stringify({ ts: Date.now(), rows: rows })); } catch (e) {}
      setStatus(fmt(tr('refreshOk'), { n: rows.length }));
      render();
    } catch (e) {
      setStatus(fmt(tr('refreshFail'), { s: e.message }));
    }
  };

  function bind() {
    $('search').addEventListener('input', function (e) {
      state.query = e.target.value.trim(); state.limit = PAGE; render();
    });
    $('filters').addEventListener('click', function (e) {
      var b = e.target.closest && e.target.closest('[data-filter]');
      if (!b) return;
      state.filter = b.getAttribute('data-filter');
      state.limit = PAGE;
      Array.prototype.forEach.call($('filters').children, function (c) { c.classList.remove('active'); });
      b.classList.add('active');
      render();
    });
    $('btn-more').addEventListener('click', function () { state.limit += PAGE; render(); });
    $('btn-refresh').addEventListener('click', refreshData);
    $('btn-locate').addEventListener('click', refreshLocation);
    $('btn-qth').addEventListener('click', function () {
      var raw = $('qth').value.trim();
      if (!raw) { localStorage.removeItem(QTH_KEY); state.pos = position(); render();
        setStatus(tr('qthCleared')); return; }
      var p = parseQth(raw);
      if (!p) { setStatus(tr('qthBad')); return; }
      localStorage.setItem(QTH_KEY, raw);
      state.pos = { lat: p.lat, lon: p.lon, source: tr('posManual') };
      state.limit = PAGE;
      setStatus(fmt(tr('qthSet'), { q: raw }));
      render();
    });
    $('btn-qth-clear').addEventListener('click', function () {
      localStorage.removeItem(QTH_KEY);
      $('qth').value = '';
      state.pos = position(); render();
      setStatus(tr('qthCleared'));
    });
  }

  function init() {
    applyI18n();
    if (!window.Nodes || typeof Nodes.parseCsv !== 'function') {
      setStatus('nodes.js fehlt / Nodes-Modul nicht geladen.');
      return;
    }
    $('qth').value = localStorage.getItem(QTH_KEY) || '';
    loadInitialRows();
    var locRaw = bridge ? bridgeCall('getLastLocation', []) : null;
    if (typeof locRaw === 'string') {
      try { state.lastLoc = JSON.parse(locRaw); } catch (e) {}
    }
    state.pos = position();
    var v = bridge ? bridgeCall('getAppVersion', []) : null;
    if (v) $('version').textContent = String(v);
    bind();
    render();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else { init(); }
})();
