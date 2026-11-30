const js = require('@eslint/js');
const html = require('eslint-plugin-html');
const globals = require('globals');

// The pages and shared.js are classic scripts that share one global scope: top-level
// functions are called from onclick attributes and from other pages' scripts, so only
// unused locals are errors there.
const pageRules = {
  'no-unused-vars': ['error', { vars: 'local' }],
  // Empty catches are deliberate: each fetch falls through to the next CORS proxy or a fallback.
  'no-empty': ['error', { allowEmptyCatch: true }],
};

module.exports = [
  {
    // tests/fixtures/recorded/ holds third-party responses served to the tests, not our code.
    ignores: ['node_modules/', 'playwright-results/', 'test-artifacts/', 'test-results/', 'playwright-report/', 'logs/', '.claude/', 'tests/fixtures/recorded/'],
  },
  js.configs.recommended,
  {
    files: ['**/*.html'],
    plugins: { html },
    languageOptions: {
      sourceType: 'script',
      globals: {
        ...globals.browser,
        CORS_PROXIES: 'readonly', // defined in shared.js
        Chart: 'readonly', // Chart.js from the CDN script tag in testing.html
      },
    },
    rules: pageRules,
  },
  {
    files: ['shared.js'],
    languageOptions: {
      sourceType: 'script',
      globals: globals.browser,
    },
    rules: pageRules,
  },
  {
    files: ['eslint.config.js', 'playwright.config.js', 'scripts/**/*.js'],
    languageOptions: {
      sourceType: 'commonjs',
      globals: globals.node,
    },
  },
  {
    files: ['tests/**/*.js'],
    languageOptions: {
      sourceType: 'commonjs',
      // Callbacks passed to page.evaluate and page.waitForFunction run in the browser.
      globals: { ...globals.node, ...globals.browser },
    },
  },
];
