import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

const appSource = await readFile(
  new URL('../src/modules/planning/app.js', import.meta.url),
  'utf8',
);

function extractClassMethod(name) {
  const match = new RegExp(`\\n  (?:async )?${name}\\(`).exec(appSource);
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

const toIso = (date) => [
  String(date.getFullYear()),
  String(date.getMonth() + 1).padStart(2, '0'),
  String(date.getDate()).padStart(2, '0'),
].join('-');

const parseIso = (iso) => {
  const [year, month, day] = String(iso).split('-').map(Number);
  return new Date(year, month - 1, day);
};

const addDays = (iso, days) => {
  const value = parseIso(iso);
  value.setDate(value.getDate() + days);
  return toIso(value);
};

const isoInDateRange = (targetIso, startIso, endIso) => {
  if (!targetIso || !startIso || !endIso) return false;
  if (startIso <= endIso) return targetIso >= startIso && targetIso <= endIso;
  return targetIso >= startIso || targetIso <= endIso;
};

const isSchoolWeekdayIso = (iso) => {
  const weekday = parseIso(iso).getDay();
  return weekday >= 1 && weekday <= 5;
};

const getHalfYearBreakInfo = Function(
  'addDays',
  'isoInDateRange',
  'isSchoolWeekdayIso',
  'HALF_YEAR_BREAK_LABEL',
  'HALF_YEAR_BREAK_LOOKBACK_DAYS',
  `"use strict"; return ({${extractClassMethod('_getHalfYearBreakInfo')}})._getHalfYearBreakInfo;`,
)(addDays, isoInDateRange, isSchoolWeekdayIso, 'Halbjahresferien', 60);

const isHalfYearBoundaryMarkerEnabled = Function(
  'SHOW_HALF_YEAR_BOUNDARY_MARKERS_DEFAULT',
  `"use strict"; return ({${extractClassMethod('isHalfYearBoundaryMarkerEnabled')}}).isHalfYearBoundaryMarkerEnabled;`,
)(true);

const qualificationPhaseBoundaryRules = [
  {
    key: 'qualificationPhaseFirstHalfYearEndDate',
    courseGradeLevel: 12,
    label: 'Ende von Schulhalbjahr 1 der Qualifikationsphase',
  },
  {
    key: 'qualificationPhaseThirdHalfYearEndDate',
    courseGradeLevel: 13,
    label: 'Ende von Schulhalbjahr 3 der Qualifikationsphase',
  },
];

const getQualificationPhaseBoundaryMarkers = Function(
  'QUALIFICATION_PHASE_BOUNDARY_MARKERS',
  `"use strict"; return ({${extractClassMethod('_getQualificationPhaseBoundaryMarkers')}})._getQualificationPhaseBoundaryMarkers;`,
)(qualificationPhaseBoundaryRules);

const getCourseHalfYearBoundaryMarker = Function(
  'HALF_YEAR_END_COURSE_TOOLTIP',
  'formatDate',
  `"use strict"; return ({${extractClassMethod('_getCourseHalfYearBoundaryMarker')}})._getCourseHalfYearBoundaryMarker;`,
)('Letzter Termin im 1. Halbjahr – danach beginnt das 2. Halbjahr', (iso) => iso);

function createHarness({ freeRanges = [], specialDays = [], settings = {}, year = { id: 1, startDate: '2025-08-01', endDate: '2026-07-31' } } = {}) {
  return {
    activeSchoolYear: year,
    store: {
      listFreeRanges: () => freeRanges,
      listSpecialDays: () => specialDays,
      getSetting: (key, fallback = null) => {
        const value = settings[key];
        return value === undefined || value === null ? fallback : value;
      },
    },
  };
}

const defaultRanges = [
  { label: 'Herbstferien', startDate: '2025-10-13', endDate: '2025-10-25' },
  { label: 'Weihnachtsferien', startDate: '2025-12-22', endDate: '2026-01-05' },
  { label: 'Halbjahresferien', startDate: '2026-02-02', endDate: '2026-02-03' },
  { label: 'Osterferien', startDate: '2026-03-23', endDate: '2026-04-07' },
];

test('der letzte Schultag ist der Freitag vor den Halbjahresferien', () => {
  const info = getHalfYearBreakInfo.call(createHarness({ freeRanges: defaultRanges }));

  assert.deepEqual(info, {
    breakStartIso: '2026-02-02',
    breakEndIso: '2026-02-03',
    lastSchoolDayIso: '2026-01-30',
    label: 'Halbjahresferien',
  });
});

test('unterrichtsfreie Einzeltage vor den Ferien werden übersprungen', () => {
  const info = getHalfYearBreakInfo.call(createHarness({
    freeRanges: defaultRanges,
    specialDays: [
      { name: 'Zeugniskonferenz', dayDate: '2026-01-30' },
      { name: 'Beweglicher Ferientag', dayDate: '2026-01-29' },
    ],
  }));

  assert.equal(info.lastSchoolDayIso, '2026-01-28');
});

test('ein direkt angrenzender Ferienzeitraum wird übersprungen', () => {
  const info = getHalfYearBreakInfo.call(createHarness({
    freeRanges: [
      ...defaultRanges,
      { label: 'Projektwoche', startDate: '2026-01-26', endDate: '2026-01-30' },
    ],
  }));

  assert.equal(info.lastSchoolDayIso, '2026-01-23');
});

test('ohne Halbjahresferien-Eintrag oder ohne Schuljahr wird nichts gekennzeichnet', () => {
  assert.equal(getHalfYearBreakInfo.call(createHarness({ freeRanges: [] })), null);
  assert.equal(
    getHalfYearBreakInfo.call(createHarness({
      freeRanges: [{ label: 'Halbjahresferien', startDate: '', endDate: '' }],
    })),
    null,
  );
  assert.equal(getHalfYearBreakInfo.call(createHarness({ year: null })), null);
});

test('der Rückwärtslauf endet am Schuljahresanfang statt endlos zu laufen', () => {
  const info = getHalfYearBreakInfo.call(createHarness({
    year: { id: 1, startDate: '2026-02-01', endDate: '2026-07-31' },
    freeRanges: [{ label: 'Halbjahresferien', startDate: '2026-02-02', endDate: '2026-02-03' }],
  }));

  assert.equal(info.breakStartIso, '2026-02-02');
  assert.equal(info.lastSchoolDayIso, '');
});

test('die Oberstufen-Stichtage gelten nur im zugehörigen Schuljahr', () => {
  const markers = getQualificationPhaseBoundaryMarkers.call({
    activeSchoolYear: {
      id: 1,
      startDate: '2025-08-01',
      endDate: '2026-07-31',
      qualificationPhaseFirstHalfYearEndDate: '2025-12-19',
      qualificationPhaseThirdHalfYearEndDate: '2025-12-19',
    },
  });

  assert.deepEqual(markers.map((marker) => [marker.courseGradeLevel, marker.dateIso]), [
    [12, '2025-12-19'],
    [13, '2025-12-19'],
  ]);
  assert.deepEqual(
    getQualificationPhaseBoundaryMarkers.call({
      activeSchoolYear: {
        id: 2,
        startDate: '2025-08-01',
        endDate: '2026-07-31',
        qualificationPhaseFirstHalfYearEndDate: '',
        qualificationPhaseThirdHalfYearEndDate: '2027-12-22',
      },
    }),
    [],
  );
});

test('die Kursansicht folgt dem Oberstufen-Stichtag und fällt sonst auf die Feriengrenze zurück', () => {
  const halfYearBreak = getHalfYearBreakInfo.call(createHarness({ freeRanges: defaultRanges }));
  const markers = getQualificationPhaseBoundaryMarkers.call({
    activeSchoolYear: {
      id: 1,
      startDate: '2025-08-01',
      endDate: '2026-07-31',
      qualificationPhaseFirstHalfYearEndDate: '2025-12-19',
      qualificationPhaseThirdHalfYearEndDate: '2026-01-15',
    },
  });

  const gradeTwelve = getCourseHalfYearBoundaryMarker(
    { gradeLevel: 12 }, halfYearBreak, markers,
  );
  assert.equal(gradeTwelve.dateIso, '2025-12-19');
  assert.equal(gradeTwelve.includesBoundaryDate, true);
  assert.match(gradeTwelve.tooltip, /Schulhalbjahr 1 der Qualifikationsphase/);

  const gradeThirteen = getCourseHalfYearBoundaryMarker(
    { gradeLevel: 13 }, halfYearBreak, markers,
  );
  assert.equal(gradeThirteen.dateIso, '2026-01-15');
  assert.equal(gradeThirteen.includesBoundaryDate, true);

  for (const course of [{ gradeLevel: 11 }, { gradeLevel: null }, { gradeLevel: 13 }]) {
    const fallback = getCourseHalfYearBoundaryMarker(course, halfYearBreak, course.gradeLevel === 13 ? [] : markers);
    assert.equal(fallback.dateIso, '2026-02-02');
    assert.equal(fallback.includesBoundaryDate, false);
  }
});

test('die Kennzeichnung ist ohne gespeicherte Einstellung eingeschaltet', () => {
  assert.equal(isHalfYearBoundaryMarkerEnabled.call(createHarness()), true);
  assert.equal(
    isHalfYearBoundaryMarkerEnabled.call(createHarness({ settings: { showHalfYearBoundaryMarkers: true } })),
    true,
  );
  assert.equal(
    isHalfYearBoundaryMarkerEnabled.call(createHarness({ settings: { showHalfYearBoundaryMarkers: false } })),
    false,
  );
});
