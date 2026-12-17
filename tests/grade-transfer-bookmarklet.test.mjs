import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import {
  SKIP_VALUE,
  TARGET_ORIGIN,
  runInputFieldAdapterCode,
  runPopupTableAdapterCode,
} from './helpers/grade-transfer-adapters.mjs';

const source = await readFile(new URL('../src/modules/grades/app.js', import.meta.url), 'utf8');

function getBookmarkletAdapterCode(methodName, replacements = {}) {
  const match = source.match(new RegExp('  ' + methodName + '\\([^)]*\\) \\{\\r?\\n    return `([\\s\\S]*?)`;\\r?\\n  \\}'));
  assert.ok(match, `${methodName} should return bookmarklet code`);
  return Object.entries(replacements).reduce(
    (code, [search, replacement]) => code.split(search).join(replacement),
    match[1],
  );
}

function toValues(valuesOrCount) {
  return Array.isArray(valuesOrCount)
    ? valuesOrCount
    : Array.from({ length: valuesOrCount }, (_, index) => String(index + 1));
}

function runInputFieldAdapter(valuesOrCount, fieldCount, startIndex = 0) {
  const code = getBookmarkletAdapterCode('buildInputFieldTransferAdapterCode', {
    '${startIndex}': String(startIndex),
    '${GRADE_TRANSFER_SKIP_VALUE}': SKIP_VALUE,
  });
  return runInputFieldAdapterCode(code, toValues(valuesOrCount), fieldCount);
}

function runPopupTableAdapter(valuesOrCount, fieldCount, clearClipboard = true) {
  const code = getBookmarkletAdapterCode('buildPopupTableTransferAdapterCode', {
    '${POPUP_TABLE_GRADE_FIELD_SELECTOR}': '.abi-fields',
    '${GRADE_TRANSFER_SKIP_VALUE}': SKIP_VALUE,
  });
  return runPopupTableAdapterCode(code, toValues(valuesOrCount), fieldCount, clearClipboard);
}

test('the input-field adapter transfers only the shared amount for either count mismatch', async () => {
  for (const [valueCount, fieldCount] of [[3, 2], [2, 3]]) {
    const { confirms, fields } = await runInputFieldAdapter(valueCount, fieldCount);
    const sharedCount = Math.min(valueCount, fieldCount);
    assert.match(confirms[0], new RegExp(`TeachHelper enthält ${valueCount} Werte`));
    assert.match(confirms[0], new RegExp(`Schulmanager zeigt ${fieldCount} Eingabefelder`));
    assert.match(confirms[0], new RegExp(`Nur ${sharedCount} Punktwerte werden übertragen`));
    assert.deepEqual(fields.slice(0, sharedCount).map((field) => field.value), Array.from({ length: sharedCount }, (_, index) => String(index + 1)));
    assert.deepEqual(fields.slice(sharedCount).map((field) => field.value), Array(fieldCount - sharedCount).fill(undefined));
  }
});

test('the popup-table adapter transfers only the shared amount for either count mismatch', async () => {
  for (const [valueCount, fieldCount] of [[3, 2], [2, 3]]) {
    const { clipboardWrites, confirms, selectedValues } = await runPopupTableAdapter(valueCount, fieldCount);
    const sharedCount = Math.min(valueCount, fieldCount);
    assert.match(confirms[0], new RegExp(`TeachHelper enthält ${valueCount} Werte`));
    assert.match(confirms[0], new RegExp(`AbiWeb zeigt ${fieldCount} Notenfelder`));
    assert.deepEqual(selectedValues, Array.from({ length: sharedCount }, (_, index) => ({
      fieldIndex: index,
      value: String(index + 1),
    })));
    assert.match(confirms[1], /Clipboard nach erfolgreicher Übertragung leeren\?/);
    assert.deepEqual(clipboardWrites, ['']);
  }
});

test('the popup-table adapter leaves the clipboard intact when clearing is declined', async () => {
  const { clipboardWrites, selectedValues } = await runPopupTableAdapter(2, 2, false);
  assert.equal(selectedValues.length, 2);
  assert.deepEqual(clipboardWrites, []);
});

test('the input-field adapter aborts before touching the clipboard when the page lacks fields', async () => {
  const { error, clipboardReads, confirms, fields } = await runInputFieldAdapter(5, 4, 6);

  assert.ok(error, 'der Adapter muss abbrechen');
  assert.match(error.message, /Diese Seite hat 4 ausfüllbare Eingabefelder/);
  assert.match(error.message, /Abgebrochen, es wurde nichts geändert\./);
  assert.deepEqual(clipboardReads, [], 'die Zwischenablage darf gar nicht erst gelesen werden');
  assert.deepEqual(confirms, []);
  assert.deepEqual(fields.map((field) => field.value), Array(4).fill(undefined));
});

test('the input-field adapter still transfers when enough fields remain after the skip', async () => {
  const { error, confirms, fields } = await runInputFieldAdapter(2, 5, 3);

  assert.equal(error, null);
  assert.equal(confirms.length, 2);
  assert.deepEqual(fields.slice(0, 3).map((field) => field.value), Array(3).fill(undefined));
  assert.deepEqual(fields.slice(3).map((field) => field.value), ['1', '2']);
});

test('the popup-table adapter aborts before touching the clipboard when no grade fields exist', async () => {
  const { error, clipboardReads, confirms, selectedValues } = await runPopupTableAdapter(3, 0);

  assert.ok(error, 'der Adapter muss abbrechen');
  assert.match(error.message, /keine AbiWeb-Notenfelder gefunden/);
  assert.match(error.message, /Abgebrochen, es wurde nichts geändert\./);
  assert.deepEqual(clipboardReads, [], 'die Zwischenablage darf gar nicht erst gelesen werden');
  assert.deepEqual(confirms, []);
  assert.deepEqual(selectedValues, []);
});

test('both adapters name the target page in the transfer confirmation', async () => {
  const inputField = await runInputFieldAdapter(2, 2);
  const popupTable = await runPopupTableAdapter(2, 2);

  assert.match(inputField.confirms[0], new RegExp(`Zielseite: ${TARGET_ORIGIN}$`));
  assert.match(popupTable.confirms[0], new RegExp(`Zielseite: ${TARGET_ORIGIN}$`));
  assert.match(inputField.confirms[0], /^2 Punktwerte nach Schulmanager übertragen\?/);
  assert.match(popupTable.confirms[0], /^2 Punktwerte nach AbiWeb übertragen\?/);
});

const GAPPED_VALUES = [SKIP_VALUE, '12', SKIP_VALUE, SKIP_VALUE, '07'];

test('the input-field adapter writes only the selected positions and leaves skipped fields untouched', async () => {
  const { error, confirms, fields } = await runInputFieldAdapter(GAPPED_VALUES, 5);

  assert.equal(error, null);
  assert.deepEqual(fields.map((field) => field.value), [undefined, '12', undefined, undefined, '07']);
  assert.deepEqual(fields.map((field) => field.dispatchedEvents.length), [0, 2, 0, 0, 2]);
  assert.match(confirms[0], /^2 Punktwerte nach Schulmanager übertragen\?/);
  assert.match(confirms[0], /3 Felder bleiben unverändert/);
});

test('the input-field adapter keeps the gap mapping after skipping leading page fields', async () => {
  const { error, fields } = await runInputFieldAdapter(GAPPED_VALUES, 8, 3);

  assert.equal(error, null);
  assert.deepEqual(fields.map((field) => field.value), [
    undefined, undefined, undefined,
    undefined, '12', undefined, undefined, '07',
  ]);
});

test('the input-field adapter counts only transferred values on a count mismatch with gaps', async () => {
  const { confirms, fields } = await runInputFieldAdapter(GAPPED_VALUES, 4);

  assert.match(confirms[0], /TeachHelper enthält 5 Zeilen \(2 mit Punktwert\), Schulmanager zeigt 4/);
  assert.match(confirms[0], /Nur 1 Punktwerte werden übertragen/);
  assert.match(confirms[0], /3 Felder bleiben unverändert/);
  assert.deepEqual(fields.map((field) => field.value), [undefined, '12', undefined, undefined]);
});

test('the popup-table adapter opens only the selected positions', async () => {
  const { error, confirms, clickedFields, selectedValues } = await runPopupTableAdapter(GAPPED_VALUES, 5);

  assert.equal(error, null);
  assert.deepEqual(clickedFields, [1, 4]);
  assert.deepEqual(selectedValues, [
    { fieldIndex: 1, value: '12' },
    { fieldIndex: 4, value: '07' },
  ]);
  assert.match(confirms[0], /^2 Punktwerte nach AbiWeb übertragen\?/);
  assert.match(confirms[0], /3 Felder bleiben unverändert/);
});

test('both adapters keep the default confirmation without skipped values', async () => {
  const inputField = await runInputFieldAdapter(['01', '02'], 2);
  const popupTable = await runPopupTableAdapter(['01', '02'], 2);

  assert.doesNotMatch(inputField.confirms[0], /unverändert/);
  assert.doesNotMatch(popupTable.confirms[0], /unverändert/);
});

const VALUES_WITH_MISSING_GRADES = ['11', '', SKIP_VALUE, '', '07'];

test('the input-field adapter leaves fields without a TeachHelper grade untouched', async () => {
  const { error, confirms, fields } = await runInputFieldAdapter(VALUES_WITH_MISSING_GRADES, 5);

  assert.equal(error, null);
  assert.deepEqual(fields.map((field) => field.value), ['11', undefined, undefined, undefined, '07']);
  assert.deepEqual(fields.map((field) => field.dispatchedEvents.length), [2, 0, 0, 0, 2]);
  assert.match(confirms[0], /^2 Punktwerte nach Schulmanager übertragen\?/);
});

test('the popup-table adapter continues after fields without a TeachHelper grade', async () => {
  const { error, confirms, clickedFields, selectedValues } = await runPopupTableAdapter(VALUES_WITH_MISSING_GRADES, 5);

  assert.equal(error, null);
  assert.deepEqual(clickedFields, [0, 4]);
  assert.deepEqual(selectedValues, [
    { fieldIndex: 0, value: '11' },
    { fieldIndex: 4, value: '07' },
  ]);
  assert.match(confirms[0], /^2 Punktwerte nach AbiWeb übertragen\?/);
});

test('both adapters report missing grades separately from unselected exam subjects', async () => {
  for (const run of [runInputFieldAdapter, runPopupTableAdapter]) {
    const matching = await run(VALUES_WITH_MISSING_GRADES, 5);
    assert.match(matching.confirms[0], /1 Felder bleiben unverändert \(nicht ausgewählte Prüfungsfächer\)\./);
    assert.match(matching.confirms[0], /2 Felder bleiben unverändert \(keine Note in TeachHelper\)\./);

    const mismatch = await run(VALUES_WITH_MISSING_GRADES, 4);
    assert.match(mismatch.confirms[0], /TeachHelper enthält 5 Zeilen \(2 mit Punktwert\)/);
    assert.match(mismatch.confirms[0], /Nur 1 Punktwerte werden übertragen/);
  }
});

test('both adapters abort before confirming when no grade is available', async () => {
  for (const run of [runInputFieldAdapter, runPopupTableAdapter]) {
    const { error, confirms } = await run(['', SKIP_VALUE, ''], 3);
    assert.match(error?.message || '', /enthält keine Punktwerte/);
    assert.deepEqual(confirms, []);
  }
});
