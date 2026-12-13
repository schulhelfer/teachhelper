import assert from 'node:assert/strict';
import test from 'node:test';
import { openDomBrowser } from './helpers/dom-browser.mjs';

function assertDocuments(entries, taskCount) {
  assert.deepEqual(entries.map((entry) => entry.name), ['Lernperson A.docx', 'Lernperson B.docx']);
  for (const entry of entries) {
    assert.equal(entry.rows.length, taskCount + 2);
    assert.deepEqual(entry.rows[0], ['Nr.', 'Erwartete Prüfungsleistungen', 'AFB', 'BE1', 'BE2']);
    for (let index = 0; index < taskCount; index += 1) {
      const row = entry.rows[index + 1];
      assert.deepEqual([row[0], ...row.slice(2)], [`(${index + 1})`, ['I', 'II', 'III'][index % 3], String(index + 2), String(index + 1)]);
      assert.equal(row[1], index === 0 ? 'Eigene Erwartung mit Formel: ' : `Eigene Erwartung ${index + 1}: Aufgabe vollständig bearbeiten.`);
    }
    const sum = entry.rows.at(-1);
    assert.deepEqual([sum[0], ...sum.slice(2)], ['∑', '', String(taskCount * (taskCount + 3) / 2), String(taskCount * (taskCount + 1) / 2)]);
    assert.match(entry.text, /Gut bearbeitet\./);
    assert.ok(entry.text.includes(`Individueller Kommentar für ${entry.name.replace(/\.docx$/, '')}.`));
    assert.match(entry.text, /Prozentgrenze90%75%60%/);
    assert.deepEqual(entry.math, [1, 2, 1]);
    assert.ok(entry.bold > 0);
    assert.ok(entry.imageDescriptions.includes('Prozentrang 75'));
    assert.ok(entry.images.some((signature) => JSON.stringify(signature) === JSON.stringify([137, 80, 78, 71, 13, 10, 26, 10])));
  }
}

test('EWH exportiert vollständige DOCX-Dateien mit eigenen Inhalten im ZIP', { timeout: 60000 }, async (t) => {
  const evaluate = await openDomBrowser(t);
  const taskCount = 13;
  await t.test(`${taskCount} Aufgaben mit Formeln, Kommentaren und Prozentrang`, async () => {
    const result = await evaluate(async (count) => {
      const { createEwhDocxExportApp, readEwhDocx } = await import('/tests/helpers/ewh-docx.mjs');
      const { prepareDocxTemplate } = await import('/src/shared/docx-template.js');
      const fixture = await createEwhDocxExportApp(count);
      window.ewhExportFixture = fixture;
      const { app, downloads } = fixture;
      await app.openExpectationHorizonDialog();
      const radioGroups = [...new Set([...app.refs.expectationHorizonDialog.querySelectorAll('input[type="radio"]')].map((input) => input.name))];
      const exporting = app.generateExpectationHorizons();
      const disabled = app.refs.expectationHorizonGenerate.disabled;
      await exporting;
      const [download] = downloads;
      const archive = await prepareDocxTemplate(download.data);
      const entries = [];
      for (const entry of archive.entries.filter((entry) => entry.name.endsWith('.docx'))) entries.push({ name: entry.name, ...await readEwhDocx(entry.data) });
      return {
        entries, radioGroups, disabled, enabled: !app.refs.expectationHorizonGenerate.disabled,
        open: app.refs.expectationHorizonDialog.open, downloads: downloads.length,
        helpers: archive.entries.filter((entry) => !entry.name.endsWith('.docx')).map((entry) => entry.name),
        name: download.name, expectedName: app.expectationHorizonPrintExport.zipFileName,
        type: download.type, status: app.refs.expectationHorizonStatus.textContent,
      };
    }, taskCount);
    assertDocuments(result.entries, taskCount);
    assert.deepEqual(result.radioGroups, ['expectation-horizon-percent-boundary-mode']);
    assert.equal(result.downloads, 1);
    assert.equal(result.name, result.expectedName);
    assert.equal(result.type, 'application/zip');
    assert.ok(result.disabled && result.enabled && result.open);
    assert.deepEqual(result.helpers, ['TeachHelper-Drucken.js', 'TeachHelper-Drucken.applescript', 'TeachHelper-Dateiliste.txt']);
    assert.match(result.name, /-TH-EWH-[a-f0-9]{32}\.zip$/);
    assert.equal(result.status, '2 DOCX-Dateien als ZIP-Download gestartet.');
  });
  await t.test('Fehler beim zweiten Dokument verhindert einen unvollständigen Download und erlaubt Wiederholung', async () => {
    const result = await evaluate(async () => {
      const { app, downloads, records } = window.ewhExportFixture;
      await app.openExpectationHorizonDialog();
      downloads.length = 0;
      const replacements = records[1].replacements;
      const statuses = [];
      const originalStatus = app.setExpectationHorizonStatus;
      app.setExpectationHorizonStatus = function (message, type) {
        statuses.push(message);
        originalStatus.call(this, message, type);
      };
      Object.defineProperty(records[1], 'replacements', { configurable: true, get() { throw new Error('DOCX-Erzeugung fehlgeschlagen.'); } });
      let failure;
      try {
        await app.generateExpectationHorizons();
        failure = {
          downloads: downloads.length, open: app.refs.expectationHorizonDialog.open,
          error: app.refs.expectationHorizonStatus.classList.contains('is-error'),
          message: app.refs.expectationHorizonStatus.textContent,
          enabled: !app.refs.expectationHorizonGenerate.disabled,
          generating: app.expectationHorizonGenerating,
          firstDocumentCompleted: statuses.includes('Erzeuge DOCX-Dateien... 1/2'),
        };
      } finally {
        Object.defineProperty(records[1], 'replacements', { configurable: true, writable: true, value: replacements });
        app.setExpectationHorizonStatus = originalStatus;
      }
      await app.generateExpectationHorizons();
      return { failure, downloads: downloads.length, open: app.refs.expectationHorizonDialog.open };
    });
    assert.deepEqual(result.failure, {
      downloads: 0, open: true, error: true, message: 'DOCX-Erzeugung fehlgeschlagen.',
      enabled: true, generating: false, firstDocumentCompleted: true,
    });
    assert.equal(result.downloads, 1);
    assert.equal(result.open, true);
  });
  await t.test('Vorlagendownload liefert die bearbeitete DOCX-Vorlage mit Summenplatzhaltern', async () => {
    const result = await evaluate(async () => {
      const { readEwhDocx } = await import('/tests/helpers/ewh-docx.mjs');
      const { app, downloads } = window.ewhExportFixture;
      await app.openExpectationHorizonDialog();
      downloads.length = 0;
      await app.downloadCurrentExpectationHorizonDialogTemplate();
      const [file] = downloads;
      return { name: file.name, type: file.type, signature: [...file.data.slice(0, 2)], ...await readEwhDocx(file.data) };
    });
    assert.equal(result.name, 'Eigene Vorlage.docx');
    assert.equal(result.type, 'application/vnd.openxmlformats-officedocument.wordprocessingml.document');
    assert.deepEqual(result.signature, [80, 75]);
    assert.equal(result.rows.length, 15);
    assert.deepEqual(result.rows.at(-1).slice(3), ['<< BE1 >>', '<< BE2 >>']);
    assert.ok(result.rows.slice(1, -1).every((row) => row[1].startsWith('Eigene Erwartung') && row[4] === ''));
    assert.deepEqual(result.math, [1, 2, 1]);
  });
});

test('Übernehmen schließt den EWH-Dialog mit Standardvorlage und nach erfolgreichem Speichern', { timeout: 60000 }, async (t) => {
  const evaluate = await openDomBrowser(t);
  const result = await evaluate(async () => {
    const { createEwhDocxExportApp } = await import('/tests/helpers/ewh-docx.mjs');
    const { app, context } = await createEwhDocxExportApp(1);
    const { expectationHorizonDialog: dialog, expectationHorizonSave: apply, expectationHorizonStatus: status } = app.refs;
    delete app.loadTemporaryExpectationHorizonTemplateFile;
    app.gradesEntryDraft = { testTasks: context.values.testTasks };
    app.getExpectationHorizonCourseContext = () => ({ ...context, draft: app.gradesEntryDraft });
    app.getActiveGradeTestContext = () => ({ draft: app.gradesEntryDraft });
    app.updateGradeVaultActionButtons = () => {};
    app.dispatchGradesUnsavedState = () => {};

    await app.openExpectationHorizonDialog();
    apply.click();
    const standardAccepted = !dialog.open && !status.classList.contains('is-error') && !app.gradesEntryDraftDirty;

    await app.openExpectationHorizonDialog();
    const template = { name: 'Temporäre Vorlage.docx', bytes: await app.getCurrentExpectationHorizonTemplateBytes() };
    app.expectationHorizonTemplateFile = template;
    const draft = app.gradesEntryDraft;
    app.gradesEntryDraft = null;
    apply.click();
    const saveFailureShown = dialog.open && status.classList.contains('is-error');

    app.gradesEntryDraft = draft;
    apply.click();
    const temporaryAccepted = !dialog.open && app.gradesEntryDraftDirty;
    const savedTemplate = app.gradesEntryDraft.expectationHorizonTemplateFile;
    await app.openExpectationHorizonDialog();
    const reopenedTemplate = app.expectationHorizonTemplateFile;
    return {
      standardAccepted, saveFailureShown, temporaryAccepted,
      reloaded: dialog.open && savedTemplate?.name === template.name && reopenedTemplate?.name === template.name
        && reopenedTemplate.bytes.length === template.bytes.length
        && reopenedTemplate.bytes.every((byte, index) => byte === template.bytes[index]),
    };
  });
  assert.deepEqual(result, { standardAccepted: true, saveFailureShown: true, temporaryAccepted: true, reloaded: true });
});

test('Bei Nachschreibern wird die Prozentranggrafik erst nach Einschalten exportiert', { timeout: 60000 }, async (t) => {
  const evaluate = await openDomBrowser(t);
  const result = await evaluate(async () => {
    const { createEwhDocxExportApp, readEwhDocx } = await import('/tests/helpers/ewh-docx.mjs');
    const { prepareDocxTemplate } = await import('/src/shared/docx-template.js');
    const { app, context, downloads } = await createEwhDocxExportApp(1);
    delete app.buildExpectationHorizonStudentRecords;
    app.store = { getGradeTestScaleSettings: () => null, getExpectationHorizonLocation: () => '' };
    app.getGradeStudentLegalDisplayName = ({ id }) => `Lernperson ${id}`;
    context.students = [{ id: 1 }, { id: 2 }];
    Object.assign(context.values, {
      testScale: 'sek2',
      testScaleSnapshot: { id: 'sek2', thresholds: [[0.9, 15], [0, 0]] },
      entries: { 1: { testScores: { t1: 1 } }, 2: { testScores: { t1: 2 } } },
    });
    const toggle = app.refs.expectationHorizonPercentileToggle;
    const enabled = () => toggle.getAttribute('aria-checked') === 'true';
    const exportImageDescriptions = async () => {
      await app.generateExpectationHorizons();
      const download = downloads.shift();
      if (!download) throw new Error(app.refs.expectationHorizonStatus.textContent);
      const archive = await prepareDocxTemplate(download.data);
      const documents = archive.entries.filter(({ name }) => name.endsWith('.docx'));
      return Promise.all(documents.map(async ({ data }) => (await readEwhDocx(data)).imageDescriptions));
    };

    await app.openExpectationHorizonDialog();
    const regularDefault = enabled();
    app.closeExpectationHorizonDialog();
    context.values.isMakeupAssessment = true;
    await app.openExpectationHorizonDialog();
    const makeupDefault = enabled();
    const makeupCanToggle = !toggle.disabled;
    const defaultExport = await exportImageDescriptions();
    toggle.click();
    const enabledExport = await exportImageDescriptions();
    app.closeExpectationHorizonDialog();
    await app.openExpectationHorizonDialog();

    return { regularDefault, makeupDefault, makeupCanToggle, defaultExport, enabledExport, reopenedDefault: enabled() };
  });
  assert.equal(result.regularDefault, true);
  assert.equal(result.makeupDefault, false);
  assert.equal(result.makeupCanToggle, true);
  assert.deepEqual(result.defaultExport, [[], []]);
  assert.deepEqual(result.enabledExport, [['Prozentrang 0'], ['Prozentrang 100']]);
  assert.equal(result.reopenedDefault, false);
});

test('EWH bettet die Prozentranggrafik mit Gleichständen und passendem Seitenverhältnis ein', { timeout: 60000 }, async (t) => {
  const evaluate = await openDomBrowser(t);
  const result = await evaluate(async () => {
    const { GradesApp } = await import('/src/modules/grades/app.js?dom-test');
    const { createDocxFromPreparedTemplate, prepareDocxTemplate } = await import('/src/shared/docx-template.js');
    const scores = [6, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
    const students = scores.map((_, index) => ({ id: index + 1 }));
    const values = {
      testScale: 'sek2',
      testScaleSnapshot: { id: 'sek2', thresholds: [[0.9, 15], [0, 0]] },
      testTasks: [{ id: 'task', maxBe: 12 }],
      entries: Object.fromEntries(students.map(({ id }, index) => [id, { testScores: { task: scores[index] } }])),
    };
    const app = Object.create(GradesApp.prototype);
    app.store = { getGradeTestScaleSettings: () => null, getExpectationHorizonLocation: () => '' };
    app.getGradeStudentLegalDisplayName = ({ id }) => `Lernperson ${id}`;
    const records = await app.buildExpectationHorizonStudentRecords({ students, values }, {
      includePercentBoundaries: false,
      includeExpectedPerformanceCompetences: false,
    });
    const [target] = records;
    const template = await prepareDocxTemplate(await (await fetch('/src/modules/grades/expectation-horizon-template.docx')).arrayBuffer());
    const generated = await createDocxFromPreparedTemplate(template, target.replacements, {
      tableColumnReplacements: target.tableColumnReplacements,
    });
    const { entries } = await prepareDocxTemplate(generated);
    const xml = new TextDecoder().decode(entries.find(({ name }) => name === 'word/document.xml').data);
    const documentXml = new DOMParser().parseFromString(xml, 'application/xml');
    const drawingNamespace = 'http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing';
    const [extent] = documentXml.getElementsByTagNameNS(drawingNamespace, 'extent');
    const [properties] = documentXml.getElementsByTagNameNS(drawingNamespace, 'docPr');
    const { data } = entries.find(({ name }) => name.startsWith('word/media/') && name.endsWith('.png'));
    const image = await createImageBitmap(new Blob([data], { type: 'image/png' }));
    const canvas = document.createElement('canvas');
    canvas.width = image.width;
    canvas.height = image.height;
    const context = canvas.getContext('2d');
    context.drawImage(image, 0, 0);
    image.close();
    const barSideHasLabel = (left, right) => {
      const { data: pixels } = context.getImageData(left, 139, right - left, 34);
      return pixels.some((red, index) => index % 4 === 0 && red < 64 && pixels[index + 1] < 100);
    };
    return {
      imageSize: [canvas.width, canvas.height],
      extent: [Number(extent.getAttribute('cx')), Number(extent.getAttribute('cy'))],
      description: properties.getAttribute('descr'),
      tiedDescription: records[6].replacements['<<Prozentrang>>'].image.description,
      barLabels: [barSideHasLabel(85, 635), barSideHasLabel(683, 1127)],
    };
  });
  assert.deepEqual(result.imageSize, [1212, 405]);
  assert.deepEqual(result.extent, [5760000, Math.round(5760000 * 405 / 1212)]);
  assert.equal(result.description, 'Prozentrang 55');
  assert.equal(result.tiedDescription, result.description);
  assert.deepEqual(result.barLabels, [true, true]);
});

test('EWH-Grafik bricht enge Vergleichstexte um und beschriftet die Skala unterhalb des Balkens', { timeout: 60000 }, async (t) => {
  const evaluate = await openDomBrowser(t);
  const samples = await evaluate(async () => {
    const { renderPercentileRankPng } = await import('/src/modules/grades/percentile-rank.js');
    return Promise.all([25, 75].map(async (rank) => {
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      const fillText = ctx.fillText.bind(ctx);
      const labels = [];
      ctx.fillText = (text, x, y) => {
        labels.push({ text, x, y });
        fillText(text, x, y);
      };
      await renderPercentileRankPng(rank, { canvas });
      const ticks = labels.filter(({ text }) => /^\d+ %$/.test(text));
      const scaleY = Math.max(...ticks.map(({ y }) => y));
      const markerX = ticks.find(({ text }) => text === `${rank} %`).x;
      const comparison = labels.filter(({ x, y }) => y > labels[0].y && y < scaleY && (rank === 25 ? x < markerX : x > markerX));
      const quartiles = ticks.slice(1).map((tick, index) => {
        const centerX = (ticks[index].x + tick.x) / 2;
        const first = labels.find(({ x, y }) => x === centerX && y === scaleY);
        const second = labels.find(({ x, y }) => x === centerX && y > scaleY);
        return [first?.text, second?.text].join(' ');
      });
      return {
        heading: labels[0].text,
        headingCentered: labels[0].x === canvas.width / 2,
        ticks: ticks.map(({ text }) => text),
        tickRows: new Set(ticks.map(({ y }) => y)).size,
        quartiles,
        comparison: comparison.map(({ text }) => text).join(' '),
        comparisonRows: new Set(comparison.map(({ y }) => y)).size,
      };
    }));
  });
  const expectedTicks = ['0 %', '25 %', '50 %', '75 %', '100 %'];
  const expectedQuartiles = ['Unteres Viertel', 'Unteres Mittelfeld', 'Oberes Mittelfeld', 'Oberes Viertel'];
  for (const sample of samples) {
    assert.equal(sample.heading, 'Gesamte Lerngruppe');
    assert.ok(sample.headingCentered);
    assert.deepEqual(sample.ticks, expectedTicks);
    assert.equal(sample.tickRows, 1);
    assert.deepEqual(sample.quartiles, expectedQuartiles);
    assert.ok(sample.comparisonRows > 1);
  }
  assert.equal(samples[0].comparison, 'Schlechtere Leistungen als Deine');
  assert.equal(samples[1].comparison, 'Bessere Leistungen als Deine');
});

test('EWH-DOCX-Erzeugung funktioniert unter echter CSP offline aus dem PWA-Cache', { timeout: 60000 }, async (t) => {
  const evaluate = await openDomBrowser(t);
  await evaluate(async () => {
    const { createEwhDocxExportApp } = await import('/tests/helpers/ewh-docx.mjs');
    window.ewhExportFixture = await createEwhDocxExportApp(13);
    window.offlineDocxViolations = [];
    document.addEventListener('securitypolicyviolation', (event) => window.offlineDocxViolations.push(event.violatedDirective));
    await navigator.serviceWorker.register('/sw.js');
    await navigator.serviceWorker.ready;
    if (!navigator.serviceWorker.controller) await new Promise((resolve) => navigator.serviceWorker.addEventListener('controllerchange', resolve, { once: true }));
    const required = [
      '/src/shared/file-processing-worker.js', '/src/shared/docx-template.js',
      '/src/shared/file-guards.js', '/src/shared/worker-origin-fallback.js',
      '/src/modules/grades/expectation-horizon-template.docx',
      '/src/modules/grades/expectation-horizon-print.js',
    ];
    const deadline = Date.now() + 15000;
    while (!(await Promise.all(required.map((url) => caches.match(url)))).every(Boolean)) {
      if (Date.now() > deadline) throw new Error('DOCX-Dateien wurden nicht vom Service Worker vorab gespeichert.');
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
  });
  await evaluate.setNetworkOffline(true);
  try {
    const result = await evaluate(async () => {
      const { prepareDocxTemplate } = await import('/src/shared/docx-template.js');
      const { readEwhDocx } = await import('/tests/helpers/ewh-docx.mjs');
      const { app, downloads } = window.ewhExportFixture;
      const bundledTemplate = await fetch('/src/modules/grades/expectation-horizon-template.docx');
      await app.openExpectationHorizonDialog();
      await app.generateExpectationHorizons();
      const archive = await prepareDocxTemplate(downloads[0].data);
      const entries = [];
      for (const entry of archive.entries.filter((entry) => entry.name.endsWith('.docx'))) entries.push({ name: entry.name, ...await readEwhDocx(entry.data) });
      return {
        offline: !navigator.onLine, templateAvailable: bundledTemplate.ok,
        entries, downloads: downloads.length, violations: window.offlineDocxViolations,
      };
    });
    assert.ok(result.offline && result.templateAvailable);
    assert.equal(result.downloads, 1);
    assertDocuments(result.entries, 13);
    assert.deepEqual(result.violations, []);
  } finally {
    await evaluate.setNetworkOffline(false);
  }
});
