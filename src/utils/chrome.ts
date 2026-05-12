import { execSync } from 'child_process';
import { existsSync } from 'fs';

const MAC_PATHS = [
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/Applications/Chromium.app/Contents/MacOS/Chromium',
  '/Applications/Google Chrome Canary.app/Contents/MacOS/Google Chrome Canary',
  '/Applications/Brave Browser.app/Contents/MacOS/Brave Browser',
  '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
];

const LINUX_PATHS = [
  '/usr/bin/google-chrome',
  '/usr/bin/google-chrome-stable',
  '/usr/bin/chromium-browser',
  '/usr/bin/chromium',
  '/snap/bin/chromium',
];

/**
 * Returns the path to an installed Chromium/Chrome binary,
 * or undefined to let Puppeteer use its own bundled browser.
 */
export function findChrome(): string | undefined {
  const candidates = process.platform === 'darwin' ? MAC_PATHS : LINUX_PATHS;

  for (const p of candidates) {
    if (existsSync(p)) return p;
  }

  // Last resort: try `which google-chrome` etc.
  for (const cmd of ['google-chrome', 'chromium-browser', 'chromium']) {
    try {
      const path = execSync(`which ${cmd}`, { stdio: 'pipe' }).toString().trim();
      if (path && existsSync(path)) return path;
    } catch {}
  }

  return undefined;
}

/** Launch args shared across Puppeteer and chrome-launcher */
export const CHROME_ARGS = [
  '--no-sandbox',
  '--disable-setuid-sandbox',
  '--disable-dev-shm-usage',
  '--disable-gpu',
  '--disable-extensions',
  '--disable-background-networking',
];
