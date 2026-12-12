import assert from 'node:assert/strict';
import test from 'node:test';
import { fitTabNavItems } from '../src/app/shell/tab-nav-layout.js';

const WIDTHS = [34, 100, 100, 100, 100, 100];
const GAP = 8;
const TRIGGER = 120;
const BASE = { widths: WIDTHS, gap: GAP, triggerWidth: TRIGGER, minimumVisibleCount: 3 };
const rowWidth = (count) => (
  WIDTHS.slice(0, count).reduce((sum, width) => sum + width, 0) + (count - 1) * GAP
);

test('passt alles in die Zeile, kostet der Trigger keinen Platz', () => {
  assert.equal(fitTabNavItems({ ...BASE, available: rowWidth(6) }), 6);
  assert.equal(fitTabNavItems({ ...BASE, available: rowWidth(6) + 500 }), 6);
});

test('ein Pixel zu wenig kostet den letzten Tab und zusaetzlich die Triggerbreite', () => {
  const tight = fitTabNavItems({ ...BASE, available: rowWidth(6) - 1 });
  assert.ok(tight < 6, 'der letzte Tab muss weichen');
  assert.equal(tight, 4);
  assert.ok(rowWidth(tight) + GAP + TRIGGER <= rowWidth(6) - 1, 'die Zeile bleibt einzeilig');
  assert.ok(rowWidth(tight + 1) + GAP + TRIGGER > rowWidth(6) - 1, 'mehr passt nicht');
});

test('ein breiter Trigger nimmt notfalls einen zweiten Tab mit', () => {
  const available = rowWidth(6) - 1;
  const narrow = fitTabNavItems({ ...BASE, triggerWidth: 20, available });
  const wide = fitTabNavItems({ ...BASE, triggerWidth: 260, available });
  assert.ok(wide < narrow, 'der breitere Trigger verdraengt mehr Tabs');
});

test('Noten und Planung koennen niemals ins Menue wandern', () => {
  for (const available of [rowWidth(3), 200, 60, 0, -500]) {
    assert.equal(
      fitTabNavItems({ ...BASE, available }),
      3,
      `bei ${available}px muessen Schloss, Noten und Planung stehen bleiben`,
    );
  }
});

const THRESHOLD_FOR_FOUR = rowWidth(4) + GAP + TRIGGER;

test('die Hysterese bremst die Rueckkehr, nicht das Verschwinden', () => {
  assert.ok(THRESHOLD_FOR_FOUR < rowWidth(6));
  assert.equal(
    fitTabNavItems({ ...BASE, available: THRESHOLD_FOR_FOUR - 1, previousVisibleCount: 4, hysteresis: 8 }),
    3,
    'zu eng wird sofort enger',
  );
  assert.equal(
    fitTabNavItems({ ...BASE, available: THRESHOLD_FOR_FOUR + 4, previousVisibleCount: 3, hysteresis: 8 }),
    3,
    'vier Pixel Luft holen den Tab noch nicht zurueck',
  );
  assert.equal(
    fitTabNavItems({ ...BASE, available: THRESHOLD_FOR_FOUR + 12, previousVisibleCount: 3, hysteresis: 8 }),
    4,
    'ab der vollen Hysterese kommt der Tab zurueck',
  );
});

test('ohne bekannten Vorzustand wird ohne Hysterese neu eingepasst', () => {
  assert.equal(
    fitTabNavItems({
      ...BASE, available: THRESHOLD_FOR_FOUR + 4, previousVisibleCount: null, hysteresis: 8,
    }),
    4,
  );
});

test('das Ergebnis ist eine Anzahl, die Reihenfolge kann sich also nicht aendern', () => {
  for (let available = -50; available <= rowWidth(6) + 50; available += 7) {
    const count = fitTabNavItems({ ...BASE, available });
    assert.ok(Number.isInteger(count) && count >= 3 && count <= WIDTHS.length);
  }
});
