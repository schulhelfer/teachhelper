import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test, { afterEach } from 'node:test';

const moduleCache = new Map();
const dataUrl = (source) => `data:text/javascript;base64,${Buffer.from(source).toString('base64')}`;

async function loadModuleUrl(fileUrl) {
  const key = fileUrl.href;
  if (moduleCache.has(key)) return moduleCache.get(key);
  if (key.includes('archive-pdf')) {
    const url = dataUrl(`
      export async function buildWorkspaceArchivePdfBytes() { return new Uint8Array(); }
      export function downloadWorkspaceArchivePdf() {}
    `);
    moduleCache.set(key, url);
    return url;
  }
  let source;
  try {
    source = await readFile(fileUrl, 'utf8');
  } catch {
    const url = dataUrl('export default {};');
    moduleCache.set(key, url);
    return url;
  }
  const specifiers = [...new Set([...source.matchAll(/["'](\.\.?\/[^"']+)["']/g)].map((match) => match[1]))]
    .sort((left, right) => right.length - left.length);
  moduleCache.set(key, 'pending');
  for (const specifier of specifiers) {
    const url = await loadModuleUrl(new URL(specifier, fileUrl));
    source = source.split(specifier).join(url);
  }
  const url = dataUrl(source);
  moduleCache.set(key, url);
  return url;
}

globalThis.window = globalThis;
globalThis.document = {
  addEventListener() {},
  removeEventListener() {},
  hidden: false,
  createElement: () => ({
    style: {},
    dataset: {},
    classList: { add() {}, remove() {}, toggle() {} },
    appendChild() {},
    setAttribute() {},
    click() {},
  }),
  body: { appendChild() {}, removeChild() {} },
};
globalThis.addEventListener = () => {};
globalThis.removeEventListener = () => {};
globalThis.showOpenFilePicker = () => {};
globalThis.showSaveFilePicker = () => {};
globalThis.showDirectoryPicker = () => {};

const [storeUrl, runtimeUrl, thdbUrl] = await Promise.all([
  loadModuleUrl(new URL('../src/modules/workspace/store.js', import.meta.url)),
  loadModuleUrl(new URL('../src/modules/workspace/runtime.js', import.meta.url)),
  loadModuleUrl(new URL('../src/shared/school-data/thdb.js', import.meta.url)),
]);
const { WorkspaceStore } = await import(storeUrl);
const { WorkspaceRuntime } = await import(runtimeUrl);
const { parseThdb1ContainerBytes } = await import(thdbUrl);

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function createFileHandle(name = 'schule.thdb') {
  let bytes = new Uint8Array();
  let writeDelayMs = 0;
  let writesStarted = 0;
  const writeWaiters = [];
  const notifyWriteStarted = () => {
    writesStarted += 1;
    for (let index = writeWaiters.length - 1; index >= 0; index -= 1) {
      const waiter = writeWaiters[index];
      if (waiter.expected > writesStarted) continue;
      writeWaiters.splice(index, 1);
      waiter.resolve();
    }
  };
  const handle = {
    name,
    kind: 'file',
    async getFile() {
      const current = bytes;
      return {
        name,
        size: current.length,
        async arrayBuffer() { return current.slice().buffer; },
      };
    },
    async createWritable() {
      const chunks = [];
      return {
        async write(chunk) { chunks.push(chunk instanceof Uint8Array ? chunk : new Uint8Array(chunk)); },
        async close() {
          notifyWriteStarted();
          if (writeDelayMs) await sleep(writeDelayMs);
          const total = chunks.reduce((sum, chunk) => sum + chunk.length, 0);
          const merged = new Uint8Array(total);
          let offset = 0;
          for (const chunk of chunks) { merged.set(chunk, offset); offset += chunk.length; }
          bytes = merged;
        },
        async abort() {},
      };
    },
    async queryPermission() { return 'granted'; },
    async requestPermission() { return 'granted'; },
    async isSameEntry(other) { return other === handle; },
    read() { return bytes; },
    setBytes(nextBytes) { bytes = new Uint8Array(nextBytes); },
    setWriteDelay(ms) { writeDelayMs = ms; },
    waitForNextWrite() {
      const expected = writesStarted + 1;
      return new Promise((resolve) => writeWaiters.push({ expected, resolve }));
    },
  };
  return handle;
}

function createDirectoryHandle(entries = []) {
  const files = new Map(entries);
  return {
    kind: 'directory',
    async queryPermission() { return 'granted'; },
    async requestPermission() { return 'granted'; },
    async getFileHandle(name, options = {}) {
      const key = String(name || '');
      if (files.has(key)) return files.get(key);
      if (!options.create) {
        const error = new Error(`Datei nicht gefunden: ${key}`);
        error.name = 'NotFoundError';
        throw error;
      }
      const handle = createFileHandle(key);
      files.set(key, handle);
      return handle;
    },
    getFile(name) { return files.get(String(name || '')) || null; },
  };
}

const runtimeFixtures = new Set();

afterEach(async () => {
  const fixtures = [...runtimeFixtures];
  runtimeFixtures.clear();
  for (const runtime of fixtures) {
    try {
      await runtime.operationTail;
    } finally {
      runtime.disposeGradeVaultSession();
    }
  }
});

function createRuntime() {
  const store = new WorkspaceStore();
  const runtime = new WorkspaceRuntime(store, { eventTarget: new EventTarget() });
  runtime.persistence.storeHandle = async () => true;
  runtime.persistence.loadStoredHandle = async () => null;
  runtime.persistence.removeStoredHandle = async () => true;
  runtime.persistence.openHandleDb = async () => null;
  runtimeFixtures.add(runtime);
  return { store, runtime };
}

test('changes during a verified write remain dirty and survive the following save', async (t) => {
  const { store, runtime } = createRuntime();
  t.after(() => runtime.disposeGradeVaultSession());
  runtime.queueSyncSave = () => false;
  const courseId = store.createCourse(store.getActiveSchoolYear().id, 'Testkurs');
  await runtime.runGradeCourseMutation(courseId, () => {
    store.replaceGradeStudentsForCourse(courseId, [{ firstName: 'Alter', lastName: 'Stand' }]);
  }, { skipAutoSave: true });
  await runtime.setupGradeVault('sicheres-test-passwort');
  const seed = await runtime.buildContainer('seed');
  runtime.persistence.commitBuiltContainer(seed, { clearDeleted: true });
  const handle = createFileHandle();
  handle.setBytes(seed.bytes);
  runtime.fileHandle = handle;
  runtime.databaseLoaded = true;
  runtime.knownFileHash = '';
  handle.setWriteDelay(25);
  const started = handle.waitForNextWrite();
  const saving = runtime.saveToConnectedFile('first');
  await started;
  await runtime.runGradeCourseMutation(courseId, () => {
    store.replaceGradeStudentsForCourse(courseId, store.listGradeStudents(courseId).map((student) => ({ ...student, firstName: 'Neuer' })));
  }, { skipAutoSave: true });
  store.setSetting('showNameLearningModule', true);
  assert.equal(await saving, true);
  assert.equal(runtime.dirtyCourseIds.has(courseId), true);
  assert.equal(runtime.manualDirty, true);
  assert.equal(runtime.publicDirty, true);
  assert.equal(store.listGradeStudents(courseId)[0].firstName, 'Neuer');
  await runtime.saveToConnectedFile('second');
  assert.equal(runtime.dirtyCourseIds.size, 0);
  assert.equal(runtime.manualDirty, false);
  const reopened = createRuntime();
  t.after(() => reopened.runtime.disposeGradeVaultSession());
  await reopened.runtime.loadBytes(handle.read());
  await reopened.runtime.unlockGradeVault('sicheres-test-passwort');
  await reopened.runtime.ensureGradeCourseLoaded(courseId);
  assert.equal(reopened.store.listGradeStudents(courseId)[0].firstName, 'Neuer');
  assert.equal(reopened.store.getSetting('showNameLearningModule'), true);
});

test('verified saves and manual exports reuse built segments without reparsing', async (t) => {
  const { store, runtime } = createRuntime();
  t.after(() => runtime.disposeGradeVaultSession());
  runtime.queueSyncSave = () => false;
  store.setGradeVaultEncryptionEnabled(false);
  const built = await runtime.buildContainer('seed');
  const handle = createFileHandle();
  handle.setBytes(built.bytes);
  runtime.fileHandle = handle;
  runtime.databaseLoaded = true;
  runtime.persistence.commitPersistedVaultContainer = () => { throw new Error('must not reparse'); };
  assert.equal(await runtime.saveToConnectedFile('verified'), true);
  let downloads = 0;
  runtime.persistence.downloadBytes = () => { downloads += 1; };
  assert.equal(await runtime.saveManualDatabase(), true);
  assert.equal(downloads, 1);
});

test('invalid persisted bytes leave the previous segments and configuration intact', async (t) => {
  const { runtime } = createRuntime();
  t.after(() => runtime.disposeGradeVaultSession());
  const segments = [...runtime.segmentTexts];
  const config = structuredClone(runtime.vault.persistedConfig);
  assert.throws(() => runtime.persistence.commitPersistedVaultContainer(new Uint8Array([1, 2, 3])), /ungültig/);
  assert.deepEqual([...runtime.segmentTexts], segments);
  assert.deepEqual(runtime.vault.persistedConfig, config);
});

test('manual export does not download an old database after a concurrent import', async (t) => {
  const { runtime } = createRuntime();
  t.after(() => runtime.disposeGradeVaultSession());
  const replacement = runtime.buildEmptyDatabaseContainer();
  const build = runtime.persistence.buildContainer.bind(runtime.persistence);
  runtime.persistence.buildContainer = async (...args) => {
    const built = await build(...args);
    await runtime.loadBytes(replacement.bytes);
    return built;
  };
  runtime.persistence.downloadBytes = () => { throw new Error('must not download'); };
  assert.equal(await runtime.saveManualDatabase(), false);
});

test('Picker-Konfigurationen werden kursweise normalisiert, exportiert und beim Löschen entfernt', () => {
  const store = new WorkspaceStore();
  store._save = () => {};
  store._saveGradeVault = () => {};
  const year = store.getActiveSchoolYear();
  const firstCourseId = store.createCourse(year.id, '5a', '#3CB44B', false, false, 'Mathe');
  const secondCourseId = store.createCourse(year.id, '6a', '#3CB44B', false, false, 'Mathe');

  assert.equal(store.getGradePickerConfig(firstCourseId), null);
  store.saveGradePickerConfig(firstCourseId, {
    weightsByStudentId: { 11: 1.6, 12: 9, invalid: 2 },
    autoDisableSelected: true,
  });
  store.saveGradePickerConfig(secondCourseId, {
    weightsByStudentId: { 21: -4 },
    autoDisableSelected: false,
  });
  store.replaceGradeVaultState({
    ...store.exportGradeVaultStateSnapshot(),
    gradePickerConfigs: [
      { courseId: firstCourseId, config: { weightsByStudentId: { 11: 2 }, autoDisableSelected: false }, updatedAt: '2026-09-09T10:00:00.000Z' },
      { courseId: firstCourseId, config: { weightsByStudentId: { 12: 4 }, autoDisableSelected: true }, updatedAt: '2026-09-10T10:00:00.000Z' },
      { courseId: secondCourseId, config: { weightsByStudentId: { 21: 0 }, autoDisableSelected: false }, updatedAt: '2026-09-10T10:00:00.000Z' },
    ],
  });

  assert.deepEqual(store.getGradePickerConfig(firstCourseId), {
    weightsByStudentId: { 12: 4 },
    autoDisableSelected: true,
    spinDurationMs: 3000,
  });
  const exportedPublic = store.exportPublicStateSnapshot();
  const exportedVault = store.exportGradeVaultStateSnapshot();
  const imported = new WorkspaceStore();
  imported._save = () => {};
  imported._saveGradeVault = () => {};
  imported.importDatabaseState(exportedPublic, exportedVault);
  assert.deepEqual(imported.getGradePickerConfig(firstCourseId), {
    weightsByStudentId: { 12: 4 },
    autoDisableSelected: true,
    spinDurationMs: 3000,
  });

  imported.deleteCourse(firstCourseId);
  assert.equal(imported.getGradePickerConfig(firstCourseId), null);
  assert.deepEqual(imported.getGradePickerConfig(secondCourseId), {
    weightsByStudentId: { 21: 0 },
    autoDisableSelected: false,
    spinDurationMs: 3000,
  });
});

const portrait = (seed) => ({ mime: 'image/webp', data: Buffer.alloc(8 * 1024, seed % 250).toString('base64') });

const parseContainer = (bytes) => parseThdb1ContainerBytes(bytes, {
  schemas: ['teachhelper-db-v2'],
  includePlanningPublic: true,
  includeGradeCourseSegments: true,
});

async function settle(runtime) {
  await runtime.operationTail;
  await sleep(120);
  await runtime.operationTail;
}

async function seedDatabase({ name = 'schule.thdb', courseNames = ['5a', '7b', '9c'] } = {}) {
  const handle = createFileHandle(name);
  const { store, runtime } = createRuntime();
  const year = store.getActiveSchoolYear();
  const courseIds = courseNames.map((courseName) => store.createCourse(year.id, courseName, '#3CB44B', false, false, 'Mathe'));
  runtime.fileHandle = handle;
  runtime.storedFileHandle = handle;
  runtime.fileName = handle.name;
  runtime.databaseLoaded = true;
  for (const courseId of courseIds) {
    await runtime.runGradeCourseMutation(
      courseId,
      () => store.replaceGradeStudentsForCourse(
        courseId,
        Array.from({ length: 4 }, (_, index) => ({
          id: 0,
          lastName: `Nachname${index}`,
          firstName: `Vorname${index}`,
          portrait: portrait(index + courseId),
        })),
        null,
        {},
      ),
      { skipAutoSave: true },
    );
  }
  await runtime.saveToConnectedFile('seed');
  return { handle, courseIds, bytes: handle.read(), store, runtime };
}

test('autosave before locking is off for old databases and survives a container roundtrip as a boolean', async () => {
  for (const enabled of [undefined, false, true]) {
    const { store, runtime } = createRuntime();
    assert.equal(store.getGradeVaultAutoSaveBeforeLock(), false);
    if (enabled === undefined) delete store.state.settings.gradeVaultAutoSaveBeforeLock;
    else store.setGradeVaultAutoSaveBeforeLock(enabled);
    const built = await runtime.buildContainer('settings-roundtrip');
    const target = createRuntime();
    await target.runtime.loadBytes(built.bytes);
    assert.equal(target.store.getGradeVaultAutoSaveBeforeLock(), enabled === true);
    assert.equal(target.store.exportPublicStateSnapshot().settings.gradeVaultAutoSaveBeforeLock, enabled === true);
  }
});

test('opted-in auto-lock persists every changed encrypted course before clearing the unlocked session', async () => {
  const { handle, courseIds, store, runtime } = await seedDatabase({ courseNames: ['5a', '7b'] });
  const password = 'autosave-before-lock-test';
  try {
    await runtime.setupGradeVault(password);
    store.setGradeVaultAutoSaveBeforeLock(true);
    await settle(runtime);
    for (const courseId of courseIds) {
      await runtime.runGradeCourseMutation(courseId, () => {
        store.gradeVaultState.gradeStudents[0].firstName = `Geändert-${courseId}`;
        store._saveGradeVault();
      }, { skipAutoSave: true });
    }
    assert.equal(runtime.dirtyCourseIds.size, courseIds.length);
    assert.equal(await runtime.handleGradeVaultAutoLockTimeout(), true);
    assert.equal(runtime.isGradeVaultUnlocked(), false);
    assert.equal(runtime.courseCache.size, 0);
    const parsed = parseContainer(handle.read());
    assert.ok(parsed.gradeCourseSegments.every((segment) => JSON.parse(segment.text).schema === 'teachhelper-grade-vault-v1'));
    const target = createRuntime();
    try {
      await target.runtime.loadBytes(handle.read());
      await target.runtime.unlockGradeVault(password);
      assert.equal(target.store.getGradeVaultAutoSaveBeforeLock(), true);
      for (const courseId of courseIds) {
        await target.runtime.ensureGradeCourseLoaded(courseId);
        assert.equal(target.store.gradeVaultState.gradeStudents[0].firstName, `Geändert-${courseId}`);
      }
    } finally {
      target.runtime.clearGradeVaultAutoLockTimer();
    }
  } finally {
    runtime.clearGradeVaultAutoLockTimer();
  }
});

test('an auto-save fired before the database finished loading never truncates the file', async () => {
  const { handle, courseIds, bytes } = await seedDatabase();
  const { store, runtime } = createRuntime();
  runtime.fileHandle = handle;
  runtime.storedFileHandle = handle;
  runtime.fileName = handle.name;
  handle.setWriteDelay(20);

  assert.equal(runtime.setGradeCourseStudentCounts({}), false);
  store.setSetting('showGradeStudentPortraits', true);
  await sleep(5);
  await runtime.loadBytes(bytes, 'file');
  await settle(runtime);

  const parsed = parseContainer(handle.read());
  assert.deepEqual(parsed.gradeCourseSegments.map((segment) => segment.courseId), courseIds);
  assert.deepEqual(JSON.parse(parsed.planningPublicText).courses.map((course) => Number(course.id)), courseIds);
  assert.deepEqual([...runtime.segmentTexts.keys()], courseIds);
  assert.equal((await runtime.getGradeCourseRosterSummary(courseIds[1])).studentCount, 4);
});

test('no write happens while the connected database has not been loaded', async () => {
  const { handle, bytes } = await seedDatabase();
  const { runtime } = createRuntime();
  runtime.fileHandle = handle;
  runtime.storedFileHandle = handle;

  assert.equal(runtime.databaseLoaded, false);
  assert.equal(await runtime.saveToConnectedFile('auto-save'), false);
  assert.deepEqual(handle.read(), bytes);
  await assert.rejects(() => runtime.exportBackup(), /noch nicht vollständig geladen/);
});

test('buildContainer keeps persisted grade segments even when the course list is empty', async () => {
  const { handle, courseIds, bytes } = await seedDatabase();
  const { store, runtime } = createRuntime();
  runtime.fileHandle = handle;
  runtime.storedFileHandle = handle;
  await runtime.loadBytes(bytes, 'file');
  assert.deepEqual([...runtime.persistedCourseIds], courseIds);

  store.state.courses = [];
  const built = await runtime.buildContainer('save');
  assert.deepEqual(built.header.gradeCourseSegments.map((descriptor) => descriptor.courseId), courseIds);
});

test('a save that would drop segments present on disk is refused and reported', async () => {
  const { handle, bytes } = await seedDatabase();
  const { store, runtime } = createRuntime();
  runtime.fileHandle = handle;
  runtime.storedFileHandle = handle;
  await runtime.loadBytes(bytes, 'file');

  runtime.segmentTexts.clear();
  runtime.courseCache.clear();
  runtime.persistedCourseIds.clear();
  store.state.courses = [];

  await assert.rejects(() => runtime.saveToConnectedFile('auto-save'), (error) => {
    assert.equal(error.code, 'PERSISTENCE_INCOMPLETE');
    assert.match(error.message, /Speichern abgebrochen/);
    return true;
  });
  assert.deepEqual(handle.read(), bytes);

  runtime.queueSyncSave('auto-save');
  await settle(runtime);
  const snapshot = runtime.createWorkspaceSnapshot('shell');
  assert.equal(snapshot.persistence.statusError, true);
  assert.match(snapshot.persistence.statusText, /Speichern abgebrochen/);
  assert.ok(snapshot.persistence.statusAt > 0);
  assert.deepEqual(handle.read(), bytes);
});

test('an explicitly deleted course may disappear from the file', async () => {
  const { handle, courseIds, bytes } = await seedDatabase();
  const { runtime } = createRuntime();
  runtime.fileHandle = handle;
  runtime.storedFileHandle = handle;
  await runtime.loadBytes(bytes, 'file');

  await runtime.handleWorkspaceCommand({
    client: 'planning',
    command: 'delete-course',
    payload: { courseId: courseIds[0], destructive: true },
  });
  await settle(runtime);

  const parsed = parseContainer(handle.read());
  assert.deepEqual(parsed.gradeCourseSegments.map((segment) => segment.courseId), courseIds.slice(1));
});

test('the Nachschreiber sender default waits for a single connected database write', async () => {
  const { handle, bytes } = await seedDatabase();
  const { runtime } = createRuntime();
  runtime.fileHandle = handle;
  await runtime.loadBytes(bytes, 'file');
  const previousRevision = parseContainer(bytes).header.revision;
  handle.setWriteDelay(25);

  assert.equal(await runtime.saveNachschreiberDefaultSenderName({ firstName: ' Test-Vorname ', lastName: ' Test-Nachname ' }), true);
  const saved = parseContainer(handle.read());
  assert.equal(saved.header.revision, previousRevision + 1);
  assert.deepEqual(JSON.parse(saved.planningPublicText).settings.nachschreiberDefaultSenderName, {
    firstName: 'Test-Vorname', lastName: 'Test-Nachname',
  });
  await settle(runtime);
  assert.deepEqual(parseContainer(handle.read()), saved);
});

test('Nachschreiber draft autosaves and queued writes stay bound to the connected database', async () => {
  const { handle, bytes } = await seedDatabase();
  const { runtime } = createRuntime();
  runtime.fileHandle = handle;
  await runtime.loadBytes(bytes, 'file');
  const { generation } = runtime.getNachschreiberWorkSession();
  const draftSettings = (file) => JSON.parse(parseContainer(file.read()).planningPublicText).settings;
  const examSources = [{
    type: 'csv', fileName: 'termine.csv', importedOn: '2028-04-04', hasTimingNotes: false,
    exams: [{ date: '2028-04-05', title: 'Testtermin', groups: '9b', teacher: 'Testaufsicht', startTime: '', endTime: '' }],
  }];

  assert.equal(runtime.updateNachschreiberDraft(generation, { examSources }), true);
  assert.equal(await runtime.lastQueuedSyncSave, true);
  assert.deepEqual(draftSettings(handle).nachschreiberDraft.examSources, [{
    ...examSources[0], exams: [{ ...examSources[0].exams[0], weekNumber: 14, weekKey: '2028-14' }],
  }]);
  assert.equal(runtime.updateNachschreiberDraft(generation, null), true);
  assert.equal(await runtime.lastQueuedSyncSave, true);
  assert.equal(draftSettings(handle).nachschreiberDraft, null);

  const otherHandle = createFileHandle(handle.name);
  otherHandle.setBytes(bytes);
  const switchDatabase = runtime.enqueueFileOperation(() => runtime.persistence.acceptWorkspaceSyncFileHandleNow(otherHandle));
  assert.equal(runtime.updateNachschreiberDraft(generation, { examSources }), true);
  const queuedSave = runtime.lastQueuedSyncSave;
  assert.equal(await switchDatabase, true);
  assert.equal(await queuedSave, false);
  assert.equal(runtime.updateNachschreiberDraft(generation, { senderName: 'Nach dem Wechsel' }), false);
  assert.deepEqual(otherHandle.read(), bytes);
  assert.equal(draftSettings(handle).nachschreiberDraft, null);
});

test('a save built before a reload never overwrites the freshly loaded segments', async () => {
  const { handle, courseIds, bytes } = await seedDatabase();
  const { runtime } = createRuntime();
  runtime.fileHandle = handle;
  runtime.storedFileHandle = handle;
  await runtime.loadBytes(bytes, 'file');

  handle.setWriteDelay(40);
  const save = runtime.saveToConnectedFile('grades-auto-save');
  await sleep(5);
  await runtime.loadBytes(bytes, 'file');
  assert.equal(await save, false);
  await settle(runtime);

  assert.deepEqual([...runtime.segmentTexts.keys()], courseIds);
  assert.deepEqual([...runtime.persistedCourseIds], courseIds);
  assert.deepEqual(parseContainer(handle.read()).gradeCourseSegments.map((segment) => segment.courseId), courseIds);
});

test('a reconnect waits for an automatic save and never changes the new database file', async () => {
  const source = await seedDatabase({ name: 'source.thdb' });
  const target = await seedDatabase({ name: 'target.thdb', courseNames: ['Zielkurs'] });
  const targetBytes = target.handle.read().slice();
  source.handle.setWriteDelay(40);

  const writeStarted = source.handle.waitForNextWrite();
  source.store.setSetting('showGradeStudentPortraits', true);
  await writeStarted;

  const reconnect = source.runtime.acceptWorkspaceSyncFileHandle(target.handle, 'existing');
  await sleep(5);
  assert.equal(source.runtime.fileHandle, source.handle);

  assert.equal(await reconnect, true);
  assert.equal(source.runtime.fileHandle, target.handle);
  assert.deepEqual(target.handle.read(), targetBytes);
  assert.deepEqual(
    parseContainer(target.handle.read()).gradeCourseSegments.map((segment) => segment.courseId),
    target.courseIds,
  );
});

test('creating a new empty database waits for an automatic save without deadlocking', async () => {
  const source = await seedDatabase({ name: 'source.thdb' });
  const directory = createDirectoryHandle();
  const targetName = source.runtime.buildNewDatabaseSuggestedName();
  source.handle.setWriteDelay(40);

  const writeStarted = source.handle.waitForNextWrite();
  source.store.setSetting('showGradeStudentPortraits', true);
  await writeStarted;

  const create = source.runtime.createEmptyWorkspaceFileInDirectory(directory, { schoolYearStart: 2026 });
  await sleep(5);
  assert.equal(source.runtime.fileHandle, source.handle);

  assert.equal(await create, true);
  const target = directory.getFile(targetName);
  assert.ok(target);
  assert.equal(source.runtime.fileHandle, target);
  assert.deepEqual(parseContainer(target.read()).gradeCourseSegments, []);
});

test('creating a new empty database leaves the previously connected file byte-for-byte unchanged', async () => {
  const source = await seedDatabase({ name: 'source.thdb' });
  const sourceBytes = source.handle.read().slice();
  const directory = createDirectoryHandle();
  const targetName = source.runtime.buildNewDatabaseSuggestedName();

  assert.equal(await source.runtime.createEmptyWorkspaceFileInDirectory(directory, { schoolYearStart: 2026 }), true);
  const target = directory.getFile(targetName);
  assert.ok(target);
  assert.notEqual(target, source.handle);
  assert.deepEqual(source.handle.read(), sourceBytes);
  assert.equal(source.runtime.fileHandle, target);
  assert.deepEqual(parseContainer(target.read()).gradeCourseSegments, []);
});

test('creating a new empty database refuses an existing (neu) file without changing it', async () => {
  const source = await seedDatabase({ name: 'source.thdb' });
  const targetName = source.runtime.buildNewDatabaseSuggestedName();
  const target = createFileHandle(targetName);
  target.setBytes(Uint8Array.of(1, 2, 3));
  const directory = createDirectoryHandle([[targetName, target]]);

  await assert.rejects(
    () => source.runtime.createEmptyWorkspaceFileInDirectory(directory, { schoolYearStart: 2026 }),
    /existiert bereits/,
  );
  assert.equal(source.runtime.fileHandle, source.handle);
  assert.deepEqual(target.read(), Uint8Array.of(1, 2, 3));
});

test('creating a new empty database aborts when the new target is changed before writing', async () => {
  const source = await seedDatabase({ name: 'source.thdb' });
  const targetName = source.runtime.buildNewDatabaseSuggestedName();
  const directory = createDirectoryHandle();
  const buildEmpty = source.runtime.persistence.buildEmptyDatabaseContainer.bind(source.runtime.persistence);
  source.runtime.persistence.buildEmptyDatabaseContainer = (...args) => {
    directory.getFile(targetName).setBytes(Uint8Array.of(1, 2, 3));
    return buildEmpty(...args);
  };

  await assert.rejects(
    () => source.runtime.createEmptyWorkspaceFileInDirectory(directory, { schoolYearStart: 2026 }),
    /wurde vor dem Schreiben geändert/,
  );
  assert.deepEqual(directory.getFile(targetName).read(), Uint8Array.of(1, 2, 3));
});

test('a stale save uses its original file handle when a reconnect starts at the final save boundary', async () => {
  const source = await seedDatabase({ name: 'source.thdb' });
  const target = await seedDatabase({ name: 'target.thdb', courseNames: ['Zielkurs'] });
  const targetBytes = target.handle.read().slice();
  const assertComplete = source.runtime.assertContainerKeepsPersistedCourses.bind(source.runtime);
  let reconnect = null;

  source.runtime.assertContainerKeepsPersistedCourses = (built, courseIds) => {
    assertComplete(built, courseIds);
    reconnect = source.runtime.acceptWorkspaceSyncFileHandle(target.handle, 'existing');
  };

  assert.equal(await source.runtime.saveToConnectedFile('stale-save-race'), false);
  assert.ok(reconnect);
  assert.equal(await reconnect, true);
  assert.equal(source.runtime.fileHandle, target.handle);
  assert.deepEqual(target.handle.read(), targetBytes);
  assert.deepEqual(
    parseContainer(target.handle.read()).gradeCourseSegments.map((segment) => segment.courseId),
    target.courseIds,
  );
});

test('a reconnect whose load fails does not keep the file connected', async () => {
  const { handle, bytes } = await seedDatabase();
  const { runtime } = createRuntime();
  runtime.persistence.readHandleBytes = async () => { throw new Error('Datenbankdatei ist ungültig oder beschädigt.'); };

  await assert.rejects(() => runtime.acceptWorkspaceSyncFileHandle(handle, 'reconnect'), /beschädigt/);
  assert.equal(runtime.fileHandle, null);
  assert.equal(runtime.databaseLoaded, false);
  assert.equal(runtime.queueSyncSave('auto-save'), false);
  assert.deepEqual(handle.read(), bytes);
});

test('startup reconnect retries a temporarily missing database without asking for permission', async () => {
  const { handle } = await seedDatabase();
  const { runtime } = createRuntime();
  const getFile = handle.getFile;
  let reads = 0;
  handle.getFile = async () => {
    if (!runtime.databaseLoaded) {
      reads += 1;
      if (reads <= 2) throw new DOMException('Datei fehlt vorübergehend.', 'NotFoundError');
    }
    return getFile();
  };
  handle.requestPermission = () => assert.fail('Startup must not prompt for file access');
  runtime.persistence.loadStoredHandle = async (key) => key === 'sync-file' ? handle : null;

  assert.equal(await runtime.initialize(), true);
  assert.equal(reads, 3);
  assert.equal(runtime.syncState.fileUnavailable, false);
  assert.equal(runtime.databaseLoaded, true);
});

test('a brief interruption before and after the write only writes the database once', async () => {
  const { handle, runtime, store } = await seedDatabase();
  const getFile = handle.getFile;
  const createWritable = handle.createWritable;
  let missingReads = 1;
  let writes = 0;
  handle.getFile = async () => {
    if (missingReads > 0) {
      missingReads -= 1;
      throw new DOMException('Datei fehlt vorübergehend.', 'NotFoundError');
    }
    return getFile();
  };
  handle.createWritable = async () => {
    const stream = await createWritable();
    return {
      ...stream,
      async close() {
        await stream.close();
        writes += 1;
        missingReads = 1;
      },
    };
  };

  store.setSetting('showGradeStudentPortraits', true);
  assert.equal(await runtime.lastQueuedSyncSave, true);
  assert.equal(writes, 1);
  assert.equal(runtime.syncState.fileUnavailable, false);
  assert.equal(runtime.createWorkspaceSnapshot().unsaved.dirty, false);
  const reopened = createRuntime().runtime;
  await reopened.loadBytes(handle.read(), 'file');
  assert.equal(reopened.store.getSetting('showGradeStudentPortraits'), true);
});

test('verification after an interruption leaves a newer external file intact', async () => {
  const { handle, runtime, store } = await seedDatabase();
  const newer = await seedDatabase({ courseNames: ['Anderer Kurs'] });
  const getFile = handle.getFile;
  const createWritable = handle.createWritable;
  let interrupted = false;
  let writes = 0;
  handle.getFile = async () => {
    if (interrupted) {
      interrupted = false;
      handle.setBytes(newer.bytes);
      throw new DOMException('Datei ist beim Prüfen nicht erreichbar.', 'NotFoundError');
    }
    return getFile();
  };
  handle.createWritable = async () => {
    const stream = await createWritable();
    return {
      ...stream,
      async close() {
        await stream.close();
        writes += 1;
        interrupted = true;
      },
    };
  };

  store.setSetting('showGradeStudentPortraits', true);
  await assert.rejects(runtime.lastQueuedSyncSave, { code: 'PERSISTENCE_CONFLICT' });
  assert.equal(writes, 1);
  assert.deepEqual(handle.read(), newer.bytes);
  assert.equal(runtime.createWorkspaceSnapshot().unsaved.dirty, true);
});

for (const externalChange of [false, true]) {
  test(`an interrupted write ${externalChange ? 'preserves a newer external file' : 'retries once on the same baseline'}`, async () => {
    const { handle, runtime, store } = await seedDatabase();
    const newerBytes = externalChange ? (await seedDatabase({ courseNames: ['Anderer Kurs'] })).bytes : null;
    const createWritable = handle.createWritable;
    let attempts = 0;
    handle.createWritable = async () => {
      attempts += 1;
      if (attempts === 1) {
        if (newerBytes) handle.setBytes(newerBytes);
        throw new DOMException('Datei ist beim Schreiben nicht erreichbar.', 'NotFoundError');
      }
      return createWritable();
    };

    store.setSetting('showGradeStudentPortraits', true);
    if (externalChange) {
      await assert.rejects(runtime.lastQueuedSyncSave, { code: 'PERSISTENCE_CONFLICT' });
      assert.equal(attempts, 1);
      assert.deepEqual(handle.read(), newerBytes);
      assert.equal(runtime.createWorkspaceSnapshot().unsaved.dirty, true);
    } else {
      assert.equal(await runtime.lastQueuedSyncSave, true);
      assert.equal(attempts, 2);
      assert.equal(runtime.createWorkspaceSnapshot().unsaved.dirty, false);
    }
  });
}

test('selecting the same saved stand after a file outage retains and writes a pending roster edit', async () => {
  const { handle, runtime, store, courseIds, bytes } = await seedDatabase();
  const [courseId] = courseIds;
  const backupDirectory = createDirectoryHandle();
  runtime.backupDirectoryHandle = backupDirectory;
  handle.getFile = async () => { throw new DOMException('Datei ist nicht erreichbar.', 'NotFoundError'); };

  await runtime.runGradeCourseMutation(courseId, () => {
    const students = store.listGradeStudents(courseId);
    students[0] = { ...students[0], rufname: 'Kurzname' };
    return store.replaceGradeStudentsForCourse(courseId, students);
  });
  await assert.rejects(runtime.lastQueuedSyncSave, { name: 'NotFoundError' });
  assert.equal(runtime.syncState.fileUnavailable, true);
  assert.equal(runtime.createWorkspaceSnapshot().unsaved.gradesDirty, true);
  assert.match(runtime.createWorkspaceSnapshot().persistence.statusText, /derzeit nicht erreichbar/);

  const other = await seedDatabase({ courseNames: ['Testkurs'] });
  await assert.rejects(runtime.acceptWorkspaceSyncFileHandle(other.handle), { code: 'PERSISTENCE_CONFLICT' });
  assert.equal(runtime.fileHandle, handle);
  assert.equal(runtime.createWorkspaceSnapshot().unsaved.gradesDirty, true);
  assert.deepEqual(other.handle.read(), other.bytes);

  const replacement = createFileHandle(handle.name);
  replacement.setBytes(bytes);
  assert.equal(await runtime.acceptWorkspaceSyncFileHandle(replacement), true);
  assert.equal(runtime.fileHandle, replacement);
  assert.equal(runtime.storedFileHandle, replacement);
  assert.equal(runtime.backupDirectoryHandle, backupDirectory);
  assert.equal(runtime.syncState.fileUnavailable, false);
  assert.equal(runtime.createWorkspaceSnapshot().unsaved.gradesDirty, false);
  const reopened = createRuntime().runtime;
  await reopened.loadBytes(replacement.read(), 'file');
  const course = await reopened.getGradeCourseStateSnapshot(courseId);
  assert.ok(course.gradeStudents.some((student) => student.rufname === 'Kurzname'));
});

test('reselection confirms a completed write that could not be read back without writing again', async () => {
  const { handle, runtime, store } = await seedDatabase();
  const getFile = handle.getFile;
  const createWritable = handle.createWritable;
  let unreadable = false;
  handle.getFile = async () => {
    if (unreadable) throw new DOMException('Datei ist nicht erreichbar.', 'NotFoundError');
    return getFile();
  };
  handle.createWritable = async () => {
    const stream = await createWritable();
    return {
      ...stream,
      async close() {
        await stream.close();
        unreadable = true;
      },
    };
  };

  store.setSetting('showGradeStudentPortraits', true);
  await assert.rejects(runtime.lastQueuedSyncSave, { name: 'NotFoundError' });
  assert.equal(runtime.createWorkspaceSnapshot().unsaved.dirty, true);
  const replacement = createFileHandle(handle.name);
  replacement.setBytes(handle.read());
  const written = replacement.read();
  replacement.createWritable = () => assert.fail('A confirmed write must not run again');

  assert.equal(await runtime.acceptWorkspaceSyncFileHandle(replacement), true);
  assert.deepEqual(replacement.read(), written);
  assert.equal(runtime.syncState.fileUnavailable, false);
  assert.equal(runtime.createWorkspaceSnapshot().unsaved.dirty, false);
});

test('a permission response for a stored database cannot replace a newly selected database', async () => {
  const { handle: storedHandle } = await seedDatabase({ name: 'stored.json' });
  const { handle: selectedHandle } = await seedDatabase({ name: 'selected.json' });
  const { runtime } = createRuntime();
  runtime.storedFileHandle = storedHandle;
  let grantPermission;
  storedHandle.requestPermission = () => new Promise((resolve) => { grantPermission = resolve; });

  const reconnect = runtime.tryReconnectStoredSyncFile({ allowPrompt: true });
  assert.equal(typeof grantPermission, 'function');
  assert.equal(runtime.tryReconnectStoredSyncFile({ allowPrompt: true }), reconnect);
  assert.equal(await runtime.acceptWorkspaceSyncFileHandle(selectedHandle), true);
  grantPermission('granted');

  assert.equal(await reconnect, false);
  assert.equal(runtime.fileHandle, selectedHandle);
  assert.equal(runtime.storedFileHandle, selectedHandle);
});

test('editing portraits in one course keeps every other course intact', async () => {
  const { handle, courseIds, bytes } = await seedDatabase();
  const { store, runtime } = createRuntime();
  runtime.fileHandle = handle;
  runtime.storedFileHandle = handle;
  await runtime.loadBytes(bytes, 'file');

  const target = courseIds[1];
  await runtime.ensureGradeCourseLoaded(target);
  const snapshot = await runtime.getGradeCourseStateSnapshot(target);
  const draft = snapshot.gradeStudents
    .filter((student) => Number(student.courseId) === target)
    .map((student) => ({
      id: student.id,
      lastName: student.lastName,
      firstName: student.firstName,
      rufname: student.rufname,
      performanceFlair: student.performanceFlair,
      portrait: student.portrait,
    }));
  draft[0].portrait = null;
  draft[1].portrait = portrait(99);
  await runtime.runGradeCourseMutation(target, () => store.replaceGradeStudentsForCourse(target, draft, null, {
    expectedStudentIds: draft.map((student) => student.id).sort((left, right) => left - right),
    confirmedRemovedStudentIds: [],
  }));
  await settle(runtime);

  const parsed = parseContainer(handle.read());
  assert.deepEqual(parsed.gradeCourseSegments.map((segment) => segment.courseId), courseIds);
  for (const courseId of courseIds) {
    assert.equal((await runtime.getGradeCourseRosterSummary(courseId)).studentCount, 4);
  }
  const edited = JSON.parse(parsed.gradeCourseSegments.find((segment) => segment.courseId === target).text);
  assert.equal(edited.gradeStudents[0].portrait, null);
  assert.ok(edited.gradeStudents[1].portrait.data.length > 0);
});

test('a save refuses a course segment that is unexpectedly emptied in memory', async () => {
  const source = await seedDatabase();
  const target = source.courseIds[1];
  const fields = [
    'gradeStructures',
    'gradeAssessments',
    'gradeStudents',
    'gradeEntries',
    'gradeOverrides',
    'gradeImports',
    'gradeSeatPlans',
    'gradePickerConfigs',
    'gradeAccommodations',
    'gradeNameLearning',
  ];

  await source.runtime.runGradeCourseMutation(target, () => {
    for (const field of fields) source.store.gradeVaultState[field] = [];
  }, { skipAutoSave: true });

  await assert.rejects(
    () => source.runtime.saveToConnectedFile('unexpected-empty-segment'),
    (error) => {
      assert.equal(error.code, 'PERSISTENCE_CONTENT_LOSS');
      assert.match(error.message, /Teilnehmende würden ohne ausdrückliche Löschbestätigung entfernt/);
      return true;
    },
  );
  assert.deepEqual(source.handle.read(), source.bytes);
  assert.equal(source.runtime.dirtyCourseIds.has(target), true);
});

test('a save refuses an unconfirmed removal of a persisted participant', async () => {
  const source = await seedDatabase();
  const target = source.courseIds[0];

  await source.runtime.runGradeCourseMutation(target, () => {
    source.store.gradeVaultState.gradeStudents = source.store.gradeVaultState.gradeStudents.slice(1);
  }, { skipAutoSave: true });

  await assert.rejects(
    () => source.runtime.saveToConnectedFile('unconfirmed-student-removal'),
    (error) => {
      assert.equal(error.code, 'PERSISTENCE_CONTENT_LOSS');
      assert.match(error.message, /ohne ausdrückliche Löschbestätigung/);
      return true;
    },
  );
  assert.deepEqual(source.handle.read(), source.bytes);
});

test('a confirmed removal of all participants remains saveable', async () => {
  const source = await seedDatabase();
  const target = source.courseIds[0];
  await source.runtime.ensureGradeCourseLoaded(target);
  const studentIds = source.store.listGradeStudents(target).map((student) => Number(student.id));

  await source.runtime.runGradeCourseMutation(target, () => source.store.replaceGradeStudentsForCourse(
    target,
    [],
    null,
    {
      expectedStudentIds: studentIds,
      confirmedRemovedStudentIds: studentIds,
    },
  ), {
    skipAutoSave: true,
    confirmedRemovedStudentIds: studentIds,
  });

  assert.equal(await source.runtime.saveToConnectedFile('confirmed-student-removal'), true);
  assert.equal(source.runtime.confirmedStudentRemovalsByCourse.size, 0);
  const parsed = parseContainer(source.handle.read());
  const segment = JSON.parse(parsed.gradeCourseSegments.find((entry) => entry.courseId === target).text);
  assert.deepEqual(segment.gradeStudents, []);
});

test('confirmed participant removal never authorizes emptying the rest of a course segment', async () => {
  const source = await seedDatabase({ courseNames: ['7a'] });
  const target = source.courseIds[0];
  await source.runtime.runGradeCourseMutation(target, () => source.store.createGradeAssessment(target, {
    title: 'Klassenarbeit',
    mode: 'grade',
  }), { skipAutoSave: true });
  assert.equal(await source.runtime.saveToConnectedFile('seed-assessment'), true);
  const bytesBeforeRejectedSave = source.handle.read().slice();

  await source.runtime.ensureGradeCourseLoaded(target);
  const studentIds = source.store.listGradeStudents(target).map((student) => Number(student.id));
  await source.runtime.runGradeCourseMutation(target, () => {
    source.store.replaceGradeStudentsForCourse(target, [], null, {
      expectedStudentIds: studentIds,
      confirmedRemovedStudentIds: studentIds,
    });
    source.store.gradeVaultState.gradeAssessments = [];
    source.store.gradeVaultState.gradeStructures = [];
  }, {
    skipAutoSave: true,
    confirmedRemovedStudentIds: studentIds,
  });

  await assert.rejects(
    () => source.runtime.saveToConnectedFile('unexpected-empty-segment-after-confirmation'),
    (error) => {
      assert.equal(error.code, 'PERSISTENCE_CONTENT_LOSS');
      assert.match(error.message, /inhaltlich leer/);
      return true;
    },
  );
  assert.deepEqual(source.handle.read(), bytesBeforeRejectedSave);
});

test('encrypted segments are checked and never written when their contents cannot be verified', async () => {
  const source = await seedDatabase({ courseNames: ['7a'] });
  const target = source.courseIds[0];
  const queueSyncSave = source.runtime.queueSyncSave;
  source.runtime.queueSyncSave = () => false;
  try {
    await source.runtime.setupGradeVault('ausreichend-sicheres-passwort');
    source.runtime.queueSyncSave = queueSyncSave;
    assert.equal(await source.runtime.saveToConnectedFile('encrypt-course-segment'), true);
    const encrypted = JSON.parse(parseContainer(source.handle.read()).gradeCourseSegments[0].text);
    assert.equal(encrypted.schema, 'teachhelper-grade-vault-v1');

    await source.runtime.runGradeCourseMutation(target, () => {
      source.store.gradeVaultState.gradeStudents[0].portrait = null;
    }, { skipAutoSave: true });
    assert.equal(await source.runtime.saveToConnectedFile('encrypted-segment-normal-save'), true);
    const bytesBeforeRejectedSave = source.handle.read().slice();

    await source.runtime.runGradeCourseMutation(target, () => {
      source.store.gradeVaultState.gradeStudents[0].portrait = portrait(99);
    }, { skipAutoSave: true });
    source.runtime.decodeCourseSegmentForPlausibility = async () => {
      throw new Error('Entschlüsselung fehlgeschlagen');
    };
    await assert.rejects(
      () => source.runtime.saveToConnectedFile('encrypted-segment-check'),
      (error) => {
        assert.equal(error.code, 'PERSISTENCE_CONTENT_LOSS');
        assert.match(error.message, /nicht sicher geprüft/);
        return true;
      },
    );
    assert.deepEqual(source.handle.read(), bytesBeforeRejectedSave);
  } finally {
    source.runtime.queueSyncSave = queueSyncSave;
    source.runtime.clearGradeVaultAutoLockTimer();
    source.runtime.clearGradeVaultBackgroundAutoLockTimer();
  }
});
