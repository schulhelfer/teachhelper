import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

const appSource = await readFile(
  new URL('../src/modules/planning/app.js', import.meta.url),
  'utf8',
);

function extractClassMethod(name) {
  const match = new RegExp(`\\n  ${name}\\(`).exec(appSource);
  assert.ok(match, `method ${name} must exist`);
  const start = match.index + 1;
  const bodyStart = appSource.indexOf('{', start);
  let depth = 0;
  for (let index = bodyStart; index < appSource.length; index += 1) {
    if (appSource[index] === '{') depth += 1;
    if (appSource[index] === '}') depth -= 1;
    if (depth === 0) return appSource.slice(start, index + 1);
  }
  throw new Error(`method ${name} is incomplete`);
}

class FakeNode {
  constructor(parent = null) {
    this.parent = parent;
  }

  contains(candidate) {
    for (let current = candidate; current; current = current.parent) {
      if (current === this) return true;
    }
    return false;
  }
}

globalThis.Node = FakeNode;

const method = Function(
  `"use strict"; return ({${extractClassMethod('isContextMenuOpeningTarget')}}).isContextMenuOpeningTarget;`,
)();

test('the synthetic click following a contextmenu remains guarded', () => {
  const trigger = new FakeNode();
  const triggerChild = new FakeNode(trigger);
  const harness = {
    contextMenuClickGuard: {
      target: triggerChild,
      expiresAt: Date.now() + 750,
    },
  };

  assert.equal(method.call(harness, trigger), true);
  assert.ok(harness.contextMenuClickGuard, 'pointerdown detection must not clear the click guard');
});

test('unrelated and expired contextmenu interactions are not guarded', () => {
  const trigger = new FakeNode();
  const unrelated = new FakeNode();
  const harness = {
    contextMenuClickGuard: { target: trigger, expiresAt: Date.now() + 750 },
  };

  assert.equal(method.call(harness, unrelated), false);
  harness.contextMenuClickGuard = { target: trigger, expiresAt: Date.now() - 1 };
  assert.equal(method.call(harness, trigger), false);
  assert.equal(harness.contextMenuClickGuard, null);
});

test('fresh context menus survive incidental opening scroll and resize events', () => {
  const isFreshContextMenu = Function(
    `"use strict"; return ({${extractClassMethod('isFreshContextMenu')}}).isFreshContextMenu;`,
  )();
  const harness = {
    refs: { contextMenu: { hidden: false } },
    contextMenuOpenedAt: Date.now(),
  };

  assert.equal(isFreshContextMenu.call(harness), true);
  harness.contextMenuOpenedAt = Date.now() - 1000;
  assert.equal(isFreshContextMenu.call(harness), false);
});
