#!/usr/bin/env node
import { Command } from 'commander';
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'fs';
import { join, resolve } from 'path';
import yaml from 'js-yaml';
import ora from 'ora';
import chalk from 'chalk';
import { runAudit } from './auditor.js';
import { generatePDF, generateJSON } from './report/pdf-generator.js';
import { generateNarrative } from './narrative/narrative-generator.js';
import { DEFAULT_CONFIG } from './types/index.js';
import type { AuditConfig } from './types/index.js';

// ─── CLI ──────────────────────────────────────────────────────────────────────

const program = new Command();

program
  .name('wp-auditor')
  .description('WordPress site audit tool — performance, security, accessibility, SEO')
  .version('1.0.0');

program
  .command('audit')
  .description('Run a full audit on one or more WordPress pages')
  // --url can be passed multiple times: -u https://a.com -u https://b.com
  .option('-u, --url <url>',   'URL to audit (repeat for multiple pages)', collect, [] as string[])
  .option('--urls <urls>',     'Comma-separated URLs to audit')
  .option('-c, --config <path>',             'Path to audit.config.yaml')
  .option('-o, --output <dir>',              'Output directory for reports', './reports')
  .option('-f, --format <formats>',          'Output formats: pdf,html,json (comma-separated)', 'pdf,json')
  .option('--client <name>',                 'Client name for the report')
  .option('--psi-key <key>',                 'Google PageSpeed Insights API key (for CrUX data)')
  .option('--no-screenshots',                'Disable screenshots in the report')
  .option('--no-pricing',                    'Exclude hour estimates from the report')
  .option('--skip-lighthouse',               'Skip Lighthouse (security + DOM only)')
  .option('--narrative <provider>',          'Generate AI narrative: claude or deepseek')
  .option('--ai-key <key>',                  'API key for the narrative AI provider')
  .option('--ai-model <model>',              'Override default AI model (e.g. claude-sonnet-4-6)')
  .action(async (opts) => {
    console.log('\n' + chalk.bold.blue('  WP Auditor') + chalk.gray(' — WordPress site audit tool') + '\n');

    // ── Load config ──────────────────────────────────────────────────────────
    let fileConfig: Partial<AuditConfig> = {};
    if (opts.config && existsSync(opts.config)) {
      try {
        const raw = readFileSync(opts.config, 'utf-8');
        fileConfig = yaml.load(raw) as Partial<AuditConfig>;
        console.log(chalk.gray(`  Config: ${opts.config}`));
      } catch (err) {
        console.warn(chalk.yellow(`  ⚠ Could not read config file: ${err}`));
      }
    }

    // ── Resolve URL list ─────────────────────────────────────────────────────
    // Priority: --url(s) CLI flags > config.urls > config.url
    const cliUrls: string[] = [
      ...(opts.url as string[] ?? []),
      ...((opts.urls as string | undefined)?.split(',').map((s: string) => s.trim()).filter(Boolean) ?? []),
    ];

    const configUrls: string[] =
      fileConfig.urls?.length
        ? fileConfig.urls
        : fileConfig.url
          ? [fileConfig.url]
          : [];

    const rawUrls = cliUrls.length ? cliUrls : configUrls;

    if (rawUrls.length === 0) {
      console.error(chalk.red('  ✖ No URLs specified. Use --url <url> or set urls in config.\n'));
      process.exit(1);
    }

    const urls = rawUrls.map(normalizeUrl);

    // ── Merge config ─────────────────────────────────────────────────────────
    const formats = (opts.format as string).split(',').map((f: string) => f.trim()) as ('pdf'|'html'|'json')[];

    const config: AuditConfig = {
      ...DEFAULT_CONFIG,
      ...fileConfig,
      urls,
      url:        urls[0], // keep primary for compat
      clientName: (opts.client as string) ?? fileConfig.clientName ?? extractDomain(urls[0]),
      siteName:   fileConfig.siteName ?? extractDomain(urls[0]),
      psiApiKey:  (opts.psiKey as string) ?? fileConfig.psiApiKey,
      categories: {
        ...DEFAULT_CONFIG.categories,
        ...fileConfig.categories,
        performance: !(opts.skipLighthouse as boolean),
      },
      report: {
        ...DEFAULT_CONFIG.report,
        ...fileConfig.report,
        format:             formats,
        outputDir:          resolve(opts.output as string),
        includeScreenshots: opts.screenshots !== false,
        includePricing:     opts.pricing !== false,
      },
      lighthouse: {
        ...DEFAULT_CONFIG.lighthouse,
        ...fileConfig.lighthouse,
      },
      // Narrative — CLI flags override config file; env vars as fallback for API keys
      narrative: (() => {
        const provider = (opts.narrative as string | undefined) ?? fileConfig.narrative?.provider;
        if (!provider) return fileConfig.narrative;
        const norm = provider === 'anthropic' ? 'claude' : provider;
        const apiKey =
          (opts.aiKey as string | undefined) ??
          fileConfig.narrative?.apiKey ??
          (norm === 'claude'   ? process.env['ANTHROPIC_API_KEY'] : undefined) ??
          (norm === 'deepseek' ? process.env['DEEPSEEK_API_KEY']  : undefined);
        if (!apiKey) return fileConfig.narrative; // no key → skip silently
        return {
          enabled:      fileConfig.narrative?.enabled !== false,
          provider:     provider as 'claude' | 'anthropic' | 'deepseek',
          apiKey,
          model:        (opts.aiModel as string | undefined) ?? fileConfig.narrative?.model,
          temperature:  fileConfig.narrative?.temperature,
          maxTokens:    fileConfig.narrative?.maxTokens,
          emitMarkdown: fileConfig.narrative?.emitMarkdown,
          emitHtml:     fileConfig.narrative?.emitHtml,
          emitPdf:      fileConfig.narrative?.emitPdf,
        };
      })(),
    };

    // ── Output dir ───────────────────────────────────────────────────────────
    mkdirSync(config.report.outputDir!, { recursive: true });

    const domain    = extractDomain(urls[0]);
    const datestamp = new Date().toISOString().slice(0, 10);
    const basename  = `audit-${domain}-${datestamp}`;

    // ── Print config ─────────────────────────────────────────────────────────
    if (urls.length === 1) {
      console.log(chalk.gray(`  URL:    `) + chalk.white(urls[0]));
    } else {
      console.log(chalk.gray(`  URLs (${urls.length}):`));
      for (const u of urls) console.log(chalk.gray(`    • `) + chalk.white(u));
    }
    console.log(chalk.gray(`  Client: `) + chalk.white(config.clientName ?? '—'));
    console.log(chalk.gray(`  Output: `) + chalk.white(config.report.outputDir));
    console.log(chalk.gray(`  Format: `) + chalk.white(formats.join(', ')));
    console.log();

    // ── Run ──────────────────────────────────────────────────────────────────
    const spinner = ora({ text: 'Starting audit…', color: 'blue' }).start();

    let runResult: Awaited<ReturnType<typeof runAudit>>;
    try {
      runResult = await runAudit(config, ({ step, done, total }) => {
        spinner.text = chalk.gray(`[${done}/${total}] `) + step;
      });
    } catch (err) {
      spinner.fail(chalk.red('Audit failed'));
      console.error(err);
      process.exit(1);
    }

    spinner.succeed(chalk.green('Audit complete'));

    const { report, statuses } = runResult;

    // ── Collector status table ────────────────────────────────────────────────
    console.log('\n' + chalk.bold('  Collector status:'));
    for (const s of statuses) {
      const icon   = s.ok ? chalk.green('✔') : chalk.red('✖');
      const name   = chalk.gray(s.name.padEnd(56));
      const detail = s.ok && s.detail ? chalk.dim(s.detail) : '';
      const err    = !s.ok && s.error
        ? chalk.red('\n    Error: ' + s.error.split('\n')[0].slice(0, 120))
        : '';
      console.log(`  ${icon} ${name} ${detail}${err}`);
    }

    // ── Issue summary ─────────────────────────────────────────────────────────
    const sum = report.summary;
    console.log('\n' + chalk.bold('  Issues found:'));
    if (sum.critical > 0) console.log(chalk.red(`  Critical:  ${sum.critical}`));
    if (sum.urgent   > 0) console.log(chalk.yellow(`  Urgent:    ${sum.urgent}`));
    if (sum.normal   > 0) console.log(chalk.green (`  Normal:    ${sum.normal}`));
    if (sum.passed   > 0) console.log(chalk.blue  (`  Passed:    ${sum.passed}`));
    console.log(chalk.gray(`  Overall score: ${sum.overallScore}/100`));

    // Category breakdown
    console.log('\n' + chalk.bold('  By category:'));
    for (const [cat, items] of Object.entries(report.sections)) {
      if ((items as unknown[]).length > 0) {
        const label = catLabel(cat).padEnd(18);
        console.log(chalk.gray(`  ${label}`) + chalk.white(`${(items as unknown[]).length} issues`));
      }
    }

    const primaryLh = report.urlResults[0]?.lighthouse.mobile;
    if (primaryLh) {
      console.log('\n' + chalk.bold('  Lighthouse mobile (primary URL):'));
      console.log(chalk.gray(`  Performance:    `) + scoreStr(primaryLh.scores.performance));
      console.log(chalk.gray(`  Accessibility:  `) + scoreStr(primaryLh.scores.accessibility));
      console.log(chalk.gray(`  SEO:            `) + scoreStr(primaryLh.scores.seo));
      console.log(chalk.gray(`  Best Practices: `) + scoreStr(primaryLh.scores.bestPractices));
    }

    console.log();

    // ── Generate outputs ──────────────────────────────────────────────────────
    const outputSpinner = ora('Generating reports…').start();

    const generated: string[] = [];

    try {
      if (formats.includes('json')) {
        const jsonPath = join(config.report.outputDir!, `${basename}.json`);
        generateJSON(report, jsonPath);
        generated.push(jsonPath);
      }

      if (formats.includes('pdf') || formats.includes('html')) {
        const pdfPath = join(config.report.outputDir!, `${basename}.pdf`);
        await generatePDF(report, pdfPath);
        generated.push(pdfPath);
        if (formats.includes('html')) {
          generated.push(pdfPath.replace('.pdf', '.html'));
        }
      }
    } catch (err) {
      outputSpinner.fail('Report generation failed');
      console.error(err);
      process.exit(1);
    }

    outputSpinner.succeed('Reports generated');

    // ── AI Narrative ─────────────────────────────────────────────────────────
    const narrativeCfg = config.narrative;
    const narrativeEnabled =
      narrativeCfg?.provider &&
      narrativeCfg?.apiKey &&
      narrativeCfg.enabled !== false;

    if (narrativeEnabled) {
      const narrativeSpinner = ora({
        text: `Generating narrative (${narrativeCfg!.provider})…`,
        color: 'cyan',
      }).start();

      try {
        const narrative = await generateNarrative(report, narrativeCfg!);
        report.narrative = narrative;

        if (narrative.emitMarkdown) {
          const mdPath = join(config.report.outputDir!, `${basename}.narrative.md`);
          writeFileSync(mdPath, narrative.markdown, 'utf-8');
          generated.push(mdPath);
        }
        if (narrative.emitHtml) {
          const htmlPath = join(config.report.outputDir!, `${basename}.narrative.html`);
          writeFileSync(htmlPath, narrative.html, 'utf-8');
          generated.push(htmlPath);
        }

        narrativeSpinner.succeed(
          chalk.green('Narrative generated') +
          chalk.gray(` (${narrative.provider} / ${narrative.model})`)
        );
      } catch (err) {
        narrativeSpinner.fail(chalk.yellow(`Narrative generation failed: ${String(err).split('\n')[0]}`));
        // Non-fatal — continue without narrative
      }
    }

    console.log('\n' + chalk.bold('  Output files:'));
    for (const f of generated) {
      console.log(chalk.gray(`  → `) + chalk.cyan(f));
    }
    console.log();
  });

// ─── Helpers ──────────────────────────────────────────────────────────────────

/** Commander accumulator — collects repeated -u values into an array */
function collect(val: string, prev: string[]): string[] {
  return [...prev, val];
}

function normalizeUrl(raw: string): string {
  if (!raw.startsWith('http://') && !raw.startsWith('https://')) raw = `https://${raw}`;
  return raw.replace(/\/$/, '');
}

function extractDomain(url: string): string {
  try { return new URL(normalizeUrl(url)).hostname.replace(/^www\./, ''); }
  catch { return url; }
}

function catLabel(cat: string): string {
  const map: Record<string, string> = {
    performance: 'Performance', security: 'Security', wordpress: 'WordPress',
    accessibility: 'Accessibility', seo: 'SEO', pwa: 'PWA', bestPractices: 'Best Practices',
  };
  return map[cat] ?? cat;
}

function scoreStr(score: number | null): string {
  if (score == null) return chalk.gray('—');
  const s = String(score).padStart(3);
  if (score >= 90) return chalk.green(s + '/100');
  if (score >= 50) return chalk.yellow(s + '/100');
  return chalk.red(s + '/100');
}

// ─── Entry point ──────────────────────────────────────────────────────────────

program.parse();
