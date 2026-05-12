# WP Auditor

Narzędzie do automatycznego generowania raportów technicznych stron WordPress — wydajność, bezpieczeństwo, dostępność, SEO. Generuje raporty PDF (~40 stron) na podstawie samego URL, bez dostępu do kodu.

## Instalacja

```bash
cd wp-auditor
npm install
```

> Wymaga Node.js 20+ i Google Chrome (Puppeteer pobierze Chrome automatycznie przy pierwszym `npm install`).

## Szybki start

```bash
# Najprostsze użycie
npm run audit -- audit --url https://axiimmo.com

# Z klientem i kluczem PSI
npm run audit -- audit \
  --url https://axiimmo.com \
  --client "AXIIMMO" \
  --psi-key "AIzaSy..." \
  --output ./reports

# Z plikiem konfiguracyjnym
npm run audit -- audit --url https://axiimmo.com --config audit.config.yaml
```

Raport pojawi się w `./reports/audit-axiimmo.com-2026-05-10.pdf`.

## Opcje CLI

| Flaga | Opis | Default |
|-------|------|---------|
| `--url` | URL strony do audytu (wymagany) | — |
| `--config` | Ścieżka do pliku YAML z konfiguracją | — |
| `--client` | Nazwa klienta widoczna w raporcie | domena |
| `--output` | Katalog wyjściowy raportów | `./reports` |
| `--format` | Formaty: `pdf,html,json` | `pdf,json` |
| `--psi-key` | Klucz API Google PageSpeed Insights | — |
| `--no-screenshots` | Wyłącz screenshoty | — |
| `--no-pricing` | Wyłącz szacowanie godzin | — |
| `--skip-lighthouse` | Pomiń Lighthouse (tylko security + DOM) | — |

## Architektura

```
src/
├── cli.ts                         # Entry point, Commander.js
├── auditor.ts                     # Orchestrator
├── types/index.ts                 # Wszystkie typy TypeScript
├── collectors/
│   ├── security.collector.ts      # HTTP headers, WP endpoints, SSL, DNS
│   ├── lighthouse.collector.ts    # Lighthouse Node API (performance, a11y, SEO)
│   ├── pagespeed.collector.ts     # PSI API (CrUX real-user data)
│   └── dom.collector.ts           # Puppeteer: obrazki, skrypty, third-party
├── engine/
│   └── rule-engine.ts             # Mapowanie wyników → AuditIssue z priorytetami
└── report/
    ├── report-builder.ts          # Agregacja danych w AuditReport
    ├── pdf-generator.ts           # Handlebars + Puppeteer → PDF
    └── templates/
        └── report.hbs             # HTML template raportu
```

## Collectors — co sprawdzają

### SecurityCollector
- Nagłówki bezpieczeństwa HTTP (CSP, HSTS, X-Frame-Options, X-Content-Type-Options, Referrer-Policy, Permissions-Policy, COOP)
- WordPress: `wp-login.php`, `xmlrpc.php`, `readme.html`, `license.txt`, `debug.log`
- WordPress REST API: enumeracja użytkowników (`/wp-json/wp/v2/users`), enumeracja pluginów z namespace
- Wykrywanie pluginów ze ścieżek CSS/JS (`/wp-content/plugins/...`)
- Wykrywanie motywu ze ścieżek zasobów
- Ekspozycja wersji WordPress (meta generator, `?ver=`)
- Directory listing (`/wp-content/uploads/`)
- SSL: ważność certyfikatu, data wygaśnięcia, wersja protokołu TLS
- DNS: SPF, DMARC, MX

### LighthouseCollector
- Performance Score + metryki: FCP, LCP, TBT, CLS, SI, TTI
- Accessibility Score
- SEO Score
- Best Practices Score
- PWA Score
- Szczegółowe audyty Lighthouse (render-blocking, unused JS/CSS, cache, images, fonts)

### PageSpeedCollector
- Chrome UX Report (CrUX) — dane rzeczywistych użytkowników: LCP, INP, CLS, FCP, TTFB

### DOMCollector (Puppeteer)
- Obrazki: łączna liczba, bez `loading="lazy"`, bez `width/height`, bez `alt`, nie-WebP
- Skrypty: łączna liczba, zewnętrzne, z `defer`/`async`, blokujące, duplikaty
- Wykrywanie bibliotek JS z wersjami (jQuery, Bootstrap, Babel, lazysizes, Glide, itp.)
- Third-party requests: domeny, liczba requestów, rozmiar transferu
- Linki `target="_blank"` bez `rel="noopener"`
- Błędy JavaScript w konsoli
- Screenshoty desktop (1440px) i mobile (390px)

## Konfiguracja PSI API Key

Klucz jest opcjonalny — bez niego audyt działa w pełni, tyle że bez danych CrUX (rzeczywistych użytkowników Chrome). Klucz można uzyskać bezpłatnie z [Google Cloud Console](https://console.cloud.google.com/apis/library/pagespeedonline.googleapis.com).

## Rozszerzanie

### Dodanie nowego collectora

```typescript
// src/collectors/my.collector.ts
export async function collectMyData(url: string): Promise<MyResult> { ... }

// src/auditor.ts — dodaj do orchestratora
const myResult = await collectMyData(config.url);

// src/engine/rule-engine.ts — dodaj reguły
function myRules(data: MyResult): AuditIssue[] { ... }
```

### Dodanie nowej reguły

W `src/engine/rule-engine.ts` każda reguła to funkcja zwracająca `AuditIssue[]`. Dodaj ją do odpowiedniej sekcji (`performanceRules`, `securityRules`, itp.) lub stwórz nową.

## Budowanie do produkcji

```bash
npm run build
node dist/cli.js audit --url https://example.com
```
