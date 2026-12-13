import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

const gradePickerNavigationSource = await readFile(
  new URL('../src/modules/seatplan/grade-picker-navigation.js', import.meta.url),
  'utf8',
);
const { findNextCourseGradeSeat } = await import(
  `data:text/javascript;base64,${Buffer.from(gradePickerNavigationSource).toString('base64')}`,
);

test('grade picker exhausts connected seat groups before moving to another group', () => {
  const seatIds = ['1-1', '1-2', '2-1', '2-2', '1-5'];
  assert.deepEqual(
    findNextCourseGradeSeat({ currentSeatId: '1-1', seatIds, visitedSeatIds: new Set(['1-1']) }),
    { seatId: '1-2', completedPass: false },
  );
  assert.deepEqual(
    findNextCourseGradeSeat({ currentSeatId: '1-2', seatIds, visitedSeatIds: new Set(['1-1', '1-2']) }),
    { seatId: '2-2', completedPass: false },
  );
  assert.deepEqual(
    findNextCourseGradeSeat({
      currentSeatId: '2-2',
      seatIds,
      visitedSeatIds: new Set(['1-1', '1-2', '2-1', '2-2']),
    }),
    { seatId: '1-5', completedPass: false },
  );
});

test('grade picker ignores diagonal seats and reports a completed pass after the last seat', () => {
  const seatIds = ['1-1', '2-2', '1-2'];
  assert.deepEqual(
    findNextCourseGradeSeat({ currentSeatId: '1-1', seatIds, visitedSeatIds: new Set(['1-1']) }),
    { seatId: '1-2', completedPass: false },
  );
  assert.deepEqual(
    findNextCourseGradeSeat({
      currentSeatId: '1-2',
      seatIds,
      visitedSeatIds: new Set(seatIds),
    }),
    { seatId: '1-1', completedPass: true },
  );
});
