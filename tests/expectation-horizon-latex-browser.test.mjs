import assert from 'node:assert/strict';
import test from 'node:test';
import { openDomBrowser } from './helpers/dom-browser.mjs';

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
  'dritte Zeile.',
  '',
  'Neuer Absatz.',
  '\\lsg{Lösung eins\\newline Lösung zwei}',
  '\\lsg{',
  'Beschreibung:',
  '-\tKetten werden von religiösen Symbolen festgehalten',
  'Aussage: ',
  '-\tAnarchie wirkt befreiend.',
  '}',
  '\\liniert[3cm]{',
  '\\begin{itemize}',
  '\\item Kohärente Argumentation',
  '\\item Bezug auf Fachwissen, z.\\,B. aus dem Unterricht',
  '\\item Offenlegung der Bewertungsmaßstäbe',
  '\\item Markierung der eigenen Position',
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
    assert.deepEqual(result.rows.flatMap((row) => row.paragraphs), [
      { text: 'Erste Zeile', italic: true, bullet: null },
      { text: 'zweite Zeile', italic: true, bullet: null },
      { text: 'dritte Zeile.', italic: true, bullet: null },
      { text: 'Neuer Absatz.', italic: true, bullet: null },
      { text: 'Lösung eins', italic: false, bullet: null },
      { text: 'Lösung zwei', italic: false, bullet: null },
      { text: 'Beschreibung:', italic: false, bullet: null },
      { text: 'Ketten werden von religiösen Symbolen festgehalten', italic: false, bullet: '-' },
      { text: 'Aussage:', italic: false, bullet: null },
      { text: 'Anarchie wirkt befreiend.', italic: false, bullet: '-' },
      { text: 'Kohärente Argumentation', italic: false, bullet: '-' },
      { text: 'Bezug auf Fachwissen, z. B. aus dem Unterricht', italic: false, bullet: '-' },
      { text: 'Offenlegung der Bewertungsmaßstäbe', italic: false, bullet: '-' },
      { text: 'Markierung der eigenen Position', italic: false, bullet: '-' },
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
      { text: 'dritte Zeile.', italic: false, bullet: null },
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
    '\\begin{Aufgabe}[BE: 10]',
    'Gemeinsame Einleitung.',
    '\\begin{tasks}',
    '\\task Frage A. \\lsg{Hinweis zu A.}',
    '\\task Frage B.',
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
      label: '(1a)', formulas: [],
      paragraphs: [
        { text: 'Gemeinsame Einleitung.', italic: true, bullet: null },
        { text: 'Frage A.', italic: true, bullet: null },
        { text: 'Hinweis zu A.', italic: false, bullet: null },
        { text: 'Lösung A.', italic: false, bullet: '-' },
        { text: 'Ergänzung zu A.', italic: false, bullet: '-' },
      ],
    },
    {
      label: '(1b)', formulas: ['x'],
      paragraphs: [
        { text: 'Frage B.', italic: true, bullet: null },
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
      ['(1a)', ['Gemeinsame Einleitung.', 'Frage A.']],
      ['(1b)', ['Frage B.']],
    ]);
  });
});
