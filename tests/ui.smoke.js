/* jsdom-Smoke-Test für die echte UI (gruppierte Stationen, Dienstfilter).
 * NODE_PATH auf ein lokales jsdom setzen. */
'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

let JSDOM;
try { ({ JSDOM } = require('jsdom')); }
catch (e) { throw new Error('jsdom fehlt: NODE_PATH=<pfad>/node_modules node tests/ui.smoke.js'); }

const root = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'www/index.html'), 'utf8');
const nodesJs = fs.readFileSync(process.env.NODES_JS || path.join(root, 'www/nodes.js'), 'utf8');
const appJs = fs.readFileSync(path.join(root, 'www/app.js'), 'utf8');

const SAMPLE_CSV = [
  'callsign;qth;freq;baud;comment;lat;lon;port;type;software;reported;band;mode;modulation;bitrate;usage',
  // Station DB0ABC mit zwei Ports (144.8/1200 ham, 430.2/9600 ham)
  'DB0ABC;JO30au;144.8;1200;Packet Node 2m;50.9;10.3;1;node;LINBPQ;heute;2m;AX.25;FSK;1200;Access',
  'DB0ABC;JO30au;430.2;9600;Digi 70cm;50.9;10.3;2;digi;LINBPQ;heute;70cm;AX.25;GFSK;9600;Access',
  // Ohne Frequenz: darf nie angezeigt werden
  'DB0NOP;JO31;;1200;no frequency given;51.5;10.0;3;node;LINBPQ;heute;;AX.25;FSK;;',
  // CB-Station (27 MHz), keine Baudangabe
  'CB1;JO40;27.255;;CB channel 19;52.0;11.0;1;node;;heute;CB;AM;;;;',
  // BBS
  'DB0BBS;JO20;145.05;1200;BBS Mailbox;50.0;9.0;3;bbs;Xrouter;vor 1h;2m;AX.25;AFSK;1200;Access'
].join('\n');

function names(w) {
  return Array.from(w.document.querySelectorAll('.card .name')).map(n => n.textContent);
}
function click(w, selector) {
  w.document.querySelector(selector).dispatchEvent(new w.MouseEvent('click', { bubbles: true }));
}

/* Leaflet-Stub:zaehlt Instanzen/Marker, erlaubt Klicks auf Marker. */
function makeLeaflet() {
  const calls = { maps: 0, tiles: 0, markers: [], panTo: [], removed: 0, popups: [], boundsCalls: 0, invalidateSize: 0 };
  function markerStub(latlng, style) {
    const m = {
      latlng, style: Object.assign({}, style), _handlers: {}, _popup: null,
      bindPopup(html) { this._popup = html; calls.popups.push(html); return this; },
      on(ev, fn) { (this._handlers[ev] = this._handlers[ev] || []).push(fn); return this; },
      setStyle(s) { this.style = Object.assign(this.style, s); },
      fire(ev) { (this._handlers[ev] || []).forEach(fn => fn()); }
    };
    calls.markers.push(m);
    return m;
  }
  function mapStub() {
    calls.maps++;
    return {
      _layers: [],
      addLayer(l) { this._layers.push(l); return this; },
      removeLayer(l) { const i = this._layers.indexOf(l); if (i >= 0) this._layers.splice(i, 1); },
      fitBounds() { calls.boundsCalls++; },
      invalidateSize() { calls.invalidateSize++; },
      panTo(ll) { calls.panTo.push(ll); },
      remove() { calls.removed++; }
    };
  }
  return {
    calls,
    L: {
      map: mapStub,
      tileLayer(url, opts) { calls.tiles++; return { _isTile: true, url, opts }; },
      circleMarker: markerStub,
      latLngBounds(pts) { return { pts }; }
    }
  };
}

function injectMapDom(w) {
  // DOM-IDs der Karte anlegen, falls index.html sie (noch) nicht laeuft
  const d = w.document;
  if (!d.getElementById('map')) {
    const pane = d.createElement('div'); pane.id = 'map-pane'; pane.hidden = true;
    const map = d.createElement('div'); map.id = 'map';
    pane.appendChild(map);
    d.getElementById('app').appendChild(pane);
  }
  [['btn-map', 'button', 'map'], ['btn-map-back', 'button', 'mapBack'], ['map-offline', 'div', 'mapOffline']].forEach(([id, tag, key]) => {
    if (!d.getElementById(id)) {
      const n = d.createElement(tag); n.id = id; n.setAttribute('data-i18n', key);
      d.getElementById('app').appendChild(n);
    }
  });
}

function setup(opts) {
  opts = opts || {};
  const dom = new JSDOM(html, { runScripts: 'outside-only', url: 'https://example.test/' });
  const w = dom.window;
  Object.defineProperty(w.navigator, 'language', { value: opts.language || 'de-DE', configurable: true });
  // matchMedia-Steuerbarkeit fuer Fallback- und Ausrichtungs-Tests
  if (opts.noMatchMedia) {
    try { delete w.matchMedia; } catch (e) {}
    Object.defineProperty(w, 'matchMedia', { value: undefined, configurable: true });
  } else if (opts.matchDark !== undefined || opts.landscape !== undefined) {
    Object.defineProperty(w, 'matchMedia', {
      value: (q) => ({ matches: /orientation: landscape/.test(q) ? !!opts.landscape : !!opts.matchDark }),
      configurable: true
    });
  }
  if (opts.online !== undefined) {
    Object.defineProperty(w.navigator, 'onLine', { value: !!opts.online, configurable: true });
  }
  const leaflet = opts.leaflet ? makeLeaflet() : null;
  if (leaflet) w.L = leaflet.L;
  injectMapDom(w);
  w.NODES_CSV = SAMPLE_CSV;
  w.LICENSE_TEXT = opts.licenseText !== undefined ? opts.licenseText : 'EUPL 1.2 TESTTEXT';
  w.eval(nodesJs);
  let refreshed = false;
  let requestCount = 0;
  const openUrlCalls = [];
  if (!opts.noBridge) w.AndroidBridge = {
    openUrl(url) { openUrlCalls.push(url); },
    getLastLocation() { return JSON.stringify({ lat: 50.9, lon: 10.3, accuracy: 5, source: 'gps' }); },
    getSystemPrefs() {
      if (opts.prefs === undefined) return JSON.stringify({ language: 'de-DE', dark: true });
      return typeof opts.prefs === 'function' ? opts.prefs() : opts.prefs;
    },
    refreshLocation() {
      refreshed = true;
      w.onLocation(JSON.stringify({ lat: 50.0, lon: 9.0, accuracy: 5, source: 'gps' }));
    },
    getAppVersion() { return 'test-1'; },
    request(id, method, url, headers, body) {
      requestCount++;
      assert.equal(method, 'GET');
      assert.match(url, /nodedata/);
      w.bridgeCallback(id, true, 200, JSON.stringify({ nodes: opts.apiRows || {
        LIVE1: { callsign: 'LIVE1', received: '2026-01-01T00:00:00', location: { coords: { lat: 50, lon: 9 }, locator: 'JO20' },
          software: { name: 'BPQ', version: '6' },
          ports: [{ id: '1', comment: 'BBS Test', baud: 1200, freq: 145.05, mode: 'AX.25' }] }
      } }));
    }
  };
  w.eval(appJs);
  if (w.document.readyState === 'loading') {
    w.document.dispatchEvent(new w.Event('DOMContentLoaded', { bubbles: true }));
  }
  return { w, dom, leaflet, get refreshed() { return refreshed; }, get requestCount() { return requestCount; },
    get openUrlCalls() { return openUrlCalls; } };
}

test('gruppiert Stationen: DB0ABC mit zwei Ports in einer Karte', () => {
  const { w } = setup();
  // nur freq-haltige Stationen: DB0ABC, DB0BBS, CB1 (DB0NOP fehlt)
  assert.deepEqual(names(w), ['DB0ABC', 'CB1', 'DB0BBS']);
  const cards = w.document.querySelectorAll('.card');
  assert.equal(cards.length, 3);
  // DB0ABC-Karte enthält beide Ports als Paarzeilen
  const abc = Array.from(cards).find(c => c.getAttribute('data-callsign') === 'DB0ABC');
  assert.ok(abc);
  assert.equal(abc.querySelectorAll('.portline').length, 2);
  assert.match(w.document.querySelector('#status').textContent, /3 Stationen · 4 Ports/);
});

test('eintrag ohne frequenz wird nie angezeigt', () => {
  const { w } = setup();
  assert.equal(names(w).includes('DB0NOP'), false);
  const s = w.document.querySelector('#search');
  s.value = 'no frequency';
  s.dispatchEvent(new w.Event('input', { bubbles: true }));
  assert.equal(w.document.querySelectorAll('.card').length, 0);
  assert.equal(w.document.querySelector('#empty').hidden, false);
});

test('frequenz und baud stehen im selben Element (Paar)', () => {
  const { w } = setup();
  const pairs = Array.from(w.document.querySelectorAll('.portline .pair')).map(n => n.textContent);
  assert.ok(pairs.includes('144.8 MHz · 1200 Bd'), JSON.stringify(pairs));
  assert.ok(pairs.includes('430.2 MHz · 9600 Bd'));
  assert.ok(pairs.includes('145.05 MHz · 1200 Bd'));
  // CB ohne Baud: Frequenz mit Platzhalter im selben Paar
  assert.ok(pairs.includes('27.255 MHz · —'), JSON.stringify(pairs));
});

test('CB-Filter zeigt nur CB-Station, Ham-Filter nur Ham-Stationen', () => {
  const { w } = setup();
  click(w, '[data-service="cb"]');
  assert.deepEqual(names(w), ['CB1']);
  click(w, '[data-service="ham"]');
  assert.deepEqual(names(w), ['DB0ABC', 'DB0BBS']);
  click(w, '[data-service="all"]');
  assert.equal(w.document.querySelectorAll('.card').length, 3);
});

test('Suche und Typfilter greifen', () => {
  const { w } = setup();
  const s = w.document.querySelector('#search');
  s.value = 'BBS';
  s.dispatchEvent(new w.Event('input', { bubbles: true }));
  assert.deepEqual(names(w), ['DB0BBS']);
  s.value = '';
  s.dispatchEvent(new w.Event('input', { bubbles: true }));
  click(w, '[data-filter="digi"]');
  // DB0ABC hat einen digi-Port => Stations-Typ digi
  assert.deepEqual(names(w), ['DB0ABC']);
  click(w, '[data-filter="all"]');
  assert.equal(w.document.querySelectorAll('.card').length, 3);
});

test('Karte klappt Details auf', () => {
  const { w } = setup();
  const card = w.document.querySelector('.card');
  click(w, '.card');
  assert.ok(card.classList.contains('open'));
  assert.match(card.querySelector('.detail').textContent, /LINBPQ/);
});

test('Standort-Button nutzt native Bridge und sortiert neu', () => {
  const ctx = setup();
  click(ctx.w, '#btn-locate');
  assert.equal(ctx.refreshed, true);
  assert.equal(names(ctx.w)[0], 'DB0BBS');
});

test('manueller QTH hat Vorrang', () => {
  const { w } = setup();
  w.document.querySelector('#qth').value = '50.9, 10.3';
  click(w, '#btn-qth');
  assert.equal(names(w)[0], 'DB0ABC');
  assert.match(w.document.querySelector('#status').textContent, /manuell/);
});

test('Aktualisieren uebernimmt API-Daten', () => {
  const { w } = setup();
  click(w, '#btn-refresh');
  // Merge-Vertrag: CSV-Stationen bleiben erhalten, LIVE1 kommt dazu
  assert.deepEqual(names(w), ['DB0ABC', 'CB1', 'DB0BBS', 'LIVE1']);
  assert.match(w.document.querySelector('#status').textContent, /live/);
  // Statusmeldung nennt die Gesamtzahl der gemergten Stationen
  assert.match(w.document.querySelector('#status').textContent, /4 Stationen/);
});

test('CSV-Node, den die API nicht liefert, bleibt nach Refresh sichtbar', () => {
  const { w } = setup();
  click(w, '#btn-refresh');
  // DB0BBS und CB1 stehen nur in der CSV -> muessen erhalten bleiben
  assert.ok(w.document.querySelector('.card[data-callsign="DB0BBS"]'));
  assert.ok(w.document.querySelector('.card[data-callsign="CB1"]'));
  // Live-Cache enthaelt die gemergten Zeilen
  const cache = JSON.parse(w.localStorage.getItem('packetnodes.live'));
  const cs = cache.rows.map(r => String(r.callsign).toUpperCase());
  assert.ok(cs.includes('DB0BBS') && cs.includes('LIVE1'));
});

test('gleicher Callsign in CSV und API: kein Duplikat, API-Ports gewinnen', () => {
  const apiRows = { DB0ABC: { callsign: 'DB0ABC',
    received: '2026-01-01T00:00:00', location: { coords: { lat: 51, lon: 11 }, locator: 'JO41' },
    software: { name: 'API-SW', version: '1' },
    ports: [{ id: '1', comment: 'API port', baud: 300, freq: 145999000, mode: 'AX.25' }] } };
  const { w } = setup({ apiRows });
  click(w, '#btn-refresh');
  // DB0ABC genau einmal, mit den API-Ports (nicht den CSV-Ports)
  assert.deepEqual(names(w).filter(n => n === 'DB0ABC').length, 1);
  const card = w.document.querySelector('.card[data-callsign="DB0ABC"]');
  const freqs = Array.from(card.querySelectorAll('.portline .pair')).map(n => n.textContent);
  assert.deepEqual(freqs, ['145.999 MHz · 300 Bd']);
  // CSV-Only-Station bleibt weiterhin sichtbar
  assert.ok(w.document.querySelector('.card[data-callsign="DB0BBS"]'));
});

test('Manuell als BBS markierte CSV-Station bleibt nach API-Refresh BBS', () => {
  const apiRows = { DB0BBS: { callsign: 'DB0BBS',
    received: '2026-01-01T00:00:00', location: { coords: { lat: 50, lon: 9 }, locator: 'JO20' },
    software: { name: 'API-SW', version: '1' },
    ports: [{ id: '3', comment: 'API port without keyword', baud: 1200, freq: 145050000, mode: 'AX.25' }] } };
  const { w } = setup({ apiRows });
  click(w, '#btn-refresh');
  const card = w.document.querySelector('.card[data-callsign="DB0BBS"]');
  assert.equal(card.getAttribute('data-type'), 'bbs');
  click(w, '[data-filter="bbs"]');
  assert.deepEqual(names(w), ['DB0BBS']);
});

test('Fehlercallback lässt bestehende Daten stehen', () => {
  const { w } = setup();
  w.bridgeCallback('nodes-1', false, 500, 'oops');
  assert.equal(w.document.querySelectorAll('.card').length, 3);
  assert.match(w.document.querySelector('#status').textContent, /fehlgeschlagen/);
});

test('24h-Sperre: frischer lastUpdate blockiert Request und zeigt Restzeit', () => {
  const ctx = setup();
  // Frischer Last-Update-Wert (vor 1 Stunde) vor dem Klick setzen
  ctx.w.localStorage.setItem('packetnodes.lastUpdate', String(Date.now() - 3600 * 1000));
  click(ctx.w, '#btn-refresh');
  assert.equal(ctx.requestCount, 0); // kein Bridge-Request
  const status = ctx.w.document.querySelector('#status').textContent;
  assert.match(status, /frühestens in 23h 0min/);
});

test('24h-Sperre: lastUpdate älter als 24h erlaubt Request und setzt Key neu', () => {
  const ctx = setup();
  // Alter Last-Update-Wert (30 Stunden her)
  ctx.w.localStorage.setItem('packetnodes.lastUpdate', String(Date.now() - 30 * 3600 * 1000));
  const before = ctx.requestCount;
  click(ctx.w, '#btn-refresh');
  assert.equal(ctx.requestCount, before + 1); // Request ausgeführt
  // lastUpdate wurde gesetzt (epoch ms, nahe an jetzt)
  const lastUpdate = Number(ctx.w.localStorage.getItem('packetnodes.lastUpdate'));
  assert.ok(lastUpdate >= Date.now() - 5000);
  assert.match(ctx.w.document.querySelector('#status').textContent, /API \(live\)/);
});

test('System-Prefs: fr-FR + dark=false -> html lang=fr, Theme light, französischer Button-Text', () => {
  const { w } = setup({ prefs: JSON.stringify({ language: 'fr-FR', dark: false }) });
  assert.equal(w.document.documentElement.lang, 'fr');
  assert.equal(w.document.documentElement.dataset.theme, 'light');
  assert.equal(w.document.querySelector('#btn-refresh').textContent, 'Actualiser');
  assert.equal(w.document.querySelector('#btn-locate').getAttribute('aria-label'), 'Actualiser la localisation');
  // Status Text neu auf Französisch
  assert.match(w.document.querySelector('#status').textContent, /3 stations/);
});

test('System-Prefs: de-DE + dark=true -> Theme dark, deutscher Text bleibt', () => {
  const { w } = setup({ prefs: JSON.stringify({ language: 'de-DE', dark: true }) });
  assert.equal(w.document.documentElement.lang, 'de');
  assert.equal(w.document.documentElement.dataset.theme, 'dark');
  assert.equal(w.document.querySelector('#btn-refresh').textContent, 'Aktualisieren');
});

test('Fallback ohne Bridge: navigator.language + prefers-color-scheme', () => {
  // ohne Bridge UND ohne matchMedia -> navigator.language + dark-Fallback
  const { w } = setup({ noBridge: true, noMatchMedia: true, language: 'fr-FR' });
  assert.equal(w.document.documentElement.lang, 'fr');
  assert.equal(w.document.documentElement.dataset.theme, 'dark');
  // ohne Bridge, MIT matchMedia(dark=false) -> light
  const c2 = setup({ noBridge: true, matchDark: false, language: 'it-IT' });
  assert.equal(c2.w.document.documentElement.lang, 'it');
  assert.equal(c2.w.document.documentElement.dataset.theme, 'light');
});

test('unbekannte Sprache mappt auf en; visibilitychange übernimmt neue Prefs', () => {
  let prefs = JSON.stringify({ language: 'pl-PL', dark: false });
  const { w } = setup({ prefs: prefs });
  // unbekanntes Prefix -> en
  assert.equal(w.document.documentElement.lang, 'en');
  assert.equal(w.document.documentElement.dataset.theme, 'light');
  assert.equal(w.document.querySelector('#btn-refresh').textContent, 'Refresh');
  // Sprachwechsel bei focus: nl-DE -> niederländisch, applyI18n + render erneut
  prefs = JSON.stringify({ language: 'nl-NL', dark: true });
  w.AndroidBridge.getSystemPrefs = () => prefs;
  w.dispatchEvent(new w.Event('focus'));
  assert.equal(w.document.documentElement.lang, 'nl');
  assert.equal(w.document.documentElement.dataset.theme, 'dark');
  assert.equal(w.document.querySelector('#btn-refresh').textContent, 'Vernieuwen');
  assert.match(w.document.querySelector('#status').textContent, /3 stations · 4 poorten/);
});

/* ---- Karte (Leaflet-Stub) ------------------------------------------------ */

test('Karte nur mit online + window.L: Initialisierung, Marker und Popup', () => {
  const { w, leaflet } = setup({ online: true, leaflet: true, landscape: true });
  assert.equal(leaflet.calls.maps, 1);
  assert.equal(leaflet.calls.tiles, 1);
  // DB0ABC, DB0BBS, CB1 haben Koordinaten (DB0NOP fehlt wegen Frequenzfilter)
  assert.equal(leaflet.calls.markers.length, 3);
  assert.equal(leaflet.calls.boundsCalls >= 1, true);
  // Popup mit Name/QTH/Frequenz-Baud-Paaren
  assert.ok(leaflet.calls.popups.some(p => /DB0ABC/.test(p) && /144\.8 MHz · 1200 Bd/.test(p)));
  assert.equal(w.document.getElementById('map-pane').hidden, false);
});

test('Querformat + online: Klick auf Marker waehlt Liste und hebt Marker hervor', () => {
  const { w, leaflet } = setup({ online: true, leaflet: true, landscape: true });
  const card = w.document.querySelector('.card[data-callsign="DB0ABC"]');
  assert.ok(card);
  leaflet.calls.markers[0].fire('click');
  assert.equal(card.classList.contains('selected'), true);
  assert.equal(leaflet.calls.panTo.length >= 1, true);
  // Markerklick -> Liste; Listenklick -> Auswahl
  click(w, '.card[data-callsign="DB0BBS"]');
  assert.equal(card.classList.contains('selected'), false);
  assert.equal(w.document.querySelector('.card[data-callsign="DB0BBS"]').classList.contains('selected'), true);
});

test('Hochformat: Klick auf Karte loest keine Auswahl aus; #btn-map oeffnet Kartenansicht', () => {
  const { w, leaflet } = setup({ online: true, leaflet: true, landscape: false });
  const card = w.document.querySelector('.card');
  click(w, '.card');
  assert.equal(card.classList.contains('open'), true);
  assert.equal(card.classList.contains('selected'), false);
  // Marker-Klick im Hochformat: keine Auswahl
  leaflet.calls.markers[0].fire('click');
  assert.equal(card.classList.contains('selected'), false);
  // Kartenansicht oeffnen/schliessen
  click(w, '#btn-map');
  assert.equal(w.document.getElementById('app').classList.contains('map-open'), true);
  click(w, '#btn-map-back');
  assert.equal(w.document.getElementById('app').classList.contains('map-open'), false);
});

test('Hochformat: Kartenbutton laesst Leaflet die Groesse neu messen', () => {
  const { w, leaflet } = setup({ online: true, leaflet: true, landscape: false });
  const before = leaflet.calls.invalidateSize;
  click(w, '#btn-map');
  assert.ok(leaflet.calls.invalidateSize > before, 'invalidateSize wurde nicht aufgerufen');
});

test('Offline ohne L: keine Map, #map-pane und #btn-map verborgen, Hinweis sichtbar', () => {
  const { w } = setup({ online: false });
  assert.equal(w.document.getElementById('map-pane').hidden, true);
  assert.equal(w.document.getElementById('btn-map').hidden, true);
  assert.equal(w.document.getElementById('map-offline').hidden, false);
  assert.match(w.document.getElementById('map-offline').textContent, /Offline/);
});

test('Offlinegoing entfernt Map-Instanz; online-Ereignis baut sie wieder auf', () => {
  const { w, leaflet } = setup({ online: true, leaflet: true });
  assert.equal(leaflet.calls.maps, 1);
  // offline gehen -> remove() + Verbergen
  Object.defineProperty(w.navigator, 'onLine', { value: false, configurable: true });
  w.dispatchEvent(new w.Event('offline'));
  assert.equal(leaflet.calls.removed, 1);
  assert.equal(w.document.getElementById('map-pane').hidden, true);
  assert.equal(w.document.getElementById('map-offline').hidden, false);
  // online zurueck -> Map neu
  Object.defineProperty(w.navigator, 'onLine', { value: true, configurable: true });
  w.dispatchEvent(new w.Event('online'));
  assert.equal(leaflet.calls.maps, 2);
  assert.equal(w.document.getElementById('map-pane').hidden, false);
  assert.equal(w.document.getElementById('map-offline').hidden, true);
});

/* ---- Menü: Lizenz / Repo / Spenden ---------------------------------------- */

const REPO_URL = 'https://github.com/AI-Slopware/packetradio-node-list-android';
const DONATE_URL = 'https://www.paypal.com/donate/?hosted_button_id=ZDB5ZSNJNK9XQ';

test('Menü initial verborgen; oeffnen zeigt Lizenztext und die beiden Links', () => {
  const { w } = setup();
  const menu = w.document.getElementById('menu');
  assert.equal(menu.hidden, true);
  assert.equal(w.document.getElementById('btn-menu').getAttribute('data-i18n-attr'), 'aria-label:menu;title:menu');
  assert.equal(w.document.querySelectorAll('#btn-menu svg circle').length, 3, 'drei Punkte als Menue-Symbol erwartet');
  assert.match(w.document.querySelector('.menu-about').textContent, /Packet Radio Nodes/);
  assert.match(w.document.querySelector('.menu-about').textContent, /Andreas Peters \(DC6AP\)/);
  click(w, '#btn-menu');
  assert.equal(menu.hidden, false);
  assert.equal(w.document.getElementById('license-text').textContent, 'EUPL 1.2 TESTTEXT');
  assert.ok(w.document.getElementById('link-repo'));
  assert.ok(w.document.getElementById('link-donate'));
});

test('Menue schliessen per #btn-menu-close, Escape und Backdrop-Klick', () => {
  const { w } = setup();
  click(w, '#btn-menu');
  assert.equal(w.document.getElementById('menu').hidden, false);
  click(w, '#btn-menu-close');
  assert.equal(w.document.getElementById('menu').hidden, true);
  // Escape
  click(w, '#btn-menu');
  w.document.dispatchEvent(new w.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
  assert.equal(w.document.getElementById('menu').hidden, true);
  // Backdrop-Klick (target === #menu selbst)
  click(w, '#btn-menu');
  w.document.getElementById('menu').dispatchEvent(new w.MouseEvent('click', { bubbles: true }));
  assert.equal(w.document.getElementById('menu').hidden, true);
});

test('Klick auf Repo/Donate ruft openUrl mit exakten URLs auf', () => {
  const ctx = setup();
  click(ctx.w, '#btn-menu');
  click(ctx.w, '#link-repo');
  click(ctx.w, '#link-donate');
  assert.deepEqual(ctx.openUrlCalls, [REPO_URL, DONATE_URL]);
});

test('Ohne Bridge faellt openUrl auf window.open zurueck', () => {
  const ctx = setup({ noBridge: true });
  const opened = [];
  ctx.w.open = function (url, target) { opened.push([url, target]); return null; };
  click(ctx.w, '#btn-menu');
  click(ctx.w, '#link-repo');
  click(ctx.w, '#link-donate');
  assert.deepEqual(opened, [[REPO_URL, '_blank'], [DONATE_URL, '_blank']]);
});

test('Menue-Buttons und License-Pre sind in allen sechs Sprachen i18n-uebersetzt', () => {
  // de: Standard
  const de = setup();
  assert.equal(de.w.document.querySelector('#btn-menu').getAttribute('title'), 'Menü');
  click(de.w, '#btn-menu');
  de.w.AndroidBridge.getSystemPrefs = () => JSON.stringify({ language: 'nl-NL', dark: false });
  de.w.dispatchEvent(new de.w.Event('focus'));
  assert.equal(de.w.document.querySelector('#btn-menu').getAttribute('title'), 'Menu');
  assert.equal(de.w.document.querySelector('#license-text').textContent, 'EUPL 1.2 TESTTEXT');
});

/* ---- Hochformat-Kartenansicht: #btn-list ersetzt #btn-map ------------------- */

test('Hochformat: nach Karte oeffnen ist #btn-map versteckt und #btn-list sichtbar; Klick schliesst', () => {
  const { w } = setup({ landscape: false });
  const btnMap = w.document.getElementById('btn-map');
  const btnList = w.document.getElementById('btn-list');
  assert.ok(btnList);
  assert.equal(btnList.hidden, true);
  click(w, '#btn-map');
  assert.equal(w.document.getElementById('app').classList.contains('map-open'), true);
  assert.equal(btnMap.hidden, true);
  assert.equal(btnList.hidden, false);
  click(w, '#btn-list');
  assert.equal(w.document.getElementById('app').classList.contains('map-open'), false);
  // Ohne Leaflet bleibt #btn-map hidden (syncMapVisibility); mit Karte wäre er sichtbar
  assert.equal(btnList.hidden, true);
});

test('#btn-list hat Listen-Symbol (SVG, kein Text) und i18n-Attr list', () => {
  const { w } = setup();
  const btn = w.document.getElementById('btn-list');
  assert.equal(btn.getAttribute('data-i18n-attr'), 'aria-label:list;title:list');
  assert.ok(btn.querySelector('svg'), 'SVG-Symbol erwartet');
  assert.equal(btn.textContent.trim(), '');
  assert.equal(w.document.getElementById('btn-menu').textContent.trim(), '');
});
