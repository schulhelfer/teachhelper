import assert from 'node:assert/strict';
import test from 'node:test';
import {
  HELP_ARTICLES,
  collectHighlightTerms,
  findHighlightRanges,
  normalizeHelpSearch,
  normalizeHelpSearchWithMap,
  resolveRelatedArticles,
  resolveHelpSearchTerms,
  searchHelpArticles,
} from '../src/app/help-center.js';
import {
  HELP_PREVIEW_CONFIGS,
  getHelpPreviewConfig,
  readHelpPreviewRequest,
} from '../src/app/help-preview.js';

const expectedModules = new Set([
  'allgemein',
  'grades',
  'planning',
  'seatplan',
  'name-learning',
  'groups',
  'random-picker',
  'duplicate-check',
  'work-phase',
  'qr',
]);

test('der Hilfekatalog deckt alle Module mit ausführlichen Artikeln ab', () => {
  const representedModules = new Set(HELP_ARTICLES.map((article) => article.module));
  assert.ok(HELP_ARTICLES.length >= 57);
  assert.deepEqual(representedModules, expectedModules);
  HELP_ARTICLES.forEach((article) => {
    assert.ok(article.id);
    assert.ok(article.title);
    assert.ok(article.summary);
    assert.ok(article.keywords.length >= 2);
    assert.ok(article.tags.length >= 3);
    assert.ok(article.sections.length >= 3);
    assert.ok(article.steps.length >= 3);
    const preview = getHelpPreviewConfig(article.id);
    assert.ok(preview, `${article.id} braucht eine echte PWA-Vorschau`);
    assert.equal(preview.frames.length, 3);
    preview.frames.forEach((frame) => assert.ok(frame.stepTitle && frame.label));
    assert.ok(article.relatedArticleIds.length <= 3);
    assert.ok(!article.relatedArticleIds.includes(article.id));
    article.relatedArticleIds.forEach((relatedId) => {
      assert.ok(HELP_ARTICLES.some((candidate) => candidate.id === relatedId));
    });
    article.sections.forEach((section) => assert.ok(section.title && section.text));
  });
});

test('unsichtbare Themen-Tags verbessern Suche und ergänzen passende Verknüpfungen', () => {
  assert.ok(searchHelpArticles('linksicherheit').some((article) => article.id === 'qr-result-safety'));
  assert.ok(searchHelpArticles('erwartungshorizont').some((article) => article.id === 'grades-scales-expectations'));
  const article = HELP_ARTICLES.find((candidate) => candidate.id === 'data-backup');
  const related = resolveRelatedArticles(article);
  assert.ok(related.length <= 3);
  assert.deepEqual(related.slice(0, 2).map((candidate) => candidate.id), ['grades-protection', 'settings-theme']);
});

test('jede PWA-Vorschau ist artikelgenau und der URL-Modus akzeptiert nur konfigurierte Artikel', () => {
  assert.equal(Object.keys(HELP_PREVIEW_CONFIGS).length, HELP_ARTICLES.length);
  assert.equal(readHelpPreviewRequest({ search: '?help-preview=work-phase-presentation' })?.config.tab, 'work-phase');
  assert.equal(readHelpPreviewRequest({ search: '?help-preview=unbekannt' }), null);
});

test('das Praxis-Handbuch enthält Treffer für zentrale Abläufe aller Module', () => {
  const expectedMatches = {
    datenbankdatei: 'database-setup',
    gewichtung: 'grades-structure',
    archivieren: 'planning-archive',
    raster: 'seatplan-room',
    portraets: 'name-learning-photos',
    namensliste: 'groups-import',
    pickerstand: 'picker-storage',
    bildaehnlichkeit: 'duplicate-rules',
    warnsignal: 'work-phase-monitor',
    zwischenablage: 'qr-image-scan',
  };
  Object.entries(expectedMatches).forEach(([query, articleId]) => {
    assert.ok(searchHelpArticles(query).some((article) => article.id === articleId), `${query} findet ${articleId}`);
  });
});

test('die Hilfesuche normalisiert Großschreibung und deutsche Sonderzeichen', () => {
  assert.equal(normalizeHelpSearch('  GRÖẞE & Ähnlich  '), 'grosse ahnlich');
  assert.ok(searchHelpArticles('SITZPLÄNE').some((article) => article.id === 'seatplan-create'));
  assert.ok(searchHelpArticles('aehnlich').some((article) => article.id === 'duplicate-check'));
});

test('die Hilfesuche durchsucht Schlüsselwörter und Volltext mehrwortig', () => {
  assert.ok(searchHelpArticles('passwort schutz').some((article) => article.id === 'grades-protection'));
  assert.ok(searchHelpArticles('mikrofon absprache').some((article) => article.id === 'work-phase'));
  assert.deepEqual(searchHelpArticles('nicht vorhandenes thema'), []);
});

test('die Hilfesuche berücksichtigt gepflegte Synonyme und kleine eindeutige Tippfehler', () => {
  assert.ok(searchHelpArticles('backup').some((article) => article.id === 'data-backup'));
  assert.ok(searchHelpArticles('sitzordnung').some((article) => article.id === 'seatplan-create'));
  assert.ok(searchHelpArticles('sitzordnug').some((article) => article.id === 'seatplan-suggestions'));
  assert.equal(resolveHelpSearchTerms('xylophon')[0].kind, 'unknown');
});

test('die Normalisierung mit Indexkarte bleibt deckungsgleich zur Suchnormalisierung', () => {
  const samples = HELP_ARTICLES.flatMap((article) => [
    article.title,
    article.summary,
    ...article.sections.flatMap((section) => [section.title, section.text]),
    ...article.steps,
  ]);
  samples.forEach((text) => {
    const { normalized, map } = normalizeHelpSearchWithMap(text);
    assert.equal(normalized, normalizeHelpSearch(text));
    assert.equal(map.length, normalized.length + 1);
  });
});

test('die Trefferhervorhebung findet Begriffe trotz Umlauten und Eszett', () => {
  const umlautText = 'Sitzpläne im Raum';
  const [umlautRange, ...umlautRest] = findHighlightRanges(umlautText, ['sitzplan']);
  assert.deepEqual(umlautRest, []);
  assert.equal(umlautText.slice(umlautRange.start, umlautRange.end), 'Sitzplän');

  const eszettText = 'Größe der Gruppe';
  const [eszettRange] = findHighlightRanges(eszettText, ['grosse']);
  assert.equal(eszettText.slice(eszettRange.start, eszettRange.end), 'Größe');
});

test('die Trefferhervorhebung markiert nur Wortanfänge und führt Überlappungen zusammen', () => {
  assert.deepEqual(findHighlightRanges('Sortierung', ['ort']), []);
  const text = 'Sitzplan anlegen';
  const merged = findHighlightRanges(text, ['sitzplan', 'sitz']);
  assert.equal(merged.length, 1);
  assert.equal(text.slice(merged[0].start, merged[0].end), 'Sitzplan');
  assert.deepEqual(findHighlightRanges('Beliebiger Text', []), []);
});

test('die Trefferhervorhebung verwendet nur die tatsächlich eingegebenen Suchbegriffe', () => {
  assert.deepEqual(collectHighlightTerms('backup'), ['backup']);
  assert.deepEqual(collectHighlightTerms('sitzordnug'), ['sitzordnug']);
  assert.deepEqual(collectHighlightTerms('prüfung Prüfung'), ['prufung']);
  assert.deepEqual(collectHighlightTerms('xylophon'), ['xylophon']);
  assert.deepEqual(collectHighlightTerms(''), []);
});
