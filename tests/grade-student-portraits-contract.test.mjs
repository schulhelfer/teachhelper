import assert from 'node:assert/strict';
import test from 'node:test';
import { WorkspaceStore } from '../src/modules/workspace/store.js';

test('grade vault snapshots keep only bounded WebP portrait records', () => {
  const store = new WorkspaceStore();
  const courseId = store.createCourse(store.getActiveSchoolYear().id, 'Testkurs');
  const portrait = (size, mime = 'image/webp') => ({ mime, data: Buffer.alloc(size).toString('base64') });
  const maximum = 150 * 1024;
  const inputs = [
    portrait(maximum),
    portrait(maximum + 1),
    portrait(1, 'image/png'),
    { mime: 'image/webp', data: 'invalid' },
  ];

  assert.equal(store.getSetting('showGradeStudentPortraits'), false);
  store.replaceGradeStudentsForCourse(courseId, inputs.map((value, index) => ({
    firstName: `Lernperson ${index + 1}`,
    portrait: value,
  })));
  const expected = [inputs[0], null, null, null];
  const snapshot = store.exportGradeVaultStateSnapshot();
  assert.deepEqual(snapshot.gradeStudents.map((student) => student.portrait ?? null), expected);

  const imported = new WorkspaceStore();
  imported.replaceGradeVaultState({
    ...snapshot,
    gradeStudents: snapshot.gradeStudents.map((student, index) => ({ ...student, portrait: inputs[index] })),
  });
  assert.deepEqual(imported.listGradeStudents(courseId).map((student) => student.portrait ?? null), expected);
});
