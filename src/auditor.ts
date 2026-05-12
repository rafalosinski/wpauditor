import { join } from 'path';
import pLimit from 'p-limit';
import type { AuditConfig, AuditReport, UrlAuditResult } from './types/index.js';
import { collectLighthouse }  from './collectors/lighthouse.collector.js';
import { collectPageSpeed }   from './collectors/pagespeed.collector.js';
import { collectSecurity }    from './collectors/security.collector.js';
import { collectDom }         from './collectors/dom.collector.js';
import { collectWpscan }      from './collectors/wpscan.collector.js';
import { runRuleEngine }      from './engine/rule-engine.js';
import { buildReport }        from './report/report-builder.js';

export interface AuditProgress {
  step:    string;
  done:    number;
  total:   number;
  log?:    string[];
}

export type ProgressCallback = (progress: AuditProgress) => void;

export interface CollectorStatus {
  url?:    string;
  name:    string;
  ok:      boolean;
  detail?: string;
  error?:  string;
}

export interface AuditRunResult {
  report:   AuditReport;
  statuses: CollectorStatus[];
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

function normalizeUrl(raw: string): string {
  if (!raw.startsWith('http://') && !raw.startsWith('https://')) raw = `https://${raw}`;
  return raw.replace(/\/$/, '');
}

function urlLabel(url: string): string {
  try { return new URL(url).hostname.replace(/^www\./, ''); }
  catch { return url; }
}

function fmt(ms: number | null): string {
  if (ms == null) return '—';
  return ms >= 1000 ? `${(ms / 1000).toFixed(1)}s` : `${Math.round(ms)}ms`;
}

// ─── Orchestrator ─────────────────────────────────────────────────────────────

export async function runAudit(
  config:      AuditConfig,
  onProgress?: ProgressCallback,
): Promise<AuditRunResult> {
  const startTime = Date.now();
  const statuses: CollectorStatus[] = [];

  // ── Resolve URL list ──────────────────────────────────────────────────────
  const rawUrls: string[] =
    config.urls?.length
      ? config.urls
      : config.url
        ? [config.url]
        : [];

  if (rawUrls.length === 0) throw new Error('No URLs to audit — set urls[] in config or pass --url');

  const urls     = rawUrls.map(normalizeUrl);
  const multiUrl = urls.length > 1;

  // ── Progress accounting: 4 steps per URL (sec+dom parallel=1, lh-mob, lh-desk, psi) + 1 final ──
  const stepsPerUrl = 4;
  const totalSteps  = urls.length * stepsPerUrl + 1;
  let done = 0;

  const tick = (step: string) => {
    done++;
    onProgress?.({ step, done, total: totalSteps });
  };

  // ── Per-URL collection — with configurable concurrency ───────────────────
  const concurrency = Math.max(1, config.concurrency ?? 1);
  const limit = pLimit(concurrency);

  // Results stored by index so final order matches URL order regardless of concurrency
  const resultMap = new Map<number, UrlAuditResult>();

  await Promise.all(
    urls.map((url, i) =>
      limit(async () => {
        const label  = urlLabel(url);
        const prefix = multiUrl ? `[${i + 1}/${urls.length}] ${label}: ` : '';
        const errors: string[] = [];

    // ── Security + DOM in parallel ────────────────────────────────────────
    tick(`${prefix}Security headers, WordPress endpoints, SSL, DNS…`);

    const httpTimeout = config.http?.timeoutMs;
    const [securityResult, domResult] = await Promise.allSettled([
      collectSecurity(url, httpTimeout),
      config.categories.performance !== false
        ? collectDom(url, config.report.includeScreenshots)
        : Promise.resolve(null),
    ]);

    const security = securityResult.status === 'fulfilled' ? securityResult.value : null;
    const dom      = domResult.status      === 'fulfilled' ? domResult.value      : null;

    if (securityResult.status === 'rejected') {
      const msg = String((securityResult as PromiseRejectedResult).reason);
      errors.push(`Security collector: ${msg}`);
    }
    if (domResult.status === 'rejected') {
      const msg = String((domResult as PromiseRejectedResult).reason);
      errors.push(`DOM collector: ${msg}`);
    }

    statuses.push({
      url,
      name:   `${prefix}Security (HTTP headers, WP endpoints, SSL, DNS)`,
      ok:     securityResult.status === 'fulfilled' && security !== null,
      detail: security
        ? `${security.wordpress.isWordPress ? 'WordPress detected' : 'WordPress not detected'}, ${security.wordpress.detectedPlugins.length} plugins`
        : undefined,
      error:  securityResult.status === 'rejected'
        ? String((securityResult as PromiseRejectedResult).reason)
        : undefined,
    });

    statuses.push({
      url,
      name:   `${prefix}DOM analysis (Puppeteer — images, scripts, third-party)`,
      ok:     domResult.status === 'fulfilled' && dom !== null,
      detail: dom
        ? `${dom.images.total} images, ${dom.scripts.total} scripts, ${dom.thirdPartyRequests.length} third-party domains`
        : undefined,
      error:  domResult.status === 'rejected'
        ? String((domResult as PromiseRejectedResult).reason)
        : dom === null
          ? 'Collector returned null — ensure Chrome/Chromium is installed'
          : undefined,
    });

    // ── Lighthouse mobile ────────────────────────────────────────────────
    tick(`${prefix}Lighthouse (mobile)…`);
    let lhMobile = null;
    const runMobile   = config.lighthouse.mobile  !== false;
    const runDesktop  = config.lighthouse.desktop !== false;
    const saveRawJson = config.lighthouse.saveRawJson === true;
    const outputDir   = config.report.outputDir ?? './reports';
    const urlSlug     = urlLabel(url).replace(/[^a-z0-9]/gi, '-');

    if (config.categories.performance && runMobile) {
      try {
        const rawPath = saveRawJson
          ? join(outputDir, `lh-raw-${urlSlug}-mobile.json`)
          : undefined;
        lhMobile = await collectLighthouse(url, config, 'mobile', rawPath);
        statuses.push({
          url,
          name:   `${prefix}Lighthouse Mobile`,
          ok:     lhMobile !== null,
          detail: lhMobile ? `Performance: ${lhMobile.scores.performance}/100, LCP: ${fmt(lhMobile.metrics.lcp)}` : undefined,
        });
      } catch (err) {
        const msg = String(err);
        statuses.push({ url, name: `${prefix}Lighthouse Mobile`, ok: false, error: msg });
        errors.push(`Lighthouse Mobile: ${msg}`);
      }
    }

    // ── Lighthouse desktop ───────────────────────────────────────────────
    tick(`${prefix}Lighthouse (desktop)…`);
    let lhDesktop = null;
    if (config.categories.performance && runDesktop) {
      try {
        const rawPath = saveRawJson
          ? join(outputDir, `lh-raw-${urlSlug}-desktop.json`)
          : undefined;
        lhDesktop = await collectLighthouse(url, config, 'desktop', rawPath);
        statuses.push({
          url,
          name:   `${prefix}Lighthouse Desktop`,
          ok:     lhDesktop !== null,
          detail: lhDesktop ? `Performance: ${lhDesktop.scores.performance}/100, LCP: ${fmt(lhDesktop.metrics.lcp)}` : undefined,
        });
      } catch (err) {
        const msg = String(err);
        statuses.push({ url, name: `${prefix}Lighthouse Desktop`, ok: false, error: msg });
        errors.push(`Lighthouse Desktop: ${msg}`);
      }
    }

    // ── PageSpeed Insights ───────────────────────────────────────────────
    tick(`${prefix}PageSpeed Insights (CrUX)…`);
    let psi = null;
    const psiApiKey = config.psi?.apiKey ?? config.psiApiKey;
    const psiEnabled = config.psi?.enabled !== false && !!psiApiKey;
    if (psiEnabled) {
      try {
        psi = await collectPageSpeed(url, psiApiKey!);
        statuses.push({
          url,
          name:   `${prefix}PageSpeed Insights (CrUX)`,
          ok:     psi !== null,
          detail: psi?.originLoadingExperience
            ? `Overall: ${psi.originLoadingExperience.overall_category}`
            : 'No CrUX field data for this origin',
        });
      } catch (err) {
        const msg = String(err);
        statuses.push({ url, name: `${prefix}PageSpeed Insights`, ok: false, error: msg });
        errors.push(`PageSpeed: ${msg}`);
      }
    }

    // ── WPScan vulnerability lookup ──────────────────────────────────────
    tick(`${prefix}WPScan (CVE lookup)…`);
    let wpscan = null;
    const wpscanToken   = config.wpscan?.apiToken;
    const wpscanEnabled = config.wpscan?.enabled !== false && !!wpscanToken && !!security;
    if (wpscanEnabled && security) {
      try {
        wpscan = await collectWpscan(security, wpscanToken!);
        statuses.push({
          url,
          name:   `${prefix}WPScan CVE Lookup`,
          ok:     !wpscan.error,
          detail: wpscan.error
            ? wpscan.error
            : `${wpscan.totalVulns} vulnerabilities (${wpscan.criticalVulns} critical)`,
        });
      } catch (err) {
        const msg = String(err);
        statuses.push({ url, name: `${prefix}WPScan`, ok: false, error: msg });
        errors.push(`WPScan: ${msg}`);
      }
    }

    // ── Rule engine per URL ──────────────────────────────────────────────
    const issues = runRuleEngine(config, lhMobile, lhDesktop, psi, security, dom);

    // Prefix issue titles with [domain] when auditing multiple URLs
    if (multiUrl) {
      for (const issue of issues) {
        issue.title = `[${label}] ${issue.title}`;
      }
    }

    const byCategory = (cat: string) =>
      issues.filter((i) => i.category === cat && !i.passed);

        resultMap.set(i, {
          url,
          finalUrl:  security?.finalUrl ?? dom?.finalUrl ?? url,
          lighthouse: { mobile: lhMobile, desktop: lhDesktop },
          pagespeed:  psi,
          wpscan,
          security,
          dom,
          issues,
          errors,
          sections: {
            performance:   byCategory('performance'),
            security:      byCategory('security'),
            accessibility: byCategory('accessibility'),
            seo:           byCategory('seo'),
            wordpress:     byCategory('wordpress'),
            bestPractices: byCategory('best-practices'),
            pwa:           byCategory('pwa'),
          },
        });
      }) // end limit()
    )   // end urls.map()
  );    // end Promise.all()

  // Restore original URL order
  const urlResults: UrlAuditResult[] = urls.map((_, i) => resultMap.get(i)!);

  // ── Build final report ───────────────────────────────────────────────────
  tick('Budowanie raportu…');
  const report = buildReport(config, urlResults, startTime);

  return { report, statuses };
}
