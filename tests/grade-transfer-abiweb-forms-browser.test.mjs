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

test('the AbiWeb adapter fills the chosen column and lists only selected learners on the Klausuren form', { timeout: 60000 }, async (t) => {
  const evaluate = await openDomBrowser(t);
  const result = await evaluate(async () => {
    const { GradesApp } = await import('/src/modules/grades/app.js?dom-test');
    const adapter = (0, eval)(`(${Object.create(GradesApp.prototype).buildPopupTableTransferAdapterCode()})`);
    const heads = ['Klausur', 'Nachtermin', 'Bemerkung'];

    const buildForm = ({ component = 'klausuren', rowCount = 3, clickableColumns = [0, 1, 2], missingCell = null } = {}) => {
      const rows = Array.from({ length: rowCount }, (_, row) => `
        <tr><td>Lernende ${row + 1}</td>${heads.map((_, column) => {
          const clickable = clickableColumns.includes(column) && !(missingCell && missingCell.row === row && missingCell.column === column);
          return `<td class="text-center${clickable ? ' cursor-pointer' : ''}"><span class="badge"></span></td>`;
        }).join('')}</tr>`).join('');
      const table = `<table>
        <thead><tr><th>Name</th>${heads.map((head) => `<th>${head}</th>`).join('')}</tr></thead>
        <tbody>${rows}</tbody>
      </table>`;
      document.body.innerHTML = component === 'klausuren'
        ? `<app-root><app-klausuren><div><div><span>Kopf</span></div><div>${table}</div></div></app-klausuren></app-root>`
        : `<app-root><app-course-detail><div><div><div><span>Kopf</span></div><div>${table}</div></div></div></app-course-detail></app-root>`;
      const root = document.querySelector('app-root');
      document.querySelectorAll('td.cursor-pointer').forEach((cell) => {
        cell.addEventListener('click', () => {
          const popup = document.createElement('div');
          popup.className = 'points-selector-popup';
          const options = document.createElement('table');
          const line = options.createTBody().insertRow();
          for (let points = 15; points >= 0; points -= 1) {
            const option = line.insertCell();
            option.className = 'text-center cursor-pointer';
            option.textContent = String(points).padStart(2, '0');
            option.addEventListener('click', () => {
              cell.querySelector('.badge').textContent = option.textContent;
              popup.remove();
            });
          }
          popup.append(options);
          root.append(popup);
        });
      });
    };

    const grid = () => [...document.querySelector('table').tBodies[0].rows]
      .map((row) => [...row.querySelectorAll('.badge')].map((badge) => badge.textContent.trim()));

    const run = async ({ answer = '1', clipboard, form }) => {
      buildForm(form);
      const prompts = [];
      const confirms = [];
      let clipboardReads = 0;
      window.prompt = (message, defaultValue) => {
        prompts.push({ message, defaultValue });
        return answer;
      };
      window.confirm = (message) => {
        confirms.push(message);
        return confirms.length === 1;
      };
      Object.defineProperty(navigator, 'clipboard', {
        configurable: true,
        value: {
          async readText() {
            clipboardReads += 1;
            return clipboard;
          },
          async writeText() {},
        },
      });
      let error = null;
      try {
        await adapter();
      } catch (thrown) {
        error = thrown.message;
      }
      return { prompts, confirms, clipboardReads, error, grid: grid() };
    };

    const gapped = '12;~;~;09;~;07';
    return {
      firstColumn: await run({ answer: '1', clipboard: gapped }),
      secondColumn: await run({ answer: ' 2 ', clipboard: gapped }),
      moreRows: await run({ answer: '1', clipboard: gapped, form: { rowCount: 4 } }),
      cancelled: await run({ answer: null, clipboard: gapped }),
      invalid: await run({ answer: '9', clipboard: gapped }),
      missingCell: await run({ answer: '1', clipboard: gapped, form: { missingCell: { row: 1, column: 0 } } }),
      missingGrade: await run({ answer: '1', clipboard: '12;;~;07' }),
      missingGradeAndCell: await run({
        answer: '1', clipboard: '12;;~;07', form: { missingCell: { row: 1, column: 0 } },
      }),
      courseDetail: await run({
        clipboard: gapped,
        form: { component: 'course-detail', rowCount: 6, clickableColumns: [0] },
      }),
    };
  });

  const column = (rowCount, index, values) => Array.from({ length: rowCount }, (_, row) => (
    ['', '', ''].map((_, cell) => (cell === index ? values[row] ?? '' : ''))
  ));
  const empty = column(3, -1, []);

  const { firstColumn } = result;
  assert.equal(firstColumn.error, null);
  assert.equal(firstColumn.prompts.length, 1);
  assert.equal(firstColumn.prompts[0].defaultValue, '1');
  assert.match(firstColumn.prompts[0].message, /1: Spalte 2 \(Klausur\)\n2: Spalte 3 \(Nachtermin\)\n3: Spalte 4 \(Bemerkung\)$/);
  assert.match(firstColumn.confirms[0], /^3 Punktwerte nach AbiWeb übertragen\?/);
  assert.doesNotMatch(firstColumn.confirms[0], /unverändert/);
  assert.deepEqual(firstColumn.grid, column(3, 0, ['12', '09', '07']));

  assert.equal(result.secondColumn.error, null);
  assert.deepEqual(result.secondColumn.grid, column(3, 1, ['12', '09', '07']));

  assert.match(result.moreRows.confirms[0], /TeachHelper enthält 3 Werte, AbiWeb zeigt 4 Notenfelder\. Nur 3 Punktwerte werden übertragen/);

  assert.equal(result.cancelled.error, null);
  assert.equal(result.cancelled.clipboardReads, 0);
  assert.deepEqual(result.cancelled.confirms, []);
  assert.deepEqual(result.cancelled.grid, empty);

  assert.match(result.invalid.error, /Ungültige Spaltenauswahl: 9\. Bitte eine Zahl von 1 bis 3 eingeben\. Abgebrochen, es wurde nichts geändert\./);
  assert.equal(result.invalid.clipboardReads, 0);
  assert.deepEqual(result.invalid.grid, empty);

  assert.match(result.missingCell.error, /Zeile 2 hat in Spalte 2 kein Notenfeld\. Abgebrochen, es wurde nichts geändert\./);
  assert.deepEqual(result.missingCell.confirms, []);
  assert.deepEqual(result.missingCell.grid, empty);

  for (const transfer of [result.missingGrade, result.missingGradeAndCell]) {
    assert.equal(transfer.error, null);
    assert.match(transfer.confirms[0], /^2 Punktwerte nach AbiWeb übertragen\?/);
    assert.match(transfer.confirms[0], /1 Felder bleiben unverändert \(keine Note in TeachHelper\)\./);
    assert.deepEqual(transfer.grid, column(3, 0, ['12', '', '07']));
  }

  const { courseDetail } = result;
  assert.equal(courseDetail.error, null);
  assert.deepEqual(courseDetail.prompts, []);
  assert.match(courseDetail.confirms[0], /^3 Punktwerte nach AbiWeb übertragen\?/);
  assert.match(courseDetail.confirms[0], /3 Felder bleiben unverändert/);
  assert.deepEqual(courseDetail.grid, column(6, 0, ['12', '', '', '09', '', '07']));
});
