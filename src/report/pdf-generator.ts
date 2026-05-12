import puppeteer from 'puppeteer';
import Handlebars from 'handlebars';
import { readFileSync, writeFileSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';
import type { AuditReport, AuditIssue, BrandingConfig } from '../types/index.js';
import { getT, type LabelTranslations, type TemplateTranslations } from '../i18n/translations.js';
import { findChrome, CHROME_ARGS } from '../utils/chrome.js';

const __dirname = dirname(fileURLToPath(import.meta.url));

// ─── Locale-independent Handlebars Helpers ────────────────────────────────────
// These helpers have no locale-specific strings — registered once at module load.

Handlebars.registerHelper('priorityClass', (p: string) =>
  ({ critical: 'priority-critical', urgent: 'priority-urgent', normal: 'priority-normal', info: 'priority-info' }[p] ?? '')
);
Handlebars.registerHelper('ms', (v: number | null) => {
  if (v == null) return '—';
  return v >= 1000 ? `${(v / 1000).toFixed(1)} s` : `${Math.round(v)} ms`;
});
Handlebars.registerHelper('score', (v: number | null) => v ?? '—');
Handlebars.registerHelper('scoreClass', (v: number | null) => {
  if (v == null) return 'metric-na';
  if (v >= 90) return 'metric-good';
  if (v >= 50) return 'metric-warn';
  return 'metric-bad';
});
Handlebars.registerHelper('metricClass', (v: number | null, good: number, warn: number) => {
  if (v == null) return 'metric-na';
  if (v <= good) return 'metric-good';
  if (v <= warn) return 'metric-warn';
  return 'metric-bad';
});
Handlebars.registerHelper('duration', (ms: number) => {
  const s = Math.round(ms / 1000);
  return s > 60 ? `${Math.floor(s / 60)}m ${s % 60}s` : `${s}s`;
});
Handlebars.registerHelper('hours', (range: [number, number] | undefined) => {
  if (!range) return '';
  return range[0] === range[1] ? `${range[0]}h` : `${range[0]}–${range[1]}h`;
});
Handlebars.registerHelper('json', (v: unknown) => JSON.stringify(v, null, 2));
Handlebars.registerHelper('eq',  (a: unknown, b: unknown) => a === b);
Handlebars.registerHelper('gt',  (a: number, b: number) => a > b);
Handlebars.registerHelper('not', (v: unknown) => !v);
Handlebars.registerHelper('or',  (a: unknown, b: unknown) => a || b);
Handlebars.registerHelper('len', (arr: unknown[]) => arr?.length ?? 0);
Handlebars.registerHelper('slice', (arr: unknown[], n: number) => arr?.slice(0, n) ?? []);
Handlebars.registerHelper('kb',  (bytes: number) => bytes == null ? '—' : `${Math.round(bytes / 1024)} KB`);
Handlebars.registerHelper('add', (a: number, b: number) => (a ?? 0) + (b ?? 0));
Handlebars.registerHelper('purposeOf', (domain: unknown) => {
  if (typeof domain !== 'string') return '—';
  const known: Record<string, string> = {
    'googletagmanager.com':    'Google Tag Manager',
    'google-analytics.com':    'Google Analytics',
    'analytics.google.com':    'Google Analytics',
    'googleanalytics.com':     'Google Analytics',
    'googlesyndication.com':   'Google Ads',
    'doubleclick.net':         'Google Ads',
    'gstatic.com':             'Google (reCAPTCHA, Fonts)',
    'fonts.googleapis.com':    'Google Fonts',
    'fonts.gstatic.com':       'Google Fonts',
    'connect.facebook.net':    'Facebook Pixel',
    'facebook.com':            'Facebook',
    'hotjar.com':              'Hotjar',
    'clarity.ms':              'Microsoft Clarity',
    'cdn.cookiebot.com':       'Cookiebot',
    'consent.cookiebot.com':   'Cookiebot',
    'cookiebot.com':           'Cookiebot',
    'cdn-widget.callpage.io':  'Callpage',
    'callpage.io':             'Callpage',
    'salesmanago.pl':          'SalesManago',
    'app2.salesmanago.pl':     'SalesManago',
    'cdnjs.cloudflare.com':    'Cloudflare CDN',
    'cdn.jsdelivr.net':        'jsDelivr CDN',
    'unpkg.com':               'UNPKG CDN',
    'ahrefs.com':              'Ahrefs Analytics',
    'analytics.ahrefs.com':    'Ahrefs Analytics',
    'intercom.io':             'Intercom',
    'widget.intercom.io':      'Intercom',
    'crisp.chat':              'Crisp',
    'tawk.to':                 'Tawk.to',
    'zopim.com':               'Zendesk Chat',
    'sentry.io':               'Sentry',
    'stripe.com':              'Stripe',
    'paypal.com':              'PayPal',
    'youtube.com':             'YouTube',
    'vimeo.com':               'Vimeo',
    'recaptcha.net':           'Google reCAPTCHA',
    'wp.com':                  'WordPress.com',
    'wordpress.com':           'WordPress.com',
    'gravatar.com':            'Gravatar',
  };
  for (const [key, val] of Object.entries(known)) {
    if (domain.includes(key)) return val;
  }
  return '—';
});
Handlebars.registerHelper('totalHours', (issues: AuditIssue[]) => {
  let min = 0; let max = 0;
  for (const i of issues) {
    if (i.estimateHours && !i.passed) {
      min += i.estimateHours[0];
      max += i.estimateHours[1];
    }
  }
  return min === 0 ? '—' : `${min}–${max}h`;
});
Handlebars.registerHelper('sectionNumber', (cat: string) => {
  const map: Record<string, string> = {
    performance: '1', security: '2', wordpress: '2', accessibility: '3', seo: '4', pwa: '5', 'best-practices': '6',
  };
  return map[cat] ?? '';
});
Handlebars.registerHelper('ifPassed', function(this: unknown, issues: AuditIssue[], options: Handlebars.HelperOptions) {
  const passed = issues.filter((i) => i.passed);
  return passed.length > 0 ? options.fn({ passed }) : options.inverse(this);
});
Handlebars.registerHelper('cruxClass', (cat: string) => {
  if (cat === 'FAST')    return 'metric-good';
  if (cat === 'AVERAGE') return 'metric-warn';
  if (cat === 'SLOW')    return 'metric-bad';
  return 'metric-na';
});
Handlebars.registerHelper('cruxMs', (ms: number) => {
  if (ms == null) return '—';
  return ms >= 1000 ? `${(ms / 1000).toFixed(1)} s` : `${Math.round(ms)} ms`;
});
Handlebars.registerHelper('cruxCls', (v: number) => {
  if (v == null) return '—';
  return (v / 100).toFixed(3);
});
Handlebars.registerHelper('areaClass', (score: number | null, good: number, warn: number) => {
  if (score == null) return 'info';
  if (score >= good) return 'good';
  if (score >= warn) return 'urgent';
  return 'critical';
});
Handlebars.registerHelper('sectionCount', (...args: unknown[]) => {
  const sections = args.slice(0, -1) as Array<unknown[]>;
  return sections.reduce((sum, s) => sum + (Array.isArray(s) ? s.length : 0), 0);
});
Handlebars.registerHelper('hoursRange', (min: number, max: number) =>
  min === 0 && max === 0 ? '' : `${min}–${max}h`
);
Handlebars.registerHelper('icon', (priority: string) => {
  if (priority === 'critical') return '🔴';
  if (priority === 'urgent')   return '🟡';
  return '🟢';
});
Handlebars.registerHelper('index', (arr: unknown[], i: number) =>
  Array.isArray(arr) ? arr[i] : undefined
);
Handlebars.registerHelper('totalRoadmapHours', (roadmap: Array<{ minH: number; maxH: number }>) => {
  if (!Array.isArray(roadmap)) return '—';
  const min = roadmap.reduce((s, r) => s + r.minH, 0);
  const max = roadmap.reduce((s, r) => s + r.maxH, 0);
  return min === 0 ? '—' : `${min}–${max}h`;
});
Handlebars.registerHelper('domain', (url: unknown) => {
  // Must be a URL string — bare `{{domain}}` in an {{#each}} row invokes this helper
  // with the whole object; never coerce objects (would render as "[object Object]").
  if (typeof url !== 'string' || !url.trim()) return '';
  try { return new URL(url).hostname.replace(/^www\./, ''); }
  catch { return url; }
});

// ─── Locale-sensitive helpers (re-registered per render) ─────────────────────

/**
 * Re-registers all helpers whose output depends on the report locale.
 * Called inside renderHtml() so parallel renders (if ever added) stay correct.
 */
function registerLocaleHelpers(label: LabelTranslations, tpl: TemplateTranslations, dateLocale: string): void {
  Handlebars.registerHelper('priorityLabel', (p: string) => label.priority[p as keyof typeof label.priority] ?? p);
  Handlebars.registerHelper('priorityAllLabel', (p: string) => {
    const icon = p === 'critical' ? '🔴' : p === 'urgent' ? '🟡' : p === 'normal' ? '🟢' : '✅';
    return `${icon} ${label.priority[p as keyof typeof label.priority] ?? p}`;
  });
  Handlebars.registerHelper('cruxLabel', (cat: string) => {
    const icon = cat === 'FAST' ? '✓' : cat === 'AVERAGE' ? '⚠' : cat === 'SLOW' ? '✖' : '';
    const text = label.crux[cat as keyof typeof label.crux] ?? cat;
    return icon ? `${icon} ${text}` : (text || '—');
  });
  Handlebars.registerHelper('areaLabel', (score: number | null, good: number, warn: number) => {
    if (score == null) return label.area.na;
    if (score >= good) return label.area.good;
    if (score >= warn) return label.area.warn;
    return label.area.bad;
  });
  Handlebars.registerHelper('categoryLabel', (cat: string) => {
    const map: Record<string, Record<string, string>> = {
      'pl-PL': {
        performance: 'Wydajność', security: 'Bezpieczeństwo', wordpress: 'WordPress',
        accessibility: 'Dostępność', seo: 'SEO', pwa: 'PWA', 'best-practices': 'Best Practices',
      },
      'en-GB': {
        performance: 'Performance', security: 'Security', wordpress: 'WordPress',
        accessibility: 'Accessibility', seo: 'SEO', pwa: 'PWA', 'best-practices': 'Best Practices',
      },
    };
    return (map[dateLocale] ?? map['en-GB'])[cat] ?? cat;
  });
  Handlebars.registerHelper('date', (iso: string) => {
    try {
      return new Date(iso).toLocaleDateString(dateLocale, { day: '2-digit', month: '2-digit', year: 'numeric' });
    } catch { return iso; }
  });
  // Function-based template translations registered as helpers
  Handlebars.registerHelper('tAreaSecProblems', (n: number) => tpl.areaSecProblems(n));
  Handlebars.registerHelper('tAreaWpProblems',  (n: number) => tpl.areaWpProblems(n));
  Handlebars.registerHelper('tRoadmapTotalEst', (h: string) => tpl.roadmapTotalEst(h));
  Handlebars.registerHelper('tNextRoadmapRef',  (h: string) => tpl.nextRoadmapRef(h));
}

// ─── Brand CSS injection ──────────────────────────────────────────────────────

/**
 * Generates a <style>:root{...}</style> block that overrides the CSS custom
 * properties defined in report.hbs with client-specific brand values.
 * Returns an empty string when no branding config is present.
 */
function buildBrandCss(brand?: BrandingConfig): string {
  if (!brand) return '';
  const vars: string[] = [];
  if (brand.accentColor)     vars.push(`  --brand-accent: ${brand.accentColor};`);
  if (brand.coverFrom)       vars.push(`  --brand-cover-from: ${brand.coverFrom};`);
  if (brand.coverTo)         vars.push(`  --brand-cover-to: ${brand.coverTo};`);
  if (brand.coverTextColor)  vars.push(`  --brand-cover-text: ${brand.coverTextColor};`);
  if (brand.coverMutedColor) vars.push(`  --brand-cover-muted: ${brand.coverMutedColor};`);
  if (brand.tableHeadBg)     vars.push(`  --brand-table-head: ${brand.tableHeadBg};`);
  if (brand.tableHeadText)   vars.push(`  --brand-table-head-text: ${brand.tableHeadText};`);
  if (vars.length === 0) return '';
  return `<style>:root {\n${vars.join('\n')}\n}</style>`;
}

// ─── PDF Generator ────────────────────────────────────────────────────────────

export async function generatePDF(report: AuditReport, outputPath: string): Promise<void> {
  const html = renderHtml(report);

  // Write debug HTML
  const htmlPath = outputPath.replace(/\.pdf$/, '.html');
  writeFileSync(htmlPath, html, 'utf-8');

  // Build locale-aware footer label
  const tr         = getT(report.meta.locale ?? 'pl');
  const footerLeft = report.brand?.auditorLabel ?? tr.tpl.footerConfidential(report.meta.clientName);

  const executablePath = findChrome();
  const browser = await puppeteer.launch({
    headless: true,
    executablePath,
    args: CHROME_ARGS,
  });

  try {
    const page = await browser.newPage();

    // Block external requests — report is fully self-contained, nothing to fetch
    await page.setRequestInterception(true);
    page.on('request', (req) => {
      const type = req.resourceType();
      // Allow data URIs (e.g. base64 screenshots embedded in HTML) but block network
      if (req.url().startsWith('data:') || req.url().startsWith('about:')) {
        req.continue();
      } else if (type === 'document') {
        req.continue(); // allow the initial setContent load
      } else {
        req.abort(); // block fonts, images, scripts from the network
      }
    });

    await page.setContent(html, { waitUntil: 'domcontentloaded', timeout: 60_000 });

    // Give the CSS layout engine a moment to finish
    await new Promise((r) => setTimeout(r, 500));

    await page.pdf({
      path:             outputPath,
      format:           'A4',
      printBackground:  true,
      margin: { top: '15mm', right: '15mm', bottom: '20mm', left: '15mm' },
      displayHeaderFooter: true,
      headerTemplate:  '<div style="font-size:8px;width:100%;text-align:right;padding-right:15mm;color:#aaa;"></div>',
      footerTemplate:  `
        <div style="font-size:8px;width:100%;display:flex;justify-content:space-between;padding:0 15mm;color:#aaa;">
          <span>${footerLeft}</span>
          <span><span class="pageNumber"></span> / <span class="totalPages"></span></span>
        </div>`,
    });
  } finally {
    await browser.close();
  }
}

export function renderHtml(report: AuditReport): string {
  const locale     = report.meta.locale ?? 'pl';
  const tr         = getT(locale);
  const dateLocale = locale === 'pl' ? 'pl-PL' : 'en-GB';

  // Re-register locale-sensitive helpers for this render pass
  registerLocaleHelpers(tr.label, tr.tpl, dateLocale);

  const templateSrc = readFileSync(
    join(__dirname, 'templates', 'report.hbs'), 'utf-8'
  );
  const template = Handlebars.compile(templateSrc);

  // Spread report and inject translation bundle + brand CSS for the template
  const ctx = {
    ...report,
    brandCss:           buildBrandCss(report.brand),
    t:                  tr.tpl,   // {{t.technicalReport}}, {{t.summaryTitle}}, etc.
    tMultiUrlNote:      tr.tpl.multiUrlNote(report.meta.url, report.meta.urlCount),
    tFooterConfidential: tr.tpl.footerConfidential(report.meta.clientName),
  };
  return template(ctx);
}

export function generateJSON(report: AuditReport, outputPath: string): void {
  // Strip base64 screenshots from JSON output to keep file size manageable
  const clean = JSON.parse(JSON.stringify(report));
  // Strip from per-URL results
  for (const ur of (clean.urlResults ?? [])) {
    if (ur.dom?.screenshots) {
      ur.dom.screenshots.desktop = ur.dom.screenshots.desktop ? '[base64 PNG]' : null;
      ur.dom.screenshots.mobile  = ur.dom.screenshots.mobile  ? '[base64 PNG]' : null;
    }
  }
  // Strip from backward-compat flat field too
  if (clean.dom?.screenshots) {
    clean.dom.screenshots.desktop = clean.dom.screenshots.desktop ? '[base64 PNG]' : null;
    clean.dom.screenshots.mobile  = clean.dom.screenshots.mobile  ? '[base64 PNG]' : null;
  }
  writeFileSync(outputPath, JSON.stringify(clean, null, 2), 'utf-8');
}
