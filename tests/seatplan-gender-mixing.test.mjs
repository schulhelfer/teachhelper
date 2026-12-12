import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { runInNewContext } from 'node:vm';
import { openDomBrowser } from './helpers/dom-browser.mjs';

const [appSource, genderNamesSource] = await Promise.all([
  readFile(new URL('../src/modules/seatplan/app.js', import.meta.url), 'utf8'),
  readFile(new URL('../src/modules/seatplan/gender-names.js', import.meta.url), 'utf8'),
]);

function extractFunction(source, name) {
  const start = source.indexOf(`function ${name}(`);
  assert.notEqual(start, -1, `${name} muss existieren`);
  const bodyStart = source.indexOf('{', start);
  let depth = 0;
  for (let index = bodyStart; index < source.length; index += 1) {
    if (source[index] === '{') depth += 1;
    if (source[index] === '}') depth -= 1;
    if (depth === 0) return source.slice(start, index + 1);
  }
  throw new Error(`${name} ist unvollständig`);
}

const calculateGenderMixingPenalty = Function(
  'GENDER_MODE_MIXED',
  'getGenderMixWeightFactor',
  'seatId',
  '"use strict"; return (' + extractFunction(appSource, 'calculateGenderMixingPenalty') + ');',
)('durchmischt', () => 1, (row, col) => `${row}-${col}`);

const normalizeGenderMixingSliderValue = Function(
  '"use strict"; return (' + extractFunction(appSource, 'normalizeGenderMixingSliderValue') + ');',
)();
const genderSettingsFromMixingSlider = Function(
  'normalizeGenderMixingSliderValue',
  'GENDER_MODE_IGNORE',
  'GENDER_MODE_FORCED',
  'GENDER_MODE_MIXED',
  'DEFAULT_GENDER_MIX_WEIGHT',
  '"use strict"; return (' + extractFunction(appSource, 'genderSettingsFromMixingSlider') + ');',
)(normalizeGenderMixingSliderValue, 'egal', 'zwingend', 'durchmischt', 3);
const genderMixingSliderValueFromSettings = Function(
  'normalizeGenderMode',
  'GENDER_MODE_IGNORE',
  'GENDER_MODE_FORCED',
  'normalizeGenderMixWeight',
  '"use strict"; return (' + extractFunction(appSource, 'genderMixingSliderValueFromSettings') + ');',
)(
  (value) => ['egal', 'durchmischt', 'zwingend'].includes(value) ? value : 'egal',
  'egal',
  'zwingend',
  (value) => Math.min(5, Math.max(1, Number.parseInt(value, 10) || 3)),
);

function mapFromRows(rows) {
  const map = new Map();
  const activeIds = [];
  const activeHas = new Set();
  const seatCoords = new Map();
  const genderById = new Map();
  rows.forEach((row, rowIndex) => {
    row.forEach((gender, colIndex) => {
      const seat = `${rowIndex + 1}-${colIndex + 1}`;
      const studentId = gender ? `s-${rowIndex + 1}-${colIndex + 1}` : null;
      activeIds.push(seat);
      activeHas.add(seat);
      seatCoords.set(seat, { r: rowIndex + 1, c: colIndex + 1 });
      map.set(seat, studentId);
      if (studentId) genderById.set(studentId, gender);
    });
  });
  return {
    map,
    cache: {
      genderMode: 'durchmischt',
      genderMixWeight: 3,
      activeIds,
      activeHas,
      seatCoords,
      genderById,
    },
  };
}

test('Vornamenslisten sind sortiert und enthalten keine doppelten Einträge', () => {
  const context = {};
  runInNewContext(genderNamesSource, context);
  for (const names of Object.values(context.SEATPLAN_GENDER_GIVEN_NAMES)) {
    assert.deepEqual(Array.from(names), Array.from(new Set(names)).sort());
  }
});

test('Geschlecht vermuten ergänzt im Sitzplan nur leere und eindeutig zuordenbare Vorschläge', { timeout: 60000 }, async (t) => {
  const evaluate = await openDomBrowser(t);
  const result = await evaluate(async () => {
    const frame = document.createElement('iframe');
    frame.src = '/src/modules/seatplan/app.html';
    const loaded = new Promise((resolve) => frame.addEventListener('load', resolve, { once: true }));
    document.body.append(frame);
    await loaded;

    const { contentDocument: doc, contentWindow: view } = frame;
    const students = [
      { id: 'accent', first: 'Énora' },
      { id: 'upper', first: '  HAROUN  ' },
      { id: 'compound', first: 'Énora-Paul' },
      { id: 'ambiguous', first: 'Aimé' },
      { id: 'unknown', first: 'Zzzzzzzz' },
      { id: 'preset', first: 'Énora', genderPref: 'd' },
    ];
    const plan = { grid: { rows: 2, cols: 3 }, seats: { '1-1': null }, students };
    const transfer = new view.DataTransfer();
    transfer.items.add(new view.File([JSON.stringify(plan)], 'Testplan.json'));
    const input = doc.getElementById('import-plan-file');
    input.files = transfer.files;
    input.dispatchEvent(new view.Event('change'));
    const deadline = performance.now() + 5000;
    while (input.files.length && performance.now() < deadline) {
      await new Promise((resolve) => setTimeout(resolve, 25));
    }
    if (input.files.length) throw new Error('Test plan import did not finish');

    doc.getElementById('seat-preferences').click();
    doc.getElementById('preferences-guess-gender').click();
    const dialog = doc.getElementById('preferences-dialog');
    const choices = students.map(({ id }) => (
      dialog.querySelector(`input[data-student-id="${id}"][data-gender-choice]:checked`)?.dataset.genderChoice ?? null
    ));
    const slider = doc.getElementById('preferences-gender-mixing');
    const initial = slider.value;
    slider.value = slider.max;
    slider.dispatchEvent(new view.Event('input'));
    return {
      open: dialog.open,
      choices,
      slider: [slider.type, slider.min, slider.max, slider.step, initial],
      strongestMixing: slider.getAttribute('aria-valuetext'),
    };
  });

  assert.equal(result.open, true);
  assert.deepEqual(result.choices, ['w', 'm', 'w', null, null, 'd']);
  assert.deepEqual(result.slider, ['range', '0', '6', '1', '0']);
  assert.equal(result.strongestMixing, 'Zwingend');
});

test('Slider-Stufen bleiben zu bestehenden Geschlechtereinstellungen kompatibel', () => {
  const expected = [
    { genderMode: 'egal', genderMixWeight: 3 },
    { genderMode: 'durchmischt', genderMixWeight: 1 },
    { genderMode: 'durchmischt', genderMixWeight: 2 },
    { genderMode: 'durchmischt', genderMixWeight: 3 },
    { genderMode: 'durchmischt', genderMixWeight: 4 },
    { genderMode: 'durchmischt', genderMixWeight: 5 },
    { genderMode: 'zwingend', genderMixWeight: 3 },
  ];

  expected.forEach((settings, level) => {
    assert.deepEqual(genderSettingsFromMixingSlider(level), settings);
    assert.equal(
      genderMixingSliderValueFromSettings(settings.genderMode, settings.genderMixWeight),
      level,
    );
  });
});

test('Durchmischung lässt Dreierreihen zu, bestraft aber längere Reihen und Flächen', () => {
  const three = mapFromRows([['m', 'm', 'm']]);
  assert.equal(calculateGenderMixingPenalty(three.map, three.cache).total, 0);

  const four = mapFromRows([['m', 'm', 'm', 'm']]);
  assert.equal(calculateGenderMixingPenalty(four.map, four.cache).total, 1);

  const diverse = mapFromRows([['d', 'd', 'd', 'd']]);
  assert.equal(calculateGenderMixingPenalty(diverse.map, diverse.cache).total, 1);

  const cluster = mapFromRows([
    ['m', 'm', 'm', 'm'],
    ['m', 'm', 'm', 'm'],
  ]);
  assert.ok(calculateGenderMixingPenalty(cluster.map, cluster.cache).total > 1);

  const checkerboard = mapFromRows([
    ['m', 'w', 'm', 'w'],
    ['w', 'm', 'w', 'm'],
  ]);
  assert.equal(calculateGenderMixingPenalty(checkerboard.map, checkerboard.cache).total, 0);

  four.cache.genderMode = 'egal';
  assert.equal(calculateGenderMixingPenalty(four.map, four.cache).total, 0);
});
