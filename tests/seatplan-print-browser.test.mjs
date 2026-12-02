import assert from 'node:assert/strict';
import test from 'node:test';
import { openDomBrowser } from './helpers/dom-browser.mjs';

test('die Sitzplanvorschau scrollt über das vollständige Raster und druckt es auf einer Seite', { timeout: 60000 }, async (t) => {
  const evaluate = await openDomBrowser(t, { viewport: { width: 900, height: 640 } });
  const fileActions = await evaluate(async () => {
    const frame = document.createElement('iframe');
    frame.id = 'seatplan-frame';
    frame.width = '560';
    frame.height = '380';
    frame.src = '/src/modules/seatplan/app.html';
    const loaded = new Promise(resolve => frame.addEventListener('load', resolve, { once: true }));
    document.body.append(frame);
    await loaded;

    const stylesheet = document.createElement('link');
    stylesheet.rel = 'stylesheet';
    stylesheet.href = '/src/modules/seatplan/app.css';
    const styled = new Promise(resolve => stylesheet.addEventListener('load', resolve, { once: true }));
    document.head.append(stylesheet);
    await styled;

    return [...frame.contentDocument.querySelectorAll('#tutorial-plan-file-actions > button')].map(button => ({
      icon: button.textContent.trim(),
      name: button.getAttribute('aria-label'),
      tooltip: button.title,
      width: button.getBoundingClientRect().width,
    }));
  });
  assert.deepEqual(fileActions.map(({ icon, name, tooltip }) => [icon, name, tooltip]), [
    ['📂', 'Sitzplan laden', 'Gespeicherten Sitzplan laden'],
    ['💾', 'Sitzplan speichern', 'Aktuellen Sitzplan als Datei speichern'],
    ['🖨️', 'Sitzplan drucken', 'Sitzplan drucken'],
  ]);
  assert.ok(fileActions[0].width > 0 && fileActions.every(action => Math.abs(action.width - fileActions[0].width) < 1));

  for (const size of [20, 3]) {
    const preview = await evaluate(async (size) => {
      const { contentDocument: doc, contentWindow: view } = document.querySelector('#seatplan-frame');
      const corners = ['1-1', `1-${size}`, `${size}-1`, `${size}-${size}`];
      const students = corners.map((_, index) => ({ id: String(index), first: `Eckplatz${index + 1}` }));
      const plan = {
        grid: { rows: size, cols: size },
        csvName: `Rasterprobe ${size}`,
        students,
        seats: { ...Object.fromEntries(corners.map((id, index) => [id, students[index].id])), '2-2': 'TEACHER' },
        activeSeats: ['1-2'],
        mergedPairs: [['1-1', '1-2']],
      };
      const transfer = new view.DataTransfer();
      transfer.items.add(new view.File([JSON.stringify(plan)], 'rasterprobe.json'));
      const input = doc.querySelector('#import-plan-file');
      input.files = transfer.files;
      input.dispatchEvent(new view.Event('change'));
      while (input.files.length) await new Promise(resolve => setTimeout(resolve, 16));

      const flip = doc.querySelector('#toggle-perspective');
      if (doc.querySelector('#grid.perspective-flipped')) flip.click();
      const trigger = doc.querySelector('#print-plan');
      trigger.click();
      const dialog = doc.querySelector('#print-preview-dialog');
      const scroll = dialog.querySelector('.seatplan-print-scroll');
      const focused = doc.activeElement === scroll;
      const grid = dialog.querySelector('.seatplan-print-grid');
      const seats = corners.map(id => grid.querySelector(`[data-seat="${id}"]`));
      const merge = grid.querySelector('.merge-underlay').getBoundingClientRect();
      const firstSeat = seats[0].getBoundingClientRect();
      const nextSeat = grid.querySelector('[data-seat="1-2"]').getBoundingClientRect();
      const mergeSpansSeats = merge.left <= firstSeat.left && merge.right >= nextSeat.right
        && merge.top <= firstSeat.top && merge.bottom >= firstSeat.bottom;
      const confirmed = dialog.querySelector('#print-preview-confirm');
      const confirmTop = confirmed.getBoundingClientRect().top;
      const viewport = scroll.getBoundingClientRect();
      const maxX = scroll.scrollWidth - scroll.clientWidth;
      const maxY = scroll.scrollHeight - scroll.clientHeight;
      const visibleCorners = seats.every((seat, index) => {
        scroll.scrollTo(index % 2 ? maxX : 0, index >= 2 ? maxY : 0);
        const bounds = seat.getBoundingClientRect();
        return bounds.left >= viewport.left && bounds.right <= viewport.left + scroll.clientWidth + 1
          && bounds.top >= viewport.top && bounds.bottom <= viewport.top + scroll.clientHeight + 1;
      });
      const controlsStayVisible = confirmTop === confirmed.getBoundingClientRect().top;
      const cells = grid.querySelectorAll('.seat').length;
      const teacher = grid.querySelector('.teacher-label').textContent;
      const names = seats.map(seat => seat.textContent);

      const closed = new Promise(resolve => dialog.addEventListener('close', resolve, { once: true }));
      dialog.querySelector('button[type="submit"]').click();
      await closed;
      const restoredFocus = doc.activeElement === trigger;
      if (size === 20) flip.click();
      trigger.click();
      const scrollReset = scroll.scrollLeft === 0 && scroll.scrollTop === 0;
      const reopenedGrid = dialog.querySelector('.seatplan-print-grid');
      const flipped = reopenedGrid.querySelector('[data-seat="1-1"]').getBoundingClientRect().left
        > reopenedGrid.querySelector(`[data-seat="${size}-${size}"]`).getBoundingClientRect().left;
      scroll.scrollTo(scroll.scrollWidth, scroll.scrollHeight);
      const output = doc.querySelector('#seatplan-print-output');
      let prepared = false;
      view.print = () => {
        view.dispatchEvent(new view.Event('beforeprint'));
        const printGrid = output.querySelector('.seatplan-print-grid');
        prepared = !output.hidden && printGrid.outerHTML === reopenedGrid.outerHTML;
        document.querySelector('#seatplan-print-output')?.remove();
        document.body.append(document.importNode(output, true));
      };
      confirmed.click();
      view.dispatchEvent(new view.Event('afterprint'));
      const cleaned = output.hidden && !output.querySelector('.seatplan-print-grid') && dialog.open;
      return {
        focused, visibleCorners, controlsStayVisible, bothScrollbars: maxX > 0 && maxY > 0,
        mergeSpansSeats, cells, teacher, names, restoredFocus, scrollReset, flipped, prepared, cleaned,
      };
    }, size);
    assert.ok(preview.focused && preview.visibleCorners && preview.controlsStayVisible);
    assert.equal(preview.bothScrollbars, size === 20);
    assert.ok(preview.mergeSpansSeats);
    assert.equal(preview.cells, size * size);
    assert.equal(preview.teacher, 'Lehrkraft');
    assert.deepEqual(preview.names, ['Eckplatz1', 'Eckplatz2', 'Eckplatz3', 'Eckplatz4']);
    assert.ok(preview.restoredFocus && preview.scrollReset && preview.prepared && preview.cleaned);
    assert.equal(preview.flipped, size === 20);

    const pdf = await evaluate.printToPdf();
    const printed = await evaluate(async (pdf) => {
      const { ensurePdfJsLoaded } = await import('/src/shared/pdf-vendor.js');
      const { getDocument } = await ensurePdfJsLoaded();
      const task = getDocument({ data: Uint8Array.fromBase64(pdf) });
      try {
        const document = await task.promise;
        const page = await document.getPage(1);
        const { width, height } = page.getViewport({ scale: 1 });
        const { items } = await page.getTextContent();
        const labels = items.filter(item => item.str?.startsWith('Eckplatz')).map(item => ({
          text: item.str,
          x: item.transform[4],
          y: item.transform[5],
          width: item.width,
        }));
        return { pages: document.numPages, width, height, labels, text: items.map(item => item.str).join(' ') };
      } finally {
        await task.destroy();
      }
    }, pdf);
    assert.equal(printed.pages, 1);
    assert.ok(printed.width > printed.height);
    assert.ok(printed.text.includes(`Rasterprobe ${size} (Sitzplan)`));
    assert.ok(printed.text.includes('Lehrkraft'));
    assert.deepEqual(printed.labels.map(label => label.text).sort(), preview.names);
    assert.ok(printed.labels.every(label => label.x > 0 && label.x + label.width < printed.width
      && label.y > 0 && label.y < printed.height));
    const first = printed.labels.find(label => label.text === 'Eckplatz1');
    const last = printed.labels.find(label => label.text === 'Eckplatz4');
    assert.ok(size === 20 ? first.x > last.x && first.y < last.y : first.x < last.x && first.y > last.y);
    await evaluate.dispatchKeyEvent({ type: 'rawKeyDown', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 });
    await evaluate.dispatchKeyEvent({ type: 'keyUp', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 });
    const closedWithEscape = await evaluate(async () => {
      const doc = document.querySelector('#seatplan-frame').contentDocument;
      await new Promise(resolve => doc.defaultView.requestAnimationFrame(resolve));
      const dialog = doc.querySelector('#print-preview-dialog');
      return !dialog.open && !dialog.querySelector('.seatplan-print-grid')
        && doc.activeElement === doc.querySelector('#print-plan');
    });
    assert.ok(closedWithEscape);
  }
});
