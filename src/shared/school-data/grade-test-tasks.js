import { GRADE_TEST_AFB_OPTIONS } from "./defaults.js";

function normalizeTaskId(value) {
  return String(value || "").trim();
}

function normalizeCompetenceId(value) {
  return String(value || "").replace(/[^\w-]+/g, "-").replace(/-+/g, "-").replace(/^-|-$/g, "").trim();
}

function normalizeMaxBe(value) {
  const text = String(value ?? "").trim().replace(".", ",");
  if (!/^\d+(?:,\d)?$/.test(text)) return null;
  const number = Number(text.replace(",", "."));
  return Number.isFinite(number) && number >= 0 && Math.abs(number * 2 - Math.round(number * 2)) < 0.0000001
    ? Math.round(number * 2) / 2
    : null;
}

export function formatGradeSubTaskLetter(index) {
  let number = index + 1;
  let label = "";
  while (number > 0) {
    number -= 1;
    label = String.fromCharCode(97 + number % 26) + label;
    number = Math.floor(number / 26);
  }
  return label;
}

export function normalizeGradeTestTasks(tasks = [], options = {}) {
  const usedIds = new Set();
  const normalizeId = (value) => {
    let id = value;
    let suffix = 2;
    while (usedIds.has(id)) id = `${value}-${suffix++}`;
    usedIds.add(id);
    return id;
  };
  const normalizeItems = (items, prefix = "") => (Array.isArray(items) ? items : [])
    .map((raw, index) => {
      const item = raw && typeof raw === "object" ? raw : {};
      const id = normalizeId(normalizeTaskId(item.id) || `${prefix}${index + 1}`);
      const afb = String(item.afb || "").trim().toUpperCase();
      return {
        id,
        title: String(item.title || "").trim().replace(/\s+/g, " ") || `Aufgabe ${index + 1}`,
        maxBe: normalizeMaxBe(item.maxBe),
        afb: GRADE_TEST_AFB_OPTIONS.includes(afb) ? afb : "",
        deficitDiagnosisFollowUp: item.deficitDiagnosisFollowUp === true,
        competenceExpectationIds: [...new Set((Array.isArray(item.competenceExpectationIds) ? item.competenceExpectationIds : [])
          .map(normalizeCompetenceId).filter(Boolean))],
        customCompetenceText: String(item.customCompetenceText || "").trim(),
        ...(item.isBonus === true ? { isBonus: true } : {}),
        sortOrder: Number(item.sortOrder || index + 1),
        source: item
      };
    })
    .sort((left, right) => left.sortOrder - right.sortOrder)
    .map((task, index) => ({ ...task, sortOrder: index + 1 }));
  let normalized = normalizeItems(tasks);
  if (!normalized.length && options.ensureDefault !== false) normalized = normalizeItems([{}]);
  const taskStructures = normalized.map(({ source, ...task }) => ({
    task, source, subTasks: normalizeItems(source.subTasks, `${task.id}-part-`)
  }));
  let bonusAssigned = false;
  const claimBonus = (task) => {
    if (task.isBonus !== true) return task;
    const { isBonus, ...rest } = task;
    if (bonusAssigned) return rest;
    bonusAssigned = true;
    return task;
  };
  const withItems = (task, source) => {
    if (!Array.isArray(source.items) || !source.items.length) return task;
    const items = source.items.map((item, index) => ({
      id: normalizeId(normalizeTaskId(item?.id) || `${task.id}-item-${index + 1}`),
      title: String(item?.title || "").trim().replace(/\s+/g, " ") || `Item ${index + 1}`,
      maxBe: normalizeMaxBe(item?.maxBe),
      ...(item?.importKey ? { importKey: String(item.importKey) } : {}),
      ...(Array.isArray(item?.content?.runs) ? { content: { runs: item.content.runs.map((run) => ({
        text: String(run?.text ?? ""),
        bold: run?.bold === true,
        italic: run?.italic === true,
        math: run?.math === true,
        paragraphBreak: run?.paragraphBreak === true,
        ...(run?.list === "hyphenBullet" ? { list: run.list, listLevel: Number(run.listLevel) || 0 } : {})
      })) } } : {})
    }));
    return { ...task, maxBe: null, items };
  };
  return taskStructures.map(({ task, source, subTasks }) => {
    if (!subTasks.length) return withItems(claimBonus(task), source);
    const parent = claimBonus({ ...task, maxBe: null, afb: "" });
    return { ...parent, subTasks: subTasks.map(({ source: childSource, ...child }) => withItems(claimBonus(child), childSource)) };
  });
}

function hasGradeTaskCompetences(task) {
  return Boolean(task?.competenceExpectationIds?.length || task?.customCompetenceText);
}

export function resolveGradeSubTaskInheritance(parent, child) {
  const resolved = { ...child };
  if (parent?.deficitDiagnosisFollowUp === true) {
    resolved.deficitDiagnosisFollowUp = true;
    resolved.inheritedDeficitFollowUp = true;
  }
  if (parent?.isBonus === true) {
    resolved.isBonus = true;
    resolved.inheritedBonus = true;
  }
  if (hasGradeTaskCompetences(parent)) {
    resolved.competenceExpectationIds = [...parent.competenceExpectationIds];
    resolved.customCompetenceText = parent.customCompetenceText;
    resolved.inheritedCompetences = true;
  }
  return resolved;
}

export function getGradeTestTaskUnits(tasks = []) {
  return normalizeGradeTestTasks(tasks, { ensureDefault: false }).flatMap((task, index) => (
    task.subTasks?.length
      ? task.subTasks.map((child, childIndex) => ({
        ...resolveGradeSubTaskInheritance(task, child),
        label: `${index + 1}${formatGradeSubTaskLetter(childIndex)}`,
        parentId: task.id
      }))
      : [{ ...task, label: String(index + 1), parentId: null }]
  ));
}

function getGradeTestUnitItems(unit) {
  return (unit.items || []).map((item, index) => ({
    ...item,
    label: `${unit.label}.${index + 1}`,
    itemOf: unit.id,
    parentId: unit.parentId,
    afb: unit.afb,
    ...(unit.isBonus ? { isBonus: true, inheritedBonus: true } : {})
  }));
}

export function getGradeTestScoringTasks(tasks = []) {
  return getGradeTestTaskUnits(tasks).flatMap((unit) => unit.items?.length ? getGradeTestUnitItems(unit) : [unit]);
}

export function getGradeTestDetailRows(tasks = []) {
  return getGradeTestTaskUnits(tasks).flatMap((unit) => [unit, ...getGradeTestUnitItems(unit)]);
}

export function mapGradeTestScoringTasks(tasks, transform) {
  const mapUnit = (unit) => unit.items?.length ? { ...transform(unit), items: unit.items.map(transform) } : transform(unit);
  return normalizeGradeTestTasks(tasks, { ensureDefault: false }).map((task) => (
    task.subTasks?.length ? { ...task, subTasks: task.subTasks.map(mapUnit) } : mapUnit(task)
  ));
}

export function calculateGradeTaskScoreSummary(tasks, scores = {}) {
  const leaves = getGradeTestScoringTasks(tasks);
  let earnedSum = 0;
  let enteredCount = 0;
  let invalid = false;
  leaves.forEach((task) => {
    if (!Object.prototype.hasOwnProperty.call(scores, task.id)) return;
    const score = normalizeMaxBe(scores[task.id]);
    if (score === null) {
      if (scores[task.id] !== null && scores[task.id] !== "") invalid = true;
      return;
    }
    if (!(task.maxBe > 0) || score > task.maxBe) invalid = true;
    earnedSum += score;
    enteredCount += 1;
  });
  return {
    maxSum: leaves.reduce((sum, task) => sum + Number(task.maxBe || 0), 0),
    earnedSum: enteredCount ? earnedSum : null,
    invalid,
    incomplete: enteredCount < leaves.length || leaves.some((task) => !(task.maxBe > 0))
  };
}

export function isGradeTaskGroupDeficitFollowUpScore(task, scores = {}) {
  if (task?.deficitDiagnosisFollowUp !== true || !(task.subTasks?.length || task.items?.length)) return false;
  if (getGradeTestScoringTasks([task]).some((child) => !(child.maxBe > 0))) return false;
  const summary = calculateGradeTaskScoreSummary([task], scores || {});
  return !summary.invalid && summary.earnedSum !== null && summary.earnedSum < summary.maxSum / 3;
}

export function getGradeTestDeficitFollowUpTargets(tasks = []) {
  const normalized = normalizeGradeTestTasks(tasks, { ensureDefault: false });
  const leaves = getGradeTestTaskUnits(normalized);
  return normalized.flatMap((task, index) => {
    if (task.subTasks?.length && task.deficitDiagnosisFollowUp === true) {
      return [{ id: task.id, label: String(index + 1), task, isGroup: true }];
    }
    const ownLeaves = task.subTasks?.length
      ? leaves.filter((leaf) => leaf.parentId === task.id)
      : leaves.filter((leaf) => leaf.id === task.id);
    return ownLeaves
      .filter((leaf) => leaf.deficitDiagnosisFollowUp === true && leaf.inheritedDeficitFollowUp !== true)
      .map((leaf) => ({ id: leaf.id, label: leaf.label, task: leaf, isGroup: Boolean(leaf.items?.length) }));
  });
}

export function calculateGradeTaskAverageSummary(tasks, scoreEntries = []) {
  const summaries = scoreEntries.map((scores) => calculateGradeTaskScoreSummary(tasks, scores || {}));
  const entered = summaries.filter((summary) => summary.earnedSum !== null);
  return {
    earnedAverage: entered.length ? entered.reduce((sum, summary) => sum + summary.earnedSum, 0) / entered.length : null,
    invalid: summaries.some((summary) => summary.invalid)
  };
}
