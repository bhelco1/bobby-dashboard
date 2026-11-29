// @ts-check
const { test, expect } = require('./support/offline');
const path = require('path');
const fs = require('fs');

const recorded = file => fs.readFileSync(path.join(__dirname, 'fixtures', 'recorded', file), 'utf8');

test.describe('Recorded responses (tests/support/offline.js)', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/contact.html');
  });

  test('a recorded API answers with its recorded response, directly and through a CORS proxy', async ({ page }) => {
    const url = 'https://api.dictionaryapi.dev/api/v2/entries/en/ephemeral';
    const [direct, proxied] = await page.evaluate(async u => Promise.all([
      fetch(u).then(r => r.text()),
      fetch('https://api.allorigins.win/raw?url=' + encodeURIComponent(u)).then(r => r.text()),
    ]), url);
    expect(direct).toBe(recorded('dictionaryapi-ephemeral.json'));
    expect(proxied).toBe(direct);
  });

  test('an unrecorded external request is aborted and reported', async ({ page, blockedRequests }) => {
    const url = 'https://example.com/not-recorded';
    const outcome = await page.evaluate(u => fetch(u).then(() => 'reached', () => 'aborted'), url);
    expect(outcome).toBe('aborted');
    expect(blockedRequests).toEqual([url]);
    blockedRequests.length = 0;
  });
});
