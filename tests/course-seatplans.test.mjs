import assert from 'node:assert/strict';
import test from 'node:test';
import { WorkspaceStore } from '../src/modules/workspace/store.js';
import { resolveCourseSeatPlan } from '../src/shared/school-data/seatplan-transfer.js';

function createStore() {
  const store = new WorkspaceStore();
  store._saveGradeVault = () => {};
  return store;
}

test('legacy course seatplan becomes the current plan', () => {
  const store = createStore();
  const state = store.normalizeGradeVaultState({
    gradeSeatPlans: [{ courseId: 7, plan: { activeSeats: ['a1'] }, updatedAt: '2026-01-01T10:00:00.000Z' }]
  });
  store.gradeVaultState = state;
  const plans = store.listGradeSeatPlans(7);
  assert.equal(plans.length, 1);
  assert.ok(plans[0].id);
  assert.equal(plans[0].isCurrent, true);
  assert.equal(plans[0].room, '');
  assert.deepEqual(plans[0].slotIds, []);
  assert.deepEqual(store.getGradeSeatPlan(7), { activeSeats: ['a1'] });
});

test('room settings round-trip, and reassigning a timetable block is exclusive within the course', () => {
  const store = createStore();
  const yearId = store.getActiveSchoolYear().id;
  const courseId = store.createCourse(yearId, 'Testkurs');
  const otherCourseId = store.createCourse(yearId, 'Weitere Lerngruppe');
  const monday = store.createSlot(courseId, 1, 1, 2, null, null, 1);
  const thursday = store.createSlot(courseId, 4, 3, 1, null, null, 2);
  const foreign = store.createSlot(otherCourseId, 2, 1, 1);
  const standard = store.createGradeSeatPlan(courseId, { activeSeats: ['1-1'] });
  const alternate = store.createGradeSeatPlan(courseId, { activeSeats: ['1-2'] });
  const resolve = slotId => resolveCourseSeatPlan(store.listGradeSeatPlans(courseId), slotId);

  store.updateGradeSeatPlanSettings(courseId, alternate.id, { room: '  B12  ', slotIds: [monday, thursday, monday] });
  store.replaceGradeVaultState(store.exportGradeVaultStateSnapshot());
  assert.equal(resolve(monday).room, 'B12');
  assert.deepEqual(resolve(monday).slotIds, [monday, thursday]);
  assert.equal(resolve(thursday).id, alternate.id);
  assert.equal(resolve(foreign).id, standard.id);
  assert.throws(() => store.updateGradeSeatPlanSettings(courseId, standard.id, {
    room: 'R04', slotIds: [monday, foreign],
  }), /gehört nicht mehr zum Kurs/);
  assert.equal(resolve(monday).id, alternate.id);

  store.updateGradeSeatPlanSettings(courseId, standard.id, { room: 'R04', slotIds: [monday] });
  assert.equal(resolve(monday).id, standard.id);
  assert.deepEqual(resolve(thursday).slotIds, [thursday]);
  store.updateGradeSeatPlanSettings(courseId, standard.id, { room: '', slotIds: [] });
  assert.equal(resolve(monday).room, '');
  assert.deepEqual(resolve(monday).slotIds, []);
  store.deleteSlot(thursday);
  assert.throws(() => store.updateGradeSeatPlanSettings(courseId, alternate.id, {
    room: 'B12', slotIds: [thursday],
  }), /gehört nicht mehr zum Kurs/);
  store.updateGradeSeatPlanSettings(courseId, alternate.id, { room: 'B12', slotIds: [monday] });
  assert.equal(resolve(monday).id, alternate.id);
  store.deleteGradeSeatPlan(courseId, alternate.id);
  assert.equal(resolve(monday).id, standard.id);
});

test('creating, activating and deleting plans keeps exactly one current plan', () => {
  const store = createStore();
  store.gradeVaultState = store.normalizeGradeVaultState(null);
  const first = store.createGradeSeatPlan(7, { activeSeats: ['a1'], students: [{ id: 1 }] });
  const second = store.createGradeSeatPlan(7, { activeSeats: ['b1'] });
  assert.notEqual(first.id, second.id);
  assert.equal(first.isCurrent, true);
  assert.equal(second.isCurrent, false);
  assert.equal(Object.hasOwn(store.listGradeSeatPlans(7)[1].plan, 'students'), false);
  assert.deepEqual(store.getGradeSeatPlan(7), { activeSeats: ['a1'] });
  store.setCurrentGradeSeatPlan(7, second.id);
  assert.deepEqual(store.getGradeSeatPlan(7), { activeSeats: ['b1'] });
  store.deleteGradeSeatPlan(7, second.id);
  assert.equal(store.listGradeSeatPlans(7)[0].id, first.id);
  assert.equal(store.listGradeSeatPlans(7)[0].isCurrent, true);
  store.deleteGradeSeatPlan(7, first.id);
  assert.deepEqual(store.listGradeSeatPlans(7), []);
  assert.equal(store.getGradeSeatPlan(7), null);
});

test('deleting the current plan selects the most recently saved remaining plan', () => {
  const store = createStore();
  store.gradeVaultState = store.normalizeGradeVaultState(null);
  const first = store.createGradeSeatPlan(7, { activeSeats: ['a1'] });
  const second = store.createGradeSeatPlan(7, { activeSeats: ['b1'] });
  const third = store.createGradeSeatPlan(7, { activeSeats: ['c1'] });
  store.setCurrentGradeSeatPlan(7, first.id);
  store.deleteGradeSeatPlan(7, first.id);
  assert.equal(store.listGradeSeatPlans(7).find((plan) => plan.isCurrent)?.id, third.id);
  assert.equal(store.listGradeSeatPlans(7).some((plan) => plan.id === second.id), true);
});

test('removing the standard survives reloading and preserves timetable assignments', () => {
  const store = createStore();
  const courseId = store.createCourse(store.getActiveSchoolYear().id, 'Testkurs');
  const monday = store.createSlot(courseId, 1, 1, 1);
  const standard = store.createGradeSeatPlan(courseId, { activeSeats: ['1-1'] });
  const alternate = store.createGradeSeatPlan(courseId, { activeSeats: ['1-2'] });
  store.updateGradeSeatPlanSettings(courseId, standard.id, { room: 'A12', slotIds: [monday] });

  assert.equal(store.unsetCurrentGradeSeatPlan(courseId, alternate.id), null);
  assert.equal(store.getGradeSeatPlan(courseId).activeSeats[0], '1-1');
  assert.equal(store.unsetCurrentGradeSeatPlan(courseId, standard.id).isCurrent, false);
  store.replaceGradeVaultState(store.exportGradeVaultStateSnapshot());

  const plans = store.listGradeSeatPlans(courseId);
  assert.equal(plans.length, 2);
  assert.ok(plans.every(plan => plan.isCurrent === false));
  assert.equal(store.getGradeSeatPlan(courseId), null);
  assert.equal(resolveCourseSeatPlan(plans), null);
  assert.equal(resolveCourseSeatPlan(plans, monday).room, 'A12');

  store.setCurrentGradeSeatPlan(courseId, alternate.id);
  assert.equal(store.unsetCurrentGradeSeatPlan(courseId, standard.id), null);
  assert.equal(store.getGradeSeatPlan(courseId).activeSeats[0], '1-2');
});
