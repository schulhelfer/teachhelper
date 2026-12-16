import assert from 'node:assert/strict';
import { runInNewContext } from 'node:vm';

export const TARGET_ORIGIN = 'https://beispiel.test';
export const SKIP_VALUE = '~';

async function runAdapter(code, context) {
  try {
    await runInNewContext(`(${code})`, context)();
    return null;
  } catch (thrown) {
    return thrown;
  }
}

export async function runInputFieldAdapterCode(code, values, fieldCount) {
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
  const error = await runAdapter(code, context);
  return { confirms, fields, clipboardReads, error };
}

export async function runPopupTableAdapterCode(code, values, fieldCount, clearClipboard = true) {
  const selectedValues = [];
  const clickedFields = [];
  const clipboardWrites = [];
  const pointValues = Array.from({ length: 16 }, (_, points) => String(points).padStart(2, '0'));
  const popupValues = [...new Set([...pointValues, ...values])].filter((value) => value !== SKIP_VALUE);
  let popup = null;
  const fields = Array.from({ length: fieldCount }, (_, fieldIndex) => ({
    click() {
      clickedFields.push(fieldIndex);
      popup = {
        querySelectorAll(selector) {
          assert.equal(selector, 'td');
          return popupValues.map((value) => ({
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
      querySelectorAll() {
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
  const error = await runAdapter(code, context);
  return { clipboardWrites, confirms, selectedValues, clickedFields, clipboardReads, error };
}
