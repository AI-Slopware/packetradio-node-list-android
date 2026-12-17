/* Packet Radio Nodes — UI-Logik (classic script, keine Module) */
(function () {
  'use strict';

  var DICT = {
    de: {
      title: 'Packet Radio Nodes',
      subtitle: 'Stationen · Digipeater · BBS — nach Standort sortiert',
      search: 'Rufzeichen, QTH, Kommentar …',
      refresh: 'Aktualisieren',
      all: 'Alle', nodes: 'Nodes', digis: 'Digipeater', bbs: 'BBS',
      svcAll: 'Alle', svcHam: 'Amateurfunk', svcCb: 'CB-Funk',
      qthLabel: 'Standort / QTH', qthPh: 'JO30au oder 50.9, 10.3', apply: 'Setzen', clear: 'Klar',
      empty: 'Keine Treffer.', more: 'Mehr anzeigen',
      source: 'Quelle: nodes.ukpacketradio.network',
      statusBase: '{n} Stationen · {p} Ports · Quelle: {src}',
      posGps: 'GPS/Netz', posManual: 'manuell', posNone: 'kein Standort',
      noSort: 'Kein Standort → alphabetisch sortiert.',
      refreshOk: 'Live-Daten geladen · {n} Stationen',
      refreshing: 'Lade Live-Daten …',
      refreshFail: 'Aktualisierung fehlgeschlagen ({s}). Zeige gespeicherte Daten.',
      refreshWait: 'Aktualisierung frühestens in {wait} möglich',
      locating: 'Standort wird ermittelt …',
      locateFail: 'Standort nicht verfügbar: {e}',
      qthBad: 'QTH nicht erkannt. Bitte Locator (z. B. JO30au) oder „lat, lon" eingeben.',
      qthSet: 'Standort manuell gesetzt: {q}',
      qthCleared: 'Manueller Standort entfernt.',
      unknown: 'unbekannt',
      detail: { qth: 'QTH', coords: 'Koordinaten', port: 'Port', software: 'Software',
        reported: 'Gemeldet', band: 'Band', mode: 'Mode', modulation: 'Modulation',
        bitrate: 'Bitrate', usage: 'Nutzung', type: 'Typ' }
    },
    en: {
      title: 'Packet Radio Nodes',
      subtitle: 'Stations · digipeaters · BBS — sorted by location',
      search: 'Callsign, QTH, comment …',
      refresh: 'Refresh',
      all: 'All', nodes: 'Nodes', digis: 'Digipeaters', bbs: 'BBS',
      svcAll: 'All', svcHam: 'Amateur', svcCb: 'CB',
      qthLabel: 'Location / QTH', qthPh: 'JO30au or 50.9, 10.3', apply: 'Apply', clear: 'Clear',
      empty: 'No matches.', more: 'Show more',
      source: 'Source: nodes.ukpacketradio.network',
      statusBase: '{n} stations · {p} ports · source: {src}',
      posGps: 'GPS/network', posManual: 'manual', posNone: 'no location',
      noSort: 'No location → sorted alphabetically.',
      refreshOk: 'Live data loaded · {n} stations',
      refreshing: 'Loading live data …',
      refreshFail: 'Refresh failed ({s}). Showing saved data.',
      refreshWait: 'Refresh available in {wait}',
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
  var LAST_UPDATE_KEY = 'packetnodes.lastUpdate';
  var MAX_CACHE_MS = 24 * 60 * 60 * 1000;
  var PAGE = 150;

  var state = {
    rows: [], filter: 'all', service: 'all', query: '', limit: PAGE,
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
    var vis = visibleStations();
    var ports = 0;
    vis.forEach(function (x) { ports += x.ports.length; });
    return fmt(tr('statusBase'), {
      n: vis.length,
      p: ports,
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

  /* ---- Gruppierung / Funkdienst ------------------------------------------ */

  /* Fallback für serviceForFreq, falls nodes.js sie noch nicht liefert. */
  var HAM_BANDS = [[1.8, 2.0], [3.5, 3.9], [5.3, 5.4], [7.0, 7.3], [10.1, 10.15],
    [14.4, 14.5], [18.0, 18.1], [21.0, 21.5], [24.89, 24.99], [28.0, 29.7],
    [50, 54], [144, 148], [430, 440], [1240, 1300], [2300, 2450], [3400, 3500],
    [5650, 5875], [10000, 10500], [24000, 24250]];

  function fallbackService(freq) {
    var f = Number(freq);
    if (!isFinite(f) || f <= 0) return 'other';
    if (f >= 26.5 && f <= 27.99) return 'cb';
    for (var i = 0; i < HAM_BANDS.length; i++) {
      if (f >= HAM_BANDS[i][0] && f <= HAM_BANDS[i][1]) return 'ham';
    }
    return 'other';
  }

  function portServiceOf(port) {
    if (port && port.service) return port.service;
    if (window.Nodes && typeof Nodes.serviceForFreq === 'function') {
      return Nodes.serviceForFreq(port ? port.freq : '');
    }
    return fallbackService(port ? port.freq : '');
  }

  /* Fallback für groupStations, falls nodes.js sie noch nicht liefert
     (Vertrag: nur Ports mit freq>0, Stationen ohne Frequenz entfallen). */
  function localGroupStations(rows) {
    var index = {}, list = [];
    (rows || []).forEach(function (r) {
      var f = Number(r.freq);
      if (!isFinite(f) || f <= 0) return; // Einträge ohne Frequenz werden nie angezeigt
      var cs = String(r.callsign || '');
      if (!(cs in index)) {
        index[cs] = list.length;
        list.push({ callsign: cs, qth: '', lat: null, lon: null, type: 'node',
          software: '', reported: '', ports: [] });
      }
      var s = list[index[cs]];
      if (!s.qth && r.qth) s.qth = r.qth;
      if (s.lat === null && r.lat !== null && r.lat !== '' && isFinite(Number(r.lat))) {
        s.lat = Number(r.lat); s.lon = Number(r.lon);
      }
      if (!s.software && r.software) s.software = r.software;
      if (!s.reported && r.reported) s.reported = r.reported;
      s.ports.push({ freq: f, baud: Number(r.baud) || 0, comment: r.comment || '',
        port: r.port || '', band: r.band || '', mode: r.mode || '',
        modulation: r.modulation || '', bitrate: r.bitrate || '', usage: r.usage || '',
        service: portServiceOf({ freq: f }) });
    });
    var rank = { node: 0, digi: 1, bbs: 2 };
    list.forEach(function (s) {
      var t = 'node';
      s.ports.forEach(function (p) {
        var pt = window.Nodes && Nodes.classify
          ? Nodes.classify({ comment: p.comment, mode: p.mode, usage: p.usage, software: s.software })
          : 'node';
        if (rank[pt] > rank[t]) t = pt;
      });
      s.type = t;
    });
    return list;
  }

  function stationsFor(rows) {
    if (window.Nodes && typeof Nodes.groupStations === 'function') {
      return Nodes.groupStations(rows) || [];
    }
    return localGroupStations(rows);
  }

  /* Sichtbare Stationen als [{station, ports[]}]; Dienstfilter wirkt auf Ports,
     Typfilter auf Stationen; Stationen ohne passende Ports entfallen. */
  function visibleStations() {
    var q = state.query.toLowerCase();
    var out = [];
    stationsFor(state.rows).forEach(function (s) {
      if (state.filter !== 'all' && (s.type || 'node') !== state.filter) return;
      var ports = (s.ports || []).filter(function (p) {
        if (!(Number(p.freq) > 0)) return false; // ohne Frequenz nie anzeigen
        return state.service === 'all' || portServiceOf(p) === state.service;
      });
      if (!ports.length) return;
      if (q) {
        var hay = [s.callsign, s.qth, s.software];
        ports.forEach(function (p) {
          hay.push(p.freq, p.baud, p.comment, p.port, p.mode);
        });
        if (hay.join(' ').toLowerCase().indexOf(q) === -1) return;
      }
      out.push({ station: s, ports: ports });
    });
    var pos = state.pos;
    if (pos) {
      var ordered = Nodes.sortByDistance(out.map(function (x) { return x.station; }),
        pos.lat, pos.lon);
      out = ordered.map(function (s) {
        for (var i = 0; i < out.length; i++) if (out[i].station === s) return out[i];
        return null;
      }).filter(Boolean);
    } else {
      out.sort(function (a, b) {
        return String(a.station.callsign || '').localeCompare(String(b.station.callsign || ''));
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

  function pairText(port) {
    var f = port.freq;
    var fn = Number(f);
    var freqStr = isFinite(fn) && fn > 0 ? fn + ' MHz' : '—';
    var baud = Number(port.baud);
    return freqStr + ' · ' + (isFinite(baud) && baud > 0 ? baud + ' Bd' : '—');
  }

  function stationCard(s, ports) {
    var card = el('div', 'card');
    card.setAttribute('data-type', s.type || 'node');
    card.setAttribute('data-callsign', s.callsign || '');
    var top = el('div', 'top');
    top.appendChild(el('span', 'name', s.callsign || '—'));
    top.appendChild(el('span', 'badge', tr((s.type || 'node') === 'digi' ? 'digis' :
      (s.type === 'bbs' ? 'bbs' : 'nodes'))));
    var pos = state.pos;
    var dist = (pos && typeof s.lat === 'number' && typeof s.lon === 'number')
      ? Nodes.distanceKm(pos.lat, pos.lon, s.lat, s.lon) : null;
    if (dist !== null) top.appendChild(el('span', 'dist', dist.toFixed(1) + ' km'));
    card.appendChild(top);

    var meta = el('div', 'meta');
    var qwrap = el('span', '', tr('detail.qth') + ': ');
    qwrap.appendChild(el('b', '', s.qth || tr('unknown')));
    meta.appendChild(qwrap);
    card.appendChild(meta);

    /* Pro Port: Frequenz + Baud als zusammengehöriges Paar mit Kommentar. */
    var lines = el('div', 'portlines');
    ports.forEach(function (p) {
      var line = el('div', 'portline');
      line.setAttribute('data-freq', p.freq);
      line.appendChild(el('span', 'pair', pairText(p)));
      if (p.comment) line.appendChild(el('span', 'pcomment', p.comment));
      lines.appendChild(line);
    });
    card.appendChild(lines);

    var det = el('div', 'detail');
    var fields = [
      ['software', s.software], ['reported', s.reported],
      ['coords', (typeof s.lat === 'number' ? s.lat + ', ' + s.lon : tr('unknown'))]
    ];
    fields.forEach(function (f) {
      if (!f[1]) return;
      var wrap = el('span', '', tr('detail.' + f[0]) + ': ');
      wrap.appendChild(el('b', '', f[1]));
      det.appendChild(wrap);
    });
    var multi = ports.length > 1;
    ports.forEach(function (p, i) {
      var pre = multi ? 'P' + (i + 1) + ' ' : '';
      [['port', p.port], ['band', p.band], ['mode', p.mode], ['modulation', p.modulation],
        ['bitrate', p.bitrate], ['usage', p.usage]].forEach(function (f) {
        if (!f[1]) return;
        var wrap = el('span', '', pre + tr('detail.' + f[0]) + ': ');
        wrap.appendChild(el('b', '', f[1]));
        det.appendChild(wrap);
      });
    });
    card.appendChild(det);
    card.addEventListener('click', function () { card.classList.toggle('open'); });
    return card;
  }

  function render() {
    var list = $('list');
    if (!list) return;
    var vis = visibleStations();
    var frag = document.createDocumentFragment();
    vis.slice(0, state.limit).forEach(function (x) {
      frag.appendChild(stationCard(x.station, x.ports));
    });
    list.replaceChildren(frag);
    $('empty').hidden = vis.length > 0;
    var more = $('btn-more');
    more.hidden = vis.length <= state.limit;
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
    /* 24h-Aktualisierungssperre: frühestens einmal täglich an die Bridge. */
    var last = Number(localStorage.getItem(LAST_UPDATE_KEY));
    var wait = MAX_CACHE_MS - (Date.now() - (last || 0));
    if (last && wait > 0) { setStatus(fmt(tr('refreshWait'), { wait: formatWait(wait) })); return; }
    if (!bridge) { setStatus(tr('refreshFail').replace(/\{s\}/, 'bridge')); return; }
    setStatus(tr('refreshing'));
    var id = 'nodes-' + (++reqCounter);
    bridgeCall('request', [id, 'GET', API, '{}', '']);
  }

  function formatWait(ms) {
    var totalMin = Math.max(0, Math.ceil(ms / 60000));
    var h = Math.floor(totalMin / 60);
    var m = totalMin % 60;
    return h + 'h ' + m + 'min';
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
      try { localStorage.setItem(LAST_UPDATE_KEY, String(Date.now())); } catch (e) {}
      setStatus(fmt(tr('refreshOk'), { n: stationsFor(rows).length }));
      render();
    } catch (e) {
      setStatus(fmt(tr('refreshFail'), { s: e.message }));
    }
  };

  function bindChipGroup(groupId, attr, key) {
    var group = $(groupId);
    if (!group) return;
    group.addEventListener('click', function (e) {
      var b = e.target.closest && e.target.closest('[' + attr + ']');
      if (!b) return;
      state[key] = b.getAttribute(attr);
      state.limit = PAGE;
      Array.prototype.forEach.call(group.children, function (c) { c.classList.remove('active'); });
      b.classList.add('active');
      render();
    });
  }

  function bind() {
    $('search').addEventListener('input', function (e) {
      state.query = e.target.value.trim(); state.limit = PAGE; render();
    });
    bindChipGroup('filters', 'data-filter', 'filter');
    bindChipGroup('services', 'data-service', 'service');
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
