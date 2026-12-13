import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

const schoolDataSource = await readFile(new URL('../src/shared/school-data/index.js', import.meta.url), 'utf8');

const schoolData = await import(`data:text/javascript;base64,${Buffer.from(schoolDataSource).toString('base64')}`);

test('slot placement normalizes old entries as lessons and retains pause supervision entries', () => {
  const normalized = schoolData.normalizePublicSchoolData({
    slots: [
      { id: 1, courseId: 2, dayOfWeek: 1, startHour: 2, duration: 1 },
      { id: 2, schoolYearId: 4, label: 'Hof', dayOfWeek: 2, startHour: 3, duration: 1, placement: 'break' },
    ],
  });

  assert.deepEqual(normalized.slots.map((slot) => slot.placement), ['lesson', 'break']);
  assert.deepEqual(normalized.slots[1], {
    id: 2,
    courseId: 0,
    schoolYearId: 4,
    label: 'Hof',
    dayOfWeek: 2,
    startHour: 3,
    duration: 1,
    startDate: null,
    endDate: null,
    weekParity: 0,
    placement: 'break',
  });
});
