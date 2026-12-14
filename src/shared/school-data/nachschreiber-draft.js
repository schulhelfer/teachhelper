export const NACHSCHREIBER_DRAFT_SETTING = 'nachschreiberDraft';
export const NACHSCHREIBER_SOURCE_AGE_SETTING = 'nachschreiberSourceAgeLimits';

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const CLOCK_TIME = /^(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d$/;
const DAY_MS = 86400000;
const text = (value) => typeof value === 'string' ? value : '';
const list = (value) => Array.isArray(value) ? value : [];
const isLesson = (value) => Number.isSafeInteger(value) && value > 0;

export function normalizeNachschreiberSenderName(value) {
  if (typeof value === 'string') {
    const name = value.trim();
    const separator = name.search(/\s/);
    return separator === -1
      ? { firstName: name, lastName: '' }
      : { firstName: name.slice(0, separator), lastName: name.slice(separator).trim() };
  }
  return { firstName: text(value?.firstName).trim(), lastName: text(value?.lastName).trim() };
}

function validDate(value) {
  if (!ISO_DATE.test(text(value))) return '';
  const date = new Date(`${value}T00:00:00Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value ? value : '';
}

export function getIsoWeek(date) {
  const utc = new Date(date);
  utc.setUTCDate(utc.getUTCDate() + 4 - (utc.getUTCDay() || 7));
  const weekYear = utc.getUTCFullYear();
  const yearStart = new Date(utc);
  yearStart.setUTCMonth(0, 1);
  const weekNumber = 1 + Math.floor((utc - yearStart) / (7 * DAY_MS));
  return { weekNumber, weekKey: `${weekYear}-${weekNumber}` };
}

export function localCalendarDate(date = new Date()) {
  return [String(date.getFullYear()).padStart(4, '0'), ...[date.getMonth() + 1, date.getDate()]
    .map((value) => String(value).padStart(2, '0'))].join('-');
}

export function normalizeNachschreiberSourceAgeLimits(value) {
  return { csvDays: isLesson(value?.csvDays) ? value.csvDays : 7, pdfMonths: isLesson(value?.pdfMonths) ? value.pdfMonths : 3 };
}

export function isNachschreiberSourceOutdated({ type, importedOn }, limits, today) {
  const since = new Date(`${importedOn}T00:00:00Z`);
  const now = new Date(`${today}T00:00:00Z`);
  if (type === 'csv') return (now - since) / DAY_MS > limits.csvDays;
  const day = since.getUTCDate();
  since.setUTCMonth(since.getUTCMonth() + limits.pdfMonths, 1);
  const monthEnd = new Date(since);
  monthEnd.setUTCMonth(monthEnd.getUTCMonth() + 1, 0);
  since.setUTCDate(Math.min(day, monthEnd.getUTCDate()));
  return now > since;
}

function normalizeSourceExam(raw, type) {
  const date = validDate(raw?.date);
  const groups = text(raw?.groups);
  if (!date || !groups) return null;
  const exam = { date, ...getIsoWeek(date), title: text(raw.title), groups, teacher: text(raw.teacher) };
  if (type === 'pdf') {
    const { startLesson, endLesson, durationMinutes } = raw;
    if (!isLesson(startLesson) || !isLesson(endLesson) || endLesson < startLesson
      || (durationMinutes !== null && !isLesson(durationMinutes))) return null;
    return { ...exam, source: 'pdf', startLesson, endLesson, durationMinutes };
  }
  const { startTime, endTime } = raw;
  if (!exam.teacher || ((startTime !== '' || endTime !== '')
    && (!CLOCK_TIME.test(text(startTime)) || !CLOCK_TIME.test(text(endTime)) || startTime >= endTime))) return null;
  return { ...exam, startTime, endTime };
}

function normalizeExamSource(raw) {
  const type = raw?.type;
  const fileName = text(raw?.fileName);
  const importedOn = validDate(raw?.importedOn);
  if ((type !== 'csv' && type !== 'pdf') || !fileName || !importedOn) return null;
  const exams = list(raw.exams).map((exam) => normalizeSourceExam(exam, type)).filter(Boolean);
  return exams.length ? { type, fileName, importedOn, exams, hasTimingNotes: type === 'pdf' && raw.hasTimingNotes === true } : null;
}

function normalizeSuggestion(raw) {
  const date = validDate(raw?.date);
  const startTime = text(raw?.startTime);
  const endTime = text(raw?.endTime);
  const makeupLessons = list(raw?.makeupLessons).filter(isLesson);
  const pdf = raw?.source === 'pdf';
  if (!date || !CLOCK_TIME.test(startTime)
    || (pdf ? !makeupLessons.length : !CLOCK_TIME.test(endTime) || startTime >= endTime)) return null;
  return {
    source: pdf ? 'pdf' : 'csv', date, startTime, endTime,
    title: text(raw.title), groups: text(raw.groups), teacher: text(raw.teacher),
    ownExamCount: pdf ? null : Number.isInteger(raw.ownExamCount) && raw.ownExamCount >= 0 ? raw.ownExamCount : 0,
    freePeriodLessons: list(raw.freePeriodLessons).filter(isLesson), makeupLessons,
    fullyCoveredByFreePeriods: raw.fullyCoveredByFreePeriods === true,
  };
}

export function normalizeNachschreiberDraft(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const students = list(value.students).filter((row) => row && typeof row === 'object').map((row) => ({
    name: text(row.name),
    year: /^(?:[5-9]|1[0-3])$/.test(text(row.year)) ? row.year : '',
    classLetter: /^[a-e]$/.test(text(row.classLetter)) ? row.classLetter : '',
  }));
  const freePeriods = new Map();
  for (const row of list(value.freePeriods)) {
    if (Number.isInteger(row?.weekday) && row.weekday >= 1 && row.weekday <= 5 && isLesson(row.lesson)) {
      freePeriods.set(`${row.weekday}-${row.lesson}`, { weekday: row.weekday, lesson: row.lesson });
    }
  }
  const result = Array.isArray(value.result?.suggestions) && students.length > 0
    && students.every((row) => row.year && row.classLetter) ? {
      suggestions: value.result.suggestions.map(normalizeSuggestion).filter(Boolean),
      missingPdfLessonTimes: value.result.missingPdfLessonTimes === true,
      hasPdfTimingNotes: value.result.hasPdfTimingNotes === true,
    } : null;
  const sender = normalizeNachschreiberSenderName(value.sender ?? value.senderName);
  const draft = {
    students, freePeriods: [...freePeriods.values()], result,
    examSources: list(value.examSources).map(normalizeExamSource).filter(Boolean),
    duration: /^[1-4]$/.test(text(value.duration)) ? value.duration : '1',
    startDate: validDate(value.startDate), endDate: validDate(value.endDate),
    iservPrefix: text(value.iservPrefix), sender,
  };
  const hasStudent = students.length > 1 || students.some((row) => row.name || row.year || row.classLetter);
  return hasStudent || freePeriods.size || result || draft.examSources.length || draft.duration !== '1'
    || draft.startDate || draft.endDate || draft.iservPrefix || sender.firstName || sender.lastName ? draft : null;
}
