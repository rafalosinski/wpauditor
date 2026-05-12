import { useState, useRef, useEffect, useCallback, type ChangeEvent } from 'react';

// ─── Types ────────────────────────────────────────────────────────────────────

interface BrandingForm {
  accentColor:    string;
  coverFrom:      string;
  coverTo:        string;
  coverTextColor: string;
  coverMutedColor:string;
  tableHeadBg:    string;
  tableHeadText:  string;
  logoUrl:        string;
  auditorLabel:   string;
}

interface FormConfig {
  urls:            string[];
  clientName:      string;
  siteName:        string;
  categories: {
    performance: boolean; security: boolean; accessibility: boolean;
    seo: boolean; pwa: boolean; wordpress: boolean;
  };
  thresholds: {
    performanceScore: number; accessibilityScore: number; seoScore: number;
    lcp: number; fcp: number; tbt: number; cls: number; ttfb: number;
  };
  lighthouse:      { mobile: boolean; desktop: boolean; saveRawJson: boolean };
  http:            { enabled: boolean; timeoutMs: number };
  psi:             { enabled: boolean; apiKey: string };
  wpscan:          { enabled: boolean; apiToken: string };
  ssl:             { enabled: boolean };
  dns:             { enabled: boolean };
  pageAnalytics:   { enabled: boolean };
  concurrency:     number;
  formats:         string[];
  locale:          'pl' | 'en';
  includeScreenshots: boolean;
  narrativeEnabled:   boolean;
  narrativeProvider:  'claude' | 'deepseek';
  narrativeApiKey:    string;
  narrativeModel:     string;
  narrativeTemperature: number;
  narrativeEmitMarkdown: boolean;
  narrativeEmitHtml:     boolean;
  branding: BrandingForm;
}

// Loose shape of an imported JSON config (mirrors AuditConfig)
interface JsonConfig {
  clientName?:  string;
  siteName?:    string;
  urls?:        string[];
  concurrency?: number;
  categories?:  Partial<FormConfig['categories']>;
  thresholds?:  Partial<FormConfig['thresholds']>;
  lighthouse?: { mobile?: boolean; desktop?: boolean; saveRawJson?: boolean };
  http?:        { enabled?: boolean; timeoutMs?: number };
  ssl?:         { enabled?: boolean };
  dns?:         { enabled?: boolean };
  pageAnalytics?: { enabled?: boolean };
  psi?:         { enabled?: boolean; apiKey?: string };
  wpscan?:      { enabled?: boolean; apiToken?: string };
  report?: {
    locale?:             'pl' | 'en';
    format?:             string[];
    includeScreenshots?: boolean;
  };
  narrative?: {
    enabled?:      boolean;
    provider?:     string;
    apiKey?:       string;
    model?:        string;
    temperature?:  number;
    emitMarkdown?: boolean;
    emitHtml?:     boolean;
  };
  branding?: Partial<BrandingForm>;
}

type AuditStatus = 'idle' | 'running' | 'done' | 'error';

interface LogEntry { text: string; type: 'step' | 'status' | 'error'; done?: number; total?: number }

// ─── Defaults ─────────────────────────────────────────────────────────────────

const DEFAULT: FormConfig = {
  urls: [''],
  clientName: '', siteName: '',
  categories: { performance: true, security: true, accessibility: true, seo: true, pwa: false, wordpress: true },
  thresholds: { performanceScore: 90, accessibilityScore: 85, seoScore: 80, lcp: 2500, fcp: 1800, tbt: 200, cls: 0.1, ttfb: 800 },
  lighthouse: { mobile: true, desktop: true, saveRawJson: false },
  http: { enabled: true, timeoutMs: 15000 },
  psi:    { enabled: false, apiKey: '' },
  wpscan: { enabled: false, apiToken: '' },
  ssl: { enabled: true }, dns: { enabled: true }, pageAnalytics: { enabled: true },
  concurrency: 1,
  formats: ['pdf', 'json'],
  locale: 'pl',
  includeScreenshots: true,
  narrativeEnabled: false, narrativeProvider: 'deepseek', narrativeApiKey: '',
  narrativeModel: '', narrativeTemperature: 0.3,
  narrativeEmitMarkdown: true, narrativeEmitHtml: true,
  branding: {
    accentColor: '#63b3ed', coverFrom: '#0f172a', coverTo: '#1e3a5f',
    coverTextColor: '#ffffff', coverMutedColor: '#a0aec0',
    tableHeadBg: '#2d3748', tableHeadText: '#ffffff',
    logoUrl: '', auditorLabel: 'WP Auditor — Poufne',
  },
};

// ─── Config import / export ───────────────────────────────────────────────────

/**
 * Lenient JSON parser — tolerates trailing commas and // line comments.
 * Covers the most common mistakes when editing config files by hand.
 */
function parseJsonc(text: string): unknown {
  // Strip // line comments (but not inside strings)
  const noComments = text.replace(/("(?:[^"\\]|\\.)*")|\/\/[^\n]*/g, (_m, str) => str ?? '');
  // Strip trailing commas before ] or }
  const noTrailing = noComments.replace(/,(\s*[}\]])/g, '$1');
  return JSON.parse(noTrailing);
}

/** Merge an uploaded JSON config (partial AuditConfig shape) into the form state. */
function applyConfig(json: JsonConfig, prev: FormConfig): FormConfig {
  const f: FormConfig = { ...prev };

  if (json.clientName  != null) f.clientName  = json.clientName;
  if (json.siteName    != null) f.siteName    = json.siteName;
  if (Array.isArray(json.urls) && json.urls.length) f.urls = json.urls;
  if (json.concurrency != null) f.concurrency = json.concurrency;

  // Report output options
  if (json.report?.locale != null)             f.locale             = json.report.locale;
  if (Array.isArray(json.report?.format))      f.formats            = json.report!.format!;
  if (json.report?.includeScreenshots != null) f.includeScreenshots = json.report!.includeScreenshots!;

  // Categories / thresholds / lighthouse — shallow merge so you can override just one key
  if (json.categories)  f.categories  = { ...f.categories,  ...json.categories  };
  if (json.thresholds)  f.thresholds  = { ...f.thresholds,  ...json.thresholds  };
  if (json.lighthouse) {
    if (json.lighthouse.mobile     != null) f.lighthouse = { ...f.lighthouse, mobile:     json.lighthouse.mobile };
    if (json.lighthouse.desktop    != null) f.lighthouse = { ...f.lighthouse, desktop:    json.lighthouse.desktop };
    if (json.lighthouse.saveRawJson!= null) f.lighthouse = { ...f.lighthouse, saveRawJson:json.lighthouse.saveRawJson };
  }

  // Collectors
  if (json.http?.enabled   != null) f.http         = { ...f.http,  enabled:   json.http.enabled };
  if (json.http?.timeoutMs != null) f.http         = { ...f.http,  timeoutMs: json.http.timeoutMs };
  if (json.ssl?.enabled    != null) f.ssl          = { enabled: json.ssl.enabled };
  if (json.dns?.enabled    != null) f.dns          = { enabled: json.dns.enabled };
  if (json.pageAnalytics?.enabled != null) f.pageAnalytics = { enabled: json.pageAnalytics.enabled };

  // API tokens
  if (json.psi?.enabled  != null) f.psi   = { ...f.psi,   enabled:  json.psi.enabled };
  if (json.psi?.apiKey)           f.psi   = { ...f.psi,   apiKey:   json.psi.apiKey };
  if (json.wpscan?.enabled  != null) f.wpscan = { ...f.wpscan, enabled:  json.wpscan.enabled };
  if (json.wpscan?.apiToken)         f.wpscan = { ...f.wpscan, apiToken: json.wpscan.apiToken };

  // AI narrative
  if (json.narrative?.enabled     != null) f.narrativeEnabled     = json.narrative.enabled;
  if (json.narrative?.provider)            f.narrativeProvider    = json.narrative.provider as 'claude' | 'deepseek';
  if (json.narrative?.apiKey)              f.narrativeApiKey      = json.narrative.apiKey;
  if (json.narrative?.model)               f.narrativeModel       = json.narrative.model;
  if (json.narrative?.temperature != null) f.narrativeTemperature = json.narrative.temperature;
  if (json.narrative?.emitMarkdown!= null) f.narrativeEmitMarkdown= json.narrative.emitMarkdown;
  if (json.narrative?.emitHtml    != null) f.narrativeEmitHtml    = json.narrative.emitHtml;

  // Branding (shallow merge — keeps any keys not in the JSON)
  if (json.branding) f.branding = { ...f.branding, ...json.branding };

  return f;
}

/** Serialise the current form state back to the AuditConfig JSON shape. */
function exportConfig(f: FormConfig): string {
  const obj: JsonConfig = {
    clientName:  f.clientName  || undefined,
    siteName:    f.siteName    || undefined,
    urls:        f.urls.map(u => u.trim()).filter(Boolean),
    concurrency: f.concurrency,
    report: {
      locale:             f.locale,
      format:             f.formats,
      includeScreenshots: f.includeScreenshots,
    },
    categories:  f.categories,
    thresholds:  f.thresholds,
    lighthouse:  f.lighthouse,
    http:        f.http,
    ssl:         f.ssl,
    dns:         f.dns,
    pageAnalytics: f.pageAnalytics,
    psi:   { enabled: f.psi.enabled,   apiKey:    f.psi.apiKey    || undefined },
    wpscan:{ enabled: f.wpscan.enabled, apiToken:  f.wpscan.apiToken || undefined },
    ...(f.narrativeEnabled ? {
      narrative: {
        enabled:     true,
        provider:    f.narrativeProvider,
        apiKey:      f.narrativeApiKey   || undefined,
        model:       f.narrativeModel    || undefined,
        temperature: f.narrativeTemperature,
        emitMarkdown:f.narrativeEmitMarkdown,
        emitHtml:    f.narrativeEmitHtml,
      },
    } : {}),
    branding: {
      accentColor:    f.branding.accentColor,
      coverFrom:      f.branding.coverFrom,
      coverTo:        f.branding.coverTo,
      coverTextColor: f.branding.coverTextColor,
      coverMutedColor:f.branding.coverMutedColor,
      tableHeadBg:    f.branding.tableHeadBg,
      tableHeadText:  f.branding.tableHeadText,
      logoUrl:        f.branding.logoUrl   || undefined,
      auditorLabel:   f.branding.auditorLabel || undefined,
    },
  };
  return JSON.stringify(obj, null, 2);
}

// ─── Config → API payload ─────────────────────────────────────────────────────

function toPayload(f: FormConfig) {
  return {
    urls: f.urls.map(u => u.trim()).filter(Boolean),
    clientName: f.clientName || undefined,
    siteName:   f.siteName   || undefined,
    categories: f.categories,
    thresholds: f.thresholds,
    concurrency: f.concurrency,
    lighthouse: {
      ...f.lighthouse,
      onlyCategories: ['performance', 'accessibility', 'best-practices', 'seo', 'pwa'],
      throttling: 'mobile', runs: 1,
    },
    http:         f.http,
    psi:    { enabled: f.psi.enabled,    apiKey:    f.psi.apiKey    || undefined },
    wpscan: { enabled: f.wpscan.enabled, apiToken:  f.wpscan.apiToken || undefined },
    ssl:    f.ssl, dns: f.dns, pageAnalytics: f.pageAnalytics,
    report: {
      format: f.formats, outputDir: './reports', locale: f.locale,
      includeScreenshots: f.includeScreenshots, includePricing: true,
    },
    narrative: f.narrativeEnabled && f.narrativeApiKey ? {
      enabled: true, provider: f.narrativeProvider,
      apiKey: f.narrativeApiKey,
      model: f.narrativeModel || undefined,
      temperature: f.narrativeTemperature,
      emitMarkdown: f.narrativeEmitMarkdown,
      emitHtml: f.narrativeEmitHtml,
    } : undefined,
    branding: {
      accentColor:    f.branding.accentColor,
      coverFrom:      f.branding.coverFrom,
      coverTo:        f.branding.coverTo,
      coverTextColor: f.branding.coverTextColor,
      coverMutedColor:f.branding.coverMutedColor,
      tableHeadBg:    f.branding.tableHeadBg,
      tableHeadText:  f.branding.tableHeadText,
      logoUrl:        f.branding.logoUrl || undefined,
      auditorLabel:   f.branding.auditorLabel || undefined,
    },
  };
}

// ─── Primitive components ─────────────────────────────────────────────────────

function Section({ title, emoji, children, open: defaultOpen = false }: {
  title: string; emoji: string; children: React.ReactNode; open?: boolean;
}) {
  return (
    <details className="section" open={defaultOpen}>
      <summary className="section-head">
        <span>{emoji}</span><span className="section-title">{title}</span>
      </summary>
      <div className="section-body">{children}</div>
    </details>
  );
}

function Toggle({ label, hint, checked, onChange }: {
  label: string; hint?: string; checked: boolean; onChange: (v: boolean) => void;
}) {
  return (
    <label className="toggle-row">
      <span className="toggle-label">{label}{hint && <span className="hint">{hint}</span>}</span>
      <button type="button" role="switch" aria-checked={checked}
        className={`toggle-btn ${checked ? 'on' : 'off'}`}
        onClick={() => onChange(!checked)}>
        <span className="toggle-thumb" />
      </button>
    </label>
  );
}

function Field({ label, children, hint }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="field">
      <label className="field-label">{label}{hint && <span className="hint"> {hint}</span>}</label>
      {children}
    </div>
  );
}

function NumInput({ value, onChange, min, max, step = 1 }: {
  value: number; onChange: (v: number) => void; min?: number; max?: number; step?: number;
}) {
  return (
    <input type="number" className="input input-sm" value={value} min={min} max={max} step={step}
      onChange={e => onChange(Number(e.target.value))} />
  );
}

function ColorPicker({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <div className="color-row">
      <input type="color" className="color-swatch" value={value}
        onChange={e => onChange(e.target.value)} />
      <input type="text" className="color-hex" value={value} maxLength={7}
        onChange={e => /^#[0-9a-f]{0,6}$/i.test(e.target.value) && onChange(e.target.value)} />
      <span className="color-label">{label}</span>
    </div>
  );
}

// ─── App ──────────────────────────────────────────────────────────────────────

export default function App() {
  const [form, setForm]       = useState<FormConfig>(DEFAULT);
  const [status, setStatus]   = useState<AuditStatus>('idle');
  const [jobId, setJobId]     = useState<string | null>(null);
  const [log, setLog]         = useState<LogEntry[]>([]);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [error, setError]     = useState<string | null>(null);
  const [importMsg, setImportMsg] = useState<string | null>(null);
  const logRef       = useRef<HTMLDivElement>(null);
  const esRef        = useRef<EventSource | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Auto-scroll log
  useEffect(() => {
    if (logRef.current) logRef.current.scrollTop = logRef.current.scrollHeight;
  }, [log]);

  useEffect(() => () => { esRef.current?.close(); }, []);

  // Generic field setters
  const set = useCallback(<K extends keyof FormConfig>(key: K, val: FormConfig[K]) =>
    setForm(p => ({ ...p, [key]: val })), []);

  const setBrand = useCallback((key: keyof BrandingForm, val: string) =>
    setForm(p => ({ ...p, branding: { ...p.branding, [key]: val } })), []);

  // URL list
  const addUrl    = () => set('urls', [...form.urls, '']);
  const removeUrl = (i: number) => set('urls', form.urls.filter((_, j) => j !== i));
  const setUrl    = (i: number, v: string) => {
    const next = [...form.urls]; next[i] = v; set('urls', next);
  };

  // Logo upload → base64
  const onLogoUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = ev => setBrand('logoUrl', ev.target?.result as string);
    reader.readAsDataURL(file);
  };

  // ── JSON config import ────────────────────────────────────────────────────
  const onConfigFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const json = parseJsonc(ev.target?.result as string) as JsonConfig;
        setForm(prev => applyConfig(json, prev));
        setImportMsg(`✓ Wczytano: ${file.name}`);
        setTimeout(() => setImportMsg(null), 4000);
      } catch {
        setImportMsg(`✗ Błąd parsowania: ${file.name}`);
        setTimeout(() => setImportMsg(null), 5000);
      }
    };
    reader.readAsText(file);
    // Reset so the same file can be re-uploaded if needed
    e.target.value = '';
  };

  const triggerImport = () => fileInputRef.current?.click();

  const triggerExport = () => {
    const json = exportConfig(form);
    const blob = new Blob([json], { type: 'application/json' });
    const url  = URL.createObjectURL(blob);
    const a    = document.createElement('a');
    const name = (form.siteName || form.clientName || 'audit').replace(/\s+/g, '-').toLowerCase();
    a.href     = url;
    a.download = `${name}.config.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // ── Run audit ────────────────────────────────────────────────────────────────
  const startAudit = async () => {
    const payload = toPayload(form);
    if (payload.urls.length === 0) { alert('Wpisz przynajmniej jeden URL.'); return; }

    setStatus('running'); setLog([]); setProgress(null); setError(null);
    esRef.current?.close();

    try {
      const r = await fetch('/api/audit/start', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (!r.ok) throw new Error(await r.text());
      const { jobId: id } = await r.json() as { jobId: string };
      setJobId(id);

      const es = new EventSource(`/api/audit/${id}/events`);
      esRef.current = es;

      es.onmessage = (ev) => {
        const d = JSON.parse(ev.data) as { type: string; step?: string; message?: string; done?: number; total?: number };
        if (d.type === 'progress') {
          setLog(prev => [...prev, { text: d.step ?? '', type: 'step', done: d.done, total: d.total }]);
          if (d.done != null && d.total != null) setProgress({ done: d.done, total: d.total });
        } else if (d.type === 'status') {
          setLog(prev => [...prev, { text: d.message ?? '', type: 'status' }]);
        } else if (d.type === 'complete') {
          setStatus('done'); es.close();
        } else if (d.type === 'error') {
          setStatus('error'); setError(d.message ?? 'Nieznany błąd'); es.close();
        }
      };
      es.onerror = () => { setStatus('error'); setError('Utracono połączenie z serwerem.'); es.close(); };

    } catch (err) { setStatus('error'); setError(String(err)); }
  };

  const downloadZip = () => jobId && window.open(`/api/audit/${jobId}/download`, '_blank');
  const reset = () => { esRef.current?.close(); setStatus('idle'); setJobId(null); setLog([]); setProgress(null); setError(null); };

  const { branding: br, categories: cat, thresholds: thr, lighthouse: lh } = form;
  const pct = progress ? Math.round((progress.done / progress.total) * 100) : 0;

  return (
    <div className="app">

      {/* ── Header ──────────────────────────────────────────────────────────── */}
      <header className="header">
        <span className="header-logo">🔍 <strong>WP Auditor</strong></span>
        <span className="header-sub">WordPress Site Audit Tool</span>
      </header>

      <div className="layout">

        {/* ══ LEFT: Config form ══════════════════════════════════════════════ */}
        <form className="form-col" onSubmit={e => { e.preventDefault(); startAudit(); }}>

          {/* ── Config toolbar ──────────────────────────────────────────────── */}
          <div className="config-bar">
            {/* hidden file input */}
            <input
              ref={fileInputRef}
              type="file"
              accept=".json,application/json"
              style={{ display: 'none' }}
              onChange={onConfigFileChange}
            />
            <button type="button" className="btn-config" onClick={triggerImport} title="Wczytaj plik .json z tokenami i konfiguracją">
              📥 Wczytaj config JSON
            </button>
            <button type="button" className="btn-config btn-config-secondary" onClick={triggerExport} title="Pobierz bieżącą konfigurację jako .json">
              📤 Eksportuj config JSON
            </button>
            {importMsg && (
              <span className={`import-msg ${importMsg.startsWith('✓') ? 'ok' : 'err'}`}>
                {importMsg}
              </span>
            )}
          </div>

          {/* URLs */}
          <Section title="URLs do audytu" emoji="🌐" open>
            <div className="url-list">
              {form.urls.map((url, i) => (
                <div key={i} className="url-row">
                  <input type="url" className="input url-input" value={url}
                    placeholder="https://example.com"
                    onChange={e => setUrl(i, e.target.value)} />
                  {form.urls.length > 1 &&
                    <button type="button" className="btn-x" onClick={() => removeUrl(i)}>✕</button>}
                </div>
              ))}
              <button type="button" className="btn-add" onClick={addUrl}>+ Dodaj URL</button>
            </div>
            <div className="inline-field mt10">
              <span className="field-label">Równoległość</span>
              <NumInput value={form.concurrency} min={1} max={5} onChange={v => set('concurrency', v)} />
              <span className="hint">URL-e audytowane jednocześnie</span>
            </div>
          </Section>

          {/* Client */}
          <Section title="Dane klienta" emoji="🏢">
            <div className="grid2">
              <Field label="Nazwa klienta">
                <input className="input" value={form.clientName} placeholder="Acme Sp. z o.o."
                  onChange={e => set('clientName', e.target.value)} />
              </Field>
              <Field label="Nazwa strony">
                <input className="input" value={form.siteName} placeholder="acme.pl"
                  onChange={e => set('siteName', e.target.value)} />
              </Field>
            </div>
          </Section>

          {/* Categories */}
          <Section title="Kategorie audytu" emoji="📋">
            <div className="grid2">
              {(Object.keys(cat) as (keyof typeof cat)[]).map(k => (
                <Toggle key={k} label={catLabel(k)} checked={cat[k]}
                  onChange={v => set('categories', { ...cat, [k]: v })} />
              ))}
            </div>
          </Section>

          {/* Thresholds */}
          <Section title="Progi jakości" emoji="📊">
            <div className="grid4">
              {([
                ['Performance', 'performanceScore', '/100', 1],
                ['Accessibility', 'accessibilityScore', '/100', 1],
                ['SEO Score', 'seoScore', '/100', 1],
                ['LCP', 'lcp', 'ms', 50],
                ['FCP', 'fcp', 'ms', 50],
                ['TBT', 'tbt', 'ms', 10],
                ['CLS', 'cls', '', 0.01],
                ['TTFB', 'ttfb', 'ms', 50],
              ] as [string, keyof typeof thr, string, number][]).map(([label, key, unit, step]) => (
                <div key={key} className="field">
                  <label className="field-label">{label}</label>
                  <div className="inline-field gap4">
                    <NumInput value={thr[key]} step={step} onChange={v => set('thresholds', { ...thr, [key]: v })} />
                    {unit && <span className="hint">{unit}</span>}
                  </div>
                </div>
              ))}
            </div>
          </Section>

          {/* Lighthouse */}
          <Section title="Lighthouse" emoji="⚡">
            <div className="toggles">
              <Toggle label="Mobile" checked={lh.mobile} onChange={v => set('lighthouse', { ...lh, mobile: v })} />
              <Toggle label="Desktop" checked={lh.desktop} onChange={v => set('lighthouse', { ...lh, desktop: v })} />
              <Toggle label="Zapisz surowy JSON" hint="(lh-raw-*.json)"
                checked={lh.saveRawJson} onChange={v => set('lighthouse', { ...lh, saveRawJson: v })} />
            </div>
          </Section>

          {/* Collectors */}
          <Section title="Zbieranie danych" emoji="🔬">
            <div className="toggles">
              <Toggle label="SSL / TLS" checked={form.ssl.enabled}
                onChange={v => set('ssl', { enabled: v })} />
              <Toggle label="DNS — SPF, DMARC, MX" checked={form.dns.enabled}
                onChange={v => set('dns', { enabled: v })} />
              <Toggle label="Analiza DOM (Puppeteer)" checked={form.pageAnalytics.enabled}
                onChange={v => set('pageAnalytics', { enabled: v })} />
              <Toggle label="Security headers (HTTP)" checked={form.http.enabled}
                onChange={v => set('http', { ...form.http, enabled: v })} />
            </div>
            <div className="inline-field mt10">
              <span className="field-label">Timeout HTTP</span>
              <NumInput value={form.http.timeoutMs} min={1000} max={60000} step={1000}
                onChange={v => set('http', { ...form.http, timeoutMs: v })} />
              <span className="hint">ms</span>
            </div>
            <hr className="divider" />
            <Toggle label="PageSpeed Insights (CrUX)" hint="— wymaga klucza Google API"
              checked={form.psi.enabled} onChange={v => set('psi', { ...form.psi, enabled: v })} />
            {form.psi.enabled && (
              <Field label="Google API Key" hint="(opcjonalny — bez klucza PSI działa z limitem)">
                <input type="password" className="input mt4" value={form.psi.apiKey}
                  placeholder="AIzaSy…" onChange={e => set('psi', { ...form.psi, apiKey: e.target.value })} />
              </Field>
            )}
            <hr className="divider" />
            <Toggle label="WPScan — skanowanie CVE" hint="— wymaga tokenu API z wpscan.com"
              checked={form.wpscan.enabled} onChange={v => set('wpscan', { ...form.wpscan, enabled: v })} />
            {form.wpscan.enabled && (
              <Field label="WPScan API Token" hint="Zarejestruj się na wpscan.com (plan Free: 25 req/dzień)">
                <input type="password" className="input mt4" value={form.wpscan.apiToken}
                  placeholder="TOKEN…" onChange={e => set('wpscan', { ...form.wpscan, apiToken: e.target.value })} />
              </Field>
            )}
          </Section>

          {/* Output formats */}
          <Section title="Format wyjściowy" emoji="📄">
            <div className="checkbox-row">
              {(['pdf', 'html', 'json'] as const).map(f => (
                <label key={f} className="checkbox-label">
                  <input type="checkbox" checked={form.formats.includes(f)} onChange={e => {
                    const next = e.target.checked
                      ? [...form.formats, f]
                      : form.formats.filter(x => x !== f);
                    set('formats', next);
                  }} />
                  {f.toUpperCase()}
                </label>
              ))}
            </div>
            <div className="inline-field mt10">
              <span className="field-label">Język raportu</span>
              <select className="input input-sm" value={form.locale}
                onChange={e => set('locale', e.target.value as 'pl' | 'en')}>
                <option value="pl">🇵🇱 Polski</option>
                <option value="en">🇬🇧 English</option>
              </select>
            </div>
            <Toggle label="Screenshoty w raporcie" checked={form.includeScreenshots}
              onChange={v => set('includeScreenshots', v)} />
          </Section>

          {/* AI Narrative */}
          <Section title="Narracja AI" emoji="🤖">
            <Toggle label="Włącz narrację AI" checked={form.narrativeEnabled}
              onChange={v => set('narrativeEnabled', v)} />
            {form.narrativeEnabled && (
              <div className="narrative-fields">
                <Field label="Provider">
                  <select className="input" value={form.narrativeProvider}
                    onChange={e => set('narrativeProvider', e.target.value as 'claude' | 'deepseek')}>
                    <option value="deepseek">DeepSeek</option>
                    <option value="claude">Claude (Anthropic)</option>
                  </select>
                </Field>
                <Field label="API Key">
                  <input type="password" className="input" value={form.narrativeApiKey}
                    placeholder={form.narrativeProvider === 'claude' ? 'sk-ant-…' : 'sk-…'}
                    onChange={e => set('narrativeApiKey', e.target.value)} />
                </Field>
                <Field label="Model" hint="(opcjonalny — pozostaw puste dla domyślnego)">
                  <input type="text" className="input" value={form.narrativeModel}
                    placeholder={form.narrativeProvider === 'claude' ? 'claude-haiku-4-5-20251001' : 'deepseek-chat'}
                    onChange={e => set('narrativeModel', e.target.value)} />
                </Field>
                <div className="inline-field">
                  <span className="field-label">Temperatura</span>
                  <NumInput value={form.narrativeTemperature} min={0} max={1} step={0.1}
                    onChange={v => set('narrativeTemperature', v)} />
                </div>
                <div className="toggles mt4">
                  <Toggle label="Zapisz .narrative.md" checked={form.narrativeEmitMarkdown}
                    onChange={v => set('narrativeEmitMarkdown', v)} />
                  <Toggle label="Zapisz .narrative.html" checked={form.narrativeEmitHtml}
                    onChange={v => set('narrativeEmitHtml', v)} />
                </div>
              </div>
            )}
          </Section>

          {/* Branding */}
          <Section title="Branding raportu" emoji="🎨">
            <div className="branding-wrap">

              {/* Controls */}
              <div className="branding-fields">
                <div className="brand-group">
                  <div className="brand-group-label">Okładka</div>
                  <ColorPicker label="Gradient — start"  value={br.coverFrom}       onChange={v => setBrand('coverFrom', v)} />
                  <ColorPicker label="Gradient — koniec" value={br.coverTo}         onChange={v => setBrand('coverTo', v)} />
                  <ColorPicker label="Tekst główny"      value={br.coverTextColor}  onChange={v => setBrand('coverTextColor', v)} />
                  <ColorPicker label="Tekst muted"       value={br.coverMutedColor} onChange={v => setBrand('coverMutedColor', v)} />
                </div>
                <div className="brand-group">
                  <div className="brand-group-label">Akcenty i tabele</div>
                  <ColorPicker label="Kolor akcentu"          value={br.accentColor}   onChange={v => setBrand('accentColor', v)} />
                  <ColorPicker label="Tło nagłówków tabel"    value={br.tableHeadBg}   onChange={v => setBrand('tableHeadBg', v)} />
                  <ColorPicker label="Tekst nagłówków tabel"  value={br.tableHeadText} onChange={v => setBrand('tableHeadText', v)} />
                </div>
                <div className="brand-group">
                  <div className="brand-group-label">Logo i stopka</div>
                  <Field label="Logo" hint="PNG/SVG, max 200×60 px">
                    <input type="file" accept="image/*" className="input-file mt4" onChange={onLogoUpload} />
                    {br.logoUrl && (
                      <div className="logo-preview-row">
                        <img src={br.logoUrl} alt="Logo" className="logo-preview" />
                        <button type="button" className="btn-text-red" onClick={() => setBrand('logoUrl', '')}>
                          Usuń
                        </button>
                      </div>
                    )}
                  </Field>
                  <Field label="Etykieta w stopce PDF">
                    <input type="text" className="input mt4" value={br.auditorLabel}
                      placeholder="WP Auditor — Poufne"
                      onChange={e => setBrand('auditorLabel', e.target.value)} />
                  </Field>
                </div>
              </div>

              {/* Live cover preview */}
              <div className="cover-preview" style={{
                background: `linear-gradient(135deg, ${br.coverFrom} 0%, ${br.coverTo} 60%, ${br.coverFrom} 100%)`,
              }}>
                {br.logoUrl && <img src={br.logoUrl} alt="" className="cp-logo" />}
                <div className="cp-badge" style={{ color: br.accentColor }}>RAPORT TECHNICZNY</div>
                <div className="cp-title" style={{ color: br.coverTextColor }}>Audit</div>
                <div className="cp-client" style={{ color: br.coverMutedColor }}>
                  {form.clientName || 'Nazwa klienta'}
                </div>
                <div className="cp-url" style={{ color: br.accentColor }}>
                  {form.urls[0]?.trim() || 'https://example.com'}
                </div>
                <div className="cp-table-head" style={{ background: br.tableHeadBg, color: br.tableHeadText }}>
                  Sprint 1 — Bezpieczeństwo
                </div>
                <div className="cp-footer" style={{ color: br.coverMutedColor }}>
                  {br.auditorLabel || 'WP Auditor — Poufne'}
                </div>
              </div>
            </div>
          </Section>

          {/* Run */}
          <button type="submit" className="btn-run" disabled={status === 'running'}>
            {status === 'running' ? '⏳ Audyt w toku…' : '▶  Uruchom audyt'}
          </button>
        </form>

        {/* ══ RIGHT: Status panel ════════════════════════════════════════════ */}
        <div className="status-col">
          <div className="status-panel">

            {status === 'idle' && (
              <div className="idle-state">
                <div className="idle-icon">🔍</div>
                <div className="idle-title">Gotowy do audytu</div>
                <p className="idle-sub">Wypełnij konfigurację po lewej i kliknij <strong>Uruchom audyt</strong>.</p>
                <p className="idle-sub" style={{ marginTop: 12, fontSize: 12 }}>
                  Masz plik <code>.json</code> z tokenami? Użyj przycisku<br />
                  <strong>📥 Wczytaj config JSON</strong> nad formularzem.
                </p>
              </div>
            )}

            {status !== 'idle' && (
              <>
                <div className="run-header">
                  <span className="run-label">
                    {status === 'running' && '⏳ Audyt w toku…'}
                    {status === 'done'    && '✅ Audyt zakończony'}
                    {status === 'error'   && '❌ Błąd audytu'}
                  </span>
                  {status !== 'running' &&
                    <button type="button" className="btn-sm" onClick={reset}>Nowy audyt</button>}
                </div>

                {/* Progress bar */}
                <div className="pbar-wrap">
                  <div className="pbar" style={{ width: `${pct}%` }} />
                </div>
                <div className="pbar-label">{progress ? `${progress.done} / ${progress.total} kroków` : ' '}</div>

                {/* Error */}
                {status === 'error' && error && <div className="err-box">{error}</div>}

                {/* Download */}
                {status === 'done' && jobId && (
                  <button type="button" className="btn-download" onClick={downloadZip}>
                    ⬇  Pobierz ZIP z raportem
                  </button>
                )}

                {/* Log */}
                <div className="log" ref={logRef}>
                  {log.map((e, i) => (
                    <div key={i} className={`log-line log-${e.type}`}>
                      {e.done != null && <span className="log-num">[{e.done}/{e.total}]&nbsp;</span>}
                      {e.text}
                    </div>
                  ))}
                  {status === 'running' && <span className="log-cursor">▌</span>}
                </div>
              </>
            )}
          </div>
        </div>

      </div>{/* /layout */}
    </div>
  );
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function catLabel(k: string): string {
  const m: Record<string, string> = {
    performance: 'Wydajność', security: 'Bezpieczeństwo',
    accessibility: 'Dostępność', seo: 'SEO', pwa: 'PWA', wordpress: 'WordPress',
  };
  return m[k] ?? k;
}
