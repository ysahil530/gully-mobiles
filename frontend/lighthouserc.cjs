// Local production preview only. Filesystem upload keeps raw evidence private.
module.exports = {
  ci: {
    collect: {
      startServerCommand: 'node node_modules/vite/bin/vite.js preview --host 127.0.0.1 --port 4173 --strictPort',
      startServerReadyPattern: 'Local:',
      url: [
        'http://127.0.0.1:4173/',
        'http://127.0.0.1:4173/shop?category=phones',
        'http://127.0.0.1:4173/product/aarvya-roshni',
        'http://127.0.0.1:4173/search?q=nazar',
      ],
      numberOfRuns: 3,
      settings: {
        onlyCategories: ['performance', 'accessibility', 'best-practices'],
        formFactor: 'mobile',
        screenEmulation: { mobile: true, width: 360, height: 900, deviceScaleFactor: 1, disabled: false },
        chromeFlags: '--headless=new --disable-gpu',
      },
    },
    assert: {
      assertions: {
        'categories:performance': ['error', { minScore: 0.9, aggregationMethod: 'median' }],
        'categories:accessibility': ['error', { minScore: 1, aggregationMethod: 'pessimistic' }],
        'categories:best-practices': ['error', { minScore: 1, aggregationMethod: 'pessimistic' }],
        'largest-contentful-paint': ['error', { maxNumericValue: 2499, aggregationMethod: 'median' }],
        'cumulative-layout-shift': ['error', { maxNumericValue: 0.0499, aggregationMethod: 'pessimistic' }],
        'total-blocking-time': ['error', { maxNumericValue: 199, aggregationMethod: 'median' }],
      },
    },
    upload: { target: 'filesystem', outputDir: process.env.LHCI_OUTPUT_DIR ?? '../docs/reports/lighthouse-ci-phase-6' },
  },
};
