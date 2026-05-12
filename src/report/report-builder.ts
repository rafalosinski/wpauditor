import type {
  AuditConfig,
  AuditReport,
  AuditIssue,
  AuditCategory,
  LighthouseResult,
  UrlAuditResult,
  RoadmapSprint,
  Priority,
} from '../types/index.js';
import { getT, type SprintTranslations } from '../i18n/translations.js';

// ─── Report Builder ───────────────────────────────────────────────────────────

export function buildReport(
  config:     AuditConfig,
  urlResults: UrlAuditResult[],
  startTime:  number,
): AuditReport {
  const primary  = urlResults[0];
  const url      = primary?.url      ?? config.url ?? config.urls?.[0] ?? '';
  const finalUrl = primary?.finalUrl ?? url;
  const now      = new Date();

  // ── Aggregate all issues across URLs ──────────────────────────────────────
  const allIssues  = urlResults.flatMap((r) => r.issues);
  const realIssues = allIssues.filter((i) => !i.passed);

  // ── Aggregated sections ───────────────────────────────────────────────────
  const byCategory = (cat: AuditCategory) =>
    allIssues.filter((i) => i.category === cat && !i.passed);

  const sections = {
    performance:   byCategory('performance'),
    security:      byCategory('security'),
    accessibility: byCategory('accessibility'),
    seo:           byCategory('seo'),
    wordpress:     byCategory('wordpress'),
    bestPractices: byCategory('best-practices'),
    pwa:           byCategory('pwa'),
  };

  // ── Counts ────────────────────────────────────────────────────────────────
  const critical = realIssues.filter((i) => i.priority === 'critical').length;
  const urgent   = realIssues.filter((i) => i.priority === 'urgent').length;
  const normal   = realIssues.filter((i) => i.priority === 'normal').length;
  const passed   = allIssues.filter((i) => i.passed).length;

  // ── Composite score (based on primary URL's Lighthouse) ───────────────────
  const overallScore = computeOverallScore(
    allIssues,
    primary?.lighthouse.mobile  ?? null,
    primary?.lighthouse.desktop ?? null,
  );

  // ── Roadmap ───────────────────────────────────────────────────────────────
  const locale = config.report?.locale ?? 'pl';
  const tr     = getT(locale);
  const roadmap = buildRoadmap(realIssues, tr.sprint);

  // ── Data coverage ─────────────────────────────────────────────────────────
  const dataCoverage = {
    lighthouse: urlResults.some((r) => r.lighthouse.mobile != null || r.lighthouse.desktop != null),
    pagespeed:  urlResults.some((r) => r.pagespeed != null),
    dom:        urlResults.some((r) => r.dom != null),
    security:   urlResults.some((r) => r.security != null),
  };

  // ── Highlights ────────────────────────────────────────────────────────────
  const criticalIssues = realIssues.filter((i) => i.priority === 'critical');
  const urlsWithCriticalFindings = [
    ...new Set(
      urlResults
        .filter((r) => r.issues.some((i) => i.priority === 'critical' && !i.passed))
        .map((r) => r.url)
    ),
  ];
  const criticalPreview = criticalIssues.slice(0, 3).map((i) => ({
    id:       i.id,
    url:      urlResults.find((r) => r.issues.includes(i))?.url ?? url,
    title:    i.title,
    category: i.category,
  }));

  const multiUrl = urlResults.length > 1;

  return {
    meta: {
      schemaVersion: '1.2.0',
      url,
      finalUrl,
      siteName:      config.siteName  ?? extractDomain(url),
      clientName:    config.clientName ?? extractDomain(url),
      auditor:       'WP Auditor',
      generatedAt:   now.toISOString(),
      auditDuration: Date.now() - startTime,
      locale,
      multiUrl,
      urlCount:      urlResults.length,
      dataCoverage,
    },
    summary: {
      totalIssues: realIssues.length,
      critical,
      urgent,
      normal,
      passed,
      overallScore,
    },
    // Per-URL full data
    urlResults,
    // Primary URL flat fields (backward compat for template)
    lighthouse: primary?.lighthouse ?? { mobile: null, desktop: null },
    pagespeed:  primary?.pagespeed  ?? null,
    security:   primary?.security   ?? null,
    dom:        primary?.dom        ?? null,
    // Aggregated
    issues: allIssues,
    sections,
    staticAnalysis: {
      enabled:   config.staticAnalysis?.enabled  ?? false,
      note:      tr.label.staticAnalysisNote,
      summary:   config.staticAnalysis?.summary,
      scopeNote: config.staticAnalysis?.scopeNote ?? tr.tpl.staticDisabledNote,
    },
    roadmap,
    highlights: { urlsWithCriticalFindings, criticalPreview },
    brand: config.branding,
  };
}

// ─── Roadmap Builder ──────────────────────────────────────────────────────────

const SPRINT_1_IDS = new Set([
  'wp-login-exposed', 'wp-xmlrpc', 'wp-debug-log', 'wp-readme',
  'wp-directory-listing', 'sec-headers-missing', 'sec-server-exposure',
  'wp-version-exposed', 'wp-user-enum', 'dom-duplicate-scripts',
  'perf-font-display', 'dom-outdated-libs', 'sec-dns-spf', 'sec-dns-dmarc',
  'wp-plugin-risky',
]);

const SPRINT_2_IDS = new Set([
  'perf-ttfb', 'perf-lcp', 'perf-tbt', 'perf-score-low', 'psi-cwv-failed',
  'perf-render-blocking', 'perf-unused-js', 'perf-unused-css',
  'perf-images', 'perf-cache-ttl', 'perf-legacy-js',
  'dom-lazy-loading', 'dom-image-dimensions', 'dom-webp',
  'dom-blocking-scripts',
]);

function buildRoadmap(issues: AuditIssue[], sprint: SprintTranslations): RoadmapSprint[] {
  const toTask = (i: AuditIssue) => ({
    title:    i.title,
    priority: i.priority as Priority,
    hours:    i.estimateHours ?? null,
  });

  const sumH = (tasks: Array<{ hours: [number, number] | null }>) => {
    let min = 0; let max = 0;
    for (const t of tasks) { if (t.hours) { min += t.hours[0]; max += t.hours[1]; } }
    return { minH: min, maxH: max };
  };

  const sprint1Issues = issues.filter(
    (i) => SPRINT_1_IDS.has(i.id) ||
           i.id.startsWith('wp-plugin-risky') ||
           (i.priority === 'critical' && (i.category === 'security' || i.category === 'wordpress'))
  );
  const sprint2Issues = issues.filter(
    (i) => !sprint1Issues.includes(i) && (SPRINT_2_IDS.has(i.id) || i.category === 'performance')
  );
  const sprint3Issues = issues.filter(
    (i) => !sprint1Issues.includes(i) && !sprint2Issues.includes(i)
  );

  const sprints: RoadmapSprint[] = [];

  if (sprint1Issues.length) {
    const tasks = sprint1Issues
      .sort((a, b) => priorityOrder(a.priority) - priorityOrder(b.priority))
      .map(toTask);
    sprints.push({ name: sprint.s1name, goal: sprint.s1goal, tasks, ...sumH(tasks) });
  }
  if (sprint2Issues.length) {
    const tasks = sprint2Issues
      .sort((a, b) => priorityOrder(a.priority) - priorityOrder(b.priority))
      .map(toTask);
    sprints.push({ name: sprint.s2name, goal: sprint.s2goal, tasks, ...sumH(tasks) });
  }
  if (sprint3Issues.length) {
    const tasks = sprint3Issues
      .sort((a, b) => priorityOrder(a.priority) - priorityOrder(b.priority))
      .map(toTask);
    sprints.push({ name: sprint.s3name, goal: sprint.s3goal, tasks, ...sumH(tasks) });
  }

  return sprints;
}

function priorityOrder(p: Priority): number {
  return { critical: 0, urgent: 1, normal: 2, info: 3 }[p] ?? 4;
}

// ─── Score ────────────────────────────────────────────────────────────────────

function computeOverallScore(
  issues:    AuditIssue[],
  lhMobile:  LighthouseResult | null,
  lhDesktop: LighthouseResult | null,
): number {
  const lh       = lhMobile ?? lhDesktop;
  const perfScore = lh?.scores.performance ?? 50;
  const a11yScore = lh?.scores.accessibility ?? 50;
  const seoScore  = lh?.scores.seo ?? 50;
  const bpScore   = lh?.scores.bestPractices ?? 50;

  const lhComposite = perfScore * 0.4 + a11yScore * 0.2 + seoScore * 0.2 + bpScore * 0.2;

  const criticalCount = issues.filter(
    (i) => !i.passed && i.priority === 'critical' && (i.category === 'security' || i.category === 'wordpress')
  ).length;
  const urgentCount = issues.filter(
    (i) => !i.passed && i.priority === 'urgent' && (i.category === 'security' || i.category === 'wordpress')
  ).length;

  const deduction = Math.min(30, criticalCount * 8 + urgentCount * 3);
  return Math.max(0, Math.round(lhComposite - deduction));
}

function extractDomain(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
}
