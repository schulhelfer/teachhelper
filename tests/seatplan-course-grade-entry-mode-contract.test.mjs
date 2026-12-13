import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

const integritySource = await readFile(new URL('../src/shared/school-data/grade-integrity.js', import.meta.url), 'utf8');
const integrity = await import(
  `data:text/javascript;base64,${Buffer.from(integritySource).toString('base64')}`
);

test('occurrence deltas are validated as booleans with optimistic locking', () => {
  const { validateGradeOccurrenceDelta } = integrity;
  assert.equal(typeof validateGradeOccurrenceDelta, 'function');

  assert.deepEqual(
    validateGradeOccurrenceDelta(
      [
        { studentId: 1, expectedChecked: false, checked: true },
        { studentId: 2, expectedChecked: true, checked: false },
      ],
      { studentIds: [1, 2, 3], currentCheckedForStudent: (studentId) => studentId === 2 },
    ),
    [
      { studentId: 1, expectedChecked: false, checked: true },
      { studentId: 2, expectedChecked: true, checked: false },
    ],
  );

  assert.throws(
    () => validateGradeOccurrenceDelta(
      [{ studentId: 1, expectedChecked: false, checked: true }],
      { studentIds: [1], currentCheckedForStudent: () => true },
    ),
    /zwischenzeitlich geändert/,
  );
  assert.throws(
    () => validateGradeOccurrenceDelta(
      [{ studentId: 1, expectedChecked: true, checked: true }],
      { studentIds: [1], currentCheckedForStudent: () => true },
    ),
    /keinen geänderten Wert/,
  );
  assert.throws(
    () => validateGradeOccurrenceDelta(
      [{ studentId: 1, expectedChecked: 0, checked: 1 }],
      { studentIds: [1], currentCheckedForStudent: () => false },
    ),
    /kein gültiger Vorkommnis-Wert/,
  );
  assert.throws(
    () => validateGradeOccurrenceDelta(
      [{ studentId: 9, expectedChecked: false, checked: true }],
      { studentIds: [1], currentCheckedForStudent: () => false },
    ),
    /fremde oder doppelte Teilnehmende/,
  );
  assert.throws(
    () => validateGradeOccurrenceDelta([], { studentIds: [1], currentCheckedForStudent: () => false }),
    /Vorkommnisänderungen fehlen/,
  );
});
