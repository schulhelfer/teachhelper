import assert from 'node:assert/strict';
import test from 'node:test';
import { openDomBrowser } from './helpers/dom-browser.mjs';

test('Raumzuordnungen am Sitzplan gelten für den jeweiligen Block in der Noteneingabe', { timeout: 60000 }, async (t) => {
  const evaluate = await openDomBrowser(t, { viewport: { width: 1400, height: 1000 } });
  const result = await evaluate(async () => {
    const { installWorkspaceController } = await import('/src/modules/workspace/index.js');
    const { createWorkspaceClient } = await import('/src/modules/workspace/client.js');
    const { createPlanningSeatplanBridge } = await import('/src/app/planning-seatplan-bridge.js');
    const { GRADES_COURSE_SEATPLAN_OPEN_EVENT } = await import('/src/shell/tabs.js');
    const controller = installWorkspaceController(window, { ephemeral: true });
    const { data: planning } = createWorkspaceClient(controller, 'planning');
    const { data, operations } = createWorkspaceClient(controller, 'grades');
    const year = planning.getActiveSchoolYear();
    const courseId = planning.createCourse(year.id, 'Raumtest');
    const morning = planning.createSlot(courseId, 1, 1, 2, null, null, 1);
    const later = planning.createSlot(courseId, 1, 4, 1, null, null, 1);
    const evenWeek = planning.createSlot(courseId, 1, 1, 1, null, null, 2);
    const lessons = planning.listLessonsForWeek(year.id, year.startDate, year.endDate, courseId)
      .filter(lesson => !lesson.canceled);
    const morningLesson = lessons.find(lesson => lesson.slotId === morning && lesson.hour === 2);
    const laterLesson = lessons.find(lesson => lesson.slotId === later && lesson.lessonDate === morningLesson.lessonDate);
    const evenWeekLesson = lessons.find(lesson => lesson.slotId === evenWeek);

    await operations.setGradeVaultEncryptionEnabledFromSettings(false);
    const [standard, alternate] = await operations.runGradeCourseMutation(courseId, () => {
      data.saveGradeStructure(courseId, [{ name: 'Testleistungen', weight: 100, subcategories: [] }]);
      const [first, second] = data.replaceGradeStudentsForCourse(courseId, [
        { firstName: 'Lernperson A' }, { firstName: 'Lernperson B' },
      ]);
      return ['1-1', '1-3'].map(teacherSeat => data.createGradeSeatPlan(courseId, {
        grid: { rows: 4, cols: 4 },
        activeSeats: ['2-2', '2-3', teacherSeat],
        seats: { '2-2': String(first.id), '2-3': String(second.id), [teacherSeat]: 'TEACHER' },
      }));
    });

    const makeHost = () => document.body.appendChild(document.createElement('div'));
    const els = {
      gradesHost: makeHost(),
      seatplanMainHost: makeHost(),
      seatplanSideHost: makeHost(),
      seatplanDialogHost: makeHost(),
    };
    const bridge = createPlanningSeatplanBridge({ els, getChromeCollapsed: () => false });
    window.addEventListener(GRADES_COURSE_SEATPLAN_OPEN_EVENT, (event) => {
      bridge.sendCourseSeatplanContext(event.detail);
    });
    bridge.ensureTabInitialized('grades');
    bridge.ensureTabInitialized('seatplan');
    const gradesFrame = els.gradesHost.querySelector('iframe');
    const seatplanFrame = els.seatplanMainHost.querySelector('iframe');
    gradesFrame.loading = seatplanFrame.loading = 'eager';
    const waitFor = async (message, condition) => {
      const deadline = performance.now() + 5000;
      while (!condition()) {
        if (performance.now() > deadline) throw new Error(message);
        await new Promise(resolve => setTimeout(resolve, 16));
      }
    };
    await waitFor('Module konnten nicht geladen werden', () =>
      gradesFrame.contentWindow.__teachhelperGradesApp?.frame && seatplanFrame.contentDocument.querySelector('#app'));
    const grades = gradesFrame.contentWindow.__teachhelperGradesApp.frame;
    const seatplan = seatplanFrame.contentDocument;
    const settings = seatplan.querySelector('#course-seatplan-settings-dialog');
    const roomInput = seatplan.querySelector('#course-seatplan-room');
    const slotInput = slotId => settings.querySelector(`input[name="slotId"][value="${slotId}"]`);
    const settingsButton = row => seatplan.querySelector(`${row} button[aria-label="Raum und Stunden zuordnen"]`);
    const standardRow = '.course-seatplan-item.is-current';
    const alternateRow = '.course-seatplan-item:not(.is-current)';
    const roomBadge = seatplan.querySelector('#course-grade-room');
    const teacherSeat = () => seatplan.querySelector('#grid .teacher-seat')?.dataset.seat;

    bridge.applyModuleShellLayout('seatplan', { activeTab: 'seatplan' });
    await operations.withTemporaryGradeCourse(courseId, () => grades.dispatchCourseSeatplanOpen(courseId));
    await waitFor('Kurs-Sitzplan konnte nicht zum Bearbeiten geöffnet werden', () =>
      settingsButton(standardRow)?.disabled === false && teacherSeat() === '1-1');
    const styles = (element, pseudo) => seatplan.defaultView.getComputedStyle(element, pseudo);
    const section = seatplan.querySelector('#course-seatplans');
    const currentRow = seatplan.querySelector(standardRow);
    const trash = currentRow.querySelector('button[aria-label="Sitzplan löschen"]');
    const unsetButton = () => seatplan.querySelector('button[aria-label="Standardzuordnung aufheben"]');
    const listStyle = {
      outerBorder: styles(section).borderTopWidth,
      outerPadding: styles(section).paddingInlineStart,
      sameRowBorder: styles(currentRow).borderTopColor === styles(seatplan.querySelector(alternateRow)).borderTopColor,
      trashAtRight: Math.abs(trash.getBoundingClientRect().right - trash.parentElement.getBoundingClientRect().right) < 1,
      trashIsDanger: styles(trash).backgroundColor === styles(seatplan.querySelector('#course-roster-reset-dialog-confirm')).backgroundColor,
      standardHasSlash: styles(unsetButton(), '::after').transform !== 'none',
    };
    settingsButton(standardRow).click();
    const morningLabel = slotInput(morning).closest('label').textContent;
    const evenWeekLabel = slotInput(evenWeek).closest('label').textContent;
    const roomMaxLength = roomInput.maxLength;
    roomInput.value = 'A12';
    slotInput(morning).click();
    settings.querySelector('form').requestSubmit();
    await waitFor('Erste Raumzuordnung wurde nicht gespeichert', () => seatplan.querySelector(standardRow).textContent.includes('Raum A12'));

    settingsButton(alternateRow).click();
    const previousAssignment = slotInput(morning).closest('label').textContent;
    roomInput.value = 'B07';
    slotInput(later).click();
    settings.querySelector('form').requestSubmit();
    await waitFor('Zweite Raumzuordnung wurde nicht gespeichert', () => seatplan.querySelector(alternateRow).textContent.includes('Raum B07'));
    const { gradeSeatPlans } = await operations.getGradeCourseStateSnapshot(courseId);
    const persisted = [standard, alternate].map(({ id }) => {
      const row = gradeSeatPlans.find(plan => plan.id === id);
      return [row.room, row.slotIds];
    });

    const expectLesson = async (lesson, room, expectedSeat) => {
      await grades.activateGradeSeatplanTrigger(lesson.id);
      await waitFor(`Noteneingabe zeigt Raum ${room} nicht`, () =>
        !roomBadge.hidden && roomBadge.textContent === `Raum ${room}` && teacherSeat() === expectedSeat);
    };
    await expectLesson(morningLesson, 'A12', '1-1');
    await expectLesson(laterLesson, 'B07', '1-3');

    seatplan.querySelector(`${standardRow} button[aria-label="Sitzplan anzeigen"]`).click();
    await waitFor('Manuell geöffneter Standardplan fehlt', () => teacherSeat() === '1-1' && roomBadge.hidden);
    seatplan.querySelector('#grid .course-grade-hit-area button').click();
    await waitFor('Erneute Noteneingabe hat die Blockzuordnung nicht wiederhergestellt', () =>
      !roomBadge.hidden && roomBadge.textContent === 'Raum B07' && teacherSeat() === '1-3');

    await expectLesson(evenWeekLesson, 'A12', '1-1');
    const gradeInputs = seatplan.querySelectorAll('input[data-course-grade-input]');
    const modeDialog = seatplan.querySelector('#course-grade-entry-mode-dialog');
    const modeButton = seatplan.querySelector('#course-grade-entry-mode-button');
    gradeInputs[0].value = '12';
    gradeInputs[0].dispatchEvent(new seatplan.defaultView.Event('input', { bubbles: true }));
    modeButton.click();
    const modeSwitchRequiresDecision = modeDialog.open
      && !seatplan.querySelector('#course-grade-entry-mode-unsaved').hidden
      && seatplan.querySelector('#course-grade-entry-mode-apply').hidden;
    seatplan.querySelector('#course-grade-entry-mode-cancel').click();
    const gradeAfterCancel = seatplan.querySelector('input[data-course-grade-input]').value;

    modeButton.click();
    modeDialog.querySelector('input[value^="occurrence:"]').click();
    seatplan.querySelector('#course-grade-entry-mode-discard').click();
    const occurrenceToggle = () => seatplan.querySelector('button[data-course-grade-occurrence-toggle]');
    await waitFor('Vorkommnisse konnten nicht geöffnet werden', occurrenceToggle);
    occurrenceToggle().click();
    const occurrenceChecked = occurrenceToggle().getAttribute('aria-pressed');

    unsetButton().click();
    await waitFor('Standardzuordnung wurde nicht aufgehoben', () => !seatplan.querySelector(standardRow));
    const afterUnset = {
      teacherSeat: teacherSeat(),
      occurrenceChecked: occurrenceToggle()?.getAttribute('aria-pressed'),
      room: roomBadge.textContent,
    };
    await expectLesson(morningLesson, 'A12', '1-1');
    await operations.withTemporaryGradeCourse(courseId, () => grades.dispatchCourseSeatplanOpen(courseId));
    await waitFor('Leerer Sitzplan wurde nicht geladen', () =>
      roomBadge.hidden && !seatplan.querySelector('.course-seatplan-item.is-selected') && !teacherSeat());
    const newStandardRow = [...seatplan.querySelectorAll('.course-seatplan-item')].find(row => row.textContent.includes('Raum B07'));
    newStandardRow.querySelector('button[aria-label="Als Standard festlegen"]').click();
    await waitFor('Neuer Standard wurde nicht gesetzt', () => seatplan.querySelector(standardRow)?.textContent.includes('Raum B07'));
    await operations.withTemporaryGradeCourse(courseId, () => grades.dispatchCourseSeatplanOpen(courseId));
    await waitFor('Neuer Standard wurde nicht geladen', () => teacherSeat() === '1-3');

    bridge.dispose();
    return {
      morning, later, morningLabel, evenWeekLabel, roomMaxLength, previousAssignment, persisted,
      modeSwitchRequiresDecision, gradeAfterCancel, occurrenceChecked, listStyle, afterUnset,
    };
  });
  assert.match(result.morningLabel, /Mo\. 1\.–2\. Stunde · ungerade Wochen/);
  assert.match(result.evenWeekLabel, /Mo\. 1\. Stunde · gerade Wochen/);
  assert.match(result.previousAssignment, /Bisher Raum A12/);
  assert.equal(result.roomMaxLength, 24);
  assert.deepEqual(result.persisted, [['A12', [result.morning]], ['B07', [result.later]]]);
  assert.equal(result.modeSwitchRequiresDecision, true);
  assert.equal(result.gradeAfterCancel, '12');
  assert.equal(result.occurrenceChecked, 'true');
  assert.deepEqual(result.listStyle, {
    outerBorder: '0px',
    outerPadding: '0px',
    sameRowBorder: true,
    trashAtRight: true,
    trashIsDanger: true,
    standardHasSlash: true,
  });
  assert.deepEqual(result.afterUnset, { teacherSeat: '1-1', occurrenceChecked: 'true', room: 'Raum A12' });
});
