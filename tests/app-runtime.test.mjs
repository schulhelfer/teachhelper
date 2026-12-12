import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

const runtimeSource = await readFile(new URL('../src/app/app-runtime.js', import.meta.url), 'utf8');

function createLifecycleHarness() {
  const factorySource = runtimeSource.slice(runtimeSource.indexOf('export function createAppRuntime'))
    .replace('export function createAppRuntime', 'function createAppRuntime');
  const calls = [];
  const load = new Function('calls', `
    const initializeApplication = ({ documentRef, registerCleanup }) => {
      calls.push('initialize');
      if (!documentRef?.hasApp) return false;
      registerCleanup(() => calls.push('cleanup-first'));
      registerCleanup(() => calls.push('cleanup-second'));
      return true;
    };
    ${factorySource}
    return createAppRuntime;
  `);
  return { calls, createAppRuntime: load(calls) };
}

test('startet eine Runtime nur einmal und räumt registrierte Ressourcen idempotent auf', () => {
  const { calls, createAppRuntime } = createLifecycleHarness();
  const runtime = createAppRuntime({ documentRef: { hasApp: true }, view: {}, appVersion: 'test' });
  assert.equal(runtime.start(), true);
  assert.equal(runtime.start(), false);
  assert.deepEqual(calls, ['initialize']);
  runtime.dispose();
  runtime.dispose();
  assert.deepEqual(calls, ['initialize', 'cleanup-second', 'cleanup-first']);
  assert.equal(runtime.start(), false);
});

test('behandelt einen fehlenden App-Root als einmaligen erfolglosen Start', () => {
  const { calls, createAppRuntime } = createLifecycleHarness();
  const runtime = createAppRuntime({ documentRef: {}, view: {}, appVersion: 'test' });
  assert.equal(runtime.start(), false);
  assert.equal(runtime.start(), false);
  assert.deepEqual(calls, ['initialize']);
  runtime.dispose();
  assert.deepEqual(calls, ['initialize']);
});
