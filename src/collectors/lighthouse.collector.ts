import * as chromeLauncher from 'chrome-launcher';
import { writeFileSync } from 'fs';
import type { AuditConfig, LighthouseResult, LighthouseAuditItem } from '../types/index.js';
import { findChrome, CHROME_ARGS } from '../utils/chrome.js';

// Lighthouse is ESM-only — dynamic import required in mixed environments
async function getLighthouse() {
  const lh = await import('lighthouse');
  return lh.default ?? lh;
}

// ─── Lighthouse Collector ─────────────────────────────────────────────────────

export async function collectLighthouse(
  url: string,
  config: AuditConfig,
  environment: 'mobile' | 'desktop',
  rawJsonPath?: string,   // if set, save full raw LHR JSON here
): Promise<LighthouseResult | null> {
  let chrome: chromeLauncher.LaunchedChrome | null = null;

  try {
    const chromePath = findChrome();
    const launchOpts: chromeLauncher.Options = {
      chromeFlags: ['--headless=new', ...CHROME_ARGS],
    };
    if (chromePath) launchOpts.chromePath = chromePath;
    chrome = await chromeLauncher.launch(launchOpts);

    const lighthouse = await getLighthouse();

    const lhConfig = buildLighthouseConfig(config, environment);
    const options  = {
      logLevel:   'error' as const,
      output:     'json' as const,
      port:       chrome.port,
      onlyCategories: config.lighthouse.onlyCategories,
    };

    const runnerResult = await lighthouse(url, options, lhConfig);
    if (!runnerResult?.lhr) return null;

    const lhr = runnerResult.lhr;

    // Save raw Lighthouse JSON if requested
    if (rawJsonPath) {
      try { writeFileSync(rawJsonPath, JSON.stringify(lhr, null, 2), 'utf-8'); } catch { /* non-fatal */ }
    }

    return {
      scores: {
        performance:   safeScore(lhr.categories.performance?.score),
        accessibility: safeScore(lhr.categories.accessibility?.score),
        bestPractices: safeScore(lhr.categories['best-practices']?.score),
        seo:           safeScore(lhr.categories.seo?.score),
        pwa:           safeScore(lhr.categories.pwa?.score),
      },
      metrics: {
        fcp:  lhr.audits['first-contentful-paint']?.numericValue ?? null,
        lcp:  lhr.audits['largest-contentful-paint']?.numericValue ?? null,
        tbt:  lhr.audits['total-blocking-time']?.numericValue ?? null,
        cls:  lhr.audits['cumulative-layout-shift']?.numericValue ?? null,
        si:   lhr.audits['speed-index']?.numericValue ?? null,
        tti:  lhr.audits['interactive']?.numericValue ?? null,
      },
      audits:            extractAudits(lhr.audits),
      runUrl:            lhr.finalDisplayedUrl ?? url,
      fetchTime:         lhr.fetchTime,
      lighthouseVersion: lhr.lighthouseVersion,
      userAgent:         lhr.environment.networkUserAgent,
      environment,
    };
  } catch (err) {
    console.error(`[Lighthouse] Error for ${environment}:`, err);
    return null;
  } finally {
    await chrome?.kill();
  }
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function safeScore(score: number | null | undefined): number | null {
  if (score == null) return null;
  return Math.round(score * 100);
}

function buildLighthouseConfig(config: AuditConfig, env: 'mobile' | 'desktop') {
  if (env === 'desktop') {
    return {
      extends: 'lighthouse:default',
      settings: {
        formFactor:      'desktop' as const,
        throttling:      {
          rttMs:                40,
          throughputKbps:       10_240,
          cpuSlowdownMultiplier: 1,
        },
        screenEmulation: {
          mobile:       false,
          width:        1350,
          height:       940,
          deviceScaleFactor: 1,
          disabled:     false,
        },
        emulatedUserAgent:
          'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 ' +
          '(KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36',
      },
    };
  }

  // Mobile (default)
  return {
    extends: 'lighthouse:default',
    settings: {
      formFactor: 'mobile' as const,
      throttling: {
        rttMs:                150,
        throughputKbps:       1_638.4,
        cpuSlowdownMultiplier: 4,
      },
      screenEmulation: {
        mobile:           true,
        width:            412,
        height:           823,
        deviceScaleFactor: 1.75,
        disabled:         false,
      },
    },
  };
}

/** Pick the most actionable failed/warning audits */
function extractAudits(rawAudits: Record<string, unknown>): Record<string, LighthouseAuditItem> {
  const result: Record<string, LighthouseAuditItem> = {};
  for (const [id, audit] of Object.entries(rawAudits)) {
    const a = audit as Record<string, unknown>;
    result[id] = {
      id,
      title:            String(a.title ?? ''),
      description:      String(a.description ?? ''),
      score:            a.score as number | null,
      scoreDisplayMode: String(a.scoreDisplayMode ?? ''),
      displayValue:     a.displayValue as string | undefined,
      numericValue:     a.numericValue as number | undefined,
      numericUnit:      a.numericUnit as string | undefined,
      details:          a.details as import('../types/index.js').LighthouseDetails | undefined,
    };
  }
  return result;
}
