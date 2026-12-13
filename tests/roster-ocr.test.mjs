import assert from 'node:assert/strict';
import test from 'node:test';
import { normalizeGradeClassFlair } from '../src/shared/school-data/grades.js';
import { readFile } from 'node:fs/promises';
async function loadModule(path) {
  const url = new URL(path, import.meta.url);
  const source = (await readFile(url, 'utf8'))
    .replaceAll('import.meta.url', JSON.stringify(url.href))
    .replace(/(\bfrom\s*)(['"])(\.[^'"]*)\2/g, (_match, prefix, quote, specifier) => `${prefix}${quote}${new URL(specifier, url).href}${quote}`);
  return import(`data:text/javascript;base64,${Buffer.from(source).toString('base64')}`);
}
const { parseOcrNames, parseOcrLayout, ocrLinesFromTsv, importableOcrNames, boundCrop, changeCrop, cropPixels, ocrOutputSize, enhanceOcrPixels } = await loadModule('../src/modules/grades/roster-ocr-data.js');
const { recognizeLocalNames } = await loadModule('../src/shared/ocr-vendor.js');
const { buildStudentNameMatchKey } = await loadModule('../src/shared/school-data/seatplan-transfer.js');

test('OCR preserves name parts and order and keeps every recognized line for review', () => {
  const rows = parseOcrNames('Nachname  Vorname\n1. Müller-Schön, Anna Maria\n2 van der Meer\tLéa\n\nO’Neill  Max\nSolo\n123');
  assert.equal(rows.length, 6);
  assert.deepEqual(importableOcrNames(rows), [
    { lastName: 'Nachname', firstName: 'Vorname', classFlair: '' },
    { lastName: 'Müller-Schön', firstName: 'Anna Maria', classFlair: '' },
    { lastName: 'van der Meer', firstName: 'Léa', classFlair: '' },
    { lastName: 'O’Neill', firstName: 'Max', classFlair: '' },
    { lastName: 'Solo', firstName: '', classFlair: '' },
  ]);
  assert.deepEqual(importableOcrNames(parseOcrNames('Anna Maria  von Berg\nMax Mustermann', 'first-last')), [
    { firstName: 'Anna Maria', lastName: 'von Berg', classFlair: '' },
    { firstName: 'Max', lastName: 'Mustermann', classFlair: '' },
  ]);
});

test('recognized names lose stray punctuation but keep hyphens and apostrophes inside a name', () => {
  assert.deepEqual(
    importableOcrNames(parseOcrNames('Müller,  Anna .\n• Bauer   Max\n|Lang:   Lea\nSt. Clair  Tom')),
    [
      { lastName: 'Müller', firstName: 'Anna', classFlair: '' },
      { lastName: 'Bauer', firstName: 'Max', classFlair: '' },
      { lastName: 'Lang', firstName: 'Lea', classFlair: '' },
      { lastName: 'St Clair', firstName: 'Tom', classFlair: '' },
    ],
  );
  assert.deepEqual(importableOcrNames(parseOcrNames('Müller-Schön  Anna\nO’Neill  Max')), [
    { lastName: 'Müller-Schön', firstName: 'Anna', classFlair: '' },
    { lastName: 'O’Neill', firstName: 'Max', classFlair: '' },
  ]);
});

test('only the edited, remaining, nonempty preview entries are returned to the roster', () => {
  const rows = parseOcrNames('Muller Anna\nBauer Max\nLang Lea\nWolf Tom');
  rows[0].lastName = '  Müller  ';
  rows.splice(1, 2);
  rows[1].firstName = rows[1].lastName = ' ';
  assert.deepEqual(importableOcrNames(rows), [{ lastName: 'Müller', firstName: 'Anna', classFlair: '' }]);
});

test('OCR extracts a class column before, between or after names without losing name parts', () => {
  for (const line of [
    '7a  van der Meer  Anna Maria',
    'van der Meer  7a  Anna Maria',
    'van der Meer  Anna Maria  7a',
    '1. van der Meer  Anna Maria  7a',
    '1  7a  van der Meer  Anna Maria',
    'van der Meer;7a;Anna Maria',
    'van der Meer\t7a\tAnna Maria',
    'van der Meer 7a Anna Maria',
  ]) {
    const rows = parseOcrNames(line);
    assert.equal(rows[0].raw, line);
    assert.deepEqual(importableOcrNames(rows), [{ lastName: 'van der Meer', firstName: 'Anna Maria', classFlair: 'a' }], line);
  }
  for (const line of ['11 B  Anna Maria  von Berg', 'Anna Maria  11B  von Berg', 'Anna Maria  von Berg  11\u00a0b']) {
    assert.deepEqual(importableOcrNames(parseOcrNames(line, 'first-last')), [
      { firstName: 'Anna Maria', lastName: 'von Berg', classFlair: 'b' },
    ], line);
  }
  assert.deepEqual(importableOcrNames(parseOcrNames('7a Müller Anna\nBauer Max 11b')), [
    { lastName: 'Müller', firstName: 'Anna', classFlair: 'a' },
    { lastName: 'Bauer', firstName: 'Max', classFlair: 'b' },
  ]);
});

test('missing, invalid and conflicting OCR classes stay unassigned and class-only rows are not imported', () => {
  for (const line of ['Müller  Anna', 'Müller  Anna  7h', '7a  Müller  Anna  11b', '7a  Müller  Anna  11a']) {
    assert.deepEqual(importableOcrNames(parseOcrNames(line)), [{ lastName: 'Müller', firstName: 'Anna', classFlair: '' }], line);
  }
  assert.deepEqual(importableOcrNames(parseOcrNames('7a  Müller  Anna  7A')), [
    { lastName: 'Müller', firstName: 'Anna', classFlair: 'a' },
  ]);
  assert.deepEqual(importableOcrNames(parseOcrNames('7a\n11 B')), []);
});

test('misread class letters are recovered and digits never end up in a name', () => {
  for (const line of ['Müster  Demob  90', 'Müster, Demob 9o', 'Müster  Demob  9c.', 'Müster  Demob  9c)', 'Müster Demob 9©']) {
    assert.deepEqual(importableOcrNames(parseOcrNames(line)), [{ lastName: 'Müster', firstName: 'Demob', classFlair: 'c' }], line);
  }
  assert.deepEqual(importableOcrNames(parseOcrNames('Bauer Max 9a\n90 Müster Demob\nLang Lea 9b')), [
    { lastName: 'Bauer', firstName: 'Max', classFlair: 'a' },
    { lastName: 'Müster', firstName: 'Demob', classFlair: 'c' },
    { lastName: 'Lang', firstName: 'Lea', classFlair: 'b' },
  ]);
  assert.deepEqual(importableOcrNames(parseOcrNames('Bauer Max 1a\nMüster Demob 10')), [
    { lastName: 'Bauer', firstName: 'Max', classFlair: 'a' },
    { lastName: 'Müster', firstName: 'Demob', classFlair: 'c' },
  ]);
  for (const line of ['Müster  Demob  10', 'Müster  Demob  9x', 'Müster Demob 20 9a', '20 Müster Demob']) {
    const expected = line.includes('9a') ? 'a' : '';
    assert.deepEqual(importableOcrNames(parseOcrNames(line)), [{ lastName: 'Müster', firstName: 'Demob', classFlair: expected }], line);
  }
  assert.deepEqual(importableOcrNames(parseOcrNames('20 Müster Demob 9a\n21 Bauer Max 9b')), [
    { lastName: 'Müster', firstName: 'Demob', classFlair: 'a' },
    { lastName: 'Bauer', firstName: 'Max', classFlair: 'b' },
  ]);
});

test('crop movement and corner resizing stay inside the image without changing aspect ratio implicitly', () => {
  const crop = { x: 0.2, y: 0.3, width: 0.5, height: 0.4 };
  const moved = changeCrop(crop, 'move', 4, -4);
  assert.deepEqual(moved, { x: 0.5, y: 0, width: 0.5, height: 0.4 });
  const resized = changeCrop(crop, 'se', 0.1, -0.2);
  assert.ok(Math.abs(resized.width - 0.6) < 1e-8);
  assert.ok(Math.abs(resized.height - 0.2) < 1e-8);
  assert.equal(changeCrop(crop, 'nw', -5, -5).x, 0);
  assert.ok(changeCrop(crop, 'nw', 5, 5).width > 0);
  assert.deepEqual(cropPixels(crop, 2000, 1000), { x: 400, y: 300, width: 1000, height: 400 });
  assert.deepEqual(boundCrop({ x: -1, y: -1, width: 5, height: 5 }), { x: 0, y: 0, width: 1, height: 1 });
});

test('OCR output respects both the pixel budget and maximum edge and enlarges small crops up to three times', () => {
  for (const [width, height] of [[12000, 8000], [18000, 1000], [1000, 18000], [500, 400], [300, 40], [1500, 1500]]) {
    const result = ocrOutputSize(width, height);
    assert.ok(result.width <= 4096 && result.height <= 4096);
    assert.ok(result.width * result.height <= 4_000_000);
    assert.ok(result.width <= width * 3 && result.height <= height * 3);
    assert.ok(Math.abs((result.width / result.height) / (width / height) - 1) < 0.005);
  }
  assert.deepEqual(ocrOutputSize(500, 400), { width: 1500, height: 1200 });
  assert.deepEqual(ocrOutputSize(300, 40), { width: 900, height: 120 });
});

test('OCR pixels become grayscale with stretched contrast while alpha stays untouched', () => {
  const pixels = new Uint8ClampedArray([100, 100, 100, 255, 150, 150, 150, 255, 120, 130, 140, 200, 110, 110, 110, 255]);
  enhanceOcrPixels(pixels);
  const values = Array.from({ length: 4 }, (_value, index) => pixels.slice(index * 4, index * 4 + 4));
  assert.ok(values.every(([red, green, blue]) => red === green && green === blue));
  assert.deepEqual(values.map((pixel) => pixel[0]), [0, 255, 143, 51]);
  assert.equal(values[2][3], 200);
  const flat = new Uint8ClampedArray([128, 128, 128, 255, 130, 130, 130, 255]);
  enhanceOcrPixels(flat);
  assert.deepEqual([flat[0], flat[4]], [128, 130]);
});

function fakeWorker() {
  return { messages: [], terminated: false, postMessage(data) { this.messages.push(data); }, terminate() { this.terminated = true; } };
}

test('abort before startup creates no worker', async () => {
  const signal = AbortSignal.abort();
  await assert.rejects(recognizeLocalNames(new ArrayBuffer(1), { signal, workerFactory: () => assert.fail('must not start') }), { name: 'AbortError' });
});

for (const phase of ['loading tesseract core', 'recognizing text']) {
  test(`abort during ${phase} terminates the worker tree and ignores late results`, async () => {
    const worker = fakeWorker();
    const controller = new AbortController();
    const progress = [];
    const promise = recognizeLocalNames(new ArrayBuffer(1), { signal: controller.signal, workerFactory: () => worker, onProgress: (value) => progress.push(value.status) });
    const lateMessage = worker.onmessage;
    worker.onmessage({ data: { type: 'progress', status: phase } });
    controller.abort();
    lateMessage({ data: { type: 'result', text: 'Should not import' } });
    await assert.rejects(promise, { name: 'AbortError' });
    assert.equal(worker.terminated, true);
    assert.equal(worker.onmessage, null);
    assert.deepEqual(progress, [phase]);
  });
}

test('successful and failed OCR jobs always release their workers and allow another run', async () => {
  for (const type of ['result', 'error', 'result']) {
    const worker = fakeWorker();
    const promise = recognizeLocalNames(new ArrayBuffer(1), { workerFactory: () => worker });
    worker.onmessage({ data: { type, text: 'Müller Anna', tsv: '5\t1\t1\t1\t1\t1\t0\t0\t10\t10\t90\tMüller' } });
    if (type === 'error') await assert.rejects(promise, /lokale Texterkennung/);
    else assert.deepEqual(await promise, { text: 'Müller Anna', tsv: '5\t1\t1\t1\t1\t1\t0\t0\t10\t10\t90\tMüller' });
    assert.equal(worker.terminated, true);
  }
});

const source = await readFile(new URL('../src/modules/grades/app.js', import.meta.url), 'utf8');
const appendBody = source.match(/  appendCourseDialogStudents\(sourceStudents\) \{([\s\S]*?)\n  \}/)[1];
const append = new Function('sourceStudents', 'normalizeGradeTextPart', 'buildGradeStudentNameMatchKey', 'normalizeGradeStudentPortrait', 'compareGradeStudents', 'normalizeGradeClassFlair', appendBody);

test('the shared course/OCR append preserves existing records and metadata and skips duplicate name pairs', () => {
  const existing = { id: 12, lastName: 'Müller', firstName: 'Anna', performanceFlair: 'A', portrait: { existing: true } };
  const meta = { fileName: 'prior.csv' };
  const app = { courseDialogDraft: { students: [existing], importMeta: meta } };
  const result = append.call(app, [
    { lastName: ' MÜLLER ', firstName: 'anna' },
    { lastName: 'Wolf', firstName: 'Tom' },
    { lastName: 'Wolf', firstName: 'Tom' },
  ], (value) => String(value || '').trim().replace(/\s+/g, ' '), buildStudentNameMatchKey, (value) => value || null, (a, b) => a.lastName.localeCompare(b.lastName), normalizeGradeClassFlair);
  assert.deepEqual(result, { added: 1, skipped: 2, classesAdded: 0 });
  assert.equal(app.courseDialogDraft.students[0], existing);
  assert.equal(app.courseDialogDraft.importMeta, meta);
  assert.deepEqual(app.courseDialogDraft.students[1], { id: 0, lastName: 'Wolf', firstName: 'Tom', rufname: '', performanceFlair: '', classFlair: '', portrait: null });
});

test('re-importing known names only fills in missing classes and keeps every existing record intact', () => {
  const withoutClass = { id: 4, lastName: 'Müster', firstName: 'Demob', rufname: 'Demotest', performanceFlair: 'A', classFlair: '', portrait: { existing: true } };
  const withClass = { id: 5, lastName: 'Bauer', firstName: 'Max', performanceFlair: '', classFlair: 'a', portrait: null };
  const app = { courseDialogDraft: { students: [withoutClass, withClass] } };
  const result = append.call(app, [
    { lastName: 'Müster', firstName: 'Demob', classFlair: 'c' },
    { lastName: 'Bauer', firstName: 'Max', classFlair: 'b' },
    { lastName: 'Lang', firstName: 'Lea', classFlair: 'h' },
  ], (value) => String(value || '').trim().replace(/\s+/g, ' '), buildStudentNameMatchKey, (value) => value || null, (a, b) => a.lastName.localeCompare(b.lastName), normalizeGradeClassFlair);
  assert.deepEqual(result, { added: 1, skipped: 2, classesAdded: 1 });
  const byId = new Map(app.courseDialogDraft.students.map((student) => [student.id, student]));
  assert.deepEqual(byId.get(4), { ...withoutClass, classFlair: 'c' });
  assert.equal(withoutClass.classFlair, '');
  assert.equal(byId.get(5), withClass);
  assert.equal(app.courseDialogDraft.students.length, 3);
  assert.deepEqual(app.courseDialogStudentAdjustments.get(byId.get(4)), { classFlair: ['Durch Import ergänzt: „c“'] });
  assert.equal(app.courseDialogStudentAdjustments.get(withClass), undefined);
  assert.ok(app.courseDialogDraft.students.filter((student) => !student.id).every((student) => !app.courseDialogStudentAdjustments.has(student)), 'new names are not marked as changed');
});

const tsvWord = (line, index, left, width, text, height = 20) => `5\t1\t1\t1\t${line}\t${index}\t${left}\t${line * 30}\t${width}\t${height}\t90\t${text}`;
const tsvTable = (rows) => rows.flatMap((words, line) => words.map(([left, width, text], index) => tsvWord(line + 1, index + 1, left, width, text))).join('\n');
const layoutRows = (rows, order) => parseOcrLayout(ocrLinesFromTsv(tsvTable(rows)), order)
  .map(({ lastName, firstName, classFlair, notes }) => ({ lastName, firstName, classFlair, notes }));

test('TSV words are grouped into lines in reading order and non-word rows are ignored', () => {
  const tsv = [
    '1\t1\t0\t0\t0\t0\t0\t0\t752\t180\t-1\t',
    '4\t1\t1\t1\t1\t0\t40\t72\t664\t56\t-1\t',
    '5\t1\t1\t1\t1\t2\t376\t72\t136\t56\t83.2\tMIA',
    '5\t1\t1\t1\t1\t1\t40\t72\t232\t56\t90.4\tMEIER',
    '5\t1\t1\t1\t2\t1\t40\t140\t200\t56\t91.0\tBAUER',
    '5\t1\t1\t1\t2\t2\t300\t140\t20\t56\t10.0\t ',
  ].join('\n');
  assert.deepEqual(ocrLinesFromTsv(tsv), [
    { words: [{ text: 'MEIER', left: 40, right: 272, height: 56, confidence: 90.4 }, { text: 'MIA', left: 376, right: 512, height: 56, confidence: 83.2 }] },
    { words: [{ text: 'BAUER', left: 40, right: 240, height: 56, confidence: 91 }] },
  ]);
  assert.deepEqual(ocrLinesFromTsv(''), []);
});

test('a class column in a printed table is recognized even where single cells were misread', () => {
  assert.deepEqual(layoutRows([
    [[10, 80, 'Nachname'], [200, 70, 'Vorname'], [400, 60, 'Klasse']],
    [[10, 70, 'Müster'], [200, 40, 'Demob'], [405, 30, '9a']],
    [[10, 60, 'Bauer'], [200, 40, 'Max'], [404, 30, 'sa']],
    [[10, 40, 'van'], [55, 35, 'der'], [95, 50, 'Meer'], [200, 50, 'Anna'], [255, 60, 'Maria'], [406, 28, '9b']],
    [[10, 60, 'Lang'], [200, 40, 'Lea'], [403, 32, '9x']],
    [[10, 60, 'Wolf'], [200, 40, 'Tom']],
    [[10, 60, 'Kern'], [200, 40, 'Ida'], [405, 30, '90']],
  ]), [
    { lastName: 'Nachname', firstName: 'Vorname', classFlair: '', notes: [] },
    { lastName: 'Müster', firstName: 'Demob', classFlair: 'a', notes: [] },
    { lastName: 'Bauer', firstName: 'Max', classFlair: 'a', notes: ['Angepasst: „sa“ → „a“'] },
    { lastName: 'van der Meer', firstName: 'Anna Maria', classFlair: 'b', notes: [] },
    { lastName: 'Lang', firstName: 'Lea', classFlair: '', notes: ['Angepasst: „9x“ → keine Klasse'] },
    { lastName: 'Wolf', firstName: 'Tom', classFlair: '', notes: [] },
    { lastName: 'Kern', firstName: 'Ida', classFlair: 'c', notes: ['Angepasst: „90“ → „c“'] },
  ]);
});

test('the class column may stand before or between the name columns', () => {
  assert.deepEqual(layoutRows([
    [[10, 30, '7a'], [100, 70, 'Müster'], [300, 40, 'Demob']],
    [[12, 28, 'Ta'], [100, 60, 'Bauer'], [300, 40, 'Max']],
    [[11, 30, '7b'], [100, 60, 'Lang'], [300, 40, 'Lea']],
  ]), [
    { lastName: 'Müster', firstName: 'Demob', classFlair: 'a', notes: [] },
    { lastName: 'Bauer', firstName: 'Max', classFlair: 'a', notes: ['Angepasst: „Ta“ → „a“'] },
    { lastName: 'Lang', firstName: 'Lea', classFlair: 'b', notes: [] },
  ]);
  assert.deepEqual(layoutRows([
    [[10, 40, 'Anna'], [200, 30, '9c'], [300, 60, 'Berg']],
    [[10, 40, 'Ben'], [202, 28, 'so'], [300, 60, 'Kurz']],
    [[10, 40, 'Ida'], [201, 30, '9a'], [300, 60, 'Hahn']],
  ], 'first-last'), [
    { firstName: 'Anna', lastName: 'Berg', classFlair: 'c', notes: [] },
    { firstName: 'Ben', lastName: 'Kurz', classFlair: 'c', notes: ['Angepasst: „so“ → „c“'] },
    { firstName: 'Ida', lastName: 'Hahn', classFlair: 'a', notes: [] },
  ]);
});

test('without a recognizable class column the layout falls back to the text rules', () => {
  const rows = [
    [[10, 70, 'Müster'], [200, 40, 'Demob'], [400, 30, '9a']],
    [[10, 60, 'Bauer'], [200, 40, 'Max'], [400, 30, '90']],
  ];
  assert.deepEqual(layoutRows([rows[0], [[10, 60, 'Bauer'], [200, 40, 'Max']]]), [
    { lastName: 'Müster', firstName: 'Demob', classFlair: 'a', notes: [] },
    { lastName: 'Bauer', firstName: 'Max', classFlair: '', notes: [] },
  ]);
  assert.deepEqual(layoutRows([[[10, 40, 'van'], [55, 35, 'der'], [95, 50, 'Meer'], [200, 40, 'Léa']]]), [
    { lastName: 'van der Meer', firstName: 'Léa', classFlair: '', notes: [] },
  ]);
  assert.equal(layoutRows(rows)[1].classFlair, 'c');
});

test('text-based parsing explains every change it makes to the recognized names', () => {
  const notes = (text) => parseOcrNames(text).map((row) => row.notes);
  assert.deepEqual(notes('Müster  Demob  9a\n1. Bauer, Max'), [[], []]);
  assert.deepEqual(notes('Müster  Demob  90'), [['Angepasst: „90“ → „c“']]);
  assert.deepEqual(notes('Müster  Demob  9o'), [['Angepasst: „9o“ → „c“']]);
  assert.deepEqual(notes('Müster  Demob  7h'), [['Angepasst: „7h“ → keine Klasse']]);
  assert.deepEqual(notes('7a  Müster  Demob  11b'), [['Angepasst: „7a“, „11b“ → keine Klasse (mehrere erkannt)']]);
  assert.deepEqual(notes('Müster  Demob  20'), [['Angepasst: „20“ → „c“']]);
  assert.deepEqual(notes('Müster  Demob  123'), [['Angepasst: „123“ entfernt']]);
});

test('one clearly read class anchors the column when other rows have short words right below it', () => {
  assert.deepEqual(layoutRows([
    [[10, 70, 'Müster'], [200, 40, 'Demob'], [404, 30, 'sa']],
    [[10, 60, 'Bauer'], [200, 40, 'Max'], [405, 30, '9a']],
    [[10, 60, 'Lang'], [200, 40, 'Lea'], [403, 32, 'Se']],
  ]), [
    { lastName: 'Müster', firstName: 'Demob', classFlair: 'a', notes: ['Angepasst: „sa“ → „a“'] },
    { lastName: 'Bauer', firstName: 'Max', classFlair: 'a', notes: [] },
    { lastName: 'Lang', firstName: 'Lea', classFlair: 'e', notes: ['Angepasst: „Se“ → „e“'] },
  ]);
  assert.deepEqual(layoutRows([
    [[10, 70, 'Müster'], [200, 40, 'Demob'], [404, 30, '9a']],
    [[10, 60, 'Bauer'], [200, 40, 'Max']],
    [[10, 60, 'Lang'], [200, 90, 'Leonie']],
  ]), [
    { lastName: 'Müster', firstName: 'Demob', classFlair: 'a', notes: [] },
    { lastName: 'Bauer', firstName: 'Max', classFlair: '', notes: [] },
    { lastName: 'Lang', firstName: 'Leonie', classFlair: '', notes: [] },
  ]);
});

test('uncertain symbols stay visible in the name and are flagged instead of being silently dropped', () => {
  const rows = parseOcrNames('L&  Anna\nNguy&n  Minh\nL€, Bao');
  assert.deepEqual(rows.map(({ lastName, firstName, notes }) => ({ lastName, firstName, notes })), [
    { lastName: 'L&', firstName: 'Anna', notes: ['„L&“ enthält ein unsicher erkanntes Zeichen („&“) – bitte prüfen'] },
    { lastName: 'Nguy&n', firstName: 'Minh', notes: ['„Nguy&n“ enthält ein unsicher erkanntes Zeichen („&“) – bitte prüfen'] },
    { lastName: 'L€', firstName: 'Bao', notes: ['„L€“ enthält ein unsicher erkanntes Zeichen („€“) – bitte prüfen'] },
  ]);
  assert.deepEqual(
    parseOcrNames('Müller,  Anna .\n• Bauer   Max\n|Lang:   Lea\nSt. Clair  Tom\nO’Neill  Max\nMüller-Schön  Anna').map((row) => row.notes),
    [[], [], [], [], [], []],
  );
});

test('Vietnamese names pass unflagged while German names with a misread tilde get a suggestion', () => {
  const rows = parseOcrNames('Fê  Demoa\nNguyễm  Democ\nTrầm  Bảotest\nVũ  Lan\nPhạm  Thị Hồng\nMũster  Demob\nPrõber  Dömtest\nWeiß  Gaẽlle');
  assert.deepEqual(rows.map((row) => row.notes), [
    [], [], [], [], [],
    ['„Mũster“ – Akzent prüfen (evtl. „Müster“)'],
    ['„Prõber“ – Akzent prüfen (evtl. „Pröber“)'],
    ['„Gaẽlle“ – Akzent prüfen (evtl. „Gaëlle“)'],
  ]);
  assert.deepEqual(importableOcrNames(rows).slice(0, 2), [
    { lastName: 'Fê', firstName: 'Demoa', classFlair: '' },
    { lastName: 'Nguyễm', firstName: 'Democ', classFlair: '' },
  ]);
  assert.equal(rows[5].lastName, 'Mũster');
});

test('a single word in capitals inside a normally written list is flagged as a possibly lost accent', () => {
  const rows = parseOcrNames('FE  Demoa\nMüster  Demob\nNguyễm  Democ\nTrầm  Bảotest');
  assert.deepEqual(rows.map((row) => row.notes), [
    ['„FE“ in Großbuchstaben erkannt – evtl. Akzent verloren, bitte prüfen'], [], [], [],
  ]);
  assert.equal(rows[0].lastName, 'FE');
  assert.deepEqual(parseOcrNames('MÜSTER  Demob\nBAUER  Max\nFE  Demoa').map((row) => row.notes), [[], [], []]);
  assert.deepEqual(parseOcrNames('Müller  T. J.\nBauer  Max').map((row) => row.notes), [[], []]);
  assert.deepEqual(layoutRows([
    [[10, 40, 'FE'], [200, 50, 'Demoa'], [405, 30, '9a']],
    [[10, 70, 'Müster'], [200, 40, 'Demob'], [404, 30, '9b']],
  ]).map((row) => row.notes), [['„FE“ in Großbuchstaben erkannt – evtl. Akzent verloren, bitte prüfen'], []]);
});

test('notes are attached to the field they concern so the dialog can mark that input', () => {
  const empty = { lastName: [], firstName: [], classFlair: [] };
  const [lastFirst] = parseOcrNames('Mũster  Demob  sa', 'last-first');
  assert.deepEqual(lastFirst.fieldNotes, {
    ...empty,
    lastName: ['„Mũster“ – Akzent prüfen (evtl. „Müster“)'],
  });
  const [firstLast] = parseOcrNames('Demob  Mũster', 'first-last');
  assert.deepEqual(firstLast.fieldNotes, { ...empty, lastName: ['„Mũster“ – Akzent prüfen (evtl. „Müster“)'] });
  const [withClass] = parseOcrNames('Müster  Demob  90\nBauer  Max  9c');
  assert.deepEqual(withClass.fieldNotes, { ...empty, classFlair: ['Angepasst: „90“ → „c“'] });
  const [removed] = parseOcrNames('Müster  Demob 123');
  assert.deepEqual(removed.fieldNotes, { ...empty, firstName: ['Angepasst: „123“ entfernt'] });
  const [uppercase] = parseOcrNames('Demoa  FE\nDemob  Müster\nDemoc  Nguyễm\nBảotest  Trầm', 'first-last');
  assert.deepEqual(uppercase.fieldNotes, { ...empty, lastName: ['„FE“ in Großbuchstaben erkannt – evtl. Akzent verloren, bitte prüfen'] });
  const [table] = parseOcrLayout(ocrLinesFromTsv(tsvTable([
    [[10, 60, 'Bauer'], [200, 40, 'Max'], [404, 30, 'sa']],
    [[10, 70, 'Müster'], [200, 40, 'Demob'], [405, 30, '9a']],
  ])));
  assert.deepEqual(table.fieldNotes, { ...empty, classFlair: ['Angepasst: „sa“ → „a“'] });
  for (const row of [lastFirst, firstLast, withClass, removed, uppercase, table]) {
    assert.deepEqual([...row.notes].sort(), Object.values(row.fieldNotes).flat().sort(), 'the flat note list mirrors the field notes');
  }
});

test('digits misread inside names become letters with a note instead of emptying the name', () => {
  const rows = parseOcrNames('Mü11er, Lea\nSchm1dt, T0m\n0tt, Eva\n8en, Max\n1brahim, Ali\nL3a, Anna\n5ara, Mia');
  assert.deepEqual(rows.map(({ lastName, firstName }) => [lastName, firstName]), [
    ['Müller', 'Lea'], ['Schmldt', 'Tom'], ['Ott', 'Eva'], ['Ben', 'Max'], ['Ibrahim', 'Ali'], ['L3a', 'Anna'], ['Sara', 'Mia'],
  ]);
  assert.deepEqual(rows[1].fieldNotes.lastName, ['Angepasst: „Schm1dt“ → „Schmldt“ – bitte prüfen']);
  assert.deepEqual(rows[1].fieldNotes.firstName, ['Angepasst: „T0m“ → „Tom“ – bitte prüfen']);
  assert.deepEqual(rows[5].fieldNotes.lastName, ['„L3a“ enthält eine Ziffer – bitte prüfen']);
  assert.equal(parseOcrNames('MÜ11ER  Tim\nBauer  Max')[0].lastName, 'MÜLLER');
  assert.ok(rows.every((row) => row.lastName && row.firstName));
});

test('a field left empty although the line had text is marked for review', () => {
  const [single] = parseOcrNames('Müller');
  assert.deepEqual(single.fieldNotes.firstName, ['Kein Vorname erkannt – bitte prüfen (erkannte Zeile: „Müller“)']);
  const [firstOnly] = parseOcrNames('Lea', 'first-last');
  assert.deepEqual(firstOnly.fieldNotes.lastName, ['Kein Nachname erkannt – bitte prüfen (erkannte Zeile: „Lea“)']);
  assert.deepEqual(parseOcrNames('7a')[0].notes, []);
});

test('short first names next to the class column stay names and a stray class still counts as class', () => {
  const word = (text, left, width) => ({ text, left, right: left + width, height: 20 });
  const rows = parseOcrLayout([
    { words: [word('Müller,', 10, 80), word('Lea', 100, 40), word('7a', 160, 25)] },
    { words: [word('Schmidt,', 10, 90), word('Tim', 110, 40), word('7b', 160, 25)] },
    { words: [word('Becker,', 10, 80), word('Ben', 150, 40), word('7c', 200, 25)] },
  ]);
  assert.deepEqual(rows.map(({ lastName, firstName, classFlair }) => [lastName, firstName, classFlair]), [
    ['Müller', 'Lea', 'a'], ['Schmidt', 'Tim', 'b'], ['Becker', 'Ben', 'c'],
  ]);
});

test('words the engine read with low confidence are marked on the field they ended up in', () => {
  const word = (text, left, width, confidence) => ({ text, left, right: left + width, height: 20, confidence });
  const withColumn = parseOcrLayout([
    { words: [word('Müller', 10, 70, 96), word('Lea', 200, 40, 41), word('9a', 405, 30, 95)] },
    { words: [word('Bauer', 10, 60, 52), word('Max', 200, 40, 93), word('9b', 404, 30, 33)] },
  ]);
  assert.deepEqual(withColumn.map((row) => row.fieldNotes), [
    { lastName: [], firstName: ['„Lea“ unsicher erkannt – bitte prüfen'], classFlair: [] },
    { lastName: ['„Bauer“ unsicher erkannt – bitte prüfen'], firstName: [], classFlair: ['„9b“ unsicher erkannt – bitte prüfen'] },
  ]);
  const withoutColumn = parseOcrLayout([
    { words: [word('Müller', 10, 70, 96), word('Lea', 200, 40, 60)] },
    { words: [word('T0m', 10, 60, 30), word('Bauer', 200, 40, 99)] },
  ], 'first-last');
  assert.deepEqual(withoutColumn.map((row) => row.notes), [
    ['„Lea“ unsicher erkannt – bitte prüfen'],
    ['Angepasst: „T0m“ → „Tom“ – bitte prüfen'],
  ]);
});
