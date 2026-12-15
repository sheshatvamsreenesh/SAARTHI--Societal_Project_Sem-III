import test from 'node:test';
import assert from 'node:assert/strict';
import { buildOpportunityOptions } from '../src/lib/opportunities/options';
import { SAMPLE_OPPORTUNITIES } from '../src/data/demoData';
import type { Opportunity } from '../src/types/saarthi';

const live = { ...SAMPLE_OPPORTUNITIES[0], id: 'jooble-1111', title: 'Frontend Developer Intern (React)', source: 'jooble' } as Opportunity;

test('live listing stays selected after navigating to Resume & Analysis before its check is stored', () => {
  // Arrived from Opportunities with ?opp=jooble-1111: the server resolved the listing.
  const arrived = buildOpportunityOptions([live, live], SAMPLE_OPPORTUNITIES, []);
  assert.equal(arrived[0].id, 'jooble-1111');

  // Sidebar navigation to /dashboard/resume/ (no ?opp) before the eligibility row exists:
  // initialOpportunity is now null, the account has no row for the listing yet.
  const afterNav = buildOpportunityOptions([null, live], SAMPLE_OPPORTUNITIES, []);
  const selected = afterNav.find((o) => o.id === 'jooble-1111') ?? afterNav[0];
  assert.equal(selected.id, 'jooble-1111', 'must not fall back to a sample listing');
  assert.equal(selected.source, 'jooble');
  assert.equal(afterNav[0].id, 'jooble-1111', 'fallback position also keeps the live listing');
});

test('options keep samples and stored listings without duplicates', () => {
  const stored = { ...live, id: 'jooble-2222' } as Opportunity;
  const opts = buildOpportunityOptions([null, null], SAMPLE_OPPORTUNITIES, [stored, stored, live]);
  assert.equal(opts[0].id, SAMPLE_OPPORTUNITIES[0].id);
  assert.equal(opts.filter((o) => o.id === 'jooble-2222').length, 1);
  assert.equal(opts.length, SAMPLE_OPPORTUNITIES.length + 2);
  assert.ok(opts.filter((o) => o.id.startsWith('opp-')).every((o) => o.source === 'sample'));
});
