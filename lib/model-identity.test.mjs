import assert from 'node:assert/strict';
import { testModel } from "./test-fixtures.ts";
import test from 'node:test';
import { mergeModelsDev, parseModelsDev } from './models-dev.ts';
import { getCanonicalCreatorSlug, getCreatorDisplayName } from './provider-map.ts';
import { mergeIdentityMetadata, mergeRevealedStealthModels, resolveModelSlug, restoreStealthIdentity } from './model-identity.ts';
import { buildHomeCatalogData } from './home-catalog.ts';
import { matchesSearch } from './model-grid-logic.ts';

/** @param {string} id */
function model(id, name = 'GLM 5.3 Flash') {
  return parseModelsDev({ [id]: { id, name } })[0];
}
const history = { id: 'stealth/ox-alpha', name: 'Ox Alpha', sourceUrl: 'https://openrouter.ai/stealth/ox-alpha', listedAt: '2026-08-20', firstSeenAt: '2026-08-22T10:00:00.000Z', revealedAs: 'z-ai/glm-5.3-flash' };

test('SpaceXSI aliases merge cached Models.dev Grok into AA while keeping reasoning configurations', () => {
  for (const alias of ['xai', 'x-ai', 'SpaceX', 'SpaceXAI', 'space-xai', 'SpaceXSI', 'space-xsi']) {
    assert.equal(getCanonicalCreatorSlug(alias), 'xai');
    assert.equal(getCreatorDisplayName(alias, 'xai'), 'SpaceXSI');
  }
  const extra = model('xai/grok-4.7', 'Grok 4.7');
  const aa = testModel({ ...extra, id: 'aa:grok', slug: 'grok-4-7', name: 'Grok 4.7 (xhigh)', models_dev_id: undefined,
    model_creator: { id: 'aa:xai', name: 'SpaceXSI', slug: 'spacexsi' },
    evaluations: { artificial_analysis_intelligence_index: 46.4 }, pricing: { price_1m_input_tokens: 1 }, context_window_tokens: 500000 });
  const high = { ...aa, id: 'aa:high', slug: 'grok-4-7-high', name: 'Grok 4.7 (high)' };
  const merged = mergeModelsDev([high, aa], [extra]);
  assert.equal(merged.length, 2);
  assert.equal(merged[1].models_dev_id, extra.models_dev_id);
  assert.equal(merged[1].evaluations.artificial_analysis_intelligence_index, 46.4);
  assert.equal(merged[1].pricing.price_1m_input_tokens, 1);
  assert.equal(resolveModelSlug(merged, extra.slug), aa.slug);
  assert.equal(mergeModelsDev(merged, [extra]).length, 2);
});

test('a revealed stealth identity merges by source ID, preserves AA values and survives search projections', () => {
  const target = testModel({ ...model('zhipuai/glm-5.3-flash'), id: 'aa:glm', slug: 'glm-5-3-flash', evaluations: { artificial_analysis_intelligence_index: 41.8 }, pricing: { price_1m_input_tokens: 0.15 } });
  const preview = testModel({ ...model('stealth/ox-alpha', 'Ox Alpha'), id: 'openrouter:stealth/ox-alpha', slug: 'ox-alpha', is_stealth: true, stealth_history: [history], pricing: { price_1m_input_tokens: 0 }, evaluations: { artificial_analysis_intelligence_index: 99 } });
  const [merged] = mergeRevealedStealthModels([target, preview]);
  assert.equal(merged.id, target.id);
  assert.equal(merged.pricing.price_1m_input_tokens, 0.15);
  assert.equal(merged.evaluations.artificial_analysis_intelligence_index, 41.8);
  assert.ok(merged.stealth_history != null);
  assert.equal(merged.stealth_history[0].firstSeenAt, history.firstSeenAt);
  assert.equal(resolveModelSlug([merged], 'ox-alpha'), target.slug);
  const [home] = buildHomeCatalogData([merged]).models;
  for (const query of ['Ox Alpha', 'stealth/ox-alpha', 'ox-alpha', 'GLM-5.3-Flash']) assert.equal(matchesSearch(home, query), true, query);
  assert.deepEqual(home.stealth_history, [history]);
  assert.equal(mergeRevealedStealthModels([merged, preview]).length, 1);
  const flashx = { ...target, models_dev_id: 'zhipuai/glm-5.3-flashx' };
  assert.equal(mergeRevealedStealthModels([flashx, preview]).length, 2);
});

test('unrevealed and missing-target previews remain visible without fabricated discovery dates', () => {
  const old = { ...model('stealth/new-preview', 'New Preview'), id: 'openrouter:stealth/new-preview', release_date: '2026-09-01' };
  const restored = restoreStealthIdentity(old);
  assert.equal(restored.is_stealth, true);
  assert.ok(restored.stealth_history != null);
  assert.equal(restored.stealth_history[0].listedAt, '2026-09-01');
  assert.equal(restored.stealth_history[0].firstSeenAt, null);
  assert.equal(mergeRevealedStealthModels([restored]).length, 1);
});

test('history merges keep earliest observation and former aliases across refreshes', () => {
  const m = model('zhipuai/glm-5.3-flash');
  const prior = { ...m, stealth_history: [history], alias_slugs: ['ox-alpha'], search_aliases: ['Ox Alpha'] };
  const fresh = { ...m, stealth_history: [{ ...history, firstSeenAt: '2026-09-21T10:00:00.000Z' }] };
  const merged = mergeIdentityMetadata(fresh, prior);
  assert.ok(merged.stealth_history != null);
  assert.equal(merged.stealth_history.length, 1);
  assert.equal(merged.stealth_history[0].firstSeenAt, history.firstSeenAt);
  assert.deepEqual(merged.alias_slugs, ['ox-alpha']);
  assert.equal(matchesSearch(merged, 'ox-alpha'), true);
  const renamedBack = mergeIdentityMetadata({ ...fresh, slug: 'ox-alpha' }, merged);
  assert.ok(renamedBack.alias_slugs != null);
  assert.equal(renamedBack.alias_slugs.includes('ox-alpha'), false, 'a canonical URL must never redirect to itself');
});

test('model slugs resolve in another case only when one model matches', () => {
  const models = [{ slug: 'QwQ-32B-Preview' }, { slug: 'gpt-6-astra' }, { slug: 'Twin' }, { slug: 'twin' }];
  assert.equal(resolveModelSlug(models, 'qwq-32b-preview'), 'QwQ-32B-Preview');
  assert.equal(resolveModelSlug(models, 'GPT-6-Astra'), 'gpt-6-astra');
  assert.equal(resolveModelSlug(models, 'TWIN'), 'TWIN', 'an ambiguous spelling is left unresolved');
  assert.equal(resolveModelSlug(models, 'missing'), 'missing');
});

test('an alias resolves to the first model listing it, and each catalogue is read on its own', () => {
  const first = [{ slug: 'a', alias_slugs: ['old'] }, { slug: 'b', alias_slugs: ['old'] }];
  assert.equal(resolveModelSlug(first, 'old'), 'a');
  assert.equal(resolveModelSlug(first, 'old'), 'a', 'a second lookup reads the same catalogue');
  assert.equal(resolveModelSlug([{ slug: 'c', alias_slugs: ['old'] }], 'old'), 'c');
  assert.equal(resolveModelSlug([{ slug: 'old' }, ...first], 'old'), 'old', 'a slug wins over an alias');
});

test("recognises the rows a scraper built from a page that was not a model's", async () => {
  const { isPlaceholderModel } = await import("./model-identity.ts");
  assert.equal(isPlaceholderModel({ id: "gpt-3-5-turbo", slug: "gpt-3-5-turbo", name: "Model Name" }), true);
  assert.equal(isPlaceholderModel({ id: "releases", slug: "releases", name: "Models" }), true);
  // A model the API lists keeps its row whatever its name; so does a scraped one with a real name.
  assert.equal(isPlaceholderModel({ id: "6f1c2c0e-uuid", slug: "model-name", name: "Model Name" }), false);
  assert.equal(isPlaceholderModel({ id: "step-5", slug: "step-5", name: "Step 5" }), false);
});
