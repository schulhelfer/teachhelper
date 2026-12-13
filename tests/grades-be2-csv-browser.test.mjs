import assert from 'node:assert/strict';
import test from 'node:test';
import { openDomBrowser } from './helpers/dom-browser.mjs';

test('BE2-CSV imports into the current draft and persists through Speichern', { timeout: 60000 }, async (t) => {
  const evaluate = await openDomBrowser(t);
  const result = await evaluate(async () => {
    const [{ GradesApp }, { WorkspaceStore }, { WorkspaceRuntime }, { createWorkspacePublicApi }, markup] = await Promise.all([
      import('/src/modules/grades/app.js?dom-test'),
      import('/src/modules/workspace/store.js'),
      import('/src/modules/workspace/runtime.js'),
      import('/src/modules/workspace/public-api.js'),
      fetch('/src/modules/grades/app.html').then((response) => response.text()),
    ]);
    const page = new DOMParser().parseFromString(markup, 'text/html');
    const sidebar = page.querySelector('#sidebar-grade-privacy-actions');
    const panel = page.querySelector('#grades-entry-panel');
    const dialog = page.querySelector('#grade-be2-import-dialog');
    sidebar.hidden = false;
    document.body.replaceChildren(sidebar, panel, dialog);
    const button = sidebar.querySelector('#sidebar-grade-be2-import-btn');
    const form = dialog.querySelector('form');
    const fileInput = dialog.querySelector('input[type="file"]');
    const participants = dialog.querySelector('#grade-be2-import-participants');
    const selectAll = dialog.querySelector('#grade-be2-import-select-all');
    const deselectAll = dialog.querySelector('#grade-be2-import-deselect-all');
    const rowCount = dialog.querySelector('#grade-be2-import-row-count');
    const status = dialog.querySelector('#grade-be2-import-status');
    const content = panel.querySelector('#grades-entry-content');

    const store = new WorkspaceStore();
    const runtime = new WorkspaceRuntime(store, { eventTarget: new EventTarget() });
    runtime.isManualPersistenceMode = () => false;
    const year = store.getActiveSchoolYear();
    const courseId = store.createCourse(year.id, 'Testkurs', '#336699');
    const otherCourseId = store.createCourse(year.id, 'Zweiter Kurs', '#336699');
    const testTasks = [
      { id: 'plain', maxBe: 5, afb: 'I' },
      { id: 'bonus', maxBe: 2, afb: 'III', isBonus: true },
      { id: 'group', subTasks: [
        { id: 'part', maxBe: 3, afb: 'II' },
        { id: 'part-b', maxBe: 1 },
        { id: 'part-c', maxBe: 1 },
        { id: 'part-d', maxBe: 1 },
        { id: 'fine', afb: 'III', items: [
          { id: 'item-b', maxBe: 4 }, { id: 'item-c', maxBe: 1 }, { id: 'item-d', maxBe: 1 }, { id: 'item-a', maxBe: 2 },
        ] },
      ] },
    ];
    let assessmentId;
    await runtime.runGradeCourseMutation(courseId, () => {
      store.saveGradeStructure(courseId, [{ name: 'Leistungen', weight: 1 }]);
      store.replaceGradeStudentsForCourse(courseId, [
        { firstName: 'Lernperson C', lastName: 'Test A' },
        { firstName: 'Lernperson B', lastName: 'Test B' },
        { firstName: 'Lernperson A', lastName: 'Test C' },
      ]);
      const categoryId = store.getGradeStructureForPeriod(courseId, 'h1').categories[0].id;
      assessmentId = store.createGradeAssessment(courseId, { title: 'Testleistung', mode: 'test', halfYear: 'h1', categoryId, testTasks });
      const [student, absentStudent] = store.listGradeStudents(courseId);
      store.setGradeTestEntry(student.id, assessmentId, { plain: 4, part: 2, 'item-a': 1, 'item-b': 3, bonus: 1 }, {
        expectationHorizonComment: 'Individueller Kommentar',
      });
      store.setGradeTestEntry(absentStudent.id, assessmentId, { plain: 3 });
    }, { skipAutoSave: true });
    let bytes = (await runtime.buildContainer('seed')).bytes;
    const originalBytes = bytes;
    let writes = 0;
    runtime.commitPersistedVaultContainer(bytes);
    runtime.courseRepository.completeSave({ clearDeleted: true });
    runtime.isManualPersistenceMode = () => true;
    runtime.manualLoaded = true;
    runtime.persistence.downloadBytes = (value) => { bytes = value.slice(); writes += 1; };

    const api = createWorkspacePublicApi({ getStore: () => store, getRuntime: () => runtime, scope: 'grades' });
    const course = api.data.getCourse(courseId);
    const students = api.data.listGradeStudents(courseId);
    const [first, absent, last] = students;
    const assessment = api.data.getGradeAssessment(assessmentId);
    const baseline = api.data.createGradeAssessmentSnapshot(assessmentId);
    const messages = [];
    const app = Object.create(GradesApp.prototype);
    Object.assign(app, {
      store: api.data, workspaceClient: api, selectedCourseId: courseId, selectedGradesEntryAssessmentId: assessmentId,
      currentView: 'grades', gradesSubView: 'entry', shellTabContext: 'grades', gradeDeficitThreshold: 5, skippedGradeEntries: new Set(),
      refs: {
        gradesEntryPanel: panel, gradesEntryContent: content, sidebarGradeBe2ImportBtn: button,
        gradeBe2ImportDialog: dialog, gradeBe2ImportForm: form, gradeBe2ImportFile: fileInput,
        gradeBe2ImportParticipants: participants, gradeBe2ImportRowCount: rowCount, gradeBe2ImportStatus: status,
        gradeBe2ImportSelectAll: selectAll, gradeBe2ImportDeselectAll: deselectAll,
        gradeBe2ImportCancel: dialog.querySelector('#grade-be2-import-cancel'),
        gradeBe2ImportSubmit: dialog.querySelector('#grade-be2-import-submit'),
      },
      ensureGradeVaultReadyForGradesEntryMutation: () => true,
      confirmGradesEntryAssessmentDestructiveChanges: async () => true,
      showInfoMessage: async (message) => { messages.push(message); },
      notifyParentToast() {}, updateGradeVaultActionButtons() {}, dispatchGradesUnsavedState() {},
      renderGradesEntryDistributionOverlay() {}, syncSegmentControlSlideStates() {}, hideGradePicker() {},
      hideGradePrivacyOverlay() {}, hideGradesTitleDatePicker() {}, shouldShowGradeStudentPortraitPlaceholders: () => false,
      getGradeStudentPortraitUrl: () => '', updateGradesEntryTableStickyScrollbar() {}, bindGradesEntryTableScrollSync() {},
      openGradesOverviewForCourse: () => true, showGradeDeficitFollowUpsAfterSave() {},
    });
    Object.defineProperty(app, 'activeSchoolYear', { value: year });
    app.renderGradesView = () => {
      app.renderGradesEntryView(course, students, []);
      app.updateSidebarGradeTestExpansionState();
    };
    app.bindGradeBe2ImportEvents();
    app.renderGradesView();
    const open = () => {
      button.click();
      if (!dialog.open) throw new Error('BE2-Importdialog öffnet sich nicht.');
    };
    const includeFile = (text) => {
      const transfer = new DataTransfer();
      transfer.items.add(new File([text], 'be2.csv', { type: 'text/csv' }));
      fileInput.files = transfer.files;
      fileInput.dispatchEvent(new Event('change', { bubbles: true }));
      return fileInput.files[0];
    };
    const submit = app.submitGradeBe2Import.bind(app);
    let pendingImport;
    app.submitGradeBe2Import = () => (pendingImport = submit());
    const submitViaForm = () => {
      form.requestSubmit(app.refs.gradeBe2ImportSubmit);
      return pendingImport;
    };
    const draftState = () => JSON.stringify(app.gradesEntryDraft);
    const participantCheckboxes = () => [...participants.querySelectorAll('input[type="checkbox"]')];
    const participantRows = () => [...participants.querySelectorAll('label')].map((label) => label.lastElementChild.textContent);
    const before = draftState();
    open();
    const defaultAttendance = participantCheckboxes().map(({ checked }) => checked);
    const defaultRows = participantRows();
    const defaultRowCount = rowCount.textContent;
    const hasTemplateDownload = Boolean(dialog.querySelector('#grade-be2-import-template'));

    includeFile('3e.4\n""\n\n""');
    deselectAll.click();
    const disabledWithoutParticipants = app.refs.gradeBe2ImportSubmit.disabled && rowCount.textContent === '0 erwartete Datenzeilen'
      && participantCheckboxes().every(({ checked }) => !checked) && participantRows().every((row) => row === '');
    selectAll.click();
    const allParticipantsSelected = !app.refs.gradeBe2ImportSubmit.disabled && rowCount.textContent === defaultRowCount
      && participantCheckboxes().every(({ checked }) => checked);
    await submitViaForm();
    const blankImport = before === draftState() && !app.gradesEntryDraftDirty && !dialog.open;

    const oneColumn = '3e.4';
    const lastRow = (value) => `${oneColumn}\n1,5\n\n${value}`;
    const errors = [
      [lastRow('2,5'), /CSV-Zeile 4.*„3e\.4“.*mehr BE2 als BE1/],
      [lastRow('0,3'), /CSV-Zeile 4.*ungültige BE2/],
      [`${oneColumn}\n1,5\n2`, /2 Datenzeilen.*3 Datenzeilen/],
      [`${lastRow('1')}\n2`, /4 Datenzeilen.*3 Datenzeilen/],
      [`${oneColumn};3e\n1,5`, /unbekannte Aufgabenkennung „3e“/],
      [`Lernenden-ID;Initialen;${oneColumn}\n1;XX;1,5`, /unbekannte Aufgabenkennung „Lernenden-ID“/],
      [`${oneColumn};3e.4\n1,5`, /Aufgabenkennung „3e\.4“ kommt mehrfach vor/],
      [lastRow('"offen;1'), /fehlerhaftes Anführungszeichen/],
      [lastRow('1;2'), /CSV-Zeile 4.*mehr Zellen als die Kopfzeile/],
    ];
    open();
    const rejected = [];
    for (const [csv, expected] of errors) {
      includeFile(csv);
      await submitViaForm();
      rejected.push(dialog.open && expected.test(status.textContent) && before === draftState() && !app.gradesEntryDraftDirty);
    }
    const maxInput = content.querySelector('[data-grade-test-task-field="maxBe"][data-task-id="item-a"]');
    maxInput.value = '';
    includeFile(lastRow('1'));
    await submitViaForm();
    rejected.push(/keine gültigen BE1/.test(status.textContent) && before === draftState());
    maxInput.value = '2';

    participantCheckboxes()[1].click();
    const selectedRows = participantRows();
    const selectedRowCount = rowCount.textContent;
    const validCsv = '\uFEFF2;3e.4;1;3a\r\n1,5;0;;3\r\n;1.5;2';
    const delayRead = () => {
      const file = includeFile(validCsv);
      const buffer = new TextEncoder().encode(validCsv).buffer;
      let release;
      Object.defineProperty(file, 'arrayBuffer', { value: () => new Promise((resolve) => { release = () => resolve(buffer); }) });
      return () => release();
    };
    const finishCourseRead = delayRead();
    const pendingCourseRead = submitViaForm();
    const selectionLockedWhileReading = [selectAll, deselectAll, ...participantCheckboxes()].every(({ disabled }) => disabled);
    await Promise.resolve();
    app.selectedCourseId = otherCourseId;
    finishCourseRead();
    await pendingCourseRead;
    const navigationRejected = /geöffnete BE-Leistung hat sich geändert/.test(status.textContent) && before === draftState();
    app.selectedCourseId = courseId;

    const finishOrderRead = delayRead();
    const pendingOrderRead = submitViaForm();
    await Promise.resolve();
    app.gradesEntryNameOrder = 'first';
    finishOrderRead();
    await pendingOrderRead;
    const orderChangeRejected = /Reihenfolge der Teilnehmenden hat sich geändert/.test(status.textContent) && before === draftState();
    app.gradesEntryNameOrder = 'last';

    const finishLockedRead = delayRead();
    const pendingLockedRead = submitViaForm();
    await Promise.resolve();
    app.locked = true;
    app.updateSidebarGradeTestExpansionState();
    finishLockedRead();
    await pendingLockedRead;
    const lockRejected = button.disabled && !dialog.open && before === draftState();
    app.locked = false;
    app.updateSidebarGradeTestExpansionState();

    open();
    const reopenedAttendance = participantCheckboxes().map(({ checked }) => checked);
    participantCheckboxes()[1].click();
    includeFile(validCsv);
    await submitViaForm();
    const importedEntries = structuredClone(app.gradesEntryDraft.entries);
    const item = content.querySelector(`[data-grade-test-score][data-task-id="item-a"][data-student-id="${first.id}"]`);
    const updatedTable = [item.value, item.closest('[data-grade-test-item-of]').hidden, content.querySelector('[data-grade-test-average-task="item-a"]').textContent];
    const beforeSave = {
      dirty: app.gradesEntryDraftDirty,
      draftTasksPreserved: JSON.stringify(app.gradesEntryDraft.testTasks) === JSON.stringify(assessment.testTasks),
      fileUntouched: writes === 0 && bytes === originalBytes,
      storeUntouched: JSON.stringify(baseline) === JSON.stringify(api.data.createGradeAssessmentSnapshot(assessmentId)),
    };
    const saveButton = content.querySelector('button[data-grades-entry-save]');
    await app.handleGradesSurfaceClick({ target: saveButton, stopPropagation() {}, preventDefault() {} });
    await runtime.operationTail;
    const reopenStore = new WorkspaceStore();
    const reopenRuntime = new WorkspaceRuntime(reopenStore, { eventTarget: new EventTarget() });
    await reopenRuntime.loadBytes(bytes, 'manual');
    await reopenRuntime.ensureGradeCourseLoaded(courseId);
    const reopenedEntries = students.map(({ id }) => reopenStore.getGradeEntry(id, assessmentId));
    const savedTasksPreserved = JSON.stringify(reopenStore.getGradeAssessment(assessmentId).testTasks) === JSON.stringify(assessment.testTasks);

    app.discardGradesEntryEditSession();
    app.selectedGradesEntryAssessmentId = null;
    app.gradesEntryDraft = { ...app.getGradesEntryDraft(courseId), mode: 'grade' };
    app.renderGradesView();
    const hiddenInGradeMode = button.closest('.sidebar-grade-action-section').hidden;
    const wideTasks = Array.from({ length: 65 }, (_, index) => ({ id: `task-${index + 1}`, maxBe: 2 }));
    app.gradesEntryDraft = { ...app.getGradesEntryDraft(courseId), mode: 'test', testTasks: wideTasks };
    app.renderGradesView();
    open();
    const wideBlankRow = ';'.repeat(wideTasks.length - 1);
    includeFile(`${wideTasks.map((_, index) => index + 1).join(';')}\n${wideTasks.map(() => '0').join(';')}\n${wideBlankRow}\n${wideBlankRow}`);
    await submitViaForm();
    const wideScores = app.gradesEntryDraft.entries[first.id]?.testScores || {};
    const newDraftResult = [Object.keys(wideScores).length, Object.values(wideScores).every((score) => score === 0), dialog.open];
    return {
      defaultAttendance, defaultRows, defaultRowCount, hasTemplateDownload, disabledWithoutParticipants, allParticipantsSelected,
      selectedRows, selectedRowCount, reopenedAttendance, selectionLockedWhileReading,
      blankImport, rejected, navigationRejected, orderChangeRejected, lockRejected, updatedTable, beforeSave,
      draftScores: [importedEntries[first.id].testScores, importedEntries[absent.id].testScores, importedEntries[last.id].testScores],
      reopenedScores: reopenedEntries.map((entry) => entry?.testScores),
      reopenedComment: reopenedEntries[0]?.expectationHorizonComment, savedTasksPreserved, writes, messages,
      hiddenInGradeMode, newDraftResult,
    };
  });

  assert.deepEqual(result.defaultAttendance, [true, true, true]);
  assert.deepEqual(result.defaultRows, ['Datenzeile 1', 'Datenzeile 2', 'Datenzeile 3']);
  assert.equal(result.defaultRowCount, '3 erwartete Datenzeilen');
  assert.equal(result.hasTemplateDownload, false);
  assert.equal(result.disabledWithoutParticipants, true);
  assert.equal(result.allParticipantsSelected, true);
  assert.deepEqual(result.selectedRows, ['Datenzeile 1', '', 'Datenzeile 2']);
  assert.equal(result.selectedRowCount, '2 erwartete Datenzeilen');
  assert.deepEqual(result.reopenedAttendance, [true, true, true]);
  assert.equal(result.selectionLockedWhileReading, true);
  assert.equal(result.blankImport, true);
  assert.deepEqual(result.rejected, Array(10).fill(true));
  assert.equal(result.navigationRejected, true);
  assert.equal(result.orderChangeRejected, true);
  assert.equal(result.lockRejected, true);
  assert.deepEqual(result.updatedTable, ['0', true, '0,8']);
  assert.deepEqual(result.beforeSave, { dirty: true, draftTasksPreserved: true, fileUntouched: true, storeUntouched: true });
  assert.deepEqual(result.draftScores, [{ plain: 4, part: 3, 'item-a': 0, 'item-b': 3, bonus: 1.5 }, { plain: 3 }, { 'item-a': 1.5, plain: 2 }]);
  assert.deepEqual(result.reopenedScores, result.draftScores);
  assert.equal(result.reopenedComment, 'Individueller Kommentar');
  assert.equal(result.savedTasksPreserved, true);
  assert.equal(result.writes, 1);
  assert.deepEqual(result.messages, []);
  assert.equal(result.hiddenInGradeMode, true);
  assert.deepEqual(result.newDraftResult, [65, true, false]);
});
