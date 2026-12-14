import assert from 'node:assert/strict';
import test from 'node:test';
import {
  cleanExpectationHorizonLatexTask,
  extractExpectationHorizonLatexFormalData,
  findExpectationHorizonLatexItemLists,
  inspectExpectationHorizonLatexSubTasks,
  splitExpectationHorizonLatexSubTasks,
  stripExpectationHorizonLatexComments,
} from '../src/modules/grades/expectation-horizon-latex.js';

function plainText(result) {
  return result.runs.map((run) => run.text).join('');
}

function runsContaining(result, pattern) {
  return result.runs.filter((run) => pattern.test(run.text));
}

test('LaTeX-Klausurkopf liefert Nummer, Thema, Prüfungszeit und Nachschreiber', () => {
  const source = String.raw`% \Klausurkopf{9-4}{Fach}{Ignoriert}{}{90}
\\Klausurkopf{9-5}{Fach}{Ignoriert}{}{90}
\KlausurkopfExtra{9-6}{Fach}{Ignoriert}{}{90}
\Klausurkopf{9-1 (NT)}{Beispielfach}
  {Ein \textbf{allgemeines Thema}} % Kommentar
  {}{45}`;
  assert.deepEqual(extractExpectationHorizonLatexFormalData(source), {
    assessmentNumber: 1,
    topic: 'Ein allgemeines Thema',
    examDurationMinutes: 45,
    isMakeupAssessment: true,
  });
  assert.deepEqual(extractExpectationHorizonLatexFormalData(String.raw`\Klausurkopf{11-2-03}{Fach}{}{}{0}`), {
    assessmentNumber: 3,
    topic: '',
    examDurationMinutes: null,
    isMakeupAssessment: false,
  });
  assert.deepEqual(extractExpectationHorizonLatexFormalData(String.raw`\Klausurkopf{Text}{Fach}{Thema}{}{60 min}`), {
    assessmentNumber: null,
    topic: 'Thema',
    examDurationMinutes: null,
    isMakeupAssessment: false,
  });
  assert.equal(extractExpectationHorizonLatexFormalData(String.raw`\Klausurkopf{9-1}{Fach}{Unvollständig}`), null);
});

test('only task-level commands split LaTeX into scoring subtasks', () => {
  const source = stripExpectationHorizonLatexComments([
    'Einleitung: 20\\% von $x$. % \\task Kommentar',
    '\\begin{tasks}(2)',
    '\\task[Eigenes Label] Erster Teil. \\lsg{\\begin{tasks}\\task Lösungsliste\\end{tasks}}',
    '\\task \\(f(x)\\). \\begin{lsg}\\task Weitere Lösung\\end{lsg}',
    '\\end{tasks} Schluss.',
    '\\task Dritter Teil.',
  ].join('\n'));
  const { introduction, parts } = inspectExpectationHorizonLatexSubTasks(source);
  assert.equal(parts.length, 3);
  assert.equal(introduction.trim(), 'Einleitung: 20\\% von $x$.');
  assert.match(parts[0], /\\task Lösungsliste/);
  assert.doesNotMatch(parts[0], /Einleitung|Kommentar|Eigenes Label|\\begin\{tasks\}\(2\)/);
  assert.match(parts[1], /\\\(f\(x\)\\\)/);
  assert.match(parts[1], /\\task Weitere Lösung.*Schluss\./s);
  assert.equal(parts[2].trim(), 'Dritter Teil.');
  assert.deepEqual(splitExpectationHorizonLatexSubTasks('Nur \\lsg{\\task Lösung}.'), []);
  assert.deepEqual(splitExpectationHorizonLatexSubTasks('Ausdruck $\\task$ und \\\\task.'), []);
});

test('a shared introduction keeps item lists in their original subtask', () => {
  const source = String.raw`\begin{itemize}\item Gemeinsamer Hinweis\end{itemize}
\begin{tasks}(2)
\task Erster Teil. \begin{itemize}\item Erstes Kriterium\end{itemize}
\task Zweiter Teil. \begin{itemize}\item Zweites Kriterium\end{itemize}
\end{tasks}`;
  const { introduction, parts, itemRanges } = inspectExpectationHorizonLatexSubTasks(source);
  assert.match(introduction, /Gemeinsamer Hinweis/);
  assert.deepEqual(parts.map((part, index) => findExpectationHorizonLatexItemLists(part, itemRanges[index])
    .map(({ items }) => items.map((item) => item.trim()))), [[['Erstes Kriterium']], [['Zweites Kriterium']]]);
});

test('lsg command is removed together with nested arguments when solutions are off', () => {
  const result = cleanExpectationHorizonLatexTask(
    'Berechne die Fläche. \\lsg{Lösung mit $x^2$ und {Klammern}} Begründe kurz. \\lsg[opt]{Weitere Lösung}'
  );
  const text = plainText(result);
  assert.match(text, /Berechne die Fläche\./);
  assert.match(text, /Begründe kurz\./);
  assert.doesNotMatch(text, /Lösung|Klammern|opt|x\^2/);
  assert.ok(result.runs.every((run) => !run.math));
});

test('lsg environment is removed when solutions are off', () => {
  const result = cleanExpectationHorizonLatexTask(
    'Gib an.\n\\begin{lsg}\nGeheime Lösung\n\\end{lsg}\nFertig.',
    { includeSolutions: false }
  );
  const text = plainText(result);
  assert.match(text, /Gib an\./);
  assert.match(text, /Fertig\./);
  assert.doesNotMatch(text, /Geheime Lösung/);
});

test('task text is not italic when solutions are off', () => {
  const result = cleanExpectationHorizonLatexTask('Bestimme \\textbf{alle} Nullstellen von $f$.');
  assert.ok(result.runs.length > 0);
  assert.ok(result.runs.every((run) => run.italic === false));
  assert.equal(plainText(result), 'Bestimme alle Nullstellen von f.');
});

test('deutsche LaTeX-Anführungszeichen schließen direkt vor Satzzeichen', () => {
  for (const ending of [String.raw`\grqq.`, String.raw`\grqq .`, String.raw`\grqq{}.`]) {
    const result = cleanExpectationHorizonLatexTask(String.raw`\glqq Beispiel${ending}`);
    assert.equal(plainText(result), '„Beispiel“.');
  }
  for (const ending of [String.raw`\grqq danach`, String.raw`\grqq{} danach`]) {
    const result = cleanExpectationHorizonLatexTask(String.raw`\glqq{}Beispiel${ending}`);
    assert.equal(plainText(result), '„Beispiel“ danach');
  }
});

test('zitierte Formeln schließen direkt an die deutschen Anführungszeichen an', () => {
  const result = cleanExpectationHorizonLatexTask(String.raw`\glqq $x$\grqq.`);
  assert.equal(plainText(result), '„x“.');
  assert.deepEqual(result.runs.filter((run) => run.math).map((run) => run.text), ['x']);
});

test('tasks receive letter labels and formulas stay math runs', () => {
  const result = cleanExpectationHorizonLatexTask(
    'Untersuche $f(x)=x^2$.\n\\begin{tasks}\n\\task Skizziere den Graphen.\n\\task Bestimme die Nullstellen. \\lsg{$x=0$}\n\\end{tasks}'
  );
  const mathRuns = result.runs.filter((run) => run.math);
  assert.deepEqual(mathRuns.map((run) => run.text), ['f(x)=x^2']);
  assert.deepEqual(paragraphTexts(result), ['Untersuche f(x)=x^2.', '(a) Skizziere den Graphen.', '(b) Bestimme die Nullstellen.']);
  assert.ok(result.runs.every((run) => !run.list));
});

test('inline items become hyphen bullets and each tasks block restarts at a', () => {
  const result = cleanExpectationHorizonLatexTask([
    '\\task Freie Teilaufgabe.',
    '\\begin{tasks}(2)\\task Erste. \\begin{itemize}\\item[Eigene [Marke]] Eintrag. \\item $x^2$\\end{itemize}',
    '\\task Zweite.\\end{tasks} Danach.',
    '\\begin{tasks}\\task\nNeue Liste.\\end{tasks}',
    '\\task Weitere freie Teilaufgabe.'
  ].join('\n'));
  assert.deepEqual(paragraphTexts(result), [
    '(a) Freie Teilaufgabe.', '(a) Erste.', 'Eintrag.', 'x^2', '(b) Zweite.', 'Danach.', '(a) Neue Liste.', '(b) Weitere freie Teilaufgabe.'
  ]);
  const bullets = result.runs.filter((run) => run.list === 'hyphenBullet');
  assert.deepEqual(bullets.map((run) => [run.text.trim(), run.math]), [['Eintrag.', false], ['x^2', true]]);
});

test('task letter labels continue from z to aa', () => {
  const tasks = Array.from({ length: 28 }, (_, index) => `\\task Teil ${index + 1}.`).join('\n');
  const result = cleanExpectationHorizonLatexTask(`\\begin{tasks}\n${tasks}\n\\end{tasks}`);
  assert.deepEqual(paragraphTexts(result).slice(-3), ['(z) Teil 26.', '(aa) Teil 27.', '(ab) Teil 28.']);
});

test('lsg command content becomes a non-italic solution paragraph when solutions are on', () => {
  const result = cleanExpectationHorizonLatexTask(
    'Berechne die Fläche. \\lsg{Lösung mit $x^2$ und {Klammern}}',
    { includeSolutions: true }
  );
  const [taskRun] = runsContaining(result, /Berechne die Fläche/);
  assert.equal(taskRun.italic, true);
  const [solutionRun] = runsContaining(result, /Lösung mit/);
  assert.equal(solutionRun.italic, false);
  assert.equal(solutionRun.paragraphBreak, true);
  assert.deepEqual(result.runs.filter((run) => run.math).map((run) => run.text), ['x^2']);
  assert.match(plainText(result), /und Klammern$/);
});

test('optional arguments around lsg are dropped when solutions are on', () => {
  const result = cleanExpectationHorizonLatexTask(
    'Aufgabe. \\lsg[3cm] {Antwort}[1]',
    { includeSolutions: true }
  );
  assert.doesNotMatch(plainText(result), /3cm|\[1\]/);
  const [solutionRun] = runsContaining(result, /Antwort/);
  assert.equal(solutionRun.text.trim(), 'Antwort');
  assert.equal(solutionRun.italic, false);
});

test('liniert contributes only its mandatory argument to the solution paragraphs', () => {
  const source = 'Aufgabe. \\liniert[3cm] {Ergebnis {mit $x^2$}.}[1] (Hinweis.) \\lsg{Andere Lösung.}';
  const withSolutions = cleanExpectationHorizonLatexTask(source, { includeSolutions: true });
  assert.deepEqual(paragraphTexts(withSolutions), ['Aufgabe.', 'Ergebnis mit x^2.', '(Hinweis.)', 'Andere Lösung.']);
  assert.deepEqual(withSolutions.runs.filter((run) => run.math).map((run) => run.text), ['x^2']);
  const [solutionRun] = runsContaining(withSolutions, /^Ergebnis/);
  assert.equal(solutionRun.italic, false);
  assert.equal(solutionRun.paragraphBreak, true);
  assert.equal(runsContaining(withSolutions, /Hinweis/)[0].italic, true);

  const withoutSolutions = cleanExpectationHorizonLatexTask(source, { includeSolutions: false });
  assert.deepEqual(paragraphTexts(withoutSolutions), ['Aufgabe. (Hinweis.)']);
  assert.ok(withoutSolutions.runs.every((run) => !run.italic && !run.math));
});

test('luecke retains its answer inline with the existing solution styling', () => {
  const source = String.raw`Berechne: \luecke{\textbf{drei} ($x$)}. \lsg{Ergebnis: \luecke{drei} Punkte.} Weiter.`;
  const withSolutions = cleanExpectationHorizonLatexTask(source, { includeSolutions: true });
  assert.deepEqual(paragraphTexts(withSolutions), ['Berechne: drei (x).', 'Ergebnis: drei Punkte.', 'Weiter.']);
  assert.equal(withSolutions.runs.find(({ text }) => text.startsWith('Berechne:')).italic, true);
  const answer = withSolutions.runs.find(({ text }) => text.startsWith('drei'));
  assert.equal(answer.italic, false);
  assert.equal(answer.paragraphBreak, false);
  assert.deepEqual(withSolutions.runs.filter(({ math }) => math).map(({ text }) => text), ['x']);
  const withoutSolutions = cleanExpectationHorizonLatexTask(String.raw`Feld A:\luecke{Wert A}
Weiter.`);
  assert.deepEqual(paragraphTexts(withoutSolutions), ['Feld A:', 'Weiter.']);
});

test('luecke inside a math expression obeys the solution setting without breaking the formula', () => {
  const source = String.raw`Ergebnis: $x=\luecke{3}$.`;
  const formula = (includeSolutions) => cleanExpectationHorizonLatexTask(source, { includeSolutions })
    .runs.filter(({ math }) => math).map(({ text }) => text);
  assert.deepEqual(formula(true), ['x={3}']);
  assert.deepEqual(formula(false), ['x=']);
});

test('itemize lists in liniert are selectable even when the command has an optional argument', () => {
  const withArgument = String.raw`\liniert[4]{\begin{itemize}\item Kriterium eins (1 BE)\item Kriterium zwei (2 BE)\end{itemize}}`;
  const withoutArgument = String.raw`\liniert{\begin{itemize}\item Kriterium drei\end{itemize}}`;
  const solution = String.raw`\lsg{\begin{itemize}\item Lösungshinweis\end{itemize}}`;
  const source = [withArgument, withoutArgument, solution].join('\n');
  const lists = findExpectationHorizonLatexItemLists(source);
  assert.deepEqual(lists.map(({ items }) => items.map((item) => item.trim())), [
    ['Kriterium eins (1 BE)', 'Kriterium zwei (2 BE)'],
    ['Kriterium drei'],
  ]);
  assert.deepEqual(lists.map(({ start, end }) => source.slice(start, end)), [
    String.raw`\begin{itemize}\item Kriterium eins (1 BE)\item Kriterium zwei (2 BE)\end{itemize}`,
    String.raw`\begin{itemize}\item Kriterium drei\end{itemize}`,
  ]);
});

test('lsg environment content is inserted as solution paragraph when solutions are on', () => {
  const result = cleanExpectationHorizonLatexTask(
    'Gib an.\n\\begin{lsg}\nWeil \\textbf{so}.\n\\end{lsg}\nFertig.',
    { includeSolutions: true }
  );
  const [solutionRun] = runsContaining(result, /Weil so\./);
  assert.equal(solutionRun.italic, false);
  assert.equal(solutionRun.paragraphBreak, true);
  const [afterRun] = runsContaining(result, /Fertig\./);
  assert.equal(afterRun.italic, true);
  assert.equal(afterRun.paragraphBreak, true);
  assert.equal(runsContaining(result, /Gib an\./)[0].italic, true);
});

test('similarly named commands and marker characters are not treated as solutions', () => {
  const result = cleanExpectationHorizonLatexTask(
    'Text \\lsgfoo{x} weiter \\liniertExtra{x} \uE000Kein Marker\uE001.',
    { includeSolutions: true }
  );
  assert.ok(result.runs.every((run) => run.italic === true && run.paragraphBreak === false));
  assert.equal(plainText(result), 'Text weiter Kein Marker.');
});

function paragraphTexts(result) {
  const paragraphs = [];
  result.runs.forEach((run) => {
    if (run.paragraphBreak || !paragraphs.length) {
      paragraphs.push('');
    }
    paragraphs[paragraphs.length - 1] += run.text;
  });
  return paragraphs.map((text) => text.trim());
}

test('source line breaks, explicit LaTeX breaks and blank lines start new paragraphs', () => {
  for (const includeSolutions of [false, true]) {
    const result = cleanExpectationHorizonLatexTask(
      'Eins\\\\ Zwei\\\\[2mm]\nDrei\\newline Vier\\par Fünf\n\nSechs\nSieben\\\\\n\nAcht',
      { includeSolutions }
    );
    assert.deepEqual(paragraphTexts(result), ['Eins', 'Zwei', 'Drei', 'Vier', 'Fünf', 'Sechs', 'Sieben', 'Acht']);
  }
});

test('plain text lines after hyphen bullets inside lsg get their own paragraph', () => {
  const result = cleanExpectationHorizonLatexTask(
    [
      'Aufgabentext.',
      '\\lsg{',
      'Überschrift A:',
      '-\tEintrag A1',
      '-\tEintrag A2',
      'Überschrift B: ',
      '-\tEintrag B1. ',
      '-\tEintrag B2.',
      '}',
    ].join('\n'),
    { includeSolutions: true }
  );
  assert.deepEqual(paragraphTexts(result), [
    'Aufgabentext.',
    'Überschrift A:',
    'Eintrag A1',
    'Eintrag A2',
    'Überschrift B:',
    'Eintrag B1.',
    'Eintrag B2.',
  ]);
  const [statementRun] = runsContaining(result, /^Überschrift B:/);
  assert.equal(statementRun.list, '');
  assert.equal(statementRun.paragraphBreak, true);
  assert.equal(runsContaining(result, /Eintrag A1/)[0].list, 'hyphenBullet');
  assert.equal(runsContaining(result, /Eintrag B2/)[0].list, 'hyphenBullet');
});

test('line breaks inside formulas stay part of the formula', () => {
  const result = cleanExpectationHorizonLatexTask('Vektor $\\begin{pmatrix}1\\\\2\\end{pmatrix}$ angeben.');
  assert.deepEqual(result.runs.filter((run) => run.math).map((run) => run.text), ['\\begin{pmatrix}1\\\\2\\end{pmatrix}']);
  assert.ok(result.runs.every((run) => run.paragraphBreak === false));
});

test('tabular ignores alignment syntax while retaining escaped ampersands and matrix math', () => {
  const source = String.raw`\begin{tabular}[t]{@{}l@{\hspace{1cm}}ll}
    Teil A \& Teil B & Matrix $\begin{pmatrix}a&b\\c&d\end{pmatrix}$ & \(\squareX{W}\)\\*[6pt]
    Weitere
    Aussage & \squareX{F} & $\squareX{W}$
  \end{tabular}`;
  const formula = String.raw`\begin{pmatrix}a&b\\c&d\end{pmatrix}`;
  const withSolutions = cleanExpectationHorizonLatexTask(source, { includeSolutions: true });
  assert.deepEqual(paragraphTexts(withSolutions), [`Teil A & Teil B – Matrix ${formula} · ☒`, 'Weitere Aussage – ☐ · ☒']);
  assert.deepEqual(withSolutions.runs.filter(({ math }) => math).map(({ text }) => text), [formula]);
  assert.deepEqual(paragraphTexts(cleanExpectationHorizonLatexTask(source)), [
    `Teil A & Teil B – Matrix ${formula} · ☐`, 'Weitere Aussage – ☐ · ☐',
  ]);
});
