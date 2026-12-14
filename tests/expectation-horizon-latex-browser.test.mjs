import assert from 'node:assert/strict';
import test from 'node:test';
import { openDomBrowser } from './helpers/dom-browser.mjs';

test('LaTeX ergänzt fehlende formale Daten bei beiden Importoptionen', { timeout: 60000 }, async (t) => {
  const evaluate = await openDomBrowser(t);
  const result = await evaluate(async () => {
    const { createSubtaskHarness } = await import('/tests/helpers/grades-subtask-harness.mjs');
    const { createDocxFromPreparedTemplate, prepareDocxTemplate } = await import('/src/shared/docx-template.js');
    const h = await createSubtaskHarness();
    const { app, store, content, course, students, reset, assessmentId } = h;
    const html = await (await fetch('/src/modules/grades/app.html')).text();
    const page = new DOMParser().parseFromString(html, 'text/html');
    const dialog = document.importNode(page.getElementById('expectation-horizon-dialog'), true);
    document.body.append(dialog);
    for (const element of [dialog, ...dialog.querySelectorAll('[id]')]) {
      app.refs[element.id.replace(/-([a-z])/g, (_, letter) => letter.toUpperCase())] = element;
    }
    const templateBytes = new Uint8Array(await (
      await fetch('/src/modules/grades/expectation-horizon-template.docx')
    ).arrayBuffer());
    let updateTable = false;
    let confirmation = '';
    const context = () => ({
      course, students, values: app.readGradesEntryEditorValues(), draft: app.gradesEntryDraft,
      assessment: store.getGradeAssessment(assessmentId),
    });
    app.refs.gradesEntryPanel = document.createElement('div');
    Object.defineProperty(app, 'activeSchoolYear', { value: store.getActiveSchoolYear() });
    const render = () => app.renderGradesEntryView(course, students, []);
    Object.assign(app, {
      renderGradesView: render,
      canAccessGradeVault: () => true,
      courseAllowsGrades: () => true,
      hideGradePrivacyOverlay() {},
      bindGradesEntryTableScrollSync() {},
      getExpectationHorizonCourseContext: context,
      ensureStoredExpectationHorizonTemplateLoaded: async () => {},
      getCurrentExpectationHorizonDialogTemplateLabel: () => 'EWH.docx',
      getCurrentExpectationHorizonTemplateBytes: async () => templateBytes,
      getCurrentExpectationHorizonTemplateName: () => 'EWH.docx',
      showConfirmMessage: async (message) => {
        confirmation = message;
        return updateTable;
      },
      yieldToBrowser: async () => {},
    });
    app.bindExpectationHorizonDialogEvents();
    const toggle = app.refs.expectationHorizonLatexFormalDataToggle;
    const percentile = app.refs.expectationHorizonPercentileToggle;
    const header = String.raw`\Klausurkopf{9-1 (NT)}{Beispielfach}{Beispielthema}{}{45}`;
    const firstTask = String.raw`\begin{Aufgabe}Erste Aufgabe\end{Aufgabe}`;
    const secondTask = String.raw`\begin{Aufgabe}Zweite Aufgabe\end{Aufgabe}`;
    const importFile = (...parts) => app.addExpectationHorizonLatexFileToTemplate(new File([parts.join('\n')], 'Aufgaben.tex'));
    const input = (field) => content.querySelector(`[data-grades-entry-${field}]`);
    const values = () => [
      input('number').value, input('topic').value, input('exam-duration').value, input('makeup-assessment').checked,
    ];
    const counts = () => app.gradesEntryDraft.testTasks.length;
    const resetAssessment = () => {
      store.setGradeTestEntry(students[0].id, assessmentId, { main: 2 });
      reset([{ id: 'main', maxBe: 5 }], { [students[0].id]: { testScores: { main: 2 } } });
      app.gradesEntryDraft.yearLevel = 9;
      render();
    };

    resetAssessment();
    await app.openExpectationHorizonDialog();
    const defaultOn = toggle.getAttribute('aria-checked');
    const accessibleName = toggle.textContent.trim();
    const imported = await importFile(header, firstTask);
    if (!imported) throw new Error(app.refs.expectationHorizonStatus.textContent);
    const ewhOnly = { imported, fields: values(), taskCount: counts(), confirmation };
    const defaultPercentile = percentile.getAttribute('aria-checked');
    const [record] = await app.buildExpectationHorizonStudentRecords(context(), {
      includePercentile: false,
      includePercentBoundaries: false,
    });
    if (!record) throw new Error('Für den Test wurde kein Erwartungshorizont erzeugt.');
    const prepared = await prepareDocxTemplate(app.expectationHorizonTemplateFile.bytes);
    const docx = await createDocxFromPreparedTemplate(prepared, record.replacements, {
      tableColumnReplacements: record.tableColumnReplacements,
    });
    const headerEntry = (await prepareDocxTemplate(docx)).entries.find(({ name }) => name === 'word/header2.xml');
    const headerXml = new TextDecoder().decode(headerEntry.data);

    resetAssessment();
    app.gradesEntryDraft.assessmentNumber = 7;
    render();
    await app.openExpectationHorizonDialog();
    percentile.click();
    percentile.click();
    updateTable = true;
    app.yieldToBrowser = async () => {
      input('topic').value = 'Eigene Eingabe';
      input('exam-duration').value = '75';
    };
    const updated = await importFile(header, firstTask, secondTask);
    const withTable = {
      imported: updated, fields: values(), taskCount: counts(), percentile: percentile.getAttribute('aria-checked'),
    };
    app.yieldToBrowser = async () => {};

    resetAssessment();
    updateTable = false;
    toggle.click();
    const switchOff = toggle.getAttribute('aria-checked');
    const importedWithSwitchOff = await importFile(header, firstTask);
    const switchedOff = { imported: importedWithSwitchOff, fields: values(), confirmation };
    resetAssessment();
    await app.openExpectationHorizonDialog();
    const reopenedOn = toggle.getAttribute('aria-checked');
    app.selectExpectationHorizonLatexItems = async () => false;
    const aborted = await importFile(header, firstTask);
    const cancelled = { imported: aborted, fields: values(), hasTemplate: Boolean(app.expectationHorizonTemplateFile) };
    return { defaultOn, accessibleName, defaultPercentile, headerXml, ewhOnly, withTable, switchOff, switchedOff, reopenedOn, cancelled };
  });
  assert.equal(result.defaultOn, 'true');
  assert.equal(result.accessibleName, 'Formale Daten aus LaTeX übernehmen');
  assert.equal(result.defaultPercentile, 'false');
  assert.match(result.headerXml, /Schriftliche Arbeit 9-1-1 \(NT\)/);
  assert.match(result.headerXml, /Beispielthema/);
  assert.equal(result.ewhOnly.imported, true);
  assert.deepEqual(result.ewhOnly.fields, ['1', 'Beispielthema', '45', true]);
  assert.equal(result.ewhOnly.taskCount, 1);
  assert.match(result.ewhOnly.confirmation, /Bei beiden Optionen/);
  assert.deepEqual(result.withTable, {
    imported: true, fields: ['7', 'Eigene Eingabe', '75', true], taskCount: 2, percentile: 'true',
  });
  assert.equal(result.switchOff, 'false');
  assert.equal(result.switchedOff.imported, true);
  assert.deepEqual(result.switchedOff.fields, ['', '', '', false]);
  assert.doesNotMatch(result.switchedOff.confirmation, /Klausurkopf/);
  assert.equal(result.reopenedOn, 'true');
  assert.deepEqual(result.cancelled, { imported: false, fields: ['', '', '', false], hasTemplate: false });
});

async function importLatexIntoTemplate({ latex, includeSolutions }) {
  const { GradesApp } = await import('/src/modules/grades/app.js?dom-test');
  const { prepareDocxTemplate } = await import('/src/shared/docx-template.js');
  const namespace = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';
  const mathNamespace = 'http://schemas.openxmlformats.org/officeDocument/2006/math';
  const children = (element, name) => [...element.children].filter((child) => child.localName === name);
  const templateBytes = new Uint8Array(await (
    await fetch('/src/modules/grades/expectation-horizon-template.docx')
  ).arrayBuffer());
  const values = {
    testTasks: [{ id: 't1', subTasks: [{ id: 'a', maxBe: 2 }, { id: 'b', maxBe: 2 }] }],
  };
  const previousDraft = JSON.stringify(values);
  const previousTemplate = { name: 'EWH.docx', bytes: templateBytes };
  const statuses = [];
  const app = Object.create(GradesApp.prototype);
  Object.assign(app, {
    expectationHorizonIncludeLatexSolutions: includeSolutions,
    expectationHorizonTemplateFile: previousTemplate,
    getActiveGradeTestContext: () => ({ draft: values }),
    getCurrentExpectationHorizonTemplateBytes: async () => templateBytes,
    getCurrentExpectationHorizonTemplateName: () => 'EWH.docx',
    showConfirmMessage: async () => false,
    storeTemporaryExpectationHorizonTemplateFile(template) {
      this.expectationHorizonTemplateFile = template;
      return true;
    },
    setExpectationHorizonStatus: (message, type) => statuses.push({ message, type }),
    setExpectationHorizonFileName() {},
    syncExpectationHorizonGenerateState() {},
    yieldToBrowser: async () => {},
  });
  const imported = await app.addExpectationHorizonLatexFileToTemplate(new File([latex], 'Aufgaben.tex', {
    type: 'text/plain',
  }));
  const result = {
    imported,
    status: statuses.at(-1),
    unchanged: app.expectationHorizonTemplateFile === previousTemplate && JSON.stringify(values) === previousDraft,
  };
  if (!imported) return result;
  const prepared = await prepareDocxTemplate(app.expectationHorizonTemplateFile.bytes);
  const parseEntry = (name) => {
    const entry = prepared.entries.find((item) => item.name === name);
    return entry ? new DOMParser().parseFromString(new TextDecoder().decode(entry.data), 'application/xml') : null;
  };
  const doc = parseEntry('word/document.xml');
  const numbering = parseEntry('word/numbering.xml');
  const wordAttribute = (element, name = 'val') => element?.getAttributeNS(namespace, name);
  const bulletMarker = (paragraph) => {
    const numPr = paragraph.getElementsByTagNameNS(namespace, 'numPr')[0];
    if (!numPr) return null;
    const numberId = wordAttribute(children(numPr, 'numId')[0]);
    const levelId = wordAttribute(children(numPr, 'ilvl')[0]);
    const number = children(numbering.documentElement, 'num').find((node) => wordAttribute(node, 'numId') === numberId);
    const abstractId = wordAttribute(children(number, 'abstractNumId')[0]);
    const definition = children(numbering.documentElement, 'abstractNum').find((node) => wordAttribute(node, 'abstractNumId') === abstractId);
    const level = children(definition, 'lvl').find((node) => wordAttribute(node, 'ilvl') === levelId);
    return wordAttribute(children(level, 'lvlText')[0]);
  };
  const taskRows = children(doc.getElementsByTagNameNS(namespace, 'tbl')[0], 'tr').slice(1, -1);
  const cellText = (element, textNamespace = namespace) => (
    [...element.getElementsByTagNameNS(textNamespace, 't')].map((text) => text.textContent).join('')
  );
  const rows = taskRows.map((row) => {
    const [label, contentCell] = children(row, 'tc');
    return {
      label: cellText(label),
      paragraphs: children(contentCell, 'p').map((paragraph) => ({
        text: cellText(paragraph).trim(),
        italic: paragraph.getElementsByTagNameNS(namespace, 'i').length > 0,
        bullet: bulletMarker(paragraph),
      })).filter((paragraph) => paragraph.text),
      formulas: [...contentCell.getElementsByTagNameNS(mathNamespace, 'oMath')].map((formula) => cellText(formula, mathNamespace)),
    };
  });
  return { ...result, rows };
}

const latex = [
  '\\begin{Aufgabe}[BE: 4]',
  'Erste Zeile\\\\',
  'zweite Zeile',
  String.raw`Dritte Zeile mit \glqq Beispiel\grqq.`,
  '',
  'Neuer Absatz.',
  '\\lsg{Lösung eins\\newline Lösung zwei}',
  '\\lsg{',
  'Überschrift A:',
  '-\tEintrag A',
  'Überschrift B: ',
  '-\tEintrag B.',
  '}',
  '\\liniert[3cm]{',
  '\\begin{itemize}',
  '\\item Kriterium A',
  '\\item Kriterium B, z.\\,B. Eintrag 1',
  '\\item Kriterium C',
  '\\item Kriterium D',
  '\\end{itemize}',
  '}',
  '\\begin{tasks}(2)\\task Erste Teilaufgabe. \\task Zweite Teilaufgabe.\\end{tasks} Begründe deine Antwort.',
  '\\end{Aufgabe}',
].join('\n');

test('LaTeX-Zeilenumbrüche und Lösungen erscheinen als eigene Absätze im EWH', { timeout: 60000 }, async (t) => {
  const evaluate = await openDomBrowser(t);
  await t.test('mit Lösungen', async () => {
    const result = await evaluate(importLatexIntoTemplate, { latex, includeSolutions: true });
    assert.equal(result.imported, true, result.status.message);
    assert.deepEqual(result.rows.map(({ label }) => label), ['(1)', '(1a)', '(1b)']);
    assert.deepEqual(result.rows.flatMap((row) => row.paragraphs), [
      { text: 'Erste Zeile', italic: true, bullet: null },
      { text: 'zweite Zeile', italic: true, bullet: null },
      { text: 'Dritte Zeile mit „Beispiel“.', italic: true, bullet: null },
      { text: 'Neuer Absatz.', italic: true, bullet: null },
      { text: 'Lösung eins', italic: false, bullet: null },
      { text: 'Lösung zwei', italic: false, bullet: null },
      { text: 'Überschrift A:', italic: false, bullet: null },
      { text: 'Eintrag A', italic: false, bullet: '-' },
      { text: 'Überschrift B:', italic: false, bullet: null },
      { text: 'Eintrag B.', italic: false, bullet: '-' },
      { text: 'Kriterium A', italic: false, bullet: '-' },
      { text: 'Kriterium B, z. B. Eintrag 1', italic: false, bullet: '-' },
      { text: 'Kriterium C', italic: false, bullet: '-' },
      { text: 'Kriterium D', italic: false, bullet: '-' },
      { text: 'Erste Teilaufgabe.', italic: true, bullet: null },
      { text: 'Zweite Teilaufgabe.', italic: true, bullet: null },
      { text: 'Begründe deine Antwort.', italic: true, bullet: null },
    ]);
  });
  await t.test('ohne Lösungen', async () => {
    const result = await evaluate(importLatexIntoTemplate, { latex, includeSolutions: false });
    assert.equal(result.imported, true, result.status.message);
    assert.deepEqual(result.rows.flatMap((row) => row.paragraphs), [
      { text: 'Erste Zeile', italic: false, bullet: null },
      { text: 'zweite Zeile', italic: false, bullet: null },
      { text: 'Dritte Zeile mit „Beispiel“.', italic: false, bullet: null },
      { text: 'Neuer Absatz.', italic: false, bullet: null },
      { text: 'Erste Teilaufgabe.', italic: false, bullet: null },
      { text: 'Zweite Teilaufgabe.', italic: false, bullet: null },
      { text: 'Begründe deine Antwort.', italic: false, bullet: null },
    ]);
  });
});

test('Nachgestellte LaTeX-Lösungslisten werden den passenden EWH-Zeilen zugeordnet', { timeout: 60000 }, async (t) => {
  const evaluate = await openDomBrowser(t);
  const tasks = [
    '\\begin{Aufgabe}[BE: 2+2=4]',
    'Ein Versuch läuft. \\textbf{Nenne} die Beobachtungen:',
    '\\begin{tasks}(2)',
    '\\task Frage A.\\\\ Messwert: \\luecke{Zwei}. \\lsg{Hinweis zu A.}',
    '\\task Frage B.\\\\ Messwert: \\luecke{Drei}.',
    '\\end{tasks}',
  ];
  const answers = [
    '\\task \\begin{itemize}\\item Lösung A.\\item Ergänzung zu A.\\end{itemize}',
    '\\task \\begin{itemize}\\item Lösung B mit $x$.\\end{itemize}',
  ];
  const importFile = (open, close, entries = answers) => (
    [...tasks, open, '\\begin{tasks}', ...entries, '\\end{tasks}', close, '\\end{Aufgabe}'].join('\n')
  );
  const expectedRows = [
    {
      label: '(1)', formulas: [],
      paragraphs: [{ text: 'Ein Versuch läuft. Nenne die Beobachtungen:', italic: true, bullet: null }],
    },
    {
      label: '(1a)', formulas: [],
      paragraphs: [
        { text: 'Frage A.', italic: true, bullet: null },
        { text: 'Messwert: Zwei.', italic: true, bullet: null },
        { text: 'Hinweis zu A.', italic: false, bullet: null },
        { text: 'Lösung A.', italic: false, bullet: '-' },
        { text: 'Ergänzung zu A.', italic: false, bullet: '-' },
      ],
    },
    {
      label: '(1b)', formulas: ['x'],
      paragraphs: [
        { text: 'Frage B.', italic: true, bullet: null },
        { text: 'Messwert: Drei.', italic: true, bullet: null },
        { text: 'Lösung B mit .', italic: false, bullet: '-' },
      ],
    },
  ];
  for (const [open, close] of [['\\liniert[3cm]{', '}'], ['\\lsg{', '}'], ['\\begin{lsg}', '\\end{lsg}']]) {
    await t.test(open, async () => {
      const result = await evaluate(importLatexIntoTemplate, { latex: importFile(open, close), includeSolutions: true });
      assert.equal(result.imported, true, result.status.message);
      assert.deepEqual(result.rows, expectedRows);
    });
  }
  await t.test('abweichende Anzahl an Lösungen', async () => {
    const latex = importFile('\\liniert{', '}', answers.slice(0, 1));
    const result = await evaluate(importLatexIntoTemplate, { latex, includeSolutions: true });
    assert.equal(result.imported, false);
    assert.equal(result.unchanged, true);
    assert.equal(result.status.type, 'error');
    assert.match(result.status.message, /Aufgabe 1 enthält 2 Teilaufgaben und 1 Lösungseintrag/);
  });
  await t.test('Lösungsschalter ist aus', async () => {
    const latex = importFile('\\liniert{', '}', answers.slice(0, 1));
    const result = await evaluate(importLatexIntoTemplate, { latex, includeSolutions: false });
    assert.equal(result.imported, true, result.status.message);
    assert.deepEqual(result.rows.map((row) => [row.label, row.paragraphs.map((paragraph) => paragraph.text)]), [
      ['(1)', ['Ein Versuch läuft. Nenne die Beobachtungen:']],
      ['(1a)', ['Frage A.', 'Messwert: .']],
      ['(1b)', ['Frage B.', 'Messwert: .']],
    ]);
  });
});
