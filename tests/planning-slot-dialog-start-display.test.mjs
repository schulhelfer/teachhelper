import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

const appSource = await readFile(
  new URL('../src/modules/planning/app.js', import.meta.url),
  'utf8',
);

function extractClassMethod(name) {
  const match = new RegExp(`\\n  (?:async )?${name}\\(`).exec(appSource);
  assert.ok(match, `method ${name} must exist`);
  const start = match.index + 1;
  const bodyStart = appSource.indexOf('{', start);
  let depth = 0;
  for (let index = bodyStart; index < appSource.length; index += 1) {
    if (appSource[index] === '{') depth += 1;
    if (appSource[index] === '}') depth -= 1;
    if (depth === 0) return appSource.slice(start, index + 1);
  }
  throw new Error(`method ${name} is incomplete`);
}

const formatDate = (iso) => {
  if (!iso) return '';
  const [year, month, day] = iso.split('-');
  return `${day}.${month}.${year}`;
};
const dayOfWeekIso = (iso) => {
  const [year, month, day] = iso.split('-').map(Number);
  const weekday = new Date(year, month - 1, day).getDay();
  return weekday === 0 ? 7 : weekday;
};

const methods = Function(
  'formatDate',
  'dayOfWeekIso',
  `"use strict"; return {
    ${extractClassMethod('setSlotDialogStartStatic')},
    ${extractClassMethod('syncSlotDialogEditTools')}
  };`,
)(formatDate, dayOfWeekIso);

function createHarness({ slotId = '7', scope = 'from', fromDate = '2027-02-16' } = {}) {
  return {
    refs: {
      slotDialogId: { value: slotId },
      slotDialogParity: { value: '0' },
      slotDialogEditTools: { hidden: true },
      slotDialogDelete: { hidden: true },
      slotDialogEditScope: { value: scope },
      slotDialogEditFromDate: { value: fromDate },
      slotDialogStart: { value: slotId ? fromDate : '', disabled: false, hidden: false, required: true },
      slotDialogStartText: { textContent: '', hidden: true },
      slotDialogEnd: { value: '2027-06-30', disabled: false },
      slotDialogDay: { value: '2', disabled: false },
      slotDialogEditInfo: { textContent: '', hidden: true },
      slotDialogStartLabel: { textContent: 'Startdatum' },
    },
    slotDialogEndDateBackup: null,
    setSlotDialogStartStatic: methods.setSlotDialogStartStatic,
  };
}

test('im from-Scope wird das Startdatum als Text statt als Eingabefeld gezeigt', () => {
  const harness = createHarness({ scope: 'from', fromDate: '2027-02-16' });

  methods.syncSlotDialogEditTools.call(harness);

  assert.equal(harness.refs.slotDialogStart.hidden, true);
  assert.equal(harness.refs.slotDialogStartText.hidden, false);
  assert.equal(harness.refs.slotDialogStartText.textContent, '16.02.2027');
  assert.equal(harness.refs.slotDialogStart.value, '2027-02-16');
});

test('zurück im all-Scope ist das Startdatum wieder pflicht', () => {
  const harness = createHarness({ scope: 'from', fromDate: '2027-02-16' });
  methods.syncSlotDialogEditTools.call(harness);

  harness.refs.slotDialogEditScope.value = 'all';
  methods.syncSlotDialogEditTools.call(harness);

  assert.equal(harness.refs.slotDialogStart.hidden, false);
  assert.equal(harness.refs.slotDialogStart.required, true);
});
