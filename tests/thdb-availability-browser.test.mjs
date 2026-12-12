import assert from 'node:assert/strict';
import test from 'node:test';
import { openDomBrowser } from './helpers/dom-browser.mjs';

test('THDB import awaits native crypto and yields between fallback hashing tasks', async (t) => {
  const evaluate = await openDomBrowser(t);
  const result = await evaluate(async () => {
    const thdb = await import('/src/shared/school-data/thdb.js');
    const built = thdb.buildThdb1ContainerBytes({
      schema: 'teachhelper-db-v2',
      startupShellText: '{}',
      planningPublicText: ' '.repeat(2 * 1024 * 1024) + '{"courses":[]}',
      gradeVaultConfigText: '{}',
    });
    const expected = thdb.parseThdb1ContainerBytes(built.bytes).contentHash;
    const parse = async () => {
      const parsed = await thdb.parseThdb1ContainerBytesAsync(built.bytes);
      return { matches: parsed.contentHash === expected, publicState: JSON.parse(parsed.planningPublicText) };
    };
    const cryptoDescriptor = Object.getOwnPropertyDescriptor(globalThis, 'crypto');
    const nativeSubtle = globalThis.crypto.subtle;
    const scheduleTimeout = window.setTimeout;
    let completedNativeDigests = 0;
    let fallbackTurns = 0;
    const delayedNativeSubtle = {
      async digest(...args) {
        const hash = await nativeSubtle.digest(...args);
        await new Promise(resolve => window.setTimeout(resolve, 0));
        completedNativeDigests += 1;
        return hash;
      },
    };
    try {
      Object.defineProperty(globalThis, 'crypto', { configurable: true, value: { subtle: delayedNativeSubtle } });
      const native = await parse();

      Object.defineProperty(globalThis, 'crypto', { configurable: true, value: undefined });
      window.setTimeout = (callback, delay, ...args) => scheduleTimeout.call(window, () => {
        fallbackTurns += 1;
        callback(...args);
      }, delay);
      const fallback = await parse();
      return { native, fallback, completedNativeDigests, fallbackTurns };
    } finally {
      window.setTimeout = scheduleTimeout;
      if (cryptoDescriptor) Object.defineProperty(globalThis, 'crypto', cryptoDescriptor);
      else delete globalThis.crypto;
    }
  });
  assert.ok(result.completedNativeDigests > 0, 'Import should await native SHA-256 results');
  assert.ok(result.fallbackTurns > 1, 'Fallback hashing should yield across multiple browser tasks');
  for (const parsed of [result.native, result.fallback]) {
    assert.equal(parsed.matches, true);
    assert.deepEqual(parsed.publicState, { courses: [] });
  }
});
