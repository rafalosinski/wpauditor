import type {
  AuditConfig,
  AuditIssue,
  LighthouseResult,
  LighthouseAuditItem,
  LhTableItem,
  PageSpeedResult,
  SecurityResult,
  DomResult,
  Priority,
} from '../types/index.js';
import { getT, type Translations, type Locale } from '../i18n/translations.js';

// ─── Lighthouse details parser ────────────────────────────────────────────────

/** Extract URLs from a Lighthouse audit's details.items (table/opportunity format) */
function lhUrls(audit: LighthouseAuditItem | undefined, limit = 6): string[] {
  if (!audit?.details?.items) return [];
  return audit.details.items
    .slice(0, limit)
    .map((item: LhTableItem) => {
      if (typeof item.url === 'string') return item.url;
      const loc = item as Record<string, unknown>;
      if (typeof loc['source'] === 'object' && loc['source'] !== null) {
        const src = loc['source'] as Record<string, unknown>;
        if (typeof src['url'] === 'string') return src['url'];
      }
      return null;
    })
    .filter((u): u is string => u !== null && u.length > 0);
}

/** Extract URLs + wasted bytes from opportunity audits */
function lhWastedItems(audit: LighthouseAuditItem | undefined, limit = 6): Array<{ url: string; wastedKB: number }> {
  if (!audit?.details?.items) return [];
  return audit.details.items
    .slice(0, limit)
    .flatMap((item: LhTableItem) => {
      const url   = typeof item.url === 'string' ? item.url : null;
      const bytes = typeof item.wastedBytes === 'number' ? item.wastedBytes : 0;
      if (!url) return [];
      return [{ url, wastedKB: Math.round(bytes / 1024) }];
    });
}

/** Extract node/element info from accessibility audits */
function lhNodes(audit: LighthouseAuditItem | undefined, limit = 5): string[] {
  if (!audit?.details?.items) return [];
  const results: string[] = [];
  for (const item of audit.details.items.slice(0, limit)) {
    const node = item.node;
    if (node?.type === 'node' && node.snippet) {
      const label = node.nodeLabel ? ` (${node.nodeLabel})` : '';
      results.push(`${node.selector}${label} — ${node.snippet.slice(0, 100)}`);
      continue;
    }
    if (item.subItems?.type === 'subitems') {
      for (const sub of item.subItems.items.slice(0, 2)) {
        if (sub.snippet) results.push(`${sub.selector} — ${sub.snippet.slice(0, 100)}`);
      }
    }
  }
  return results;
}

/** Format a URL for display — strip query strings, shorten */
function shortUrl(url: string, maxLen = 80): string {
  try {
    const u = new URL(url);
    const path = u.pathname + (u.search.length < 20 ? u.search : '');
    const display = u.hostname === new URL(url).hostname ? path : url;
    return display.length > maxLen ? '…' + display.slice(-maxLen) : display;
  } catch {
    return url.length > maxLen ? '…' + url.slice(-maxLen) : url;
  }
}

// ─── Rule Engine ──────────────────────────────────────────────────────────────

export function runRuleEngine(
  config:    AuditConfig,
  lhMobile:  LighthouseResult | null,
  lhDesktop: LighthouseResult | null,
  psi:       PageSpeedResult | null,
  security:  SecurityResult | null,
  dom:       DomResult | null,
): AuditIssue[] {
  const locale = (config.report?.locale ?? 'pl') as Locale;
  const tr     = getT(locale);
  const issues: AuditIssue[] = [];

  if (lhMobile || lhDesktop) {
    issues.push(...performanceRules(config, lhMobile, lhDesktop, tr));
  }
  if (psi) {
    issues.push(...psiRules(psi, tr));
  }
  if (security) {
    issues.push(...securityRules(security, tr));
  }
  if (dom) {
    issues.push(...domRules(dom, tr));
    issues.push(...libraryRules(dom, tr));
  }
  if (lhMobile || lhDesktop) {
    issues.push(...accessibilityRules(lhMobile ?? lhDesktop, tr));
    issues.push(...seoRules(lhMobile ?? lhDesktop, tr));
    issues.push(...bestPracticeRules(lhMobile ?? lhDesktop, tr));
  }
  if (security?.wordpress) {
    issues.push(...wordpressRules(security, tr));
    issues.push(...pluginRules(security, tr));
  }

  return issues;
}

// ─── Performance Rules ────────────────────────────────────────────────────────

function performanceRules(
  config:    AuditConfig,
  mobile:    LighthouseResult | null,
  desktop:   LighthouseResult | null,
  tr:        Translations,
): AuditIssue[] {
  const issues: AuditIssue[] = [];
  const t  = config.thresholds;
  const lh = mobile ?? desktop;
  if (!lh) return issues;
  const L = tr.label.list;

  // ── Overall score ──────────────────────────────────────────────────────────
  const mobileScore  = mobile?.scores.performance;
  const desktopScore = desktop?.scores.performance;

  if (mobileScore !== null && mobileScore !== undefined) {
    const priority: Priority =
      mobileScore < 50 ? 'critical' :
      mobileScore < t.performanceScore ? 'urgent' : 'normal';

    if (priority !== 'normal') {
      const def = tr.issue.perfScoreLow(mobileScore, desktopScore ?? null, t.performanceScore);
      issues.push({
        id:       'perf-score-low',
        category: 'performance',
        priority,
        title:    def.title,
        problem:  def.problem,
        recommendations: def.recommendations,
        estimateHours: [20, 30],
        data: { mobileScore, desktopScore },
      });
    }
  }

  // ── TTFB ──────────────────────────────────────────────────────────────────
  const ttfbAudit = lh.audits['server-response-time'];
  const ttfbMs    = ttfbAudit?.numericValue;
  if (ttfbMs != null && ttfbMs > t.ttfb) {
    const def = tr.issue.perfTtfb(ms(ttfbMs), ms(t.ttfb));
    issues.push({
      id:       'perf-ttfb',
      category: 'performance',
      priority: ttfbMs > 2000 ? 'critical' : 'urgent',
      title:    def.title,
      problem:  def.problem,
      recommendations: def.recommendations,
      estimateHours: [3, 5],
      data: { ttfbMs },
    });
  }

  // ── LCP ───────────────────────────────────────────────────────────────────
  const lcpMs = lh.metrics.lcp;
  if (lcpMs != null && lcpMs > t.lcp) {
    const lcpElementAudit = lh.audits['largest-contentful-paint-element'];
    const lcpNodes        = lhNodes(lcpElementAudit, 1);
    const lcpElement      = lcpNodes[0] ?? null;

    const lcpLazyAudit  = lh.audits['lcp-lazy-loaded'];
    const lcpIsLazy     = lcpLazyAudit?.score !== null && (lcpLazyAudit?.score ?? 1) < 1;
    const lcpLazyNodes  = lcpIsLazy ? lhNodes(lcpLazyAudit, 1) : [];

    const def = tr.issue.perfLcp(ms(lcpMs), ms(t.lcp), lcpElement, lcpIsLazy, lcpLazyNodes[0] ?? null);
    issues.push({
      id:       'perf-lcp',
      category: 'performance',
      priority: lcpMs > 4000 ? 'critical' : 'urgent',
      title:    def.title,
      problem:  def.problem,
      recommendations: def.recommendations,
      estimateHours: [4, 8],
      data: { lcpMs, lcpElement, lcpIsLazy },
    });
  }

  // ── TBT / JS blocking ─────────────────────────────────────────────────────
  const tbtMs = lh.metrics.tbt;
  if (tbtMs != null && tbtMs > t.tbt) {
    const def = tr.issue.perfTbt(ms(tbtMs), ms(t.tbt));
    issues.push({
      id:       'perf-tbt',
      category: 'performance',
      priority: tbtMs > 600 ? 'critical' : 'urgent',
      title:    def.title,
      problem:  def.problem,
      recommendations: def.recommendations,
      estimateHours: [8, 15],
      data: { tbtMs },
    });
  }

  // ── CLS ───────────────────────────────────────────────────────────────────
  const cls = lh.metrics.cls;
  if (cls != null && cls > t.cls) {
    const def = tr.issue.perfCls(cls.toFixed(3), String(t.cls));
    issues.push({
      id:       'perf-cls',
      category: 'performance',
      priority: cls > 0.25 ? 'critical' : 'urgent',
      title:    def.title,
      problem:  def.problem,
      recommendations: def.recommendations,
      estimateHours: [2, 4],
      data: { cls },
    });
  }

  // ── Render-blocking resources ──────────────────────────────────────────────
  const rbAudit  = lh.audits['render-blocking-resources'];
  const rbItems  = lhUrls(rbAudit);
  if (rbAudit?.score !== null && (rbAudit?.score ?? 1) < 0.9) {
    const jsBlocking  = rbItems.filter(u => u.match(/\.js(\?|$)/i)).slice(0, 4).map(shortUrl);
    const cssBlocking = rbItems.filter(u => u.match(/\.css(\?|$)/i)).slice(0, 4).map(shortUrl);
    const def = tr.issue.perfRenderBlocking(rbAudit.displayValue ?? '', rbItems.length, jsBlocking, cssBlocking);
    issues.push({
      id:       'perf-render-blocking',
      category: 'performance',
      priority: 'urgent',
      title:    def.title,
      problem:  def.problem,
      recommendations: def.recommendations,
      estimateHours: [4, 8],
      data: { items: rbItems },
    });
  }

  // ── Unused JavaScript ──────────────────────────────────────────────────────
  const unusedJs      = lh.audits['unused-javascript'];
  const unusedJsItems = lhWastedItems(unusedJs);
  if (unusedJs?.score !== null && (unusedJs?.score ?? 1) < 0.9) {
    const def = tr.issue.perfUnusedJs(
      unusedJs.displayValue ?? '',
      unusedJsItems[0] ? shortUrl(unusedJsItems[0].url) : null,
      unusedJsItems[0]?.wastedKB ?? 0,
    );
    const itemRecs: string[] = [];
    if (unusedJsItems.length) {
      itemRecs.push(L.unusedFiles);
      unusedJsItems.forEach(({ url, wastedKB }) => itemRecs.push(`  → ${shortUrl(url)} (~${wastedKB} KiB)`));
    }
    issues.push({
      id:       'perf-unused-js',
      category: 'performance',
      priority: 'urgent',
      title:    def.title,
      problem:  def.problem,
      recommendations: [...itemRecs, ...def.recommendations],
      estimateHours: [6, 12],
      data: { items: unusedJsItems },
    });
  }

  // ── Unused CSS ────────────────────────────────────────────────────────────
  const unusedCss      = lh.audits['unused-css-rules'];
  const unusedCssItems = lhWastedItems(unusedCss);
  if (unusedCss?.score !== null && (unusedCss?.score ?? 1) < 0.9) {
    const def = tr.issue.perfUnusedCss(
      unusedCss.displayValue ?? '',
      unusedCssItems[0] ? shortUrl(unusedCssItems[0].url) : null,
      unusedCssItems[0]?.wastedKB ?? 0,
    );
    const itemRecs: string[] = [];
    if (unusedCssItems.length) {
      itemRecs.push(L.unusedFiles);
      unusedCssItems.forEach(({ url, wastedKB }) => itemRecs.push(`  → ${shortUrl(url)} (~${wastedKB} KiB)`));
    }
    issues.push({
      id:       'perf-unused-css',
      category: 'performance',
      priority: 'normal',
      title:    def.title,
      problem:  def.problem,
      recommendations: [...itemRecs, ...def.recommendations],
      estimateHours: [3, 6],
      data: { items: unusedCssItems },
    });
  }

  // ── Font display ──────────────────────────────────────────────────────────
  const fontDisplay = lh.audits['font-display'];
  if (fontDisplay?.score !== null && (fontDisplay?.score ?? 1) < 1) {
    const def = tr.issue.perfFontDisplay();
    issues.push({
      id:       'perf-font-display',
      category: 'performance',
      priority: 'normal',
      title:    def.title,
      problem:  def.problem,
      recommendations: def.recommendations,
      estimateHours: [0.5, 1],
    });
  }

  // ── Cache headers ─────────────────────────────────────────────────────────
  const cacheAudit = lh.audits['uses-long-cache-ttl'];
  const cacheItems = lhUrls(cacheAudit, 5);
  if (cacheAudit?.score !== null && (cacheAudit?.score ?? 1) < 0.9) {
    const origin  = lh.runUrl ? new URL(lh.runUrl).hostname : '';
    const own3rd  = cacheItems.reduce<{ own: string[]; ext: string[] }>((acc, u) => {
      try {
        new URL(u).hostname === origin ? acc.own.push(u) : acc.ext.push(u);
      } catch { acc.own.push(u); }
      return acc;
    }, { own: [], ext: [] });

    const def = tr.issue.perfCacheTtl(cacheAudit.displayValue ?? '', cacheItems.length);
    const itemRecs: string[] = [];
    if (own3rd.own.length) {
      itemRecs.push(L.cacheOwn);
      own3rd.own.slice(0, 4).forEach(u => itemRecs.push(`  → ${shortUrl(u)}`));
    }
    if (own3rd.ext.length) {
      itemRecs.push(L.cacheExt);
      own3rd.ext.slice(0, 3).forEach(u => itemRecs.push(`  → ${shortUrl(u)}`));
    }
    issues.push({
      id:       'perf-cache-ttl',
      category: 'performance',
      priority: 'urgent',
      title:    def.title,
      problem:  def.problem,
      recommendations: [...itemRecs, ...def.recommendations],
      estimateHours: [1, 2],
      data: { items: cacheItems },
    });
  }

  // ── Legacy JavaScript ─────────────────────────────────────────────────────
  const legacyJs    = lh.audits['legacy-javascript'];
  const legacyItems = lhUrls(legacyJs, 5);
  if (legacyJs?.score !== null && (legacyJs?.score ?? 1) < 1) {
    const def = tr.issue.perfLegacyJs(legacyJs.displayValue ?? '');
    const itemRecs: string[] = [];
    if (legacyItems.length) {
      itemRecs.push(L.legacyFiles);
      legacyItems.forEach(u => itemRecs.push(`  → ${shortUrl(u)}`));
    }
    issues.push({
      id:       'perf-legacy-js',
      category: 'performance',
      priority: 'urgent',
      title:    def.title,
      problem:  def.problem,
      recommendations: [...itemRecs, ...def.recommendations],
      estimateHours: [2, 3],
      data: { items: legacyItems },
    });
  }

  // ── Image optimization ────────────────────────────────────────────────────
  const imgOpt      = lh.audits['uses-optimized-images'];
  const imgWebP     = lh.audits['uses-webp-images'];
  const imgSize     = lh.audits['uses-responsive-images'];
  const imgOptItems = lhWastedItems(imgOpt);
  const imgWebPItems= lhWastedItems(imgWebP);
  const imgSizeItems= lhWastedItems(imgSize);
  const allImgItems = [...imgOptItems, ...imgWebPItems, ...imgSizeItems]
    .sort((a, b) => b.wastedKB - a.wastedKB)
    .filter((item, i, arr) => arr.findIndex(x => x.url === item.url) === i);

  if ((imgOpt?.score ?? 1) < 0.9 || (imgWebP?.score ?? 1) < 0.9 || (imgSize?.score ?? 1) < 0.9) {
    const totalWasted = allImgItems.reduce((s, i) => s + i.wastedKB, 0);
    const def = tr.issue.perfImages(
      totalWasted,
      allImgItems[0] ? shortUrl(allImgItems[0].url) : null,
      allImgItems[0]?.wastedKB ?? 0,
    );
    const itemRecs: string[] = [];
    if (allImgItems.length) {
      itemRecs.push(L.imgToOptimize);
      allImgItems.slice(0, 6).forEach(({ url, wastedKB }) =>
        itemRecs.push(`  → ${shortUrl(url)} (~${wastedKB} KiB)`),
      );
    }
    issues.push({
      id:       'perf-images',
      category: 'performance',
      priority: 'urgent',
      title:    def.title,
      problem:  def.problem,
      recommendations: [...itemRecs, ...def.recommendations],
      estimateHours: [2, 4],
      data: { items: allImgItems },
    });
  }

  return issues;
}

// ─── Security Rules ───────────────────────────────────────────────────────────

function securityRules(sec: SecurityResult, tr: Translations): AuditIssue[] {
  const issues: AuditIssue[] = [];
  const h = sec.headers;

  // ── Security headers ──────────────────────────────────────────────────────
  const missingHeaders: string[] = [];
  if (!h.contentSecurityPolicy)    missingHeaders.push('Content-Security-Policy');
  if (!h.strictTransportSecurity)  missingHeaders.push('Strict-Transport-Security (HSTS)');
  if (!h.xFrameOptions)            missingHeaders.push('X-Frame-Options');
  if (!h.xContentTypeOptions)      missingHeaders.push('X-Content-Type-Options');
  if (!h.referrerPolicy)           missingHeaders.push('Referrer-Policy');
  if (!h.permissionsPolicy)        missingHeaders.push('Permissions-Policy');
  if (!h.crossOriginOpenerPolicy)  missingHeaders.push('Cross-Origin-Opener-Policy (COOP)');

  if (missingHeaders.length > 0) {
    const def = tr.issue.secHeadersMissing(missingHeaders);
    issues.push({
      id:       'sec-headers-missing',
      category: 'security',
      priority: missingHeaders.includes('Content-Security-Policy') || missingHeaders.includes('Strict-Transport-Security (HSTS)') ? 'critical' : 'urgent',
      title:    def.title,
      problem:  def.problem,
      recommendations: def.recommendations,
      estimateHours: [4, 6],
      data: { missingHeaders },
    });
  }

  // ── Server / X-Powered-By exposure ────────────────────────────────────────
  if (h.xPoweredBy || h.server) {
    const def = tr.issue.secServerExposure(h.server ?? null, h.xPoweredBy ?? null);
    issues.push({
      id:       'sec-server-exposure',
      category: 'security',
      priority: 'normal',
      title:    def.title,
      problem:  def.problem,
      recommendations: def.recommendations,
      estimateHours: [0.5, 1],
      data: { server: h.server, xPoweredBy: h.xPoweredBy },
    });
  }

  // ── SSL certificate ───────────────────────────────────────────────────────
  const ssl = sec.ssl;
  if (!ssl.valid || ssl.error) {
    const def = tr.issue.secSslInvalid(ssl.error ?? 'unknown error');
    issues.push({
      id:       'sec-ssl-invalid',
      category: 'security',
      priority: 'critical',
      title:    def.title,
      problem:  def.problem,
      recommendations: def.recommendations,
      estimateHours: [1, 2],
    });
  } else if (ssl.daysUntilExpiry !== null && ssl.daysUntilExpiry < 30) {
    const def = tr.issue.secSslExpiring(ssl.daysUntilExpiry, ssl.validTo ?? null);
    issues.push({
      id:       'sec-ssl-expiring',
      category: 'security',
      priority: ssl.daysUntilExpiry < 7 ? 'critical' : 'urgent',
      title:    def.title,
      problem:  def.problem,
      recommendations: def.recommendations,
      estimateHours: [0.5, 1],
      data: { daysUntilExpiry: ssl.daysUntilExpiry, validTo: ssl.validTo },
    });
  }

  if (ssl.protocol && ssl.protocol !== 'TLSv1.3' && ssl.protocol !== 'TLSv1.2') {
    const def = tr.issue.secSslOldProtocol(ssl.protocol);
    issues.push({
      id:       'sec-ssl-old-protocol',
      category: 'security',
      priority: 'critical',
      title:    def.title,
      problem:  def.problem,
      recommendations: def.recommendations,
      estimateHours: [1, 2],
    });
  }

  // ── DNS ───────────────────────────────────────────────────────────────────
  if (!sec.dns.hasSPF) {
    const def = tr.issue.secDnsSPF();
    issues.push({
      id:       'sec-dns-spf',
      category: 'security',
      priority: 'urgent',
      title:    def.title,
      problem:  def.problem,
      recommendations: def.recommendations,
      estimateHours: [0.5, 1],
    });
  }

  if (!sec.dns.hasDMARC) {
    const def = tr.issue.secDnsDMARC();
    issues.push({
      id:       'sec-dns-dmarc',
      category: 'security',
      priority: 'normal',
      title:    def.title,
      problem:  def.problem,
      recommendations: def.recommendations,
      estimateHours: [0.5, 1],
    });
  }

  return issues;
}

// ─── WordPress-specific Rules ─────────────────────────────────────────────────

function wordpressRules(sec: SecurityResult, tr: Translations): AuditIssue[] {
  const issues: AuditIssue[] = [];
  const wp = sec.wordpress;

  if (wp.loginPageAccessible) {
    const def = tr.issue.wpLoginExposed();
    issues.push({
      id:       'wp-login-exposed',
      category: 'wordpress',
      priority: 'critical',
      title:    def.title,
      problem:  def.problem,
      recommendations: def.recommendations,
      estimateHours: [3, 4],
    });
  }

  if (wp.xmlrpcAccessible) {
    const def = tr.issue.wpXmlrpc();
    issues.push({
      id:       'wp-xmlrpc',
      category: 'wordpress',
      priority: 'urgent',
      title:    def.title,
      problem:  def.problem,
      recommendations: def.recommendations,
      estimateHours: [0.5, 1],
    });
  }

  if (wp.versionExposed) {
    const def = tr.issue.wpVersionExposed(wp.versionExposed);
    issues.push({
      id:       'wp-version-exposed',
      category: 'wordpress',
      priority: 'urgent',
      title:    def.title,
      problem:  def.problem,
      recommendations: def.recommendations,
      estimateHours: [0.5, 1],
      data: { version: wp.versionExposed },
    });
  }

  if (wp.restApiUserEnum) {
    const def = tr.issue.wpUserEnum();
    issues.push({
      id:       'wp-user-enum',
      category: 'wordpress',
      priority: 'critical',
      title:    def.title,
      problem:  def.problem,
      recommendations: def.recommendations,
      estimateHours: [1, 2],
    });
  }

  if (wp.wpApiNamespaces && wp.wpApiNamespaces.length > 0) {
    const pluginNs = wp.wpApiNamespaces.filter(ns => !ns.startsWith('wp/'));
    const def = tr.issue.wpApiNamespaces(wp.wpApiNamespaces.length, pluginNs.length);
    issues.push({
      id:       'wp-api-namespaces',
      category: 'wordpress',
      priority: pluginNs.length > 5 ? 'normal' : 'info',
      title:    def.title,
      problem:  def.problem,
      recommendations: def.recommendations,
      estimateHours: [1, 2],
      data: { namespaces: wp.wpApiNamespaces },
    });
  }

  if (wp.readmeExposed) {
    const def = tr.issue.wpReadme();
    issues.push({
      id:       'wp-readme',
      category: 'wordpress',
      priority: 'normal',
      title:    def.title,
      problem:  def.problem,
      recommendations: def.recommendations,
      estimateHours: [0.25, 0.5],
    });
  }

  if (wp.debugLogExposed) {
    const def = tr.issue.wpDebugLog();
    issues.push({
      id:       'wp-debug-log',
      category: 'wordpress',
      priority: 'critical',
      title:    def.title,
      problem:  def.problem,
      recommendations: def.recommendations,
      estimateHours: [0.5, 1],
    });
  }

  if (wp.licenseExposed) {
    const def = tr.issue.wpLicenseExposed();
    issues.push({
      id:       'wp-license-exposed',
      category: 'wordpress',
      priority: 'normal',
      title:    def.title,
      problem:  def.problem,
      recommendations: def.recommendations,
      estimateHours: [0.25, 0.5],
    });
  }

  if (wp.directoryListing) {
    const def = tr.issue.wpDirectoryListing();
    issues.push({
      id:       'wp-directory-listing',
      category: 'wordpress',
      priority: 'urgent',
      title:    def.title,
      problem:  def.problem,
      recommendations: def.recommendations,
      estimateHours: [0.25, 0.5],
    });
  }

  // Positive finding — version hidden
  if (!wp.versionExposed && wp.isWordPress) {
    const def = tr.issue.wpVersionHidden();
    issues.push({
      id:       'wp-version-hidden',
      category: 'wordpress',
      priority: 'info',
      title:    def.title,
      problem:  def.problem,
      recommendations: [],
      passed: true,
    });
  }

  return issues;
}

// ─── DOM Rules ────────────────────────────────────────────────────────────────

function domRules(dom: DomResult, tr: Translations): AuditIssue[] {
  const issues: AuditIssue[] = [];
  const L = tr.label.list;

  // ── Lazy loading ──────────────────────────────────────────────────────────
  if (dom.images.withoutLazy > 0) {
    const samples = dom.images.withoutLazySamples ?? [];
    const def = tr.issue.domLazyLoading(dom.images.withoutLazy, dom.images.total);
    const itemRecs: string[] = [L.lazyAddTo, ...samples.map(src => `  → <img src="${src}" loading="lazy">`)];
    if (dom.images.withoutLazy > samples.length) {
      itemRecs.push(L.moreItems(dom.images.withoutLazy - samples.length));
    }
    issues.push({
      id:       'dom-lazy-loading',
      category: 'performance',
      priority: dom.images.withoutLazy > 20 ? 'urgent' : 'normal',
      title:    def.title,
      problem:  def.problem,
      recommendations: [...itemRecs, ...def.recommendations],
      estimateHours: [2, 4],
      data: { withoutLazy: dom.images.withoutLazy, total: dom.images.total, samples },
    });
  }

  // ── Image dimensions ──────────────────────────────────────────────────────
  if (dom.images.withoutDimensions > 0) {
    const samples = dom.images.withoutDimSamples ?? [];
    const def = tr.issue.domImageDimensions(dom.images.withoutDimensions);
    const itemRecs: string[] = [L.imgNeedDims, ...samples.map(src => `  → <img src="${src}" width="[W]" height="[H]">`)];
    if (dom.images.withoutDimensions > samples.length) {
      itemRecs.push(L.moreItems(dom.images.withoutDimensions - samples.length));
    }
    issues.push({
      id:       'dom-image-dimensions',
      category: 'performance',
      priority: 'urgent',
      title:    def.title,
      problem:  def.problem,
      recommendations: [...itemRecs, ...def.recommendations],
      estimateHours: [2, 3],
      data: { withoutDimensions: dom.images.withoutDimensions, samples },
    });
  }

  // ── WebP ──────────────────────────────────────────────────────────────────
  if (dom.images.notWebP > dom.images.total * 0.5) {
    const def = tr.issue.domWebP(dom.images.notWebP, dom.images.total);
    issues.push({
      id:       'dom-webp',
      category: 'performance',
      priority: 'urgent',
      title:    def.title,
      problem:  def.problem,
      recommendations: def.recommendations,
      estimateHours: [2, 4],
    });
  }

  // ── Duplicate scripts ─────────────────────────────────────────────────────
  if (dom.scripts.duplicates.length > 0) {
    const def = tr.issue.domDuplicateScripts(dom.scripts.duplicates.length);
    const topDupes = dom.scripts.duplicates.slice(0, 3).map((d) => `${d.src} (${d.count}×)`).join(', ');
    issues.push({
      id:       'dom-duplicate-scripts',
      category: 'performance',
      priority: 'critical',
      title:    def.title,
      problem:  `${def.problem} [${topDupes}]`,
      recommendations: def.recommendations,
      estimateHours: [2, 3],
      data: { duplicates: dom.scripts.duplicates },
    });
  }

  // ── Blocking scripts ──────────────────────────────────────────────────────
  const blockingRatio = dom.scripts.total > 0 ? dom.scripts.blocking / dom.scripts.total : 0;
  if (dom.scripts.blocking > 5 && blockingRatio > 0.3) {
    const blockingSamples = dom.scripts.blockingSamples ?? [];
    const def = tr.issue.domBlockingScripts(dom.scripts.blocking, dom.scripts.total);
    const itemRecs: string[] = [];
    if (blockingSamples.length) {
      itemRecs.push(L.blockingScripts);
      blockingSamples.forEach(src => itemRecs.push(`  → ${shortUrl(src)}`));
      if (dom.scripts.blocking > blockingSamples.length) {
        itemRecs.push(L.moreItems(dom.scripts.blocking - blockingSamples.length));
      }
    }
    issues.push({
      id:       'dom-blocking-scripts',
      category: 'performance',
      priority: 'urgent',
      title:    def.title,
      problem:  def.problem,
      recommendations: [...itemRecs, ...def.recommendations],
      estimateHours: [3, 6],
      data: { blocking: dom.scripts.blocking, total: dom.scripts.total, samples: blockingSamples },
    });
  }

  // ── Alt-missing images ────────────────────────────────────────────────────
  if (dom.images.withoutAlt > 0) {
    const samples = dom.images.withoutAltSamples ?? [];
    const def = tr.issue.domAltMissing(dom.images.withoutAlt);
    const itemRecs: string[] = [L.altMissing, ...samples.map(src => `  → <img src="${src}" alt="[...]">`)];
    if (dom.images.withoutAlt > samples.length) {
      itemRecs.push(L.moreItems(dom.images.withoutAlt - samples.length));
    }
    issues.push({
      id:       'dom-alt-missing',
      category: 'accessibility',
      priority: dom.images.withoutAlt > 20 ? 'urgent' : 'normal',
      title:    def.title,
      problem:  def.problem,
      recommendations: [...itemRecs, ...def.recommendations],
      estimateHours: [1, 4],
      data: { withoutAlt: dom.images.withoutAlt, total: dom.images.total, samples },
    });
  }

  // ── Noopener on external links ─────────────────────────────────────────────
  if (dom.links.noopener > 0) {
    const def = tr.issue.domNoopener(dom.links.noopener);
    issues.push({
      id:       'dom-noopener',
      category: 'security',
      priority: 'normal',
      title:    def.title,
      problem:  def.problem,
      recommendations: def.recommendations,
      estimateHours: [0.5, 1],
    });
  }

  // ── Console errors ────────────────────────────────────────────────────────
  if (dom.console.errors > 0) {
    const def = tr.issue.domConsoleErrors(dom.console.errors);
    issues.push({
      id:       'dom-console-errors',
      category: 'best-practices',
      priority: dom.console.errors > 5 ? 'urgent' : 'normal',
      title:    def.title,
      problem:  def.problem,
      recommendations: def.recommendations,
      estimateHours: [1, 4],
      data: { errors: dom.console.errors, messages: dom.console.messages.slice(0, 5) },
    });
  }

  return issues;
}

// ─── Accessibility Rules ──────────────────────────────────────────────────────

function accessibilityRules(lh: LighthouseResult | null, tr: Translations): AuditIssue[] {
  const issues: AuditIssue[] = [];
  if (!lh) return issues;

  const A11Y_AUDIT_IDS: Array<{ id: string; priority: Priority; hours: [number, number] }> = [
    { id: 'color-contrast',          priority: 'urgent',   hours: [2, 6]   },
    { id: 'image-alt',               priority: 'urgent',   hours: [1, 4]   },
    { id: 'label',                   priority: 'urgent',   hours: [1, 3]   },
    { id: 'link-name',               priority: 'urgent',   hours: [1, 2]   },
    { id: 'button-name',             priority: 'urgent',   hours: [1, 2]   },
    { id: 'heading-order',           priority: 'normal',   hours: [1, 3]   },
    { id: 'aria-required-attr',      priority: 'urgent',   hours: [1, 3]   },
    { id: 'aria-valid-attr-value',   priority: 'urgent',   hours: [1, 2]   },
    { id: 'duplicate-id-active',     priority: 'normal',   hours: [0.5, 2] },
    { id: 'tabindex',                priority: 'normal',   hours: [0.5, 1] },
    { id: 'html-lang-valid',         priority: 'urgent',   hours: [0.5, 1] },
    { id: 'document-title',          priority: 'urgent',   hours: [0.5, 1] },
    { id: 'frame-title',             priority: 'normal',   hours: [0.5, 1] },
    { id: 'input-image-alt',         priority: 'urgent',   hours: [0.5, 1] },
    { id: 'select-name',             priority: 'urgent',   hours: [0.5, 1] },
    { id: 'tap-targets',             priority: 'normal',   hours: [1, 3]   },
  ];

  const failingA11y: Array<{ auditId: string; auditTitle: string; nodes: string[]; priority: Priority; hours: [number, number] }> = [];

  for (const def of A11Y_AUDIT_IDS) {
    const audit = lh.audits[def.id];
    if (!audit || audit.score === null) continue;
    if (audit.score >= 1) continue;
    const title = tr.issue.a11yAudits[def.id] ?? def.id;
    const nodes = lhNodes(audit, 4);
    failingA11y.push({ auditId: def.id, auditTitle: title, nodes, priority: def.priority, hours: def.hours });
  }

  const score = lh.scores.accessibility;
  const L = tr.label.list;

  if (score !== null && score < 85) {
    const def = tr.issue.a11yScore(score, failingA11y.length);
    const failingSummary = failingA11y.map(f => `• ${f.auditTitle}`).join('\n');
    const recs: string[] = [];

    if (failingA11y.length) {
      recs.push(L.a11yIssues(failingA11y.length));
      for (const f of failingA11y) {
        recs.push(`\n▸ ${f.auditTitle}:`);
        if (f.nodes.length) {
          f.nodes.forEach(n => recs.push(`  → ${n}`));
        } else {
          recs.push(L.a11yCheck(f.auditTitle));
        }
      }
    } else {
      recs.push(...def.recommendations);
    }

    issues.push({
      id:       'a11y-score',
      category: 'accessibility',
      priority: score < 60 ? 'critical' : score < 80 ? 'urgent' : 'normal',
      title:    def.title,
      problem:  `${def.problem}\n\n${failingSummary}`,
      recommendations: recs,
      estimateHours: [8, 20],
      data: { score, failingAudits: failingA11y.map(f => f.auditTitle) },
    });
  }

  return issues;
}

// ─── SEO Rules ────────────────────────────────────────────────────────────────

function seoRules(lh: LighthouseResult | null, tr: Translations): AuditIssue[] {
  const issues: AuditIssue[] = [];
  if (!lh) return issues;

  const score = lh.scores.seo;
  if (score !== null && score < 80) {
    const def = tr.issue.seoScore(score);
    issues.push({
      id:       'seo-score',
      category: 'seo',
      priority: score < 60 ? 'urgent' : 'normal',
      title:    def.title,
      problem:  def.problem,
      recommendations: def.recommendations,
      estimateHours: [4, 8],
    });
  }

  // ── Missing meta description ──────────────────────────────────────────────
  const metaDesc = lh.audits['meta-description'];
  if (metaDesc?.score === 0) {
    const def = tr.issue.seoMetaDesc();
    issues.push({
      id:       'seo-meta-description',
      category: 'seo',
      priority: 'urgent',
      title:    def.title,
      problem:  def.problem,
      recommendations: def.recommendations,
      estimateHours: [1, 3],
    });
  }

  // ── Missing page title ────────────────────────────────────────────────────
  const docTitle = lh.audits['document-title'];
  if (docTitle?.score === 0) {
    const def = tr.issue.seoDocTitle();
    issues.push({
      id:       'seo-document-title',
      category: 'seo',
      priority: 'urgent',
      title:    def.title,
      problem:  def.problem,
      recommendations: def.recommendations,
      estimateHours: [0.5, 2],
    });
  }

  // ── Non-descriptive link text ─────────────────────────────────────────────
  const linkText = lh.audits['link-text'];
  if (linkText?.score !== null && linkText?.score !== undefined && linkText.score < 1) {
    const items = (linkText.details?.items ?? []).slice(0, 5);
    const def = tr.issue.seoLinkText();
    const itemRecs: string[] = items
      .map(i => {
        const text = (i as Record<string, unknown>).text ?? (i as Record<string, unknown>).nodeLabel;
        return text ? `  → "${String(text)}"` : '';
      })
      .filter(Boolean);
    issues.push({
      id:       'seo-link-text',
      category: 'seo',
      priority: 'normal',
      title:    def.title,
      problem:  def.problem,
      recommendations: [...def.recommendations, ...itemRecs],
      estimateHours: [1, 3],
      data: { items: items.map(i => (i as Record<string, unknown>).text ?? (i as Record<string, unknown>).nodeLabel) },
    });
  }

  // ── Crawlable anchors ─────────────────────────────────────────────────────
  const crawlable = lh.audits['crawlable-anchors'];
  if (crawlable?.score !== null && crawlable?.score !== undefined && crawlable.score < 1) {
    const def = tr.issue.seoCrawlable();
    issues.push({
      id:       'seo-crawlable-anchors',
      category: 'seo',
      priority: 'normal',
      title:    def.title,
      problem:  def.problem,
      recommendations: def.recommendations,
      estimateHours: [2, 4],
    });
  }

  // ── hreflang validity ─────────────────────────────────────────────────────
  const hreflang = lh.audits['hreflang'];
  if (hreflang?.score !== null && hreflang?.score !== undefined && hreflang.score < 1) {
    const def = tr.issue.seoHreflang();
    issues.push({
      id:       'seo-hreflang',
      category: 'seo',
      priority: 'normal',
      title:    def.title,
      problem:  def.problem,
      recommendations: def.recommendations,
      estimateHours: [1, 3],
    });
  }

  // ── robots.txt ────────────────────────────────────────────────────────────
  const robotsTxt = lh.audits['robots-txt'];
  if (robotsTxt?.score !== null && robotsTxt?.score !== undefined && robotsTxt.score < 1) {
    const def = tr.issue.seoRobotsTxt(robotsTxt.displayValue ?? '');
    issues.push({
      id:       'seo-robots-txt',
      category: 'seo',
      priority: 'normal',
      title:    def.title,
      problem:  def.problem,
      recommendations: def.recommendations,
      estimateHours: [0.5, 1],
    });
  }

  return issues;
}

// ─── Best Practices Rules ─────────────────────────────────────────────────────

function bestPracticeRules(lh: LighthouseResult | null, tr: Translations): AuditIssue[] {
  const issues: AuditIssue[] = [];
  if (!lh) return issues;

  const score = lh.scores.bestPractices;
  if (score !== null && score < 80) {
    const def = tr.issue.bpScore(score);
    issues.push({
      id:       'bp-score',
      category: 'best-practices',
      priority: score < 60 ? 'urgent' : 'normal',
      title:    def.title,
      problem:  def.problem,
      recommendations: def.recommendations,
      estimateHours: [2, 6],
    });
  }

  return issues;
}

// ─── PSI / CrUX Rules ─────────────────────────────────────────────────────────

function psiRules(psi: PageSpeedResult, tr: Translations): AuditIssue[] {
  const issues: AuditIssue[] = [];
  const exp = psi.originLoadingExperience;
  if (!exp) return issues;

  if (exp.overall_category === 'SLOW' || exp.overall_category === 'AVERAGE') {
    const cwvFailed = exp.overall_category === 'SLOW';
    const m = exp.metrics;
    const metrics: string[] = [];
    const lcp  = m.LARGEST_CONTENTFUL_PAINT_MS;
    const inp  = m.INTERACTION_TO_NEXT_PAINT;
    const cls  = m.CUMULATIVE_LAYOUT_SHIFT_SCORE;
    const fcp  = m.FIRST_CONTENTFUL_PAINT_MS;
    const ttfb = m.EXPERIMENTAL_TIME_TO_FIRST_BYTE;
    if (lcp  && lcp.category  !== 'FAST') metrics.push(`LCP: ${(lcp.percentile   / 1000).toFixed(1)}s`);
    if (inp  && inp.category  !== 'FAST') metrics.push(`INP: ${inp.percentile}ms`);
    if (cls  && cls.category  !== 'FAST') metrics.push(`CLS: ${(cls.percentile   / 100).toFixed(3)}`);
    if (fcp  && fcp.category  !== 'FAST') metrics.push(`FCP: ${(fcp.percentile   / 1000).toFixed(1)}s`);
    if (ttfb && ttfb.category !== 'FAST') metrics.push(`TTFB: ${(ttfb.percentile / 1000).toFixed(1)}s`);

    const def = tr.issue.psiCwvFailed(cwvFailed);
    issues.push({
      id:       'psi-cwv-failed',
      category: 'performance',
      priority: cwvFailed ? 'critical' : 'urgent',
      title:    def.title,
      problem:  def.problem + (metrics.length ? ` Metrics below threshold: ${metrics.join(', ')}.` : ''),
      recommendations: def.recommendations,
      estimateHours: [0, 0],
      data: { overall: exp.overall_category, metrics },
    });
  }

  return issues;
}

// ─── Detected Library / Outdated Library Rules ────────────────────────────────

const OUTDATED_LIBS: Record<string, { reason: string }> = {
  'jQuery':         { reason: 'jQuery 1.x has critical security vulnerabilities. Update to 3.x or rewrite to vanilla JS.' },
  'Babel Polyfill': { reason: 'babel-polyfill 6.x is deprecated since 2018. Replace with core-js 3 with browser targeting (@babel/preset-env + browserslist).' },
  'Glide.js':       { reason: 'Glide.js 3.2.x is from 2019. Consider upgrading or replacing with Swiper/Splide.' },
  'Moment.js':      { reason: 'Moment.js is in maintenance mode. Replace with date-fns or day.js (significantly smaller).' },
};

function libraryRules(dom: DomResult, tr: Translations): AuditIssue[] {
  const issues: AuditIssue[] = [];
  if (!dom.scripts.detected?.length) return issues;

  const outdated: Array<{ name: string; version: string | null; src: string; reason: string }> = [];

  for (const lib of dom.scripts.detected) {
    const rule = OUTDATED_LIBS[lib.name];
    if (!rule) continue;

    const major = lib.version ? parseInt(lib.version.split('.')[0], 10) : null;
    const isOutdated =
      (lib.name === 'jQuery'         && major !== null && major < 2)  ||
      (lib.name === 'Babel Polyfill' && major !== null && major < 7)  ||
      (lib.name === 'Glide.js'       && major !== null && major <= 3) ||
      (lib.name === 'Moment.js');

    if (isOutdated) {
      outdated.push({ name: lib.name, version: lib.version, src: lib.src, reason: rule.reason });
    }
  }

  if (outdated.length) {
    const libStr = outdated.map(l => `${l.name}${l.version ? ' ' + l.version : ''}`).join(', ');
    const def = tr.issue.domOutdatedLibs(libStr);
    issues.push({
      id:       'dom-outdated-libs',
      category: 'wordpress',
      priority: 'urgent',
      title:    def.title,
      problem:  def.problem,
      recommendations: [...def.recommendations, ...outdated.map(l => `${l.name}: ${l.reason}`)],
      estimateHours: [2, 5],
      data: { outdated },
    });
  }

  return issues;
}

// ─── Plugin-specific Security Rules ───────────────────────────────────────────

type PluginRuleKey = 'smtp' | 'devtools' | 'risky';

const RISKY_PLUGINS: Array<{
  pattern:         RegExp;
  key:             PluginRuleKey;
  recommendations: string[];
  priority:        Priority;
  hours:           [number, number];
}> = [
  {
    pattern: /easy-wp-smtp|wp-smtp|smtp-mailer|post-smtp/i,
    key:     'smtp',
    priority: 'urgent',
    recommendations: [
      'Verify SMTP configuration (TLS, port 587 or 465).',
      'Store SMTP credentials as constants in wp-config.php or env vars — not in the database.',
      'Configure SPF, DKIM, and DMARC DNS records for the domain.',
    ],
    hours: [1, 2],
  },
  {
    pattern: /yoast-test-helper|show-current-template|what-the-file|debug-bar|log-deprecated-notices/i,
    key:     'devtools',
    priority: 'critical',
    recommendations: [
      'Immediately deactivate and remove developer plugins from production.',
      'Use debug plugins only locally or on staging.',
      'Review the active plugin list and remove all unused plugins.',
    ],
    hours: [0.5, 1],
  },
  {
    pattern: /ultimate-member/i,
    key:     'risky',
    priority: 'urgent',
    recommendations: [
      'Verify the installed version of Ultimate Member is up to date.',
      'Configure vulnerability alerts (Patchstack, Wordfence).',
      'If the plugin is not actively used — remove it.',
    ],
    hours: [0.5, 1],
  },
];

function pluginRules(sec: SecurityResult, tr: Translations): AuditIssue[] {
  const issues: AuditIssue[] = [];
  const plugins = sec.wordpress.detectedPlugins;
  if (!plugins.length) return issues;

  const slugStr = plugins.map(p => p.slug).join(' ');

  for (const rule of RISKY_PLUGINS) {
    if (!rule.pattern.test(slugStr)) continue;
    const matched = plugins.filter(p => rule.pattern.test(p.slug)).map(p => p.slug);

    const info =
      rule.key === 'smtp'    ? tr.issue.pluginSmtp() :
      rule.key === 'devtools' ? tr.issue.pluginDevtools() :
      tr.issue.pluginRisky();

    issues.push({
      id:       `wp-plugin-risky-${matched[0]?.slice(0, 20).replace(/\s/g, '-') ?? 'unknown'}`,
      category: 'security',
      priority: rule.priority,
      title:    `${info.title}: ${matched.join(', ')}`,
      problem:  info.problem,
      recommendations: rule.recommendations,
      estimateHours: rule.hours,
      data: { plugins: matched },
    });
  }

  return issues;
}

// ─── Utility ──────────────────────────────────────────────────────────────────

function ms(ms: number): string {
  return ms >= 1000 ? `${(ms / 1000).toFixed(1)} s` : `${Math.round(ms)} ms`;
}
