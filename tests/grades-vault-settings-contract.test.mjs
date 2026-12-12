import assert from 'node:assert/strict';
import test from 'node:test';
import { loadGradesInternals } from './helpers/grades-module.mjs';

const { GradesApp } = await loadGradesInternals(['GradesApp']);

test('applying only the autosave toggle saves the setting and leaves grade input drafts untouched', async () => {
  const apply = GradesApp.prototype.applyGradeVaultEncryptionSettingsDraft;
  const commands = [];
  let saved = 0;
  let persistedOption = false;
  const inputDraft = { title: 'Offener Entwurf' };
  const app = {
    gradeVaultEncryptionDraft: null,
    gradeVaultAutoLockMinutesDraft: null,
    gradeVaultAutoLockOnBackgroundDraft: null,
    gradeVaultAutoSaveBeforeLockDraft: true,
    gradesEntryDraft: inputDraft,
    gradesEntryDraftDirty: true,
    settingsDraftRevision: 4,
    isGradeVaultEncryptionEnabled: () => true,
    store: {
      getGradeVaultAutoLockMinutes: () => 30,
      getGradeVaultAutoLockOnBackground: () => false,
      getGradeVaultAutoSaveBeforeLock: () => persistedOption,
    },
    async executeWorkspaceCommand(command, payload, options) {
      commands.push({ command, payload, options });
      persistedOption = payload.settings.gradeVaultAutoSaveBeforeLock;
      return { ok: true, revision: 5 };
    },
    async persistExplicitDatabaseSave() { saved += 1; },
    buildSettingsDraftFromStore: () => ({ gradeVaultAutoSaveBeforeLock: persistedOption }),
    refreshSettingsDirtyState() {},
    renderGradeVaultSettings() {},
    saveCurrentGradesEntry() { assert.fail('open inputs must not be adopted'); },
  };
  assert.equal(await apply.call(app), true);
  assert.deepEqual(commands, [{
    command: 'apply-settings',
    payload: { settings: { gradeVaultAutoLockMinutes: 30, gradeVaultAutoLockOnBackground: false, gradeVaultAutoSaveBeforeLock: true } },
    options: { baseRevision: 4 },
  }]);
  assert.equal(saved, 1);
  assert.equal(app.gradeVaultAutoSaveBeforeLockDraft, null);
  assert.equal(app.settingsDraft.gradeVaultAutoSaveBeforeLock, true);
  assert.equal(app.gradesEntryDraft, inputDraft);
  assert.equal(app.gradesEntryDraftDirty, true);

  app.gradeVaultAutoSaveBeforeLockDraft = false;
  app.executeWorkspaceCommand = async () => ({ ok: false, message: 'Datenstand geändert' });
  app.showInfoMessage = async (message) => assert.equal(message, 'Datenstand geändert');
  assert.equal(await apply.call(app), false);
  assert.equal(app.gradeVaultAutoSaveBeforeLockDraft, false);
  assert.equal(persistedOption, true);
  assert.equal(saved, 1);
});

test('the autosave draft marks settings dirty and can be discarded without writing', () => {
  const isDirty = GradesApp.prototype.isSettingsDraftDirty;
  const cancel = GradesApp.prototype.cancelSettingsDraftChanges;
  const app = {
    settingsDraft: {},
    settingsDirty: true,
    gradeVaultEncryptionDraft: null,
    gradeVaultAutoLockMinutesDraft: null,
    gradeVaultAutoLockOnBackgroundDraft: null,
    gradeVaultAutoSaveBeforeLockDraft: true,
    activeSettingsTab: 'encryption',
    workspaceRevision: 3,
    store: { getGradeVaultAutoSaveBeforeLock: () => false },
    buildSettingsDraftFromStore: () => ({ gradeVaultAutoSaveBeforeLock: false }),
    switchSettingsTab(tab) { assert.equal(tab, 'encryption'); },
    updateSettingsActionButtons() {},
    dispatchGradesUnsavedState() {},
  };
  assert.equal(isDirty.call(app), true);
  cancel.call(app);
  assert.equal(app.gradeVaultAutoSaveBeforeLockDraft, null);
  assert.equal(app.settingsDraft.gradeVaultAutoSaveBeforeLock, false);
  assert.equal(app.settingsDirty, false);
  assert.equal(app.settingsDraftRevision, 3);
});

test('disabling vault encryption requires an unlock and confirmation before writing', async () => {
  const events = [];
  let unlocked = false;
  let confirmed = false;
  const app = {
    workspaceClient: { operations: {
      async setGradeVaultEncryptionEnabledFromSettings(enabled) { events.push(['write', enabled]); return true; },
    } },
    isGradeVaultEncryptionEnabled: () => true,
    canAccessGradeVault: () => unlocked,
    hasGradeVaultUnlockConfig: () => true,
    openGradeVaultDialog: (mode) => { events.push(['dialog', mode]); },
    showConfirmMessage: async () => { events.push(['confirm']); return confirmed; },
    saveGradeVaultChanges: async () => { events.push(['save']); return true; },
    renderGradeVaultSettings() {},
    refreshSettingsDirtyState() {},
    updateSettingsActionButtons() {},
  };
  const disable = () => GradesApp.prototype.setGradeVaultEncryptionEnabledFromSettings.call(app, false);

  assert.equal(await disable(), false);
  assert.equal(app.pendingGradeVaultEncryptionDisable, true);
  assert.deepEqual(events, [['dialog', 'unlock']]);

  unlocked = true;
  app.gradeVaultEncryptionDraft = false;
  assert.equal(await disable(), false);
  assert.equal(app.gradeVaultEncryptionDraft, null);
  assert.deepEqual(events, [['dialog', 'unlock'], ['confirm']]);

  confirmed = true;
  assert.equal(await disable(), true);
  assert.deepEqual(events.slice(-3), [['confirm'], ['write', false], ['save']]);
});
