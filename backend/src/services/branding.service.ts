import fs from 'node:fs';
import path from 'node:path';
import { z } from 'zod';
import { env } from '../config/env.config.js';
import { HttpError } from '../utils/http-error.util.js';

const hexColor = z.string().regex(/^#([0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i, 'Farbe muss als Hex-Wert angegeben werden');
/** Dateiname im Assets-Verzeichnis oder absolute URL. */
const assetRef = z.string().trim().min(1).nullable();

// Auf Farbfehlsichtigkeit geprüfte Standardpaletten (Markenblau in Slot 1).
const LIGHT_CHART = ['#1f9fd8', '#f47230', '#00b894', '#f2a600', '#ee7fac', '#6a4ce2'];
const DARK_CHART = ['#2fa8e0', '#e76624', '#00a888', '#d28e05', '#e24d8b', '#9887ef'];

export const brandingSchema = z.object({
  companyName: z.string().trim().min(1).default('Wish2Dev'),
  appName: z.string().trim().min(1).default('AI Gateway'),
  tagline: z.string().default(''),
  logo: z
    .object({
      light: assetRef.default(null),
      dark: assetRef.default(null),
      /** Im dunklen Modus das helle Logo farbinvertiert verwenden (statt `dark`). */
      darkInvert: z.boolean().default(false),
      icon: assetRef.default(null),
      iconDark: assetRef.default(null),
      /** Im dunklen Modus das Icon farbinvertiert verwenden (statt `iconDark`). */
      iconDarkInvert: z.boolean().default(false),
    })
    .default({ light: null, dark: null, darkInvert: false, icon: null, iconDark: null, iconDarkInvert: false }),
  favicon: assetRef.default(null),
  colors: z
    .object({
      primary: hexColor.default('#43c6ff'),
      primaryForeground: hexColor.default('#04131c'),
      accent: hexColor.default('#7c5cff'),
      success: hexColor.default('#16a34a'),
      warning: hexColor.default('#f59e0b'),
      danger: hexColor.default('#ef4444'),
      /** Kategoriale Diagrammfarben (feste Reihenfolge), separat für hellen und dunklen Modus. */
      chart: z.array(hexColor).min(1).max(8).default(LIGHT_CHART),
      chartDark: z.array(hexColor).min(1).max(8).default(DARK_CHART),
    })
    .default({
      primary: '#43c6ff',
      primaryForeground: '#04131c',
      accent: '#7c5cff',
      success: '#16a34a',
      warning: '#f59e0b',
      danger: '#ef4444',
      chart: LIGHT_CHART,
      chartDark: DARK_CHART,
    }),
  theme: z
    .object({
      defaultMode: z.enum(['light', 'dark', 'system']).default('system'),
      radius: z.string().default('0.875rem'),
      fontFamily: z.string().default('"Inter", ui-sans-serif, system-ui, sans-serif'),
    })
    .default({ defaultMode: 'system', radius: '0.875rem', fontFamily: '"Inter", ui-sans-serif, system-ui, sans-serif' }),
  locale: z.string().default('de-DE'),
  currency: z.string().length(3).default('USD'),
  login: z
    .object({
      headline: z.string().default('Willkommen'),
      subline: z.string().default(''),
    })
    .default({ headline: 'Willkommen', subline: '' }),
  footer: z
    .object({
      text: z.string().default(''),
      links: z.array(z.object({ label: z.string(), url: z.string().url() })).default([]),
    })
    .default({ text: '', links: [] }),
});

export type BrandingConfig = z.infer<typeof brandingSchema>;

const ASSET_URL_PREFIX = '/branding-assets/';
const ALLOWED_ASSET_EXT = new Set(['.png', '.jpg', '.jpeg', '.svg', '.webp', '.ico', '.gif']);

let cached: { mtimeMs: number; config: BrandingConfig } | null = null;

function resolveAssetUrl(ref: string | null): string | null {
  if (!ref) return null;
  if (/^(https?:)?\/\//i.test(ref) || ref.startsWith('data:') || ref.startsWith('/')) return ref;
  return ASSET_URL_PREFIX + encodeURIComponent(ref);
}

export const brandingService = {
  /**
   * Liest die Branding-Konfiguration. Änderungen an der Datei werden
   * ohne Neustart übernommen (Prüfung über mtime).
   */
  get(): BrandingConfig {
    let mtimeMs = 0;
    try {
      mtimeMs = fs.statSync(env.BRANDING_CONFIG_PATH).mtimeMs;
    } catch {
      return cached?.config ?? brandingSchema.parse({});
    }
    if (cached && cached.mtimeMs === mtimeMs) return cached.config;

    try {
      const raw: unknown = JSON.parse(fs.readFileSync(env.BRANDING_CONFIG_PATH, 'utf8'));
      const config = brandingSchema.parse(raw);
      cached = { mtimeMs, config };
      return config;
    } catch (error) {
      console.error(`⚠️  Branding-Konfiguration ungültig (${env.BRANDING_CONFIG_PATH}):`, error);
      return cached?.config ?? brandingSchema.parse({});
    }
  },

  /** Branding inkl. aufgelöster Asset-URLs für das Frontend. */
  getPublic() {
    const config = this.get();
    return {
      ...config,
      logo: {
        light: resolveAssetUrl(config.logo.light),
        dark: resolveAssetUrl(config.logo.dark),
        darkInvert: config.logo.darkInvert,
        icon: resolveAssetUrl(config.logo.icon),
        iconDark: resolveAssetUrl(config.logo.iconDark),
        iconDarkInvert: config.logo.iconDarkInvert,
      },
      favicon: resolveAssetUrl(config.favicon ?? config.logo.icon),
    };
  },

  save(input: unknown): BrandingConfig {
    const config = brandingSchema.parse(input);
    fs.mkdirSync(path.dirname(env.BRANDING_CONFIG_PATH), { recursive: true });
    const tmp = `${env.BRANDING_CONFIG_PATH}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(config, null, 2) + '\n', 'utf8');
    try {
      fs.renameSync(tmp, env.BRANDING_CONFIG_PATH);
    } catch {
      // Bei bind-gemounteten Einzeldateien schlägt rename fehl – dann direkt schreiben.
      fs.writeFileSync(env.BRANDING_CONFIG_PATH, JSON.stringify(config, null, 2) + '\n', 'utf8');
      fs.rmSync(tmp, { force: true });
    }
    cached = null;
    return config;
  },

  listAssets(): { name: string; url: string; size: number }[] {
    if (!fs.existsSync(env.BRANDING_ASSETS_DIR)) return [];
    return fs
      .readdirSync(env.BRANDING_ASSETS_DIR, { withFileTypes: true })
      .filter((d) => d.isFile() && ALLOWED_ASSET_EXT.has(path.extname(d.name).toLowerCase()))
      .map((d) => ({
        name: d.name,
        url: resolveAssetUrl(d.name)!,
        size: fs.statSync(path.join(env.BRANDING_ASSETS_DIR, d.name)).size,
      }));
  },

  deleteAsset(name: string): void {
    const safe = path.basename(name);
    const target = path.join(env.BRANDING_ASSETS_DIR, safe);
    if (!fs.existsSync(target)) throw HttpError.notFound('Datei nicht gefunden');
    const config = this.get();
    const inUse = [config.logo.light, config.logo.dark, config.logo.icon, config.logo.iconDark, config.favicon].includes(safe);
    if (inUse) throw HttpError.badRequest('Die Datei wird im Branding verwendet und kann nicht gelöscht werden');
    fs.rmSync(target);
  },

  allowedExtensions: ALLOWED_ASSET_EXT,
};
