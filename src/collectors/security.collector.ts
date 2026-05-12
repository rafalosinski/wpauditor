import axios, { type AxiosResponse } from 'axios';
import * as dns from 'dns/promises';
import * as tls from 'tls';
import * as net from 'net';
import { URL } from 'url';
import type {
  SecurityResult,
  DetectedPlugin,
  SslResult,
  DnsResult,
} from '../types/index.js';

const UA =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 ' +
  '(KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36';

function makeHttp(timeoutMs = 15_000) {
  return axios.create({
    timeout: timeoutMs,
    headers: { 'User-Agent': UA },
    maxRedirects: 10,
    validateStatus: () => true, // never throw on non-2xx
  });
}

// ─── Security Collector ───────────────────────────────────────────────────────

export async function collectSecurity(rawUrl: string, timeoutMs?: number): Promise<SecurityResult> {
  const http = makeHttp(timeoutMs);
  const url = normalizeUrl(rawUrl);
  const parsed = new URL(url);
  const hostname = parsed.hostname;

  // Run all checks concurrently
  const [mainResponse, wpChecks, ssl, dnsInfo] = await Promise.allSettled([
    http.get(url),
    checkWordPressEndpoints(url, http),
    checkSSL(hostname, 443),
    checkDNS(hostname),
  ]);

  const res   = mainResponse.status === 'fulfilled' ? mainResponse.value : null;
  const wp    = wpChecks.status    === 'fulfilled' ? wpChecks.value    : defaultWpChecks();
  const sslR  = ssl.status         === 'fulfilled' ? ssl.value         : { valid: false, issuer: null, validFrom: null, validTo: null, daysUntilExpiry: null, protocol: null, error: 'SSL check failed' };
  const dnsR  = dnsInfo.status     === 'fulfilled' ? dnsInfo.value     : { hasSPF: false, hasDMARC: false, hasMX: false, spfRecord: null, dmarcRecord: null };

  const rawHeaders = res ? normalizeHeaders(res.headers) : {};
  const finalUrl   = res?.request?.res?.responseUrl ?? url;

  return {
    url,
    finalUrl,
    statusCode:    res?.status ?? 0,
    redirectChain: extractRedirectChain(res),

    headers: {
      raw:                    rawHeaders,
      contentSecurityPolicy:  rawHeaders['content-security-policy'] ?? null,
      strictTransportSecurity: rawHeaders['strict-transport-security'] ?? null,
      xFrameOptions:          rawHeaders['x-frame-options'] ?? null,
      xContentTypeOptions:    rawHeaders['x-content-type-options'] ?? null,
      referrerPolicy:         rawHeaders['referrer-policy'] ?? null,
      permissionsPolicy:      rawHeaders['permissions-policy'] ?? null,
      crossOriginOpenerPolicy: rawHeaders['cross-origin-opener-policy'] ?? null,
      xPoweredBy:             rawHeaders['x-powered-by'] ?? null,
      server:                 rawHeaders['server'] ?? null,
    },

    wordpress: wp,
    ssl:       sslR,
    dns:       dnsR,
  };
}

// ─── WordPress Specific Checks ────────────────────────────────────────────────

async function checkWordPressEndpoints(baseUrl: string, http: ReturnType<typeof makeHttp>) {
  const parsed  = new URL(baseUrl);
  const origin  = parsed.origin;

  const endpoints = {
    login:    `${origin}/wp-login.php`,
    xmlrpc:   `${origin}/xmlrpc.php`,
    readme:   `${origin}/readme.html`,
    license:  `${origin}/license.txt`,
    debugLog: `${origin}/wp-content/debug.log`,
    uploads:  `${origin}/wp-content/uploads/`,
    restUsers: `${origin}/wp-json/wp/v2/users`,
    restRoot:  `${origin}/wp-json/`,
    wpAdmin:  `${origin}/wp-admin/`,
  };

  const [
    loginRes,
    xmlrpcRes,
    readmeRes,
    licenseRes,
    debugLogRes,
    uploadsRes,
    restUsersRes,
    restRootRes,
    mainPageRes,
  ] = await Promise.allSettled([
    http.get(endpoints.login),
    http.get(endpoints.xmlrpc),
    http.get(endpoints.readme),
    http.get(endpoints.license),
    http.get(endpoints.debugLog),
    http.get(endpoints.uploads),
    http.get(endpoints.restUsers),
    http.get(endpoints.restRoot),
    http.get(baseUrl),
  ]);

  const mainHtml = mainPageRes.status === 'fulfilled'
    ? (mainPageRes.value.data as string)
    : '';

  // Detect WP version and full generator meta string
  const versionFromMeta = extractWpVersion(mainHtml);
  const generatorMeta   = extractGeneratorMeta(mainHtml);

  // Detect if it's WordPress at all
  const isWordPress = detectWordPress(mainHtml, restRootRes);

  // REST API namespaces → plugin enumeration
  let wpApiNamespaces: string[] = [];
  let detectedPlugins: DetectedPlugin[] = [];

  if (restRootRes.status === 'fulfilled' && restRootRes.value.status === 200) {
    const body = restRootRes.value.data as Record<string, unknown>;
    wpApiNamespaces = (body.namespaces as string[]) ?? [];
    detectedPlugins = inferPluginsFromNamespaces(wpApiNamespaces);
  }

  // Also detect plugins from script/style paths in HTML
  const pluginsFromAssets = extractPluginsFromHtml(mainHtml);
  detectedPlugins = mergePlugins(detectedPlugins, pluginsFromAssets);

  // Detected theme
  const detectedTheme = extractThemeFromHtml(mainHtml);

  // REST API users endpoint — does it expose users without auth?
  const restApiUserEnum = (() => {
    if (restUsersRes.status !== 'fulfilled') return false;
    const { status, data } = restUsersRes.value;
    if (status !== 200) return false;
    return Array.isArray(data) && data.length > 0;
  })();

  // Login page accessible?
  const loginPageAccessible =
    loginRes.status === 'fulfilled' && loginRes.value.status === 200;

  // xmlrpc accessible?
  const xmlrpcAccessible = (() => {
    if (xmlrpcRes.status !== 'fulfilled') return false;
    const { status, data } = xmlrpcRes.value;
    const body = String(data ?? '');
    return (
      status === 200 ||
      status === 405 ||
      body.toLowerCase().includes('xml-rpc')
    );
  })();

  // readme.html exposed?
  const readmeExposed =
    readmeRes.status === 'fulfilled' && readmeRes.value.status === 200;

  // license.txt exposed?
  const licenseExposed =
    licenseRes.status === 'fulfilled' && licenseRes.value.status === 200;

  // debug.log exposed?
  const debugLogExposed =
    debugLogRes.status === 'fulfilled' && debugLogRes.value.status === 200;

  // wp-content/uploads/ directory listing?
  const directoryListing = (() => {
    if (uploadsRes.status !== 'fulfilled') return false;
    const body = String(uploadsRes.value.data ?? '');
    return (
      uploadsRes.value.status === 200 &&
      (body.includes('Index of') || body.includes('<a href="'))
    );
  })();

  return {
    isWordPress,
    versionExposed:    versionFromMeta,
    generatorMeta,
    loginPageAccessible,
    xmlrpcAccessible,
    restApiUserEnum,
    readmeExposed,
    licenseExposed,
    debugLogExposed,
    directoryListing,
    detectedPlugins,
    detectedTheme,
    wpApiNamespaces,
  };
}

// ─── SSL Check ────────────────────────────────────────────────────────────────

function checkSSL(hostname: string, port: number): Promise<SslResult> {
  return new Promise((resolve) => {
    const socket = tls.connect(
      { host: hostname, port, servername: hostname, rejectUnauthorized: false },
      () => {
        try {
          const cert = socket.getPeerCertificate(true);
          const protocol = socket.getProtocol();

          if (!cert || !cert.subject) {
            socket.destroy();
            return resolve({ valid: false, issuer: null, validFrom: null, validTo: null, daysUntilExpiry: null, protocol, error: 'No certificate' });
          }

          const validTo   = new Date(cert.valid_to);
          const validFrom = new Date(cert.valid_from);
          const now       = new Date();
          const daysUntilExpiry = Math.floor((validTo.getTime() - now.getTime()) / 86_400_000);
          const issuer    = (cert.issuer as Record<string, string | undefined>)?.O ?? (cert.issuer as Record<string, string | undefined>)?.CN ?? null;

          socket.destroy();
          resolve({
            valid:           daysUntilExpiry > 0 && socket.authorized !== false,
            issuer,
            validFrom:       validFrom.toISOString(),
            validTo:         validTo.toISOString(),
            daysUntilExpiry,
            protocol:        protocol ?? null,
            error:           null,
          });
        } catch (err) {
          socket.destroy();
          resolve({ valid: false, issuer: null, validFrom: null, validTo: null, daysUntilExpiry: null, protocol: null, error: String(err) });
        }
      }
    );
    socket.on('error', (err) => {
      resolve({ valid: false, issuer: null, validFrom: null, validTo: null, daysUntilExpiry: null, protocol: null, error: err.message });
    });
    socket.setTimeout(10_000, () => {
      socket.destroy();
      resolve({ valid: false, issuer: null, validFrom: null, validTo: null, daysUntilExpiry: null, protocol: null, error: 'Timeout' });
    });
  });
}

// ─── DNS Check ────────────────────────────────────────────────────────────────

async function checkDNS(hostname: string): Promise<DnsResult> {
  try {
    const [txtRecords, mxRecords] = await Promise.allSettled([
      dns.resolveTxt(hostname),
      dns.resolveMx(hostname),
    ]);

    const txtFlat: string[] =
      txtRecords.status === 'fulfilled'
        ? txtRecords.value.map((r) => r.join('')).flat()
        : [];

    const spfRecord   = txtFlat.find((r) => r.startsWith('v=spf1')) ?? null;
    const hasMX       = mxRecords.status === 'fulfilled' && mxRecords.value.length > 0;

    // DMARC is at _dmarc.hostname
    let dmarcRecord: string | null = null;
    try {
      const dmarcTxt = await dns.resolveTxt(`_dmarc.${hostname}`);
      dmarcRecord    = dmarcTxt.flat().find((r) => r.startsWith('v=DMARC1')) ?? null;
    } catch {}

    return {
      hasSPF:    spfRecord !== null,
      hasDMARC:  dmarcRecord !== null,
      hasMX,
      spfRecord,
      dmarcRecord,
    };
  } catch {
    return { hasSPF: false, hasDMARC: false, hasMX: false, spfRecord: null, dmarcRecord: null };
  }
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function normalizeUrl(raw: string): string {
  if (!raw.startsWith('http://') && !raw.startsWith('https://')) {
    raw = `https://${raw}`;
  }
  return raw.replace(/\/$/, '');
}

function normalizeHeaders(headers: Record<string, unknown>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(headers)) {
    out[k.toLowerCase()] = Array.isArray(v) ? v.join(', ') : String(v ?? '');
  }
  return out;
}

function extractRedirectChain(res: AxiosResponse | null): string[] {
  if (!res) return [];
  const chain: string[] = [];
  // Axios stores redirects in request._redirectable (undocumented but reliable)
  try {
    const redirects = (res.request as Record<string, unknown>)?._redirectable as Record<string, unknown>;
    if (redirects?._redirects) {
      const arr = redirects._redirects as Array<{ url: string }>;
      return arr.map((r) => r.url);
    }
  } catch {}
  return chain;
}

function extractWpVersion(html: string): string | null {
  const match = html.match(/<meta[^>]+name=["']generator["'][^>]*content=["']WordPress\s+([\d.]+)["']/i);
  return match?.[1] ?? null;
}

/** Extract the full content="" value of any meta[name=generator] tag */
function extractGeneratorMeta(html: string): string | null {
  const match = html.match(/<meta[^>]+name=["']generator["'][^>]*content=["']([^"']+)["']/i);
  return match?.[1] ?? null;
}

function detectWordPress(html: string, restRootRes: PromiseSettledResult<AxiosResponse>): boolean {
  if (html.includes('wp-content') || html.includes('wp-includes')) return true;
  if (restRootRes.status === 'fulfilled') {
    const body = restRootRes.value.data as Record<string, unknown>;
    if (body?.namespaces || body?.authentication) return true;
  }
  return false;
}

/** Map known REST API namespaces → plugin slugs */
const NAMESPACE_PLUGIN_MAP: Record<string, string> = {
  'contact-form-7/v1':    'contact-form-7',
  'woocommerce/v3':       'woocommerce',
  'wp-rocket/v1':         'wp-rocket',
  'rank-math/v1':         'rank-math-seo',
  'yoast/v1':             'wordpress-seo',
  'polylang/v1':          'polylang',
  'wpml/v1':              'sitepress-multilingual-cms',
  'wordfence/v1':         'wordfence',
  'jetpack/v4':           'jetpack',
  'wpforms/v1':           'wpforms-lite',
  'elementor/v1':         'elementor',
  'wp-json/oembed/1.0':   '',
};

function inferPluginsFromNamespaces(namespaces: string[]): DetectedPlugin[] {
  return namespaces
    .filter((ns) => NAMESPACE_PLUGIN_MAP[ns])
    .map((ns) => ({
      slug:    NAMESPACE_PLUGIN_MAP[ns],
      version: null,
      source:  'rest-api' as const,
    }));
}

/** Extract plugin slugs from wp-content/plugins/ paths in HTML */
function extractPluginsFromHtml(html: string): DetectedPlugin[] {
  const pluginPaths = html.matchAll(/wp-content\/plugins\/([a-z0-9-_]+)(?:\/[^"'?]*)?(?:\?ver=([\d.]+))?/gi);
  const seen = new Set<string>();
  const plugins: DetectedPlugin[] = [];

  for (const match of pluginPaths) {
    const slug    = match[1];
    const version = match[2] ?? null;
    if (!seen.has(slug)) {
      seen.add(slug);
      plugins.push({ slug, version, source: 'script-src' });
    }
  }
  return plugins;
}

function extractThemeFromHtml(html: string): string | null {
  const match = html.match(/wp-content\/themes\/([a-z0-9-_]+)\//i);
  return match?.[1] ?? null;
}

function mergePlugins(a: DetectedPlugin[], b: DetectedPlugin[]): DetectedPlugin[] {
  const map = new Map<string, DetectedPlugin>();
  for (const p of [...a, ...b]) {
    const existing = map.get(p.slug);
    if (!existing || (!existing.version && p.version)) {
      map.set(p.slug, p);
    }
  }
  return Array.from(map.values());
}

function defaultWpChecks() {
  return {
    isWordPress:          false,
    versionExposed:       null,
    generatorMeta:        null,
    loginPageAccessible:  false,
    xmlrpcAccessible:     false,
    restApiUserEnum:      false,
    readmeExposed:        false,
    licenseExposed:       false,
    debugLogExposed:      false,
    directoryListing:     false,
    detectedPlugins:      [],
    detectedTheme:        null,
    wpApiNamespaces:      [],
  };
}
