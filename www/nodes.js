/* nodes.js — classic script, kein ES-Modul. Hängt alles unter window.Nodes.
 * Format/Verhalten definiert in ../CONTRACT.md.
 */
(function (global) {
  "use strict";

  var HEADER = ["callsign", "qth", "freq", "baud", "comment", "lat", "lon",
    "port", "type", "software", "reported", "band", "mode",
    "modulation", "bitrate", "usage"];

  var LON_MIN = -180, LAT_MIN = -90;

  /* ---- CSV ---------------------------------------------------------------- */

  /* Semikolon-getrennt, RFC4180-Quotes; leere Felder -> "" */
  function parseCsv(text) {
    if (text == null) return [];
    text = String(text);
    var rows = [], field = "", row = [], inQ = false, i = 0;
    // BOM entfernen
    if (text.charCodeAt(0) === 0xFEFF) text = text.slice(1);
    while (i < text.length) {
      var ch = text[i];
      if (inQ) {
        if (ch === '"') {
          if (text[i + 1] === '"') { field += '"'; i += 2; continue; }
          inQ = false; i++; continue;
        }
        field += ch; i++; continue;
      }
      if (ch === '"') { inQ = true; i++; continue; }
      if (ch === ";") { row.push(field); field = ""; i++; continue; }
      if (ch === "\n" || ch === "\r") {
        row.push(field); field = "";
        if (ch === "\r" && text[i + 1] === "\n") i++;
        if (row.length > 1 || row[0] !== "") rows.push(row);
        row = []; i++; continue;
      }
      field += ch; i++;
    }
    row.push(field);
    if (row.length > 1 || row[0] !== "") rows.push(row);
    if (!rows.length) return [];
    var header = rows[0].map(function (h) { return String(h).trim(); });
    return rows.slice(1).map(function (cells) {
      var obj = {};
      for (var k = 0; k < header.length; k++) {
        var v = cells[k] == null ? "" : String(cells[k]);
        if (header[k] === "lat" || header[k] === "lon") {
          obj[header[k]] = v === "" ? null : Number(v);
        } else {
          obj[header[k]] = v;
        }
      }
      // fehlende Spalten ergänzen
      for (var h = 0; h < HEADER.length; h++) {
        if (!(HEADER[h] in obj)) obj[HEADER[h]] = "";
      }
      return obj;
    });
  }

  /* ---- Maidenhead -------------------------------------------------------------- */

  function halfCell(len, axis) {
    if (len <= 4) return axis === "lon" ? 1.0 : 0.5;        // 2° x 1° Feld
    if (len <= 6) return axis === "lon" ? 5 / 120 : 2.5 / 120; // 5' x 2.5'
    return axis === "lon" ? 0.5 / 120 : 0.25 / 120;          // 30" x 15"
  }

  /* Maidenhead-Locator (4/6/8 Zeichen, Groß/Klein) -> Mittelpunkt {lat,lon} oder null */
  function gridToLatLon(locator) {
    if (locator == null) return null;
    var s = String(locator).trim().toUpperCase();
    if (!/^[A-R]{2}[0-9]{2}([A-X]{2}([0-9]{2})?)?$/.test(s)) return null;
    var lon = LON_MIN, lat = LAT_MIN;
    lon += (s.charCodeAt(0) - 65) * 20;   // Feld 1: 20° Lon
    lat += (s.charCodeAt(1) - 65) * 10;  // Feld 2: 10° Lat
    if (s.length >= 3) {
      lon += Number(s[2]) * 2;            // Feld 3: 2° Lon
      lat += Number(s[3]) * 1;            // Feld 4: 1° Lat
    }
    if (s.length >= 5) {
      lon += (s.charCodeAt(4) - 65) * (5 / 60);      // Feld 5: 5' Lon
      lat += (s.charCodeAt(5) - 65) * (2.5 / 60);   // Feld 6: 2.5' Lat
    }
    if (s.length >= 7) {
      lon += Number(s[6]) * (0.5 / 60); // Feld 7: 30" Lon
      lat += Number(s[7]) * (0.25 / 60);// Feld 8: 15" Lat
    }
    lat = lat + halfCell(s.length, "lat");
    lon = lon + halfCell(s.length, "lon");
    return { lat: Math.round(lat * 1e7) / 1e7, lon: Math.round(lon * 1e7) / 1e7 };
  }

  /* ---- Entfernung ----------------------------------------------------------------- */

  var R_EARTH = 6371.0088; // km

  function distanceKm(lat1, lon1, lat2, lon2) {
    lat1 = Number(lat1); lon1 = Number(lon1);
    lat2 = Number(lat2); lon2 = Number(lon2);
    if ([lat1, lon1, lat2, lon2].some(function (v) { return !isFinite(v); })) return NaN;
    var toRad = Math.PI / 180;
    var dLat = (lat2 - lat1) * toRad;
    var dLon = (lon2 - lon1) * toRad;
    var a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(lat1 * toRad) * Math.cos(lat2 * toRad) *
      Math.sin(dLon / 2) * Math.sin(dLon / 2);
    return 2 * R_EARTH * Math.asin(Math.min(1, Math.sqrt(a)));
  }

  /* ---- Klassifizierung ---------------------------------------------------------------- */

  var RE_BBS = /bbs|mailbox|bulletin/i;
  var RE_DIGI = /digi|digipeat/i;

  /* rowOrPort: Objekt mit comment/mode/usage/software o. ä. */
  function classify(rowOrPort) {
    var o = rowOrPort || {};
    var blob = [o.comment, o.mode, o.usage, o.software, o.type]
      .filter(function (v) { return v != null && v !== ""; })
      .join(" ");
    if (RE_BBS.test(blob)) return "bbs";
    if (RE_DIGI.test(blob)) return "digi";
    return "node";
  }

  /* ---- Kommentar-Parsing (freq/baud bei 0 ergaenzen) ---------------------------------------- */

  var RE_FREQ_MHZ = /\b(\d{2,3}\.\d{3,4})\s*MHz/i;
  var RE_FREQ_BARE = /\b(\d{3}\.\d{3,4})\b/;
  var RE_BAUD_UNITS = /\b(\d{3,5})\s*(?:bps|bd|baud)\b/i;
  var RE_BAUD_KXY = /\b(\d)\s*[kK]\s*(\d)\b/;
  var BANDS = [[144, 148], [430, 450], [420, 450], [1240, 1300],
    [2300, 2450], [3300, 3500], [5650, 5875], [10100, 10500], [24000, 24050]];

  function parseFreqComment(comment) {
    if (!comment) return 0;
    var m = RE_FREQ_MHZ.exec(comment);
    if (m) return parseFloat(m[1]);
    m = RE_FREQ_BARE.exec(comment);
    if (m) {
      var f = parseFloat(m[1]);
      for (var i = 0; i < BANDS.length; i++) {
        if (f >= BANDS[i][0] && f <= BANDS[i][1]) return f;
      }
    }
    return 0;
  }

  function parseBaudComment(comment) {
    if (!comment) return 0;
    var m = RE_BAUD_KXY.exec(comment);
    if (m) return parseInt(m[1] + m[2], 10) * 100;
    m = RE_BAUD_UNITS.exec(comment);
    if (m) return parseInt(m[1], 10);
    return 0;
  }

  /* ---- API -> Rows ------------------------------------------------------------------------ */

  function num(v) {
    if (v === null || v === undefined || v === "") return "";
    var f = Number(v);
    if (!isFinite(f)) return String(v);
    return String(f);
  }

  /* API-JSON ({nodes:{...}}) -> Rows wie parseCsv */
  function apiFreqMhz(v) {
    var f = Number(v);
    if (!isFinite(f) || f <= 0) return 0;
    return f > 1000 ? f / 1000000 : f; // Live-API liefert Hz
  }

  function rowsFromApi(json) {
    var data = typeof json === "string" ? JSON.parse(json) : json;
    var nodes = data && data.nodes;
    if (!nodes) return [];
    var rows = [];
    Object.keys(nodes).sort().forEach(function (cs) {
      var node = nodes[cs] || {};
      var loc = node.location || {};
      var locator = loc.locator != null ? String(loc.locator).trim() : "";
      var coords = loc.coords || null;
      var lat = coords && coords.lat != null ? Number(coords.lat) : null;
      var lon = coords && coords.lon != null ? Number(coords.lon) : null;
      if ((lat === null || isNaN(lat) || lon === null || isNaN(lon)) && locator) {
        var c = gridToLatLon(locator);
        if (c) { lat = c.lat; lon = c.lon; }
      }
      var qth;
      if (locator) qth = locator;
      else if (lat !== null && lon !== null) qth = lat + ", " + lon;
      else qth = "";
      var sw = node.software || {};
      var software = [sw.name, sw.version].filter(function (v) {
        return v != null && v !== "";
      }).join(" ");
      var reported = node.received != null ? String(node.received) : "";
      var ports = node.ports || [];
      if (!ports.length) {
        ports = [{ id: "", freq: 0, baud: 0, comment: "", mode: "",
          modulation: "", bitrate: 0, usage: "", band: "" }];
      }
      ports.forEach(function (port) {
        port = port || {};
        var comment = port.comment != null ? String(port.comment) : "";
        var freq = apiFreqMhz(port.freq);
        var baud = Number(port.baud) || 0;
        if (!freq) freq = parseFreqComment(comment);
        if (!baud) baud = parseBaudComment(comment);
        rows.push({
          callsign: node.callsign != null ? String(node.callsign) : String(cs),
          qth: qth,
          freq: freq ? num(freq) : "",
          baud: baud ? String(baud) : "",
          comment: comment,
          lat: lat !== null && !isNaN(lat) ? lat : null,
          lon: lon !== null && !isNaN(lon) ? lon : null,
          port: port.id != null ? String(port.id) : "",
          type: classify({ comment: comment, mode: port.mode, usage: port.usage,
            software: software }),
          software: software,
          reported: reported,
          band: port.band != null ? String(port.band) : "",
          mode: port.mode != null ? String(port.mode) : "",
          modulation: port.modulation != null ? String(port.modulation) : "",
          bitrate: port.bitrate ? String(port.bitrate) : "",
          usage: port.usage != null ? String(port.usage) : ""
        });
      });
    });
    return rows;
  }

  /* ---- Funkdienst (serviceForFreq) ------------------------------------------------ */

  /* CB 26.5–27.99 MHz; Ham-Bandaufteilung (MHz) mit ueblichen Bandbreiten. */
  var HAM_BANDS_MHZ = [
    [1.8, 2.0],          // 160 m
    [3.5, 4.0],          // 80 m
    [5.0, 5.4],          // 60 m
    [7.0, 7.3],          // 40 m
    [10.1, 10.15],       // 30 m
    [14.0, 14.5],        // 20 m
    [18.0, 18.2],        // 17 m
    [21.0, 21.5],        // 15 m
    [24.89, 24.99],      // 12 m
    [28.0, 29.7],        // 10 m
    [50.0, 54.0],        // 6 m
    [144.0, 148.0],      // 2 m
    [430.0, 440.0],      // 70 cm (446.475 = PMR446 -> other)
    [1240.0, 1300.0],    // 23 cm
    [2300.0, 2450.0],    // 13 cm
    [3300.0, 3500.0],    // 9 cm
    [5650.0, 5875.0],    // 6 cm
    [10000.0, 10500.0],  // 3 cm
    [24000.0, 24050.0]   // 1.25 cm
  ];

  /* MHz (Zahl oder String) -> "cb" | "ham" | "other"; ungueltig -> "other" */
  function serviceForFreq(value) {
    var f = typeof value === "number" ? value : parseFloat(value);
    if (!isFinite(f) || f <= 0) return "other";
    if (f >= 26.5 && f <= 27.99) return "cb";
    for (var i = 0; i < HAM_BANDS_MHZ.length; i++) {
      if (f >= HAM_BANDS_MHZ[i][0] && f <= HAM_BANDS_MHZ[i][1]) return "ham";
    }
    return "other";
  }

  /* ---- Gruppierung (groupStations) ------------------------------------------------ */

  var TYPE_RANK = { node: 0, digi: 1, bbs: 2 };

  /* Zeilen mit gleichem callsign -> Stationen; nur Ports mit freq > 0. */
  function groupStations(rows) {
    var order = [], byCs = {}, stationRank = Object.create(null), stationType = Object.create(null);
    // Typ aus ALLEN Zeilen eines Callsigns bestimmen - auch aus Ports ohne Frequenz.
    (rows || []).forEach(function (r) {
      if (!r) return;
      var cs = r.callsign == null ? "" : String(r.callsign);
      var t = classify({ comment: r.comment, mode: r.mode, usage: r.usage,
        software: r.software, type: r.type });
      var rank = TYPE_RANK[t] != null ? TYPE_RANK[t] : 0;
      if (stationRank[cs] === undefined || rank > stationRank[cs]) {
        stationRank[cs] = rank; stationType[cs] = t;
      }
    });
    (rows || []).forEach(function (r) {
      if (!r) return;
      var cs = r.callsign == null ? "" : String(r.callsign);
      var f = Number(r.freq);
      if (!isFinite(f) || f <= 0) return; // freq-lose Eintraege entfallen
      var st = byCs[cs];
      if (!st) {
        st = byCs[cs] = {
          callsign: cs,
          qth: "", lat: null, lon: null,
          type: "node", software: "", reported: "",
          _rank: 0,
          ports: []
        };
        order.push(cs);
      }
      // qth/lat/lon/software/reported von der Station (erste nicht-leere Angabe)
      if (!st.qth && r.qth != null && r.qth !== "") st.qth = String(r.qth);
      if (st.lat == null && r.lat != null && r.lat !== "" && isFinite(Number(r.lat))) {
        st.lat = Number(r.lat);
      }
      if (st.lon == null && r.lon != null && r.lon !== "" && isFinite(Number(r.lon))) {
        st.lon = Number(r.lon);
      }
      if (!st.software && r.software != null && r.software !== "") st.software = String(r.software);
      if (!st.reported && r.reported != null && r.reported !== "") st.reported = String(r.reported);
      // Stationstyp aus allen Ports des Callsigns (inkl. frequenzloser Ports)
      var t = stationType[cs] || "node";
      st._rank = stationRank[cs] === undefined ? 0 : stationRank[cs];
      st.type = t;
      var baud = Number(r.baud);
      st.ports.push({
        freq: f,
        baud: isFinite(baud) && baud > 0 ? baud : 0,
        comment: r.comment != null ? String(r.comment) : "",
        port: r.port != null ? String(r.port) : "",
        band: r.band != null ? String(r.band) : "",
        mode: r.mode != null ? String(r.mode) : "",
        modulation: r.modulation != null ? String(r.modulation) : "",
        bitrate: r.bitrate != null ? String(r.bitrate) : "",
        usage: r.usage != null ? String(r.usage) : "",
        service: serviceForFreq(f)
      });
    });
    return order.map(function (cs) {
      var st = byCs[cs];
      return {
        callsign: st.callsign, qth: st.qth, lat: st.lat, lon: st.lon,
        type: st.type, software: st.software, reported: st.reported,
        ports: st.ports
      };
    });
  }

  /* ---- Sortierung ------------------------------------------------------------------------- */

  /* Neues Array, aufsteigende Entfernung; Rows ohne Koordinaten ans Ende, sonst stabil. */
  function sortByDistance(rows, lat, lon) {
    lat = Number(lat); lon = Number(lon);
    var withPos = [], without = [];
    (rows || []).forEach(function (r, idx) {
      var la = r.lat === "" || r.lat == null ? null : Number(r.lat);
      var lo = r.lon === "" || r.lon == null ? null : Number(r.lon);
      if (isFinite(la) && isFinite(lo) && isFinite(lat) && isFinite(lon)) {
        withPos.push({ r: r, idx: idx, d: distanceKm(lat, lon, la, lo) });
      } else {
        without.push({ r: r, idx: idx });
      }
    });
    withPos.sort(function (a, b) { return a.d - b.d || a.idx - b.idx; });
    var out = withPos.map(function (x) { return x.r; });
    without.forEach(function (x) { out.push(x.r); });
    return out;
  }

  /* ---- Formatierung ---------------------------------------------------------------------------- */

  function formatFreq(row) {
    if (!row) return "—";
    var f = row.freq;
    if (f === "" || f === null || f === undefined) return "—";
    var n = Number(f);
    if (!isFinite(n) || n <= 0) return "—";
    return n + " MHz";
  }

  global.Nodes = {
    HEADER: HEADER,
    parseCsv: parseCsv,
    gridToLatLon: gridToLatLon,
    distanceKm: distanceKm,
    classify: classify,
    rowsFromApi: rowsFromApi,
    sortByDistance: sortByDistance,
    formatFreq: formatFreq,
    serviceForFreq: serviceForFreq,
    groupStations: groupStations
  };
})(typeof window !== "undefined" ? window : this);
