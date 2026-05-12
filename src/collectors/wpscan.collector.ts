/**
 * WPScan Cloud API collector
 * Queries api.wpscan.com for known CVEs in:
 *   – WordPress core (by version)
 *   – Detected plugins (by slug + version)
 *   – Detected theme (by slug + version)
 *
 * Requires a free or paid API token from https://wpscan.com/
 * Rate limits: free = 25 req/day, paid plans = higher
 *
 * Docs: https://wpscan.com/api
 */

import axios from 'axios';
import type {
  SecurityResult,
  WpscanResult,
  WpscanVulnerability,
  WpscanPluginEntry,
} from '../types/index.js';

const BASE_URL = 'https://wpscan.com/api/v3';
const TIMEOUT  = 20_000; // ms — cloud API can be slow

// ─── Helpers ──────────────────────────────────────────────────────────────────

function makeClient(apiToken: string) {
  return axios.create({
    baseURL: BASE_URL,
    timeout: TIMEOUT,
    headers: {
      Authorization: `Token token=${apiToken}`,
      'User-Agent':  'wp-auditor/1.0 (+https://github.com/your-org/wp-auditor)',
    },
    validateStatus: () => true,
  });
}

/** Parse WPScan API "vulnerabilities" array into our type */
function parseVulns(raw: unknown[]): WpscanVulnerability[] {
  if (!Array.isArray(raw)) return [];
  return raw.map((v: any) => ({
    id:           String(v.id ?? ''),
    title:        String(v.title ?? 'Unknown'),
    created_at:   String(v.created_at ?? ''),
    updated_at:   v.updated_at   ? String(v.updated_at)   : undefined,
    published_at: v.published_at ? String(v.published_at) : undefined,
    cvss: v.cvss ? { score: Number(v.cvss.score), vector: String(v.cvss.vector) } : undefined,
    references: v.references ? {
      cve:        Array.isArray(v.references.cve)        ? v.references.cve        : undefined,
      url:        Array.isArray(v.references.url)        ? v.references.url        : undefined,
      metasploit: Array.isArray(v.references.metasploit) ? v.references.metasploit : undefined,
    } : undefined,
    fixed_in: v.fixed_in ?? null,
  }));
}

/** Normalise WP version string: "6.5.3" stays, "6.5" stays, "6" → skip (too vague) */
function normWpVersion(raw: string | null): string | null {
  if (!raw) return null;
  const clean = raw.trim().replace(/[^0-9.]/g, '');
  return clean.split('.').length >= 2 ? clean : null;
}

/** Sanitise a plugin/theme slug for the API path */
function sanitizeSlug(slug: string): string {
  return slug.toLowerCase().replace(/[^a-z0-9-]/g, '');
}

function cvssScore(v: WpscanVulnerability): number {
  return v.cvss?.score ?? 0;
}

// ─── Collector ────────────────────────────────────────────────────────────────

export async function collectWpscan(
  security: SecurityResult,
  apiToken: string,
): Promise<WpscanResult> {

  const http    = makeClient(apiToken);
  const wp      = security.wordpress;

  let wpCoreVulns: WpscanVulnerability[] = [];
  const pluginVulns: WpscanPluginEntry[] = [];
  const themeVulns:  WpscanPluginEntry[] = [];
  const errors: string[] = [];

  // ── 1. WP Core ──────────────────────────────────────────────────────────────
  const wpVersion = normWpVersion(wp.versionExposed);
  if (wpVersion) {
    try {
      const res = await http.get(`/wordpresses/${encodeURIComponent(wpVersion)}`);
      if (res.status === 200 && res.data) {
        const key = Object.keys(res.data)[0]; // e.g. "6.5.3"
        const entry = key ? res.data[key] : null;
        wpCoreVulns = parseVulns(entry?.vulnerabilities ?? []);
      } else if (res.status === 401) {
        errors.push('WPScan: Nieprawidłowy token API (401)');
      } else if (res.status === 429) {
        errors.push('WPScan: Przekroczono limit zapytań (429) — spróbuj później');
      }
    } catch (err) {
      errors.push(`WPScan core lookup failed: ${String(err)}`);
    }
  }

  // ── 2. Plugins ──────────────────────────────────────────────────────────────
  for (const plugin of wp.detectedPlugins) {
    const slug = sanitizeSlug(plugin.slug);
    if (!slug) continue;
    try {
      const res = await http.get(`/plugins/${encodeURIComponent(slug)}`);
      if (res.status === 200 && res.data) {
        const key   = Object.keys(res.data)[0];
        const entry = key ? res.data[key] : null;
        const vulns = parseVulns(entry?.vulnerabilities ?? []);
        // Filter to vulns that affect the detected version (if version known)
        const relevant = plugin.version
          ? vulns.filter(v => {
              if (!v.fixed_in) return true; // unfixed — always relevant
              return compareVersions(plugin.version!, v.fixed_in) < 0;
            })
          : vulns;
        pluginVulns.push({
          slug,
          name:    entry?.friendly_name ?? slug,
          version: plugin.version,
          vulns:   relevant,
        });
      }
      // 404 = plugin not in WPScan DB — not an error
    } catch (err) {
      errors.push(`WPScan plugin lookup (${slug}): ${String(err)}`);
    }
  }

  // ── 3. Theme ────────────────────────────────────────────────────────────────
  if (wp.detectedTheme) {
    const slug = sanitizeSlug(wp.detectedTheme);
    if (slug) {
      try {
        const res = await http.get(`/themes/${encodeURIComponent(slug)}`);
        if (res.status === 200 && res.data) {
          const key   = Object.keys(res.data)[0];
          const entry = key ? res.data[key] : null;
          const vulns = parseVulns(entry?.vulnerabilities ?? []);
          themeVulns.push({
            slug,
            name:    entry?.friendly_name ?? slug,
            version: null,
            vulns,
          });
        }
      } catch (err) {
        errors.push(`WPScan theme lookup (${slug}): ${String(err)}`);
      }
    }
  }

  // ── Totals ───────────────────────────────────────────────────────────────────
  const allVulns = [
    ...wpCoreVulns,
    ...pluginVulns.flatMap(p => p.vulns),
    ...themeVulns.flatMap(t => t.vulns),
  ];

  return {
    wpCoreVulns,
    pluginVulns,
    themeVulns,
    totalVulns:    allVulns.length,
    criticalVulns: allVulns.filter(v => cvssScore(v) >= 7.0).length,
    highVulns:     allVulns.filter(v => cvssScore(v) >= 4.0 && cvssScore(v) < 7.0).length,
    error:         errors.length > 0 ? errors.join('; ') : undefined,
  };
}

// ─── Semver compare (simplified, no pre-releases) ─────────────────────────────

function compareVersions(a: string, b: string): number {
  const pa = a.split('.').map(Number);
  const pb = b.split('.').map(Number);
  const len = Math.max(pa.length, pb.length);
  for (let i = 0; i < len; i++) {
    const diff = (pa[i] ?? 0) - (pb[i] ?? 0);
    if (diff !== 0) return diff;
  }
  return 0;
}
