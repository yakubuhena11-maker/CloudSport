import test from 'node:test';
import assert from 'node:assert/strict';
import { getUpcomingFixtures } from '../src/services/dataProvider.js';

test('fixture provider normalizes API-Football fixture data', async () => {
  const originalFetch = global.fetch;
  global.fetch = async () => ({
    ok: true,
    status: 200,
    statusText: 'OK',
    json: async () => ({
      response: [{
        fixture: {
          id: 123,
          date: '2026-12-27T15:00:00Z',
          status: { short: 'NS' },
          venue: { name: 'Example Stadium' },
        },
        league: { name: 'Premier League' },
        teams: {
          home: { id: 10, name: 'Home FC' },
          away: { id: 20, name: 'Away FC' },
        },
        goals: { home: null, away: null },
      }],
    }),
  });

  try {
    const fixtures = await getUpcomingFixtures({ limit: 1 });
    assert.equal(fixtures.length, 1);
    assert.equal(fixtures[0].fixtureId, 123);
    assert.equal(fixtures[0].homeTeam.name, 'Home FC');
    assert.equal(fixtures[0].awayTeam.name, 'Away FC');
  } finally {
    global.fetch = originalFetch;
  }
});
