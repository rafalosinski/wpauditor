#!/usr/bin/env node
/**
 * WP Auditor — Web UI Server
 * Serves the React UI and exposes a REST API that runs audits and streams progress via SSE.
 *
 * Usage:
 *   npm run server          # production (requires: npm run build:ui first)
 *   npm run server:dev      # development with hot-reload
 *
 * API:
 *   POST  /api/audit/start      — start audit, returns { jobId }
 *   GET   /api/audit/:id/events — SSE stream: progress / complete / error events
 *   GET   /api/audit/:id/status — polling fallback: { status, progress }
 *   GET   /api/audit/:id/download — download ZIP with all report files
 */

import express, { type Request, type Response } from 'express';
import cors from 'cors';
// @ts-ignore — @types/archiver is v7; ZipArchive was added in archiver v8
import { ZipArchive } from 'archiver';
import { mkdirSync, writeFileSync, existsSync } from 'fs';
import { join, dirname } from 'path';
import { tmpdir } from 'os';
import { randomUUID } from 'crypto';
import { fileURLToPath } from 'url';
import { runAudit, type AuditProgress } from './auditor.js';
import { generatePDF, generateJSON } from './report/pdf-generator.js';
import { generateNarrative } from './narrative/narrative-generator.js';
import { DEFAULT_CONFIG } from './types/index.js';
import type { AuditConfig, AuditReport } from './types/index.js';

const __dirname = dirname(fileURLToPath(import.meta.url));

// ─── Job state ────────────────────────────────────────────────────────────────

type JobStatus = 'running' | 'done' | 'error';

interface SseEvent {
  type: 'progress' | 'status' | 'complete' | 'error';
  [key: string]: unknown;
}

interface Job {
  id:         string;
  status:     JobStatus;
  outputDir:  string;
  files:      string[];
  error?:     string;
  events:     SseEvent[];              // replayed to late-joining SSE clients
  clients:    Set<Response>;           // active SSE connections
  startedAt:  number;
}

const jobs = new Map<string, Job>();

// Clean up jobs older than 2 hours to avoid memory leaks
setInterval(() => {
  const cutoff = Date.now() - 2 * 60 * 60 * 1000;
  for (const [id, job] of jobs) {
    if (job.startedAt < cutoff) jobs.delete(id);
  }
}, 15 * 60 * 1000);

// ─── Express app ──────────────────────────────────────────────────────────────

const app = express();
app.use(cors());
app.use(express.json({ limit: '20mb' })); // higher limit for base64 logos

// Serve built UI from ui/dist/
const uiDist = join(__dirname, '..', 'ui', 'dist');
if (existsSync(uiDist)) {
  app.use(express.static(uiDist));
}

// ─── POST /api/audit/start ────────────────────────────────────────────────────

app.post('/api/audit/start', (req: Request, res: Response): void => {
  const rawConfig = req.body as Partial<AuditConfig>;

  const urls: string[] = (
    rawConfig.urls?.filter(Boolean) ??
    (rawConfig.url ? [rawConfig.url] : [])
  );

  if (urls.length === 0) {
    res.status(400).json({ error: 'No URLs to audit' });
    return;
  }

  const jobId     = randomUUID();
  const outputDir = join(tmpdir(), 'wp-auditor-jobs', jobId);
  mkdirSync(outputDir, { recursive: true });

  const job: Job = {
    id: jobId, status: 'running',
    outputDir, files: [],
    events: [], clients: new Set(),
    startedAt: Date.now(),
  };
  jobs.set(jobId, job);

  res.json({ jobId });

  // Kick off audit async — do NOT await
  runJobAsync(job, rawConfig, urls).catch(console.error);
});

// ─── Async audit runner ───────────────────────────────────────────────────────

async function runJobAsync(
  job:       Job,
  rawConfig: Partial<AuditConfig>,
  urls:      string[],
): Promise<void> {

  const push = (ev: SseEvent) => {
    job.events.push(ev);
    const line = `data: ${JSON.stringify(ev)}\n\n`;
    for (const client of job.clients) client.write(line);
  };

  try {
    // Build a complete merged config
    const config: AuditConfig = {
      ...DEFAULT_CONFIG,
      ...rawConfig,
      urls,
      url: urls[0],
      clientName: rawConfig.clientName ?? extractDomain(urls[0]),
      siteName:   rawConfig.siteName   ?? extractDomain(urls[0]),
      report: {
        ...DEFAULT_CONFIG.report,
        ...rawConfig.report,
        outputDir:          job.outputDir,
        format:             rawConfig.report?.format ?? ['pdf', 'json'],
        includeScreenshots: rawConfig.report?.includeScreenshots ?? true,
        includePricing:     rawConfig.report?.includePricing     ?? true,
      },
      lighthouse: { ...DEFAULT_CONFIG.lighthouse, ...rawConfig.lighthouse },
      concurrency: rawConfig.concurrency ?? 1,
    };

    // ── Run collectors ────────────────────────────────────────────────────────
    const { report } = await runAudit(config, (progress: AuditProgress) => {
      push({ type: 'progress', step: progress.step, done: progress.done, total: progress.total });
    });

    const domain   = extractDomain(urls[0]);
    const date     = new Date().toISOString().slice(0, 10);
    const basename = `audit-${domain}-${date}`;
    const formats  = config.report.format;

    // ── JSON ─────────────────────────────────────────────────────────────────
    if (formats.includes('json')) {
      push({ type: 'status', message: 'Writing JSON…' });
      const p = join(job.outputDir, `${basename}.json`);
      generateJSON(report, p);
      job.files.push(p);
    }

    // ── PDF / HTML ────────────────────────────────────────────────────────────
    if (formats.includes('pdf') || formats.includes('html')) {
      push({ type: 'status', message: 'Generating PDF…' });
      const pdfPath = join(job.outputDir, `${basename}.pdf`);
      await generatePDF(report, pdfPath);
      job.files.push(pdfPath);
      // generatePDF always writes the HTML alongside → include it in ZIP
      const htmlPath = pdfPath.replace(/\.pdf$/, '.html');
      if (existsSync(htmlPath)) job.files.push(htmlPath);
    }

    // ── AI Narrative ──────────────────────────────────────────────────────────
    const nc = config.narrative;
    if (nc?.provider && nc?.apiKey && nc.enabled !== false) {
      try {
        push({ type: 'status', message: `Generating narrative (${nc.provider})…` });
        const narrative = await generateNarrative(report, nc);
        if (narrative.emitMarkdown) {
          const p = join(job.outputDir, `${basename}.narrative.md`);
          writeFileSync(p, narrative.markdown, 'utf-8');
          job.files.push(p);
        }
        if (narrative.emitHtml) {
          const p = join(job.outputDir, `${basename}.narrative.html`);
          writeFileSync(p, narrative.html, 'utf-8');
          job.files.push(p);
        }
      } catch (err) {
        push({ type: 'status', message: `Narrative generation failed: ${String(err).split('\n')[0]}` });
      }
    }

    job.status = 'done';
    push({ type: 'complete', fileCount: job.files.length });

  } catch (err) {
    job.status = 'error';
    job.error  = String(err);
    push({ type: 'error', message: job.error });
  } finally {
    for (const client of job.clients) client.end();
    job.clients.clear();
  }
}

// ─── GET /api/audit/:jobId/events  (SSE) ─────────────────────────────────────

app.get('/api/audit/:jobId/events', (req: Request, res: Response): void => {
  const job = jobs.get(String(req.params['jobId']));
  if (!job) { res.status(404).json({ error: 'Job not found' }); return; }

  res.setHeader('Content-Type',  'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection',    'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no'); // disable Nginx buffering
  res.flushHeaders();

  // Replay already-emitted events for late-joining clients
  for (const ev of job.events) {
    res.write(`data: ${JSON.stringify(ev)}\n\n`);
  }

  if (job.status !== 'running') {
    res.end();
    return;
  }

  job.clients.add(res);
  req.on('close', () => job.clients.delete(res));
});

// ─── GET /api/audit/:jobId/status  (polling fallback) ────────────────────────

app.get('/api/audit/:jobId/status', (req: Request, res: Response): void => {
  const job = jobs.get(String(req.params['jobId']));
  if (!job) { res.status(404).json({ error: 'Job not found' }); return; }

  const lastProgress = [...job.events].reverse().find(e => e.type === 'progress');
  res.json({
    status:   job.status,
    error:    job.error,
    progress: lastProgress ?? null,
    fileCount: job.files.length,
  });
});

// ─── GET /api/audit/:jobId/download ──────────────────────────────────────────

app.get('/api/audit/:jobId/download', (req: Request, res: Response): void => {
  const job = jobs.get(String(req.params['jobId']));
  if (!job) { res.status(404).json({ error: 'Job not found' }); return; }
  if (job.status !== 'done') { res.status(409).json({ error: 'Audit not finished yet' }); return; }

  const slug = job.id.slice(0, 8);
  res.setHeader('Content-Type', 'application/zip');
  res.setHeader('Content-Disposition', `attachment; filename="wp-audit-${slug}.zip"`);

  const archive = new ZipArchive({ zlib: { level: 9 } });
  archive.on('error', (err: Error) => {
    console.error('Archiver error:', err);
    if (!res.headersSent) res.status(500).json({ error: String(err) });
    else res.destroy();
  });
  archive.pipe(res);
  // ZIP everything in the job's output dir (PDF, HTML, JSON, narrative files)
  archive.directory(job.outputDir, false);
  archive.finalize();
});

// ─── SPA fallback ─────────────────────────────────────────────────────────────

app.get('/{*path}', (_req: Request, res: Response): void => {
  const indexPath = join(uiDist, 'index.html');
  if (existsSync(indexPath)) {
    res.sendFile(indexPath);
  } else {
    res.status(200).send(
      '<h2>WP Auditor Server</h2>' +
      '<p>Server is running. Build the UI first:</p>' +
      '<pre>npm run build:ui</pre>' +
      '<p>Or start the UI dev server:</p>' +
      '<pre>npm run dev:ui</pre>'
    );
  }
});

// ─── Helpers ──────────────────────────────────────────────────────────────────

function extractDomain(url: string): string {
  try {
    const u = url.startsWith('http') ? url : `https://${url}`;
    return new URL(u).hostname.replace(/^www\./, '');
  } catch { return 'site'; }
}

// ─── Start ────────────────────────────────────────────────────────────────────

const PORT = process.env['PORT'] ? Number(process.env['PORT']) : 3141;

app.listen(PORT, () => {
  console.log(`\n  WP Auditor UI`);
  console.log(`  http://localhost:${PORT}\n`);
  if (!existsSync(uiDist)) {
    console.log(`  UI bundle not found. Run: npm run build:ui`);
    console.log(`  Or use dev hot-reload: npm run dev:ui\n`);
  }
});
