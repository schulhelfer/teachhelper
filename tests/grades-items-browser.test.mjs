import assert from 'node:assert/strict';
import test from 'node:test';
import { openDomBrowser } from './helpers/dom-browser.mjs';

test('BE-Items lassen sich anlegen, aufklappen, mit halben Punkten bewerten und speichern', { timeout: 60000 }, async (t) => {
  const evaluate = await openDomBrowser(t);
  const result = await evaluate(async () => {
    const { createSubtaskHarness } = await import('/tests/helpers/grades-subtask-harness.mjs');
    const { app, store, courseId, assessmentId, students, content, reset, click, input, render } = await createSubtaskHarness();
    await new Promise((resolve, reject) => {
      const style = document.createElement('link');
      style.rel = 'stylesheet';
      style.href = '/src/modules/grades/app.css';
      style.onload = resolve;
      style.onerror = reject;
      document.head.append(style);
    });
    const firstId = students[0].id;
    reset([
      { id: 'plain', maxBe: 5 },
      { id: 'group', subTasks: [{ id: 'part', afb: 'II' }, { id: 'other', maxBe: 2 }] },
      { id: 'bonus', isBonus: true, items: [{ id: 'one', title: 'Erweiterung', maxBe: 1 }, { id: 'two', maxBe: 2 }] },
    ], { [firstId]: { testScores: { plain: 3, other: 2, one: 1, two: 0.5 } } });
    const edit = click(content.querySelector('[data-grade-test-manage-items="part"]'));
    const dialog = document.querySelector('.grade-test-items-dialog[open]');
    const icons = [...dialog.querySelectorAll('button')].map((button) => (
      [button.textContent, button.getAttribute('aria-label'), button.dataset.tooltip]
    ));
    const inputLabels = [...dialog.querySelectorAll('input')].map((field) => field.getAttribute('aria-label'));
    const firstItem = dialog.querySelector('input');
    const initiallyFocused = document.activeElement === firstItem;
    const noVisibleLabel = !dialog.textContent.includes('Bezeichnung');
    const actionsInHeader = Boolean(dialog.querySelector('.dialog-header > .grade-test-items-dialog-actions'));
    firstItem.value = 'Ansatz';
    const add = dialog.querySelector('button[aria-label="Item hinzufügen"]');
    add.click();
    const secondItem = dialog.querySelectorAll('input')[1];
    const addedItemFocused = document.activeElement === secondItem;
    add.click();
    [...dialog.querySelectorAll('button[aria-label="Item entfernen"]')].at(-1).click();
    const removedItem = dialog.querySelectorAll('input').length === 2 && document.activeElement === secondItem;
    const apply = dialog.querySelector('[value="apply"]');
    apply.click();
    const blockedBlankItem = dialog.open && secondItem.validity.valueMissing;
    secondItem.value = 'Rechnung';
    apply.click();
    await edit;
    const savedItems = app.gradesEntryDraft.testTasks[1].subTasks[0].items;
    const ids = savedItems.map(({ id }) => id);
    const toggle = (id) => click(content.querySelector(`[data-grade-test-items="${id}"]`));
    const hidden = (id) => input(id).closest('td').hidden;
    const initiallyCollapsed = ids.every(hidden);
    const collapsedWidth = input(ids[0]).closest('td').getBoundingClientRect().width;
    await toggle('part');
    const expandedWidth = input(ids[0]).closest('td').getBoundingClientRect().width;
    const shownInOrder = ids.map((id) => input(id)).every((node, index, inputs) => (
      !node.closest('td').hidden && (index === 0 || node.closest('td').previousElementSibling === inputs[index - 1].closest('td'))
    ));
    const maxFor = (id) => content.querySelector(`[data-grade-test-task-field="maxBe"][data-task-id="${id}"]`);
    maxFor(ids[0]).value = '1';
    maxFor(ids[1]).value = '2,5';
    const maximaCommitted = app.commitVisibleGradeInputs({ requireTestTaskValues: true });
    const navigation = [
      app.getNextGradeTestGridInput(input(ids[0]), 'horizontal') === input(ids[1]),
      app.getNextGradeTestGridInput(input(ids[0]), 'vertical') === input(ids[0], students[1].id),
    ];
    const itemSummary = () => content.querySelector(`[data-grade-test-group="part"][data-grade-test-group-student="${firstId}"]`).textContent;
    input(ids[0]).value = '0';
    app.commitGradeCellInput(input(ids[0]));
    const partial = itemSummary();
    input(ids[1]).value = '3';
    const rejected = !app.commitGradeCellInput(input(ids[1]));
    await toggle('bonus');
    const invalidStaysVisible = !hidden(ids[1]);
    input(ids[1]).value = '2,5';
    app.commitGradeCellInput(input(ids[1]));
    const complete = itemSummary();
    const total = content.querySelector('[data-grade-test-ratio-student]').textContent;
    await toggle('bonus');
    const oneGroupOpen = ids.every(hidden) && !hidden('one') && !hidden('two');
    store.updateGradeAssessment(assessmentId, { testTasks: app.readGradesEntryEditorValues().testTasks });
    app.persistGradesEntryDraftEntries(assessmentId, courseId, app.gradesEntryDraft, { replaceExisting: true });
    const reopened = new store.constructor();
    reopened.replaceGradeVaultState(JSON.parse(JSON.stringify(store.exportGradeVaultStateSnapshot())));
    const savedEntry = reopened.getGradeEntry(firstId, assessmentId).testScores;
    const savedPart = reopened.getGradeAssessment(assessmentId).testTasks[1].subTasks[0];
    app.discardGradesEntryEditSession();
    app.selectedGradesEntryAssessmentId = assessmentId;
    render();
    return { ids, initiallyCollapsed, shownInOrder, maximaCommitted, partial, rejected, invalidStaysVisible,
      complete, total, oneGroupOpen, savedEntry, savedPart, expandedWidth, collapsedWidth, navigation,
      icons, inputLabels, initiallyFocused, noVisibleLabel, actionsInHeader, addedItemFocused, removedItem, blockedBlankItem,
      reopenedCollapsed: ids.every(hidden) && hidden('one') };
  });
  assert.deepEqual(result.icons, [
    ['×', 'Abbrechen', 'Abbrechen'],
    ['✓', 'Übernehmen', 'Übernehmen'],
    ['🗑️', 'Item entfernen', 'Item entfernen'],
    ['+', 'Item hinzufügen', 'Item hinzufügen'],
  ]);
  assert.deepEqual(result.inputLabels, ['Bezeichnung für Item 1']);
  assert.ok(result.initiallyFocused && result.noVisibleLabel && result.actionsInHeader);
  assert.ok(result.addedItemFocused && result.removedItem && result.blockedBlankItem);
  assert.ok(result.initiallyCollapsed && result.shownInOrder && result.maximaCommitted);
  assert.ok(result.rejected && result.invalidStaysVisible && result.oneGroupOpen);
  assert.ok(result.reopenedCollapsed && result.expandedWidth > 0);
  assert.equal(result.collapsedWidth, 0);
  assert.deepEqual(result.navigation, [true, true]);
  assert.equal(result.partial, '0 …');
  assert.equal(result.complete, '2,5');
  assert.equal(result.total, '9 / 10,5 = 85%');
  assert.deepEqual(result.savedEntry, { plain: 3, other: 2, one: 1, two: 0.5, [result.ids[0]]: 0, [result.ids[1]]: 2.5 });
  assert.deepEqual(result.savedPart.items.map(({ title, maxBe }) => [title, maxBe]), [['Ansatz', 1], ['Rechnung', 2.5]]);
  assert.equal(result.savedPart.afb, 'II');
});

test('Item-Spaltenköpfe teilen die Bedienung und kürzen Text zwischen Nummer und BE1', { timeout: 60000 }, async (t) => {
  const evaluate = await openDomBrowser(t, { viewport: { width: 1280, height: 900 } });
  const longTitle = 'Ein ausführlicher Zwischenschritt mit Begründung und einem zusätzlichen Prüfkriterium. '.repeat(5).trim();
  const before = await evaluate(async (title) => {
    const { installAppTooltips } = await import('/src/shared/app-tooltips.js');
    const { createSubtaskHarness } = await import('/tests/helpers/grades-subtask-harness.mjs');
    const { app, content, reset } = await createSubtaskHarness();
    document.documentElement.lang = 'de';
    await Promise.all(['/src/modules/grades/app.css', '/src/shared/theme.css'].map((href) => new Promise((resolve, reject) => {
      const style = document.createElement('link');
      style.rel = 'stylesheet';
      style.href = href;
      style.onload = resolve;
      style.onerror = reject;
      document.head.append(style);
    })));
    installAppTooltips(document);
    content.addEventListener('click', (event) => app.handleGradesSurfaceClick(event));
    reset([
      { id: 'group', subTasks: [{ id: 'part', items: [
        { id: 'long', title, maxBe: 2 },
        { id: 'short', title: 'Grausamer Umgang mit Tieren führt zur Abstumpfung des Mitgefühls', maxBe: 1 },
      ] }] },
      { id: 'plain', maxBe: 4 },
    ]);
    const toggle = content.querySelector('[data-grade-test-items="part"]');
    toggle.focus();
    return {
      expanded: toggle.getAttribute('aria-expanded'),
      arrow: getComputedStyle(toggle.querySelector('[aria-hidden]'), '::before').content,
      height: toggle.closest('th').getBoundingClientRect().height,
      addLabel: content.querySelector('[data-grade-test-manage-items="plain"]').textContent,
    };
  }, longTitle);
  const pressSpace = async () => {
    await evaluate.dispatchKeyEvent({ type: 'keyDown', key: ' ', code: 'Space', windowsVirtualKeyCode: 32 });
    await evaluate.dispatchKeyEvent({ type: 'keyUp', key: ' ', code: 'Space', windowsVirtualKeyCode: 32 });
  };
  await pressSpace();
  const inspectHeaders = () => {
    const toggle = document.querySelector('[data-grade-test-items="part"]');
    const edit = document.querySelector('[data-grade-test-manage-items="part"]');
    const longHead = document.querySelector('th[data-grade-test-task-column="long"]');
    const shortHead = document.querySelector('th[data-grade-test-task-column="short"]');
    const number = longHead.querySelector('.grade-test-task-title');
    const text = longHead.querySelector('.grade-test-item-title');
    const slot = text.parentElement;
    const max = longHead.querySelector('.grade-test-task-max');
    const rects = [number, slot, max, longHead].map((node) => node.getBoundingClientRect());
    const [numberBox, slotBox, maxBox, headBox] = rects;
    const textStyle = getComputedStyle(text);
    const clamp = Number(textStyle.webkitLineClamp);
    return {
      expanded: toggle.getAttribute('aria-expanded'),
      arrow: getComputedStyle(toggle.querySelector('[aria-hidden]'), '::before').content,
      toggleLabel: toggle.textContent,
      group: toggle.parentElement === edit.parentElement && toggle.parentElement.getAttribute('role') === 'group',
      joined: Math.abs(toggle.getBoundingClientRect().right - edit.getBoundingClientRect().left) < 1,
      editLabel: edit.textContent,
      editName: edit.getAttribute('aria-label'),
      number: number.textContent,
      title: text.dataset.tooltip,
      between: numberBox.bottom < slotBox.top && slotBox.bottom < maxBox.top,
      atBottom: headBox.bottom - maxBox.bottom < 9,
      maximaAligned: Math.abs(maxBox.bottom - shortHead.querySelector('.grade-test-task-max').getBoundingClientRect().bottom) < 1,
      height: headBox.height,
      clamp,
      linesAvailable: Math.floor(slotBox.height / Number.parseFloat(textStyle.lineHeight)),
      hyphens: textStyle.hyphens,
      clipped: text.scrollHeight > text.clientHeight && text.getBoundingClientRect().bottom <= slotBox.bottom + 1,
    };
  };
  const wide = await evaluate(inspectHeaders);
  await evaluate.setViewport({ width: 460, height: 780 });
  const narrow = await evaluate(inspectHeaders);
  const keyboardTooltip = await evaluate(() => {
    const text = document.querySelector('th[data-grade-test-task-column="long"] .grade-test-item-title');
    text.focus();
    const tooltip = document.querySelector('[role="tooltip"]');
    return document.activeElement === text && tooltip.classList.contains('is-visible') ? tooltip.textContent : null;
  });
  await evaluate(() => document.querySelector('[data-grade-test-manage-items="part"]').focus());
  await pressSpace();
  const editing = await evaluate(async () => {
    const dialog = document.querySelector('.grade-test-items-dialog[open]');
    if (!dialog) return null;
    const closed = new Promise((resolve) => dialog.addEventListener('close', resolve, { once: true }));
    dialog.querySelector('input').value = 'Verworfene Bezeichnung';
    [...dialog.querySelectorAll('button[aria-label="Item entfernen"]')].at(-1).click();
    dialog.querySelector('button[aria-label="Abbrechen"]').click();
    await closed;
    const toggle = document.querySelector('[data-grade-test-items="part"]');
    return {
      opened: dialog.getAttribute('aria-label'),
      expanded: toggle.getAttribute('aria-expanded'),
      itemCount: toggle.textContent,
      title: document.querySelector('th[data-grade-test-task-column="long"] .grade-test-item-title').textContent,
    };
  });
  const focused = await evaluate(() => {
    const toggle = document.querySelector('[data-grade-test-items="part"]');
    toggle.focus();
    return document.activeElement === toggle;
  });
  assert.equal(focused, true);
  await pressSpace();
  const after = await evaluate(() => {
    const toggle = document.querySelector('[data-grade-test-items="part"]');
    return { expanded: toggle.getAttribute('aria-expanded'),
      arrow: getComputedStyle(toggle.querySelector('[aria-hidden]'), '::before').content,
      hidden: document.querySelector('th[data-grade-test-task-column="long"]').hidden };
  });
  assert.equal(before.expanded, 'false');
  assert.equal(before.arrow, '"▸"');
  assert.equal(before.addLabel, 'Item +');
  for (const layout of [wide, narrow]) {
    assert.equal(layout.expanded, 'true');
    assert.equal(layout.arrow, '"▾"');
    assert.equal(layout.toggleLabel, 'Items (2)');
    assert.ok(layout.group && layout.joined && layout.between && layout.atBottom && layout.maximaAligned && layout.clipped, JSON.stringify(layout));
    assert.equal(layout.editLabel, '…');
    assert.match(layout.editName, /Items bearbeiten.*1a/);
    assert.equal(layout.number, '1a.1');
    assert.equal(layout.title, longTitle);
    assert.ok(Math.abs(layout.height - before.height) < 1);
    assert.ok(layout.clamp >= 6, JSON.stringify(layout));
    assert.equal(layout.clamp, layout.linesAvailable);
    assert.equal(layout.hyphens, 'auto');
  }
  assert.equal(keyboardTooltip, longTitle);
  assert.deepEqual(editing, { opened: 'Items bearbeiten · Aufgabe 1a', expanded: 'true', itemCount: 'Items (2)', title: longTitle });
  assert.deepEqual(after, { expanded: 'false', arrow: '"▸"', hidden: true });
});

test('Ausgewählte LaTeX-Listen bleiben beim Neuimport und im Word-Erwartungshorizont zugeordnet', { timeout: 60000 }, async (t) => {
  const evaluate = await openDomBrowser(t);
  const result = await evaluate(async () => {
    const { createSubtaskHarness } = await import('/tests/helpers/grades-subtask-harness.mjs');
    const { readEwhDocx } = await import('/tests/helpers/ewh-docx.mjs');
    const { prepareDocxTemplate, createDocxFromPreparedTemplate } = await import('/src/shared/docx-template.js');
    const h = await createSubtaskHarness();
    const { app, course, students, content, reset } = h;
    const source = [
      '\\begin{Aufgabe}',
      'Erste Aufgabe.',
      '\\end{Aufgabe}',
      '\\begin{Aufgabe}',
      '\\begin{itemize}\\item Gemeinsame Hinweise\\end{itemize}',
      '\\begin{tasks}',
      '\\task Beschreibe den Ansatz.',
      '\\liniert[4]{',
      '\\begin{itemize}',
      '\\item $x^2$ als Ansatz \\lsg{Lösungstext} (1 BE)',
      '\\item Rechenweg \\begin{itemize}\\item Zwischenschritt\\end{itemize} (2.5 BE)',
      '\\end{itemize}',
      '}',
      '\\begin{itemize}\\item Optionaler Hinweis\\end{itemize}',
      '\\lsg{\\begin{itemize}\\item Lösungshinweis\\end{itemize}}',
      '\\end{tasks}',
      '\\end{Aufgabe}',
    ].join('\n');
    const templateBytes = new Uint8Array(await (await fetch('/src/modules/grades/expectation-horizon-template.docx')).arrayBuffer());
    reset([{ id: 'plain', maxBe: 4 }, { id: 'main', subTasks: [{ id: 'part', afb: 'I' }] }]);
    const context = () => ({ ready: true, course, students, values: app.gradesEntryDraft });
    app.expectationHorizonIncludeLatexSolutions = true;
    app.getExpectationHorizonCourseContext = context;
    app.getCurrentExpectationHorizonTemplateBytes = async () => app.expectationHorizonTemplateFile?.bytes || templateBytes;
    app.getCurrentExpectationHorizonTemplateName = () => 'EWH.docx';
    app.setExpectationHorizonFileName = () => {};
    app.syncExpectationHorizonGenerateState = () => {};
    app.yieldToBrowser = async () => {};
    let status;
    app.setExpectationHorizonStatus = (message) => { status = message; };
    const importSource = async ({ reimport = false } = {}) => {
      const dialogReady = new Promise((resolve) => {
        const observer = new MutationObserver(() => {
          const dialog = document.querySelector('.grade-test-items-dialog[open]');
          if (!dialog) return;
          observer.disconnect();
          resolve(dialog);
        });
        observer.observe(document.body, { childList: true });
      });
      const pending = app.addExpectationHorizonLatexFileToTemplate(new File([source], 'Aufgaben.tex', { type: 'text/plain' }));
      const dialog = await Promise.race([dialogReady, pending.then(() => { throw new Error(status); })]);
      const actions = [...dialog.querySelectorAll('.grade-test-items-dialog-actions > button')].map((button) => button.textContent);
      const checkboxes = [...dialog.querySelectorAll('input[type="checkbox"]')];
      const selection = checkboxes.map(({ checked, disabled }) => [checked, disabled]);
      const maxima = [...dialog.querySelectorAll('input[inputmode="decimal"]')];
      const values = maxima.map(({ value }) => value);
      let blocked = false;
      checkboxes[1].click();
      const submit = dialog.querySelector('[value="apply"]');
      if (reimport) {
        dialog.querySelectorAll('textarea')[1].value = '- Rechenweg mit Zwischenschritt';
        maxima[1].value = '0,5';
        submit.click();
        blocked = dialog.open && document.activeElement === maxima[1] && maxima[1].getAttribute('aria-invalid') === 'true';
        maxima[1].value = '2,5';
      }
      submit.click();
      const accepted = await pending;
      return { accepted, selection, status, values, blocked, actions };
    };
    const initial = await importSource();
    if (!initial.accepted) throw new Error(status);
    const imported = await readEwhDocx(app.expectationHorizonTemplateFile.bytes);
    const initialItems = app.gradesEntryDraft.testTasks[1].subTasks[0].items;
    const before = initialItems.map((item) => item.id);
    for (const [index, id] of before.entries()) {
      content.querySelector(`[data-grade-test-task-field="maxBe"][data-task-id="${id}"]`).value = String(index + 1);
      h.input(id).value = ['0', '1,5'][index];
    }
    app.commitVisibleGradeInputs({ requireTestTaskValues: true });
    app.expectationHorizonIncludeLatexSolutions = false;
    const second = await importSource({ reimport: true });
    const after = app.gradesEntryDraft.testTasks[1].subTasks[0].items.map((item) => item.id);
    const saved = app.gradesEntryDraft.entries[students[0].id].testScores;
    const download = await app.buildCurrentExpectationHorizonDialogTemplateDownload();
    const [record] = await app.buildExpectationHorizonStudentRecords(context(), {
      includePercentile: false,
      includePercentBoundaries: false,
      includeExpectedPerformanceCompetences: false,
    });
    const prepared = await prepareDocxTemplate(app.expectationHorizonTemplateFile.bytes);
    const documentEntry = prepared.entries.find(({ name }) => name === 'word/document.xml');
    const xml = new DOMParser().parseFromString(new TextDecoder().decode(documentEntry.data), 'application/xml');
    const namespace = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';
    const itemRow = xml.getElementsByTagNameNS(namespace, 'tbl')[0].getElementsByTagNameNS(namespace, 'tr')[3];
    const itemText = itemRow.getElementsByTagNameNS(namespace, 'tc')[1];
    const properties = itemText.getElementsByTagNameNS(namespace, 'pPr')[0];
    const oldIndent = xml.createElementNS(namespace, 'w:ind');
    oldIndent.setAttributeNS(namespace, 'w:left', '200');
    properties.prepend(oldIndent);
    documentEntry.data = new TextEncoder().encode(new XMLSerializer().serializeToString(xml));
    const bytes = await createDocxFromPreparedTemplate(prepared, record.replacements, {
      tableColumnReplacements: record.tableColumnReplacements,
    });
    const unscored = await readEwhDocx(download.bytes);
    const scored = await readEwhDocx(bytes);
    const withItemsDraft = app.gradesEntryDraft;
    const tasksWithoutItems = structuredClone(withItemsDraft.testTasks);
    const partWithoutItems = tasksWithoutItems[1].subTasks[0];
    delete partWithoutItems.items;
    partWithoutItems.maxBe = 3.5;
    if (!app.updateGradeTestContextTasks(tasksWithoutItems)) throw new Error('Item-Struktur konnte nicht entfernt werden');
    const withoutItems = await readEwhDocx((await app.buildCurrentExpectationHorizonDialogTemplateDownload()).bytes);
    app.gradesEntryDraft = withItemsDraft;
    const custom = await createDocxFromPreparedTemplate(await prepareDocxTemplate(templateBytes), {}, {
      tableColumnReplacements: [{ header: 'Erwartete Prüfungsleistungen', values: ['Eigener Text 1', 'Eigener Text 2'] }],
    });
    app.getCurrentExpectationHorizonTemplateBytes = async () => custom;
    app.gradesEntryDraft.expectationHorizonTemplateFile = null;
    const customResult = await readEwhDocx((await app.buildCurrentExpectationHorizonDialogTemplateDownload()).bytes);
    app.gradesEntryDraft.testTasks = [
      { id: 'plain', maxBe: 4, afb: 'II', items: [{ id: 'criterion', maxBe: 4, title: 'Rechenweg erklären' }] },
    ];
    const rootWithItem = await readEwhDocx((await app.buildCurrentExpectationHorizonDialogTemplateDownload()).bytes);
    const conflictDraft = { testTasks: [{ id: 'simple', maxBe: 4 }], entries: { 1: { testScores: { simple: 0 } } } };
    let conflict;
    try {
      app.planExpectationHorizonLatexGradeTasks([{ itemDefinitions: [[{ importKey: 'key', title: 'Kriterium' }]] }], conflictDraft, true);
    } catch (error) {
      conflict = error.message;
    }
    return { initial, initialItems, imported: imported.rows, second, before, after, saved, unscored: unscored.rows, scored: scored.rows,
      custom: customResult.rows, math: scored.math, conflict,
      rowLayouts: [imported, unscored, scored].map(({ rowLayouts }) => rowLayouts),
      withoutItems, rootWithItem,
      itemIndents: [imported, unscored, scored].map(({ performanceIndents }) => performanceIndents.slice(3, 5)) };
  });
  assert.equal(result.initial.accepted, true);
  assert.deepEqual(result.initial.actions, ['Abbrechen', 'Importieren']);
  assert.deepEqual(result.initial.selection, [[true, false], [true, false]]);
  assert.deepEqual(result.initial.values, ['1', '2,5', '']);
  assert.deepEqual(result.initialItems.map(({ maxBe }) => maxBe), [1, 2.5]);
  assert.ok(result.initialItems.every(({ title }) => !title.includes(' BE)')));
  assert.equal(result.second.accepted, true);
  assert.deepEqual(result.second.selection, [[true, true], [true, false]]);
  assert.deepEqual(result.second.values, ['1', '2', '']);
  assert.equal(result.second.blocked, true);
  assert.deepEqual(result.before, result.after);
  assert.deepEqual(result.saved, { [result.after[0]]: 0, [result.after[1]]: 1.5 });
  assert.match(result.conflict, /BE2 als Gesamtwert/);
  assert.match(result.scored[2][1], /Gemeinsame Hinweise.*Beschreibe den Ansatz.*Optionaler Hinweis/);
  assert.doesNotMatch(result.scored[2][1], /Rechenweg|Lösungshinweis/);
  assert.doesNotMatch(result.scored[3][1], /Lösungstext|1 BE/);
  assert.equal(result.scored[4][1], '- Rechenweg mit Zwischenschritt');
  assert.ok(result.math[2] > 0);
  assert.deepEqual(result.scored.slice(1).map(([label, , afb, be1, be2]) => [label, afb, be1, be2]), [
    ['(1)', '', '4', ''], ['(2a)', 'I', '3,5', '1,5'], ['2a.1', '', '1', '0'],
    ['2a.2', '', '2,5', '1,5'], ['∑', '', '7,5', '1,5'],
  ]);
  for (const rows of [result.imported, result.unscored, result.scored]) {
    assert.deepEqual(rows.slice(3, 5).map((row) => row[0]), ['2a.1', '2a.2']);
    assert.match(rows[3][1], /^- .*Ansatz/);
    assert.match(rows[4][1], /^- Rechenweg/);
  }
  assert.deepEqual(result.itemIndents, [[[], []], [[], []], [[], []]]);
  for (const rows of result.rowLayouts) {
    assert.deepEqual(rows[1].fills, Array(5).fill(null));
    assert.deepEqual(rows[2].fills, Array(5).fill('F2F2F2'));
    assert.deepEqual(rows[2].spans, [1, 1, 1, 1, 1]);
    for (const row of rows.slice(3, 5)) {
      assert.deepEqual(row.spans, [1, 2, 1, 1]);
      assert.deepEqual(row.fills, Array(4).fill(null));
      assert.equal(row.widths[1], rows[2].widths[1] + rows[2].widths[2]);
      assert.ok(row.performanceAlignment.length && row.performanceAlignment.every((value) => value === 'left'));
    }
    assert.deepEqual(rows.at(-1).fills, Array(5).fill('D9D9D9'));
  }
  assert.deepEqual(result.withoutItems.rows.map((row) => row[0]), ['Nr.', '(1)', '(2a)', '∑']);
  assert.deepEqual(result.withoutItems.rowLayouts[2].fills, Array(5).fill(null));
  assert.deepEqual(result.rootWithItem.rows[1].slice(0, 4), ['(1)', 'Eigener Text 1', 'II', '4']);
  assert.deepEqual(result.rootWithItem.rowLayouts[1].fills, Array(5).fill('F2F2F2'));
  assert.deepEqual(result.rootWithItem.rowLayouts[2].spans, [1, 2, 1, 1]);
  assert.deepEqual(result.unscored.slice(1, -1).map((row) => row[4]), ['', '', '', '']);
  assert.deepEqual(result.custom.slice(1, 3).map((row) => row[1]), ['Eigener Text 1', 'Eigener Text 2']);
  assert.match(result.custom[3][1], /Ansatz/);
});

test('LaTeX-Items und BE1 lassen sich vor der Übernahme bearbeiten, auch mit älteren Import-Schlüsseln', { timeout: 60000 }, async (t) => {
  const evaluate = await openDomBrowser(t, { viewport: { width: 420, height: 680 } });
  const result = await evaluate(async () => {
    const { GradesApp } = await import('/src/modules/grades/app.js?dom-test');
    const app = Object.create(GradesApp.prototype);
    const source = [
      '\\begin{Aufgabe}[BE: 4]',
      'Bearbeite die erste Aufgabe.',
      '\\liniert[4]{\\begin{itemize}',
      ...['A', 'B', 'C', 'D'].map((name) => `\\item Kriterium ${name} (1 BE)`),
      '\\end{itemize}}',
      '\\end{Aufgabe}',
      '\\begin{Aufgabe}[BE: 6]',
      'Bearbeite die zweite Aufgabe.',
      '\\liniert{\\begin{itemize}',
      ...['A', 'B', 'C', 'D', 'E'].map((name, index) => `\\item Teil ${name} (${index === 4 ? 2 : 1} BE)`),
      '\\end{itemize}}',
      '\\end{Aufgabe}',
    ].join('\n');
    const draft = { testTasks: [{ id: 'plain', maxBe: 4 }, { id: 'with-items', items: [
      { id: 'legacy', title: 'Teil E (3 BE)', importKey: JSON.stringify([0, 4, 'Teil E (3 BE)']), maxBe: 2 },
    ] }], entries: { 1: { testScores: { legacy: 1.5 } } } };
    const original = JSON.stringify(draft);
    const open = () => {
      const entries = app.extractExpectationHorizonLatexTaskEntries(source, { includeSolutions: false });
      const pending = app.selectExpectationHorizonLatexItems(entries, draft, { includeSolutions: false, shouldUpdateTable: true });
      const dialog = document.querySelector('.grade-test-items-dialog[open]');
      const groups = [...dialog.querySelectorAll('fieldset')];
      const fields = groups.map((group) => [...group.querySelectorAll('input[inputmode="decimal"]')]);
      return { entries, pending, dialog, groups, fields };
    };
    const cancelled = open();
    const initial = cancelled.fields.map((fields) => fields.map(({ value }) => value));
    const legacyTitle = cancelled.groups[1].querySelectorAll('textarea')[4].value;
    cancelled.fields[0][0].value = '3';
    cancelled.dialog.querySelector('button').click();
    const aborted = !await cancelled.pending && original === JSON.stringify(draft);
    const next = open();
    next.groups[0].querySelector('textarea').value = 'Präzisiertes Kriterium';
    next.fields[0][1].value = '';
    const legacyField = next.fields[1][4];
    legacyField.value = '1';
    const submit = next.dialog.querySelector('[value="apply"]');
    submit.click();
    const blocked = next.dialog.open && legacyField.validationMessage.includes('1,5');
    legacyField.value = '1,5';
    const newField = next.fields[0][0];
    newField.value = '1,3';
    submit.click();
    const fractionalBeRejected = next.dialog.open && document.activeElement === newField;
    newField.value = '1';
    submit.click();
    const accepted = await next.pending;
    const { gradeTasks } = app.planExpectationHorizonLatexGradeTasks(next.entries, draft, true);
    return { initial, legacyTitle, aborted, blocked, fractionalBeRejected, accepted, gradeTasks, scores: draft.entries[1].testScores };
  });
  assert.deepEqual(result.initial, [['1', '1', '1', '1'], ['1', '1', '1', '1', '2']]);
  assert.equal(result.legacyTitle, 'Teil E');
  assert.ok(result.aborted && result.blocked && result.fractionalBeRejected && result.accepted);
  assert.deepEqual(result.gradeTasks[0].items.map(({ maxBe }) => maxBe), [1, null, 1, 1]);
  assert.equal(result.gradeTasks[0].items[0].title, 'Präzisiertes Kriterium');
  assert.equal(result.gradeTasks[0].items[0].content, undefined);
  assert.equal(result.gradeTasks[1].items.length, 5);
  const legacy = result.gradeTasks[1].items.find(({ id }) => id === 'legacy');
  assert.equal(legacy.maxBe, 1.5);
  assert.equal(legacy.title, 'Teil E');
  assert.deepEqual(result.scores, { legacy: 1.5 });
});
