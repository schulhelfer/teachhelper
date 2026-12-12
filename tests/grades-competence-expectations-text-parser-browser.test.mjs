import assert from 'node:assert/strict';
import test from 'node:test';
import { openDomBrowser } from './helpers/dom-browser.mjs';

test('das Textformat für Kompetenzerwartungen wird wie dokumentiert gelesen', { timeout: 60000 }, async (t) => {
  const evaluate = await openDomBrowser(t);
  const result = await evaluate(async () => {
    const { parseCompetenceExpectationsTextBlock } = await import('/src/modules/grades/app.js?dom-test');

    const sample = [
      '- Thema A',
      '-- Kompetenz A1',
      '-- Kompetenz A2 (∈, =, ⊂, ∩, ∪, ∖)',
      '-- Kompetenz A3',
      '-- Kompetenz A4',
      '',
      '- Thema B',
      '-- Kompetenz B1',
      '-- Kompetenz B2',
      '-- Kompetenz B3',
      '',
    ].join('\n');

    const parsed = parseCompetenceExpectationsTextBlock(sample);
    const topicIds = parsed.items.map((item) => item.id);
    const competenceIds = parsed.items.flatMap((item) => item.competencies.map((entry) => entry.id));

    return {
      sample: {
        ok: parsed.ok,
        message: parsed.message,
        topics: parsed.items.map((item) => item.topic),
        competenceCounts: parsed.items.map((item) => item.competencies.length),
        unicodeCompetence: parsed.items[0]?.competencies[1]?.text,
        firstOfSecondTopic: parsed.items[1]?.competencies[0]?.text,
        uniqueTopicIds: new Set(topicIds).size === topicIds.length && topicIds.every(Boolean),
        uniqueCompetenceIds: new Set(competenceIds).size === competenceIds.length && competenceIds.every(Boolean),
      },
      crlfAndIndent: (() => {
        const value = parseCompetenceExpectationsTextBlock('- Thema\r\n   -- Kompetenz\r\n');
        return {
          ok: value.ok,
          topics: value.items.map((item) => item.topic),
          competencies: value.items[0]?.competencies.map((entry) => entry.text),
        };
      })(),
      strayLine: (() => {
        const value = parseCompetenceExpectationsTextBlock('Titel der Datei\n- Thema\n-- Kompetenz\n');
        return { ok: value.ok, topics: value.items.map((item) => item.topic) };
      })(),
      competenceWithoutTopic: (() => {
        const value = parseCompetenceExpectationsTextBlock('-- Kompetenz ohne Thema\n!-- Ausgelassene Kompetenz\n-- Weitere Kompetenz\n');
        return { ok: value.ok, message: value.message, items: value.items };
      })(),
      mixedTopics: (() => {
        const value = parseCompetenceExpectationsTextBlock('-- Freie Kompetenz\n- Thema\n-- Zugeordnete Kompetenz\n');
        return { ok: value.ok, topics: value.items.map((item) => item.topic), competencies: value.items.map((item) => item.competencies.map((entry) => entry.text)) };
      })(),
      trailingEmptyTopic: (() => {
        const value = parseCompetenceExpectationsTextBlock('- Thema ohne Kompetenz\n');
        return { ok: value.ok, message: value.message };
      })(),
      emptyTopicBetween: (() => {
        const value = parseCompetenceExpectationsTextBlock('- Leeres Thema\n- Thema\n-- Kompetenz\n');
        return { ok: value.ok, message: value.message };
      })(),
      blankInputs: ['', '   \n\n', undefined].map((value) => {
        const parsedValue = parseCompetenceExpectationsTextBlock(value);
        return { ok: parsedValue.ok, message: parsedValue.message };
      }),
    };
  });

  assert.equal(result.sample.ok, true);
  assert.equal(result.sample.message, '');
  assert.deepEqual(result.sample.topics, ['Thema A', 'Thema B']);
  assert.deepEqual(result.sample.competenceCounts, [4, 3]);
  assert.equal(result.sample.unicodeCompetence, 'Kompetenz A2 (∈, =, ⊂, ∩, ∪, ∖)');
  assert.equal(result.sample.firstOfSecondTopic, 'Kompetenz B1');
  assert.equal(result.sample.uniqueTopicIds, true);
  assert.equal(result.sample.uniqueCompetenceIds, true);

  assert.equal(result.crlfAndIndent.ok, true);
  assert.deepEqual(result.crlfAndIndent.topics, ['Thema']);
  assert.deepEqual(result.crlfAndIndent.competencies, ['Kompetenz']);

  assert.equal(result.strayLine.ok, true);
  assert.deepEqual(result.strayLine.topics, ['Thema']);

  assert.equal(result.competenceWithoutTopic.ok, true);
  assert.equal(result.competenceWithoutTopic.message, '');
  assert.equal(result.competenceWithoutTopic.items.length, 1);
  assert.equal(result.competenceWithoutTopic.items[0].topic, '');
  assert.deepEqual(result.competenceWithoutTopic.items[0].competencies.map((item) => item.text), ['Kompetenz ohne Thema', 'Weitere Kompetenz']);
  assert.ok(result.competenceWithoutTopic.items[0].id);
  assert.equal(new Set(result.competenceWithoutTopic.items[0].competencies.map((item) => item.id)).size, 2);
  assert.equal(result.mixedTopics.ok, true);
  assert.deepEqual(result.mixedTopics.topics, ['', 'Thema']);
  assert.deepEqual(result.mixedTopics.competencies, [['Freie Kompetenz'], ['Zugeordnete Kompetenz']]);

  assert.equal(result.trailingEmptyTopic.ok, false);
  assert.match(result.trailingEmptyTopic.message, /Thema ohne Kompetenz/);

  assert.equal(result.emptyTopicBetween.ok, false);
  assert.match(result.emptyTopicBetween.message, /Thema ohne Kompetenz/);

  for (const entry of result.blankInputs) {
    assert.equal(entry.ok, false);
    assert.match(entry.message, /keine gültigen Kompetenzen/);
  }
});

test('ein Ausrufezeichen am Zeilenanfang schließt Themen und Kompetenzen vom Import aus', { timeout: 60000 }, async (t) => {
  const evaluate = await openDomBrowser(t);
  const result = await evaluate(async () => {
    const { parseCompetenceExpectationsTextBlock } = await import('/src/modules/grades/app.js?dom-test');

    const describe = (value) => ({
      ok: value.ok,
      message: value.message,
      topics: value.items.map((item) => item.topic),
      competencies: value.items.map((item) => item.competencies.map((entry) => entry.text)),
    });

    return {
      skippedLeadingTopic: describe(parseCompetenceExpectationsTextBlock([
        '!- Thema A',
        '-- Kompetenz A1',
        '-- Kompetenz A2 (∈, =, ⊂, ∩, ∪, ∖)',
        '',
        '- Thema B',
        '-- Kompetenz B1',
      ].join('\n'))),
      skippedTopicBetween: describe(parseCompetenceExpectationsTextBlock([
        '- Thema C',
        '-- Kompetenz C1',
        '!- Thema A',
        '-- Kompetenz A2',
        '- Thema D',
        '-- Kompetenz D1',
      ].join('\n'))),
      skippedTrailingTopic: describe(parseCompetenceExpectationsTextBlock([
        '- Thema C',
        '-- Kompetenz C1',
        '!- Thema A',
        '-- Kompetenz A2',
      ].join('\n'))),
      skippedCompetence: describe(parseCompetenceExpectationsTextBlock([
        '- Thema A',
        '-- Kompetenz A1',
        '!-- Kompetenz A2',
        '-- Kompetenz A4',
      ].join('\n'))),
      allCompetenciesSkipped: describe(parseCompetenceExpectationsTextBlock([
        '- Thema A',
        '!-- Kompetenz A1',
        '!-- Kompetenz A2',
      ].join('\n'))),
      onlySkippedTopics: describe(parseCompetenceExpectationsTextBlock([
        '!- Thema A',
        '-- Kompetenz A1',
        '!- Thema B',
        '-- Kompetenz B1',
      ].join('\n'))),
      spacedAndIndented: describe(parseCompetenceExpectationsTextBlock([
        '   ! - Thema A',
        '-- Kompetenz A1',
        '- Thema B',
        '   !--   Kompetenz B1',
        '-- Kompetenz B3',
      ].join('\n'))),
      strayBangLine: describe(parseCompetenceExpectationsTextBlock([
        '!Hinweis zur Datei',
        '- Thema A',
        '-- Kompetenz A1',
      ].join('\n'))),
    };
  });

  assert.equal(result.skippedLeadingTopic.ok, true);
  assert.deepEqual(result.skippedLeadingTopic.topics, ['Thema B']);
  assert.deepEqual(result.skippedLeadingTopic.competencies, [['Kompetenz B1']]);

  assert.equal(result.skippedTopicBetween.ok, true);
  assert.deepEqual(result.skippedTopicBetween.topics, ['Thema C', 'Thema D']);
  assert.deepEqual(result.skippedTopicBetween.competencies, [['Kompetenz C1'], ['Kompetenz D1']]);

  assert.equal(result.skippedTrailingTopic.ok, true);
  assert.deepEqual(result.skippedTrailingTopic.topics, ['Thema C']);
  assert.deepEqual(result.skippedTrailingTopic.competencies, [['Kompetenz C1']]);

  assert.equal(result.skippedCompetence.ok, true);
  assert.deepEqual(result.skippedCompetence.topics, ['Thema A']);
  assert.deepEqual(result.skippedCompetence.competencies, [['Kompetenz A1', 'Kompetenz A4']]);

  assert.equal(result.allCompetenciesSkipped.ok, false);
  assert.match(result.allCompetenciesSkipped.message, /Thema ohne Kompetenz/);

  assert.equal(result.onlySkippedTopics.ok, false);
  assert.match(result.onlySkippedTopics.message, /keine gültigen Kompetenzen/);

  assert.equal(result.spacedAndIndented.ok, true);
  assert.deepEqual(result.spacedAndIndented.topics, ['Thema B']);
  assert.deepEqual(result.spacedAndIndented.competencies, [['Kompetenz B3']]);

  assert.equal(result.strayBangLine.ok, true);
  assert.deepEqual(result.strayBangLine.topics, ['Thema A']);
  assert.deepEqual(result.strayBangLine.competencies, [['Kompetenz A1']]);
});
