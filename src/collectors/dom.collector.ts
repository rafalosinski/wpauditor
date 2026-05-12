import puppeteer, { type Browser, type Page } from 'puppeteer';
import type {
  DomResult,
  DuplicateScript,
  DetectedScript,
  ThirdPartyRequest,
  ResourceSummary,
} from '../types/index.js';
import { findChrome, CHROME_ARGS } from '../utils/chrome.js';
import { URL } from 'url';

const KNOWN_LIBS: Array<{ name: string; pattern: RegExp }> = [
  { name: 'jQuery',         pattern: /jquery[.-]([\d.]+)(?:\.min)?\.js/i },
  { name: 'jQuery UI',      pattern: /jquery-ui[.-]([\d.]+)/i },
  { name: 'Bootstrap',      pattern: /bootstrap[.-]([\d.]+)(?:\.min)?\.js/i },
  { name: 'Lodash',         pattern: /lodash[.-]([\d.]+)(?:\.min)?\.js/i },
  { name: 'Babel Polyfill', pattern: /babel-polyfill[.-]([\d.]+)/i },
  { name: 'React',          pattern: /react[.-]([\d.]+)(?:\.min)?\.js/i },
  { name: 'Vue',            pattern: /vue[.-]([\d.]+)(?:\.min)?\.js/i },
  { name: 'Glide.js',       pattern: /glide[.-]([\d.]+)/i },
  { name: 'Swiper',         pattern: /swiper[.-]([\d.]+)/i },
  { name: 'GSAP',           pattern: /gsap[.-]([\d.]+)/i },
  { name: 'Moment.js',      pattern: /moment[.-]([\d.]+)(?:\.min)?\.js/i },
  { name: 'Axios',          pattern: /axios[.-]([\d.]+)/i },
  { name: 'lazysizes',      pattern: /lazysizes[.-]([\d.]+)/i },
  { name: 'WP Embed',       pattern: /wp-embed\.min\.js/i },
];

/**
 * Best-effort: click common CMP "accept all" so deferred analytics / ads can load.
 * Safe no-op when no banner matches.
 */
async function tryAcceptCookies(page: Page): Promise<boolean> {
  // NOTE: no named function declarations / named `const fn = () =>` inside
  // evaluate — esbuild injects __name() at file scope, which is undefined
  // in the browser VM (same constraint as the main DOM evaluate below).
  const clicked = await page.evaluate(() => {
    const selectors = [
      '#onetrust-accept-btn-handler',
      '#CybotCookiebotDialogBodyLevelButtonLevelOptinAllowAll',
      '#CybotCookiebotDialogBodyLevelButtonLevelOptinAllowall',
      '.cookiebot__consent-details-submit',
      '#truste-consent-button',
      '.qc-cmp2-summary-buttons button[mode="primary"]',
      '.qc-cmp-button',
      '.fc-button.fc-cta-consent',
      '#wt-cli-accept-all-btn',
      '.cli-modal-footer .cli_action_button[data-cli-action="accept"]',
      '.cmplz-accept',
      '.cmplz-btn.cmplz-accept',
      '[data-testid="cookie-accept-all"]',
      '.evidon-banner-acceptbutton',
      '#cookiescript_accept',
      '.cookiescript_accept',
    ];

    for (let si = 0; si < selectors.length; si++) {
      try {
        const el = document.querySelector(selectors[si]);
        if (el instanceof HTMLElement) {
          el.click();
          return true;
        }
      } catch {
        /* ignore */
      }
    }

    const frames = document.querySelectorAll('iframe');
    for (let fi = 0; fi < frames.length; fi++) {
      try {
        const idoc = frames[fi].contentDocument;
        if (!idoc) continue;
        for (let si = 0; si < selectors.length; si++) {
          try {
            const el = idoc.querySelector(selectors[si]);
            if (el instanceof HTMLElement) {
              el.click();
              return true;
            }
          } catch {
            /* ignore */
          }
        }
      } catch {
        /* cross-origin */
      }
    }

    const nodes = document.querySelectorAll(
      'button, [role="button"], a[href], input[type="submit"], input[type="button"]',
    );
    for (let ni = 0; ni < nodes.length; ni++) {
      const el = nodes[ni] as HTMLElement;
      const inputVal =
        'value' in el && typeof (el as HTMLInputElement).value === 'string'
          ? (el as HTMLInputElement).value
          : '';
      const raw = (el.textContent || inputVal || '').replace(/\s+/g, ' ').trim().slice(0, 120);
      if (!raw) continue;
      const lower = raw.toLowerCase();
      const ok =
        lower === 'ok' ||
        lower === 'accept' ||
        lower.includes('accept all') ||
        lower.includes('allow all') ||
        lower.includes('agree to all') ||
        lower.includes('zgadzam') ||
        lower.includes('akceptuj') ||
        lower.includes('alle akzeptieren') ||
        lower.includes('tout accepter');
      if (ok) {
        el.click();
        return true;
      }
    }

    return false;
  });

  if (clicked) {
    await new Promise((r) => setTimeout(r, 500));
    await page.waitForNetworkIdle({ idleTime: 400, timeout: 12_000 }).catch(() => {});
  }
  return clicked;
}

// ─── DOM Collector ────────────────────────────────────────────────────────────

export async function collectDom(
  url: string,
  includeScreenshots = true,
): Promise<DomResult | null> {
  let browser: Browser | null = null;

  try {
    const executablePath = findChrome();
    browser = await puppeteer.launch({
      headless: true,
      executablePath,
      args: CHROME_ARGS,
    });

    const parsedUrl   = new URL(url);
    const mainDomain  = parsedUrl.hostname;

    // Collect network requests for resource summary + third-party analysis
    const networkRequests: Array<{
      url: string; resourceType: string; transferSize: number; timing: number;
    }> = [];

    const page = await browser.newPage();
    await page.setUserAgent(
      'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 ' +
      '(KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36'
    );
    await page.setViewport({ width: 1440, height: 900 });

    // Intercept all requests to measure sizes
    await page.setRequestInterception(true);
    page.on('request', (req) => req.continue());
    page.on('response', async (resp) => {
      try {
        const headers = resp.headers();
        const size    = parseInt(headers['content-length'] ?? '0', 10);
        networkRequests.push({
          url:          resp.url(),
          resourceType: resp.request().resourceType(),
          transferSize: size,
          timing:       0,
        });
      } catch {}
    });

    // Capture console errors
    const consoleMessages: string[] = [];
    let consoleErrors   = 0;
    let consoleWarnings = 0;
    page.on('console', (msg) => {
      const t = msg.type();
      if (t === 'error') {
        consoleErrors++;
        consoleMessages.push(msg.text());
      } else if (t === 'warn') {
        consoleWarnings++;
      }
    });

    await page.goto(url, { waitUntil: 'networkidle2', timeout: 60_000 });
    await tryAcceptCookies(page);

    const finalUrl = page.url();

    // ── Analyse DOM ──────────────────────────────────────────────────────────

    const domData = await page.evaluate(() => {
      // NOTE: tsx/esbuild injects __name() for ANY named arrow-function binding
      // (const foo = () => ...) — that helper lives at file scope and is NOT
      // available in the browser context.  Keep this callback free of named
      // function assignments.  Use only anonymous callbacks and plain const
      // primitives so esbuild has nothing to wrap.
      const SAMPLE_LIMIT = 8;

      // ── Images ──────────────────────────────────────────────────────────────
      const images    = Array.from(document.querySelectorAll('img'));
      const belowFold = images.filter((img) => img.getBoundingClientRect().top >= window.innerHeight);

      // Images using JS lazy library (data-src) instead of native loading=lazy
      const jsLazy = belowFold.filter((img) => {
        const loading = img.getAttribute('loading');
        const dataSrc = img.getAttribute('data-src') || img.getAttribute('data-lazy-src') || img.classList.contains('lazyload');
        return loading !== 'lazy' && dataSrc;
      });

      // Images with no lazy loading at all (neither native nor JS)
      const lazyMissing = belowFold.filter((img) => {
        const loading = img.getAttribute('loading');
        const dataSrc = img.getAttribute('data-src') || img.getAttribute('data-lazy-src');
        return loading !== 'lazy' && !dataSrc;
      });

      const dimMissing = images.filter(
        (img) => !img.getAttribute('width') || !img.getAttribute('height')
      );

      const altMissing = images.filter((img) => !img.getAttribute('alt') && img.getAttribute('alt') !== '');

      const notWebP = images.filter((img) => {
        const src    = img.src || img.getAttribute('data-src') || '';
        const srcset = img.srcset || '';
        return !src.includes('.webp') && !srcset.includes('.webp');
      });

      // ── Scripts ─────────────────────────────────────────────────────────────
      const scripts  = Array.from(document.querySelectorAll('script[src]'));
      const allSrcs  = scripts.map((s) => s.getAttribute('src') || '');
      const srcCount = allSrcs.reduce<Record<string, number>>((acc, src) => {
        acc[src] = (acc[src] || 0) + 1;
        return acc;
      }, {});

      const externalScripts = scripts.filter((s) => {
        const src = s.getAttribute('src') || '';
        return src.startsWith('http') && !src.includes(window.location.hostname);
      });

      const blockingScripts = scripts.filter(
        (s) => !s.hasAttribute('defer') && !s.hasAttribute('async') && !(s as HTMLScriptElement).type?.includes('module')
      );

      // ── Stylesheets ─────────────────────────────────────────────────────────
      const styleLinks = Array.from(document.querySelectorAll('link[rel="stylesheet"]'));
      const extStyles  = styleLinks.filter((l) => {
        const href = l.getAttribute('href') || '';
        return href.startsWith('http') && !href.includes(window.location.hostname);
      });

      // ── Links ────────────────────────────────────────────────────────────────
      const anchors  = Array.from(document.querySelectorAll('a[href]'));
      const extLinks = anchors.filter((a) => {
        const href = a.getAttribute('href') || '';
        return href.startsWith('http') && !href.includes(window.location.hostname);
      });
      const noopener = extLinks.filter((a) => {
        return a.getAttribute('target') === '_blank' && !a.getAttribute('rel')?.includes('noopener');
      });

      return {
        pageTitle: document.title,
        metaDesc:  document.querySelector('meta[name="description"]')?.getAttribute('content') ?? null,

        images: {
          total:             images.length,
          withoutLazy:       lazyMissing.length,
          usingJsLazy:       jsLazy.length,
          withoutDimensions: dimMissing.length,
          withoutAlt:        altMissing.length,
          notWebP:           notWebP.length,
          // Concrete samples — URL shortener inlined (anonymous block-body
          // arrow) to avoid esbuild __name injection on named bindings.
          withoutLazySamples: lazyMissing.slice(0, SAMPLE_LIMIT).map((img) => {
            const s = img.src || img.getAttribute('data-src') || img.getAttribute('data-lazy-src') || img.getAttribute('data-original') || '(no src)';
            return s.replace(/^https?:\/\/[^/]+/, '').replace(/\?.*$/, '').slice(0, 100) || s.slice(0, 100);
          }),
          withoutDimSamples: dimMissing.slice(0, SAMPLE_LIMIT).map((img) => {
            const s = img.src || img.getAttribute('data-src') || '(no src)';
            return s.replace(/^https?:\/\/[^/]+/, '').replace(/\?.*$/, '').slice(0, 100) || s.slice(0, 100);
          }),
          withoutAltSamples: altMissing.slice(0, SAMPLE_LIMIT).map((img) => {
            const s = img.src || img.getAttribute('data-src') || '(no src)';
            return s.replace(/^https?:\/\/[^/]+/, '').replace(/\?.*$/, '').slice(0, 100) || s.slice(0, 100);
          }),
        },

        scripts: {
          total:           scripts.length,
          external:        externalScripts.length,
          withDefer:       scripts.filter(s => s.hasAttribute('defer')).length,
          withAsync:       scripts.filter(s => s.hasAttribute('async')).length,
          blocking:        blockingScripts.length,
          allSrcs,
          srcCount,
          blockingSamples: blockingScripts.slice(0, SAMPLE_LIMIT).map(s => s.getAttribute('src') || ''),
        },

        styles: {
          total:    styleLinks.length,
          external: extStyles.length,
          blocking: styleLinks.length - extStyles.length,
        },

        links: {
          total:    anchors.length,
          external: extLinks.length,
          noopener: noopener.length,
        },
      };
    });

    // ── Duplicate scripts ────────────────────────────────────────────────────
    const duplicates: DuplicateScript[] = Object.entries(domData.scripts.srcCount)
      .filter(([, count]) => (count as number) > 1)
      .map(([src, count]) => ({ src, count: count as number }));

    // ── Detected libraries ───────────────────────────────────────────────────
    const detectedScripts: DetectedScript[] = [];
    for (const src of domData.scripts.allSrcs) {
      for (const lib of KNOWN_LIBS) {
        const match = src.match(lib.pattern);
        if (match) {
          detectedScripts.push({
            name:    lib.name,
            version: match[1] ?? null,
            src,
          });
          break;
        }
      }
    }

    // ── Third party requests ─────────────────────────────────────────────────
    const thirdPartyMap = new Map<string, ThirdPartyRequest>();
    for (const req of networkRequests) {
      try {
        const reqDomain = new URL(req.url).hostname;
        if (reqDomain === mainDomain) continue;
        const existing = thirdPartyMap.get(reqDomain);
        if (existing) {
          existing.requestCount++;
          existing.transferSize += req.transferSize;
        } else {
          thirdPartyMap.set(reqDomain, {
            domain:       reqDomain,
            requestCount: 1,
            transferSize: req.transferSize,
            blockingTime: 0,
          });
        }
      } catch {}
    }

    // ── Resource summary ─────────────────────────────────────────────────────
    const resourceSummary: ResourceSummary = {
      totalRequests:   networkRequests.length,
      totalTransferKB: Math.round(networkRequests.reduce((s, r) => s + r.transferSize, 0) / 1024),
      byType: {
        script:     sumByType(networkRequests, 'script'),
        stylesheet: sumByType(networkRequests, 'stylesheet'),
        image:      sumByType(networkRequests, 'image'),
        font:       sumByType(networkRequests, 'font'),
        other:      sumByType(networkRequests, 'other'),
      },
    };

    // ── Screenshots ──────────────────────────────────────────────────────────
    let desktopShot: string | null = null;
    let mobileShot:  string | null = null;

    if (includeScreenshots) {
      desktopShot = (await page.screenshot({
        fullPage: false, encoding: 'base64', type: 'png',
      })) as string;

      await page.setViewport({ width: 390, height: 844, isMobile: true });
      await page.reload({ waitUntil: 'networkidle2' });
      await tryAcceptCookies(page);
      mobileShot = (await page.screenshot({
        fullPage: false, encoding: 'base64', type: 'png',
      })) as string;
    }

    await page.close();

    return {
      url,
      finalUrl,
      title:           domData.pageTitle,
      metaDescription: domData.metaDesc,

      images: {
        total:               domData.images.total,
        withoutLazy:         domData.images.withoutLazy,
        usingJsLazy:         domData.images.usingJsLazy,
        withoutDimensions:   domData.images.withoutDimensions,
        withoutAlt:          domData.images.withoutAlt,
        notWebP:             domData.images.notWebP,
        total_size_kb:       resourceSummary.byType.image.transferKB,
        withoutLazySamples:  domData.images.withoutLazySamples,
        withoutDimSamples:   domData.images.withoutDimSamples,
        withoutAltSamples:   domData.images.withoutAltSamples,
      },

      scripts: {
        total:           domData.scripts.total,
        external:        domData.scripts.external,
        withDefer:       domData.scripts.withDefer,
        withAsync:       domData.scripts.withAsync,
        blocking:        domData.scripts.blocking,
        duplicates,
        detected:        detectedScripts,
        blockingSamples: domData.scripts.blockingSamples,
      },

      styles: domData.styles,

      links: {
        total:    domData.links.total,
        broken:   0,  // Would need additional requests to verify each link
        external: domData.links.external,
        noopener: domData.links.noopener,
      },

      console: {
        errors:   consoleErrors,
        warnings: consoleWarnings,
        messages: consoleMessages.slice(0, 20),
      },

      screenshots: {
        desktop: desktopShot,
        mobile:  mobileShot,
      },

      thirdPartyRequests: Array.from(thirdPartyMap.values())
        .sort((a, b) => b.requestCount - a.requestCount),

      resourceSummary,
    };
  } catch (err) {
    console.error('[DOM] Collection failed:', err);
    return null;
  } finally {
    await browser?.close();
  }
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function sumByType(
  requests: Array<{ resourceType: string; transferSize: number }>,
  type: string,
): { requests: number; transferKB: number } {
  const filtered = requests.filter((r) =>
    type === 'other'
      ? !['script', 'stylesheet', 'image', 'font'].includes(r.resourceType)
      : r.resourceType === type
  );
  return {
    requests:   filtered.length,
    transferKB: Math.round(filtered.reduce((s, r) => s + r.transferSize, 0) / 1024),
  };
}
