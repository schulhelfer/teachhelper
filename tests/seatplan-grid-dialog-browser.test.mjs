import assert from 'node:assert/strict';
import test from 'node:test';
import { openDomBrowser } from './helpers/dom-browser.mjs';

test('Rastervorschau fügt an jeder sichtbaren Kante Zeilen und Spalten hinzu oder entfernt sie', { timeout: 60000 }, async (t) => {
  const evaluate = await openDomBrowser(t, { viewport: { width: 800, height: 640 } });
  await evaluate(async () => {
    const frame = document.createElement('iframe');
    frame.width = '290';
    frame.height = '440';
    frame.src = '/src/modules/seatplan/app.html';
    const loaded = new Promise(resolve => frame.addEventListener('load', resolve, { once: true }));
    document.body.append(frame);
    await loaded;

    const { contentDocument: doc, contentWindow: view } = frame;
    const query = selector => doc.querySelector(selector);
    const plan = {
      grid: { rows: 4, cols: 5 },
      students: [{ id: 'a', first: 'Ada' }, { id: 'b', first: 'Ben' }],
      seats: { '2-2': 'TEACHER', '4-4': 'a', '4-5': 'b' },
      activeSeats: ['2-4'],
      mergedPairs: [['4-4', '4-5']],
    };
    window.gridDialogTest = {
      query,
      async loadPlan() {
        const transfer = new view.DataTransfer();
        transfer.items.add(new view.File([JSON.stringify(plan)], 'raster.json'));
        const input = query('#import-plan-file');
        input.files = transfer.files;
        input.dispatchEvent(new view.Event('change'));
        while (input.files.length) await new Promise(resolve => setTimeout(resolve, 16));
      },
      open: () => query('#adjust-grid').click(),
      button: (edge, action = 'add') => query(`[data-grid-edge="${edge}"][data-grid-edge-action="${action}"]`),
      dimensions: () => ['rows', 'cols'].map(axis => query(`#grid-dialog-${axis}`).valueAsNumber),
      setDimension(axis, value) {
        const input = query(`#grid-dialog-${axis}`);
        input.value = value;
        input.dispatchEvent(new view.Event('input', { bubbles: true }));
      },
      seats: () => [...query('#grid').querySelectorAll('.seat.active')].map(seat => [seat.dataset.seat, seat.querySelector('[data-sid]')?.dataset.sid ?? null]),
      savedCellCount: () => query('#grid').querySelectorAll('.seat').length,
    };
  });

  const originalSeats = [[2, 2, 'TEACHER'], [2, 4, null], [4, 4, 'a'], [4, 5, 'b']];
  for (const [edges, flipped, dimensions, offset, action = 'add'] of [
    [['top'], false, [5, 5], [1, 0]],
    [['bottom'], false, [5, 5], [0, 0]],
    [['left'], false, [4, 6], [0, 1]],
    [['right'], false, [4, 6], [0, 0]],
    [['top', 'left', 'bottom', 'right', 'top'], false, [7, 7], [2, 1]],
    [['top', 'left'], true, [5, 6], [0, 0]],
    [['bottom', 'right'], true, [5, 6], [1, 1]],
    [['top'], false, [3, 5], [-1, 0], 'remove'],
    [['bottom'], false, [3, 5], [0, 0], 'remove'],
    [['left'], false, [4, 4], [0, -1], 'remove'],
    [['right'], false, [4, 4], [0, 0], 'remove'],
    [['top', 'left'], true, [3, 4], [0, 0], 'remove'],
    [['bottom', 'right'], true, [3, 4], [-1, -1], 'remove'],
  ]) {
    const result = await evaluate(async ({ edges, flipped, action }) => {
      const { query, loadPlan, open, button, dimensions, seats, savedCellCount } = window.gridDialogTest;
      await loadPlan();
      if (query('#grid').classList.contains('perspective-flipped') !== flipped) query('#toggle-perspective').click();
      open();
      for (const edge of edges) button(edge, action).click();
      const [rows, cols] = dimensions();
      const cells = [...query('#grid-dialog-preview').children];
      const previewSeats = cells.flatMap((cell, index) => cell.classList.contains('is-active')
        ? [[`${Math.floor(index / cols) + 1}-${index % cols + 1}`, cell.classList.contains('is-teacher')]] : []);
      const previewFlipped = cells[0].getBoundingClientRect().top > cells.at(-1).getBoundingClientRect().top;
      const beforeSave = savedCellCount();
      query('#grid-dialog-form').requestSubmit();
      const merge = query('#grid .grid-link.merged');
      return {
        dimensions: [rows, cols], previewSeats, previewFlipped, beforeSave,
        afterSave: savedCellCount(), seats: seats(), merged: merge ? [merge.dataset.a, merge.dataset.b] : null,
      };
    }, { edges, flipped, action });

    const [rowOffset, colOffset] = offset;
    const [rows, cols] = dimensions;
    const expected = originalSeats
      .map(([row, col, occupant]) => [row + rowOffset, col + colOffset, occupant])
      .filter(([row, col]) => row >= 1 && row <= rows && col >= 1 && col <= cols)
      .map(([row, col, occupant]) => [`${row}-${col}`, occupant]);
    const mergedSeats = expected.filter(([, occupant]) => occupant === 'a' || occupant === 'b').map(([id]) => id);
    assert.deepEqual(result.dimensions, dimensions);
    assert.deepEqual(result.previewSeats, expected.map(([id, occupant]) => [id, occupant === 'TEACHER']));
    assert.equal(result.previewFlipped, flipped);
    assert.equal(result.beforeSave, 20);
    assert.equal(result.afterSave, dimensions[0] * dimensions[1]);
    assert.deepEqual(result.seats, expected);
    assert.deepEqual(result.merged, mergedSeats.length === 2 ? mergedSeats : null);
  }

  const replacedEdge = await evaluate(async () => {
    const { query, loadPlan, open, button, dimensions, seats } = window.gridDialogTest;
    await loadPlan();
    if (query('#grid').classList.contains('perspective-flipped')) query('#toggle-perspective').click();
    open();
    button('right', 'remove').click();
    button('right').click();
    const preview = query('#grid-dialog-preview');
    const replacementIsEmpty = !preview.lastElementChild.classList.contains('is-active');
    const restoredDimensions = dimensions();
    query('#grid-dialog-form').requestSubmit();
    return {
      replacementIsEmpty,
      restoredDimensions,
      seats: seats(),
      merged: Boolean(query('#grid .grid-link.merged')),
      unseated: Boolean(query('#unseated [data-sid="b"]')),
    };
  });
  assert.deepEqual(replacedEdge, {
    replacementIsEmpty: true,
    restoredDimensions: [4, 5],
    seats: [['2-2', 'TEACHER'], ['2-4', null], ['4-4', 'a']],
    merged: false,
    unseated: true,
  });

  const editing = await evaluate(async () => {
    const { query, loadPlan, open, button, dimensions, setDimension, savedCellCount } = window.gridDialogTest;
    await loadPlan();
    open();
    setDimension('rows', 19);
    setDimension('cols', 19);
    const view = query('#grid-dialog').ownerDocument.defaultView;
    const edges = ['top', 'left', 'right', 'bottom'];
    const buttons = edges.flatMap(edge => [button(edge), button(edge, 'remove')]);
    const reachable = buttons.every(control => {
      const bounds = control.getBoundingClientRect();
      return !control.disabled && bounds.width >= 40 && bounds.height >= 40
        && bounds.left >= 0 && bounds.right <= view.innerWidth && bounds.top >= 0 && bounds.bottom <= view.innerHeight;
    });
    button('right').click();
    button('bottom').click();
    const limit = edges.every(edge => button(edge).disabled && !button(edge, 'remove').disabled);
    const previewCells = query('#grid-dialog-preview').childElementCount;
    setDimension('rows', 1);
    setDimension('cols', 1);
    const minimumLimit = edges.every(edge => !button(edge).disabled && button(edge, 'remove').disabled);
    query('#grid-dialog-cancel').click();
    open();
    const afterCancel = dimensions();
    const unchangedCells = savedCellCount();
    await Promise.resolve();
    button('top').focus();
    return { reachable, limit, minimumLimit, previewCells, afterCancel, unchangedCells };
  });
  assert.deepEqual(editing, { reachable: true, limit: true, minimumLimit: true, previewCells: 400, afterCancel: [4, 5], unchangedCells: 20 });

  await evaluate.dispatchKeyEvent({ type: 'keyDown', key: ' ', code: 'Space', windowsVirtualKeyCode: 32 });
  await evaluate.dispatchKeyEvent({ type: 'keyUp', key: ' ', code: 'Space', windowsVirtualKeyCode: 32 });
  assert.deepEqual(await evaluate(() => window.gridDialogTest.dimensions()), [5, 5]);
  await evaluate.dispatchKeyEvent({ type: 'keyDown', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 });
  await evaluate.dispatchKeyEvent({ type: 'keyUp', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 });

  const minimum = await evaluate(() => {
    const { query, open, button, dimensions, savedCellCount } = window.gridDialogTest;
    const escaped = !query('#grid-dialog').open && savedCellCount() === 20;
    open();
    button('left').click();
    query('#grid-dialog-minimum').click();
    const closed = !query('#grid-dialog').open;
    open();
    return { escaped, closed, dimensions: dimensions(), cells: savedCellCount() };
  });
  assert.deepEqual(minimum, { escaped: true, closed: true, dimensions: [3, 4], cells: 12 });
});
