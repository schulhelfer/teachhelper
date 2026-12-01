import assert from 'node:assert/strict';
import test from 'node:test';
import { openDomBrowser } from './helpers/dom-browser.mjs';

async function importLatexIntoTemplate({ latex, includeSolutions }) {
  const { GradesApp } = await import('/src/modules/grades/app.js?dom-test');
  const { prepareDocxTemplate } = await import('/src/shared/docx-template.js');
  const namespace = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';
  const children = (element, name) => [...element.children].filter((child) => child.localName === name);
  const templateBytes = new Uint8Array(await (
    await fetch('/src/modules/grades/expectation-horizon-template.docx')
  ).arrayBuffer());
  const values = {
    testTasks: [{ id: 't1', subTasks: [{ id: 'a', maxBe: 2 }, { id: 'b', maxBe: 2 }] }],
  };
  const statuses = [];
  const app = Object.create(GradesApp.prototype);
  Object.assign(app, {
    expectationHorizonIncludeLatexSolutions: includeSolutions,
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
  if (!imported) throw new Error(JSON.stringify(statuses));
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
  return taskRows.flatMap((row) => children(children(row, 'tc')[1], 'p'))
    .map((paragraph) => ({
      text: [...paragraph.getElementsByTagNameNS(namespace, 't')].map((text) => text.textContent).join(''),
      italic: paragraph.getElementsByTagNameNS(namespace, 'i').length > 0,
      bullet: bulletMarker(paragraph),
    }))
    .filter((paragraph) => paragraph.text);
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
    const paragraphs = await evaluate(importLatexIntoTemplate, { latex, includeSolutions: true });
    assert.deepEqual(paragraphs, [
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
    const paragraphs = await evaluate(importLatexIntoTemplate, { latex, includeSolutions: false });
    assert.deepEqual(paragraphs, [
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
