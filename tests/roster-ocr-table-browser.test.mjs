import assert from 'node:assert/strict';
import test from 'node:test';
import { openDomBrowser } from './helpers/dom-browser.mjs';

const TABLE = [
  ['Fê', 'Demoa', '9a'],
  ['Müster', 'Demob', '9b'],
  ['Nguyễm', 'Democ', '9a'],
  ['Pröber', 'Dömtest', '9c'],
  ['Trầm', 'Bảotest', '9b'],
  ['Musterweiß', 'Léo', '9a'],
];

test('a printed table rendered in a real font keeps classes out of the names, reads German and French names exactly and flags lost Vietnamese accents', { timeout: 120000 }, async (t) => {
  const evaluate = await openDomBrowser(t, { viewport: { width: 1200, height: 800 } });
  const results = await evaluate(async () => {
    const { recognizeLocalNames } = await import('/src/shared/ocr-vendor.js');
    const { ocrLinesFromTsv, parseOcrLayout } = await import('/src/modules/grades/roster-ocr-data.js');
    const output = [];
    for (const fixture of ['printed-table.png', 'printed-table-enlarged.png']) {
      const response = await fetch(`/tests/fixtures/roster-ocr/${fixture}`);
      if (!response.ok) throw new Error(`Could not load OCR fixture ${fixture}`);
      const recognized = await recognizeLocalNames(await response.arrayBuffer());
      output.push(parseOcrLayout(ocrLinesFromTsv(recognized.tsv))
        .map(({ lastName, firstName, classFlair, fieldNotes }) => ({ lastName, firstName, classFlair, fieldNotes })));
    }
    return output;
  });
  const exactRows = [1, 3, 5];
  const flaggedUnlessExact = [0, 2];
  for (const rows of results) {
    assert.equal(rows.length, TABLE.length);
    rows.forEach((row, index) => {
      const nameWords = `${row.lastName} ${row.firstName}`.split(' ');
      assert.equal(nameWords.length, 2, `class cell leaked into ${row.lastName}, ${row.firstName}`);
      assert.equal(row.classFlair, TABLE[index][2].slice(-1), `wrong class in row ${index + 1}`);
    });
    for (const index of exactRows) {
      assert.equal(`${rows[index].lastName} ${rows[index].firstName}`, `${TABLE[index][0]} ${TABLE[index][1]}`);
    }
    for (const index of flaggedUnlessExact) {
      const row = rows[index];
      const flagged = row.fieldNotes.lastName.length > 0;
      assert.ok(row.lastName === TABLE[index][0] || flagged, `${TABLE[index][0]} became ${row.lastName} without a hint`);
    }
  }
});
