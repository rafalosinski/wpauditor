// ─── Priority & Categories ────────────────────────────────────────────────────

export type Priority = 'critical' | 'urgent' | 'normal' | 'info';
export type PriorityLabel = 'Krytyczny' | 'Pilny' | 'Normalny' | 'Info';

export const PRIORITY_LABEL: Record<Priority, PriorityLabel> = {
  critical: 'Krytyczny',
  urgent:   'Pilny',
  normal:   'Normalny',
  info:     'Info',
};

export type AuditCategory =
  | 'performance'
  | 'security'
  | 'accessibility'
  | 'seo'
  | 'pwa'
  | 'best-practices'
  | 'wordpress';

// ─── Branding ─────────────────────────────────────────────────────────────────

/** Client-specific visual branding applied to PDF / HTML reports */
export interface BrandingConfig {
  /** Primary accent color — section numbers, info highlights, cover label/URL.
   *  Accepts any valid CSS color string (hex, rgb, hsl).  Default: #63b3ed */
  accentColor?:     string;
  /** Cover page gradient — start color.  Default: #0f172a */
  coverFrom?:       string;
  /** Cover page gradient — end color.  Default: #1e3a5f */
  coverTo?:         string;
  /** Main text color on the cover (title, bullets).  Default: #ffffff */
  coverTextColor?:  string;
  /** Muted/secondary text on cover (client name, date).  Default: #a0aec0 */
  coverMutedColor?: string;
  /** Background color for table headers and sprint headers.  Default: #2d3748 */
  tableHeadBg?:     string;
  /** Text color for table headers.  Default: #ffffff */
  tableHeadText?:   string;
  /** Logo shown in the top-right of the cover page.
   *  Use a base64 data URI (data:image/png;base64,...) or an absolute URL.
   *  Recommended: PNG/SVG, max 200×60 px. */
  logoUrl?:         string;
  /** Override the footer label.  Default: "WP Auditor — Poufne" */
  auditorLabel?:    string;
}

// ─── Audit Configuration ──────────────────────────────────────────────────────

export interface AuditConfig {
  url?:  string;    // single URL — backward compat; prefer urls[]
  urls?: string[];  // multiple URLs (takes precedence over url)
  siteName?:    string;
  clientName?:  string;
  preparedFor?: string;   // alias for clientName (matches reference tool)
  siteLabel?:   string;   // alias for siteName
  concurrency?: number;   // max parallel URL audits (default: 1)
  psiApiKey?: string;           // Google PageSpeed Insights API key (legacy — prefer psi.apiKey)
  categories: {
    performance:    boolean;
    security:       boolean;
    accessibility:  boolean;
    seo:            boolean;
    pwa:            boolean;
    wordpress:      boolean;
  };
  thresholds: {
    performanceScore:   number; // 0–100, default 90
    accessibilityScore: number;
    seoScore:           number;
    lcp:                number; // ms, default 2500
    fcp:                number; // ms, default 1800
    tbt:                number; // ms, default 200
    cls:                number; // default 0.1
    ttfb:               number; // ms, default 800
  };
  report: {
    format:             ('pdf' | 'html' | 'json')[];
    outputDir:          string;
    locale:             'pl' | 'en';
    includeScreenshots: boolean;
    includePricing:     boolean;
  };
  lighthouse: {
    onlyCategories:     string[];
    throttling:         'mobile' | 'desktop' | 'none';
    runs:               number;  // average over N runs
    mobile?:            boolean; // run mobile Lighthouse (default: true)
    desktop?:           boolean; // run desktop Lighthouse (default: true)
    saveRawJson?:       boolean; // save full raw Lighthouse JSON alongside report
  };
  /** HTTP/HTTPS collector settings */
  http?: {
    enabled?:   boolean;
    timeoutMs?: number;  // request timeout in ms (default: 15000)
  };
  /** PageSpeed Insights / CrUX settings */
  psi?: {
    enabled?: boolean;
    apiKey?:  string;
    mobile?:  boolean;
    desktop?: boolean;
  };
  /** SSL/TLS collector toggle */
  ssl?: {
    enabled?: boolean;
  };
  /** DNS email record checks toggle */
  dns?: {
    enabled?: boolean;
  };
  /** Puppeteer DOM / page analytics toggle */
  pageAnalytics?: {
    enabled?: boolean;
  };
  /** WPScan integration (requires separate WPScan install + API token) */
  wpscan?: {
    enabled?:   boolean;
    apiToken?:  string;
  };
  /** Static code analysis (PHP) — requires repo access */
  staticAnalysis?: {
    enabled?:    boolean;
    summary?:    string;  // user-provided findings summary
    scopeNote?:  string;  // what was / was not in scope
  };
  /** Client-specific visual branding for PDF/HTML reports */
  branding?: BrandingConfig;
  /** Optional AI narrative generation */
  narrative?: {
    enabled?:      boolean;
    /** 'claude' and 'anthropic' are equivalent; 'deepseek' uses OpenAI-compat API */
    provider:      'claude' | 'anthropic' | 'deepseek';
    apiKey?:       string;
    model?:        string;
    temperature?:  number;  // default: 0.3
    maxTokens?:    number;  // default: 2048
    emitMarkdown?: boolean; // save .narrative.md  (default: true)
    emitHtml?:     boolean; // save .narrative.html (default: true)
    emitPdf?:      boolean; // embed narrative page in PDF report (default: false)
  };
}

export const DEFAULT_CONFIG: Omit<AuditConfig, 'url' | 'urls'> = {
  categories: {
    performance:   true,
    security:      true,
    accessibility: true,
    seo:           true,
    pwa:           false,
    wordpress:     true,
  },
  thresholds: {
    performanceScore:   90,
    accessibilityScore: 85,
    seoScore:           80,
    lcp:                2500,
    fcp:                1800,
    tbt:                200,
    cls:                0.1,
    ttfb:               800,
  },
  report: {
    format:             ['pdf', 'json'],
    outputDir:          './reports',
    locale:             'pl',
    includeScreenshots: true,
    includePricing:     true,
  },
  lighthouse: {
    onlyCategories: ['performance', 'accessibility', 'best-practices', 'seo', 'pwa'],
    throttling:     'mobile',
    runs:           1,
    mobile:         true,
    desktop:        true,
    saveRawJson:    false,
  },
  http:          { enabled: true,  timeoutMs: 15000 },
  psi:           { enabled: false, mobile: true, desktop: true },
  ssl:           { enabled: true },
  dns:           { enabled: true },
  pageAnalytics: { enabled: true },
  wpscan:        { enabled: false },
  concurrency:   1,
};

// ─── Collector Results ────────────────────────────────────────────────────────

/** Raw data returned by the Lighthouse collector */
export interface LighthouseResult {
  scores: {
    performance:   number | null;
    accessibility: number | null;
    bestPractices: number | null;
    seo:           number | null;
    pwa:           number | null;
  };
  metrics: {
    fcp:  number | null; // ms
    lcp:  number | null; // ms
    tbt:  number | null; // ms
    cls:  number | null;
    si:   number | null; // ms Speed Index
    tti:  number | null; // ms Time to Interactive
  };
  audits: Record<string, LighthouseAuditItem>;
  runUrl: string;
  fetchTime: string;
  lighthouseVersion: string;
  userAgent: string;
  environment: 'mobile' | 'desktop';
}

// Lighthouse details — common item shapes returned in audit.details.items
export interface LhNodeItem {
  type:      'node';
  snippet:   string;      // HTML snippet, e.g. '<img src="...">'
  selector:  string;      // CSS selector
  nodeLabel: string;
  explanation?: string;
}
export interface LhUrlItem {
  type:  'url';
  value: string;
}
export interface LhSourceLocationItem {
  type:     'source-location';
  url:      string;
  line:     number;
  column:   number;
  original?: { url: string; line: number; column: number };
}
export type LhTableItem = Record<string, unknown> & {
  url?:           string;
  wastedBytes?:   number;
  wastedMs?:      number;
  totalBytes?:    number;
  transferSize?:  number;
  blockingTime?:  number;
  subItems?:      { type: 'subitems'; items: LhNodeItem[] };
  node?:          LhNodeItem;
};

export interface LighthouseDetails {
  type:     'table' | 'list' | 'opportunity' | 'criticalrequestchain' | 'debugdata';
  items:    LhTableItem[];
  headings?: unknown[];
  summary?:  { wastedMs?: number; wastedBytes?: number };
}

export interface LighthouseAuditItem {
  id:               string;
  title:            string;
  description:      string;
  score:            number | null;
  scoreDisplayMode: string;
  displayValue?:    string;
  details?:         LighthouseDetails;
  numericValue?:    number;
  numericUnit?:     string;
}

// ─── WPScan API result ────────────────────────────────────────────────────────

export interface WpscanVulnerability {
  id:           string;
  title:        string;
  created_at:   string;
  updated_at?:  string;
  published_at?: string;
  cvss?: {
    score:  number;
    vector: string;
  };
  references?: {
    cve?:        string[];
    url?:        string[];
    metasploit?: string[];
  };
  fixed_in?: string | null;
}

export interface WpscanPluginEntry {
  slug:    string;
  name?:   string;
  version: string | null;
  vulns:   WpscanVulnerability[];
}

export interface WpscanResult {
  wpCoreVulns:   WpscanVulnerability[];
  pluginVulns:   WpscanPluginEntry[];
  themeVulns:    WpscanPluginEntry[];
  totalVulns:    number;
  criticalVulns: number;   // CVSS >= 7.0
  highVulns:     number;   // CVSS 4.0–6.9
  error?:        string;
}

/** Raw data from PageSpeed Insights API (CrUX real-user data) */
export interface PageSpeedResult {
  originLoadingExperience?: {
    metrics: {
      LARGEST_CONTENTFUL_PAINT_MS?:   CrUXMetric;
      FIRST_INPUT_DELAY_MS?:          CrUXMetric;
      CUMULATIVE_LAYOUT_SHIFT_SCORE?: CrUXMetric;
      FIRST_CONTENTFUL_PAINT_MS?:     CrUXMetric;
      INTERACTION_TO_NEXT_PAINT?:     CrUXMetric;
      EXPERIMENTAL_TIME_TO_FIRST_BYTE?: CrUXMetric;
    };
    overall_category: 'FAST' | 'AVERAGE' | 'SLOW';
  };
  id: string;
  error?: string;
}

export interface CrUXMetric {
  percentile: number;
  category:   'FAST' | 'AVERAGE' | 'SLOW';
  distributions: Array<{ min: number; max?: number; proportion: number }>;
}

/** Raw data from the Security collector */
export interface SecurityResult {
  url:           string;
  finalUrl:      string;
  statusCode:    number;
  redirectChain: string[];

  headers: {
    raw:                    Record<string, string>;
    contentSecurityPolicy:  string | null;
    strictTransportSecurity: string | null;
    xFrameOptions:          string | null;
    xContentTypeOptions:    string | null;
    referrerPolicy:         string | null;
    permissionsPolicy:      string | null;
    crossOriginOpenerPolicy: string | null;
    xPoweredBy:             string | null;
    server:                 string | null;
  };

  wordpress: {
    isWordPress:        boolean;
    versionExposed:     string | null;   // WP version from meta generator
    generatorMeta:      string | null;   // full meta generator content string
    loginPageAccessible: boolean;
    xmlrpcAccessible:   boolean;
    restApiUserEnum:    boolean;         // /wp-json/wp/v2/users returns data without auth
    readmeExposed:      boolean;
    licenseExposed:     boolean;
    debugLogExposed:    boolean;
    directoryListing:   boolean;         // wp-content/uploads/ lists files
    detectedPlugins:    DetectedPlugin[];
    detectedTheme:      string | null;
    wpApiNamespaces:    string[];
  };

  ssl: SslResult;
  dns: DnsResult;
}

export interface DetectedPlugin {
  slug:    string;
  version: string | null;
  source:  'rest-api' | 'script-src' | 'style-src' | 'meta';
}

export interface SslResult {
  valid:          boolean;
  issuer:         string | null;
  validFrom:      string | null;
  validTo:        string | null;
  daysUntilExpiry: number | null;
  protocol:       string | null;       // TLSv1.2, TLSv1.3
  error:          string | null;
}

export interface DnsResult {
  hasSPF:    boolean;
  hasDMARC:  boolean;
  hasMX:     boolean;
  spfRecord: string | null;
  dmarcRecord: string | null;
}

/** Raw data from DOM / Puppeteer collector */
export interface DomResult {
  url:       string;
  finalUrl:  string;
  title:     string | null;
  metaDescription: string | null;

  images: {
    total:             number;
    withoutLazy:       number;
    usingJsLazy:       number;
    withoutDimensions: number;
    withoutAlt:        number;
    notWebP:           number;
    total_size_kb:     number | null;
    /** First N images missing lazy (src or data-src) */
    withoutLazySamples:  string[];
    /** First N images missing width/height */
    withoutDimSamples:   string[];
    /** First N images missing alt */
    withoutAltSamples:   string[];
  };

  scripts: {
    total:              number;
    external:           number;
    withDefer:          number;
    withAsync:          number;
    blocking:           number;
    duplicates:         DuplicateScript[];
    detected:           DetectedScript[];
    /** First N blocking script URLs */
    blockingSamples:    string[];
  };

  styles: {
    total:    number;
    external: number;
    blocking: number;
  };

  links: {
    total:    number;
    broken:   number;
    external: number;
    noopener: number; // links with target=_blank missing rel=noopener
  };

  console: {
    errors:   number;
    warnings: number;
    messages: string[];
  };

  screenshots: {
    desktop: string | null; // base64 PNG
    mobile:  string | null;
  };

  thirdPartyRequests: ThirdPartyRequest[];
  resourceSummary:    ResourceSummary;
}

export interface DuplicateScript {
  src:   string;
  count: number;
}

export interface DetectedScript {
  name:    string;
  version: string | null;
  src:     string;
}

export interface ThirdPartyRequest {
  domain:       string;
  requestCount: number;
  transferSize: number; // bytes
  blockingTime: number; // ms
}

export interface ResourceSummary {
  totalRequests:    number;
  totalTransferKB:  number;
  byType: {
    script:   { requests: number; transferKB: number };
    stylesheet: { requests: number; transferKB: number };
    image:    { requests: number; transferKB: number };
    font:     { requests: number; transferKB: number };
    other:    { requests: number; transferKB: number };
  };
}

// ─── Rule Engine Output ───────────────────────────────────────────────────────

export interface AuditIssue {
  id:              string;
  category:        AuditCategory;
  priority:        Priority;
  title:           string;
  problem:         string;
  recommendations: string[];
  estimateHours?:  [number, number]; // [min, max]
  data?:           Record<string, unknown>;
  passed?:         boolean; // positive finding (no issue)
}

// ─── Static Analysis ─────────────────────────────────────────────────────────

export interface StaticAnalysisResult {
  enabled:    boolean;
  note?:      string;
  summary?:   string;  // user-provided analysis summary (filled after manual review)
  scopeNote?: string;  // what was / was not in scope
}

// ─── Per-URL audit result (used for multi-URL support) ───────────────────────

export interface UrlAuditResult {
  url:       string;
  finalUrl:  string;
  lighthouse: {
    mobile:  LighthouseResult | null;
    desktop: LighthouseResult | null;
  };
  pagespeed:  PageSpeedResult | null;
  wpscan:     WpscanResult | null;
  security:   SecurityResult | null;
  dom:        DomResult | null;
  issues:     AuditIssue[];
  errors:     string[]; // collection errors for this URL
  sections: {
    performance:   AuditIssue[];
    security:      AuditIssue[];
    accessibility: AuditIssue[];
    seo:           AuditIssue[];
    wordpress:     AuditIssue[];
    bestPractices: AuditIssue[];
    pwa:           AuditIssue[];
  };
}

// ─── Final Report ─────────────────────────────────────────────────────────────

export interface AuditReport {
  meta: {
    schemaVersion: string;   // bump when breaking changes in report structure
    url:           string;   // primary URL (first in list)
    finalUrl:      string;
    siteName:      string;
    clientName:    string;
    auditor:       string;
    generatedAt:   string;
    auditDuration: number; // ms
    locale:        'pl' | 'en'; // report output language
    multiUrl:      boolean; // true when auditing more than one URL
    urlCount:      number;
    dataCoverage: {
      lighthouse: boolean;
      pagespeed:  boolean;
      dom:        boolean;
      security:   boolean;
    };
  };
  summary: {
    totalIssues:    number;
    critical:       number;
    urgent:         number;
    normal:         number;
    passed:         number;
    overallScore:   number; // 0–100 composite
  };
  // Per-URL results — full data for each audited URL
  urlResults: UrlAuditResult[];
  // Flat fields — primary URL's data (first URL), kept for template backward compat
  lighthouse: {
    mobile:  LighthouseResult | null;
    desktop: LighthouseResult | null;
  };
  pagespeed:  PageSpeedResult | null;
  security:   SecurityResult | null;
  dom:        DomResult | null;
  // Aggregated across all URLs
  issues:         AuditIssue[];
  sections: {
    performance:   AuditIssue[];
    security:      AuditIssue[];
    accessibility: AuditIssue[];
    seo:           AuditIssue[];
    wordpress:     AuditIssue[];
    bestPractices: AuditIssue[];
    pwa:           AuditIssue[];
  };
  staticAnalysis: StaticAnalysisResult;
  roadmap: RoadmapSprint[];
  /** Quick-access block for dashboards, narrative prompts, and machine consumers */
  highlights: {
    urlsWithCriticalFindings: string[];
    criticalPreview: Array<{ id: string; url: string; title: string; category: string }>;
  };
  /** Visual branding overrides applied in the PDF/HTML template */
  brand?: BrandingConfig;
  /** Optional AI narrative (Markdown/HTML); present when narrative generation ran */
  narrative?: {
    provider:     string;    // 'claude' | 'deepseek'
    model:        string;
    generatedAt:  string;    // ISO timestamp
    markdown:     string;
    html:         string;
  };
}

export interface RoadmapSprint {
  name:  string;
  goal:  string;
  minH:  number;
  maxH:  number;
  tasks: Array<{ title: string; priority: Priority; hours: [number, number] | null }>;
}
