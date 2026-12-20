import path from 'node:path';
import { z } from 'zod';

/**
 * Zentrale, validierte Laufzeit-Konfiguration aus Umgebungsvariablen (.env).
 * Alle Pfade sind relativ zum aktuellen Arbeitsverzeichnis auflösbar.
 */
const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT: z.coerce.number().int().positive().default(3000),

  LITELLM_BASE_URL: z
    .string()
    .url('LITELLM_BASE_URL muss eine gültige URL sein (z.B. http://litellm:4000)')
    .transform((v) => v.replace(/\/+$/, '')),
  LITELLM_API_KEY: z.string().min(1, 'LITELLM_API_KEY fehlt (Master-Key oder Admin-Key der LiteLLM-Instanz)'),
  LITELLM_TIMEOUT_MS: z.coerce.number().int().positive().default(30000),

  /** Secret für die Signatur der Session-Tokens. Wird beim Fehlen generiert und im Datenverzeichnis persistiert. */
  JWT_SECRET: z.string().min(32, 'JWT_SECRET muss mindestens 32 Zeichen lang sein').optional(),
  SESSION_TTL_HOURS: z.coerce.number().positive().default(12),
  /** Cookie nur über HTTPS senden. In Produktion hinter TLS-Proxy auf true setzen. */
  COOKIE_SECURE: z
    .enum(['true', 'false'])
    .default('false')
    .transform((v) => v === 'true'),

  /** Initialer Admin, wird nur angelegt, wenn noch kein Benutzer existiert. */
  ADMIN_USERNAME: z.string().min(1).default('admin'),
  ADMIN_PASSWORD: z.string().min(8, 'ADMIN_PASSWORD muss mindestens 8 Zeichen lang sein').optional(),
  /** Notfall-Reset: setzt beim Start das Passwort von ADMIN_USERNAME auf ADMIN_PASSWORD (danach wieder entfernen). */
  ADMIN_RESET_PASSWORD: z
    .enum(['true', 'false'])
    .default('false')
    .transform((v) => v === 'true'),
  /**
   * Kommagetrennte Benutzernamen, die das Branding verwalten dürfen (z.B. `admin,designer`).
   * Leer = alle Administratoren. Benutzernamen sind nach dem Anlegen nicht änderbar und
   * eignen sich daher – anders als die vom Benutzer selbst editierbare E-Mail – als Merkmal.
   */
  BRANDING_USERS: z
    .string()
    .optional()
    .transform((v) => (v ?? '').split(',').map((s) => s.trim()).filter(Boolean)),

  DATA_DIR: z.string().default('./data'),
  BRANDING_CONFIG_PATH: z.string().default('../config/branding.json'),
  BRANDING_ASSETS_DIR: z.string().default('../config/assets'),
  FRONTEND_DIST_DIR: z.string().default('../frontend/dist'),

  /** Proxy-Header (X-Forwarded-*) vertrauen, z.B. hinter Traefik/Nginx. */
  TRUST_PROXY: z
    .enum(['true', 'false'])
    .default('false')
    .transform((v) => v === 'true'),
});

// Leere Werte (z.B. `JWT_SECRET=`) wie nicht gesetzte behandeln, damit Defaults greifen.
const definedEnv = Object.fromEntries(
  Object.entries(process.env).filter(([, value]) => value !== undefined && value.trim() !== ''),
);

const parsed = envSchema.safeParse(definedEnv);

if (!parsed.success) {
  console.error('❌ Ungültige Konfiguration:');
  for (const issue of parsed.error.issues) {
    console.error(`   - ${issue.path.join('.')}: ${issue.message}`);
  }
  process.exit(1);
}

const raw = parsed.data;

export const env = {
  ...raw,
  isProduction: raw.NODE_ENV === 'production',
  DATA_DIR: path.resolve(raw.DATA_DIR),
  BRANDING_CONFIG_PATH: path.resolve(raw.BRANDING_CONFIG_PATH),
  BRANDING_ASSETS_DIR: path.resolve(raw.BRANDING_ASSETS_DIR),
  FRONTEND_DIST_DIR: path.resolve(raw.FRONTEND_DIST_DIR),
} as const;

export type Env = typeof env;
