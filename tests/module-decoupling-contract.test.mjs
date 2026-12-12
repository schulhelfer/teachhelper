import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { runInNewContext } from 'node:vm';
import test from 'node:test';

const moduleRoots = [
  new URL('../src/modules/planning/', import.meta.url),
  new URL('../src/modules/grades/', import.meta.url),
];

test('planning and grades have independent module dependencies', async () => {
  const sources = (await Promise.all(moduleRoots.map(async (root, index) => (
    (await readdir(root, { recursive: true, withFileTypes: true }))
      .filter((entry) => entry.isFile() && entry.name.endsWith('.js'))
      .map((entry) => ({
        path: pathToFileURL(join(entry.parentPath, entry.name)).href,
        forbiddenRoot: moduleRoots[1 - index].href,
      }))
  )))).flat();

  const result = execFileSync(process.execPath, [
    '--experimental-vm-modules', '--no-warnings', '--input-type=module', '-e',
    `
      import { readFileSync } from 'node:fs';
      import { SourceTextModule } from 'node:vm';
      const sources = JSON.parse(readFileSync(0, 'utf8'));
      const crossModuleImports = [];
      for (const { path, forbiddenRoot } of sources) {
        const module = new SourceTextModule(readFileSync(new URL(path), 'utf8'));
        const specifiers = module.moduleRequests?.map(({ specifier }) => specifier) ?? module.dependencySpecifiers;
        for (const specifier of specifiers) {
          if (new URL(specifier, path).href.startsWith(forbiddenRoot)) {
            crossModuleImports.push({ path, specifier });
          }
        }
      }
      console.log(JSON.stringify(crossModuleImports));
    `,
  ], { encoding: 'utf8', input: JSON.stringify(sources) });

  assert.ok(sources.length > 0);
  assert.deepEqual(JSON.parse(result), []);
});

test('only standalone tools get a deep link while embedded modules keep their document', async () => {
  const source = await readFile(new URL('../src/shared/module-standalone-guard.js', import.meta.url), 'utf8');
  function openModule(tab, embedded = false) {
    let removed = false;
    let destination;
    const window = { location: { replace: (target) => { destination = target; } } };
    window.parent = window.top = embedded ? {} : window;
    runInNewContext(source, {
      URL, window,
      document: {
        currentScript: { dataset: { moduleTab: tab }, src: 'https://teachhelper.test/src/shared/module-standalone-guard.js' },
        documentElement: { remove: () => { removed = true; } },
      },
    });
    return { destination, removed };
  }
  for (const tab of ['duplicate-check', 'qr']) {
    assert.deepEqual(openModule(tab), { destination: `https://teachhelper.test/?tab=${tab}&window=module`, removed: true });
  }
  for (const tab of ['planning', 'grades', 'seatplan', 'name-learning']) {
    assert.deepEqual(openModule(tab), { destination: 'https://teachhelper.test/', removed: true });
  }
  assert.deepEqual(openModule('qr', true), { destination: undefined, removed: false });
});
