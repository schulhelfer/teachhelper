import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

const read = (path) => readFile(new URL(path, import.meta.url), 'utf8')
  .then((source) => source.split('\r\n').join('\n'));

const [moduleWindow, bootstrap, serviceWorker, tabsSource] = await Promise.all([
  read('../src/app/module-window.js'),
  read('../src/app/bootstrap.js'),
  read('../sw.js'),
  read('../src/shell/tabs.js'),
]);

const toModuleUrl = (source) => `data:text/javascript;base64,${Buffer.from(source).toString('base64')}`;
const tabsUrl = toModuleUrl(tabsSource);
const moduleWindowUrl = toModuleUrl(
  moduleWindow.replace("'../shell/tabs.js'", JSON.stringify(tabsUrl)),
);
const {
  TEAR_OFF_TABS,
  buildModuleWindowUrl,
  computeModuleWindowPlacement,
  getModuleWindowName,
  isTearOffTab,
  readModuleWindowRequest,
} = await import(moduleWindowUrl);
test('nur datenbankfreie Werkzeuge lassen sich ausklinken', () => {
  assert.deepEqual(
    [...TEAR_OFF_TABS].sort(),
    ['duplicate-check', 'groups', 'qr', 'random-picker', 'work-phase'],
  );
  for (const tab of ['grades', 'planning', 'seatplan', 'name-learning']) {
    assert.equal(isTearOffTab(tab), false, `${tab} darf nicht ausklinkbar sein`);
  }
});

test('der Bootparameter wird streng validiert', () => {
  assert.deepEqual(
    readModuleWindowRequest({ search: '?tab=qr&window=module' }),
    { tab: 'qr', isModuleWindow: true },
  );
  assert.deepEqual(
    readModuleWindowRequest({ search: '?tab=grades&window=module' }),
    { tab: '', isModuleWindow: true },
    'gesperrte Tabs kommen auch per URL nicht durch',
  );
  assert.deepEqual(
    readModuleWindowRequest({ search: '?tab=merger&window=module' }),
    { tab: '', isModuleWindow: true },
    'das entfernte PDF-Modul wird auch über alte Links nicht mehr geöffnet',
  );
  assert.deepEqual(
    readModuleWindowRequest({ search: '?tab=voellig-unbekannt' }),
    { tab: '', isModuleWindow: false },
    'Unbekanntes faellt nicht auf Gruppen zurueck',
  );
  assert.deepEqual(
    readModuleWindowRequest(null),
    { tab: '', isModuleWindow: false },
  );
});

test('die Fenster-URL bleibt im App-Scope und traegt beide Parameter', () => {
  const url = new URL(buildModuleWindowUrl('duplicate-check', 'https://example.test/app/index.html?tab=qr'));
  assert.equal(url.pathname, '/app/');
  assert.equal(url.searchParams.get('tab'), 'duplicate-check');
  assert.equal(url.searchParams.get('window'), 'module');
  assert.equal(getModuleWindowName('duplicate-check'), 'teachhelper-tab-duplicate-check');
});

const SIDEBAR_STACK_BREAKPOINT = 980;
const SIDEBAR_NARROW_BREAKPOINT = 1100;

test('das Fenster startet breit genug fuer das zweispaltige Layout', () => {
  const screen = { availLeft: 0, availTop: 0, availWidth: 2560, availHeight: 1440 };
  for (const tab of TEAR_OFF_TABS) {
    const { width } = computeModuleWindowPlacement(tab, { screenX: 1280, screenY: 400, ...screen });
    assert.ok(
      width > SIDEBAR_NARROW_BREAKPOINT,
      `${tab}: ${width}px klappt die Sidebar nach oben oder quetscht sie`,
    );
  }
  assert.ok(
    computeModuleWindowPlacement('duplicate-check', { screenX: 1280, screenY: 400, ...screen }).width
      > computeModuleWindowPlacement('qr', { screenX: 1280, screenY: 400, ...screen }).width,
    'die Werkzeuge mit Dateilisten bekommen mehr Platz',
  );
});

test('nur ein zu kleiner Bildschirm darf unter den Umbruchpunkt zwingen', () => {
  const narrow = computeModuleWindowPlacement('qr', {
    screenX: 400,
    screenY: 300,
    availLeft: 0,
    availTop: 0,
    availWidth: 900,
    availHeight: 700,
  });
  assert.equal(narrow.width, 900, 'auf einem 900px-Schirm bleibt nur die volle Breite');
  assert.ok(narrow.width < SIDEBAR_STACK_BREAKPOINT);
});

test('das Fenster bleibt auch bei Randwuerfen auf dem Bildschirm', () => {
  const screen = { availLeft: 0, availTop: 0, availWidth: 1920, availHeight: 1080 };
  const centered = computeModuleWindowPlacement('qr', { screenX: 960, screenY: 400, ...screen });
  assert.equal(centered.width, 1280);
  assert.equal(centered.left, 960 - 640);

  for (const [screenX, screenY] of [[0, 0], [1920, 1080], [-500, -500], [4000, 4000]]) {
    const placement = computeModuleWindowPlacement('duplicate-check', { screenX, screenY, ...screen });
    assert.ok(placement.left >= 0, `left ${placement.left}`);
    assert.ok(placement.top >= 0, `top ${placement.top}`);
    assert.ok(placement.left + placement.width <= screen.availWidth, 'rechter Rand');
    assert.ok(placement.top + placement.height <= screen.availHeight, 'unterer Rand');
  }
});

test('ein kleiner Bildschirm verkleinert das Fenster statt es hinauszuschieben', () => {
  const placement = computeModuleWindowPlacement('duplicate-check', {
    screenX: 600,
    screenY: 400,
    availLeft: 0,
    availTop: 0,
    availWidth: 800,
    availHeight: 600,
  });
  assert.equal(placement.width, 800);
  assert.equal(placement.height, 600);
  assert.equal(placement.left, 0);
  assert.equal(placement.top, 0);
});

test('ein Mehrmonitor-Offset wird beruecksichtigt', () => {
  const placement = computeModuleWindowPlacement('qr', {
    screenX: -1500,
    screenY: 200,
    availLeft: -1920,
    availTop: 0,
    availWidth: 1920,
    availHeight: 1080,
  });
  assert.ok(placement.left >= -1920, `left ${placement.left}`);
  assert.ok(placement.left + placement.width <= 0, 'bleibt auf dem linken Monitor');
});

test('das Modulfenster haengt sich nie an die Datenbank', () => {
  assert.match(
    bootstrap,
    /const moduleWindowRequest = readModuleWindowRequest\(window\.location\);[\s\S]*?const helpPreviewRequest = readHelpPreviewRequest\(window\.location\);[\s\S]*?installWorkspaceController\(window, \{\s*ephemeral: moduleWindowRequest\.isModuleWindow \|\| Boolean\(helpPreviewRequest\),/,
  );
});

test('beide neuen Dateien liegen im Precache', () => {
  const appShell = serviceWorker.slice(
    serviceWorker.indexOf('const APP_SHELL = ['),
    serviceWorker.indexOf('];', serviceWorker.indexOf('const APP_SHELL = [')),
  );
  assert.match(appShell, /'\.\/src\/app\/module-window\.js'/);
  assert.match(appShell, /'\.\/src\/app\/tab-tear-off\.js'/);
});
