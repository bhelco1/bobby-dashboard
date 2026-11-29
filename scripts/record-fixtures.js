#!/usr/bin/env node
// Records one real response from each external service the pages call, into
// tests/fixtures/recorded/. The tests serve these instead of the live APIs.
// Usage: node scripts/record-fixtures.js [file ...]   (no args: record all)
// A failed fetch leaves that file as it was and makes the script exit non-zero.
const fs = require('fs');
const path = require('path');
const { RECORDINGS } = require('../tests/support/recordings');

const OUT = path.join(__dirname, '..', 'tests', 'fixtures', 'recorded');

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const only = process.argv.slice(2);
  let failed = 0;
  for (const r of RECORDINGS.filter(r => !only.length || only.includes(r.file))) {
    try {
      const res = await fetch(r.recordFrom, { headers: { 'User-Agent': 'Mozilla/5.0' } });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const body = await res.text();
      fs.writeFileSync(path.join(OUT, r.file), body);
      console.log(`${r.file}  ${body.length} bytes  <- ${r.recordFrom}`);
    } catch (e) {
      failed++;
      console.error(`FAILED ${r.file}  <- ${r.recordFrom}: ${e.message}`);
    }
  }
  if (failed) process.exit(1);
})();
