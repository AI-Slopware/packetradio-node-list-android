/* jsdom-Smoke-Test für die echte UI. NODE_PATH auf ein lokales jsdom setzen. */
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
  'DB0ABC;JO30au;144.8;1200;Packet Node 2m;50.9;10.3;1;node;LINBPQ;heute;2m;AX.25;FSK;1200;Access',
  'DB0XYZ;JO31;430.2;9600;Digipeater Test;51.5;10.0;2;digi;LINBPQ;gestern;70cm;AX.25;GFSK;9600;Access',
  'DB0BBS;JO20;145.05;1200;BBS Mailbox;50.0;9.0;3;bbs;Xrouter;vor 1h;2m;AX.25;AFSK;1200;Access'
].join('\n');

function names(w) {
  return Array.from(w.document.querySelectorAll('.card .name')).map(n => n.textContent);
}
function click(w, selector) {
  w.document.querySelector(selector).dispatchEvent(new w.MouseEvent('click', { bubbles: true }));
}
function setup() {
  const dom = new JSDOM(html, { runScripts: 'outside-only', url: 'https://example.test/' });
  const w = dom.window;
  Object.defineProperty(w.navigator, 'language', { value: 'de-DE', configurable: true });
  w.NODES_CSV = SAMPLE_CSV;
  w.eval(nodesJs);
  let refreshed = false;
  w.AndroidBridge = {
    getLastLocation() { return JSON.stringify({ lat: 50.9, lon: 10.3, accuracy: 5, source: 'gps' }); },
    refreshLocation() {
      refreshed = true;
      w.onLocation(JSON.stringify({ lat: 50.0, lon: 9.0, accuracy: 5, source: 'gps' }));
    },
    getAppVersion() { return 'test-1'; },
    request(id, method, url, headers, body) {
      assert.equal(method, 'GET');
      assert.match(url, /nodedata/);
      w.bridgeCallback(id, true, 200, JSON.stringify({ nodes: {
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
  return { w, dom, get refreshed() { return refreshed; } };
}

test('rendert drei Karten, sortiert nach Entfernung', () => {
  const { w } = setup();
  assert.equal(w.document.querySelectorAll('.card').length, 3);
  assert.deepEqual(names(w), ['DB0ABC', 'DB0XYZ', 'DB0BBS']);
  assert.match(w.document.querySelector('#status').textContent, /3 Einträge/);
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
  assert.deepEqual(names(w), ['DB0XYZ']);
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

test('Aktualisieren übernimmt API-Daten', () => {
  const { w } = setup();
  click(w, '#btn-refresh');
  assert.deepEqual(names(w), ['LIVE1']);
  assert.match(w.document.querySelector('#status').textContent, /live/);
});

test('Fehlercallback lässt bestehende Daten stehen', () => {
  const { w } = setup();
  w.bridgeCallback('nodes-1', false, 500, 'oops');
  assert.equal(w.document.querySelectorAll('.card').length, 3);
  assert.match(w.document.querySelector('#status').textContent, /fehlgeschlagen/);
});
