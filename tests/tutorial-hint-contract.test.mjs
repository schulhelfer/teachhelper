import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

const tutorialStateSource = await readFile(new URL('../src/shared/tutorial-entry-state.js', import.meta.url), 'utf8');
const tutorialState = await import(`data:text/javascript,${encodeURIComponent(tutorialStateSource)}`);

test('reagiert in anderen Fenstern auf den persistierten Hinweisstatus', () => {
  const handlers = new Map();
  const windowRef = {
    addEventListener(type, callback) {
      handlers.set(type, callback);
    },
    removeEventListener(type, callback) {
      if (handlers.get(type) === callback) handlers.delete(type);
    },
  };
  let calls = 0;
  const unsubscribe = tutorialState.subscribeToTutorialEntryHintSeen(() => {
    calls += 1;
  }, windowRef);

  handlers.get('storage')?.({
    key: tutorialState.TUTORIAL_ENTRY_HINT_SEEN_STORAGE_KEY,
    newValue: '1',
  });
  assert.equal(calls, 1);

  handlers.get('storage')?.({
    key: tutorialState.TUTORIAL_ENTRY_HINT_SEEN_STORAGE_KEY,
    newValue: '0',
  });
  assert.equal(calls, 1);

  unsubscribe();
  assert.equal(handlers.has('storage'), false);
});
