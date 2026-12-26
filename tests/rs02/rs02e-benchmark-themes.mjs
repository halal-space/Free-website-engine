#!/usr/bin/env node
/**
 * RS-02E Row 10 Benchmark — Storefront SSR Theme Comparison (12 vs 24 vs 36)
 *
 * Usage:
 *   RS02_STOREFRONT_URL=http://127.0.0.1:3200 \
 *   node tests/rs02/rs02e-benchmark-themes.mjs [--runs 5] [--sizes 12,24,36]
 *
 * Measures repeated SSR HTML fetch timings and transferred bytes for both
 * Modern-care and Gadjet-store on the same profile. Never fabricates data.
 */

const args = process.argv.slice(2);
const getArg = (flag, fallback) => {
  const idx = args.indexOf(flag);
  return idx >= 0 && args[idx + 1] ? args[idx + 1] : fallback;
};

const storefrontUrl = process.env.RS02_STOREFRONT_URL?.replace(/\/$/, '');
const runs = Number(getArg('--runs', '5'));
const sizes = getArg('--sizes', '12,24,36')
  .split(',')
  .map((s) => Number(s.trim()))
  .filter((n) => Number.isInteger(n) && n > 0 && n <= 60);
const themes = ['modern-care', 'gadjet-store'];

if (!storefrontUrl) {
  console.error(
    'BLOCKED: Set RS02_STOREFRONT_URL to run Row 10 live theme SSR measurements.',
  );
  process.exit(2);
}

const median = (values) => {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0
    ? Number(((sorted[mid - 1] + sorted[mid]) / 2).toFixed(2))
    : Number(sorted[mid].toFixed(2));
};

const results = [];
for (const theme of themes) {
  for (const size of sizes) {
    const samples = [];
    for (let run = 1; run <= runs; run += 1) {
      const url = `${storefrontUrl}/shop?template=${encodeURIComponent(theme)}&limit=${size}`;
      const t0 = performance.now();
      const res = await fetch(url, { headers: { 'Cache-Control': 'no-cache' } });
      const html = await res.text();
      const elapsedMs = Number((performance.now() - t0).toFixed(2));
      samples.push({
        run,
        status: res.status,
        elapsedMs,
        bytes: Buffer.byteLength(html, 'utf8'),
      });
    }
    results.push({
      theme,
      batchSize: size,
      medianMs: median(samples.map((s) => s.elapsedMs)),
      medianBytes: median(samples.map((s) => s.bytes)),
      samples,
    });
  }
}

console.log(
  JSON.stringify(
    {
      benchmark: 'RS-02E-Row-10-Storefront-Themes',
      recordedAt: new Date().toISOString(),
      storefrontUrl,
      runs,
      sizes,
      results,
    },
    null,
    2,
  ),
);
