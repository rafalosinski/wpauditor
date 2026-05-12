/**
 * WP Auditor — i18n translations
 * Supported locales: 'pl' (Polish) and 'en' (English)
 *
 * Usage:
 *   import { getT } from './i18n/translations.js';
 *   const tr = getT('en');
 *   tr.tpl.technicalReport  // "Technical Report"
 *   tr.issue.perfTtfb.title('800 ms')  // "Slow Time to First Byte (TTFB: 800 ms)"
 */

export type Locale = 'pl' | 'en';

// ─── Template (UI chrome) strings ────────────────────────────────────────────

export interface TemplateTranslations {
  // Cover
  technicalReport:      string;
  auditDate:            string;
  auditTime:            string;
  overallScore:         string;

  // TOC
  executiveSummary:     string;
  toc1:                 string;
  toc2:                 string;
  toc2a:                string;
  toc3:                 string;
  toc4:                 string;
  toc5:                 string;
  tocIssues:            string;   // Localized label for the per-section issue count in the TOC

  // Summary section header
  summaryNum:           string;
  summaryTitle:         string;
  cardCritical:         string;
  cardUrgent:           string;
  cardNormal:           string;
  cardPassed:           string;

  // Data coverage
  dataCoverage:         string;
  dataSecurityHttp:     string;

  // Multi-URL note
  multiUrlNote:         (url: string, count: number) => string;

  // Metrics table
  metricCol:            string;
  mobileCol:            string;
  desktopCol:           string;
  thresholdGood:        string;

  // CrUX table
  cruxTitle:            string;
  cruxSub:              string;
  cruxMetricCol:        string;
  cruxValueCol:         string;
  cruxRatingCol:        string;

  // Area table
  areaTableTitle:       string;
  areaColArea:          string;
  areaColRating:        string;
  areaColComment:       string;
  areaMobilePerf:       string;
  areaDesktopPerf:      string;
  areaCwv:              string;
  areaSecurity:         string;
  areaAccessibility:    string;
  areaSeo:              string;
  areaSecNeedsWork:     string;
  areaSecToVerify:      string;
  areaSecGood:          string;
  areaSecProblems:      (n: number) => string;
  areaWpProblems:       (n: number) => string;

  // Flat priority table
  flatTableTitle:       string;
  flatColNum:           string;
  flatColProblem:       string;
  flatColPriority:      string;
  flatColEstimate:      string;

  // Third-party
  thirdPartyTitle:      string;
  thirdPartySub:        string;
  thirdPartyColDomain:  string;
  thirdPartyColPurpose: string;
  thirdPartyColReqs:    string;
  thirdPartyColTransfer:string;

  // Detected assets
  detectedLibraries:    string;
  detectedPlugins:      string;

  // Section headers
  sec1num:              string;
  sec1title:            string;
  sec2num:              string;
  sec2title:            string;
  sec2anum:             string;
  sec2atitle:           string;
  sec3num:              string;
  sec3title:            string;
  sec4num:              string;
  sec4title:            string;
  sec5num:              string;
  sec5title:            string;

  // Issue card labels
  problemLabel:         string;
  recsLabel:            string;

  // Roadmap
  roadmapNum:           string;
  roadmapTitle:         string;
  roadmapTotalEst:      (hours: string) => string;
  roadmapNote:          string;

  // Static analysis
  staticNum:            string;
  staticTitle:          string;
  staticSasAvailable:   string;
  staticDisabledH:      string;
  staticDisabledBody:   string;
  staticDisabledItems:  string[];
  staticDisabledNote:   string;

  // Methodology
  methNum:              string;
  methTitle:            string;
  methColMethod:        string;
  methColScope:         string;
  methColLimits:        string;
  methRows:             Array<{ method: string; scope: string; limits: string }>;
  methLegal:            string;

  // Next steps
  nextNum:              string;
  nextTitle:            string;
  nextSteps:            Array<{ title: string; body: string }>;
  nextRoadmapRef:       (hours: string) => string;

  // Footer
  footerGenerated:      string;
  footerAuditTime:      string;
  footerConfidential:   (client: string) => string;

  // Cover extras
  introPreparedFor:     string;
  coverLogoAlt:         string;   // Cover page: localized alt text for optional client logo
  coverPagesLabel:      string;
  coverPagesAnd:        string;

  // TOC
  tocTitle:             string;

  // Intro / Audit scope section
  introTitle:           string;
  introBodyPre:         string;
  introBodyPost:        string;

  // Intro chips
  chipHttp:             string;
  chipLighthouse:       string;
  chipDom:              string;
  chipCrux:             string;
  chipWp:               string;
  chipDate:             string;

  // Resource strip labels
  resRequests:          string;
  resTransfer:          string;
  resImages:            string;
  resScripts:           string;
  resThirdParty:        string;
  resPlugins:           string;

  // CrUX extras
  cruxOverall:          string;
}

// ─── Issue content ─────────────────────────────────────────────────────────

export interface IssueDef {
  title:           string;
  problem:         string;
  recommendations: string[];
}

export interface IssueTranslations {
  // ── Performance ─────────────────────────────────────────────────────────
  perfScoreLow:      (mobile: number, desktop: number | null, threshold: number) => IssueDef;
  perfTtfb:          (ttfb: string, threshold: string) => IssueDef;
  perfLcp:           (lcp: string, threshold: string, element: string | null, isLazy: boolean, lazyNode: string | null) => IssueDef;
  perfTbt:           (tbt: string, threshold: string) => IssueDef;
  perfCls:           (cls: string, threshold: string) => IssueDef;
  perfRenderBlocking:(display: string, count: number, jsBlocking: string[], cssBlocking: string[]) => IssueDef;
  perfUnusedJs:      (display: string, topUrl: string | null, topKb: number) => IssueDef;
  perfUnusedCss:     (display: string, topUrl: string | null, topKb: number) => IssueDef;
  perfFontDisplay:   () => IssueDef;
  perfCacheTtl:      (display: string, count: number) => IssueDef;
  perfLegacyJs:      (display: string) => IssueDef;
  perfImages:        (totalKb: number, topUrl: string | null, topKb: number) => IssueDef;

  // ── Security ────────────────────────────────────────────────────────────
  secHeadersMissing: (missing: string[]) => IssueDef;
  secServerExposure: (server: string | null, xpb: string | null) => IssueDef;
  secSslInvalid:     (error: string) => IssueDef;
  secSslExpiring:    (days: number, validTo: string | null) => IssueDef;
  secSslOldProtocol: (proto: string) => IssueDef;
  secDnsSPF:         () => IssueDef;
  secDnsDMARC:       () => IssueDef;

  // ── WordPress ───────────────────────────────────────────────────────────
  wpLoginExposed:    () => IssueDef;
  wpXmlrpc:          () => IssueDef;
  wpVersionExposed:  (ver: string) => IssueDef;
  wpUserEnum:        () => IssueDef;
  wpApiNamespaces:   (total: number, plugins: number) => IssueDef;
  wpReadme:          () => IssueDef;
  wpDebugLog:        () => IssueDef;
  wpLicenseExposed:  () => IssueDef;
  wpDirectoryListing:() => IssueDef;
  wpVersionHidden:   () => IssueDef;

  // ── DOM ─────────────────────────────────────────────────────────────────
  domLazyLoading:    (without: number, total: number) => IssueDef;
  domImageDimensions:(count: number) => IssueDef;
  domWebP:           (notWebP: number, total: number) => IssueDef;
  domDuplicateScripts:(count: number) => IssueDef;
  domBlockingScripts:(blocking: number, total: number) => IssueDef;
  domAltMissing:     (count: number) => IssueDef;
  domNoopener:       (count: number) => IssueDef;
  domConsoleErrors:  (count: number) => IssueDef;
  domOutdatedLibs:   (libs: string) => IssueDef;

  // ── A11y ────────────────────────────────────────────────────────────────
  a11yScore:         (score: number, failCount: number) => IssueDef;
  a11yAudits:        Record<string, string>;   // lh audit id → Polish/English title

  // ── SEO ─────────────────────────────────────────────────────────────────
  seoScore:          (score: number) => IssueDef;
  seoMetaDesc:       () => IssueDef;
  seoDocTitle:       () => IssueDef;
  seoLinkText:       () => IssueDef;
  seoCrawlable:      () => IssueDef;
  seoHreflang:       () => IssueDef;
  seoRobotsTxt:      (details: string) => IssueDef;

  // ── Best Practices ──────────────────────────────────────────────────────
  bpScore:           (score: number) => IssueDef;

  // ── PSI / CrUX ──────────────────────────────────────────────────────────
  psiCwvFailed:      (failed: boolean) => IssueDef;

  // ── Plugin risks ────────────────────────────────────────────────────────
  pluginSmtp:        () => { title: string; problem: string };
  pluginDevtools:    () => { title: string; problem: string };
  pluginRisky:       () => { title: string; problem: string };
}

// ─── Roadmap sprint names ─────────────────────────────────────────────────

export interface SprintTranslations {
  s1name: string; s1goal: string;
  s2name: string; s2goal: string;
  s3name: string; s3goal: string;
}

// ─── Label helpers ────────────────────────────────────────────────────────

export interface LabelTranslations {
  priority: { critical: string; urgent: string; normal: string; info: string };
  area:     { good: string; warn: string; bad: string; na: string };
  crux:     { FAST: string; AVERAGE: string; SLOW: string };
  staticAnalysisNote: string;
  /** Intro-header strings for per-URL / per-item recommendation lists */
  list: {
    unusedFiles:     string;
    cacheOwn:        string;
    cacheExt:        string;
    legacyFiles:     string;
    imgToOptimize:   string;
    lazyAddTo:       string;
    imgNeedDims:     string;
    blockingScripts: string;
    altMissing:      string;
    a11yIssues:      (n: number) => string;
    a11yCheck:       (title: string) => string;
    moreItems:       (n: number) => string;
  };
}

// ─── Full translation bundle ──────────────────────────────────────────────

export interface Translations {
  tpl:    TemplateTranslations;
  issue:  IssueTranslations;
  sprint: SprintTranslations;
  label:  LabelTranslations;
}

// ═════════════════════════════════════════════════════════════════════════════
//  POLISH
// ═════════════════════════════════════════════════════════════════════════════

const PL_ISSUE: IssueTranslations = {
  perfScoreLow: (mobile, desktop, threshold) => ({
    title:    `Niski wynik Lighthouse Performance (Mobile: ${mobile}/100${desktop != null ? `, Desktop: ${desktop}/100` : ''})`,
    problem:  `Wynik Lighthouse Performance na urządzeniach mobilnych wynosi ${mobile}/100 (próg „dobry": ${threshold}+). ` +
              (mobile < 50 ? 'Strona plasuje się w kategorii „słaba wydajność" (0–49). ' : '') +
              'Problemy z wydajnością bezpośrednio wpływają na wskaźniki SEO i konwersji.',
    recommendations: [
      'Wdrożyć wszystkie rekomendacje z sekcji Performance kompleksowo — efekt widoczny po całościowym wdrożeniu.',
      'Uruchamiać Lighthouse regularnie po każdej zmianie (CI/CD).',
    ],
  }),
  perfTtfb: (ttfb, threshold) => ({
    title:    `Wolny Time to First Byte (TTFB: ${ttfb})`,
    problem:  `TTFB wynosi ${ttfb} — wartość „dobra" wg Google to poniżej ${threshold}. Prawdopodobne przyczyny: brak Page Cache, wolne zapytania do bazy, brak CDN.`,
    recommendations: [
      'Włączyć lub zweryfikować konfigurację Page Cache (W3 Total Cache / WP Rocket).',
      'Włączyć Object Cache (Redis lub Memcached) jeśli hosting na to pozwala.',
      'Zidentyfikować wolne zapytania do bazy danych za pomocą Query Monitor.',
      'Wdrożyć CDN (np. Cloudflare) w celu skrócenia czasu odpowiedzi.',
    ],
  }),
  perfLcp: (lcp, threshold, element, isLazy, lazyNode) => {
    const recs: string[] = [];
    if (element) {
      recs.push(`Element LCP: ${element}`);
      recs.push('→ Dodaj do niego fetchpriority="high" oraz upewnij się, że NIE ma loading="lazy".');
    } else {
      recs.push('Zidentyfikować element LCP w DevTools (Performance → LCP) i nadać mu fetchpriority="high".');
    }
    if (lazyNode) recs.push(`⚠ Element LCP ma loading="lazy" — natychmiast usuń ten atrybut: ${lazyNode}`);
    recs.push(
      'Dodać preload dla obrazka LCP w <head>: <link rel="preload" as="image" href="[URL obrazka LCP]" fetchpriority="high">',
      'Upewnić się, że obraz LCP jest w formacie WebP i ma odpowiednie rozmiary.',
      'Zredukować TTFB — każda sekunda TTFB to sekunda opóźnienia LCP.',
    );
    return {
      title:    `Wolny Largest Contentful Paint (LCP: ${lcp})`,
      problem:  `LCP wynosi ${lcp} — próg „dobry" to poniżej ${threshold}. ` +
                (element ? `Element LCP: ${element.split(' — ')[0]}. ` : '') +
                (isLazy ? '⚠ Element LCP ma loading="lazy" — bezpośrednia przyczyna wolnego LCP. ' : '') +
                'Slow LCP: lazy-loading elementu LCP, brak preload, nieoptymalizowany obraz lub wolny TTFB.',
      recommendations: recs,
    };
  },
  perfTbt: (tbt, threshold) => ({
    title:    `Wysoki Total Blocking Time (TBT: ${tbt})`,
    problem:  `TBT wynosi ${tbt} — próg „dobry" to poniżej ${threshold}. Wysoki TBT oznacza, że wątek główny jest blokowany przez długo wykonujące się skrypty JS, co degraduje responsywność (INP).`,
    recommendations: [
      'Audyt które skrypty są potrzebne na danej podstronie i ładować je warunkowo.',
      'Skrypty third-party ładować z atrybutem defer lub async.',
      'Rozważyć Code Splitting — ładowanie tylko kodu potrzebnego na danej stronie.',
      'Usunąć nieużywany JavaScript (Lighthouse wskazuje konkretne pliki).',
    ],
  }),
  perfCls: (cls, threshold) => ({
    title:    `Wysoki Cumulative Layout Shift (CLS: ${cls})`,
    problem:  `CLS wynosi ${cls} — próg „dobry" to poniżej ${threshold}. Elementy strony przesuwają się podczas ładowania.`,
    recommendations: [
      'Dodać atrybuty width i height do wszystkich elementów <img> i <video>.',
      'Unikać dynamicznego wstawiania treści powyżej fold.',
      'Używać CSS aspect-ratio lub padding-top trick dla kontenerów mediów.',
    ],
  }),
  perfRenderBlocking: (_display, count, jsBlocking, cssBlocking) => {
    const recs: string[] = [];
    if (jsBlocking.length) recs.push(`Skrypty JS blokujące renderowanie (dodaj defer lub async):`, ...jsBlocking.map(u => `  → ${u}`));
    if (cssBlocking.length) recs.push(`Arkusze CSS blokujące renderowanie (rozważ Critical CSS inline):`, ...cssBlocking.map(u => `  → ${u}`));
    if (!jsBlocking.length && !cssBlocking.length) recs.push('Dodać defer lub async do skryptów JS ładowanych w <head>.');
    recs.push(
      'Przenieść krytyczny CSS inline (<style> w <head>), resztę ładować z media="print" onload.',
      'Skrypty third-party (GTM, analytics, chat widgety) — zawsze defer.',
    );
    return {
      title:    `Zasoby blokujące renderowanie (${count} zasobów)`,
      problem:  `Lighthouse wykrył ${count || 'kilka'} zasobów CSS/JS blokujących renderowanie. Przeglądarka nie może wyrenderować strony, dopóki nie pobierze i nie wykona tych plików.`,
      recommendations: recs,
    };
  },
  perfUnusedJs: (_display, topUrl, topKb) => ({
    title:    `Nieużywany JavaScript (${_display})`,
    problem:  `Strona ładuje JavaScript, który nie jest wykonywany na tej podstronie. ` +
              (topUrl ? `Największy winowajca: ${topUrl} (~${topKb} KiB). ` : '') +
              'Nadmiarowy JS obciąża sieć i bezpośrednio wydłuża TBT.',
    recommendations: [
      'W WordPress: ładować skrypty warunkowo per typ podstrony (wp_enqueue_scripts + is_page() itp.).',
      'Skrypty pluginów działające globalnie — ograniczyć tylko do stron, które ich używają.',
      'Wdrożyć Code Splitting.',
    ],
  }),
  perfUnusedCss: (_display, topUrl, topKb) => ({
    title:    `Nieużywany CSS (${_display})`,
    problem:  `Strona ładuje arkusze CSS z regułami niestosowanymi na tej podstronie. ` +
              (topUrl ? `Największy plik: ${topUrl} (~${topKb} KiB do oszczędzenia). ` : ''),
    recommendations: [
      'Wygenerować Critical CSS (only above-the-fold) i umieścić inline w <head>.',
      'Rozważyć PurgeCSS do usunięcia nieużywanych selektorów z arkuszy motywu.',
    ],
  }),
  perfFontDisplay: () => ({
    title:    'Brak font-display: swap — opóźnienie renderowania tekstu (FOIT)',
    problem:  'Fonty ładowane bez font-display: swap powodują FOIT — tekst jest niewidoczny do momentu załadowania fontu.',
    recommendations: [
      'Dodać parametr &display=swap do URL Google Fonts.',
      'Lub hostować fonty lokalnie — eliminuje zależność od zewnętrznego serwera.',
    ],
  }),
  perfCacheTtl: (_display, count) => ({
    title:    `Brak efektywnych nagłówków cache dla zasobów statycznych (${_display})`,
    problem:  `Lighthouse wykrył ${count || 'wiele'} zasobów statycznych bez nagłówków Cache-Control. Powracający użytkownicy pobierają te same pliki przy każdej wizycie.`,
    recommendations: [
      'Skonfigurować Cache-Control: max-age=31536000, immutable dla własnych zasobów statycznych.',
      'W WordPress: W3 Total Cache → Browser Cache → Enable. WP Rocket → Static Files Cache.',
    ],
  }),
  perfLegacyJs: (_display) => ({
    title:    `Przestarzały JavaScript — polyfille dla nieaktualnych przeglądarek (${_display})`,
    problem:  'Strona ładuje polyfille przeznaczone dla przeglądarek sprzed 2018 roku (babel-polyfill 6.x, jQuery 1.x itp.).',
    recommendations: [
      'Zaktualizować babel-polyfill do core-js 3 z targetowaniem konkretnych przeglądarek.',
      'Rozważyć usunięcie polyfilli jeśli targetowane przeglądarki są nowsze (>2020).',
    ],
  }),
  perfImages: (totalKb, topUrl, topKb) => ({
    title:    `Nieoptyamalizowane obrazki — łączne oszczędności ~${totalKb} KiB`,
    problem:  `Lighthouse wskazuje obrazki możliwe do zoptymalizowania o łącznie ~${totalKb} KiB. ` +
              (topUrl ? `Największy potencjał: ${topUrl} (~${topKb} KiB). ` : '') +
              'Problemy: nieodpowiedni format (JPEG/PNG zamiast WebP), zbyt duże wymiary, brak kompresji.',
    recommendations: [
      'Przekonwertować obrazki do formatu WebP. W WordPress: ShortPixel lub Imagify.',
      'Sprawdzić obrazki ładowane w rozmiarze większym niż wyświetlany i skonfigurować srcset.',
    ],
  }),
  secHeadersMissing: (missing) => ({
    title:    `Brak nagłówków bezpieczeństwa HTTP (${missing.length} brakujących)`,
    problem:  `Strona nie implementuje nagłówków: ${missing.join(', ')}. Brak tych nagłówków naraża użytkowników na XSS, clickjacking i inne ataki.`,
    recommendations: [
      'Dodać Strict-Transport-Security: max-age=31536000; includeSubDomains; preload',
      'Dodać X-Frame-Options: SAMEORIGIN',
      'Dodać X-Content-Type-Options: nosniff',
      'Dodać Referrer-Policy: strict-origin-when-cross-origin',
      'Dodać Permissions-Policy: geolocation=(), microphone=(), camera=()',
      'CSP wdrożyć w trybie Report-Only przed pełnym egzekwowaniem.',
      'Konfiguracja przez nginx/Apache lub plugin Security Headers / Wordfence.',
    ],
  }),
  secServerExposure: (server, xpb) => ({
    title:    `Nagłówki Server/X-Powered-By ujawniają stack technologiczny`,
    problem:  `Serwer zwraca: ${[server && `Server: ${server}`, xpb && `X-Powered-By: ${xpb}`].filter(Boolean).join(', ')}. Informacje o oprogramowaniu ułatwiają atakującym profilowanie celu.`,
    recommendations: [
      'nginx: server_tokens off;',
      'Apache: ServerSignature Off + ServerTokens Prod',
      'PHP: expose_php = Off w php.ini',
    ],
  }),
  secSslInvalid: (error) => ({
    title:    'Nieprawidłowy lub wygasły certyfikat SSL',
    problem:  `Certyfikat SSL jest nieprawidłowy: ${error}. Strona nie może być bezpiecznie serwowana przez HTTPS.`,
    recommendations: [
      'Odnowić certyfikat SSL (Let\'s Encrypt jest darmowy i automatycznie odnawialny).',
      'Skonfigurować automatyczne odnawianie (cron / certbot).',
    ],
  }),
  secSslExpiring: (days, validTo) => ({
    title:    `Certyfikat SSL wygasa za ${days} dni`,
    problem:  `Certyfikat SSL wygasa ${validTo ? new Date(validTo).toLocaleDateString('pl-PL') : 'wkrótce'}. Po wygaśnięciu strona będzie niedostępna przez HTTPS.`,
    recommendations: [
      'Odnowić certyfikat SSL natychmiast.',
      'Skonfigurować automatyczne odnawianie (certbot renew w cron).',
      'Ustawić alerty na 30 i 7 dni przed wygaśnięciem.',
    ],
  }),
  secSslOldProtocol: (proto) => ({
    title:    `Przestarzały protokół SSL/TLS: ${proto}`,
    problem:  `Serwer obsługuje przestarzały protokół ${proto}. TLS 1.0 i TLS 1.1 są podatne na ataki POODLE i BEAST.`,
    recommendations: [
      'Wyłączyć TLS 1.0 i TLS 1.1 w konfiguracji serwera.',
      'Włączyć TLS 1.2 i TLS 1.3.',
      'Użyć SSL Labs (ssllabs.com/ssltest/) do weryfikacji.',
    ],
  }),
  secDnsSPF: () => ({
    title:    'Brak rekordu SPF w DNS',
    problem:  'Brak rekordu SPF umożliwia spoofing domeny — atakujący mogą wysyłać emaile podszywając się pod domenę strony.',
    recommendations: [
      'Dodać rekord TXT SPF: v=spf1 include:_spf.google.com ~all (dostosować do email providera).',
      'Zweryfikować przez mxtoolbox.com.',
    ],
  }),
  secDnsDMARC: () => ({
    title:    'Brak rekordu DMARC w DNS',
    problem:  'Brak DMARC nie pozwala na monitorowanie i blokowanie fałszywych emaili wysyłanych z tej domeny.',
    recommendations: [
      'Dodać rekord TXT _dmarc: v=DMARC1; p=none; rua=mailto:dmarc@twojadomena.pl',
      'Zacząć od policy=none (monitoring), następnie quarantine i reject.',
    ],
  }),
  wpLoginExposed: () => ({
    title:    'Publicznie dostępny panel logowania wp-login.php',
    problem:  'Adres /wp-login.php jest publicznie dostępny. Standardowy panel WordPress jest regularnie atakowany przez boty brute-force.',
    recommendations: [
      'Zmienić domyślny adres logowania (WPS Hide Login).',
      'Dodać dwuskładnikowe uwierzytelnianie 2FA (WP 2FA plugin).',
      'Zainstalować Limit Login Attempts Reloaded lub Cloudflare WAF.',
      'Ograniczyć dostęp do wp-login.php przez whitelist IP.',
    ],
  }),
  wpXmlrpc: () => ({
    title:    'Aktywny xmlrpc.php — wektor ataków brute-force i DDoS',
    problem:  'Plik xmlrpc.php jest publicznie dostępny. Jest to znany wektor ataków amplifikacyjnych DDoS i brute-force haseł.',
    recommendations: [
      'Zablokować dostęp do xmlrpc.php przez .htaccess lub regułę Cloudflare.',
      'Jeśli XML-RPC jest potrzebny, ograniczyć dostęp do znanych IP.',
    ],
  }),
  wpVersionExposed: (ver) => ({
    title:    `Wersja WordPress ujawniona publicznie (${ver})`,
    problem:  `Wersja WordPress (${ver}) jest widoczna w meta tagu generator. Ułatwia to atakującym dobór exploitów dla konkretnej wersji.`,
    recommendations: [
      'Usunąć meta generator z <head>: remove_action(\'wp_head\', \'wp_generator\').',
      'Usunąć parametry ?ver= z URL skryptów/stylów.',
    ],
  }),
  wpUserEnum: () => ({
    title:    'REST API ujawnia listę użytkowników bez uwierzytelnienia',
    problem:  'Endpoint /wp-json/wp/v2/users zwraca loginy i ID użytkowników. Umożliwia to atakującym zebranie listy loginów do ataków brute-force.',
    recommendations: [
      'Wyłączyć publiczny dostęp do REST API users: add_filter(\'rest_endpoints\', ...).',
      'Lub zainstalować Wordfence/iThemes Security i wyłączyć User Enumeration.',
    ],
  }),
  wpApiNamespaces: (total, plugins) => ({
    title:    `REST API ujawnia ${total} przestrzeni nazw (${plugins} pluginów)`,
    problem:  `Endpoint /wp-json/ ujawnia ${total} zarejestrowanych przestrzeni nazw REST API, w tym ${plugins} z pluginów. Każda przestrzeń to potencjalny wektor ataku.`,
    recommendations: [
      'Rozważyć ograniczenie dostępu do REST API dla niezalogowanych użytkowników.',
      'Wyłączyć przestrzenie nazw nieużywanych pluginów lub odinstalować zbędne pluginy.',
    ],
  }),
  wpReadme: () => ({
    title:    'Publicznie dostępny readme.html ujawnia wersję WordPress',
    problem:  'Plik /readme.html jest publicznie dostępny i zawiera wersję WordPress.',
    recommendations: [
      'Zablokować dostęp do readme.html przez .htaccess lub regułę serwera.',
    ],
  }),
  wpDebugLog: () => ({
    title:    'Plik debug.log jest publicznie dostępny',
    problem:  'Plik /wp-content/debug.log zawiera szczegóły konfiguracji i błędów — jest publicznie dostępny i może zawierać wrażliwe dane.',
    recommendations: [
      'Ustawić WP_DEBUG = false na produkcji.',
      'Lub przenieść plik debug.log poza katalog publiczny.',
      'Zablokować dostęp do pliku przez .htaccess: <Files debug.log> deny from all',
    ],
  }),
  wpLicenseExposed: () => ({
    title:    'Publicznie dostępny license.txt ujawnia wersję WordPress',
    problem:  'Plik /license.txt jest publicznie dostępny i ujawnia wersję WordPress.',
    recommendations: [
      'Zablokować dostęp do license.txt przez .htaccess.',
    ],
  }),
  wpDirectoryListing: () => ({
    title:    'Directory listing włączony dla wp-content/uploads/',
    problem:  'Katalog /wp-content/uploads/ wyświetla listę plików. Umożliwia to atakującym przeglądanie przesłanych plików.',
    recommendations: [
      'Dodać plik .htaccess z Options -Indexes do katalogu uploads/.',
      'Wyłączyć directory listing w konfiguracji serwera (nginx: autoindex off).',
    ],
  }),
  wpVersionHidden: () => ({
    title:    'Wersja WordPress ukryta — stan pozytywny',
    problem:  'Wersja WordPress nie jest ujawniana w meta tagu generator ani w parametrach ?ver= skryptów.',
    recommendations: [],
  }),
  domLazyLoading: (without, total) => ({
    title:    `Brak natywnego lazy-loading na ${without} z ${total} obrazków`,
    problem:  `${without} z ${total} obrazków nie ma atrybutu loading="lazy". Powoduje to ładowanie obrazków poza ekranem przy pierwszym załadowaniu strony.`,
    recommendations: [
      'Dodać loading="lazy" do wszystkich obrazków poniżej fold.',
      'W WordPress: domyślnie włączone od WP 5.5 — sprawdzić czy nie jest wyłączone.',
      'UWAGA: NIE dodawać loading="lazy" do obrazka LCP (powyżej fold).',
    ],
  }),
  domImageDimensions: (count) => ({
    title:    `${count} obrazków bez atrybutów width/height (ryzyko CLS)`,
    problem:  `${count} elementów <img> nie ma atrybutów width i height, co powoduje Layout Shift (CLS) podczas ładowania strony.`,
    recommendations: [
      'Dodać width i height do wszystkich elementów <img> zgodnie z faktycznym rozmiarem obrazka.',
      'Użyć CSS aspect-ratio dla kontenerów obrazków.',
    ],
  }),
  domWebP: (notWebP, total) => ({
    title:    `Większość obrazków nie jest w formacie WebP (${notWebP}/${total})`,
    problem:  `${notWebP} z ${total} obrazków jest w przestarzałym formacie (JPEG/PNG). WebP oferuje 25–35% mniejszy rozmiar przy tej samej jakości.`,
    recommendations: [
      'Przekonwertować obrazki do WebP. W WordPress: ShortPixel, Imagify lub Smush.',
      'Użyć elementu <picture> z fallbackiem dla starszych przeglądarek.',
    ],
  }),
  domDuplicateScripts: (count) => ({
    title:    `${count} zduplikowanych skryptów wykryto`,
    problem:  `Na stronie wykryto ${count} duplikatów skryptów JavaScript — ten sam plik jest ładowany wielokrotnie.`,
    recommendations: [
      'Sprawdzić kolejność inicjalizacji pluginów.',
      'Użyć wp_enqueue_script() z unikalnym handle — WordPress automatycznie deduplikuje.',
    ],
  }),
  domBlockingScripts: (blocking, total) => ({
    title:    `${blocking} z ${total} skryptów blokuje renderowanie (brak defer/async)`,
    problem:  `${blocking} skryptów w <head> nie ma atrybutu defer ani async, blokując renderowanie strony.`,
    recommendations: [
      'Dodać defer do skryptów, które nie muszą wykonać się synchronicznie.',
      'Użyć async dla skryptów niezależnych (analytics, chat widgety).',
    ],
  }),
  domAltMissing: (count) => ({
    title:    `${count} obrazków bez atrybutu alt (dostępność + SEO)`,
    problem:  `${count} elementów <img> nie ma atrybutu alt — utrudnia to nawigację przez czytniki ekranowe i obniża SEO.`,
    recommendations: [
      'Dodać opisowy atrybut alt do każdego obrazka.',
      'Dla obrazków dekoracyjnych użyć alt="" (pusty string).',
    ],
  }),
  domNoopener: (count) => ({
    title:    `${count} linków target=_blank bez rel="noopener"`,
    problem:  `${count} linków otwierających w nowej karcie nie ma rel="noopener noreferrer". Umożliwia to atak reverse tabnapping.`,
    recommendations: [
      'Dodać rel="noopener noreferrer" do wszystkich linków z target="_blank".',
    ],
  }),
  domConsoleErrors: (count) => ({
    title:    `${count} błędów w konsoli JavaScript`,
    problem:  `Strona generuje ${count} błędów w konsoli JS podczas ładowania. Błędy mogą wskazywać na wadliwe skrypty, brakujące zasoby lub problemy z konfiguracją.`,
    recommendations: [
      'Otworzyć DevTools → Console i sprawdzić każdy błąd.',
      'Sprawdzić czy wszystkie zewnętrzne zasoby są dostępne.',
    ],
  }),
  domOutdatedLibs: (libs) => ({
    title:    `Przestarzałe biblioteki JS: ${libs}`,
    problem:  `Wykryte biblioteki mają znane podatności bezpieczeństwa lub są nieaktualne.`,
    recommendations: [
      'Zaktualizować wymienione biblioteki do najnowszych wersji.',
      'Regularnie monitorować podatności przez Snyk lub OWASP Dependency-Check.',
    ],
  }),
  a11yScore: (score, failCount) => ({
    title:    `Niski wynik dostępności (Accessibility: ${score}/100) — ${failCount} problemów`,
    problem:  `Lighthouse Accessibility Score wynosi ${score}/100. Strona nie spełnia standardów WCAG 2.1, co wyklucza część użytkowników.`,
    recommendations: [
      'Naprawić krytyczne problemy a11y z listy poniżej.',
      'Przetestować z czytnikiem ekranowym (NVDA/VoiceOver).',
      'Zainstalować axe DevTools do ciągłego monitorowania.',
    ],
  }),
  a11yAudits: {
    'color-contrast':        'Niewystarczający kontrast kolorów tekstu',
    'image-alt':             'Obrazki bez atrybutu alt',
    'label':                 'Pola formularza bez etykiet <label>',
    'link-name':             'Linki bez opisowego tekstu (puste lub "kliknij")',
    'button-name':           'Przyciski bez dostępnej nazwy',
    'heading-order':         'Nieprawidłowa hierarchia nagłówków (H1→H3→H2)',
    'aria-required-attr':    'Brakujące wymagane atrybuty ARIA',
    'aria-valid-attr-value': 'Nieprawidłowe wartości atrybutów ARIA',
    'duplicate-id-active':   'Zduplikowane ID na elementach aktywnych',
    'tabindex':              'Problematyczne wartości tabindex (>0)',
    'html-lang-valid':       'Brak lub nieprawidłowy lang na <html>',
    'document-title':        'Brak tytułu strony (<title>)',
    'frame-title':           'Ramki iframe bez tytułu',
    'input-image-alt':       'Obrazki-przyciski (input[type=image]) bez alt',
    'select-name':           'Pola <select> bez dostępnej nazwy',
    'tap-targets':           'Elementy dotykowe zbyt małe na mobile (<48×48px)',
  },
  seoScore: (score) => ({
    title:    `Niski wynik SEO (${score}/100)`,
    problem:  `Lighthouse SEO Score wynosi ${score}/100. Wskazuje to na problemy z indeksowalnością lub techniczne uchybienia SEO.`,
    recommendations: [
      'Naprawić wszystkie problemy SEO z listy poniżej.',
      'Zainstalować Google Search Console i monitorować indeksowanie.',
    ],
  }),
  seoMetaDesc: () => ({
    title:    'Brakuje meta description na stronie',
    problem:  'Strona nie ma meta description — wyszukiwarki generują własny opis ze strony, co może obniżyć CTR.',
    recommendations: [
      'Dodać unikalny meta description (120–160 znaków) dla każdej strony.',
      'W WordPress: użyć Yoast SEO lub RankMath.',
    ],
  }),
  seoDocTitle: () => ({
    title:    'Brakuje tagu <title> na stronie',
    problem:  'Strona nie ma tagu <title> — jest to krytyczny element dla SEO i dostępności.',
    recommendations: ['Dodać unikalny tag <title> dla każdej strony (50–60 znaków).'],
  }),
  seoLinkText: () => ({
    title:    'Linki z nieinformacyjnym tekstem ("kliknij tutaj", "więcej")',
    problem:  'Strona zawiera linki z nieinformacyjnym tekstem. Utrudnia to nawigację przez czytniki ekranowe i obniża SEO.',
    recommendations: [
      'Zastąpić teksty linków opisowymi frazami.',
      'Unikać "kliknij tutaj", "więcej", "czytaj" bez kontekstu.',
    ],
  }),
  seoCrawlable: () => ({
    title:    'Linki nieindeksowalne przez roboty wyszukiwarek',
    problem:  'Strona zawiera linki w formie JavaScript lub z atrybutem onclick, które mogą nie być indeksowane przez Google.',
    recommendations: [
      'Użyć standardowych tagów <a href="..."> dla ważnych linków.',
      'Unikać nawigacji opartej wyłącznie na JavaScript.',
    ],
  }),
  seoHreflang: () => ({
    title:    'Nieprawidłowe atrybuty hreflang (wielojęzyczność)',
    problem:  'Strona ma nieprawidłowe atrybuty hreflang, co może powodować problemy z indeksowaniem w wynikach wyszukiwania dla różnych regionów.',
    recommendations: [
      'Sprawdzić poprawność kodów języka i kraju w atrybutach hreflang.',
      'Użyć Google Search Console → Ulepszenia → Hreflang.',
    ],
  }),
  seoRobotsTxt: (details) => ({
    title:    'Błędy w pliku robots.txt',
    problem:  `Plik robots.txt zawiera błędy: ${details}. Może to powodować nieprawidłowe indeksowanie strony.`,
    recommendations: [
      'Sprawdzić robots.txt w Google Search Console → Narzędzie testowania robots.txt.',
      'Upewnić się, że ważne sekcje strony nie są blokowane przez Disallow.',
    ],
  }),
  bpScore: (score) => ({
    title:    `Niski wynik Best Practices (${score}/100)`,
    problem:  `Lighthouse Best Practices Score wynosi ${score}/100. Wskazuje to na użycie przestarzałych API, problemy z HTTPS lub inne kwestie techniczne.`,
    recommendations: [
      'Sprawdzić szczegóły w raporcie Lighthouse → zakładka Best Practices.',
    ],
  }),
  psiCwvFailed: (failed) => ({
    title:    `Core Web Vitals: ${failed ? 'FAILED ❌' : 'Needs Improvement ⚠'} — dane rzeczywistych użytkowników (CrUX)`,
    problem:  `Google Chrome UX Report (CrUX) wskazuje, że Core Web Vitals ${failed ? 'nie spełniają' : 'wymagają poprawy w'} progów Google. Może to negatywnie wpływać na pozycje w wynikach wyszukiwania.`,
    recommendations: [
      'Skupić się na poprawie LCP, CLS i INP według danych CrUX (real users > lab data).',
      'Monitorować CrUX przez Google Search Console → Core Web Vitals.',
    ],
  }),
  pluginSmtp: () => ({
    title:   'Plugin SMTP — wymagana weryfikacja konfiguracji',
    problem: 'Wykryto plugin SMTP. Może zawierać dane uwierzytelniające w plaintext lub podatne na SSRF konfiguracje.',
  }),
  pluginDevtools: () => ({
    title:   'Aktywne pluginy developerskie/debug na produkcji',
    problem: 'Wykryto pluginy deweloperskie lub debug aktywne na środowisku produkcyjnym. Mogą ujawniać szczegóły konfiguracji lub informacje debugowania.',
  }),
  pluginRisky: () => ({
    title:   'Ryzykowny plugin wykryty',
    problem: 'Plugin z historią krytycznych podatności bezpieczeństwa.',
  }),
};

const PL_SPRINT: SprintTranslations = {
  s1name: 'Sprint 1 — Bezpieczeństwo i szybkie zwycięstwa',
  s1goal: 'Natychmiastowa poprawa bezpieczeństwa i eliminacja najpoważniejszych błędów',
  s2name: 'Sprint 2 — Optymalizacja wydajności',
  s2goal: 'Wyraźna poprawa Core Web Vitals i Lighthouse Performance Score',
  s3name: 'Sprint 3 — Dostępność i jakość kodu',
  s3goal: 'Poprawa dostępności, SEO i usunięcie długu technicznego',
};

const PL_LABEL: LabelTranslations = {
  priority: { critical: 'Krytyczny', urgent: 'Pilny', normal: 'Normalny', info: 'Info' },
  area:     { good: '✓ Dobry', warn: 'Do poprawy', bad: 'Krytyczny', na: '—' },
  crux:     { FAST: 'Szybki', AVERAGE: 'Przeciętny', SLOW: 'Wolny' },
  staticAnalysisNote: 'Audyt statyczny kodu PHP nie był uruchomiony — wymaga dostępu do repozytorium (SFTP/Git).',
  list: {
    unusedFiles:     'Pliki z największą ilością nieużywanego kodu (usuń lub ładuj warunkowo):',
    cacheOwn:        'Zasoby własne bez cache (skonfiguruj Cache-Control: max-age=31536000, immutable):',
    cacheExt:        'Zasoby zewnętrzne bez cache (nie masz wpływu — rozważ self-hosting lub proxy przez CDN):',
    legacyFiles:     'Pliki z przestarzałym kodem (polyfills dla nowoczesnych przeglądarek):',
    imgToOptimize:   'Obrazki wymagające optymalizacji (posortowane wg rozmiaru oszczędności):',
    lazyAddTo:       'Dodać loading="lazy" do każdego z poniższych obrazków (poniżej fold):',
    imgNeedDims:     'Obrazki wymagające dodania width i height:',
    blockingScripts: 'Skrypty do poprawy (dodaj defer lub async):',
    altMissing:      'Dodać opisowe atrybuty alt do obrazków z treścią (puste alt="" dla dekoracyjnych):',
    a11yIssues:      (n) => `Konkretne problemy wykryte przez Lighthouse (${n}):`,
    a11yCheck:       (title) => `  (Sprawdź w DevTools → Lighthouse → Accessibility → ${title})`,
    moreItems:       (n) => `  … i ${n} kolejnych.`,
  },
};

const PL_TPL: TemplateTranslations = {
  technicalReport:    'Raport techniczny',
  auditDate:          'Data',
  auditTime:          'Czas audytu',
  overallScore:       'Wynik ogólny',
  executiveSummary:   'Podsumowanie wykonawcze',
  toc1:               '1. Optymalizacja wydajności',
  toc2:               '2. Bezpieczeństwo',
  toc2a:              '2a. WordPress — specyficzne',
  toc3:               '3. Dostępność (Accessibility)',
  toc4:               '4. SEO',
  toc5:               '5. Best Practices',
  tocIssues:          'zagadnień',
  summaryNum:         'Podsumowanie',
  summaryTitle:       'Wyniki audytu',
  cardCritical:       'Krytyczne',
  cardUrgent:         'Pilne',
  cardNormal:         'Normalne',
  cardPassed:         'Pozytywne',
  dataCoverage:       'Pokrycie danych:',
  dataSecurityHttp:   'Bezpieczeństwo HTTP',
  multiUrlNote:       (url, count) => `ℹ Dane Lighthouse i CrUX dotyczą głównej strony: ${url}. Wyniki dla pozostałych ${count} URL-i są ujęte w sekcjach problemów poniżej.`,
  metricCol:          'Metryka',
  mobileCol:          'Mobile',
  desktopCol:         'Desktop',
  thresholdGood:      'Próg „dobry"',
  cruxTitle:          'Core Web Vitals — dane rzeczywistych użytkowników (Chrome UX Report)',
  cruxSub:            'Dane zbierane z przeglądarek Chrome odwiedzających stronę w ciągu ostatnich 28 dni. Bardziej miarodajne niż wyniki laboratoryjne.',
  cruxMetricCol:      'Metryka',
  cruxValueCol:       'Wartość (p75)',
  cruxRatingCol:      'Ocena',
  areaTableTitle:     'Podsumowanie stanu serwisu',
  areaColArea:        'Obszar',
  areaColRating:      'Ocena',
  areaColComment:     'Komentarz',
  areaMobilePerf:     'Wydajność Mobile',
  areaDesktopPerf:    'Wydajność Desktop',
  areaCwv:            'Core Web Vitals (real users)',
  areaSecurity:       'Bezpieczeństwo',
  areaAccessibility:  'Dostępność',
  areaSeo:            'SEO',
  areaSecNeedsWork:   'Wymaga poprawy',
  areaSecToVerify:    'Do weryfikacji',
  areaSecGood:        '✓ Dobry',
  areaSecProblems:    (n) => `${n} problemów bezpieczeństwa`,
  areaWpProblems:     (n) => `${n} problemów WordPress-specific`,
  flatTableTitle:     'Lista problemów z priorytetami',
  flatColNum:         '#',
  flatColProblem:     'Problem',
  flatColPriority:    'Priorytet',
  flatColEstimate:    'Szacunek',
  thirdPartyTitle:    'Zewnętrzne domeny (third-party)',
  thirdPartySub:      'Domeny pobierające zasoby spoza serwisu głównego. Każda zewnętrzna domena to dodatkowe połączenie DNS+TCP+TLS (opóźnienie 50–150 ms).',
  thirdPartyColDomain:'Domena',
  thirdPartyColPurpose:'Cel',
  thirdPartyColReqs:  'Requestów',
  thirdPartyColTransfer:'Transfer',
  detectedLibraries:  'Wykryte biblioteki JS:',
  detectedPlugins:    'Wykryte pluginy WordPress:',
  sec1num:            'Sekcja 1',
  sec1title:          'Optymalizacja wydajności',
  sec2num:            'Sekcja 2',
  sec2title:          'Bezpieczeństwo',
  sec2anum:           'Sekcja 2a',
  sec2atitle:         'WordPress — specyficzne',
  sec3num:            'Sekcja 3',
  sec3title:          'Dostępność (Accessibility)',
  sec4num:            'Sekcja 4',
  sec4title:          'SEO',
  sec5num:            'Sekcja 5',
  sec5title:          'Best Practices',
  problemLabel:       'Problem',
  recsLabel:          'Rekomendacje',
  roadmapNum:         'Raport końcowy',
  roadmapTitle:       'Roadmapa i propozycja etapów wdrożenia',
  roadmapTotalEst:    (h) => `Szacunek łączny: ${h}`,
  roadmapNote:        'obejmuje wszystkie zidentyfikowane problemy. Czas może się różnić w zależności od złożoności środowiska i dostępu do kodu.',
  staticNum:          'Uzupełnienie',
  staticTitle:        'Audyt kodu źródłowego (PHP)',
  staticSasAvailable: 'Wyniki statycznej analizy kodu PHP dostępne w załączonym pliku SAST.',
  staticDisabledH:    'Audyt statyczny kodu PHP nie był uruchomiony w ramach tego przeglądu.',
  staticDisabledBody: 'Automatyczne narzędzia (Lighthouse, Puppeteer, skanery HTTP) analizują wyłącznie widoczną powierzchnię strony — nagłówki, DOM, zasoby sieciowe. Ocena bezpieczeństwa logiki biznesowej, jakości kodu motywu i podatności wtyczek wymaga:',
  staticDisabledItems:['dostępu do repozytorium Git lub SFTP,', 'uruchomienia narzędzi SAST (PHPStan, Psalm, RIPS) na kodzie PHP,', 'ręcznego przeglądu kodu przez dewelopera lub specjalistę ds. bezpieczeństwa.'],
  staticDisabledNote: 'Po udostępnieniu repozytorium możliwe jest rozszerzenie audytu o analizę statyczną i dostarczenie uzupełnionej wersji raportu.',
  methNum:            'Metodologia',
  methTitle:          'Metody i ograniczenia audytu',
  methColMethod:      'Metoda',
  methColScope:       'Zakres',
  methColLimits:      'Ograniczenia',
  methRows: [
    { method: 'Lighthouse (lab)',          scope: 'Wydajność, dostępność, SEO, best practices — symulacja w kontrolowanym środowisku Chrome',              limits: 'Warunki laboratoryjne; wyniki mogą odbiegać od rzeczywistego doświadczenia użytkowników' },
    { method: 'PageSpeed / CrUX (field)', scope: 'Core Web Vitals mierzone na rzeczywistych użytkownikach Chrome w ostatnich 28 dniach',                  limits: 'Wymaga minimalnego ruchu organicznego; dla nowych i niskoruchu stron dane mogą być niedostępne' },
    { method: 'Analiza HTTP / DOM',        scope: 'Nagłówki bezpieczeństwa, certyfikat SSL, DNS, struktura DOM, zasoby, third-party',                      limits: 'Widoczna „powierzchnia ataku"; bez dostępu do kodu PHP nie ocenia się logiki motywu' },
    { method: 'WordPress fingerprint',     scope: 'Eksponowane endpointy, wersja, enumeration użytkowników, wykryte wtyczki i motyw',                       limits: 'Pasywna analiza źródeł publicznych; nie zastępuje testu penetracyjnego' },
  ],
  methLegal:          'Uwaga prawna: Skanowanie wykonano wyłącznie w zakresie pisemnej zgody klienta. Dokument ma charakter materiału roboczego i nie stanowi opinii prawnej ani certyfikatu bezpieczeństwa.',
  nextNum:            'Dalej',
  nextTitle:          'Proponowane następne kroki',
  nextSteps: [
    { title: 'Priorytetyzacja ustaleń krytycznych i pilnych',   body: 'Omówienie z właścicielem biznesowym i zespołem technicznym; ustalenie, które problemy blokują wzrost ruchu lub stwarzają ryzyko wizerunkowe.' },
    { title: 'Realizacja roadmapy sprintami',                    body: 'Sprint 1 (bezpieczeństwo i quick wins) → Sprint 2 (Core Web Vitals) → Sprint 3 (dostępność, kod).' },
    { title: 'Pomiar regresyjny',                                body: 'Ponowny audyt Lighthouse i CrUX po każdym sprincie, aby potwierdzić poprawę i wykryć ewentualne regresje.' },
    { title: 'Opcjonalnie: audyt statyczny kodu PHP',            body: 'Po udostępnieniu repozytorium (Git/SFTP) możliwe rozszerzenie o skanowanie SAST motywu i aktywnych wtyczek.' },
  ],
  nextRoadmapRef:     (h) => `Szacunkowy łączny czas: ${h}.`,
  footerGenerated:    'Raport wygenerowany automatycznie przez',
  footerAuditTime:    'Czas audytu:',
  footerConfidential: (c) => `Dokument poufny — przeznaczony wyłącznie dla ${c}`,

  // Cover extras
  introPreparedFor:   'Przygotowany dla:',
  coverLogoAlt:       'Logo klienta',
  coverPagesLabel:    'stron',
  coverPagesAnd:      'i inne',

  // TOC
  tocTitle:           'Spis treści',

  // Intro / Audit scope section
  introTitle:         'Cel audytu',
  introBodyPre:       'Niniejszy audyt obejmuje kompleksową analizę techniczną',
  introBodyPost:      'w czterech kluczowych obszarach: optymalizacja wydajności, bezpieczeństwo, dostępność oraz jakość kodu i technologii. Celem jest przedstawienie aktualnego stanu serwisu, identyfikacja problemów wymagających naprawy oraz określenie zakresu prac niezbędnych do poprawy.',

  // Intro chips
  chipHttp:           'Analiza nagłówków HTTP i SSL',
  chipLighthouse:     '— wydajność, dostępność, SEO',
  chipDom:            'Analiza DOM — obrazki, skrypty, third-party',
  chipCrux:           'Chrome UX Report — dane rzeczywistych użytkowników',
  chipWp:             'Endpointy WordPress, pluginy, enumeration',
  chipDate:           'Data audytu:',

  // Resource strip labels
  resRequests:        'Requestów HTTP',
  resTransfer:        'Łączny transfer',
  resImages:          'Obrazków',
  resScripts:         'Skryptów JS',
  resThirdParty:      'Domen third-party',
  resPlugins:         'Wykrytych pluginów',

  // CrUX extras
  cruxOverall:        'Core Web Vitals (łączna ocena)',
};

// ═════════════════════════════════════════════════════════════════════════════
//  ENGLISH
// ═════════════════════════════════════════════════════════════════════════════

const EN_ISSUE: IssueTranslations = {
  perfScoreLow: (mobile, desktop, threshold) => ({
    title:    `Low Lighthouse Performance Score (Mobile: ${mobile}/100${desktop != null ? `, Desktop: ${desktop}/100` : ''})`,
    problem:  `Lighthouse Performance score on mobile is ${mobile}/100 (good threshold: ${threshold}+). ` +
              (mobile < 50 ? 'The site falls into the "poor performance" category (0–49). ' : '') +
              'Performance issues directly impact SEO rankings and conversion rates.',
    recommendations: [
      'Implement all recommendations from the Performance section comprehensively — improvements are visible after complete implementation.',
      'Run Lighthouse regularly after each change (CI/CD).',
    ],
  }),
  perfTtfb: (ttfb, threshold) => ({
    title:    `Slow Time to First Byte (TTFB: ${ttfb})`,
    problem:  `TTFB is ${ttfb} — Google's "good" threshold is below ${threshold}. Likely causes: no page cache, slow database queries, no CDN.`,
    recommendations: [
      'Enable or verify Page Cache configuration (W3 Total Cache / WP Rocket).',
      'Enable Object Cache (Redis or Memcached) if hosting allows.',
      'Identify slow database queries using Query Monitor.',
      'Implement a CDN (e.g. Cloudflare) to reduce response times.',
    ],
  }),
  perfLcp: (lcp, threshold, element, isLazy, lazyNode) => {
    const recs: string[] = [];
    if (element) {
      recs.push(`LCP element: ${element}`);
      recs.push('→ Add fetchpriority="high" and ensure it does NOT have loading="lazy".');
    } else {
      recs.push('Identify the LCP element in DevTools (Performance → LCP) and add fetchpriority="high".');
    }
    if (lazyNode) recs.push(`⚠ LCP element has loading="lazy" — remove this attribute immediately: ${lazyNode}`);
    recs.push(
      'Add a preload hint for the LCP image in <head>: <link rel="preload" as="image" href="[LCP image URL]" fetchpriority="high">',
      'Ensure the LCP image is in WebP format and appropriately sized.',
      'Reduce TTFB — every second of TTFB delays LCP by one second.',
    );
    return {
      title:    `Slow Largest Contentful Paint (LCP: ${lcp})`,
      problem:  `LCP is ${lcp} — the "good" threshold is below ${threshold}. ` +
                (element ? `LCP element: ${element.split(' — ')[0]}. ` : '') +
                (isLazy ? '⚠ LCP element has loading="lazy" — this is a direct cause of slow LCP. ' : '') +
                'Common causes: lazy-loaded LCP element, missing preload, unoptimized image, or slow TTFB.',
      recommendations: recs,
    };
  },
  perfTbt: (tbt, threshold) => ({
    title:    `High Total Blocking Time (TBT: ${tbt})`,
    problem:  `TBT is ${tbt} — the "good" threshold is below ${threshold}. High TBT means the main thread is blocked by long-running JavaScript, directly degrading page responsiveness (INP).`,
    recommendations: [
      'Audit which scripts are needed per page type and load them conditionally.',
      'Load third-party scripts with defer or async.',
      'Consider Code Splitting — load only the code needed for the current page.',
      'Remove unused JavaScript (Lighthouse identifies specific files).',
    ],
  }),
  perfCls: (cls, threshold) => ({
    title:    `High Cumulative Layout Shift (CLS: ${cls})`,
    problem:  `CLS is ${cls} — the "good" threshold is below ${threshold}. Page elements shift during loading, which is disruptive to users.`,
    recommendations: [
      'Add width and height attributes to all <img> and <video> elements.',
      'Avoid dynamically injecting content above the fold.',
      'Use CSS aspect-ratio or padding-top trick for media containers.',
    ],
  }),
  perfRenderBlocking: (_display, count, jsBlocking, cssBlocking) => {
    const recs: string[] = [];
    if (jsBlocking.length) recs.push(`JS files blocking rendering (add defer or async):`, ...jsBlocking.map(u => `  → ${u}`));
    if (cssBlocking.length) recs.push(`CSS files blocking rendering (consider Critical CSS inline):`, ...cssBlocking.map(u => `  → ${u}`));
    if (!jsBlocking.length && !cssBlocking.length) recs.push('Add defer or async to JS scripts loaded in <head>.');
    recs.push(
      'Move critical CSS inline (<style> in <head>), load the rest with media="print" onload.',
      'Third-party scripts (GTM, analytics, chat widgets) — always use defer.',
    );
    return {
      title:    `Render-blocking resources (${count} resources)`,
      problem:  `Lighthouse detected ${count || 'several'} CSS/JS resources blocking rendering. The browser cannot render the page until it downloads and executes these files.`,
      recommendations: recs,
    };
  },
  perfUnusedJs: (_display, topUrl, topKb) => ({
    title:    `Unused JavaScript (${_display})`,
    problem:  `The page loads JavaScript that is not executed on this page. ` +
              (topUrl ? `Largest offender: ${topUrl} (~${topKb} KiB). ` : '') +
              'Excess JS increases network load and directly extends TBT.',
    recommendations: [
      'In WordPress: load scripts conditionally per page type (wp_enqueue_scripts + is_page() etc.).',
      'Plugin scripts running globally — restrict to only the pages that use them.',
      'Implement Code Splitting.',
    ],
  }),
  perfUnusedCss: (_display, topUrl, topKb) => ({
    title:    `Unused CSS (${_display})`,
    problem:  `The page loads CSS stylesheets containing rules not applied on this page. ` +
              (topUrl ? `Largest file: ${topUrl} (~${topKb} KiB potential savings). ` : ''),
    recommendations: [
      'Generate Critical CSS (above-the-fold only) and place it inline in <head>.',
      'Consider PurgeCSS to remove unused selectors from theme stylesheets.',
    ],
  }),
  perfFontDisplay: () => ({
    title:    'Missing font-display: swap — text rendering delay (FOIT)',
    problem:  'Fonts loaded without font-display: swap cause FOIT (Flash of Invisible Text) — text is invisible until the font loads.',
    recommendations: [
      'Add &display=swap parameter to Google Fonts URLs.',
      'Or self-host fonts — eliminates dependency on an external server.',
    ],
  }),
  perfCacheTtl: (_display, count) => ({
    title:    `Missing effective cache headers for static assets (${_display})`,
    problem:  `Lighthouse detected ${count || 'many'} static assets without proper Cache-Control headers. Returning users must re-download the same files on every visit.`,
    recommendations: [
      'Set Cache-Control: max-age=31536000, immutable for your own static assets.',
      'In WordPress: W3 Total Cache → Browser Cache → Enable. WP Rocket → Static Files Cache.',
    ],
  }),
  perfLegacyJs: (_display) => ({
    title:    `Legacy JavaScript — polyfills for outdated browsers (${_display})`,
    problem:  'The page loads polyfills intended for pre-2018 browsers (babel-polyfill 6.x, jQuery 1.x, etc.).',
    recommendations: [
      'Upgrade babel-polyfill to core-js 3 with browser targeting.',
      'Consider removing polyfills if target browsers are newer (>2020).',
    ],
  }),
  perfImages: (totalKb, topUrl, topKb) => ({
    title:    `Unoptimized images — total potential savings ~${totalKb} KiB`,
    problem:  `Lighthouse identifies images that could be optimized by ~${totalKb} KiB total. ` +
              (topUrl ? `Largest opportunity: ${topUrl} (~${topKb} KiB). ` : '') +
              'Issues: wrong format (JPEG/PNG instead of WebP), oversized dimensions, missing compression.',
    recommendations: [
      'Convert images to WebP format. In WordPress: use ShortPixel or Imagify.',
      'Fix images loaded at larger dimensions than displayed; configure srcset.',
    ],
  }),
  secHeadersMissing: (missing) => ({
    title:    `Missing HTTP security headers (${missing.length} missing)`,
    problem:  `The site does not implement: ${missing.join(', ')}. Missing these headers exposes users to XSS, clickjacking, and other attacks.`,
    recommendations: [
      'Add Strict-Transport-Security: max-age=31536000; includeSubDomains; preload',
      'Add X-Frame-Options: SAMEORIGIN',
      'Add X-Content-Type-Options: nosniff',
      'Add Referrer-Policy: strict-origin-when-cross-origin',
      'Add Permissions-Policy: geolocation=(), microphone=(), camera=()',
      'Deploy CSP in Report-Only mode before enforcing.',
      'Configure via nginx/Apache or the Security Headers / Wordfence plugin.',
    ],
  }),
  secServerExposure: (server, xpb) => ({
    title:    `Server/X-Powered-By headers expose technology stack`,
    problem:  `Server returns: ${[server && `Server: ${server}`, xpb && `X-Powered-By: ${xpb}`].filter(Boolean).join(', ')}. Software information helps attackers profile the target.`,
    recommendations: [
      'nginx: server_tokens off;',
      'Apache: ServerSignature Off + ServerTokens Prod',
      'PHP: expose_php = Off in php.ini',
    ],
  }),
  secSslInvalid: (error) => ({
    title:    'Invalid or expired SSL certificate',
    problem:  `SSL certificate is invalid: ${error}. The site cannot be served securely over HTTPS.`,
    recommendations: [
      'Renew the SSL certificate (Let\'s Encrypt is free and auto-renewable).',
      'Configure automatic renewal (cron / certbot).',
    ],
  }),
  secSslExpiring: (days, validTo) => ({
    title:    `SSL certificate expires in ${days} days`,
    problem:  `SSL certificate expires ${validTo ? new Date(validTo).toLocaleDateString('en-US', { dateStyle: 'medium' }) : 'soon'}. After expiry the site will be unavailable over HTTPS.`,
    recommendations: [
      'Renew the SSL certificate immediately.',
      'Configure automatic renewal (certbot renew in cron).',
      'Set alerts at 30 and 7 days before expiry.',
    ],
  }),
  secSslOldProtocol: (proto) => ({
    title:    `Outdated SSL/TLS protocol: ${proto}`,
    problem:  `Server supports deprecated protocol ${proto}. TLS 1.0 and TLS 1.1 are vulnerable to POODLE and BEAST attacks.`,
    recommendations: [
      'Disable TLS 1.0 and TLS 1.1 in server configuration.',
      'Enable TLS 1.2 and TLS 1.3.',
      'Use SSL Labs (ssllabs.com/ssltest/) to verify configuration.',
    ],
  }),
  secDnsSPF: () => ({
    title:    'Missing SPF record in DNS',
    problem:  'Missing SPF (Sender Policy Framework) record allows domain spoofing — attackers can send emails impersonating the site\'s domain.',
    recommendations: [
      'Add SPF TXT record: v=spf1 include:_spf.google.com ~all (adjust to your email provider).',
      'Verify via mxtoolbox.com.',
    ],
  }),
  secDnsDMARC: () => ({
    title:    'Missing DMARC record in DNS',
    problem:  'Missing DMARC record prevents monitoring and blocking of fraudulent emails sent from this domain.',
    recommendations: [
      'Add TXT record _dmarc: v=DMARC1; p=none; rua=mailto:dmarc@yourdomain.com',
      'Start with policy=none (monitoring), then move to quarantine and reject.',
    ],
  }),
  wpLoginExposed: () => ({
    title:    'Publicly accessible wp-login.php login panel',
    problem:  'The /wp-login.php address is publicly accessible without additional protection. The standard WordPress login panel is regularly targeted by brute-force bots.',
    recommendations: [
      'Change the default login URL (WPS Hide Login plugin).',
      'Enable two-factor authentication 2FA (WP 2FA plugin).',
      'Install Limit Login Attempts Reloaded or configure Cloudflare WAF.',
      'Restrict access to wp-login.php via IP whitelist.',
    ],
  }),
  wpXmlrpc: () => ({
    title:    'Active xmlrpc.php — brute-force and DDoS attack vector',
    problem:  'The xmlrpc.php file is publicly accessible. It is a known vector for DDoS amplification and password brute-force attacks.',
    recommendations: [
      'Block access to xmlrpc.php via .htaccess or a Cloudflare rule.',
      'If XML-RPC is needed, restrict access to known IPs.',
    ],
  }),
  wpVersionExposed: (ver) => ({
    title:    `WordPress version publicly exposed (${ver})`,
    problem:  `The WordPress version (${ver}) is visible in the meta generator tag. This makes it easier for attackers to select exploits for a specific version.`,
    recommendations: [
      'Remove meta generator from <head>: remove_action(\'wp_head\', \'wp_generator\').',
      'Remove ?ver= parameters from script/style URLs.',
    ],
  }),
  wpUserEnum: () => ({
    title:    'REST API exposes user list without authentication',
    problem:  'The /wp-json/wp/v2/users endpoint returns logins and user IDs, enabling attackers to collect usernames for brute-force attacks.',
    recommendations: [
      'Disable public access to REST API users endpoint: add_filter(\'rest_endpoints\', ...).',
      'Or install Wordfence/iThemes Security and disable User Enumeration.',
    ],
  }),
  wpApiNamespaces: (total, plugins) => ({
    title:    `REST API exposes ${total} namespaces (${plugins} plugins)`,
    problem:  `The /wp-json/ endpoint exposes ${total} registered REST API namespaces, including ${plugins} from plugins. Each namespace is a potential attack surface.`,
    recommendations: [
      'Consider restricting REST API access for unauthenticated users.',
      'Disable namespaces from unused plugins or uninstall unnecessary plugins.',
    ],
  }),
  wpReadme: () => ({
    title:    'Publicly accessible readme.html exposes WordPress version',
    problem:  'The /readme.html file is publicly accessible and contains the WordPress version.',
    recommendations: ['Block access to readme.html via .htaccess or server rule.'],
  }),
  wpDebugLog: () => ({
    title:    'debug.log file is publicly accessible',
    problem:  'The /wp-content/debug.log file contains configuration details and errors — it is publicly accessible and may contain sensitive data.',
    recommendations: [
      'Set WP_DEBUG = false on production.',
      'Or move debug.log outside the public directory.',
      'Block access via .htaccess: <Files debug.log> deny from all',
    ],
  }),
  wpLicenseExposed: () => ({
    title:    'Publicly accessible license.txt exposes WordPress version',
    problem:  'The /license.txt file is publicly accessible and reveals the WordPress version.',
    recommendations: ['Block access to license.txt via .htaccess.'],
  }),
  wpDirectoryListing: () => ({
    title:    'Directory listing enabled for wp-content/uploads/',
    problem:  'The /wp-content/uploads/ directory lists its files, allowing attackers to browse uploaded files.',
    recommendations: [
      'Add .htaccess with Options -Indexes to the uploads/ directory.',
      'Disable directory listing in server configuration (nginx: autoindex off).',
    ],
  }),
  wpVersionHidden: () => ({
    title:    'WordPress version hidden — positive finding',
    problem:  'The WordPress version is not exposed in the meta generator tag or in ?ver= parameters of scripts.',
    recommendations: [],
  }),
  domLazyLoading: (without, total) => ({
    title:    `Missing native lazy-loading on ${without} of ${total} images`,
    problem:  `${without} of ${total} images lack the loading="lazy" attribute, causing off-screen images to load on initial page load.`,
    recommendations: [
      'Add loading="lazy" to all images below the fold.',
      'In WordPress: enabled by default since WP 5.5 — check it hasn\'t been disabled.',
      'WARNING: Do NOT add loading="lazy" to the LCP image (above the fold).',
    ],
  }),
  domImageDimensions: (count) => ({
    title:    `${count} images missing width/height attributes (CLS risk)`,
    problem:  `${count} <img> elements are missing width and height attributes, causing Layout Shift (CLS) during page load.`,
    recommendations: [
      'Add width and height to all <img> elements matching the actual image dimensions.',
      'Use CSS aspect-ratio for image containers.',
    ],
  }),
  domWebP: (notWebP, total) => ({
    title:    `Most images are not in WebP format (${notWebP}/${total})`,
    problem:  `${notWebP} of ${total} images are in outdated format (JPEG/PNG). WebP offers 25–35% smaller file size at the same quality.`,
    recommendations: [
      'Convert images to WebP. In WordPress: ShortPixel, Imagify, or Smush.',
      'Use the <picture> element with a fallback for older browsers.',
    ],
  }),
  domDuplicateScripts: (count) => ({
    title:    `${count} duplicate scripts detected`,
    problem:  `The page has ${count} duplicate JavaScript files — the same file is being loaded multiple times.`,
    recommendations: [
      'Check plugin initialization order.',
      'Use wp_enqueue_script() with a unique handle — WordPress automatically deduplicates.',
    ],
  }),
  domBlockingScripts: (blocking, total) => ({
    title:    `${blocking} of ${total} scripts block rendering (missing defer/async)`,
    problem:  `${blocking} scripts in <head> lack the defer or async attribute, blocking page rendering.`,
    recommendations: [
      'Add defer to scripts that don\'t need synchronous execution.',
      'Use async for independent scripts (analytics, chat widgets).',
    ],
  }),
  domAltMissing: (count) => ({
    title:    `${count} images missing alt attribute (accessibility + SEO)`,
    problem:  `${count} <img> elements have no alt attribute — this hinders screen reader navigation and hurts SEO.`,
    recommendations: [
      'Add a descriptive alt attribute to every image.',
      'For decorative images use alt="" (empty string).',
    ],
  }),
  domNoopener: (count) => ({
    title:    `${count} links with target=_blank missing rel="noopener"`,
    problem:  `${count} links opening in a new tab are missing rel="noopener noreferrer", enabling reverse tabnapping attacks.`,
    recommendations: ['Add rel="noopener noreferrer" to all links with target="_blank".'],
  }),
  domConsoleErrors: (count) => ({
    title:    `${count} JavaScript console errors`,
    problem:  `The page generates ${count} JS console errors on load. Errors may indicate broken scripts, missing resources, or configuration issues.`,
    recommendations: [
      'Open DevTools → Console and investigate each error.',
      'Verify all external resources are accessible.',
    ],
  }),
  domOutdatedLibs: (libs) => ({
    title:    `Outdated JS libraries: ${libs}`,
    problem:  `Detected libraries have known security vulnerabilities or are outdated.`,
    recommendations: [
      'Update the listed libraries to their latest versions.',
      'Regularly monitor vulnerabilities via Snyk or OWASP Dependency-Check.',
    ],
  }),
  a11yScore: (score, failCount) => ({
    title:    `Low accessibility score (Accessibility: ${score}/100) — ${failCount} issues`,
    problem:  `Lighthouse Accessibility Score is ${score}/100. The site does not meet WCAG 2.1 standards, excluding some users.`,
    recommendations: [
      'Fix critical a11y issues from the list below.',
      'Test with a screen reader (NVDA/VoiceOver).',
      'Install axe DevTools for continuous monitoring.',
    ],
  }),
  a11yAudits: {
    'color-contrast':        'Insufficient text color contrast',
    'image-alt':             'Images missing alt attribute',
    'label':                 'Form fields missing <label> elements',
    'link-name':             'Links with non-descriptive text (empty or "click here")',
    'button-name':           'Buttons without accessible names',
    'heading-order':         'Incorrect heading hierarchy (H1→H3→H2)',
    'aria-required-attr':    'Missing required ARIA attributes',
    'aria-valid-attr-value': 'Invalid ARIA attribute values',
    'duplicate-id-active':   'Duplicate IDs on active elements',
    'tabindex':              'Problematic tabindex values (>0)',
    'html-lang-valid':       'Missing or invalid lang attribute on <html>',
    'document-title':        'Missing page title (<title>)',
    'frame-title':           'iframe elements without title attribute',
    'input-image-alt':       'Image buttons (input[type=image]) without alt',
    'select-name':           '<select> fields without accessible names',
    'tap-targets':           'Touch targets too small on mobile (<48×48px)',
  },
  seoScore: (score) => ({
    title:    `Low SEO score (${score}/100)`,
    problem:  `Lighthouse SEO Score is ${score}/100, indicating crawlability issues or technical SEO shortcomings.`,
    recommendations: [
      'Fix all SEO issues from the list below.',
      'Set up Google Search Console and monitor indexing.',
    ],
  }),
  seoMetaDesc: () => ({
    title:    'Missing meta description',
    problem:  'The page has no meta description — search engines generate their own snippet from page content, which may lower CTR.',
    recommendations: [
      'Add a unique meta description (120–160 characters) for each page.',
      'In WordPress: use Yoast SEO or RankMath.',
    ],
  }),
  seoDocTitle: () => ({
    title:    'Missing <title> tag',
    problem:  'The page has no <title> tag — this is critical for both SEO and accessibility.',
    recommendations: ['Add a unique <title> tag for each page (50–60 characters).'],
  }),
  seoLinkText: () => ({
    title:    'Links with non-descriptive text ("click here", "read more")',
    problem:  'The page contains links with non-descriptive text, hindering screen reader navigation and reducing SEO value.',
    recommendations: [
      'Replace link texts with descriptive phrases.',
      'Avoid "click here", "read more", "more" without context.',
    ],
  }),
  seoCrawlable: () => ({
    title:    'Links not crawlable by search engine robots',
    problem:  'The page contains links implemented as JavaScript or with onclick attributes that may not be indexed by Google.',
    recommendations: [
      'Use standard <a href="..."> tags for important links.',
      'Avoid navigation based solely on JavaScript.',
    ],
  }),
  seoHreflang: () => ({
    title:    'Invalid hreflang attributes (multilingual)',
    problem:  'The page has invalid hreflang attributes, which may cause issues with indexing in localized search results.',
    recommendations: [
      'Verify language and country codes in hreflang attributes.',
      'Use Google Search Console → Enhancements → hreflang.',
    ],
  }),
  seoRobotsTxt: (details) => ({
    title:    'Errors in robots.txt',
    problem:  `The robots.txt file contains errors: ${details}. This may cause incorrect page indexing.`,
    recommendations: [
      'Check robots.txt in Google Search Console → robots.txt tester.',
      'Ensure important site sections are not blocked by Disallow.',
    ],
  }),
  bpScore: (score) => ({
    title:    `Low Best Practices score (${score}/100)`,
    problem:  `Lighthouse Best Practices Score is ${score}/100, indicating use of deprecated APIs, HTTPS issues, or other technical concerns.`,
    recommendations: ['Check details in Lighthouse → Best Practices tab.'],
  }),
  psiCwvFailed: (failed) => ({
    title:    `Core Web Vitals: ${failed ? 'FAILED ❌' : 'Needs Improvement ⚠'} — real user data (CrUX)`,
    problem:  `Google Chrome UX Report (CrUX) indicates Core Web Vitals ${failed ? 'do not meet' : 'need improvement for'} Google thresholds. This may negatively impact search rankings.`,
    recommendations: [
      'Focus on improving LCP, CLS, and INP based on CrUX data (real users > lab data).',
      'Monitor CrUX via Google Search Console → Core Web Vitals.',
    ],
  }),
  pluginSmtp: () => ({
    title:   'SMTP plugin — configuration verification required',
    problem: 'SMTP plugin detected. May contain plaintext credentials or SSRF-vulnerable configurations.',
  }),
  pluginDevtools: () => ({
    title:   'Developer/debug plugins active on production',
    problem: 'Development or debug plugins detected on production environment. May expose configuration details or debugging information.',
  }),
  pluginRisky: () => ({
    title:   'Risky plugin detected',
    problem: 'Plugin with a history of critical security vulnerabilities.',
  }),
};

const EN_SPRINT: SprintTranslations = {
  s1name: 'Sprint 1 — Security & Quick Wins',
  s1goal: 'Immediate security improvements and elimination of critical issues',
  s2name: 'Sprint 2 — Performance Optimization',
  s2goal: 'Measurable improvement of Core Web Vitals and Lighthouse Performance Score',
  s3name: 'Sprint 3 — Accessibility & Code Quality',
  s3goal: 'Accessibility improvements, SEO fixes, and technical debt removal',
};

const EN_LABEL: LabelTranslations = {
  priority: { critical: 'Critical', urgent: 'Urgent', normal: 'Normal', info: 'Info' },
  area:     { good: '✓ Good', warn: 'Needs Work', bad: 'Critical', na: '—' },
  crux:     { FAST: 'Fast', AVERAGE: 'Average', SLOW: 'Slow' },
  staticAnalysisNote: 'PHP static code analysis was not run — requires repository access (SFTP/Git).',
  list: {
    unusedFiles:     'Files with most unused code (remove or load conditionally):',
    cacheOwn:        'Own resources missing cache headers (set Cache-Control: max-age=31536000, immutable):',
    cacheExt:        'External resources without cache headers (no control — consider self-hosting or CDN proxy):',
    legacyFiles:     'Files with legacy code (polyfills for modern browsers):',
    imgToOptimize:   'Images to optimize (sorted by potential savings):',
    lazyAddTo:       'Add loading="lazy" to each of the following images (below fold):',
    imgNeedDims:     'Images needing width and height attributes:',
    blockingScripts: 'Scripts to fix (add defer or async):',
    altMissing:      'Add descriptive alt attributes to content images (use alt="" for decorative):',
    a11yIssues:      (n) => `Specific issues detected by Lighthouse (${n}):`,
    a11yCheck:       (title) => `  (Check in DevTools → Lighthouse → Accessibility → ${title})`,
    moreItems:       (n) => `  … and ${n} more.`,
  },
};

const EN_TPL: TemplateTranslations = {
  technicalReport:    'Technical Report',
  auditDate:          'Date',
  auditTime:          'Audit Time',
  overallScore:       'Overall Score',
  executiveSummary:   'Executive Summary',
  toc1:               '1. Performance Optimization',
  toc2:               '2. Security',
  toc2a:              '2a. WordPress — Specific',
  toc3:               '3. Accessibility',
  toc4:               '4. SEO',
  toc5:               '5. Best Practices',
  tocIssues:          'issues',
  summaryNum:         'Summary',
  summaryTitle:       'Audit Results',
  cardCritical:       'Critical',
  cardUrgent:         'Urgent',
  cardNormal:         'Normal',
  cardPassed:         'Passed',
  dataCoverage:       'Data Coverage:',
  dataSecurityHttp:   'HTTP Security',
  multiUrlNote:       (url, count) => `ℹ Lighthouse and CrUX data refer to the primary page: ${url}. Results for the remaining ${count} URL(s) are included in the issue sections below.`,
  metricCol:          'Metric',
  mobileCol:          'Mobile',
  desktopCol:         'Desktop',
  thresholdGood:      '"Good" threshold',
  cruxTitle:          'Core Web Vitals — Real User Data (Chrome UX Report)',
  cruxSub:            'Data collected from Chrome browsers visiting the site over the last 28 days. More representative than lab results.',
  cruxMetricCol:      'Metric',
  cruxValueCol:       'Value (p75)',
  cruxRatingCol:      'Rating',
  areaTableTitle:     'Service Status Summary',
  areaColArea:        'Area',
  areaColRating:      'Rating',
  areaColComment:     'Comment',
  areaMobilePerf:     'Mobile Performance',
  areaDesktopPerf:    'Desktop Performance',
  areaCwv:            'Core Web Vitals (real users)',
  areaSecurity:       'Security',
  areaAccessibility:  'Accessibility',
  areaSeo:            'SEO',
  areaSecNeedsWork:   'Needs Work',
  areaSecToVerify:    'Review Required',
  areaSecGood:        '✓ Good',
  areaSecProblems:    (n) => `${n} security issues`,
  areaWpProblems:     (n) => `${n} WordPress-specific issues`,
  flatTableTitle:     'Issues by Priority',
  flatColNum:         '#',
  flatColProblem:     'Issue',
  flatColPriority:    'Priority',
  flatColEstimate:    'Estimate',
  thirdPartyTitle:    'Third-party Domains',
  thirdPartySub:      'Domains loading resources from outside the main site. Each external domain adds a DNS+TCP+TLS connection (50–150 ms delay).',
  thirdPartyColDomain:'Domain',
  thirdPartyColPurpose:'Purpose',
  thirdPartyColReqs:  'Requests',
  thirdPartyColTransfer:'Transfer',
  detectedLibraries:  'Detected JS Libraries:',
  detectedPlugins:    'Detected WordPress Plugins:',
  sec1num:            'Section 1',
  sec1title:          'Performance Optimization',
  sec2num:            'Section 2',
  sec2title:          'Security',
  sec2anum:           'Section 2a',
  sec2atitle:         'WordPress — Specific',
  sec3num:            'Section 3',
  sec3title:          'Accessibility',
  sec4num:            'Section 4',
  sec4title:          'SEO',
  sec5num:            'Section 5',
  sec5title:          'Best Practices',
  problemLabel:       'Problem',
  recsLabel:          'Recommendations',
  roadmapNum:         'Final Report',
  roadmapTitle:       'Roadmap & Implementation Plan',
  roadmapTotalEst:    (h) => `Total estimate: ${h}`,
  roadmapNote:        'covers all identified issues. Time may vary depending on environment complexity and code access.',
  staticNum:          'Supplement',
  staticTitle:        'Source Code Audit (PHP)',
  staticSasAvailable: 'PHP static analysis results are available in the attached SAST file.',
  staticDisabledH:    'PHP static code analysis was not run as part of this review.',
  staticDisabledBody: 'Automated tools (Lighthouse, Puppeteer, HTTP scanners) analyze only the visible surface of the site — headers, DOM, network resources. Assessing business logic security, theme code quality, and plugin vulnerabilities requires:',
  staticDisabledItems:['access to a Git or SFTP repository,', 'running SAST tools (PHPStan, Psalm, RIPS) on PHP code,', 'manual code review by a developer or security specialist.'],
  staticDisabledNote: 'Once repository access is provided, the audit can be extended to include static analysis with an updated report.',
  methNum:            'Methodology',
  methTitle:          'Audit Methods & Limitations',
  methColMethod:      'Method',
  methColScope:       'Scope',
  methColLimits:      'Limitations',
  methRows: [
    { method: 'Lighthouse (lab)',          scope: 'Performance, accessibility, SEO, best practices — simulation in a controlled Chrome environment',       limits: 'Lab conditions; results may differ from real user experience on mobile devices' },
    { method: 'PageSpeed / CrUX (field)', scope: 'Core Web Vitals measured on real Chrome users over the last 28 days',                                   limits: 'Requires minimum organic traffic; data may be unavailable for new or low-traffic sites' },
    { method: 'HTTP / DOM Analysis',       scope: 'Security headers, SSL certificate, DNS, DOM structure, resources, third-party',                        limits: 'Visible attack surface only; without PHP code access, theme logic cannot be evaluated' },
    { method: 'WordPress fingerprint',     scope: 'Exposed endpoints, version, user enumeration, detected plugins and theme',                             limits: 'Passive analysis of public sources; does not replace a penetration test' },
  ],
  methLegal:          'Legal note: Scanning was performed solely within the scope of the client\'s written consent. This document is a working material and does not constitute legal advice or a security certificate.',
  nextNum:            'Next',
  nextTitle:          'Recommended Next Steps',
  nextSteps: [
    { title: 'Prioritise critical and urgent findings',    body: 'Discuss with the business owner and technical team; determine which issues are blocking traffic growth or creating reputational risk.' },
    { title: 'Execute roadmap in sprints',                  body: 'Sprint 1 (security and quick wins) → Sprint 2 (Core Web Vitals) → Sprint 3 (accessibility, code).' },
    { title: 'Regression measurement',                      body: 'Re-run Lighthouse and CrUX audit after each sprint to confirm improvements and detect regressions introduced by other changes.' },
    { title: 'Optional: PHP static code audit',             body: 'Once repository (Git/SFTP) access is provided, extend the audit with SAST scanning of the theme and active plugins.' },
  ],
  nextRoadmapRef:     (h) => `Total estimated time: ${h}.`,
  footerGenerated:    'Report automatically generated by',
  footerAuditTime:    'Audit time:',
  footerConfidential: (c) => `Confidential — for ${c} only`,

  // Cover extras
  introPreparedFor:   'Prepared for:',
  coverLogoAlt:       'Client logo',
  coverPagesLabel:    'pages',
  coverPagesAnd:      'and more',

  // TOC
  tocTitle:           'Table of Contents',

  // Intro / Audit scope section
  introTitle:         'Audit Scope',
  introBodyPre:       'This audit covers a comprehensive technical analysis of',
  introBodyPost:      'across four key areas: performance optimization, security, accessibility, and code quality. The goal is to present the current state of the site, identify issues requiring attention, and define the scope of work needed for improvement.',

  // Intro chips
  chipHttp:           'HTTP and SSL header analysis',
  chipLighthouse:     '— performance, accessibility, SEO',
  chipDom:            'DOM Analysis — images, scripts, third-party',
  chipCrux:           'Chrome UX Report — real user data',
  chipWp:             'WordPress endpoints, plugins, enumeration',
  chipDate:           'Audit date:',

  // Resource strip labels
  resRequests:        'HTTP Requests',
  resTransfer:        'Total Transfer',
  resImages:          'Images',
  resScripts:         'JS Scripts',
  resThirdParty:      'Third-party Domains',
  resPlugins:         'Detected Plugins',

  // CrUX extras
  cruxOverall:        'Core Web Vitals (overall)',
};

// ═════════════════════════════════════════════════════════════════════════════
//  Locale registry
// ═════════════════════════════════════════════════════════════════════════════

const TRANSLATIONS: Record<Locale, Translations> = {
  pl: { tpl: PL_TPL, issue: PL_ISSUE, sprint: PL_SPRINT, label: PL_LABEL },
  en: { tpl: EN_TPL, issue: EN_ISSUE, sprint: EN_SPRINT, label: EN_LABEL },
};

export function getT(locale: Locale | string | undefined): Translations {
  return TRANSLATIONS[(locale ?? 'pl') as Locale] ?? TRANSLATIONS.pl;
}
