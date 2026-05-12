import axios from 'axios';
import type { PageSpeedResult } from '../types/index.js';

const PSI_API = 'https://www.googleapis.com/pagespeedonline/v5/runPagespeed';

// ─── PageSpeed Insights Collector ─────────────────────────────────────────────

export async function collectPageSpeed(
  url: string,
  apiKey?: string,
  strategy: 'mobile' | 'desktop' = 'mobile',
): Promise<PageSpeedResult | null> {
  if (!apiKey) {
    console.warn('[PageSpeed] No API key provided, skipping CrUX data.');
    return null;
  }

  try {
    const params: Record<string, string> = {
      url,
      strategy: strategy.toUpperCase(),
      key:      apiKey,
      category: 'performance',
    };

    const res = await axios.get(PSI_API, { params, timeout: 60_000 });
    const body = res.data as Record<string, unknown>;

    // The PSI response mirrors Lighthouse but adds originLoadingExperience (CrUX)
    const originExp = body.originLoadingExperience as PageSpeedResult['originLoadingExperience'];
    return {
      id:                    String(body.id ?? url),
      originLoadingExperience: originExp,
    };
  } catch (err) {
    if (axios.isAxiosError(err)) {
      console.error('[PageSpeed] API error:', err.response?.data ?? err.message);
      return { id: url, error: err.message };
    }
    return null;
  }
}
