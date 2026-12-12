import assert from 'node:assert/strict';
import test from 'node:test';
import * as schoolData from '../src/shared/school-data/index.js';
import { WorkspaceStore } from '../src/modules/workspace/store.js';

test('Kursjahrgänge werden für neue und alte Datenbanken sicher normalisiert', () => {
  const normalized = schoolData.normalizePublicSchoolData({
    courses: [
      { id: 1, schoolYearId: 1, name: 'Altbestand' },
      { id: 2, schoolYearId: 1, name: '8a', gradeLevel: '8' },
      { id: 3, schoolYearId: 1, name: 'Ungültig', gradeLevel: 14 },
      { id: 4, schoolYearId: 1, name: 'Termin', gradeLevel: 11, subject: 'Mathematik', noLesson: true },
    ],
  });

  assert.deepEqual(schoolData.COURSE_GRADE_LEVELS, [5, 6, 7, 8, 9, 10, 11, 12, 13]);
  assert.equal(normalized.courses[0].gradeLevel, null);
  assert.equal(normalized.courses[1].gradeLevel, 8);
  assert.equal(normalized.courses[2].gradeLevel, null);
  assert.equal(normalized.courses[3].gradeLevel, null);
  assert.equal(normalized.courses[3].subject, '');
  assert.equal(schoolData.normalizeCourseGradeLevel(5), 5);
  assert.equal(schoolData.normalizeCourseGradeLevel(13), 13);
  assert.equal(schoolData.normalizeCourseGradeLevel(4), null);
  assert.equal(schoolData.normalizeCourseGradeLevel(13.5), null);
});

test('the store saves course metadata and clears it for events without lessons', () => {
  const store = new WorkspaceStore();
  const { id: yearId } = store.getActiveSchoolYear();
  const courseId = store.createCourse(yearId, 'Testkurs', null, false, false, 'Mathematik', 8);
  const eventId = store.createCourse(yearId, 'Testtermin', null, true, false, 'Mathematik', 8);
  const metadata = (id) => {
    const { subject, gradeLevel } = store.listCourses(yearId).find((course) => course.id === id);
    return { subject, gradeLevel };
  };

  assert.deepEqual(metadata(courseId), { subject: 'Mathematik', gradeLevel: 8 });
  assert.deepEqual(metadata(eventId), { subject: '', gradeLevel: null });
  assert.equal(store.updateCourse(yearId, courseId, 'Testkurs', null, true), true);
  assert.deepEqual(metadata(courseId), { subject: '', gradeLevel: null });
});
