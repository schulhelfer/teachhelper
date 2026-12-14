import { assertFileSizeAtMost, FILE_LIMITS, readFileArrayBufferWithTimeout } from '../../shared/file-guards.js';
import { dataTransferHasFiles, isCsvFile } from '../../shared/file-io.js';
import { NACHSCHREIBER_DEFAULT_SENDER_SETTING } from '../../shared/school-data/defaults.js';
import { WORKSPACE_STATE_EVENT } from '../../shared/school-data/messages.js';
import {
  NACHSCHREIBER_DRAFT_SETTING, NACHSCHREIBER_SOURCE_AGE_SETTING, isNachschreiberSourceOutdated, localCalendarDate,
  normalizeNachschreiberDraft, normalizeNachschreiberSenderName, normalizeNachschreiberSourceAgeLimits,
} from '../../shared/school-data/nachschreiber-draft.js';
import { mountDateCalendar } from './date-calendar.js';
import { readPdfExamSchedule } from './pdf-schedule.js';
import { getUsableLessonTimes, mergeExamSchedules, parseExamSchedule, rankExamSuggestions, WEEKLY_EXAM_WARNING_THRESHOLD } from './schedule.js';

const germanListFormat = new Intl.ListFormat('de');
const WEEKDAYS = ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'];

function decodeCsv(buffer) {
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(buffer);
  } catch {
    return new TextDecoder('windows-1252').decode(buffer);
  }
}

function formatTime(time) {
  return time.endsWith(':00') ? time.slice(0, 5) : time;
}

function formatLessons(lessons) {
  return `${germanListFormat.format(lessons.map((number) => `${number}.`))} Stunde`;
}

function formatLessonNumbers(lessons) {
  const consecutive = lessons.every((lesson, index) => index === 0 || lesson === lessons[index - 1] + 1);
  return consecutive && lessons.length > 1 ? `${lessons[0]}–${lessons.at(-1)}` : lessons.join(', ');
}

function formatLessonPhrase(lessons) {
  return lessons.length ? formatLessons(lessons) : '[XXX]. Stunde';
}

function noticeStudentName({ name, number }, multiple) {
  return name || (multiple ? `[Prüflingsname ${number}]` : '[Prüflingsname]');
}

function formatNoticeStudents(students) {
  return germanListFormat.format(students.map((student) => (
    `${noticeStudentName(student, students.length > 1)} (${student.studentClass})`
  )));
}

function buildTeacherNotice(date, { makeupLessons }, students, { firstName }) {
  const multiple = students.length > 1;
  const work = multiple ? 'versäumte schriftliche Arbeiten' : 'eine versäumte schriftliche Arbeit';
  const action = multiple
    ? 'die genannten Prüflinge zum vorgeschlagenen Termin ihre Arbeiten nachschreiben'
    : `${noticeStudentName(students[0], false)} in dieser Stunde die Arbeit nachschreibt`;
  return [
    'Hallo [Lehrkraftname],',
    `am ${date}, würde ich gerne ${formatNoticeStudents(students)} in der ${formatLessonPhrase(makeupLessons)} ${work} nachschreiben lassen.`,
    `Da der Nachschreibtermin in Deinen Unterricht fällt, möchte ich Dich fragen, ob Du damit einverstanden wärst, dass ${action}.`,
    'Viele Grüße',
    firstName || '[Vorname]',
  ].join('\n');
}

function buildSupervisionRequest(date, { teacher, groups, makeupLessons, source }, students, { firstName: senderFirstName }) {
  const firstName = teacher.split(/\s+/, 1)[0] || '[Lehrkraftname]';
  const group = source === 'pdf' ? `Deinem Kurs „${groups}“, für den` : `Deiner Lerngruppe „${groups}“, für die`;
  const multiple = students.length > 1;
  const studentList = formatNoticeStudents(students);
  const work = multiple ? 'versäumte schriftliche Arbeiten' : 'eine versäumte schriftliche Arbeit';
  const action = multiple ? 'ihre Arbeiten nachschreiben' : 'die Arbeit nachschreibt';
  return [
    `Hallo ${firstName},`,
    `am ${date}, würde ich gerne in der ${formatLessonPhrase(makeupLessons)} ${work} nachschreiben lassen.`,
    `Wäre es möglich, dass ${studentList} unter Deiner Aufsicht zusammen mit ${group} Du zu diesem Termin eine schriftliche Arbeit angesetzt hast, ${action}?`,
    'Viele Grüße',
    senderFirstName || '[Vorname]',
  ].join('\n');
}

function buildStudentNotice(date, { teacher, makeupLessons, fullyCoveredByFreePeriods }, students, { firstName, lastName }) {
  const teacherLastName = teacher.replace(/^\S+\s*/, '') || '[Nachname der Lehrkraft]';
  const signature = [firstName, lastName].filter(Boolean).join(' ') || '[Absender]';
  const lesson = makeupLessons.length ? formatLessons(makeupLessons) : '[Stunde]';
  const multiple = students.length > 1;
  const greeting = students
    .map((student, index) => `${index === 0 ? 'Hallo' : 'hallo'} ${noticeStudentName(student, multiple)}`)
    .join(', ');
  const registration = multiple
    ? 'Für das Nachschreiben Eurer versäumten schriftlichen Arbeiten habe ich Euch'
    : 'Für das Nachschreiben Deiner versäumten schriftlichen Arbeit habe ich Dich';
  const instructions = multiple
    ? 'Ihr erhaltet dort Eure Arbeiten und schreibt sie unter der Aufsicht der Lehrkraft nach.'
    : 'Du erhältst dort Deine Arbeit und schreibst diese unter der Aufsicht der Lehrkraft nach.';
  const paragraphs = [
    `${greeting},`,
    multiple ? 'hoffentlich geht es Euch bald wieder besser!' : 'hoffentlich geht es Dir bald wieder besser!',
    `${registration} für einen Termin angemeldet, an dem die Lehrkraft ${teacherLastName} bereits eine schriftliche Arbeit in einer anderen Lerngruppe durchführt. ${instructions}`,
  ];
  if (!fullyCoveredByFreePeriods) {
    paragraphs.push(multiple
      ? 'Die Lehrkräfte, bei denen Ihr zu diesem Zeitpunkt regulär Unterricht hättet, habe ich bereits informiert. Dennoch würde ich Euch bitten, Eure jeweiligen Lehrkräfte auch selbst über Euren Nachschreibtermin in Kenntnis zu setzen.'
      : 'Die Lehrkraft, bei der Du zu diesem Zeitpunkt regulär Unterricht hättest, habe ich bereits informiert. Dennoch würde ich Dich bitten, sie auch selbst über Deinen Nachschreibtermin in Kenntnis zu setzen.');
  }
  const appointment = multiple ? 'Euer Nachschreibtermin' : 'Dein Nachschreibtermin';
  const excuse = 'in der Sekundarstufe I (Jahrgänge 5–10) eine schriftliche Entschuldigung bzw. in der Sekundarstufe II (Jahrgänge 11–13) eine ärztliche Bescheinigung';
  paragraphs.push(
    `${appointment}:\n\n- Datum: ${date}\n- Raum: [XXX]\n- Zeit: ${lesson}`,
    multiple
      ? `Bitte denkt daran, dass Ihr ${excuse} vorlegen müsst, um nachschreiben zu können.`
      : `Bitte denk daran, dass Du ${excuse} vorlegen musst, um nachschreiben zu können.`,
    `Viele Grüße\n${signature}`,
  );
  return paragraphs.join('\n\n');
}

export function mountNachschreiber(root, { sidebar, getLessonTimes = () => [], getWorkspace = () => null }) {
  const doc = root.ownerDocument;
  const view = doc.defaultView;
  const settingsTrigger = sidebar.querySelector('#nachschreiber-settings-trigger');
  const fileInput = sidebar.querySelector('#nachschreiber-file');
  const upload = sidebar.querySelector('#nachschreiber-drop-zone');
  const importStatus = sidebar.querySelector('#nachschreiber-csv-status');
  const sourceList = sidebar.querySelector('#nachschreiber-file-list');
  const updateFileInput = sidebar.querySelector('#nachschreiber-update-file');
  const importErrors = sidebar.querySelector('#nachschreiber-file-errors');
  const iservPrefix = sidebar.querySelector('#nachschreiber-iserv-prefix');
  const iservLink = sidebar.querySelector('#nachschreiber-iserv-link');
  const iservLinkHint = sidebar.querySelector('#nachschreiber-iserv-link-hint');
  const form = sidebar.querySelector('#nachschreiber-form');
  const studentList = sidebar.querySelector('#nachschreiber-student-list');
  const studentTemplate = studentList.firstElementChild.cloneNode(true);
  const addStudent = sidebar.querySelector('#nachschreiber-add-student');
  const senderFirstName = sidebar.querySelector('#nachschreiber-sender-first-name');
  const senderLastName = sidebar.querySelector('#nachschreiber-sender-last-name');
  const periodTemplate = sidebar.querySelector('#nachschreiber-period-row');
  const addPeriod = sidebar.querySelector('#nachschreiber-add-period');
  const periodHint = sidebar.querySelector('#nachschreiber-period-hint');
  const periodList = sidebar.querySelector('#nachschreiber-period-list');
  const duration = sidebar.querySelector('#nachschreiber-duration');
  const submit = sidebar.querySelector('#nachschreiber-submit');
  const clear = sidebar.querySelector('#nachschreiber-clear');
  const save = sidebar.querySelector('#nachschreiber-save');
  const saveError = sidebar.querySelector('#nachschreiber-save-error');
  const clearDialog = root.querySelector('#nachschreiber-clear-dialog');
  const resultStatus = root.querySelector('#nachschreiber-result-status');
  const results = root.querySelector('#nachschreiber-results');
  const resultRows = root.querySelector('#nachschreiber-result-rows');
  const ownExamCount = root.querySelector('#nachschreiber-own-exam-count');
  const ownExamCountLabel = ownExamCount.textContent;
  const settingsDialog = root.querySelector('#nachschreiber-settings-dialog');
  const settingsForm = settingsDialog.querySelector('form');
  const defaultSenderFirstName = settingsDialog.querySelector('#nachschreiber-default-sender-first-name');
  const defaultSenderLastName = settingsDialog.querySelector('#nachschreiber-default-sender-last-name');
  const csvAgeDays = settingsDialog.querySelector('#nachschreiber-csv-age-days');
  const pdfAgeMonths = settingsDialog.querySelector('#nachschreiber-pdf-age-months');
  const sourceAgeStatus = root.querySelector('#nachschreiber-source-age-status');
  const settingsDatabaseHint = settingsDialog.querySelector('#nachschreiber-settings-database-hint');
  const settingsError = settingsDialog.querySelector('#nachschreiber-settings-error');
  const settingsCancel = settingsDialog.querySelector('#nachschreiber-settings-cancel');
  const settingsSave = settingsDialog.querySelector('#nachschreiber-settings-save');
  const noticeDialog = root.querySelector('#nachschreiber-notice-dialog');
  const noticeTitle = root.querySelector('#nachschreiber-notice-title');
  const noticeStudents = root.querySelector('#nachschreiber-notice-students');
  const noticeText = root.querySelector('#nachschreiber-notice-text');
  const noticeStatus = root.querySelector('#nachschreiber-notice-status');
  const noticeClose = root.querySelector('#nachschreiber-notice-close');
  const noticeCopy = root.querySelector('#nachschreiber-notice-copy');
  const controller = new AbortController();
  const { signal } = controller;
  const periodRows = new Map();
  const examSources = new Map();
  const pendingFiles = [];
  const noticeBuilders = new WeakMap();
  let lessonTimes = [];
  let lessonTimesSignature = '';
  let periodRowId = 0;
  let studentRowId = 0;
  let exams = [];
  let hasPdfTimingNotes = false;
  let importController = null;
  let updateSourceRow = null;
  let sourceAgeTimer = 0;
  let noticeCopyId = 0;
  let noticeSelection = null;
  let savingSettings = false;
  let currentResult = null;
  let draftContext = null;
  let draftTimer = 0;
  let draftPending = false;
  let restoringDraft = false;
  let manualSave = null;
  let manualSaveError = '';
  const { startDate, endDate, updateDateBounds, close: closeDateCalendar } = mountDateCalendar(root, sidebar, {
    signal, onDateChange: clearResults,
  });

  function readDraft() {
    return {
      students: readStudents(), freePeriods: readFreePeriods(), result: currentResult,
      examSources: [...examSources.values()],
      duration: duration.value, startDate: startDate.value, endDate: endDate.value,
      iservPrefix: iservPrefix.value, sender: readSenderName(),
    };
  }

  function renderDraftControls(session) {
    save.hidden = !session?.manual;
    save.disabled = !session?.ready || (manualSave !== null && manualSave === draftContext)
      || !(draftPending || session.dirty || manualSaveError);
    const message = manualSaveError || session?.error || '';
    if (saveError.textContent !== message) saveError.textContent = message;
    saveError.hidden = !message;
  }

  function stopDraftTimer() {
    view.clearTimeout(draftTimer);
    draftTimer = 0;
  }

  function persistDraft() {
    stopDraftTimer();
    const context = draftContext;
    if (!draftPending || !context || restoringDraft) return;
    const { workspace, generation } = context;
    if (workspace !== getWorkspace()) return;
    draftPending = false;
    const updated = workspace.operations.updateNachschreiberDraft(generation, readDraft());
    if (draftContext !== context) return;
    draftPending = !updated;
    renderDraftControls(workspace.operations.getNachschreiberWorkSession());
  }

  function draftChanged({ typing = false } = {}) {
    if (restoringDraft || !draftContext) return;
    draftPending = true;
    if (!typing) {
      persistDraft();
      return;
    }
    stopDraftTimer();
    draftTimer = view.setTimeout(persistDraft, 300);
    renderDraftControls(draftContext.workspace.operations.getNachschreiberWorkSession());
  }

  function setDraft(draft) {
    restoringDraft = true;
    try {
      closeDateCalendar();
      if (noticeDialog.open) closeNoticeDialog();
      clearExamSources();
      for (const source of draft?.examSources || []) addExamSource(source);
      refreshExamSources();
      periodRows.clear();
      periodList.replaceChildren();
      periodList.hidden = true;
      studentList.replaceChildren();
      studentRowId = 0;
      for (const student of draft?.students || []) appendStudentRow(student);
      if (!studentList.children.length) appendStudentRow();
      updateStudentRemoveButtons();

      duration.value = draft?.duration ?? '1';
      startDate.value = draft?.startDate ?? '';
      endDate.value = draft?.endDate ?? '';
      iservPrefix.value = draft?.iservPrefix ?? '';
      senderFirstName.value = draft?.sender?.firstName ?? '';
      senderLastName.value = draft?.sender?.lastName ?? '';
      refreshSenderPlaceholders();
      updateDateBounds();
      updateIservLink();
      refreshLessonTimes();
      for (const period of draft?.freePeriods || []) appendPeriodRow(period);
      sortPeriodRows();

      currentResult = draft?.result ?? null;
      if (currentResult) renderSuggestions(currentResult);
      else clearResults();
    } finally {
      restoringDraft = false;
    }
  }

  function refreshDraftWorkspace() {
    const workspace = getWorkspace();
    const session = workspace?.operations?.getNachschreiberWorkSession?.();
    refreshSenderSettings(workspace);
    if (session && !session.ready) {
      renderDraftControls(session);
      return;
    }
    if ((draftContext || session)
      && (draftContext?.workspace !== workspace || draftContext?.generation !== session?.generation)) {
      stopDraftTimer();
      draftPending = false;
      manualSaveError = '';
      draftContext = session ? { workspace, generation: session.generation } : null;
      if (clearDialog.open) clearDialog.close('cancel');
      if (settingsDialog.open) settingsDialog.close();
      const saved = session ? workspace.data.getSetting(NACHSCHREIBER_DRAFT_SETTING) : null;
      setDraft(normalizeNachschreiberDraft(saved));
    }
    refreshLessonTimes();
    renderSourceAgeWarnings();
    if (draftPending && !draftTimer) persistDraft();
    renderDraftControls(workspace?.operations?.getNachschreiberWorkSession?.());
  }

  async function saveDraftManually() {
    if (!draftContext || save.disabled) return;
    persistDraft();
    const context = draftContext;
    if (!context || draftPending) return;
    const { workspace, generation } = context;
    manualSave = context;
    manualSaveError = '';
    renderDraftControls(workspace.operations.getNachschreiberWorkSession());
    try {
      if (!await workspace.operations.saveManualNachschreiberDraft(generation)) {
        throw new Error('Die Datenbankdatei konnte nicht gespeichert werden.');
      }
    } catch (error) {
      if (draftContext === context) manualSaveError = error?.message || 'Die Datenbankdatei konnte nicht gespeichert werden.';
    } finally {
      if (manualSave === context) manualSave = null;
      if (!signal.aborted) refreshDraftWorkspace();
    }
  }

  function readDefaultSenderName(workspace = getWorkspace()) {
    const name = workspace?.data?.getSetting?.(NACHSCHREIBER_DEFAULT_SENDER_SETTING);
    return normalizeNachschreiberSenderName(name);
  }

  function readSenderName() {
    return normalizeNachschreiberSenderName({ firstName: senderFirstName.value, lastName: senderLastName.value });
  }

  function readSourceAgeLimits(workspace = getWorkspace()) {
    return normalizeNachschreiberSourceAgeLimits(workspace?.data?.getSetting?.(NACHSCHREIBER_SOURCE_AGE_SETTING));
  }

  function canEditSettings(workspace) {
    return Boolean(workspace?.isReady?.()
      && workspace.operations?.hasShellDatabaseConnection?.()
      && typeof workspace.data?.getSetting === 'function'
      && typeof workspace.operations.saveNachschreiberSettings === 'function');
  }

  function refreshSenderPlaceholders(workspace = getWorkspace()) {
    const own = readSenderName();
    const defaultName = readDefaultSenderName(workspace);
    const useDefault = !own.firstName && !own.lastName;
    senderFirstName.placeholder = useDefault ? defaultName.firstName : '';
    senderLastName.placeholder = useDefault ? defaultName.lastName : '';
  }

  function refreshSenderSettings(workspace = getWorkspace()) {
    refreshSenderPlaceholders(workspace);
    const canEdit = canEditSettings(workspace);
    settingsDatabaseHint.hidden = canEdit;
    const disabled = !canEdit || savingSettings;
    defaultSenderFirstName.disabled = disabled;
    defaultSenderLastName.disabled = disabled;
    csvAgeDays.disabled = disabled;
    pdfAgeMonths.disabled = disabled;
    settingsSave.disabled = disabled;
    settingsCancel.disabled = savingSettings;
  }

  function openSettings() {
    const workspace = getWorkspace();
    const { firstName, lastName } = readDefaultSenderName(workspace);
    defaultSenderFirstName.value = firstName;
    defaultSenderLastName.value = lastName;
    const { csvDays, pdfMonths } = readSourceAgeLimits(workspace);
    csvAgeDays.value = csvDays;
    pdfAgeMonths.value = pdfMonths;
    const persistence = workspace?.getSnapshot?.()?.persistence;
    settingsError.textContent = persistence?.statusError ? persistence.statusText : '';
    settingsError.hidden = !settingsError.textContent;
    refreshSenderSettings(workspace);
    settingsTrigger.focus();
    settingsDialog.showModal();
  }

  async function saveSettings(event) {
    event.preventDefault();
    const workspace = getWorkspace();
    if (savingSettings || !canEditSettings(workspace) || !settingsForm.reportValidity()) return;
    const context = draftContext;
    const name = normalizeNachschreiberSenderName({ firstName: defaultSenderFirstName.value, lastName: defaultSenderLastName.value });
    const previousName = readDefaultSenderName(workspace);
    const sourceAgeLimits = { csvDays: csvAgeDays.valueAsNumber, pdfMonths: pdfAgeMonths.valueAsNumber };
    const previousLimits = readSourceAgeLimits(workspace);
    const changed = name.firstName !== previousName.firstName || name.lastName !== previousName.lastName
      || sourceAgeLimits.csvDays !== previousLimits.csvDays || sourceAgeLimits.pdfMonths !== previousLimits.pdfMonths;
    if (!changed && settingsError.hidden) {
      settingsDialog.close();
      return;
    }
    savingSettings = true;
    settingsError.hidden = true;
    refreshSenderSettings(workspace);
    try {
      if (!await workspace.operations.saveNachschreiberSettings({ sender: name, sourceAgeLimits })) {
        throw new Error('Die Datenbankdatei konnte nicht gespeichert werden.');
      }
      if (draftContext === context) settingsDialog.close();
    } catch (error) {
      if (draftContext === context) {
        settingsError.textContent = error?.message || 'Die Datenbankdatei konnte nicht gespeichert werden.';
        settingsError.hidden = false;
      }
    } finally {
      savingSettings = false;
      refreshSenderSettings();
      renderSourceAgeWarnings();
    }
  }

  function updateIservLink() {
    const address = iservPrefix.value.trim();
    const prefix = address.replace(/\.de$/i, '');
    const valid = prefix.length <= 250 && prefix.split('.').every((part) => (
      /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/i.test(part)
    ));
    iservLink.hidden = !valid;
    iservLinkHint.hidden = !address || valid;
    if (valid) {
      iservLink.href = `https://${prefix}.de/iserv/examplan?filter%5BTyp%5D%5B%5D=1`;
    } else {
      iservLink.removeAttribute('href');
    }
    if (iservLinkHint.hidden) iservPrefix.removeAttribute('aria-invalid');
    else iservPrefix.setAttribute('aria-invalid', 'true');
  }

  function renderImportStatus() {
    const importingFiles = Boolean(importController);
    const empty = !importingFiles && examSources.size === 0;
    submit.disabled = importingFiles || empty;
    importStatus.classList.toggle('empty-state-box', empty);
    if (importingFiles) {
      importStatus.textContent = 'Dateien werden gelesen …';
      return;
    }
    if (!empty) {
      const fileCount = examSources.size === 1 ? '1 Datei' : `${examSources.size} Dateien`;
      const examCount = exams.length === 1 ? '1 Klausur' : `${exams.length} Klausuren`;
      importStatus.textContent = `${fileCount} · ${examCount}`;
      return;
    }
    const title = doc.createElement('span');
    title.className = 'empty-state-title';
    title.textContent = 'Noch keine Datei';
    importStatus.replaceChildren(title);
  }

  function renderResultStatus(...messages) {
    if (hasPdfTimingNotes || currentResult?.hasPdfTimingNotes) messages.push('Mindestens eine PDF enthält zusätzliche Uhrzeithinweise. Für die Vorschläge gelten die Zeiten aus der Planung.');
    const text = messages.filter(Boolean).join(' ');
    if (resultStatus.textContent !== text) resultStatus.textContent = text;
  }

  function clearResults() {
    currentResult = null;
    renderResultStatus();
    sourceAgeStatus.hidden = true;
    resultRows.replaceChildren();
    results.hidden = true;
    ownExamCount.textContent = ownExamCountLabel;
    draftChanged();
  }

  function readStudents() {
    return Array.from(studentList.children, (row) => {
      const year = row.querySelector('.nachschreiber-student-year').value;
      const classLetter = row.querySelector('.nachschreiber-student-class').value;
      return {
        name: row.querySelector('.nachschreiber-student-name').value.trim(),
        year, classLetter, studentClass: `${year}${classLetter}`,
      };
    });
  }

  function updateStudentRemoveButtons() {
    const multiple = studentList.children.length > 1;
    for (const [index, button] of Array.from(studentList.querySelectorAll('.nachschreiber-student-remove')).entries()) {
      button.hidden = !multiple;
      button.setAttribute('aria-label', `Prüfling ${index + 1} entfernen`);
    }
  }

  function appendStudentRow({ name = '', year = '', classLetter = '' } = {}) {
    const row = studentTemplate.cloneNode(true);
    if (studentList.children.length) {
      const suffix = ++studentRowId;
      for (const label of row.querySelectorAll('label')) {
        const control = row.querySelector(`#${label.htmlFor}`);
        control.id = `${control.id}-${suffix}`;
        label.htmlFor = control.id;
      }
    }
    row.querySelector('.nachschreiber-student-name').value = name;
    row.querySelector('.nachschreiber-student-year').value = year;
    row.querySelector('.nachschreiber-student-class').value = classLetter;
    studentList.append(row);
    return row;
  }

  function addStudentRow() {
    const row = appendStudentRow();
    updateStudentRemoveButtons();
    clearResults();
    row.querySelector('.nachschreiber-student-name').focus();
  }

  function createNoticeButton(title, date, buildText) {
    const button = doc.createElement('button');
    button.type = 'button';
    button.className = 'ghost nachschreiber-notice-trigger';
    noticeBuilders.set(button, buildText);
    button.textContent = title;
    button.setAttribute('aria-label', `${title} für den Termin am ${date}`);
    button.setAttribute('aria-haspopup', 'dialog');
    return button;
  }

  function fitNoticeText() {
    noticeText.style.height = 'auto';
    noticeText.style.height = `${noticeText.scrollHeight + noticeText.offsetHeight - noticeText.clientHeight}px`;
  }

  function resetNoticeCopyFeedback() {
    noticeCopy.textContent = 'Text kopieren';
    noticeCopy.removeAttribute('aria-label');
    noticeStatus.textContent = '';
  }

  function showNoticeText(text, available = true) {
    noticeCopyId += 1;
    resetNoticeCopyFeedback();
    noticeText.value = text;
    noticeText.disabled = !available;
    noticeCopy.disabled = !available;
    if (available && noticeDialog.open) fitNoticeText();
    else noticeText.style.height = '';
  }

  function openNoticeDialog(button, buildText) {
    const students = readStudents().map((student, index) => ({ ...student, number: index + 1 }));
    const own = readSenderName();
    const sender = own.firstName || own.lastName ? own : readDefaultSenderName();
    noticeTitle.textContent = button.textContent;
    noticeSelection = { students, sender, buildText, drafts: new Map(), key: '' };
    noticeStudents.replaceChildren(...students.map(({ name, number, studentClass }) => {
      const label = doc.createElement('label');
      const checkbox = doc.createElement('input');
      checkbox.type = 'checkbox';
      checkbox.checked = true;
      checkbox.autofocus = number === 1;
      checkbox.value = String(number);
      label.append(checkbox, `${name || `Prüfling ${number}`} (${studentClass})`);
      return label;
    }));
    updateNoticeSelection();
    noticeDialog.showModal();
    if (!noticeText.disabled) fitNoticeText();
  }

  function updateNoticeSelection() {
    if (!noticeSelection) return;
    const { students, sender, buildText, drafts } = noticeSelection;
    const selected = [...noticeStudents.querySelectorAll('input:checked')].map((checkbox) => students[Number(checkbox.value) - 1]);
    const key = selected.map(({ number }) => number).join(',');
    noticeSelection.key = key;
    if (selected.length) {
      showNoticeText(drafts.get(key) ?? buildText(selected, sender));
    } else {
      showNoticeText('', false);
      noticeStatus.textContent = 'Wähle mindestens einen Prüfling aus.';
    }
  }

  function closeNoticeDialog() {
    noticeDialog.close();
    noticeSelection = null;
    noticeStudents.replaceChildren();
    showNoticeText('', false);
  }

  async function copyNoticeText() {
    if (noticeCopy.disabled) return;
    const currentCopy = ++noticeCopyId;
    resetNoticeCopyFeedback();
    let copied = false;
    try {
      const clipboard = doc.defaultView?.navigator.clipboard;
      if (typeof clipboard?.writeText === 'function') {
        await clipboard.writeText(noticeText.value);
        copied = true;
      }
    } catch {
      copied = false;
    }
    if (!noticeDialog.open || currentCopy !== noticeCopyId) return;
    if (copied) {
      noticeCopy.textContent = '✓';
      noticeCopy.setAttribute('aria-label', 'Text kopiert');
      return;
    }
    noticeText.focus();
    noticeText.select();
    noticeStatus.textContent = 'Kopiere den markierten Text manuell.';
  }

  function renderPeriodLessonOptions(row, selectedLesson = row.lesson.value) {
    const options = lessonTimes.map((entry) => {
      const option = doc.createElement('option');
      option.value = entry.lesson;
      option.textContent = entry.lesson;
      return option;
    });
    if (selectedLesson && !options.some((option) => option.value === selectedLesson)) {
      const unavailable = doc.createElement('option');
      unavailable.value = selectedLesson;
      unavailable.textContent = selectedLesson;
      unavailable.setAttribute('aria-label', `${selectedLesson}. Stunde ohne hinterlegte Unterrichtszeit`);
      unavailable.disabled = true;
      options.push(unavailable);
    }
    row.lesson.replaceChildren(row.lesson.options[0], ...options);
    row.lesson.value = selectedLesson;
    row.lesson.disabled = lessonTimes.length === 0;
    row.weekday.disabled = row.lesson.disabled;
  }

  function refreshLessonTimes() {
    const currentTimes = getUsableLessonTimes(getLessonTimes());
    const signature = JSON.stringify(currentTimes);
    if (signature === lessonTimesSignature) return;
    lessonTimes = currentTimes;
    lessonTimesSignature = signature;

    for (const row of periodRows.values()) renderPeriodLessonOptions(row);
    addPeriod.disabled = lessonTimes.length === 0;
    periodHint.hidden = lessonTimes.length > 0;
    periodHint.textContent = lessonTimes.length ? '' : 'Für Freistunden werden hinterlegte Unterrichtszeiten benötigt.';
    refreshPeriodResults();
  }

  function addPeriodRow() {
    const draft = [...periodRows.values()].find((row) => !row.period);
    if (draft) {
      (draft.weekday.value ? draft.lesson : draft.weekday).focus();
      return;
    }
    appendPeriodRow().weekday.focus();
  }

  function appendPeriodRow(period = null) {
    const element = doc.importNode(periodTemplate.content.firstElementChild, true);
    const row = {
      element,
      weekday: element.querySelector('.nachschreiber-period-weekday'),
      lesson: element.querySelector('.nachschreiber-period-lesson'),
      remove: element.querySelector('.nachschreiber-period-delete'),
      error: element.querySelector('.nachschreiber-period-error'),
      period,
    };
    row.error.id = `nachschreiber-period-error-${++periodRowId}`;
    for (const select of [row.weekday, row.lesson]) select.setAttribute('aria-describedby', row.error.id);
    if (period) {
      row.weekday.value = String(period.weekday);
      setPeriodDeleteLabel(row);
    }
    renderPeriodLessonOptions(row, period ? String(period.lesson) : '');
    periodRows.set(element, row);
    periodList.append(element);
    periodList.hidden = false;
    return row;
  }

  function readFreePeriods() {
    return [...periodRows.values()].map((row) => row.period).filter(Boolean);
  }

  function setPeriodDeleteLabel(row) {
    const { weekday, lesson } = row.period;
    row.remove.setAttribute('aria-label', `Freistunde am ${WEEKDAYS[weekday]}, ${lesson}. Stunde löschen`);
  }

  function removePeriodRow(row) {
    const neighbor = periodRows.get(row.element.nextElementSibling) || periodRows.get(row.element.previousElementSibling);
    periodRows.delete(row.element);
    row.element.remove();
    periodList.hidden = periodRows.size === 0;
    if (row.period) refreshPeriodResults();
    const nextControl = neighbor?.weekday.disabled ? neighbor.remove : neighbor?.weekday;
    (nextControl || (addPeriod.disabled ? duration : addPeriod)).focus();
  }

  function setPeriodError(row, message = '') {
    if (row.error.textContent === message) return;
    row.error.textContent = message;
    for (const select of [row.weekday, row.lesson]) {
      if (message) select.setAttribute('aria-invalid', 'true');
      else select.removeAttribute('aria-invalid');
    }
  }

  function sortPeriodRows() {
    const activeElement = doc.activeElement;
    const sorted = [...periodRows.values()].sort((left, right) => (
      (left.period?.weekday ?? 7) - (right.period?.weekday ?? 7)
      || (left.period?.lesson ?? 0) - (right.period?.lesson ?? 0)
    ));
    let position = periodList.firstElementChild;
    for (const { element } of sorted) {
      if (element !== position) periodList.insertBefore(element, position);
      position = element.nextElementSibling;
    }
    if (doc.activeElement !== activeElement && periodList.contains(activeElement)) {
      activeElement.focus({ preventScroll: true });
    }
  }

  function applyPeriodSelection(row) {
    const weekday = Number(row.weekday.value);
    const lesson = Number(row.lesson.value);
    if (!weekday || !lesson || (row.period?.weekday === weekday && row.period.lesson === lesson)) {
      setPeriodError(row);
      return false;
    }
    if (!lessonTimes.some((entry) => entry.lesson === lesson)) {
      setPeriodError(row, 'Für diese Stunde ist keine Unterrichtszeit hinterlegt.');
      return false;
    }
    const duplicate = [...periodRows.values()].some(({ period }) => period?.weekday === weekday && period.lesson === lesson);
    if (duplicate) {
      setPeriodError(row, row.period
        ? 'Diese Freistunde ist bereits eingetragen. Deine bisherige Auswahl gilt weiter.'
        : 'Diese Freistunde ist bereits eingetragen.');
      return false;
    }
    row.period = { weekday, lesson };
    setPeriodError(row);
    setPeriodDeleteLabel(row);
    return true;
  }

  function refreshPeriodResults() {
    let applied;
    do {
      applied = false;
      for (const row of periodRows.values()) {
        if (row.error.textContent && applyPeriodSelection(row)) applied = true;
      }
    } while (applied);
    sortPeriodRows();
    clearResults();
  }

  function refreshExamSources() {
    const sources = [...examSources.values()];
    exams = mergeExamSchedules(sources.map(({ exams, fileName }) => exams.map((exam) => ({ ...exam, fileName }))));
    hasPdfTimingNotes = sources.some((source) => source.hasTimingNotes);
    sourceList.hidden = sources.length === 0;
    clearResults();
    renderImportStatus();
    renderSourceAgeWarnings();
  }

  function renderSourceAgeWarnings() {
    const limits = readSourceAgeLimits();
    const today = localCalendarDate();
    const outdated = [];
    for (const [row, source] of examSources) {
      const warning = row.querySelector('.nachschreiber-file-age');
      const isOutdated = isNachschreiberSourceOutdated(source, limits, today);
      warning.hidden = !isOutdated;
      if (isOutdated) outdated.push(source.fileName);
    }
    const message = outdated.length
      ? `Zum Aktualisieren der Terminvorschläge bitte diese älteren Klausurenpläne prüfen: ${germanListFormat.format(outdated)}.`
      : '';
    if (sourceAgeStatus.textContent !== message) sourceAgeStatus.textContent = message;
    sourceAgeStatus.hidden = !currentResult || !message;
  }

  function refreshSourceAgeAtMidnight() {
    view.clearTimeout(sourceAgeTimer);
    renderSourceAgeWarnings();
    const now = new Date();
    const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
    sourceAgeTimer = view.setTimeout(refreshSourceAgeAtMidnight, midnight - now);
  }

  function clearExamSources() {
    importController?.abort();
    importController = null;
    pendingFiles.length = 0;
    examSources.clear();
    fileInput.value = '';
    updateFileInput.value = '';
    updateSourceRow = null;
    upload.classList.remove('drag-over-file');
    sourceList.replaceChildren();
    importErrors.replaceChildren();
    importErrors.hidden = true;
  }

  function addExamSource(source, replacementRow = null) {
    const { fileName, importedOn } = source;
    const row = replacementRow || doc.createElement('li');
    const details = doc.createElement('div');
    details.className = 'nachschreiber-file-details';
    const name = doc.createElement('span');
    name.className = 'nachschreiber-file-name';
    name.textContent = fileName;
    name.title = fileName;
    const warning = doc.createElement('span');
    warning.className = 'nachschreiber-file-age nachschreiber-source-age';
    warning.textContent = `Älterer Klausurenplan · importiert am ${importedOn.split('-').reverse().join('.')}`;
    warning.hidden = true;
    details.append(name, warning);
    const update = doc.createElement('button');
    update.className = 'ghost nachschreiber-file-update';
    update.type = 'button';
    update.textContent = 'Aktualisieren';
    update.setAttribute('aria-label', `${fileName} aktualisieren`);
    const remove = doc.createElement('button');
    remove.className = 'danger-action app-action-icon nachschreiber-file-remove';
    remove.type = 'button';
    remove.textContent = '🗑️';
    remove.setAttribute('aria-label', `${fileName} entfernen`);
    remove.title = 'Datei entfernen';
    const restoreFocus = row.contains(doc.activeElement);
    row.replaceChildren(details, update, remove);
    if (!replacementRow) sourceList.append(row);
    examSources.set(row, source);
    if (restoreFocus) update.focus();
  }

  async function readExamSource(file, type, signal) {
    if (type === 'pdf') return readPdfExamSchedule(file, { signal });
    assertFileSizeAtMost(file, FILE_LIMITS.CSV_BYTES, 'CSV-Datei');
    const buffer = await readFileArrayBufferWithTimeout(file, { signal });
    signal.throwIfAborted();
    return { exams: parseExamSchedule(decodeCsv(buffer)), hasTimingNotes: false };
  }

  async function importFiles(files, replacementRow = null) {
    if (!files.length) return;
    for (const file of files) pendingFiles.push({ file, replacementRow });
    if (importController) return;
    const batch = new AbortController();
    const { signal } = batch;
    importController = batch;
    importErrors.replaceChildren();
    importErrors.hidden = true;
    renderImportStatus();

    try {
      while (pendingFiles.length && !signal.aborted) {
        const { file, replacementRow } = pendingFiles.shift();
        const previousSource = examSources.get(replacementRow);
        if (replacementRow && !previousSource) continue;
        const fileName = file.name || 'Klausurenplan';
        try {
          const type = /\.pdf$/i.test(file.name) ? 'pdf' : isCsvFile(file) ? 'csv' : '';
          if (previousSource && type !== previousSource.type) {
            throw new Error(`Wähle zum Aktualisieren eine ${previousSource.type.toUpperCase()}-Datei.`);
          }
          if (!type) throw new Error('Wähle eine CSV- oder PDF-Datei.');
          const source = await readExamSource(file, type, signal);
          signal.throwIfAborted();
          if (replacementRow && !examSources.has(replacementRow)) continue;
          addExamSource({ ...source, type, fileName, importedOn: localCalendarDate() }, replacementRow);
          refreshExamSources();
        } catch (error) {
          if (signal.aborted) return;
          const item = doc.createElement('li');
          item.textContent = `${fileName} — ${error?.message || 'Die Datei konnte nicht gelesen werden.'}`;
          importErrors.append(item);
          importErrors.hidden = false;
        }
      }
    } finally {
      if (importController === batch) {
        importController = null;
        renderImportStatus();
      }
    }
  }

  function showSuggestions(event) {
    event.preventDefault();
    if (importController || !exams.length) return;
    refreshLessonTimes();
    const effectiveStartDate = updateDateBounds();
    if (!form.reportValidity()) return;

    const students = readStudents();
    let missingPdfLessonTimes = false;
    const suggestions = rankExamSuggestions(exams, {
      studentGroups: students.map(({ year, classLetter }) => ({ year, classLetter })),
      startDate: effectiveStartDate,
      endDate: endDate.value,
      requiredLessons: Number(duration.value),
      freePeriods: readFreePeriods(),
      lessonTimes,
      onMissingPdfLessonTimes: () => { missingPdfLessonTimes = true; },
    });
    currentResult = { suggestions, missingPdfLessonTimes, hasPdfTimingNotes };
    renderSuggestions(currentResult);
    draftChanged();
  }

  function renderSuggestions({ suggestions, missingPdfLessonTimes }) {
    const students = readStudents();
    const multipleGroups = new Set(students.map(({ studentClass }) => studentClass)).size > 1;
    ownExamCount.textContent = multipleGroups ? `${ownExamCountLabel} (höchste Anzahl)` : ownExamCountLabel;
    const rows = suggestions.map((exam) => {
      const row = doc.createElement('tr');
      if (exam.ownExamCount >= WEEKLY_EXAM_WARNING_THRESHOLD) row.classList.add('nachschreiber-weekly-exam-warning');
      if (exam.fileName) row.title = exam.fileName;
      const weekday = WEEKDAYS[new Date(`${exam.date}T00:00:00Z`).getUTCDay()];
      const calendarDate = exam.date.split('-').reverse().join('.');
      const date = `${weekday}, ${calendarDate}`;
      const dateInSentence = `${weekday}, den ${calendarDate}`;
      const time = exam.makeupLessons.length
        ? formatLessonNumbers(exam.makeupLessons)
        : `${formatTime(exam.startTime)}–${formatTime(exam.endTime)}`;
      row.insertCell().textContent = `${weekday.slice(0, 2)}${date.slice(weekday.length)}`;
      const timeCell = row.insertCell();
      const timeLabel = doc.createElement('span');
      timeLabel.className = 'nachschreiber-result-time';
      timeLabel.textContent = time;
      timeCell.append(timeLabel);
      if (exam.freePeriodLessons.length) {
        const match = doc.createElement('span');
        const labels = exam.freePeriodLessons.map((lesson) => `${lesson}. Stunde`).join(', ');
        match.className = 'nachschreiber-period-match';
        match.textContent = `Überschneidung mit ${exam.freePeriodLessons.length === 1 ? 'Freistunde' : 'Freistunden'} (${labels})`;
        timeCell.append(match);
      }
      for (const value of [exam.title || '–', exam.groups, exam.teacher || '–', exam.ownExamCount ?? '–']) {
        row.insertCell().textContent = value;
      }
      const noticeCell = row.insertCell();
      noticeCell.className = 'nachschreiber-notice-cell';
      noticeCell.append(createNoticeButton('Aufsicht anfragen', date, (recipients, sender) => (
        buildSupervisionRequest(dateInSentence, exam, recipients, sender)
      )));
      if (!exam.fullyCoveredByFreePeriods) {
        noticeCell.append(createNoticeButton('Reguläre Lehrkraft informieren', date, (recipients, sender) => (
          buildTeacherNotice(dateInSentence, exam, recipients, sender)
        )));
      }
      noticeCell.append(createNoticeButton('Prüfling informieren', date, (recipients, sender) => (
        buildStudentNotice(date, exam, recipients, sender)
      )));
      return row;
    });
    resultRows.replaceChildren(...rows);
    results.hidden = rows.length === 0;
    const emptyMessage = rows.length === 0 ? 'Im gewählten Zeitraum gibt es keine passenden Termine.' : '';
    const rasterMessage = missingPdfLessonTimes ? 'Für einige PDF-Stunden fehlen passende Unterrichtszeiten. Prüfe die Uhrzeiten in der Planung.' : '';
    renderResultStatus(emptyMessage, rasterMessage);
    renderSourceAgeWarnings();
  }

  settingsTrigger.addEventListener('click', openSettings, { signal });
  settingsForm.addEventListener('submit', saveSettings, { signal });
  settingsCancel.addEventListener('click', () => settingsDialog.close(), { signal });
  settingsDialog.addEventListener('cancel', (event) => {
    if (savingSettings) event.preventDefault();
  }, { signal });
  iservPrefix.addEventListener('input', () => {
    updateIservLink();
    draftChanged({ typing: true });
  }, { signal });
  for (const field of [senderFirstName, senderLastName]) {
    field.addEventListener('input', () => {
      refreshSenderPlaceholders();
      draftChanged({ typing: true });
    }, { signal });
  }
  clear.addEventListener('click', () => clearDialog.showModal(), { signal });
  clearDialog.addEventListener('submit', (event) => {
    if (event.submitter?.value !== 'clear') return;
    setDraft({ examSources: [...examSources.values()] });
    draftChanged();
  }, { signal });
  save.addEventListener('click', saveDraftManually, { signal });
  fileInput.addEventListener('change', () => {
    if (fileInput.files.length) void importFiles(fileInput.files);
    fileInput.value = '';
  }, { signal });
  updateFileInput.addEventListener('change', () => {
    if (updateSourceRow && updateFileInput.files.length) void importFiles(updateFileInput.files, updateSourceRow);
    updateFileInput.value = '';
    updateSourceRow = null;
  }, { signal });
  updateFileInput.addEventListener('cancel', () => { updateSourceRow = null; }, { signal });
  for (const type of ['dragenter', 'dragover']) {
    upload.addEventListener(type, (event) => {
      if (!dataTransferHasFiles(event.dataTransfer)) return;
      event.preventDefault();
      event.stopPropagation();
      event.dataTransfer.dropEffect = 'copy';
      upload.classList.add('drag-over-file');
    }, { signal });
  }
  upload.addEventListener('dragleave', (event) => {
    if (!upload.contains(event.relatedTarget)) upload.classList.remove('drag-over-file');
  }, { signal });
  upload.addEventListener('drop', (event) => {
    if (!dataTransferHasFiles(event.dataTransfer)) return;
    event.preventDefault();
    event.stopPropagation();
    upload.classList.remove('drag-over-file');
    void importFiles(event.dataTransfer.files);
  }, { signal });
  sourceList.addEventListener('click', (event) => {
    const update = event.target.closest('.nachschreiber-file-update');
    if (update) {
      updateSourceRow = update.closest('li');
      updateFileInput.accept = examSources.get(updateSourceRow).type === 'pdf' ? '.pdf,application/pdf' : '.csv,text/csv';
      updateFileInput.click();
      return;
    }
    const row = event.target.closest('.nachschreiber-file-remove')?.closest('li');
    if (!examSources.delete(row)) return;
    const neighbor = row.nextElementSibling || row.previousElementSibling;
    row.remove();
    refreshExamSources();
    (neighbor?.querySelector('.nachschreiber-file-remove') || fileInput).focus();
  }, { signal });
  addStudent.addEventListener('click', addStudentRow, { signal });
  studentList.addEventListener('click', (event) => {
    const row = event.target.closest('.nachschreiber-student-remove')?.closest('.nachschreiber-student-row');
    if (!row || studentList.children.length < 2) return;
    const neighbor = row.nextElementSibling || row.previousElementSibling;
    row.remove();
    updateStudentRemoveButtons();
    clearResults();
    neighbor.querySelector('.nachschreiber-student-name').focus();
  }, { signal });
  studentList.addEventListener('input', (event) => {
    if (event.target.matches('select')) clearResults();
    else draftChanged({ typing: true });
  }, { signal });
  duration.addEventListener('input', clearResults, { signal });
  addPeriod.addEventListener('click', addPeriodRow, { signal });
  periodList.addEventListener('click', (event) => {
    const row = periodRows.get(event.target.closest('.nachschreiber-period-row'));
    if (row && event.target.closest('.nachschreiber-period-delete') === row.remove) removePeriodRow(row);
  }, { signal });
  periodList.addEventListener('change', (event) => {
    const row = periodRows.get(event.target.closest('.nachschreiber-period-row'));
    if (row && applyPeriodSelection(row)) refreshPeriodResults();
  }, { signal });
  periodList.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape') return;
    const row = periodRows.get(event.target.closest('.nachschreiber-period-row'));
    if (!row || (row.period && !row.error.textContent)) return;
    event.preventDefault();
    event.stopPropagation();
    if (!row.period) {
      removePeriodRow(row);
      return;
    }
    row.weekday.value = String(row.period.weekday);
    renderPeriodLessonOptions(row, String(row.period.lesson));
    setPeriodError(row);
  }, { signal });
  resultRows.addEventListener('click', (event) => {
    const button = event.target.closest('button.nachschreiber-notice-trigger');
    const notice = noticeBuilders.get(button);
    if (notice) openNoticeDialog(button, notice);
  }, { signal });
  noticeStudents.addEventListener('change', updateNoticeSelection, { signal });
  noticeClose.addEventListener('click', closeNoticeDialog, { signal });
  noticeCopy.addEventListener('click', copyNoticeText, { signal });
  noticeText.addEventListener('input', () => {
    if (noticeSelection?.key) noticeSelection.drafts.set(noticeSelection.key, noticeText.value);
    fitNoticeText();
    noticeCopyId += 1;
    resetNoticeCopyFeedback();
  }, { signal });
  noticeDialog.addEventListener('cancel', (event) => {
    event.preventDefault();
    closeNoticeDialog();
  }, { signal });
  view.addEventListener(WORKSPACE_STATE_EVENT, (event) => {
    if (event.detail?.scope !== 'shell') return;
    refreshDraftWorkspace();
  }, { signal });
  view.addEventListener('beforeunload', (event) => {
    if (!draftPending) return;
    persistDraft();
    if (draftContext?.workspace.operations.getNachschreiberWorkSession()?.dirty) {
      event.preventDefault();
      event.returnValue = '';
    }
  }, { signal });
  form.addEventListener('submit', showSuggestions, { signal });
  view.addEventListener('focus', refreshSourceAgeAtMidnight, { signal });
  doc.addEventListener('visibilitychange', refreshSourceAgeAtMidnight, { signal });
  updateIservLink();
  renderImportStatus();
  refreshDraftWorkspace();
  refreshSourceAgeAtMidnight();

  return () => {
    persistDraft();
    controller.abort();
    view.clearTimeout(sourceAgeTimer);
    setDraft(null);
    if (clearDialog.open) clearDialog.close('cancel');
    if (settingsDialog.open) settingsDialog.close();
  };
}
