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
      locate: 'Standort aktualisieren',
      map: 'Karte', mapBack: 'Zurück zur Liste',
      mapOffline: 'Offline — keine Karte verfügbar.',
      menu: 'Menü', menuTitle: 'Menü', license: 'Lizenz', repo: 'Repository', donate: 'Spenden', close: 'Schließen', list: 'Liste', by: 'von',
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
      locate: 'Refresh location',
      map: 'Map', mapBack: 'Back to list',
      mapOffline: 'Offline — no map available.',
      menu: 'Menu', menuTitle: 'Menu', license: 'License', repo: 'Repository', donate: 'Donate', close: 'Close', list: 'List', by: 'by',
      detail: { qth: 'QTH', coords: 'Coordinates', port: 'Port', software: 'Software',
        reported: 'Reported', band: 'Band', mode: 'Mode', modulation: 'Modulation',
        bitrate: 'Bitrate', usage: 'Usage', type: 'Type' }
    },
    fr: {
      title: 'Packet Radio Nodes',
      subtitle: 'Stations · digipeaters · BBS — triées par localisation',
      search: 'Indicatif, QTH, commentaire …',
      refresh: 'Actualiser',
      all: 'Tous', nodes: 'Nodes', digis: 'Digipeaters', bbs: 'BBS',
      svcAll: 'Tous', svcHam: 'Amateur', svcCb: 'CB',
      qthLabel: 'Localisation / QTH', qthPh: 'JO30au ou 50,9, 10,3', apply: 'Appliquer', clear: 'Effacer',
      empty: 'Aucun résultat.', more: 'Afficher plus',
      source: 'Source : nodes.ukpacketradio.network',
      statusBase: '{n} stations · {p} ports · source : {src}',
      posGps: 'GPS/réseau', posManual: 'manuel', posNone: 'pas de localisation',
      noSort: 'Pas de localisation → tri alphabétique.',
      refreshOk: 'Données live chargées · {n} stations',
      refreshing: 'Chargement des données live …',
      refreshFail: 'Échec de l’actualisation ({s}). Données enregistrées affichées.',
      refreshWait: 'Actualisation possible dans {wait}',
      locating: 'Localisation en cours …',
      locateFail: 'Localisation indisponible : {e}',
      qthBad: 'QTH non reconnu. Saisissez un locator (ex. JO30au) ou « lat, lon ».',
      qthSet: 'Localisation définie manuellement : {q}',
      qthCleared: 'Localisation manuelle supprimée.',
      unknown: 'inconnu',
      locate: 'Actualiser la localisation',
      map: 'Carte', mapBack: 'Retour à la liste',
      mapOffline: 'Hors ligne — carte indisponible.',
      menu: 'Menu', menuTitle: 'Menu', license: 'Licence', repo: 'Dépôt', donate: 'Faire un don', close: 'Fermer', list: 'Liste', by: 'par',
      detail: { qth: 'QTH', coords: 'Coordonnées', port: 'Port', software: 'Logiciel',
        reported: 'Signalé', band: 'Bande', mode: 'Mode', modulation: 'Modulation',
        bitrate: 'Débit', usage: 'Usage', type: 'Type' }
    },
    es: {
      title: 'Packet Radio Nodes',
      subtitle: 'Estaciones · digipeaters · BBS — ordenadas por ubicación',
      search: 'Indicativo, QTH, comentario …',
      refresh: 'Actualizar',
      all: 'Todos', nodes: 'Nodes', digis: 'Digipeaters', bbs: 'BBS',
      svcAll: 'Todos', svcHam: 'Amateur', svcCb: 'CB',
      qthLabel: 'Ubicación / QTH', qthPh: 'JO30au o 50,9, 10,3', apply: 'Aplicar', clear: 'Borrar',
      empty: 'Sin coincidencias.', more: 'Mostrar más',
      source: 'Fuente: nodes.ukpacketradio.network',
      statusBase: '{n} estaciones · {p} puertos · fuente: {src}',
      posGps: 'GPS/red', posManual: 'manual', posNone: 'sin ubicación',
      noSort: 'Sin ubicación → orden alfabético.',
      refreshOk: 'Datos en vivo cargados · {n} estaciones',
      refreshing: 'Cargando datos en vivo …',
      refreshFail: 'Actualización fallida ({s}). Mostrando datos guardados.',
      refreshWait: 'Actualización disponible en {wait}',
      locating: 'Obteniendo ubicación …',
      locateFail: 'Ubicación no disponible: {e}',
      qthBad: 'QTH no reconocido. Introduzca un locator (p. ej. JO30au) o «lat, lon».',
      qthSet: 'Ubicación fijada manualmente: {q}',
      qthCleared: 'Ubicación manual eliminada.',
      unknown: 'desconocido',
      locate: 'Actualizar ubicación',
      map: 'Mapa', mapBack: 'Volver a la lista',
      mapOffline: 'Sin conexión — mapa no disponible.',
      menu: 'Menú', menuTitle: 'Menú', license: 'Licencia', repo: 'Repositorio', donate: 'Donar', close: 'Cerrar', list: 'Lista', by: 'por',
      detail: { qth: 'QTH', coords: 'Coordenadas', port: 'Puerto', software: 'Software',
        reported: 'Notificado', band: 'Banda', mode: 'Modo', modulation: 'Modulación',
        bitrate: 'Bitrate', usage: 'Uso', type: 'Tipo' }
    },
    it: {
      title: 'Packet Radio Nodes',
      subtitle: 'Stazioni · digipeater · BBS — ordinate per posizione',
      search: 'Indicativo, QTH, commento …',
      refresh: 'Aggiorna',
      all: 'Tutti', nodes: 'Nodes', digis: 'Digipeater', bbs: 'BBS',
      svcAll: 'Tutti', svcHam: 'Amatoriale', svcCb: 'CB',
      qthLabel: 'Posizione / QTH', qthPh: 'JO30au o 50,9, 10,3', apply: 'Applica', clear: 'Cancella',
      empty: 'Nessun risultato.', more: 'Mostra altro',
      source: 'Fonte: nodes.ukpacketradio.network',
      statusBase: '{n} stazioni · {p} porte · fonte: {src}',
      posGps: 'GPS/rete', posManual: 'manuale', posNone: 'nessuna posizione',
      noSort: 'Nessuna posizione → ordine alfabetico.',
      refreshOk: 'Dati live caricati · {n} stazioni',
      refreshing: 'Caricamento dati live …',
      refreshFail: 'Aggiornamento fallito ({s}). Mostro i dati salvati.',
      refreshWait: 'Aggiornamento possibile tra {wait}',
      locating: 'Posizionamento in corso …',
      locateFail: 'Posizione non disponibile: {e}',
      qthBad: 'QTH non riconosciuto. Inserisci un locator (es. JO30au) o «lat, lon».',
      qthSet: 'Posizione impostata manualmente: {q}',
      qthCleared: 'Posizione manuale rimossa.',
      unknown: 'sconosciuto',
      locate: 'Aggiorna posizione',
      map: 'Mappa', mapBack: 'Torna alla lista',
      mapOffline: 'Offline — mappa non disponibile.',
      menu: 'Menu', menuTitle: 'Menu', license: 'Licenza', repo: 'Repository', donate: 'Dona', close: 'Chiudi', list: 'Lista', by: 'di',
      detail: { qth: 'QTH', coords: 'Coordinate', port: 'Porta', software: 'Software',
        reported: 'Segnalato', band: 'Banda', mode: 'Modalità', modulation: 'Modulazione',
        bitrate: 'Bitrate', usage: 'Uso', type: 'Tipo' }
    },
    nl: {
      title: 'Packet Radio Nodes',
      subtitle: 'Stations · digipeaters · BBS — gesorteerd op locatie',
      search: 'Roepletters, QTH, commentaar …',
      refresh: 'Vernieuwen',
      all: 'Alle', nodes: 'Nodes', digis: 'Digipeaters', bbs: 'BBS',
      svcAll: 'Alle', svcHam: 'Amateur', svcCb: 'CB',
      qthLabel: 'Locatie / QTH', qthPh: 'JO30au of 50,9, 10,3', apply: 'Toepassen', clear: 'Wissen',
      empty: 'Geen treffers.', more: 'Meer weergeven',
      source: 'Bron: nodes.ukpacketradio.network',
      statusBase: '{n} stations · {p} poorten · bron: {src}',
      posGps: 'GPS/netwerk', posManual: 'handmatig', posNone: 'geen locatie',
      noSort: 'Geen locatie → alfabetisch gesorteerd.',
      refreshOk: 'Live-gegevens geladen · {n} stations',
      refreshing: 'Live-gegevens laden …',
      refreshFail: 'Vernieuwen mislukt ({s}). Opgeslagen gegevens getoond.',
      refreshWait: 'Vernieuwen mogelijk over {wait}',
      locating: 'Locatie bepalen …',
      locateFail: 'Locatie niet beschikbaar: {e}',
      qthBad: 'QTH niet herkend. Voer een locator in (bijv. JO30au) of «lat, lon».',
      qthSet: 'Locatie handmatig ingesteld: {q}',
      qthCleared: 'Handmatige locatie verwijderd.',
      unknown: 'onbekend',
      locate: 'Locatie vernieuwen',
      map: 'Kaart', mapBack: 'Terug naar lijst',
      mapOffline: 'Offline — geen kaart beschikbaar.',
      menu: 'Menu', menuTitle: 'Menu', license: 'Licentie', repo: 'Repository', donate: 'Doneren', close: 'Sluiten', list: 'Lijst', by: 'door',
      detail: { qth: 'QTH', coords: 'Coördinaten', port: 'Poort', software: 'Software',
        reported: 'Gerapporteerd', band: 'Band', mode: 'Modus', modulation: 'Modulatie',
        bitrate: 'Bitrate', usage: 'Gebruik', type: 'Type' }
    }
  };

  var SUPPORTED = ['de', 'en', 'fr', 'es', 'it', 'nl'];
  var lang = 'en';
  var L = DICT[lang];
  function mapLang(tag) {
    var p = String(tag || '').toLowerCase().split(/[-_]/)[0];
    return SUPPORTED.indexOf(p) !== -1 ? p : 'en';
  }
  function systemDark() {
    try {
      // window.matchMedia live nachschlagen (Tests können es entfernen);
      // kein matchMedia -> als dunkel annehmen (CSS-Default ist dunkel).
      var mm = window.matchMedia;
      if (typeof mm !== 'function') return true;
      return !!mm.call(window, '(prefers-color-scheme: dark)').matches;
    } catch (e) { return true; }
  }
  function systemPrefs() {
    // window.AndroidBridge live nachschlagen: Tests können es entfernen/ersetzen
    var b = window.AndroidBridge;
    if (b && typeof b.getSystemPrefs === 'function') {
      try {
        var raw = b.getSystemPrefs();
        if (typeof raw === 'string') {
          var p = JSON.parse(raw);
          return { language: p.language || '', dark: !!p.dark };
        }
      } catch (e) { /* Fallback unten */ }
    }
    return { language: navigator.language || 'en', dark: systemDark() };
  }
  function applySystemPrefs() {
    var prefs = systemPrefs();
    var newLang = mapLang(prefs.language);
    var langChanged = newLang !== lang;
    lang = newLang;
    L = DICT[lang];
    try { document.documentElement.lang = lang; } catch (e) {}
    try { document.documentElement.dataset.theme = prefs.dark ? 'dark' : 'light'; } catch (e) {}
    if (langChanged) {
      // Positions-Quellen-String ('GPS/Netz' etc.) neu übersetzen
      if (state.pos) state.pos.source = tr(state.lastLoc && typeof state.lastLoc.lat === 'number' ? 'posGps' : 'posManual');
      applyI18n();
      if (typeof render === 'function') render();
    }
  }
  window.addEventListener('focus', applySystemPrefs);
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'visible') applySystemPrefs();
  });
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
    pos: null, src: 'csv', lastLoc: null,
    selected: null, mapOpen: false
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

  /* Merge-Vertrag: Live-Zeilen ersetzen Base-Zeilen mit gleichem Callsign
     (case-insensitive), alle anderen Base-Zeilen bleiben erhalten; die
     incoming-Zeilen werden angehängt. So gehen CSV-Stationen, die die API
     nicht mehr liefert, nicht verloren, und API-Ports gewinnen. */
  function mergeRows(base, incoming) {
    base = base || [];
    incoming = incoming || [];
    var overrides = Object.create(null);
    var manualType = Object.create(null);
    base.forEach(function (r) {
      var cs = String((r && r.callsign) || '').toLowerCase();
      var t = String((r && r.type) || 'node').toLowerCase();
      // Eine manuell in der CSV gesetzte Kennzeichnung (bbs/digi) gilt pro Callsign
      // weiter, auch wenn die API den Node mit einem anderen Kommentar liefert.
      if (t === 'bbs' || (t === 'digi' && manualType[cs] !== 'bbs')) manualType[cs] = t;
    });
    incoming.forEach(function (r) {
      overrides[String((r && r.callsign) || '').toLowerCase()] = true;
      var t = manualType[String((r && r.callsign) || '').toLowerCase()];
      if (r && t && t !== 'node') r.type = t;
    });
    var kept = base.filter(function (r) {
      return !overrides[String((r && r.callsign) || '').toLowerCase()];
    });
    return kept.concat(incoming);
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
    card.addEventListener('click', function () {
      card.classList.toggle('open');
      // Hochformat: Klick darf KEINE Auswahl/Hervorhebung auslösen.
      if (isLandscape()) selectStation(s.callsign);
    });
    return card;
  }

  function render() {
    var list = $('list');
    if (!list) return;
    var allVisible = visibleStations();
    var vis = allVisible.slice(0, state.limit);
    var frag = document.createDocumentFragment();
    vis.forEach(function (x) {
      frag.appendChild(stationCard(x.station, x.ports));
    });
    list.replaceChildren(frag);
    $('empty').hidden = vis.length > 0;
    var more = $('btn-more');
    more.hidden = vis.length <= state.limit;
    more.textContent = fmt(tr('more') + ' (+' + PAGE + ')', {});
    var pos = state.pos;
    var offlineNote = isOnline() ? '' : ' · ' + tr('mapOffline');
    setStatus(statusBase() + ' · ' + (pos ? pos.source + ' ' + pos.lat.toFixed(3) + ', ' + pos.lon.toFixed(3)
      : tr('posNone')) + (pos ? '' : ' · ' + tr('noSort')) + offlineNote);
    updateMap(allVisible); // Karte zeigt alle gefilterten Stationen, nicht nur die 1. Seite
    syncSelection();
    syncMapVisibility();
  }

  function applyI18n() {
    Array.prototype.forEach.call(document.querySelectorAll('[data-i18n]'), function (n) {
      var v = tr(n.getAttribute('data-i18n'));
      if (typeof v === 'string') n.textContent = v;
    });
    Array.prototype.forEach.call(document.querySelectorAll('[data-i18n-ph]'), function (n) {
      n.placeholder = tr(n.getAttribute('data-i18n-ph'));
    });
    /* data-i18n-attr: "attr:key;attr2:key2" — z. B. aria-label/title des Standort-Buttons */
    Array.prototype.forEach.call(document.querySelectorAll('[data-i18n-attr]'), function (n) {
      String(n.getAttribute('data-i18n-attr')).split(';').forEach(function (pair) {
        var parts = pair.split(':');
        if (parts.length !== 2) return;
        var v = tr(parts[1].trim());
        if (typeof v === 'string') n.setAttribute(parts[0].trim(), v);
      });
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
      state.rows = mergeRows(state.rows, rows);
      state.src = 'live';
      state.limit = PAGE;
      try { localStorage.setItem(CACHE_KEY, JSON.stringify({ ts: Date.now(), rows: state.rows })); } catch (e) {}
      try { localStorage.setItem(LAST_UPDATE_KEY, String(Date.now())); } catch (e) {}
      setStatus(fmt(tr('refreshOk'), { n: stationsFor(state.rows).length }));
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

  /* ---- Karte (OpenStreetMap / Leaflet) ------------------------------------ */

  var TYPE_COLORS = { node: '#00e5ff', digi: '#ffb300', bbs: '#c07fff' };
  var leafMap = null;          // L.Map-Instanz (nur bei online + window.L)
  var leafMarkers = {};        // callsign -> circleMarker
  var leafBaseStyle = {};      // callsign -> Basis-Style
  var leafCoords = {};         // callsign -> [lat, lon]

  function isLandscape() {
    try {
      var mm = window.matchMedia;
      if (typeof mm !== 'function') return false;
      return !!mm.call(window, '(orientation: landscape) and (min-width: 700px)').matches;
    } catch (e) { return false; }
  }
  function isOnline() {
    // Nur explizit false zaehlt als offline (Tests koennen navigator.onLine setzen)
    try { return navigator.onLine !== false; } catch (e) { return true; }
  }
  function mapAvailable() {
    var Lg = window.L;
    return isOnline() && !!Lg && typeof Lg.map === 'function' &&
      typeof Lg.tileLayer === 'function' && typeof Lg.circleMarker === 'function' &&
      !!$('map');
  }

  function initMap() {
    if (leafMap) return leafMap;
    if (!mapAvailable()) return null;
    try {
      var Lg = window.L;
      leafMap = Lg.map('map');
      leafMap.addLayer(Lg.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '© OpenStreetMap contributors', maxZoom: 19
      }));
    } catch (e) { leafMap = null; }
    return leafMap;
  }

  function destroyMap() {
    if (!leafMap) return;
    try { leafMap.remove(); } catch (e) {}
    leafMap = null;
    leafMarkers = {};
    leafBaseStyle = {};
    leafCoords = {};
  }

  /* Leaflet muss nach dem Einblenden des Containers die Groesse neu messen;
     sonst bleibt die Karte im Hochformat auf 0x0 bzw. in einem winzigen Feld. */
  function refreshMapSize() {
    if (!leafMap || typeof leafMap.invalidateSize !== 'function') return;
    try { leafMap.invalidateSize({ animate: false }); } catch (e) {}
  }

  function escapeHtml(s) {
    return String(s === undefined || s === null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  function popupHtml(s, ports) {
    var lines = ['<b>' + escapeHtml(s.callsign || '—') + '</b>',
      escapeHtml(tr('detail.qth')) + ': ' + escapeHtml(s.qth || tr('unknown'))];
    (ports || []).forEach(function (p) { lines.push(escapeHtml(pairText(p))); });
    return lines.join('<br>');
  }

  function updateMap(vis) {
    if (!mapAvailable()) { destroyMap(); return; }
    var map = initMap();
    if (!map) return;
    var Lg = window.L;
    // Alte Marker entfernen, neue fuer alle Stationen mit gueltigen Koordinaten
    Object.keys(leafMarkers).forEach(function (cs) {
      try { map.removeLayer(leafMarkers[cs]); } catch (e) {}
    });
    leafMarkers = {};
    leafBaseStyle = {};
    leafCoords = {};
    var pts = [];
    (vis || []).forEach(function (x) {
      var s = x.station;
      var lat = Number(s.lat), lon = Number(s.lon);
      if (!isFinite(lat) || !isFinite(lon)) return;
      var color = TYPE_COLORS[s.type] || TYPE_COLORS.node;
      try {
        var m = Lg.circleMarker([lat, lon], {
          radius: 8, color: color, fillColor: color, fillOpacity: 0.8, weight: 2
        });
        if (typeof m.bindPopup === 'function') m.bindPopup(popupHtml(s, x.ports));
        if (typeof m.on === 'function') {
          m.on('click', function () {
            if (isLandscape()) selectStation(s.callsign, true);
          });
        }
        map.addLayer(m);
        leafMarkers[s.callsign] = m;
        leafBaseStyle[s.callsign] = { weight: 2, color: color };
        leafCoords[s.callsign] = [lat, lon];
        pts.push([lat, lon]);
      } catch (e) { /* Marker einzeln überspringen */ }
    });
    if (pts.length) {
      try { map.fitBounds(Lg.latLngBounds ? Lg.latLngBounds(pts) : pts); } catch (e) {}
    }
  }

  /* Auswahl im Querformat: Klick auf Karte oder Liste setzt state.selected */
  function selectStation(cs, fromMap) {
    state.selected = state.selected === cs ? null : cs;
    syncSelection();
    if (fromMap) {
      // umgekehrt: Listeneintrag markieren und herausscrollen
      var card = document.querySelector('#list .card[data-callsign="' +
        String(cs).replace(/"/g, '\\"') + '"]');
      if (card && state.selected && typeof card.scrollIntoView === 'function') {
        try { card.scrollIntoView({ block: 'nearest' }); } catch (e) {}
      }
    }
  }

  function syncSelection() {
    var sel = isLandscape() ? state.selected : null;
    Array.prototype.forEach.call(document.querySelectorAll('#list .card'), function (c) {
      var on = !!sel && c.getAttribute('data-callsign') === sel;
      if (on) c.classList.add('selected'); else c.classList.remove('selected');
    });
    Object.keys(leafMarkers).forEach(function (cs) {
      var m = leafMarkers[cs];
      if (typeof m.setStyle !== 'function') return;
      try {
        m.setStyle(cs === sel ? { weight: 4, color: '#ffb454', fillColor: '#ffb454', fillOpacity: 1 } : leafBaseStyle[cs]);
      } catch (e) {}
    });
    if (sel && leafMap && leafCoords[sel] && typeof leafMap.panTo === 'function') {
      try { leafMap.panTo(leafCoords[sel]); } catch (e) {}
    }
  }

  function syncMapVisibility() {
    var ok = mapAvailable();
    var pane = $('map-pane'), btn = $('btn-map'), off = $('map-offline');
    if (pane) pane.hidden = !ok;
    if (btn) btn.hidden = !ok;
    if (off) off.hidden = ok;
  }

  function reevalMap() {
    // online/offline-Wechsel: Map-Instanz verwerfen bzw. verstecken
    if (!mapAvailable()) destroyMap();
    syncMapVisibility();
    if (!isLandscape()) { state.selected = null; syncSelection(); }
    if (mapAvailable()) { updateMap(visibleStations()); refreshMapSize(); }
  }

  /* ---- Menü (Lizenz / Repo / Spenden) -------------------------------------- */

  var REPO_URL = 'https://github.com/AI-Slopware/packetradio-node-list-android';
  var DONATE_URL = 'https://www.paypal.com/donate/?hosted_button_id=ZDB5ZSNJNK9XQ';

  function openUrl(url) {
    var b = window.AndroidBridge;
    if (b && typeof b.openUrl === 'function') {
      try { b.openUrl(url); return; } catch (e) { /* Fallback unten */ }
    }
    window.open(url, '_blank');
  }

  function openMenu() {
    var menu = $('menu');
    if (!menu) return;
    // Lizenztext frisch aus window.LICENSE_TEXT einfuegen (textContent, nie innerHTML)
    var pre = $('license-text');
    if (pre) {
      var txt = window.LICENSE_TEXT;
      pre.textContent = typeof txt === 'string' ? txt : '';
    }
    menu.hidden = false;
    var close = $('btn-menu-close');
    if (close && typeof close.focus === 'function') { try { close.focus(); } catch (e) {} }
  }

  function closeMenu() {
    var menu = $('menu');
    if (menu) menu.hidden = true;
  }

  function menuOpen() {
    var menu = $('menu');
    return !!menu && !menu.hidden;
  }

  function bind() {
    var btnMenu = $('btn-menu');
    if (btnMenu) btnMenu.addEventListener('click', openMenu);
    var btnMenuClose = $('btn-menu-close');
    if (btnMenuClose) btnMenuClose.addEventListener('click', closeMenu);
    var menu = $('menu');
    if (menu) menu.addEventListener('click', function (e) {
      if (e.target === menu) closeMenu(); // Backdrop-Klick schliesst
    });
    document.addEventListener('keydown', function (e) {
      if ((e.key === 'Escape' || e.key === 'Esc') && menuOpen()) closeMenu();
    });
    var btnRepo = $('link-repo');
    if (btnRepo) btnRepo.addEventListener('click', function () { openUrl(REPO_URL); });
    var btnDonate = $('link-donate');
    if (btnDonate) btnDonate.addEventListener('click', function () { openUrl(DONATE_URL); });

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
    function closeMapView() {
      state.mapOpen = false;
      document.getElementById('app').classList.remove('map-open');
      var btnList = $('btn-list'); if (btnList) btnList.hidden = true;
      reevalMap(); // syncMapVisibility stellt #btn-map-Sichtbarkeit wieder her
    }
    var btnMap = $('btn-map');
    if (btnMap) btnMap.addEventListener('click', function () {
      state.mapOpen = true;
      document.getElementById('app').classList.add('map-open');
      reevalMap();
      // Hochformat: Karten-Button durch Listen-Button ersetzen (nach reevalMap,
      // damit syncMapVisibility die Toggles nicht zuruechdbiegt).
      // Nur auf small screens, wenn die Karte sichtbar ist (syncMapVisibility
      // haengt von mapAvailable(), das online + window.L erfordert).
      var isNarrow = !isLandscape();
      if (isNarrow) {
        // Hochformat: Kartenbutton wird durch den Listen-Button ersetzt.
        btnMap.hidden = true;
        var btnList = $('btn-list');
        if (btnList) btnList.hidden = false;
      } else {
        // Sichtbarkeit von #btn-map bleibt bei syncMapVisibility(); nur der
        // Listen-Button wird hier wieder ausgeblendet.
        var btnList2 = $('btn-list');
        if (btnList2) btnList2.hidden = true;
      }
      if (mapAvailable()) { render(); updateMap(visibleStations()); }
      // Erst nach dem Einblenden des Containers kann Leaflet die Groesse korrekt messen.
      refreshMapSize();
      setTimeout(refreshMapSize, 100);
    });
    var btnBack = $('btn-map-back');
    if (btnBack) btnBack.addEventListener('click', closeMapView);
    var btnList = $('btn-list');
    if (btnList) btnList.addEventListener('click', closeMapView);
  }

  function init() {
    applySystemPrefs(); // Sprache/Theme aus Systemeinstellungen holen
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
    // online/offline- und Sichtbarkeitswechsel reevaluieren die Karte
    window.addEventListener('online', reevalMap);
    window.addEventListener('offline', reevalMap);
    window.addEventListener('focus', reevalMap);
    document.addEventListener('visibilitychange', reevalMap);
    window.addEventListener('resize', refreshMapSize);
    window.addEventListener('orientationchange', function () { setTimeout(refreshMapSize, 200); });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else { init(); }
})();
