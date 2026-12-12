import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

const appSource = await readFile(new URL('../src/modules/grades/app.js', import.meta.url), 'utf8');

function extractClassMethod(name, nextName) {
  const start = appSource.indexOf(`\n  ${name}(`);
  const end = appSource.indexOf(`\n  ${nextName}(`, start);
  assert.ok(start >= 0 && end > start, `${name} must exist before ${nextName}`);
  return appSource.slice(start, end);
}

test('setGradesOverviewEmptyState always reveals the overview panel and empty-state box, so every caller (including the "course still loading" placeholder) shows something instead of a blank screen', () => {
  const method = extractClassMethod('setGradesOverviewEmptyState', 'renderGradesOverview');
  const setGradesOverviewEmptyState = Function(`"use strict"; return ({${method}}).setGradesOverviewEmptyState;`)();

  function makeEl(initialHidden) {
    return {
      hidden: initialHidden,
      dataset: {},
      classList: { toggle() {}, add() {}, remove() {} },
      setAttribute() {},
      querySelector(selector) {
        if (selector === 'h3') return this._h3 || (this._h3 = { textContent: '' });
        if (selector === 'p') return this._p || (this._p = { textContent: '' });
        if (selector === '.button-row') return this._buttonRow || (this._buttonRow = makeEl(false));
        return null;
      },
    };
  }

  const gradesEmptyState = makeEl(true);
  const gradesOverviewPanel = makeEl(false);
  const gradesBookPanel = makeEl(true);
  const gradesEmptyOpenDialog = makeEl(true);
  const gradesEmptyUnlock = makeEl(true);

  const harness = {
    refs: { gradesEmptyState, gradesOverviewPanel, gradesBookPanel, gradesEmptyOpenDialog, gradesEmptyUnlock },
    locked: false,
    hasGradeVaultUnlockConfig() { return true; },
  };

  setGradesOverviewEmptyState.call(harness, 'Notenkurs wird geladen', '');

  assert.equal(gradesEmptyState.hidden, false, 'the empty-state box must become visible');
  assert.equal(gradesOverviewPanel.hidden, false, 'the overview panel must become visible');
  assert.equal(gradesBookPanel.hidden, true, 'the (empty) book panel must stay hidden');
});
