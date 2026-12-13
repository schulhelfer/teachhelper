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
    const edit = click(content.querySelector('[data-grade-test-manage-items="group"]'));
    const dialog = document.querySelector('.grade-test-items-dialog[open]');
    const groups = [...dialog.querySelectorAll('fieldset')];
    const add = groups[0].querySelector('button[aria-label="Item hinzufügen"]');
    const addInitiallyFocused = document.activeElement === add;
    const lockedGroup = groups[1].textContent.includes('BE2 ist bereits als Gesamtwert eingetragen.')
      && !groups[1].querySelector('input, button');
    add.click();
    const icons = [...dialog.querySelectorAll('button')].map((button) => (
      [button.textContent, button.getAttribute('aria-label'), button.dataset.tooltip]
    ));
    const inputLabels = [...dialog.querySelectorAll('input')].map((field) => field.getAttribute('aria-label'));
    const firstItem = dialog.querySelector('input');
    const initiallyFocused = addInitiallyFocused && document.activeElement === firstItem;
    const noVisibleLabel = !dialog.textContent.includes('Bezeichnung');
    const actionsInHeader = Boolean(dialog.querySelector('.dialog-header > .grade-test-items-dialog-actions'));
    firstItem.value = 'Ansatz';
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
      icons, inputLabels, initiallyFocused, noVisibleLabel, actionsInHeader, addedItemFocused, removedItem, blockedBlankItem, lockedGroup,
      reopenedCollapsed: ids.every(hidden) && hidden('one') };
  });
  assert.deepEqual(result.icons, [
    ['❌', 'Abbrechen', 'Abbrechen'],
    ['✔️', 'Übernehmen', 'Übernehmen'],
    ['🗑️', 'Item entfernen', 'Item entfernen'],
    ['+', 'Item hinzufügen', 'Item hinzufügen'],
  ]);
  assert.deepEqual(result.inputLabels, ['Bezeichnung für Item 1']);
  assert.ok(result.initiallyFocused && result.noVisibleLabel && result.actionsInHeader && result.lockedGroup);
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

test('Die Sidebar klappt alle Items und Teilaufgaben auf und schützt ungültige BE-Eingaben', { timeout: 60000 }, async (t) => {
  const evaluate = await openDomBrowser(t);
  await evaluate(async () => {
    const { createSubtaskHarness } = await import('/tests/helpers/grades-subtask-harness.mjs');
    const h = await createSubtaskHarness();
    const { app, content, students, reset } = h;
    const html = await (await fetch('/src/modules/grades/app.html')).text();
    const page = new DOMParser().parseFromString(html, 'text/html');
    const addControl = (id) => {
      const label = document.importNode(page.getElementById(id).closest('label'), true);
      document.body.prepend(label);
      return label.querySelector('input');
    };
    const items = addControl('sidebar-grade-expand-items');
    const subTasks = addControl('sidebar-grade-expand-subtasks');
    await new Promise((resolve, reject) => {
      const style = document.createElement('link');
      style.rel = 'stylesheet';
      style.href = '/src/modules/grades/app.css';
      style.onload = resolve;
      style.onerror = reject;
      document.head.append(style);
    });
    app.refs.sidebarGradeExpandItems = items;
    app.refs.sidebarGradeExpandSubTasks = subTasks;
    app.shellTabContext = 'grades';
    app.isGradeSidebarVaultInaccessible = () => false;
    app.bindGradeTestExpansionEvents();
    const tasks = [
      { id: 'first', subTasks: [{ id: 'part-a', items: [{ id: 'item-a', title: 'Kriterium A', maxBe: 2 }] }] },
      { id: 'second', subTasks: [{ id: 'part-b', items: [{ id: 'item-b', title: 'Kriterium B', maxBe: 2 }] }] },
      { id: 'third', subTasks: [{ id: 'part-c', maxBe: 2 }] },
      { id: 'plain', items: [{ id: 'item-plain', title: 'Kriterium C', maxBe: 2 }] },
    ];
    reset(tasks, { [students[0].id]: { testScores: { 'item-a': 1, 'item-b': 1, 'item-plain': 1 } } });
    app.updateSidebarGradeTestExpansionState();
    const state = () => ({
      items: [...content.querySelectorAll('th[data-grade-test-item-of]:not([hidden])')].map((cell) => cell.dataset.gradeTestTaskColumn),
      subTasks: [...content.querySelectorAll('[data-grade-test-toggle-subtasks][aria-expanded="true"]')]
        .map((button) => button.dataset.gradeTestToggleSubtasks),
      checked: [items.checked, subTasks.checked],
    });
    window.expansionFixture = { h, tasks, items, subTasks, state, originalDraft: JSON.stringify(app.gradesEntryDraft) };
    subTasks.focus();
  });
  const initial = await evaluate(() => {
    const { items, subTasks, state } = window.expansionFixture;
    return { state: state(), controls: [items, subTasks].map((input) => [input.closest('label').textContent.trim(), input.disabled]) };
  });
  assert.deepEqual(initial, {
    state: { items: [], subTasks: ['first', 'second', 'third'], checked: [false, true] },
    controls: [['Alle Items ausklappen', false], ['Alle Teilaufgaben ausklappen', false]],
  });
  await evaluate.dispatchKeyEvent({ type: 'keyDown', key: ' ', code: 'Space', windowsVirtualKeyCode: 32 });
  await evaluate.dispatchKeyEvent({ type: 'keyUp', key: ' ', code: 'Space', windowsVirtualKeyCode: 32 });
  const collapsed = await evaluate(() => window.expansionFixture.state());
  assert.deepEqual(collapsed, { items: [], subTasks: [], checked: [false, false] });
  const pointer = await evaluate(() => {
    const box = window.expansionFixture.items.getBoundingClientRect();
    return { x: box.left + box.width / 2, y: box.top + box.height / 2, button: 'left', clickCount: 1 };
  });
  await evaluate.dispatchMouseEvent({ ...pointer, type: 'mousePressed' });
  await evaluate.dispatchMouseEvent({ ...pointer, type: 'mouseReleased' });

  const result = await evaluate(async () => {
    const { h, tasks, items, subTasks, state, originalDraft } = window.expansionFixture;
    const { app, content, input, click, store, courseId, categoryId, render } = h;
    const toggleItem = (id) => click(content.querySelector(`[data-grade-test-items="${id}"]`));
    const allItems = state();
    await toggleItem('part-a');
    const someItems = state();
    await toggleItem('part-a');
    const reopenedItem = state();
    subTasks.click();
    const allSubTasks = state();
    subTasks.click();
    const plainOnly = state();
    subTasks.click();
    const restored = state();
    const draftUnchanged = !app.gradesEntryDraftDirty && originalDraft === JSON.stringify(app.gradesEntryDraft);

    const invalid = input('item-a');
    invalid.value = '3';
    app.commitGradeCellInput(invalid);
    items.click();
    const blockedItems = { state: state(), focused: document.activeElement === invalid };
    subTasks.click();
    const blockedSubTasks = { state: state(), focused: document.activeElement === invalid };
    invalid.value = '1';
    app.commitGradeCellInput(invalid);
    items.click();
    const closedItems = state();
    await toggleItem('part-a');
    await toggleItem('plain');
    const singleItemGroup = state();

    items.click();
    subTasks.click();
    app.selectedGradesEntryAssessmentId = store.createGradeAssessment(courseId, {
      mode: 'test', title: 'Weitere BE-Leistung', categoryId, halfYear: 'h1', testTasks: tasks,
    });
    app.gradesEntryDraft = null;
    render();
    app.updateSidebarGradeTestExpansionState();
    const newAssessment = state();
    h.reset([{ id: 'simple', maxBe: 2 }]);
    app.updateSidebarGradeTestExpansionState();
    const noGroups = [items.disabled, subTasks.disabled];
    app.gradesSubView = 'overview';
    app.updateSidebarGradeTestExpansionState();
    const hiddenInOverview = items.closest('label').hidden && subTasks.closest('label').hidden;
    return { allItems, someItems, reopenedItem, allSubTasks, plainOnly, restored, draftUnchanged,
      blockedItems, blockedSubTasks, closedItems, singleItemGroup, newAssessment, noGroups, hiddenInOverview };
  });
  const allItems = { items: ['item-a', 'item-b', 'item-plain'], subTasks: ['first', 'second'], checked: [true, false] };
  const allOpen = { ...allItems, subTasks: ['first', 'second', 'third'], checked: [true, true] };
  assert.deepEqual(result.allItems, allItems);
  assert.deepEqual(result.someItems, { ...allItems, items: ['item-b', 'item-plain'], checked: [false, false] });
  assert.deepEqual(result.reopenedItem, allItems);
  assert.deepEqual(result.allSubTasks, allOpen);
  assert.deepEqual(result.plainOnly, { items: ['item-plain'], subTasks: [], checked: [false, false] });
  assert.deepEqual(result.restored, allOpen);
  assert.deepEqual(result.blockedItems, { state: allOpen, focused: true });
  assert.deepEqual(result.blockedSubTasks, { state: allOpen, focused: true });
  assert.deepEqual(result.closedItems, initial.state);
  assert.deepEqual(result.singleItemGroup, { ...initial.state, items: ['item-plain'] });
  assert.deepEqual(result.newAssessment, initial.state);
  assert.deepEqual(result.noGroups, [true, true]);
  assert.ok(result.draftUnchanged && result.hiddenInOverview);
});

test('Item-Spalten blenden ein und aus und lassen sich währenddessen umschalten', { timeout: 60000 }, async (t) => {
  const evaluate = await openDomBrowser(t);
  await evaluate.setReducedMotion('no-preference');
  const animated = await evaluate(async () => {
    const { createSubtaskHarness } = await import('/tests/helpers/grades-subtask-harness.mjs');
    const { app, content, input, reset, click } = await createSubtaskHarness();
    const html = await (await fetch('/src/modules/grades/app.html')).text();
    const page = new DOMParser().parseFromString(html, 'text/html');
    const label = document.importNode(page.getElementById('sidebar-grade-expand-items').closest('label'), true);
    document.body.prepend(label);
    const allItems = label.querySelector('input');
    app.refs.sidebarGradeExpandItems = allItems;
    app.shellTabContext = 'grades';
    app.isGradeSidebarVaultInaccessible = () => false;
    app.bindGradeTestExpansionEvents();
    await new Promise((resolve, reject) => {
      const style = document.createElement('link');
      style.rel = 'stylesheet';
      style.href = '/src/modules/grades/app.css';
      style.onload = resolve;
      style.onerror = reject;
      document.head.append(style);
    });
    reset([
      { id: 'a', items: [{ id: 'item-a', title: 'Kriterium A', maxBe: 2 }] },
      { id: 'b', items: [{ id: 'item-b', title: 'Kriterium B', maxBe: 2 }] },
    ]);
    app.updateSidebarGradeTestExpansionState();
    const toggle = content.querySelector('[data-grade-test-items="a"]');
    const score = input('item-a');
    const cell = score.closest('td');
    const otherCell = input('item-b').closest('td');
    const frame = () => new Promise(requestAnimationFrame);
    const hasOpacityTransition = (element) => element.getAnimations().some((animation) => animation.transitionProperty === 'opacity');
    const finishFades = async () => {
      for (const animation of content.getAnimations({ subtree: true })) animation.finish();
      await frame();
      await frame();
    };
    const scrollbarDisplays = [];
    app.updateGradesEntryTableStickyScrollbar = () => scrollbarDisplays.push(getComputedStyle(cell).display);
    const initiallyHidden = getComputedStyle(cell).display === 'none' && cell.getAnimations().length === 0;
    await click(toggle);
    const fadesIn = hasOpacityTransition(cell);
    await finishFades();

    score.value = '3';
    app.commitGradeCellInput(score);
    await click(toggle);
    const invalidStaysVisible = !cell.hidden && document.activeElement === score && !hasOpacityTransition(cell);
    score.value = '';
    app.commitGradeCellInput(score);
    toggle.focus();
    await click(toggle);
    const fadesOut = cell.hidden && getComputedStyle(cell).display === 'table-cell' && hasOpacityTransition(cell);
    score.focus();
    const removedFromNavigation = cell.inert && document.activeElement !== score && !app.getNavigableGradeInputs(score).includes(score);
    for (const animation of cell.getAnimations()) animation.currentTime = 70;
    const opacityDuringFade = Number(getComputedStyle(cell).opacity);
    await click(toggle);
    const opacityAfterReversal = Number(getComputedStyle(cell).opacity);
    const reopens = !cell.hidden && !cell.inert && toggle.getAttribute('aria-expanded') === 'true';
    await finishFades();
    await click(toggle);
    await finishFades();
    const collapsedAfterFade = getComputedStyle(cell).display === 'none' && scrollbarDisplays.at(-1) === 'none';

    allItems.click();
    const bulkFadesIn = hasOpacityTransition(cell) && hasOpacityTransition(otherCell) && allItems.checked;
    await finishFades();
    allItems.click();
    const bulkFadesOut = hasOpacityTransition(cell) && hasOpacityTransition(otherCell) && !allItems.checked;
    await finishFades();
    window.itemFadeFixture = { allItems, cell, otherCell };
    return { initiallyHidden, fadesIn, invalidStaysVisible, fadesOut, removedFromNavigation,
      opacityDuringFade, opacityAfterReversal, reopens, collapsedAfterFade, bulkFadesIn, bulkFadesOut };
  });
  assert.ok(animated.initiallyHidden && animated.fadesIn && animated.fadesOut, JSON.stringify(animated));
  assert.ok(animated.invalidStaysVisible && animated.removedFromNavigation && animated.reopens, JSON.stringify(animated));
  assert.ok(animated.opacityDuringFade > 0 && animated.opacityDuringFade < 1);
  assert.ok(Math.abs(animated.opacityAfterReversal - animated.opacityDuringFade) < 0.2, JSON.stringify(animated));
  assert.ok(animated.collapsedAfterFade && animated.bulkFadesIn && animated.bulkFadesOut, JSON.stringify(animated));

  await evaluate.setReducedMotion('reduce');
  const reduced = await evaluate(() => {
    const { allItems, cell, otherCell } = window.itemFadeFixture;
    const transitions = () => cell.getAnimations().length + otherCell.getAnimations().length;
    allItems.click();
    const open = getComputedStyle(cell).display === 'table-cell' && transitions() === 0;
    allItems.click();
    return { open, closed: getComputedStyle(cell).display === 'none' && transitions() === 0 };
  });
  assert.deepEqual(reduced, { open: true, closed: true });
});

test('Der Item-Dialog übernimmt ausstehende BE-Eingaben und öffnet unveränderte Leistungen ohne Änderung', { timeout: 60000 }, async (t) => {
  const evaluate = await openDomBrowser(t);
  const result = await evaluate(async () => {
    const { createSubtaskHarness } = await import('/tests/helpers/grades-subtask-harness.mjs');
    const { app, content, students, reset, click, input } = await createSubtaskHarness();
    const studentId = students[0].id;
    reset([
      { id: 'plain', maxBe: 2 },
      { id: 'target', items: [{ id: 'item', title: 'Kriterium', maxBe: 2 }] },
    ], { [studentId]: { testScores: { plain: 1, item: 1 } } });
    const open = () => click(content.querySelector('[data-grade-test-manage-items="target"]'));
    const openAndCancel = async () => {
      const done = open();
      document.querySelector('.grade-test-items-dialog[open] [aria-label="Abbrechen"]').click();
      await done;
    };
    const ratio = () => content.querySelector(`[data-grade-test-ratio-student="${studentId}"]`).textContent;
    await openAndCancel();
    const unchanged = !app.gradesEntryDraftDirty;
    const score = input('plain');
    score.value = '1,5';
    await openAndCancel();
    const committedScore = app.gradesEntryDraft.entries[studentId].testScores.plain;
    const refreshedScore = ratio();
    content.querySelector('[data-grade-test-task-field="maxBe"][data-task-id="plain"]').value = '3';
    await openAndCancel();
    const committedMax = app.gradesEntryDraft.testTasks[0].maxBe;
    const refreshedMax = ratio();
    score.value = '4';
    await open();
    const blockedInvalid = !document.querySelector('.grade-test-items-dialog[open]')
      && score.getAttribute('aria-invalid') === 'true' && document.activeElement === score;
    return { unchanged, committedScore, committedMax, refreshedScore, refreshedMax, blockedInvalid };
  });
  assert.ok(result.unchanged && result.blockedInvalid);
  assert.equal(result.committedScore, 1.5);
  assert.equal(result.committedMax, 3);
  assert.match(result.refreshedScore, /^2,5 \/ 4 /);
  assert.match(result.refreshedMax, /^2,5 \/ 5 /);
});

test('Items werden im Gesamtkopf bearbeitet und Item-Spalten kürzen lange Texte', { timeout: 60000 }, async (t) => {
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
      { id: 'group', subTasks: [
        { id: 'part', items: [
          { id: 'long', title, maxBe: 2 },
          { id: 'short', title: 'Zusätzliches Kriterium mit einer längeren Bezeichnung für den Umbruch', maxBe: 1 },
        ] },
        { id: 'second', items: [{ id: 'second-item', title: 'Zweites Kriterium', maxBe: 1 }] },
      ] },
      { id: 'plain', maxBe: 4 },
      { id: 'single', items: [{ id: 'single-item', title: 'Eigenständiges Kriterium', maxBe: 1 }] },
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
    const edit = document.querySelector('[data-grade-test-manage-items="group"]');
    const singleToggle = document.querySelector('[data-grade-test-items="single"]');
    const singleEdit = document.querySelector('[data-grade-test-manage-items="single"]');
    const singleToggleBox = singleToggle.getBoundingClientRect();
    const singleEditBox = singleEdit.getBoundingClientRect();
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
      centralEditor: edit.closest('th[data-grade-test-group="group"]') !== null,
      detailEditors: document.querySelectorAll('th[data-grade-test-parent-task] [data-grade-test-manage-items]').length,
      editLabel: edit.textContent,
      editName: edit.getAttribute('aria-label'),
      singleJoined: singleToggle.parentElement === singleEdit.parentElement
        && Math.abs(singleToggleBox.right - singleEditBox.left) < 1
        && Math.abs(singleToggleBox.top - singleEditBox.top) < 1,
      singleEditLabel: singleEdit.textContent,
      singleEditName: singleEdit.getAttribute('aria-label'),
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
  await evaluate(() => document.querySelector('[data-grade-test-manage-items="group"]').focus());
  await pressSpace();
  const editing = await evaluate(async () => {
    const dialog = document.querySelector('.grade-test-items-dialog[open]');
    if (!dialog) return null;
    const closed = new Promise((resolve) => dialog.addEventListener('close', resolve, { once: true }));
    const groups = [...dialog.querySelectorAll('fieldset')];
    groups[0].querySelector('input').value = 'Verworfene Bezeichnung';
    [...groups[0].querySelectorAll('button[aria-label="Item entfernen"]')].at(-1).click();
    groups[1].querySelector('input').value = 'Ebenfalls verworfene Bezeichnung';
    dialog.querySelector('button[aria-label="Abbrechen"]').click();
    await closed;
    const toggle = document.querySelector('[data-grade-test-items="part"]');
    return {
      opened: dialog.getAttribute('aria-label'),
      sections: groups.map((group) => group.querySelector('legend').textContent),
      expanded: toggle.getAttribute('aria-expanded'),
      itemCount: document.querySelectorAll('th[data-grade-test-item-of="part"]').length,
      title: document.querySelector('th[data-grade-test-task-column="long"] .grade-test-item-title').textContent,
      secondTitle: document.querySelector('th[data-grade-test-task-column="second-item"] .grade-test-item-title').textContent,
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
  const saved = await evaluate(async () => {
    const buttonSelector = '[data-grade-test-manage-items="group"]';
    document.querySelector(buttonSelector).click();
    const dialog = document.querySelector('.grade-test-items-dialog[open]');
    const closed = new Promise((resolve) => dialog.addEventListener('close', resolve, { once: true }));
    const groups = [...dialog.querySelectorAll('fieldset')];
    groups[0].querySelector('input').value = 'Erstes überarbeitetes Kriterium';
    groups[1].querySelector('input').value = 'Zweites überarbeitetes Kriterium';
    dialog.querySelector('[value="apply"]').click();
    await closed;
    await new Promise(requestAnimationFrame);
    return {
      firstTitle: document.querySelector('th[data-grade-test-task-column="long"] .grade-test-item-title').textContent,
      secondTitle: document.querySelector('th[data-grade-test-task-column="second-item"] .grade-test-item-title').textContent,
      focused: document.activeElement === document.querySelector(buttonSelector),
    };
  });
  const single = await evaluate(() => {
    const toggle = document.querySelector('[data-grade-test-items="single"]');
    toggle.click();
    const itemVisible = !document.querySelector('th[data-grade-test-task-column="single-item"]').hidden;
    document.querySelector('[data-grade-test-manage-items="single"]').click();
    const dialog = document.querySelector('.grade-test-items-dialog[open]');
    const result = {
      itemVisible,
      opened: dialog.getAttribute('aria-label'),
      itemTitle: dialog.querySelector('input').value,
    };
    dialog.querySelector('button[aria-label="Abbrechen"]').click();
    return result;
  });
  assert.equal(before.expanded, 'false');
  assert.equal(before.arrow, '"▸"');
  assert.equal(before.addLabel, 'Item +');
  for (const layout of [wide, narrow]) {
    assert.equal(layout.expanded, 'true');
    assert.equal(layout.arrow, '"▾"');
    assert.equal(layout.toggleLabel, 'Items');
    assert.ok(layout.centralEditor && layout.between && layout.atBottom && layout.maximaAligned && layout.clipped, JSON.stringify(layout));
    assert.equal(layout.detailEditors, 0);
    assert.equal(layout.editLabel, 'Items ⚙︎');
    assert.equal(layout.editName, 'Items bearbeiten · Aufgabe 1');
    assert.equal(layout.singleJoined, true);
    assert.equal(layout.singleEditLabel, '⚙︎');
    assert.equal(layout.singleEditName, 'Items bearbeiten · Aufgabe 3');
    assert.equal(layout.number, '1a.1');
    assert.equal(layout.title, longTitle);
    assert.ok(Math.abs(layout.height - before.height) < 1);
    assert.ok(layout.clamp >= 6, JSON.stringify(layout));
    assert.equal(layout.clamp, layout.linesAvailable);
    assert.equal(layout.hyphens, 'auto');
  }
  assert.equal(keyboardTooltip, longTitle);
  assert.deepEqual(editing, {
    opened: 'Items bearbeiten · Aufgabe 1', sections: ['Teilaufgabe 1a', 'Teilaufgabe 1b'],
    expanded: 'true', itemCount: 2, title: longTitle, secondTitle: 'Zweites Kriterium',
  });
  assert.deepEqual(after, { expanded: 'false', arrow: '"▸"', hidden: true });
  assert.deepEqual(saved, { firstTitle: 'Erstes überarbeitetes Kriterium', secondTitle: 'Zweites überarbeitetes Kriterium', focused: true });
  assert.deepEqual(single, { itemVisible: true, opened: 'Items bearbeiten · Aufgabe 3', itemTitle: 'Eigenständiges Kriterium' });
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
    const legacyTemplate = await createDocxFromPreparedTemplate(prepared, {}, {
      tableColumnReplacements: record.tableColumnReplacements.map((replacement) => replacement.targetRowFormatting
        ? { ...replacement, targetRowFormatting: { ...replacement.targetRowFormatting, rowFills: [null, 'D9D9D9'] } }
        : replacement),
    });
    const unscored = await readEwhDocx(download.bytes);
    const scored = await readEwhDocx(bytes);
    const withItemsDraft = app.gradesEntryDraft;
    const tasksWithoutItems = structuredClone(withItemsDraft.testTasks);
    const partWithoutItems = tasksWithoutItems[1].subTasks[0];
    delete partWithoutItems.items;
    partWithoutItems.maxBe = 3.5;
    if (!app.updateGradeTestContextTasks(tasksWithoutItems)) throw new Error('Item-Struktur konnte nicht entfernt werden');
    app.getCurrentExpectationHorizonTemplateBytes = async () => download.bytes;
    const withoutItems = await readEwhDocx((await app.buildCurrentExpectationHorizonDialogTemplateDownload()).bytes);
    app.getCurrentExpectationHorizonTemplateBytes = async () => legacyTemplate;
    const legacyWithoutItems = await readEwhDocx((await app.buildCurrentExpectationHorizonDialogTemplateDownload()).bytes);
    app.getCurrentExpectationHorizonTemplateBytes = async () => templateBytes;
    const freshWithoutItems = await readEwhDocx((await app.buildCurrentExpectationHorizonDialogTemplateDownload()).bytes);
    const mixedTasks = [
      { id: 'plain-task', maxBe: 1 },
      { id: 'group', subTasks: [{ id: 'plain-part', maxBe: 2 }, { id: 'with-items', items: [{ id: 'criterion', maxBe: 1 }] }] },
    ];
    const mixed = await readEwhDocx(await createDocxFromPreparedTemplate(await prepareDocxTemplate(templateBytes), {}, {
      tableColumnReplacements: app.buildExpectationHorizonTaskTemplateColumnReplacements(mixedTasks),
    }));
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
      withoutItems, legacyWithoutItems, freshWithoutItems, mixed, rootWithItem,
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
    assert.deepEqual(rows[0].fills, Array(5).fill('A6A6A6'));
    assert.deepEqual(rows[1].fills, Array(5).fill('D9D9D9'));
    assert.deepEqual(rows[2].fills, Array(5).fill('F2F2F2'));
    assert.deepEqual(rows[2].spans, [1, 1, 1, 1, 1]);
    for (const row of rows.slice(3, 5)) {
      assert.deepEqual(row.spans, [1, 2, 1, 1]);
      assert.deepEqual(row.fills, Array(4).fill(null));
      assert.equal(row.widths[1], rows[2].widths[1] + rows[2].widths[2]);
      assert.ok(row.performanceAlignment.length && row.performanceAlignment.every((value) => value === 'left'));
    }
    assert.deepEqual(rows.at(-1).fills, Array(5).fill('A6A6A6'));
  }
  for (const doc of [result.withoutItems, result.legacyWithoutItems, result.freshWithoutItems]) {
    assert.deepEqual(doc.rows.map((row) => row[0]), ['Nr.', '(1)', '(2a)', '∑']);
    assert.deepEqual(doc.rowLayouts.slice(1, -1).map(({ fills }) => fills), [Array(5).fill(null), Array(5).fill(null)]);
  }
  assert.deepEqual(result.mixed.rows.map((row) => row[0]), ['Nr.', '(1)', '(2a)', '(2b)', '2b.1', '∑']);
  assert.deepEqual(result.mixed.rowLayouts.slice(1, -1).map(({ fills }) => fills), [
    Array(5).fill('D9D9D9'), Array(5).fill('F2F2F2'), Array(5).fill('F2F2F2'), Array(4).fill(null),
  ]);
  assert.deepEqual(result.rootWithItem.rows[1].slice(0, 4), ['(1)', 'Eigener Text 1', 'II', '4']);
  assert.deepEqual(result.rootWithItem.rowLayouts[1].fills, Array(5).fill('D9D9D9'));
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
