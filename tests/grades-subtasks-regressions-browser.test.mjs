import assert from 'node:assert/strict';
import test from 'node:test';
import { openDomBrowser } from './helpers/dom-browser.mjs';

test('group view state is independent of grades and assessment, with visible invalid totals', { timeout: 60000 }, async (t) => {
  const evaluate = await openDomBrowser(t);
  const result = await evaluate(async () => {
    const { createSubtaskHarness } = await import('/tests/helpers/grades-subtask-harness.mjs');
    const h = await createSubtaskHarness();
    const { app, students, content } = h;
    const tasks = [{ id: 'main', subTasks: [{ id: 'a', maxBe: 5 }, { id: 'b', maxBe: 5 }] }];
    h.reset(tasks, { [students[0].id]: { testScores: { a: 5 } }, [students[1].id]: { testScores: { b: 5 } } });
    const averages = { rows: students.map((student) => h.summary(student.id).textContent),
      mean: content.querySelector('[data-grade-test-group-average]').textContent };
    const unchanged = app.commitGradeCellInput(h.input('a'));
    await h.click(content.querySelector('[data-grade-test-toggle-subtasks]'));
    const collapsed = content.querySelector('[data-grade-test-toggle-subtasks]').getAttribute('aria-expanded');
    const viewDirty = app.gradesEntryDraftDirty;
    await h.click(content.querySelector('[data-grade-test-toggle-subtasks]'));
    const reopened = content.querySelector('[data-grade-test-toggle-subtasks]').getAttribute('aria-expanded');
    app.openGradeTaskCompetenceDialog('b');
    await new Promise(requestAnimationFrame);
    const title = h.dialogTitle.textContent;
    await h.click(content.querySelector('[data-grade-test-toggle-subtasks]'));
    const nextAssessment = h.store.createGradeAssessment(h.courseId, {
      mode: 'test', title: 'Weitere Leistung', categoryId: h.categoryId, halfYear: 'h1', testTasks: tasks,
    });
    app.selectedGradesEntryAssessmentId = nextAssessment;
    app.gradesEntryDraft = null;
    h.render();
    const otherExpanded = content.querySelector('[data-grade-test-toggle-subtasks]').getAttribute('aria-expanded');
    h.reset([{ id: 'main', subTasks: [{ id: 'a', maxBe: 10 }, { id: 'b', maxBe: 5 }] }], {
      [students[0].id]: { testScores: { a: 8, b: 4 } },
    });
    const maxInput = [...content.querySelectorAll('[data-grade-test-task-field="maxBe"]')].find((node) => node.dataset.taskId === 'a');
    maxInput.value = '5';
    app.updateGradeTestTaskFromInput(maxInput);
    app.refreshVisibleGradeTestResultsForTaskInput(maxInput);
    const overflow = { value: h.summary().textContent, invalid: h.summary().getAttribute('aria-invalid'),
      styled: h.summary().classList.contains('is-invalid-score'),
      mean: content.querySelector('[data-grade-test-group-average]').textContent };
    app.commitGradeCellInput(h.input('a'));
    await h.click(content.querySelector('[data-grade-test-toggle-subtasks]'));
    overflow.expanded = content.querySelector('[data-grade-test-toggle-subtasks]').getAttribute('aria-expanded');
    overflow.validation = app.commitVisibleGradeInputs({ requireTestTaskValues: true });
    h.input('a').value = '4';
    app.commitGradeCellInput(h.input('a'));
    app.refreshGradeTestTaskGroupSummaries();
    const corrected = h.summary().textContent;
    return { averages, unchanged, collapsed, reopened, viewDirty, title, otherExpanded, overflow, corrected };
  });
  assert.deepEqual(result.averages, { rows: ['5', '5'], mean: '5' });
  assert.equal(result.unchanged, true);
  assert.equal(result.collapsed, 'false');
  assert.equal(result.reopened, 'true');
  assert.equal(result.viewDirty, false);
  assert.equal(result.title, 'Kompetenzen – Aufgabe 1b');
  assert.equal(result.otherExpanded, 'true');
  assert.deepEqual(result.overflow, { value: '?', invalid: 'true', styled: true, mean: '?', expanded: 'true', validation: false });
  assert.equal(result.corrected, '8');
});

test('joining parts preserves points and metadata, and deleting a final part explains the consequence', { timeout: 60000 }, async (t) => {
  const evaluate = await openDomBrowser(t);
  const result = await evaluate(async () => {
    const { createSubtaskHarness } = await import('/tests/helpers/grades-subtask-harness.mjs');
    const h = await createSubtaskHarness();
    const { app, students, content } = h;
    h.reset([{ id: 'main', subTasks: [
      { id: 'a', maxBe: 3, afb: 'I', competenceExpectationIds: ['k1'], customCompetenceText: 'Erwartung A', deficitDiagnosisFollowUp: true },
      { id: 'b', maxBe: 5.5, afb: 'II', competenceExpectationIds: ['k2'], customCompetenceText: 'Erwartung B' },
    ] }], {
      [students[0].id]: { testScores: { a: 2.5, b: 4 }, expectationHorizonComment: 'Nachbereitung' },
      [students[1].id]: { testScores: { a: 0 } },
    }, { name: 'Vorlage.docx', bytes: [1, 2], taskRowIds: ['a', 'b'] });
    app.showConfirmMessage = async () => false;
    await h.click(content.querySelector('[data-grade-test-merge-subtasks]'));
    const cancelled = app.gradesEntryDraft.testTasks[0].subTasks.length;
    app.showConfirmMessage = async () => true;
    await h.click(content.querySelector('[data-grade-test-merge-subtasks]'));
    const merged = structuredClone(app.gradesEntryDraft);
    h.store.updateGradeAssessment(h.assessmentId, merged);
    const { WorkspaceStore } = await import('/src/modules/workspace/store.js');
    const reopened = new WorkspaceStore();
    reopened.replaceGradeVaultState(JSON.parse(JSON.stringify(h.store.exportGradeVaultStateSnapshot())));
    const restoredTemplate = reopened.getGradeAssessment(h.assessmentId).expectationHorizonTemplateFile;
    h.reset([{ id: 'main', subTasks: [{ id: 'last', maxBe: 5 }] }], { [students[0].id]: { testScores: { last: 2 } } });
    let message;
    app.showConfirmMessage = async (value) => { message = value; return false; };
    await h.click(content.querySelector('[data-grade-test-remove-task][data-task-id="last"]'));
    const remains = app.gradesEntryDraft.testTasks.length;
    app.showConfirmMessage = async () => true;
    await h.click(content.querySelector('[data-grade-test-remove-task][data-task-id="last"]'));
    return { cancelled, task: merged.testTasks[0], entries: students.map((student) => merged.entries[student.id]),
      template: merged.expectationHorizonTemplateFile, restoredTemplate, message, remains,
      removed: app.gradesEntryDraft.testTasks.length };
  });
  assert.equal(result.cancelled, 2);
  assert.equal(result.task.subTasks, undefined);
  assert.equal(result.task.maxBe, 8.5);
  assert.equal(result.task.afb, '');
  assert.equal(result.task.deficitDiagnosisFollowUp, true);
  assert.deepEqual(result.task.competenceExpectationIds, ['k1', 'k2']);
  assert.equal(result.task.customCompetenceText, 'Erwartung A\nErwartung B');
  assert.deepEqual(result.entries.map((entry) => entry.testScores), [{ main: 6.5 }, { main: 0 }]);
  assert.equal(result.entries[0].expectationHorizonComment, 'Nachbereitung');
  assert.deepEqual(result.template.taskRowIds, ['main', 'main']);
  assert.deepEqual(result.restoredTemplate, result.template);
  assert.match(result.message, /Teilaufgabe 1a/);
  assert.match(result.message, /gesamte Hauptaufgabe mit ihren Bewertungen/);
  assert.equal(result.remains, 1);
  assert.equal(result.removed, 0);
});

test('DOCX task content follows stable IDs when splitting, removing and joining tasks', { timeout: 60000 }, async (t) => {
  const evaluate = await openDomBrowser(t);
  const result = await evaluate(async () => {
    const { createSubtaskHarness } = await import('/tests/helpers/grades-subtask-harness.mjs');
    const { prepareDocxTemplate, createDocxFromPreparedTemplate } = await import('/src/shared/docx-template.js');
    const h = await createSubtaskHarness();
    const { app } = h;
    const base = new Uint8Array(await (await fetch('/src/modules/grades/expectation-horizon-template.docx')).arrayBuffer());
    const tasks = [{ id: 'main', maxBe: 5 }, { id: 'single', maxBe: 5 }];
    const bytes = await createDocxFromPreparedTemplate(await prepareDocxTemplate(base), {}, {
      tableColumnReplacements: app.buildExpectationHorizonTaskTemplateColumnReplacements(tasks).concat([{
        header: 'Erwartete Prüfungsleistungen', values: ['Inhalt Aufgabe eins', 'Inhalt Aufgabe zwei'],
      }]),
    });
    const readTable = async (data) => {
      const entry = (await prepareDocxTemplate(data)).entries.find((item) => item.name === 'word/document.xml');
      const doc = new DOMParser().parseFromString(new TextDecoder().decode(entry.data), 'application/xml');
      const namespace = doc.documentElement.namespaceURI;
      const cells = [...doc.getElementsByTagNameNS(namespace, 'tbl')[0].children]
        .filter((node) => node.localName === 'tr').slice(1, -1)
        .map((row) => [...row.children].filter((node) => node.localName === 'tc'));
      return {
        rows: cells.map((row) => row.map((cell) => [...cell.getElementsByTagNameNS(namespace, 't')]
          .map((node) => node.textContent).join(''))),
        alignment: cells.map((row) => row.map((cell) => cell.getElementsByTagNameNS(namespace, 'jc')[0]
          ?.getAttributeNS(namespace, 'val') ?? null)),
      };
    };
    const generate = async () => {
      const draft = app.gradesEntryDraft;
      return readTable(await createDocxFromPreparedTemplate(await prepareDocxTemplate(draft.expectationHorizonTemplateFile.bytes), {}, {
        tableColumnReplacements: app.buildExpectationHorizonTaskTemplateColumnReplacements(draft.testTasks, draft.expectationHorizonTemplateFile),
      }));
    };
    h.reset(tasks, {}, { name: 'Vorlage.docx', bytes: [...bytes] });
    app.addGradeTestSubTask('main');
    app.addGradeTestSubTask('main');
    const { rows: split, alignment } = await generate();
    const child = app.gradesEntryDraft.testTasks[0].subTasks[1];
    child.maxBe = 3;
    app.removeGradeTestTask('single');
    const { rows: removed } = await generate();
    app.mergeGradeTestSubTasks('main');
    const { rows: joined } = await generate();
    const splitTemplate = await createDocxFromPreparedTemplate(await prepareDocxTemplate(base), {}, {
      tableColumnReplacements: app.buildExpectationHorizonTaskTemplateColumnReplacements([
        { id: 'main', subTasks: [{ id: 'main-part-1', maxBe: 3 }, { id: 'main-part-2', maxBe: 5 }] },
      ], {}).concat([{ header: 'Erwartete Prüfungsleistungen', values: ['Inhalt Teil eins', 'Inhalt Teil zwei'] }]),
    });
    const splitTasks = [{ id: 'main', subTasks: [{ id: 'main-part-1', maxBe: 3 }, { id: 'main-part-2', maxBe: 5 }] }];
    h.reset(splitTasks, {}, { name: 'Teilaufgaben.docx', bytes: [...splitTemplate], taskRowIds: ['main-part-1', 'main-part-2'] });
    app.mergeGradeTestSubTasks('main');
    const { rows: joinedContents } = await generate();
    h.reset(splitTasks, {}, { name: 'Teilaufgaben.docx', bytes: [...splitTemplate], taskRowIds: ['main-part-1', 'main-part-2'] });
    app.removeGradeTestTask('main-part-2');
    app.addGradeTestSubTask('main');
    const { rows: replacementPart } = await generate();
    h.reset(tasks);
    app.expectationHorizonTemplateFile = { name: 'Fremde Vorlage.docx', bytes: [...bytes], taskRowIds: ['unrelated'] };
    app.addGradeTestSubTask('main');
    const unrelatedTemplateIgnored = app.gradesEntryDraft.expectationHorizonTemplateFile === null;
    return { split, alignment, removed, joined, joinedContents, replacementPart, unrelatedTemplateIgnored };
  });
  assert.deepEqual(result.split.map((row) => [row[0], row[1]]), [
    ['(1a)', 'Inhalt Aufgabe eins'], ['(1b)', ''], ['(2)', 'Inhalt Aufgabe zwei'],
  ]);
  assert.deepEqual(result.alignment[1], ['center', null, 'center', 'center', 'center']);
  assert.deepEqual(result.removed.map((row) => [row[0], row[1]]), [['(1a)', 'Inhalt Aufgabe eins'], ['(1b)', '']]);
  assert.deepEqual(result.joined.map((row) => [row[0], row[1]]), [['(1)', 'Inhalt Aufgabe eins']]);
  assert.equal(result.joined[0][3], '8');
  assert.match(result.joinedContents[0][1], /Inhalt Teil eins.*Inhalt Teil zwei/);
  assert.equal(result.replacementPart[1][1], '');
  assert.equal(result.unrelatedTemplateIgnored, true);
});

test('LaTeX import refuses omitted main tasks and imports all content when extending the BE table', { timeout: 60000 }, async (t) => {
  const evaluate = await openDomBrowser(t);
  const result = await evaluate(async () => {
    const { createSubtaskHarness } = await import('/tests/helpers/grades-subtask-harness.mjs');
    const { prepareDocxTemplate } = await import('/src/shared/docx-template.js');
    const h = await createSubtaskHarness();
    const { app } = h;
    const bytes = new Uint8Array(await (await fetch('/src/modules/grades/expectation-horizon-template.docx')).arrayBuffer());
    h.reset([{ id: 'main', subTasks: [{ id: 'a', maxBe: 3 }, { id: 'b', maxBe: 2 }] }, { id: 'single', maxBe: 5 }], {},
      { name: 'Vorlage.docx', bytes: [...bytes] });
    const statuses = [];
    Object.assign(app, {
      setExpectationHorizonStatus: (message, type) => statuses.push({ message, type }),
      setExpectationHorizonFileName() {}, syncExpectationHorizonGenerateState() {},
      yieldToBrowser: async () => {}, getCurrentExpectationHorizonTemplateBytes: async () => bytes,
      showConfirmMessage: async () => false,
    });
    const file = new File([String.raw`\begin{Aufgabe}Inhalt eins\end{Aufgabe}
\begin{Aufgabe}Inhalt zwei\end{Aufgabe}
\begin{Aufgabe}Inhalt drei\end{Aufgabe}`], 'Aufgaben.tex', { type: 'text/plain' });
    const original = JSON.stringify(app.gradesEntryDraft);
    const refused = await app.addExpectationHorizonLatexFileToTemplate(file);
    const unchanged = original === JSON.stringify(app.gradesEntryDraft);
    const error = statuses.at(-1);
    app.showConfirmMessage = async () => true;
    const accepted = await app.addExpectationHorizonLatexFileToTemplate(file);
    const status = statuses.at(-1);
    const entry = (await prepareDocxTemplate(app.expectationHorizonTemplateFile.bytes)).entries.find((item) => item.name === 'word/document.xml');
    const doc = new DOMParser().parseFromString(new TextDecoder().decode(entry.data), 'application/xml');
    const rows = [...doc.getElementsByTagNameNS('*', 'tbl')[0].children].filter((node) => node.localName === 'tr')
      .slice(1, -1).map((row) => [...row.children].filter((node) => node.localName === 'tc')
        .map((cell) => [...cell.getElementsByTagNameNS('*', 't')].map((node) => node.textContent).join('')));
    return { refused, unchanged, error, accepted, status, rows, taskCount: app.gradesEntryDraft.testTasks.length };
  });
  assert.equal(result.refused, false);
  assert.equal(result.unchanged, true);
  assert.equal(result.error.type, 'error');
  assert.match(result.error.message, /zusätzliche Aufgaben/);
  assert.equal(result.accepted, true, result.status.message);
  assert.equal(result.status.type, 'success');
  assert.equal(result.taskCount, 3);
  assert.deepEqual(result.rows.map((row) => [row[0], row[1]]), [
    ['(1a)', 'Inhalt eins'], ['(1b)', ''], ['(2)', 'Inhalt zwei'], ['(3)', 'Inhalt drei'],
  ]);
});

test('LaTeX subtasks keep the BE table and the personalized EWH in sync', { timeout: 60000 }, async (t) => {
  const evaluate = await openDomBrowser(t);
  const result = await evaluate(async () => {
    const { createSubtaskHarness } = await import('/tests/helpers/grades-subtask-harness.mjs');
    const { readEwhDocx } = await import('/tests/helpers/ewh-docx.mjs');
    const { prepareDocxTemplate } = await import('/src/shared/docx-template.js');
    const h = await createSubtaskHarness();
    const { app, content, course, students } = h;
    const studentId = students[0].id;
    const base = new Uint8Array(await (await fetch('/src/modules/grades/expectation-horizon-template.docx')).arrayBuffer());
    const initialTasks = [{ id: 'plain' }, { id: 'split', maxBe: 10, afb: 'II' }, { id: 'extra', maxBe: 4 }];
    const initialEntries = { [studentId]: { testScores: { extra: 2 } } };
    const activeTemplate = { name: 'Vorlage.docx', bytes: base, taskRowIds: ['plain', 'split', 'extra'] };
    const statuses = [];
    const downloads = [];
    let updateTable = false;
    let failDocx = false;
    Object.assign(app, {
      showConfirmMessage: async () => updateTable,
      setExpectationHorizonStatus: (message, type) => statuses.push({ message, type }),
      setExpectationHorizonFileName() {},
      syncExpectationHorizonGenerateState() {},
      yieldToBrowser: async () => {},
      getCurrentExpectationHorizonTemplateBytes: async () => failDocx ? new Uint8Array([0]) : app.expectationHorizonTemplateFile.bytes,
      getExpectationHorizonCourseContext: () => ({ ready: true, course, students, values: app.gradesEntryDraft }),
      expectationHorizonIncludePercentile: false,
      expectationHorizonIncludePercentBoundaries: false,
      downloadBytes: (bytes) => downloads.push(bytes),
    });
    const file = new File([[
      '\\begin{Aufgabe}[BE: 4]Einfache Aufgabe\\end{Aufgabe}',
      '\\begin{Aufgabe}[BE: 10]Gemeinsamer Kontext',
      '\\begin{tasks}(2)',
      '\\task Teil A % \\task Kommentar',
      '\\task Teil B',
      '\\task Teil C',
      '\\end{tasks}Gemeinsamer Schluss',
      '\\end{Aufgabe}',
    ].join('\n')], 'Aufgaben.tex');
    const attempt = async () => {
      const before = JSON.stringify(app.gradesEntryDraft);
      const template = app.expectationHorizonTemplateFile;
      const accepted = await app.addExpectationHorizonLatexFileToTemplate(file);
      return {
        accepted,
        unchanged: before === JSON.stringify(app.gradesEntryDraft) && template === app.expectationHorizonTemplateFile,
        status: statuses.at(-1),
      };
    };
    h.reset(initialTasks, initialEntries, activeTemplate);
    const needsStructure = await attempt();
    updateTable = true;
    h.reset(initialTasks, { [studentId]: { testScores: { split: 0 } } }, activeTemplate);
    const hasScores = await attempt();
    h.reset(initialTasks, initialEntries, activeTemplate);
    failDocx = true;
    const invalidDocx = await attempt();
    failDocx = false;
    const imported = await attempt();
    if (!imported.accepted) throw new Error(imported.status.message);

    const { testTasks } = app.gradesEntryDraft;
    const partIds = testTasks[1].subTasks.map((task) => task.id);
    const maxInput = (id) => [...content.querySelectorAll('input[data-grade-test-task-field="maxBe"]')]
      .find((input) => input.dataset.taskId === id);
    const blankInputs = partIds.map((id) => maxInput(id).value);
    const maxValues = testTasks[1].subTasks.map((task) => task.maxBe);
    const templateDownload = await app.buildCurrentExpectationHorizonDialogTemplateDownload();
    const template = await readEwhDocx(templateDownload.bytes);
    const prepared = await prepareDocxTemplate(templateDownload.bytes);
    const documentXml = prepared.entries.find((entry) => entry.name === 'word/document.xml');
    const doc = new DOMParser().parseFromString(new TextDecoder().decode(documentXml.data), 'application/xml');
    const namespace = doc.documentElement.namespaceURI;
    const table = doc.getElementsByTagNameNS(namespace, 'tbl')[0];
    const cRow = [...table.getElementsByTagNameNS(namespace, 'tr')].find((row) => row.textContent.startsWith('(2c)'));
    const cAlignment = [...cRow.getElementsByTagNameNS(namespace, 'tc')].map((cell) => (
      cell.getElementsByTagNameNS(namespace, 'jc')[0]?.getAttributeNS(namespace, 'val') ?? null
    ));

    partIds.forEach((id, index) => {
      maxInput(id).value = String([2, 3, 5][index]);
      h.input(id).value = String([1, 2, 4][index]);
    });
    h.input('plain').value = '3';
    const scoresCommitted = app.commitVisibleGradeInputs({ requireTestTaskValues: true });
    const scoresBeforeReimport = app.gradesEntryDraft.entries[studentId].testScores;
    const reimport = await attempt();
    updateTable = false;
    const ewhOnly = await attempt();
    const finalTasks = app.gradesEntryDraft.testTasks;
    const finalScores = app.gradesEntryDraft.entries[studentId].testScores;
    await app.generateExpectationHorizons();
    if (!downloads.length) throw new Error(statuses.at(-1).message);
    const archive = await prepareDocxTemplate(downloads[0]);
    const personalized = await readEwhDocx(archive.entries.find((entry) => entry.name.endsWith('.docx')).data);
    return {
      needsStructure, hasScores, invalidDocx, imported, blankInputs, maxValues, cAlignment,
      templateRows: template.rows, personalizedRows: personalized.rows, scoresCommitted, reimport, ewhOnly,
      stableIds: finalTasks[1].subTasks.every((part, index) => part.id === partIds[index]),
      finalScores, scoresBeforeReimport,
    };
  });
  assert.equal(result.needsStructure.accepted, false);
  assert.equal(result.hasScores.accepted, false);
  assert.equal(result.invalidDocx.accepted, false);
  assert.ok(result.needsStructure.unchanged && result.hasScores.unchanged && result.invalidDocx.unchanged);
  assert.match(result.needsStructure.status.message, /Aufgabe 2.*BE-Tabelle ergänzen/);
  assert.match(result.hasScores.status.message, /Aufgabe 2.*BE2 als Gesamtwert/);
  assert.match(result.imported.status.message, /3 Teilaufgaben/);
  assert.deepEqual(result.blankInputs, ['', '', '']);
  assert.deepEqual(result.maxValues, [null, null, null]);
  assert.deepEqual(result.cAlignment, ['center', null, 'center', 'center', 'center']);
  assert.deepEqual(result.templateRows.slice(1, -1), [
    ['(1)', 'Einfache Aufgabe', '', '4', ''],
    ['(2)', 'Gemeinsamer Kontext', '', '', ''],
    ['(2a)', 'Teil A', 'II', '', ''],
    ['(2b)', 'Teil B', '', '', ''],
    ['(2c)', 'Teil CGemeinsamer Schluss', '', '', ''],
    ['(3)', '', '', '4', ''],
  ]);
  assert.ok(result.scoresCommitted && result.reimport.accepted && result.ewhOnly.accepted && result.stableIds);
  assert.deepEqual(result.finalScores, result.scoresBeforeReimport);
  assert.equal(result.personalizedRows[2][1], 'Gemeinsamer Kontext');
  assert.deepEqual(result.personalizedRows.slice(1, -1).map((row) => [row[0], row[3], row[4]]), [
    ['(1)', '4', '3'], ['(2)', '10', '7'], ['(2a)', '2', '1'], ['(2b)', '3', '2'], ['(2c)', '5', '4'], ['(3)', '4', '2'],
  ]);
  assert.deepEqual(result.personalizedRows.at(-1).slice(3), ['18', '12']);
});

test('LaTeX BE distributions fill subtask maxima and reach the EWH', { timeout: 60000 }, async (t) => {
  const evaluate = await openDomBrowser(t);
  const result = await evaluate(async () => {
    const { createSubtaskHarness } = await import('/tests/helpers/grades-subtask-harness.mjs');
    const { readEwhDocx } = await import('/tests/helpers/ewh-docx.mjs');
    const { prepareDocxTemplate } = await import('/src/shared/docx-template.js');
    const { app, reset, content, course, students, input } = await createSubtaskHarness();
    const base = new Uint8Array(await (await fetch('/src/modules/grades/expectation-horizon-template.docx')).arrayBuffer());
    const originalTemplate = { name: 'Vorlage.docx', bytes: base };
    const statuses = [];
    const downloads = [];
    let updateTable = true;
    Object.assign(app, {
      showConfirmMessage: async () => updateTable,
      setExpectationHorizonStatus: (message, type) => statuses.push({ message, type }),
      setExpectationHorizonFileName() {},
      syncExpectationHorizonGenerateState() {},
      yieldToBrowser: async () => {},
      getCurrentExpectationHorizonTemplateBytes: async () => app.expectationHorizonTemplateFile.bytes,
      getExpectationHorizonCourseContext: () => ({ ready: true, course, students, values: app.gradesEntryDraft }),
      expectationHorizonIncludePercentile: false,
      expectationHorizonIncludePercentBoundaries: false,
      downloadBytes: (bytes) => downloads.push(bytes),
    });
    const importDistribution = async (distribution, taskCount, introduction = '') => {
      const source = [
        '\\begin{Aufgabe}[BE: ' + distribution + ']',
        introduction,
        '\\begin{tasks}',
        ...Array.from({ length: taskCount }, (_, index) => '\\task Teil ' + (index + 1)),
        '\\end{tasks}',
        '\\end{Aufgabe}',
      ].join('\n');
      const draftBefore = JSON.stringify(app.gradesEntryDraft);
      const templateBefore = app.expectationHorizonTemplateFile;
      const accepted = await app.addExpectationHorizonLatexFileToTemplate(new File([source], 'Aufgaben.tex'));
      return {
        accepted,
        status: statuses.at(-1),
        unchanged: draftBefore === JSON.stringify(app.gradesEntryDraft) && templateBefore === app.expectationHorizonTemplateFile,
      };
    };
    const getParts = () => app.gradesEntryDraft.testTasks[0].subTasks;
    const readTemplate = async () => readEwhDocx((await app.buildCurrentExpectationHorizonDialogTemplateDownload()).bytes);
    const displayedMaxima = () => [...content.querySelectorAll('input[data-grade-test-task-field="maxBe"]')].map((node) => node.value);

    reset([{ id: 'group' }], {}, originalTemplate);
    const fullImport = await importDistribution('2+2+2+2+3+3+3+3+4+4+4=32', 11);
    if (!fullImport.accepted) throw new Error(fullImport.status.message);
    const fullMaxima = displayedMaxima();
    const fullTemplate = await readTemplate();
    input(getParts()[0].id).value = '2';
    await app.generateExpectationHorizons();
    if (!downloads.length) throw new Error(statuses.at(-1).message);
    const archive = await prepareDocxTemplate(downloads[0]);
    const personalized = await readEwhDocx(archive.entries.find((entry) => entry.name.endsWith('.docx')).data);

    const studentId = students[0].id;
    const entries = { [studentId]: { testScores: { a: 2, b: 2 } } };
    reset([{ id: 'group', subTasks: [{ id: 'a', maxBe: 3 }, { id: 'b' }] }], entries, originalTemplate);
    updateTable = false;
    const ewhOnly = await importDistribution('0.5 +\n 2,5', 2);
    const ewhOnlyMaxima = getParts().map((part) => part.maxBe);
    const ewhOnlyTemplate = await readTemplate();
    updateTable = true;
    const halfImport = await importDistribution('0.5 +\n 2,5', 2);
    const halfMaxima = displayedMaxima();
    const halfTemplate = await readTemplate();
    const reimport = await importDistribution('0.5 +\n 2,5', 2);
    const preservedScores = app.gradesEntryDraft.entries[studentId].testScores;
    const stableIds = getParts().map((part) => part.id);

    reset([{ id: 'group', subTasks: [{ id: 'a' }, { id: 'b' }] }], entries, originalTemplate);
    const wrongTotal = await importDistribution('2+3=6', 2);
    const wrongCount = await importDistribution('2+3+4=9', 2);
    const malformed = await importDistribution('2+=2', 2);
    const exceedsMaximum = await importDistribution('1+3=4', 2);

    reset([{ id: 'group' }], {}, originalTemplate);
    const firstImport = await importDistribution('2+2=4', 2, 'Werte die Messungen aus.');
    if (!firstImport.accepted) throw new Error(firstImport.status.message);
    const [first, second] = getParts();
    const summaryTemplate = await readTemplate();
    const exportDocument = async () => {
      const previousDownloads = downloads.length;
      await app.generateExpectationHorizons();
      if (downloads.length === previousDownloads) throw new Error(statuses.at(-1).message);
      const archive = await prepareDocxTemplate(downloads.at(-1));
      return readEwhDocx(archive.entries.find((entry) => entry.name.endsWith('.docx')).data);
    };
    input(first.id).value = '1';
    const { rows: partialRows } = await exportDocument();
    input(second.id).value = '2';
    app.commitVisibleGradeInputs({ requireTestTaskValues: true });
    const repeatedImport = await importDistribution('2+2=4', 2, 'Werte die Messungen aus.');
    if (!repeatedImport.accepted) throw new Error(repeatedImport.status.message);
    app.loadTemporaryExpectationHorizonTemplateFile({ draft: app.gradesEntryDraft });
    const completeDocument = await exportDocument();
    const withoutIntroduction = await importDistribution('2+2=4', 2);
    if (!withoutIntroduction.accepted) throw new Error(withoutIntroduction.status.message);
    const rowsWithoutIntroduction = (await readTemplate()).rows;
    const restoredIntroduction = await importDistribution('2+2=4', 2, 'Werte die Messungen aus.');
    if (!restoredIntroduction.accepted) throw new Error(restoredIntroduction.status.message);
    if (!app.mergeGradeTestSubTasks('group')) throw new Error('Teilaufgaben konnten nicht zusammengeführt werden');
    const mergedTemplate = await readTemplate();
    return {
      fullMaxima, fullTemplate, personalized, ewhOnly, ewhOnlyMaxima, ewhOnlyTemplate,
      halfImport, halfMaxima, halfTemplate, reimport, preservedScores, stableIds,
      wrongTotal, wrongCount, malformed, exceedsMaximum, summaryTemplate, partialRows, completeDocument, rowsWithoutIntroduction,
      mergedTemplate,
    };
  });
  const expectedMaxima = ['2', '2', '2', '2', '3', '3', '3', '3', '4', '4', '4'];
  assert.deepEqual(result.fullMaxima, expectedMaxima);
  assert.deepEqual(result.fullTemplate.rows.slice(1, -1).map((row) => [row[0], row[3]]), expectedMaxima.map((maxBe, index) => [
    '(1' + 'abcdefghijk'[index] + ')', maxBe,
  ]));
  assert.deepEqual(result.personalized.rows.at(-1).slice(3), ['32', '2']);
  assert.equal(result.ewhOnly.accepted, true);
  assert.deepEqual(result.ewhOnlyMaxima, [3, null]);
  assert.deepEqual(result.ewhOnlyTemplate.rows.slice(1, -1).map((row) => row[3]), ['3', '']);
  assert.equal(result.halfImport.accepted, true);
  assert.match(result.halfImport.status.message, /1 BE1-Wert übernommen/);
  assert.deepEqual(result.halfMaxima, ['3', '2,5']);
  assert.deepEqual(result.halfTemplate.rows.slice(1, -1).map((row) => row[3]), ['3', '2,5']);
  assert.equal(result.reimport.accepted, true);
  assert.match(result.reimport.status.message, /keine Ergänzung nötig/);
  assert.deepEqual(result.stableIds, ['a', 'b']);
  assert.deepEqual(result.preservedScores, { a: 2, b: 2 });
  assert.deepEqual(result.summaryTemplate.rows.slice(1, -1), [
    ['(1)', 'Werte die Messungen aus.', '', '4', ''],
    ['(1a)', 'Teil 1', '', '2', ''],
    ['(1b)', 'Teil 2', '', '2', ''],
  ]);
  assert.deepEqual(result.partialRows[1], ['(1)', 'Werte die Messungen aus.', '', '4', '1 …']);
  assert.deepEqual(result.completeDocument.rows.slice(1, -1), [
    ['(1)', 'Werte die Messungen aus.', '', '4', '3'],
    ['(1a)', 'Teil 1', '', '2', '1'],
    ['(1b)', 'Teil 2', '', '2', '2'],
  ]);
  assert.deepEqual(result.completeDocument.rows.at(-1).slice(3), ['4', '3']);
  for (const document of [result.summaryTemplate, result.completeDocument]) {
    assert.deepEqual(document.rowLayouts.slice(1, -1).map(({ fills }) => fills), [
      Array(5).fill('D9D9D9'), Array(5).fill(null), Array(5).fill(null),
    ]);
  }
  assert.deepEqual(result.rowsWithoutIntroduction.slice(1, -1).map((row) => row[0]), ['(1a)', '(1b)']);
  assert.deepEqual(result.mergedTemplate.rowLayouts[1].fills, Array(5).fill(null));
  for (const [failure, message] of [
    [result.wrongTotal, /Aufgabe 1 ergeben 5 BE.*6 BE/],
    [result.wrongCount, /Aufgabe 1.*Summanden \(3\).*Teilaufgaben \(2\)/],
    [result.malformed, /Aufgabe 1 ist ungültig/],
    [result.exceedsMaximum, /Teilaufgabe 1a.*2 BE2.*1 BE1/],
  ]) {
    assert.equal(failure.accepted, false);
    assert.equal(failure.unchanged, true);
    assert.match(failure.status.message, message);
  }
});

test('main task follow-up and competences apply to all parts and lock the part buttons', { timeout: 60000 }, async (t) => {
  const evaluate = await openDomBrowser(t);
  const result = await evaluate(async () => {
    const { createSubtaskHarness } = await import('/tests/helpers/grades-subtask-harness.mjs');
    const h = await createSubtaskHarness();
    await new Promise((resolve, reject) => {
      const style = document.createElement('link');
      style.rel = 'stylesheet';
      style.href = '/src/modules/grades/app.css';
      style.onload = resolve;
      style.onerror = reject;
      document.head.append(style);
    });
    const { app, content } = h;
    h.reset([{ id: 'main', subTasks: [
      { id: 'a', maxBe: 3, deficitDiagnosisFollowUp: true, competenceExpectationIds: ['k1'], customCompetenceText: 'Erwartung A' },
      { id: 'b', maxBe: 5 },
    ] }]);
    const group = () => content.querySelector('th[data-grade-test-group]');
    const groupButton = (field) => group().querySelector(`.grade-test-group-actions [data-grade-test-${field}]`);
    const partButton = (taskId, field) => content.querySelector(`th[data-grade-test-task-column="${taskId}"] [data-grade-test-${field}]`);
    const parts = (field, read) => ['a', 'b'].map((taskId) => read(partButton(taskId, field)));
    const state = () => ({
      groupFollowUp: groupButton('deficit-followup').getAttribute('aria-pressed'),
      groupCompetence: groupButton('competence').classList.contains('has-competences'),
      followUpDisabled: parts('deficit-followup', (node) => node.disabled),
      followUpActive: parts('deficit-followup', (node) => node.classList.contains('is-active')),
      competenceDisabled: parts('competence', (node) => node.disabled),
      competenceActive: parts('competence', (node) => node.classList.contains('has-competences')),
    });
    const layout = () => {
      const cell = group().getBoundingClientRect();
      const buttons = [...group().querySelector('.grade-test-group-actions').children];
      const rects = buttons.map((node) => node.getBoundingClientRect());
      return {
        order: buttons.map((node) => node.dataset.gradeTestDeficitFollowup ? 'followup' : node.dataset.gradeTestCompetence ? 'competence'
          : node.dataset.gradeTestToggleSubtasks ? 'toggle' : 'delete'),
        withinCell: rects.every((rect) => rect.left >= cell.left && rect.right <= cell.right),
        noOverlap: rects.every((rect, index) => !index || rect.left >= rects[index - 1].right),
      };
    };
    const raw = () => app.gradesEntryDraft.testTasks[0];
    const initial = state();
    const initialLayout = layout();
    await h.click(groupButton('deficit-followup'));
    const afterFollowUp = state();
    const lockedTooltip = partButton('b', 'deficit-followup').title;
    const partFollowUpBlocked = !app.toggleGradeTestTaskDeficitFollowUp('b');
    const rawFollowUp = raw().subTasks.map((task) => task.deficitDiagnosisFollowUp);
    app.openGradeTaskCompetenceDialog(groupButton('competence').dataset.taskId);
    const dialogTitle = h.dialogTitle.textContent;
    app.updateGradeTestTaskCompetenceAssignment('main', { competenceExpectationIds: ['k2'], customCompetenceText: 'Gesamt' });
    h.render();
    const afterCompetence = state();
    const effectivePart = app.getGradeTaskCompetenceDialogTask('b');
    const partCompetenceBlocked = !app.updateGradeTestTaskCompetenceAssignment('a', { competenceExpectationIds: ['k3'] });
    const rawCompetence = raw().subTasks.map((task) => [task.competenceExpectationIds, task.customCompetenceText]);
    await h.click(groupButton('deficit-followup'));
    app.updateGradeTestTaskCompetenceAssignment('main', { competenceExpectationIds: [], customCompetenceText: '' });
    h.render();
    const cleared = state();
    await h.click(groupButton('deficit-followup'));
    await h.click(content.querySelector('[data-grade-test-merge-subtasks]'));
    const merged = raw();
    return { initial, initialLayout, afterFollowUp, lockedTooltip, partFollowUpBlocked, rawFollowUp, dialogTitle,
      afterCompetence, effectivePart, partCompetenceBlocked, rawCompetence, cleared,
      merged: [Boolean(merged.subTasks), merged.deficitDiagnosisFollowUp, merged.competenceExpectationIds] };
  });
  assert.deepEqual(result.initialLayout, { order: ['followup', 'competence', 'toggle', 'delete'], withinCell: true, noOverlap: true });
  const initial = { groupFollowUp: 'false', groupCompetence: false, followUpDisabled: [false, false], followUpActive: [true, false],
    competenceDisabled: [false, false], competenceActive: [true, false] };
  assert.deepEqual(result.initial, initial);
  assert.deepEqual(result.afterFollowUp, { ...initial, groupFollowUp: 'true', followUpDisabled: [true, true], followUpActive: [true, true] });
  assert.equal(result.lockedTooltip, 'Wird von Aufgabe 1 vorgegeben');
  assert.equal(result.partFollowUpBlocked, true);
  assert.deepEqual(result.rawFollowUp, [true, false]);
  assert.equal(result.dialogTitle, 'Kompetenzen – Aufgabe 1');
  assert.deepEqual(result.afterCompetence, { groupFollowUp: 'true', groupCompetence: true, followUpDisabled: [true, true],
    followUpActive: [true, true], competenceDisabled: [true, true], competenceActive: [true, true] });
  assert.deepEqual([result.effectivePart.competenceExpectationIds, result.effectivePart.customCompetenceText], [['k2'], 'Gesamt']);
  assert.equal(result.partCompetenceBlocked, true);
  assert.deepEqual(result.rawCompetence, [[['k1'], 'Erwartung A'], [[], '']]);
  assert.deepEqual(result.cleared, initial);
  assert.deepEqual(result.merged, [false, true, ['k1']]);
});
