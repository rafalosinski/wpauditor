import axios from 'axios';
import type { AuditReport, AuditIssue } from '../types/index.js';

// ─── Types ────────────────────────────────────────────────────────────────────

export type NarrativeProvider = 'claude' | 'anthropic' | 'deepseek';

export interface NarrativeConfig {
  enabled?:      boolean;
  provider:      NarrativeProvider;
  apiKey?:       string;
  model?:        string;
  temperature?:  number;
  maxTokens?:    number;
  emitMarkdown?: boolean;
  emitHtml?:     boolean;
  emitPdf?:      boolean;
}

export interface NarrativeResult {
  provider:      string;
  model:         string;
  generatedAt:   string;
  markdown:      string;
  html:          string;
  emitMarkdown:  boolean;
  emitHtml:      boolean;
  emitPdf:       boolean;
}

type ReportLocale = 'pl' | 'en';

// ─── Default models ───────────────────────────────────────────────────────────

/** Normalise provider: 'anthropic' is an alias for 'claude' */
function normaliseProvider(p: NarrativeProvider): 'claude' | 'deepseek' {
  return p === 'anthropic' ? 'claude' : p;
}

const DEFAULT_MODELS: Record<'claude' | 'deepseek', string> = {
  claude:   'claude-haiku-4-5-20251001',
  deepseek: 'deepseek-chat',
};

function resolveLocale(report: AuditReport): ReportLocale {
  return report.meta.locale === 'en' ? 'en' : 'pl';
}

// ─── Prompt Builder ───────────────────────────────────────────────────────────

function buildPrompt(report: AuditReport, locale: ReportLocale): string {
  const { meta, summary, issues, roadmap } = report;
  const url = meta.url;

  const realIssues = issues.filter((i) => !i.passed);

  const byPriority = (p: string) => realIssues.filter((i) => i.priority === p);
  const fmt = (arr: AuditIssue[]) =>
    arr.map((i) => `  - [${i.id}] "${i.title}" — ${i.problem.slice(0, 180).replace(/\n/g, ' ')}…`).join('\n');

  const roadmapSummary = roadmap
    .map((s) => `  Sprint: "${s.name}" (${s.minH}–${s.maxH}h)\n${s.tasks.slice(0, 5).map((t) => `    • ${t.title}`).join('\n')}`)
    .join('\n');

  const lhMobile = report.lighthouse.mobile;
  const lhScores = lhMobile
    ? `Performance: ${lhMobile.scores.performance ?? '—'}/100, Accessibility: ${lhMobile.scores.accessibility ?? '—'}/100, SEO: ${lhMobile.scores.seo ?? '—'}/100, Best Practices: ${lhMobile.scores.bestPractices ?? '—'}/100`
    : locale === 'en'
      ? 'No Lighthouse data'
      : 'Brak danych Lighthouse';

  const generatorMeta = report.security?.wordpress.generatorMeta;
  const wpInfo = generatorMeta
    ? `Generator meta: "${generatorMeta}"`
    : report.security?.wordpress.isWordPress
      ? locale === 'en'
        ? 'WordPress detected'
        : 'WordPress wykryty'
      : locale === 'en'
        ? 'WordPress not detected'
        : 'WordPress nie wykryty';

  const none = locale === 'en' ? '  (none)' : '  Brak';

  if (locale === 'en') {
    const firstHeading = '## Executive summary';
    return `You are an expert in WordPress site audits. Based on the technical data below, write a professional audit narrative in English (same language as this instruction).

AUDIT DATA:
Site: ${url}
Client: ${meta.clientName}
Overall score: ${summary.overallScore}/100
Findings: ${summary.totalIssues} issues (${summary.critical} critical, ${summary.urgent} urgent, ${summary.normal} normal)
Lighthouse (mobile): ${lhScores}
WordPress: ${wpInfo}

CRITICAL ISSUES (${byPriority('critical').length}):
${fmt(byPriority('critical')) || none}

URGENT ISSUES (${byPriority('urgent').length}):
${fmt(byPriority('urgent')) || none}

NORMAL ISSUES (${byPriority('normal').length}):
${fmt(byPriority('normal')) || none}

ACTION PLAN (roadmap):
${roadmapSummary || '  (no data)'}

NARRATIVE INSTRUCTIONS:
Write the narrative exactly in the Markdown structure below. Use **bold** for issue names and key values. Be factual, concise, and professional. Do not invent facts that are not in the data above. Do not mention AI, LLMs, models, or that the text was generated automatically.

${firstHeading}

[2–3 sentences: overall score, main risks, action priority]

## Key findings and risks

### Critical
[list each critical issue with id in backticks and a short business-risk explanation]

### Urgent
[list urgent issues]

### Normal
[list up to 6 most important normal issues]

### Informational
[1–2 sentences summarising remaining observations if any, or omit this section]

## Recommendations and sequencing

### Quick wins (2–4 hours)
[2–4 actions with immediate impact]

### Medium scope (4–12 hours)
[3–4 actions requiring several hours]

### Larger investments (12+ hours)
[2–3 actions requiring planning]

## Methodological notes and data limitations

[3–5 bullet points: what the audit covers, limitations, what to verify manually]

IMPORTANT: Return ONLY Markdown starting from ${firstHeading}. No preamble, no postscript, no disclaimers about how the text was produced.`;
  }

  const firstHeadingPl = '## Podsumowanie dla decydenta';
  return `Jesteś ekspertem od audytów stron WordPress. Na podstawie poniższych danych technicznych wygeneruj profesjonalną narrację raportu audytu w języku polskim.

DANE AUDYTU:
Strona: ${url}
Klient: ${meta.clientName}
Wynik ogólny: ${summary.overallScore}/100
Znaleziska: ${summary.totalIssues} problemów (${summary.critical} krytycznych, ${summary.urgent} pilnych, ${summary.normal} normalnych)
Lighthouse (mobile): ${lhScores}
WordPress: ${wpInfo}

PROBLEMY KRYTYCZNE (${byPriority('critical').length}):
${fmt(byPriority('critical')) || none}

PROBLEMY PILNE (${byPriority('urgent').length}):
${fmt(byPriority('urgent')) || none}

PROBLEMY NORMALNE (${byPriority('normal').length}):
${fmt(byPriority('normal')) || none}

PLAN DZIAŁANIA (roadmapa):
${roadmapSummary || '  Brak danych'}

INSTRUKCJA GENEROWANIA NARRACJI:
Napisz raport narracyjny dokładnie wg poniższej struktury Markdown. Używaj **pogrubień** dla nazw problemów i kluczowych wartości. Pisz rzeczowo, zwięźle i profesjonalnie. NIE wymyślaj danych, które nie są w danych powyżej. Nie wspominaj o sztucznej inteligencji, modelach językowych ani o tym, że tekst został wygenerowany automatycznie.

${firstHeadingPl}

[2–3 zdania: ogólny wynik, główne ryzyka, priorytet działań]

## Najważniejsze ustalenia i ryzyka

### Krytyczne
[lista każdego krytycznego problemu z id w backtickach i krótkim wyjaśnieniem ryzyka biznesowego]

### Pilne
[lista pilnych problemów]

### Normalne
[lista normalnych problemów — max 6 najważniejszych]

### Informacyjne
[1–2 zdania podsumowujące pozostałe obserwacje jeśli są, lub pomiń sekcję]

## Rekomendacje i kolejność działań

### Quick wins (do 2–4 godzin)
[lista 2–4 działań z natychmiastowym efektem]

### Średni zakres (4–12 godzin)
[lista 3–4 działań wymagających kilku godzin]

### Większe inwestycje (powyżej 12 godzin)
[lista 2–3 działań wymagających planowania]

## Uwagi metodologiczne i ograniczenia danych

[3–5 punktów: co audyt obejmuje, jakie są ograniczenia, co warto zweryfikować ręcznie]

WAŻNE: Zwróć TYLKO Markdown (od ${firstHeadingPl}). Żadnych wstępów, komentarzy ani dopisków o sposobie powstania tekstu.`;
}

// ─── Claude API ───────────────────────────────────────────────────────────────

async function callClaude(prompt: string, config: NarrativeConfig): Promise<string> {
  const model      = config.model ?? DEFAULT_MODELS.claude;
  const maxTokens  = config.maxTokens  ?? 2048;
  const temperature = config.temperature ?? 0.3;

  // Use Anthropic Messages API directly via axios (no SDK dep needed)
  const response = await axios.post(
    'https://api.anthropic.com/v1/messages',
    {
      model,
      max_tokens: maxTokens,
      temperature,
      messages: [{ role: 'user', content: prompt }],
    },
    {
      headers: {
        'x-api-key':         config.apiKey ?? process.env['ANTHROPIC_API_KEY'] ?? '',
        'anthropic-version': '2023-06-01',
        'content-type':      'application/json',
      },
      timeout: 120_000,
    }
  );

  const content = (response.data as { content: Array<{ type: string; text: string }> }).content;
  const textBlock = content.find((c) => c.type === 'text');
  if (!textBlock) throw new Error('Claude API returned no text content');
  return textBlock.text;
}

// ─── DeepSeek API ─────────────────────────────────────────────────────────────

async function callDeepSeek(prompt: string, config: NarrativeConfig, locale: ReportLocale): Promise<string> {
  const model       = config.model ?? DEFAULT_MODELS.deepseek;
  const maxTokens   = config.maxTokens  ?? 2048;
  const temperature = config.temperature ?? 0.3;

  const system =
    locale === 'en'
      ? 'You are an expert in WordPress site audits. You write professional audit narratives in clear English.'
      : 'Jesteś ekspertem od audytów stron WordPress. Piszesz profesjonalne raporty narracyjne po polsku.';

  // DeepSeek uses OpenAI-compatible chat completions endpoint
  const response = await axios.post(
    'https://api.deepseek.com/chat/completions',
    {
      model,
      messages: [
        { role: 'system', content: system },
        { role: 'user', content: prompt },
      ],
      max_tokens:  maxTokens,
      temperature,
    },
    {
      headers: {
        Authorization:  `Bearer ${config.apiKey ?? process.env['DEEPSEEK_API_KEY'] ?? ''}`,
        'content-type': 'application/json',
      },
      timeout: 120_000,
    }
  );

  const choices = (response.data as { choices: Array<{ message: { content: string } }> }).choices;
  if (!choices?.[0]?.message?.content) throw new Error('DeepSeek API returned no content');
  return choices[0].message.content;
}

// ─── Markdown → HTML wrapper ──────────────────────────────────────────────────

function wrapHtml(markdown: string, title: string, locale: ReportLocale): string {
  // Simple but clean MD→HTML conversion (no external deps)
  const body = markdown
    // code spans
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    // bold
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    // h2
    .replace(/^## (.+)$/gm, '</section><section><h2>$1</h2>')
    // h3
    .replace(/^### (.+)$/gm, '<h3>$1</h3>')
    // hr
    .replace(/^---$/gm, '<hr>')
    // ordered list items
    .replace(/^\d+\. (.+)$/gm, '<ol-item>$1</ol-item>')
    // unordered list items
    .replace(/^[*-] (.+)$/gm, '<li>$1</li>')
    // em
    .replace(/\*([^*]+)\*/g, '<em>$1</em>')
    // paragraphs — wrap lines not already wrapped
    .split('\n')
    .map((line) => {
      const trimmed = line.trim();
      if (!trimmed) return '';
      if (trimmed.startsWith('<')) return line;
      return `<p>${trimmed}</p>`;
    })
    .join('\n');

  // Wrap consecutive <li> in <ul>
  const withLists = body
    .replace(/(<li>.*<\/li>\n?)+/g, (m) => `<ul>\n${m}</ul>`)
    .replace(/<ol-item>(.*)<\/ol-item>/g, '<li>$1</li>')
    .replace(/(<li>.*<\/li>\n?)+/g, (m) => (m.includes('ol-item') ? m : `<ol>\n${m}</ol>`));

  const htmlLang = locale === 'en' ? 'en' : 'pl';
  const docTitle = locale === 'en' ? `${title} — narrative` : `${title} — narracja`;
  const footerNote =
    locale === 'en'
      ? 'The main audit report contains the full technical evidence.'
      : 'Pełne ustalenia techniczne zawiera główny raport audytu.';

  return `<!DOCTYPE html>
<html lang="${htmlLang}">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${docTitle}</title>
  <style>
    :root { font-family: system-ui, -apple-system, Segoe UI, Roboto, sans-serif; color: #111; line-height: 1.55; }
    body { max-width: 720px; margin: 0 auto; padding: 28px 20px 48px; }
    h1 { font-size: 1.65rem; margin-bottom: 0.5rem; border-bottom: 2px solid #111; padding-bottom: 0.35rem; }
    h2 { margin-top: 2rem; font-size: 1.2rem; border-bottom: 1px solid #ddd; padding-bottom: 0.25rem; }
    h3 { margin-top: 1.25rem; font-size: 1.05rem; }
    p { margin: 0.65rem 0; }
    ul, ol { padding-left: 1.35rem; }
    li { margin: 0.35rem 0; }
    code { font-size: 0.88em; background: #f4f4f5; padding: 0.12em 0.35em; border-radius: 4px; }
    hr { border: none; border-top: 1px solid #ddd; margin: 2rem 0; }
    em { color: #555; }
    header { margin-bottom: 2rem; padding-bottom: 1rem; border-bottom: 2px solid #111; }
    footer { margin-top: 3rem; padding-top: 1rem; border-top: 1px dashed #ccc; font-size: 0.85rem; color: #555; }
    section { margin-top: 0; }
    @media print {
      body { max-width: none; padding: 12mm 14mm; }
      h2 { break-after: avoid; }
    }
  </style>
</head>
<body>
  <header>
    <h1>${docTitle}</h1>
  </header>
  <article>
${withLists}
  </article>
  <footer>
    <p>${footerNote}</p>
  </footer>
</body>
</html>`;
}

// ─── Public API ───────────────────────────────────────────────────────────────

export async function generateNarrative(
  report:  AuditReport,
  config:  NarrativeConfig,
): Promise<NarrativeResult> {
  const provider = normaliseProvider(config.provider);
  const model    = config.model ?? DEFAULT_MODELS[provider];
  const locale   = resolveLocale(report);
  const prompt   = buildPrompt(report, locale);

  let markdown: string;
  if (provider === 'claude') {
    markdown = await callClaude(prompt, config);
  } else if (provider === 'deepseek') {
    markdown = await callDeepSeek(prompt, config, locale);
  } else {
    throw new Error(`Unknown narrative provider: ${config.provider}`);
  }

  const title = report.meta.siteName ?? report.meta.clientName ?? (locale === 'en' ? 'Audit report' : 'Raport audytu');
  const html  = wrapHtml(markdown, title, locale);

  return {
    provider:     config.provider,
    model,
    generatedAt:  new Date().toISOString(),
    markdown,
    html,
    emitMarkdown: config.emitMarkdown !== false,  // default true
    emitHtml:     config.emitHtml     !== false,  // default true
    emitPdf:      config.emitPdf      === true,   // default false
  };
}
