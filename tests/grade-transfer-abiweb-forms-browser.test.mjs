import assert from 'node:assert/strict';
import test from 'node:test';
import { openDomBrowser } from './helpers/dom-browser.mjs';
import { runPopupTableAdapterCode } from './helpers/grade-transfer-adapters.mjs';

test('the bookmarklet detects grade cells on both AbiWeb forms and keeps Schulmanager on the input adapter', { timeout: 60000 }, async (t) => {
  const evaluate = await openDomBrowser(t);
  const result = await evaluate(async () => {
    const { GradesApp } = await import('/src/modules/grades/app.js?dom-test');
    const app = Object.create(GradesApp.prototype);
    app.gradeTransferDialogState = { firstGradeFieldIndex: 7 };
    const bookmarklet = app.buildGradeTransferBookmarkletCode();
    const selector = bookmarklet.match(/let a='([^']+)'/)?.[1] || '';

    const gradeRows = (cellMarkup) => ['A', 'B', 'C'].map((row) => `
      <tr>
        <td class="name-cell">Lernende ${row}</td>
        ${cellMarkup(row)}
      </tr>`).join('');
    const popupMarkup = `
      <div class="points-selector-popup">
        <table><tbody><tr>
          <td class="text-center cursor-pointer">15</td>
          <td class="text-center cursor-pointer">14</td>
        </tr></tbody></table>
      </div>`;
    const pages = {
      courseDetail: `
        <app-root><app-course-detail><div><div>
          <div><span>Kopf</span></div>
          <div><table><tbody>${gradeRows((row) => `<td class="text-center cursor-pointer" data-cell="${row}">05</td>`)}</tbody></table></div>
        </div></div></app-course-detail></app-root>`,
      klausuren: `
        <app-root><app-klausuren><div>
          <div><span>Kopf</span></div>
          <div><table><tbody>${gradeRows((row) => `<td class="text-center cursor-pointer" data-cell="${row}"><span class="badge bg-light text-dark px-2 py-1">  </span></td>`)}</tbody></table></div>
        </div></app-klausuren>${popupMarkup}</app-root>`,
      schulmanager: `
        <form>
          <table><tbody>${gradeRows((row) => `<td class="text-center"><input type="text" name="grade-${row}"></td>`)}</tbody></table>
        </form>`,
    };

    const matches = {};
    for (const [name, markup] of Object.entries(pages)) {
      document.body.innerHTML = markup;
      matches[name] = {
        detected: Boolean(document.querySelector(selector)),
        cells: [...document.querySelectorAll(selector)].map((cell) => cell.dataset.cell || cell.textContent.trim()),
      };
    }
    return {
      selector,
      matches,
      popupAdapterCode: app.buildPopupTableTransferAdapterCode(),
    };
  });

  assert.ok(result.selector.length > 0, 'die Weiche muss einen Selektor enthalten');
  assert.deepEqual(result.matches.courseDetail, { detected: true, cells: ['A', 'B', 'C'] });
  assert.deepEqual(result.matches.klausuren, { detected: true, cells: ['A', 'B', 'C'] });
  assert.deepEqual(result.matches.schulmanager, { detected: false, cells: [] });

  const transfer = await runPopupTableAdapterCode(result.popupAdapterCode, ['~', '12', '07'], 3);
  assert.equal(transfer.error, null);
  assert.deepEqual(transfer.clickedFields, [1, 2]);
  assert.deepEqual(transfer.selectedValues, [{ fieldIndex: 1, value: '12' }, { fieldIndex: 2, value: '07' }]);
});
