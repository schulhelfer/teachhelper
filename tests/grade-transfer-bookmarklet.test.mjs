import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { runInNewContext } from 'node:vm';

const source = await readFile(new URL('../src/modules/grades/app.js', import.meta.url), 'utf8');

function getBookmarkletAdapterCode(methodName, replacements = {}) {
  const match = source.match(new RegExp('  ' + methodName + '\\([^)]*\\) \\{\\r?\\n    return `([\\s\\S]*?)`;\\r?\\n  \\}'));
  assert.ok(match, `${methodName} should return bookmarklet code`);
  return Object.entries(replacements).reduce(
    (code, [search, replacement]) => code.split(search).join(replacement),
    match[1],
  );
}

const TARGET_ORIGIN = 'https://beispiel.test';

async function runInputFieldAdapter(valueCount, fieldCount, startIndex = 0) {
  const fields = Array.from({ length: fieldCount }, () => ({
    offsetParent: true,
    disabled: false,
    readOnly: false,
    type: 'text',
    dispatchedEvents: [],
    dispatchEvent(event) {
      this.dispatchedEvents.push(event.type);
    },
  }));
  const confirms = [];
  const clipboardReads = [];
  const values = Array.from({ length: valueCount }, (_, index) => String(index + 1));
  const context = {
    navigator: {
      clipboard: {
        async readText() {
          clipboardReads.push(true);
          return values.join(';');
        },
        async writeText() {},
      },
    },
    document: {
      querySelectorAll(selector) {
        assert.equal(selector, 'input,textarea');
        return fields;
      },
    },
    location: { origin: TARGET_ORIGIN },
    Event: class Event {
      constructor(type) {
        this.type = type;
      }
    },
    confirm(message) {
      confirms.push(message);
      return true;
    },
  };
  const code = getBookmarkletAdapterCode('buildInputFieldTransferAdapterCode', {
    '${startIndex}': String(startIndex),
  });
  let error = null;
  try {
    await runInNewContext(`(${code})`, context)();
  } catch (thrown) {
    error = thrown;
  }
  return { confirms, fields, clipboardReads, error };
}

async function runPopupTableAdapter(valueCount, fieldCount, clearClipboard = true) {
  const values = Array.from({ length: valueCount }, (_, index) => String(index + 1));
  const selectedValues = [];
  const clipboardWrites = [];
  let popup = null;
  const fields = Array.from({ length: fieldCount }, (_, fieldIndex) => ({
    click() {
      popup = {
        querySelectorAll(selector) {
          assert.equal(selector, 'td');
          return values.map((value) => ({
            textContent: value,
            click() {
              selectedValues.push({ fieldIndex, value });
              popup = null;
            },
          }));
        },
      };
    },
  }));
  const confirms = [];
  const clipboardReads = [];
  const context = {
    navigator: {
      clipboard: {
        async readText() {
          clipboardReads.push(true);
          return values.join(';');
        },
        async writeText(value) {
          clipboardWrites.push(value);
        },
      },
    },
    document: {
      querySelectorAll(selector) {
        assert.equal(selector, '.abi-fields');
        return fields;
      },
      querySelector(selector) {
        assert.equal(selector, '.points-selector-popup');
        return popup;
      },
      documentElement: {},
    },
    location: { origin: TARGET_ORIGIN },
    confirm(message) {
      confirms.push(message);
      return confirms.length === 1 || clearClipboard;
    },
  };
  const code = getBookmarkletAdapterCode('buildPopupTableTransferAdapterCode', {
    '${POPUP_TABLE_GRADE_FIELD_SELECTOR}': '.abi-fields',
  });
  let error = null;
  try {
    await runInNewContext(`(${code})`, context)();
  } catch (thrown) {
    error = thrown;
  }
  return { clipboardWrites, confirms, selectedValues, clipboardReads, error };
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
