import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { delimiter, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { createContext, runInContext } from 'node:vm';
import { runFileProcessingTask } from '../src/shared/file-processing-client.js';

const [serviceWorkerSource, appVersionSource] = await Promise.all([
  readFile(new URL('../sw.js', import.meta.url), 'utf8'),
  readFile(new URL('../src/shared/app-version.js', import.meta.url), 'utf8'),
]);
const hookPath = fileURLToPath(new URL('../scripts/pre-commit-checks.sh', import.meta.url));
const rootPath = fileURLToPath(new URL('..', import.meta.url));
const vendorManifest = JSON.parse(
  await readFile(new URL('../vendor-manifest.json', import.meta.url), 'utf8'),
);
const vendoredAssets = vendorManifest.packages.flatMap((pkg) => pkg.files.map((file) => `./${file.path}`));

function findShellBinary() {
  if (process.platform !== 'win32') {
    const paths = process.env.PATH?.split(delimiter).filter(Boolean) ?? [];
    for (const command of ['sh', 'bash']) {
      const directory = paths.find((path) => existsSync(join(path, command)));
      if (directory) return join(directory, command);
    }
    return existsSync('/bin/sh') ? '/bin/sh' : null;
  }

  const gitShells = [process.env.ProgramFiles, process.env['ProgramFiles(x86)']]
    .filter(Boolean)
    .flatMap((base) => ['Git/usr/bin/sh.exe', 'Git/bin/sh.exe'].map((suffix) => join(base, suffix)));
  const gitShell = gitShells.find((path) => existsSync(path));
  if (gitShell) return gitShell;

  const systemRoot = process.env.SystemRoot || 'C:\\Windows';
  const paths = process.env.PATH?.split(delimiter).filter(Boolean) ?? [];
  for (const command of ['sh.exe', 'bash.exe']) {
    const directory = paths.find((path) => (
      !path.toLowerCase().startsWith(join(systemRoot, 'System32').toLowerCase())
      && existsSync(join(path, command))
    ));
    if (directory) return join(directory, command);
  }
  return null;
}

test('pre-commit rejects a Python-free environment before running other checks', (t) => {
  const shellPath = findShellBinary();
  if (!shellPath) {
    t.skip('POSIX shell not available');
    return;
  }

  const emptyDirectory = mkdtempSync(join(tmpdir(), 'precommit-no-python-'));
  const result = spawnSync(shellPath, [hookPath], {
    cwd: rootPath,
    encoding: 'utf8',
    env: { ...process.env, PATH: emptyDirectory, PATHEXT: '' },
  });
  rmSync(emptyDirectory, { recursive: true, force: true });

  assert.notEqual(result.status, 127);
  assert.equal(result.status, 1);
  assert.match(result.stderr, /Error: Python 3 not found or not executable/);
  assert.doesNotMatch(result.stderr, /PWA audit skipped/);
  assert.doesNotMatch(result.stdout, /Running Node\.js regression tests/);
  assert.doesNotMatch(result.stdout, /Running PWA audit/);
  assert.doesNotMatch(result.stdout, /Stamping the app version/);
});

test('file-processing timeout and abort terminate the active worker', async () => {
  const workers = [];
  class FakeWorker {
    constructor() { workers.push(this); this.terminated = 0; }
    postMessage() {}
    terminate() { this.terminated += 1; }
  }
  const factory = () => new FakeWorker();
  await assert.rejects(
    runFileProcessingTask('test', {}, { workerFactory: factory, timeoutMs: 10 }),
    /Dateiverarbeitung hat zu lange gedauert/
  );
  assert.equal(workers[0].terminated, 1);
  const controller = new AbortController();
  const pending = runFileProcessingTask('test', {}, { workerFactory: factory, signal: controller.signal, timeoutMs: 1_000 });
  controller.abort();
  await assert.rejects(pending, { name: 'AbortError' });
  assert.equal(workers[1].terminated, 1);
});

test('file-processing falls back to a blob worker in an opaque-origin sandbox', async () => {
  const urls = [];
  class FakeWorker {
    constructor() { this.terminated = 0; }
    postMessage() {}
    terminate() { this.terminated += 1; }
  }
  let worker = null;
  const factory = (url) => {
    urls.push(String(url));
    if (urls.length === 1) throw new DOMException('cannot be accessed from origin \'null\'.', 'SecurityError');
    worker = new FakeWorker();
    return worker;
  };
  const pending = runFileProcessingTask('test', {}, { workerFactory: factory, timeoutMs: 1_000 });
  assert.equal(urls.length, 2);
  assert.match(urls[0], /file-processing-worker\.js$/);
  assert.match(urls[1], /^blob:/);
  worker.onmessage({ data: { type: 'result', value: 'done' } });
  assert.equal(await pending, 'done');
});

test('file-processing rejects when the worker cannot be constructed at all', async () => {
  const factory = () => { throw new TypeError('kaputt'); };
  await assert.rejects(runFileProcessingTask('test', {}, { workerFactory: factory, timeoutMs: 1_000 }), /kaputt/);
  const workers = [];
  class FakeWorker {
    constructor() { workers.push(this); this.terminated = 0; }
    postMessage() {}
    terminate() { this.terminated += 1; }
  }
  const next = runFileProcessingTask('after', {}, { workerFactory: () => new FakeWorker(), timeoutMs: 1_000 });
  assert.equal(workers.length, 1);
  workers[0].onmessage({ data: { type: 'result', value: 'after' } });
  assert.equal(await next, 'after');
});

test('file-processing serializes heavy workers', async () => {
  const workers = [];
  class FakeWorker {
    constructor() { workers.push(this); this.terminated = 0; }
    postMessage() {}
    terminate() { this.terminated += 1; }
  }
  const factory = () => new FakeWorker();
  const first = runFileProcessingTask('first', {}, { workerFactory: factory, timeoutMs: 1_000 });
  const second = runFileProcessingTask('second', {}, { workerFactory: factory, timeoutMs: 1_000 });
  assert.equal(workers.length, 1);
  workers[0].onmessage({ data: { type: 'result', value: 'first' } });
  assert.equal(await first, 'first');
  assert.equal(workers.length, 2);
  workers[1].onmessage({ data: { type: 'result', value: 'second' } });
  assert.equal(await second, 'second');
});

function createWorkerHarness(serve = (path) => path) {
  const location = new URL('https://teachhelper.test/sw.js');
  const listeners = new Map();
  const cachesByName = new Map();
  const requests = [];
  const writes = [];
  const timers = [];
  let time = 0;
  let claimed = false;
  let preloadDisabled = false;

  const requestUrl = (input) => new URL(typeof input === 'string' ? input : input.url, location.href);
  const fetch = async (input, options) => {
    const { pathname } = requestUrl(input);
    requests.push({ path: pathname, cache: options?.cache ?? input.cache });
    const response = new Response(await serve(pathname));
    Object.defineProperty(response, 'type', { value: 'basic' });
    return response;
  };
  const caches = {
    async open(name) {
      if (!cachesByName.has(name)) {
        const responses = new Map();
        const cache = {
          async match(input, { ignoreSearch = false } = {}) {
            const url = requestUrl(input);
            if (ignoreSearch) url.search = '';
            return responses.get(url.href)?.clone();
          },
          async put(input, response) {
            const url = requestUrl(input);
            writes.push(url.pathname);
            responses.set(url.href, response.clone());
          },
          async add(input) { await cache.put(input, await fetch(input)); },
        };
        cachesByName.set(name, cache);
      }
      return cachesByName.get(name);
    },
    async keys() { return [...cachesByName.keys()]; },
    async delete(name) { return cachesByName.delete(name); },
    async match(input) {
      for (const cache of cachesByName.values()) {
        const response = await cache.match(input);
        if (response) return response;
      }
      return undefined;
    },
  };
  const context = createContext({
    location, URL, caches, fetch,
    Request: class extends Request {
      constructor(input, options) { super(new URL(input, location.href), options); }
    },
    Date: class extends Date { static now() { return time; } },
    setTimeout(callback, delay) { timers.push({ callback, at: time + delay }); },
    clients: { async claim() { claimed = true; } },
    registration: { navigationPreload: { async disable() { preloadDisabled = true; } } },
    addEventListener(type, handler) { listeners.set(type, handler); },
  });
  context.self = context;
  context.importScripts = () => runInContext(appVersionSource, context);
  runInContext(serviceWorkerSource, context);

  function dispatch(type, details) {
    const pending = [];
    let response;
    listeners.get(type)({
      ...details,
      waitUntil: (promise) => pending.push(promise),
      respondWith: (promise) => { response = promise; },
    });
    return { pending, response };
  }
  return {
    requests, writes,
    install: () => Promise.all(dispatch('install').pending),
    activate: () => Promise.all(dispatch('activate').pending),
    request(path, mode = 'same-origin') {
      return dispatch('fetch', { request: { url: new URL(path, location.href).href, method: 'GET', mode } });
    },
    async advance(duration) {
      time += duration;
      const ready = timers.filter(({ at }) => at <= time);
      timers.splice(0, timers.length, ...timers.filter(({ at }) => at > time));
      ready.forEach(({ callback }) => callback());
      await new Promise((resolve) => setImmediate(resolve));
    },
    activation: () => ({ claimed, preloadDisabled }),
  };
}

test('install revalidates the full shell and rejects an incomplete cache', async () => {
  const worker = createWorkerHarness();
  await worker.install();
  const installed = worker.requests.map(({ path }) => path);
  for (const asset of ['/index.html', '/src/main.js', '/src/modules/planning/app.js', '/src/modules/grades/app.js']) {
    assert.ok(installed.includes(asset), asset);
  }
  assert.equal(new Set(installed).size, installed.length);
  assert.deepEqual(worker.writes.toSorted(), installed.toSorted());
  assert.ok(worker.requests.every(({ cache }) => cache === 'no-cache'));
  await worker.install();
  assert.deepEqual(worker.requests.slice(installed.length).map(({ path }) => path).toSorted(), installed.toSorted());

  const incomplete = createWorkerHarness((path) => {
    if (path === '/src/main.js') throw new Error('test asset unavailable');
    return path;
  });
  await assert.rejects(incomplete.install(), /test asset unavailable/);
  assert.deepEqual(incomplete.writes, []);
});

test('installed assets and the navigation fallback work offline', async () => {
  let online = true;
  const worker = createWorkerHarness((path) => {
    if (!online) throw new Error('offline');
    return path;
  });
  await worker.install();
  online = false;
  const requestsBeforeFetch = worker.requests.length;
  for (const asset of ['/src/main.js?old-tab=1', '/index.html?tab=grades']) {
    const { response } = worker.request(asset);
    assert.equal(await (await response).text(), asset.split('?')[0]);
  }
  assert.equal(worker.requests.length, requestsBeforeFetch);
  const { response } = worker.request('/unknown-route', 'navigate');
  assert.equal(await (await response).text(), '/index.html');
});

test('an unpinned asset is served from the runtime cache while the next response is fetched', async () => {
  let revision = 'first';
  const worker = createWorkerHarness(() => revision);
  const path = '/updated-asset.css';
  assert.equal(await (await worker.request(path).response).text(), 'first');
  revision = 'second';
  const cached = worker.request(path);
  assert.equal(await (await cached.response).text(), 'first');
  await Promise.all(cached.pending);
  assert.equal(await (await worker.request(path).response).text(), 'second');
  assert.deepEqual(worker.requests, Array.from({ length: 3 }, () => ({ path, cache: 'no-cache' })));
});

test('activation completes before optional assets are cached and a request resets the idle wait', async () => {
  const worker = createWorkerHarness();
  await worker.install();
  const shellWrites = worker.writes.slice();
  await worker.activate();
  assert.deepEqual(worker.activation(), { claimed: true, preloadDisabled: true });

  await worker.advance(2000);
  const activity = worker.request('/index.html', 'navigate');
  await activity.response;
  await worker.advance(1000);
  assert.deepEqual(worker.writes, shellWrites);
  await worker.advance(2000);
  await Promise.all(activity.pending);

  const deferredWrites = worker.writes.slice(shellWrites.length);
  for (const asset of [...vendoredAssets, './src/modules/seatplan/gender-names.js']) {
    assert.ok(deferredWrites.includes(new URL(asset, 'https://teachhelper.test').pathname), asset);
  }
  assert.equal(new Set(worker.writes).size, worker.writes.length);
});
