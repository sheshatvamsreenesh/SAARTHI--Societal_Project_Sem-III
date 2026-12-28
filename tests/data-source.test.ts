import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { DEMO_BRANCH, DEMO_SUPABASE, resolveDataSource } from '../src/lib/config/data-source';
import { readSupabasePublicConfig } from '../src/lib/config/supabase-env';

describe('data source', () => {
  it('only the open house branch uses the demo project', () => {
    assert.equal(resolveDataSource(DEMO_BRANCH, true), 'demo');
    assert.equal(resolveDataSource('main', true), 'environment');
    assert.equal(resolveDataSource(undefined, false), 'environment');
  });
  it('a hosted build without a branch name stops', () => {
    assert.throws(() => resolveDataSource(undefined, true));
    assert.throws(() => resolveDataSource(' ', true));
  });
  it('the demo choice wins over environment variables', () => {
    const saved = { ...process.env };
    process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://other.example';
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = 'other';
    process.env.SAARTHI_DATA_SOURCE = 'demo';
    assert.deepEqual(readSupabasePublicConfig(), DEMO_SUPABASE);
    process.env.SAARTHI_DATA_SOURCE = 'environment';
    assert.equal(readSupabasePublicConfig()?.url, 'https://other.example');
    process.env = saved;
  });
});
