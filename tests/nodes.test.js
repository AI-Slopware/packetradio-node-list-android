/* tests/nodes.test.js — node --test tests/nodes.test.js
 * Laedt www/nodes.js als classic Script via vm in ein simuliertes window.
 */
"use strict";

const test = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

// --- Modul in Node laden (window simulieren) ---
function loadNodes() {
  const code = fs.readFileSync(
    path.join(__dirname, "..", "www", "nodes.js"), "utf8");
  const win = {};
  const ctx = vm.createContext({ window: win, console });
  vm.runInContext(code, ctx, { filename: "nodes.js" });
  assert.ok(win.Nodes, "window.Nodes muss definiert sein");
  return win.Nodes;
}
const N = loadNodes();

// --- parseCsv ---
test("parseCsv: Header, Zahlen und leere Felder", () => {
  const csv = [
    "callsign;qth;freq;baud;comment;lat;lon;port;type;software;reported;band;mode;modulation;bitrate;usage",
    "TEST-1;IO91fr;144.95;1200;Hallo;53.4;-2.9;1;node;BPQ32;2026-01-01T00:00;2m;AX.25;FSK;0;Access",
    "TEST-2;EM11HN;;;;;;;BBS;;;;;;;"
  ].join("\n");
  const rows = N.parseCsv(csv);
  assert.strictEqual(rows.length, 2);
  assert.strictEqual(rows[0].callsign, "TEST-1");
  assert.strictEqual(rows[0].qth, "IO91fr");
  assert.strictEqual(rows[0].freq, "144.95");
  assert.strictEqual(rows[0].baud, "1200");
  assert.strictEqual(rows[0].comment, "Hallo");
  assert.strictEqual(rows[0].type, "node");
  // leere Felder -> "" bzw. null fuer lat/lon
  assert.strictEqual(rows[1].freq, "");
  assert.strictEqual(rows[1].baud, "");
  assert.strictEqual(rows[1].type, "BBS");
  assert.strictEqual(rows[1].lat, null);
  assert.strictEqual(rows[1].lon, null);
  // Zahlenfelder aus Zeile 1
  assert.strictEqual(rows[0].lat, 53.4);
  assert.strictEqual(rows[0].lon, -2.9);
});

test("parseCsv: RFC4180-Quotes und Semikolon im Kommentar", () => {
  const csv = 'callsign;qth;comment\r\n"Q;1";IO91;"hallo; ""welt"""\r\n';
  const rows = N.parseCsv(csv);
  assert.strictEqual(rows.length, 1);
  assert.strictEqual(rows[0].callsign, "Q;1");
  assert.strictEqual(rows[0].comment, 'hallo; "welt"');
});

test("parseCsv: leerer Text -> []", () => {
  assert.strictEqual(N.parseCsv("").length, 0);
  assert.strictEqual(N.parseCsv(null).length, 0);
});

// --- gridToLatLon (Maidenhead 4/6/8) ---
test("gridToLatLon: 4-Zeichen IO91", () => {
  const c = N.gridToLatLon("IO91");
  assert.ok(c, "muss konvertieren");
  // IO91: Feld Mitte ~ (53.5, -2.0)  (Band 50-51 lat? nein: O=14 -> 50..60? IO91: I=8 -> lon -20..0, O -> lat 50..60)
  assert.ok(c.lat > 50 && c.lat < 60, "lat in 50..60: " + c.lat);
  assert.ok(c.lon > -20 && c.lon < 0, "lon in -20..0: " + c.lon);
});

test("gridToLatLon: 6-Zeichen EM11HN und JN18AS", () => {
  const em = N.gridToLatLon("EM11HN");
  assert.ok(em);
  // EM11: E=4 -> lon-Band -100..-80 (20°), M=12 -> lat-Band 30..40 (10°)
  assert.ok(em.lat > 30 && em.lat < 40, "EM11 lat: " + em.lat);
  assert.ok(em.lon > -100 && em.lon <= -80, "EM11 lon: " + em.lon);
  // Feld 3-Ziffer '1' => 2°-Lon-Subband -98..-96; Feld 4-Ziffer '1' => 1°-Lat-Subband 31..32
  assert.ok(em.lon >= -98 - 1e-6 && em.lon <= -96 + 1e-6, "EM11 Lon-Subband: " + em.lon);
  assert.ok(em.lat >= 31 - 1e-6 && em.lat <= 32 + 1e-6, "EM11 Lat-Subband: " + em.lat);
  // JN18: J=9 -> lon 0..20, N=13 -> lat 40..50
  const jn = N.gridToLatLon("JN18AS");
  assert.ok(jn);
  assert.ok(jn.lat > 40 && jn.lat < 50, "JN18 lat: " + jn.lat);
  assert.ok(jn.lon > 0 && jn.lon < 20, "JN18 lon: " + jn.lon);
  // 6-Zeichen liegt im 4-Zeichen-Feld (gleicher Mutter-Block)
  const em4 = N.gridToLatLon("EM11");
  assert.ok(Math.abs(em4.lat - em.lat) <= 1.0 + 1e-6);   // <= 1° Lat-Feldhoehe
  assert.ok(Math.abs(em4.lon - em.lon) <= 2.0 + 1e-6);   // <= 2° Lon-Feldbreite
});

test("gridToLatLon: 8-Zeichen IO81LE75 liegt im 6-Feld IO81LE", () => {
  const c8 = N.gridToLatLon("IO81LE75");
  const c6 = N.gridToLatLon("IO81LE");
  assert.ok(c8 && c6);
  // 8-Zeichen-Subfeld liegt im 6-Zeichen-Feld: Abweichung <= Feldausdehnung (5' Lon, 2.5' Lat)
  assert.ok(Math.abs(c8.lat - c6.lat) <= 2.5 / 60 + 1e-9, "lat diff: " + Math.abs(c8.lat - c6.lat));
  assert.ok(Math.abs(c8.lon - c6.lon) <= 5 / 60 + 1e-9, "lon diff: " + Math.abs(c8.lon - c6.lon));
});

test("gridToLatLon: Gross/Klein, Leerzeichen, Ungueltig -> null", () => {
  assert.deepStrictEqual(N.gridToLatLon("io91fr"), N.gridToLatLon("IO91FR"));
  assert.deepStrictEqual(N.gridToLatLon("  IO91fr  "), N.gridToLatLon("IO91FR"));
  assert.strictEqual(N.gridToLatLon(""), null);
  assert.strictEqual(N.gridToLatLon(null), null);
  assert.strictEqual(N.gridToLatLon("ZZ91"), null);   // Z ausserhalb A-R
  assert.strictEqual(N.gridToLatLon("IO9"), null);     // zu kurz
  assert.strictEqual(N.gridToLatLon("IO91A"), null);   // 5 Zeichen ungueltig
});

test("gridToLatLon: reale API-Paare (Locator <-> coords) konsistent", () => {
  // Aus den echten UK-Daten: locator + coords并同时 vorhanden.
  // Pruefe ein bekanntes Paar: IO81UB ~ (51.03, -2.29) laut API.
  const c = N.gridToLatLon("IO81UB");
  assert.ok(c);
  assert.ok(Math.abs(c.lat - 51.033) < 0.6, "IO81UB lat ~51: " + c.lat);
  assert.ok(Math.abs(c.lon - -2.287) < 1.5, "IO81UB lon ~-2.3: " + c.lon);
});

// --- distanceKm ---
test("distanceKm: Known values", () => {
  // London -> Paris ~ 334-340 km
  const d = N.distanceKm(51.5074, -0.1278, 48.8566, 2.3522);
  assert.ok(d > 330 && d < 345, "LDN-PAR: " + d);
  // identischer Punkt -> 0
  assert.strictEqual(N.distanceKm(52, 0, 52, 0), 0);
  // 1 Grad Lat ~ 111 km
  const d2 = N.distanceKm(50, 0, 51, 0);
  assert.ok(Math.abs(d2 - 111.19) < 1, "1grad lat: " + d2);
  // 1 Grad Aequator ~ 111.32 km
  const d3 = N.distanceKm(0, 0, 0, 1);
  assert.ok(Math.abs(d3 - 111.32) < 1, "1grad lon: " + d3);
  // Symmetrie
  assert.ok(Math.abs(N.distanceKm(51, -1, 48, 3) - N.distanceKm(48, 3, 51, -1)) < 1e-9);
});

// --- classify ---
test("classify: bbs / digi / node", () => {
  assert.strictEqual(N.classify({ comment: "Anything Goes BBS", usage: "" }), "bbs");
  assert.strictEqual(N.classify({ comment: "", mode: "", usage: "Mailbox" }), "bbs");
  assert.strictEqual(N.classify({ comment: "bulletin board" }), "bbs");
  assert.strictEqual(N.classify({ comment: "WIDE1-1,WIDE2-1" }), "node");
  assert.strictEqual(N.classify({ comment: "digi path" }), "digi");
  assert.strictEqual(N.classify({ comment: "", mode: "DIGI-PEAT" }), "digi");
  assert.strictEqual(N.classify({ comment: "2m Access" }), "node");
  assert.strictEqual(N.classify(null), "node");
  // BBS laesst Digi nicht ueberstrahlen
  assert.strictEqual(N.classify({ comment: "BBS digi" }), "bbs");
});

// --- rowsFromApi ---
test("rowsFromApi: API-JSON -> gleiche Rows wie parseCsv", () => {
  const api = {
    nodes: {
      "TEST-7": {
        callsign: "TEST-7",
        received: "2026-01-01T00:00:00",
        location: { locator: "IO91fr", coords: { lat: 53.4, lon: -2.9 } },
        software: { name: "BPQ32", version: "6.0" },
        ports: [
          { id: "1", freq: 0, baud: 1200, comment: "VHF 144.950 MHz 1200 bps",
            mode: "AX.25", modulation: "FSK", bitrate: 0, usage: "Access" },
          { id: "2", freq: 145.575, baud: 0, comment: "BBS port",
            mode: "", modulation: "", bitrate: 0, usage: "" }
        ]
      },
      "TEST-NOCOORD": {
        callsign: "TEST-NOCOORD",
        received: "2026-01-01T00:00:00",
        location: { locator: "", coords: null },
        software: null,
        ports: [{ id: "1", freq: 0, baud: 0, comment: "x" }]
      }
    }
  };
  const rows = N.rowsFromApi(api);
  assert.strictEqual(rows.length, 3); // 2 Ports + 1 (knoten ohne coords zaehlt 1 port)
  const r1 = rows.find(r => r.callsign === "TEST-7" && r.port === "1");
  assert.ok(r1);
  assert.strictEqual(r1.qth, "IO91fr");
  assert.strictEqual(r1.freq, "144.95");
  assert.strictEqual(r1.baud, "1200");
  assert.strictEqual(r1.type, "node");
  assert.strictEqual(r1.software, "BPQ32 6.0");
  assert.strictEqual(r1.lat, 53.4);
  assert.strictEqual(r1.lon, -2.9);
  const r2 = rows.find(r => r.callsign === "TEST-7" && r.port === "2");
  assert.strictEqual(r2.freq, "145.575");
  assert.strictEqual(r2.type, "bbs"); // Kommentar "BBS port"
  const r3 = rows.find(r => r.callsign === "TEST-NOCOORD");
  assert.ok(r3);
  assert.strictEqual(r3.qth, "");
  assert.strictEqual(r3.lat, null);
  // String-Eingang ebenfalls moeglich
  const rows2 = N.rowsFromApi(JSON.stringify(api));
  assert.strictEqual(rows2.length, rows.length);
});

test("rowsFromApi: freq/baud=0 wird aus dem Kommentar ergaenzt", () => {
  const api = { nodes: { "X-1": { callsign: "X-1", location: {},
    ports: [{ id: "1", freq: 0, baud: 0, comment: "145.030 MHz 1200 bps" }] } } };
  const rows = N.rowsFromApi(api);
  assert.strictEqual(rows.length, 1);
  assert.strictEqual(rows[0].freq, "145.03");
  assert.strictEqual(rows[0].baud, "1200");
  assert.match(rows[0].comment, /145\.030 MHz 1200 bps/);
});

// --- sortByDistance ---
test("sortByDistance: aufsteigend, ohne Koordinaten ans Ende, stabil", () => {
  const rows = [
    { callsign: "FAR", lat: "60", lon: "0", freq: "", comment: "" },
    { callsign: "NOLOC", lat: "", lon: "", freq: "", comment: "" },
    { callsign: "NEAR", lat: "50.1", lon: "-0.1", freq: "", comment: "" },
    { callsign: "MID", lat: "55", lon: "0", freq: "", comment: "" },
    { callsign: "BADLAT", lat: "abc", lon: "0", freq: "", comment: "" }
  ];
  const sorted = N.sortByDistance(rows, 50, 0);
  // Hinweis: Objekte/Arrays stammen aus dem vm-Context -> Werte vergleichen, nicht Referenz
  assert.strictEqual(sorted.map(r => r.callsign).join(","),
    "NEAR,MID,FAR,NOLOC,BADLAT");
  assert.strictEqual(sorted.length, rows.length);
  // Original unveraendert
  assert.strictEqual(rows[0].callsign, "FAR");
  // gleicher Input -> gleiche Reihenfolge (Stabilitaet)
  const again = N.sortByDistance(rows, 50, 0);
  assert.strictEqual(again.map(r => r.callsign).join(","), sorted.map(r => r.callsign).join(","));
});

// --- formatFreq ---
test("formatFreq", () => {
  assert.strictEqual(N.formatFreq({ freq: "144.95" }), "144.95 MHz");
  assert.strictEqual(N.formatFreq({ freq: 145.575 }), "145.575 MHz");
  assert.strictEqual(N.formatFreq({ freq: "" }), "—");
  assert.strictEqual(N.formatFreq({ freq: null }), "—");
  assert.strictEqual(N.formatFreq({}), "—");
  assert.strictEqual(N.formatFreq(null), "—");
  assert.strictEqual(N.formatFreq({ freq: 0 }), "—");
});

test("rowsFromApi: echte API-Frequenz in Hz wird nach MHz umgerechnet", () => {
  const api = { nodes: { "HZ-1": { callsign: "HZ-1",
    location: { coords: { lat: 50, lon: 9 } },
    ports: [{ id: "1", freq: 144937500, baud: 1200, comment: "CH 24" }] } } };
  const row = N.rowsFromApi(api)[0];
  assert.strictEqual(row.freq, "144.9375");
  assert.strictEqual(row.lat, 50);
  assert.strictEqual(typeof row.lat, "number");
});

// --- serviceForFreq ---
test("serviceForFreq: cb / ham / other", () => {
  assert.strictEqual(N.serviceForFreq(27.235), "cb");        // CB 27 MHz
  assert.strictEqual(N.serviceForFreq("27.235"), "cb");
  assert.strictEqual(N.serviceForFreq(26.5), "cb");
  assert.strictEqual(N.serviceForFreq(27.99), "cb");
  assert.strictEqual(N.serviceForFreq(145.05), "ham");        // 2 m
  assert.strictEqual(N.serviceForFreq("7.065"), "ham");       // 40 m
  assert.strictEqual(N.serviceForFreq(50.65), "ham");          // 6 m
  assert.strictEqual(N.serviceForFreq(446.475), "other");     // PMR446
  assert.strictEqual(N.serviceForFreq(26.965), "cb");        // 26.965 liegt in 26.5-27.99
  // Eingaben: Zahl oder String, ungueltig -> other
  assert.strictEqual(N.serviceForFreq(""), "other");
  assert.strictEqual(N.serviceForFreq(null), "other");
  assert.strictEqual(N.serviceForFreq(undefined), "other");
  assert.strictEqual(N.serviceForFreq("abc"), "other");
  assert.strictEqual(N.serviceForFreq(NaN), "other");
  assert.strictEqual(N.serviceForFreq(0), "other");
  assert.strictEqual(N.serviceForFreq(-1), "other");
  // weitere Ham-Baender
  assert.strictEqual(N.serviceForFreq(14.095), "ham");
  assert.strictEqual(N.serviceForFreq(431.1), "ham");
  assert.strictEqual(N.serviceForFreq(1240), "ham");
  // knapp außerhalb -> other
  assert.strictEqual(N.serviceForFreq(26.4), "other");
  assert.strictEqual(N.serviceForFreq(28.0 - 0.5), "cb");     // 27.5 ist CB
  assert.strictEqual(N.serviceForFreq(143.9), "other");
});

// --- groupStations ---
function stationRows() {
  return [
    // AE7GE-1: mehrere Ports, mix aus freq-Zahl und freq-String, freq-lose Zeilen
    { callsign: "AE7GE-1", qth: "CN85la", freq: "145.09", baud: "1200",
      comment: "AFSK 1200 bps", lat: 45.02, lon: -123.04, port: "10",
      type: "node", software: "BPQ32 6.0", reported: "2026-12-17T09:43:50",
      band: "2m", mode: "AX.25", modulation: "AFSK", bitrate: "1200", usage: "Access" },
    { callsign: "AE7GE-1", qth: "CN85la", freq: "", baud: "", comment: "AXIP Link",
      lat: 45.02, lon: -123.04, port: "1", type: "node", software: "BPQ32 6.0",
      reported: "2026-12-17T09:43:50", band: "", mode: "", modulation: "",
      bitrate: "", usage: "Backbone" },
    { callsign: "AE7GE-1", qth: "CN85la", freq: "431.1", baud: "1200",
      comment: "70cm AFSK", lat: 45.02, lon: -123.04, port: "20",
      type: "node", software: "BPQ32 6.0", reported: "2026-12-17T09:43:50",
      band: "70cm", mode: "AX.25", modulation: "AFSK", bitrate: "1200", usage: "Access" },
    // BBS-Station mit digi-Zeile: Typ-Prioritaet bbs > digi > node
    { callsign: "KB7XYZ", qth: "EM11", freq: "144.95", baud: "1200",
      comment: "BBS mailbox", lat: 33.0, lon: -111.0, port: "1",
      type: "bbs", software: "bpq", reported: "r1", band: "2m", mode: "",
      modulation: "", bitrate: "", usage: "" },
    { callsign: "KB7XYZ", qth: "EM11", freq: "433.5", baud: "", comment: "digi peat",
      lat: 33.0, lon: -111.0, port: "2", type: "digi", software: "bpq",
      reported: "r1", band: "", mode: "", modulation: "", bitrate: "", usage: "" },
    // Station ohne jeden freq-Wert -> faellt komplett weg
    { callsign: "NOFREQ-1", qth: "", freq: "", baud: "", comment: "Telnet",
      lat: null, lon: null, port: "1", type: "node", software: "",
      reported: "", band: "", mode: "", modulation: "", bitrate: "", usage: "" }
  ];
}

test("groupStations: gleiche Callsigns zusammengefasst, freq-lose Zeilen fallen weg", () => {
  const stations = N.groupStations(stationRows());
  assert.strictEqual(stations.length, 2, "NOFREQ-1 muss entfallen");
  const ae = stations.find(s => s.callsign === "AE7GE-1");
  assert.ok(ae);
  assert.strictEqual(ae.ports.length, 2);          // nur freq>0 Ports
  assert.strictEqual(ae.ports.map(p => p.freq).join(","), "145.09,431.1");
  assert.strictEqual(ae.type, "node");
  assert.strictEqual(ae.qth, "CN85la");
  assert.strictEqual(ae.lat, 45.02);
  assert.strictEqual(ae.lon, -123.04);
  assert.strictEqual(ae.software, "BPQ32 6.0");
  assert.strictEqual(ae.reported, "2026-12-17T09:43:50");
  // port-Details bleiben pro Port erhalten (freq/baud paarweise)
  assert.strictEqual(ae.ports[0].baud, 1200);
  assert.strictEqual(ae.ports[0].service, "ham");
  assert.strictEqual(ae.ports[1].service, "ham");
  assert.strictEqual(ae.ports[1].band, "70cm");
  assert.strictEqual(stations.find(s => s.callsign === "NOFREQ-1"), undefined);
});

test("groupStations: Typ-Prioritaet bbs > digi > node", () => {
  const stations = N.groupStations(stationRows());
  const kb = stations.find(s => s.callsign === "KB7XYZ");
  assert.ok(kb);
  assert.strictEqual(kb.type, "bbs"); // BBS-Zeile gewinnt gegen digi-Zeile
  assert.strictEqual(kb.ports.length, 2);
  // reine digi-Station
  const digiOnly = N.groupStations([
    { callsign: "D-1", qth: "", freq: "145.05", baud: "1200", comment: "digi",
      lat: null, lon: null, port: "1", type: "digi", software: "", reported: "",
      band: "", mode: "", modulation: "", bitrate: "", usage: "" }
  ]);
  assert.strictEqual(digiOnly[0].type, "digi");
});

test("groupStations: BBS aus frequenzlosem Port macht die ganze Station zu BBS", () => {
  const stations = N.groupStations([
    { callsign: "GB7XYZ", qth: "JO30", freq: "144.95", baud: "1200",
      comment: "2m FM", lat: 50, lon: 9, port: "1", type: "node" },
    { callsign: "GB7XYZ", qth: "JO30", freq: "", baud: "",
      comment: "AXUDP Mailbox - GB7XYZ-1", port: "3", type: "bbs" }
  ]);
  assert.strictEqual(stations.length, 1);
  assert.strictEqual(stations[0].type, "bbs");
  assert.strictEqual(stations[0].ports.length, 1, "frequenzloser Port bleibt verborgen");
});

test("groupStations: Reihenfolge der ersten Begegnung bleibt stabil", () => {
  const rows = stationRows();
  // mischen: Z-Station zuerst
  rows.unshift(rows[3]); rows.splice(4, 1); // KB7XYZ an den Anfang
  const stations = N.groupStations(rows);
  assert.strictEqual(stations.map(s => s.callsign).slice(0, 2).join(","),
    "KB7XYZ,AE7GE-1");
  // leer/null Eingaben
  assert.strictEqual(N.groupStations([]).length, 0);
  assert.strictEqual(N.groupStations(null).length, 0);
});

test("groupStations + serviceForFreq: 27.235 -> cb, freq/baud bleiben Paare", () => {
  const rows = [
    { callsign: "CB-1", qth: "IN90", freq: "27.235", baud: "9600", comment: "CH24",
      lat: 45.1, lon: 11.3, port: "1", type: "node", software: "", reported: "",
      band: "11m", mode: "AX.25", modulation: "FM", bitrate: "", usage: "Mixed" }
  ];
  const st = N.groupStations(rows)[0];
  assert.strictEqual(st.ports[0].freq, 27.235);
  assert.strictEqual(st.ports[0].baud, 9600);
  assert.strictEqual(st.ports[0].service, "cb");
  // echte CSV-Datee als Integrationstest
  const csv = require("fs").readFileSync(
    require("path").join(__dirname, "..", "data", "nodes.csv"), "utf8");
  const all = N.groupStations(N.parseCsv(csv));
  assert.ok(all.length > 0, "CSV muss Stationen liefern");
  const withFreq = all.filter(s => s.ports.every(p => p.freq > 0));
  assert.strictEqual(withFreq.length, all.length);
});
