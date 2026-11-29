// Every test uses this `test`. Requests to the local server go through as normal. Requests to
// a recorded external service get the recorded response (tests/fixtures/recorded/), also when
// the page wraps them in one of its CORS proxies. Any other external request is aborted, and
// the test fails unless it is listed in NOT_DATA below, so no test depends on the network.
const fs = require('fs');
const path = require('path');
const base = require('@playwright/test');
const { RECORDINGS } = require('./recordings');

const RECORDED_DIR = path.join(__dirname, '..', 'fixtures', 'recorded');
const PROXY_HOSTS = { 'api.allorigins.win': 'url', 'corsproxy.io': null };

// Aborted without failing the test: embeds that no test reads.
const NOT_DATA = [
  u => u.host === 'calendar.google.com' && u.pathname === '/calendar/embed',
];

function isLocal(u) {
  return u.hostname === 'localhost' || u.hostname === '127.0.0.1';
}

function unwrapProxy(u) {
  if (!(u.host in PROXY_HOSTS)) return u;
  const param = PROXY_HOSTS[u.host];
  const target = param ? u.searchParams.get(param) : decodeURIComponent(u.search.slice(1));
  try { return new URL(target); } catch { return u; }
}

const test = base.test.extend({
  blockedRequests: [async ({ context }, use) => {
    const blocked = [];
    await context.route(url => !isLocal(url), async route => {
      const u = unwrapProxy(new URL(route.request().url()));
      const rec = RECORDINGS.find(r => r.matches(u));
      if (rec) {
        return route.fulfill({
          status: 200,
          contentType: rec.contentType,
          headers: { 'access-control-allow-origin': '*' },
          body: fs.readFileSync(path.join(RECORDED_DIR, rec.file)),
        });
      }
      if (!NOT_DATA.some(m => m(u))) blocked.push(route.request().url());
      return route.abort('internetdisconnected');
    });
    await use(blocked);
    base.expect(blocked, 'external requests with no recorded response').toEqual([]);
  }, { auto: true }],
});

module.exports = { test, expect: base.expect };
