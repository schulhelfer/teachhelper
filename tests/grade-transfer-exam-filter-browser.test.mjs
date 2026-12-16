import assert from 'node:assert/strict';
import test from 'node:test';
import { openDomBrowser } from './helpers/dom-browser.mjs';
import { runInputFieldAdapterCode, runPopupTableAdapterCode } from './helpers/grade-transfer-adapters.mjs';

const ROSTER = [
  { lastName: 'Lernende A', firstName: 'Eins', performanceFlair: 'P1', points: 11 },
  { lastName: 'Lernende B', firstName: 'Zwei', performanceFlair: 'P2', points: 12 },
  { lastName: 'Lernende C', firstName: 'Drei', performanceFlair: '', points: 13 },
  { lastName: 'Lernende D', firstName: 'Vier', performanceFlair: 'P3', points: 14 },
  { lastName: 'Lernende E', firstName: 'Fuenf', performanceFlair: 'P2', points: 7 },
  { lastName: 'Lernende F', firstName: 'Sechs', performanceFlair: 'P4', points: 5 },
];

test('the exam filter limits the transfer export to selected exam subjects while keeping positions', { timeout: 60000 }, async (t) => {
  const evaluate = await openDomBrowser(t);
  const result = await evaluate(async (roster) => {
    const markup = await fetch('/src/modules/grades/app.html').then((response) => response.text());
    const fixture = new DOMParser().parseFromString(markup, 'text/html');
    fixture.querySelectorAll('script').forEach((script) => script.remove());
    document.body.replaceChildren(...fixture.body.childNodes);
    const [{ GradesApp }, { WorkspaceStore }, { WorkspaceRuntime }, { createWorkspacePublicApi }] = await Promise.all([
      import('/src/modules/grades/app.js?dom-test'), import('/src/modules/workspace/store.js'),
      import('/src/modules/workspace/runtime.js'), import('/src/modules/workspace/public-api.js'),
    ]);
    const app = new GradesApp();
    const store = new WorkspaceStore();
    const runtime = new WorkspaceRuntime(store, { ephemeral: true, eventTarget: new EventTarget() });
    const courseId = store.createCourse(store.getActiveSchoolYear().id, 'Testkurs');
    let assessmentId = 0;
    await runtime.runGradeCourseMutation(courseId, () => {
      store.saveGradeStructure(courseId, [{ name: 'Leistungen', weight: 1 }]);
      store.replaceGradeStudentsForCourse(courseId, roster.map(({ points, ...student }) => student));
      const categoryId = store.getGradeStructureForPeriod(courseId, 'h1').categories[0].id;
      assessmentId = store.createGradeAssessment(courseId, { title: 'Leistung', halfYear: 'h1', categoryId });
      store.listGradeStudents(courseId).forEach((student) => {
        const entry = roster.find((item) => item.lastName === student.lastName);
        store.setGradeEntry(student.id, assessmentId, entry.points);
      });
    }, { skipAutoSave: true });
    const api = createWorkspacePublicApi({ getStore: () => store, getRuntime: () => runtime, scope: 'grades' });
    app.unregisterWorkspaceClient?.();
    app.workspaceClient = { ...api, getSnapshot: (scope) => runtime.createWorkspaceSnapshot(scope), getRevision: () => 0 };
    app.store = api.data;
    app.selectedCourseId = courseId;
    app.resolveGradeTransferColumn = () => ({ type: 'assessment', assessment: api.data.getGradeAssessment(assessmentId) });
    app.getCurrentGradeOverviewDisplaySystem = () => 'points15';
    const clipboard = [];
    const infoMessages = [];
    app.writeClipboardText = async (text) => { clipboard.push(text); };
    app.showInfoMessage = async (message) => { infoMessages.push(message); };

    const refs = app.refs;
    const checkboxes = () => [...refs.gradeTransferExamFilterInputs];
    const checkedValues = () => checkboxes().filter((input) => input.checked).map((input) => input.value);
    const toggle = (value) => {
      const input = checkboxes().find((item) => item.value === value);
      input.click();
    };
    const exportNow = async () => {
      const before = clipboard.length;
      await app.submitGradeTransferDialog();
      return clipboard.length > before ? clipboard.at(-1) : null;
    };
    const storeSnapshot = () => JSON.stringify({
      entries: api.data.listGradeEntries(),
      students: api.data.listGradeStudents(courseId),
    });
    const storeBefore = storeSnapshot();

    app.openGradeTransferDialog({ transferColumnKey: 'assessment' });
    const opened = {
      labels: checkboxes().map((input) => input.closest('label').textContent.trim()),
      checked: checkedValues(),
      submitDisabled: refs.gradeTransferSubmit.disabled,
      selectAllLabel: refs.gradeTransferExamFilterSelectAll.textContent.trim(),
      clearLabel: refs.gradeTransferExamFilterClear.textContent.trim(),
    };
    const fullExport = await exportNow();

    ['P1', 'P3', 'P4', 'P5', 'none'].forEach(toggle);
    const onlyP2 = { checked: checkedValues(), exported: await exportNow() };

    toggle('P2');
    toggle('P1');
    toggle('none');
    const multi = { checked: checkedValues(), exported: await exportNow() };

    refs.gradeTransferExamFilterClear.click();
    const cleared = {
      checked: checkedValues(),
      submitDisabled: refs.gradeTransferSubmit.disabled,
      exported: await exportNow(),
    };
    refs.gradeTransferDialogForm.requestSubmit();
    await new Promise((resolve) => setTimeout(resolve, 0));
    cleared.clipboardWritesAfterFormSubmit = clipboard.length;

    refs.gradeTransferExamFilterSelectAll.click();
    const reselected = {
      checked: checkedValues(),
      submitDisabled: refs.gradeTransferSubmit.disabled,
      exported: await exportNow(),
    };

    refs.gradeTransferExamFilterClear.click();
    toggle('P5');
    const noMatch = { exported: await exportNow(), infoMessages: [...infoMessages] };

    toggle('P2');
    app.closeGradeTransferDialog();
    app.openGradeTransferDialog({ transferColumnKey: 'assessment' });
    const reopened = { checked: checkedValues(), submitDisabled: refs.gradeTransferSubmit.disabled };

    ['P1', 'P3', 'P4', 'P5', 'none'].forEach(toggle);
    const firstNameOrder = refs.gradeTransferNameOrderInputs[0];
    firstNameOrder.click();
    const onlyP2FirstNameOrder = await exportNow();

    return {
      opened,
      fullExport,
      onlyP2,
      multi,
      cleared,
      reselected,
      noMatch,
      reopened,
      onlyP2FirstNameOrder,
      storeUnchanged: storeSnapshot() === storeBefore,
      inputAdapterCode: app.buildInputFieldTransferAdapterCode(0),
      popupAdapterCode: app.buildPopupTableTransferAdapterCode(),
    };
  }, ROSTER);

  const allFilters = ['P1', 'P2', 'P3', 'P4', 'P5', 'none'];
  assert.deepEqual(result.opened, {
    labels: ['P1', 'P2', 'P3', 'P4', 'P5', 'Nicht-Prüflinge'],
    checked: allFilters,
    submitDisabled: false,
    selectAllLabel: 'Alle auswählen',
    clearLabel: 'Alle abwählen',
  });
  assert.equal(result.fullExport, '11;12;13;14;07;05');

  assert.deepEqual(result.onlyP2, { checked: ['P2'], exported: '~;12;~;~;07;~' });
  assert.deepEqual(result.multi, { checked: ['P1', 'none'], exported: '11;~;13;~;~;~' });

  assert.deepEqual(result.cleared, {
    checked: [],
    submitDisabled: true,
    exported: null,
    clipboardWritesAfterFormSubmit: 3,
  });
  assert.deepEqual(result.reselected, { checked: allFilters, submitDisabled: false, exported: result.fullExport });

  assert.equal(result.noMatch.exported, null);
  assert.equal(result.noMatch.infoMessages.length, 1);

  assert.deepEqual(result.reopened, { checked: allFilters, submitDisabled: false });

  assert.equal(result.onlyP2FirstNameOrder, '~;~;07;~;~;12');

  assert.equal(result.storeUnchanged, true);

  const gapped = result.onlyP2.exported.split(';');
  const schulmanager = await runInputFieldAdapterCode(result.inputAdapterCode, gapped, 6);
  assert.equal(schulmanager.error, null);
  assert.deepEqual(schulmanager.fields.map((field) => field.value), [undefined, '12', undefined, undefined, '07', undefined]);

  const abiWeb = await runPopupTableAdapterCode(result.popupAdapterCode, gapped, 6);
  assert.equal(abiWeb.error, null);
  assert.deepEqual(abiWeb.clickedFields, [1, 4]);
  assert.deepEqual(abiWeb.selectedValues, [{ fieldIndex: 1, value: '12' }, { fieldIndex: 4, value: '07' }]);

  const complete = result.fullExport.split(';');
  const fullSchulmanager = await runInputFieldAdapterCode(result.inputAdapterCode, complete, 6);
  assert.deepEqual(fullSchulmanager.fields.map((field) => field.value), complete);
  const fullAbiWeb = await runPopupTableAdapterCode(result.popupAdapterCode, complete, 6);
  assert.deepEqual(fullAbiWeb.clickedFields, [0, 1, 2, 3, 4, 5]);
});
