import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

const [index, app, seatplanApp, seatplanHtml, repository, shell] = await Promise.all([
  readFile(new URL('../src/modules/grades/index.js', import.meta.url), 'utf8'),
  readFile(new URL('../src/modules/grades/app.js', import.meta.url), 'utf8'),
  readFile(new URL('../src/modules/seatplan/app.js', import.meta.url), 'utf8'),
  readFile(new URL('../src/modules/seatplan/app.html', import.meta.url), 'utf8'),
  readFile(new URL('../src/modules/workspace/course-repository.js', import.meta.url), 'utf8'),
  readFile(new URL('../src/app/app-runtime.js', import.meta.url), 'utf8'),
]);

test('course seatplan navigation keeps the entry route while crossing the grades frame boundary', () => {
  assert.match(
    index,
    /const subview = source\.action === 'seatplan'\s*\|\|\s*source\.subview === 'entry'/,
  );
});

test('a locked course seatplan request shows the vault dialog as an overlay before resuming', () => {
  const navigation = app.match(/\n  async navigateGrades\(detail = null\) \{([\s\S]*?)\n  notifyParentGradesViewRequest\(/)?.[1] || '';
  assert.match(navigation, /navigation\.action === "seatplan"[\s\S]*?notifyParentGradeVaultOverlay\(true\)/);
  assert.match(navigation, /queueGradeVaultContinuation\(\{ type: "grades-navigation", detail: navigation \}\)/);
});

test('opening a course without a saved plan loads its roster into the seatplan module', async () => {
  const open = app.match(/\n  dispatchCourseSeatplanOpen\(courseId, lesson = null\) \{([\s\S]*?)\n  async activateGradeSeatplanTrigger\(/)?.[1] || '';
  const courseContext = await readFile(new URL('../src/app/course-context.js', import.meta.url), 'utf8');

  assert.match(open, /const plan = resolveCourseSeatPlan\(seatPlans, lessonSlotId\)\?\.plan \|\| null;/);
  assert.match(open, /const students = this\.buildCourseSeatplanStudents\(courseKey\);/);
  assert.match(open, /courseId: courseKey,[\s\S]*?students,[\s\S]*?plan,[\s\S]*?showGradeStudentPortraits: this\.shouldShowGradeStudentPortraits\(\)/);
  assert.match(
    courseContext,
    /pendingSeatplanContext = detail;[\s\S]*?setActiveTab\(TAB_SEATPLAN\);[\s\S]*?tab === TAB_SEATPLAN[\s\S]*?schedulePendingSeatplanContext\(\)/,
  );
  assert.match(shell, /onTabActivating: \(tab\) => \{\s*courseContext\.handleTabActivating\(tab\);/);
  assert.match(seatplanApp, /applyCoursePlanData\(detail\.plan && typeof detail\.plan === 'object' \? detail\.plan : null, state\.courseContext\.students\);/);
});

test('course seatplans persist criteria separately from the roster and restore them safely', () => {
  assert.match(seatplanApp, /function createCourseSeatPreferencesSnapshot\(students = state\.students\)/);
  assert.match(seatplanApp, /preferences: createCourseSeatPreferencesSnapshot\(\)/);
  assert.match(seatplanApp, /function applyCourseSeatPreferences\(preferences, students\)/);
  assert.match(seatplanApp, /applyCourseSeatPreferences\(plan\.preferences, courseStudents\);/);
  assert.match(seatplanApp, /preferences: createCourseSeatPreferencesSnapshot\(\),[\s\S]*?genderAlternation:/);
  assert.match(seatplanApp, /els\.preferencesForm\?\.addEventListener\('submit', e => \{[\s\S]*?savePreferencesFromForm\(\);[\s\S]*?markUnsavedAction\(\);/);
});

test('course-imported seatplans can safely switch courses without unlocking lesson-bound grade entry', () => {
  assert.match(seatplanApp, /function canSwitchCourseRoster\(\) \{[\s\S]*?!Number\(state\.courseContext\?\.lessonId \|\| 0\)[\s\S]*?!state\.courseGradeDraft/);
  assert.match(seatplanApp, /function hasUnsavedCourseSeatplanChanges\(\)/);
  assert.match(seatplanApp, /choice === 'save'[\s\S]*?pendingCourseSwitchCourseId = targetCourseId/);
  assert.match(seatplanApp, /choice !== 'discard'[\s\S]*?startGradeRosterImport\(targetCourseId\)/);
  assert.match(seatplanApp, /if \(targetCourseId\) startGradeRosterImport\(targetCourseId\)/);
  assert.match(seatplanHtml, /id="course-switch-dialog"/);
  assert.match(seatplanHtml, /id="course-switch-dialog-save"/);
  assert.match(seatplanHtml, /id="course-switch-dialog-discard"/);
});

test('course-imported seatplans keep the explicit reset next to the course pills', () => {
  assert.match(seatplanApp, /async function resetCourseRoster\(\)/);
  assert.match(seatplanApp, /state\.courseContext = null/);
  assert.match(seatplanApp, /resetCourseSeatplanForStudents\(\[\]\)/);
  assert.match(seatplanApp, /course-roster-reset-button/);
  assert.match(seatplanHtml, /id="course-roster-reset-button"[\s\S]*?class="app-action-reset-icon"/);
  assert.match(seatplanHtml, /id="course-roster-reset-dialog"/);
  assert.match(seatplanHtml, /id="course-roster-reset-dialog-confirm"/);
});

test('picking another course while bound asks whether to switch or to adopt its seatplan', () => {
  assert.match(seatplanApp, /async function chooseCourseRosterAction\(courseId\)/);
  assert.match(seatplanApp, /function requestCourseSeatplanAdoption\(sourceCourseId\)/);
  assert.doesNotMatch(seatplanApp, /const resetRequired = isCourseSeatplanMode\(\) && !isSelected/);
  assert.match(seatplanHtml, /id="course-roster-action-dialog"/);
  assert.match(seatplanHtml, /id="course-roster-action-switch"/);
  assert.match(seatplanHtml, /id="course-roster-action-adopt"/);
});

test('shell layout updates reuse the cached course pills instead of refreshing them repeatedly', () => {
  assert.match(
    seatplanApp,
    /if \(!interactive && \(pendingGradeRosterCoursesRequestId \|\| \(gradeRosterCoursesState !== 'idle' && !gradeRosterCoursesOutdated\)\)\) return/,
  );
});

test('workspace changes mark the seatplan course pills as outdated and refresh them once the seatplan is visible', () => {
  assert.match(seatplanApp, /const SEATPLAN_GRADE_ROSTER_COURSES_OUTDATED_EVENT = 'classroom:seatplan-grade-roster-courses-outdated';/);
  assert.match(seatplanApp, /ALLOWED_PARENT_MESSAGE_TYPES = new Set\(\[[\s\S]*?SEATPLAN_GRADE_ROSTER_COURSES_OUTDATED_EVENT,[\s\S]*?\]\)/);
  assert.match(
    seatplanApp,
    /if \(data\.type === SEATPLAN_GRADE_ROSTER_COURSES_OUTDATED_EVENT\) \{\s*gradeRosterCoursesOutdated = true;\s*refreshOutdatedGradeRosterCourses\(\);/,
  );
  assert.match(
    seatplanApp,
    /function refreshOutdatedGradeRosterCourses\(\) \{\s*if \(!gradeRosterCoursesOutdated \|\| !seatplanTabWasActive\) return;\s*requestGradeRosterCourses\(\);/,
  );
  assert.match(seatplanApp, /renderGradeRosterImportCourses\(detail\);\s*refreshOutdatedGradeRosterCourses\(\);/);
  const request = seatplanApp.match(/function requestGradeRosterCourses\([^)]*\) \{([\s\S]*?)\n          \}/)?.[1] || '';
  assert.match(request, /pendingGradeRosterCoursesRequestId = requestId;\s*gradeRosterCoursesOutdated = false;/);
  assert.match(request, /restoreTabAfterUnlock: unlock \}/);
});

test('switching a seatplan course reads a course snapshot without swapping the active grades course', () => {
  const rosterImport = app.match(/\n  async handleGradeRosterImportRequest\(detail = null\) \{([\s\S]*?)\n  getCourseForSeatplan\(/)?.[1] || '';
  assert.match(rosterImport, /await workspaceOwner\.getGradeCourseStateSnapshot\(course\.id\)/);
  assert.match(rosterImport, /courseState\.gradeSeatPlans/);
  assert.match(rosterImport, /: await this\.withTemporaryGradeCourse\(course\.id/);
});

test('a course snapshot waits for an in-flight grades course load before reading the roster', () => {
  const snapshot = repository.match(/\n  async getGradeCourseStateSnapshot\(courseId\) \{([\s\S]*?)\n  setGradeCourseStudentCounts\(/)?.[1] || '';
  assert.match(snapshot, /await this\.courseLoadTail/);
});
