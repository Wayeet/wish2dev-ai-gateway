import fs from 'node:fs';
import path from 'node:path';
import { randomBytes } from 'node:crypto';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.config.js';
import { HttpError } from '../utils/http-error.util.js';
import { verifyPassword } from '../utils/password.util.js';
import { toPublicUser, userService, type DashboardUser, type UserWithSecrets } from './user.service.js';

export const SESSION_COOKIE = 'w2d_session';

interface SessionPayload {
  sub: string;
  v: number;
}

/** JWT-Secret aus der .env oder – falls nicht gesetzt – einmalig generiert und im Datenverzeichnis gespeichert. */
function resolveJwtSecret(): string {
  if (env.JWT_SECRET) return env.JWT_SECRET;
  const secretFile = path.join(env.DATA_DIR, '.jwt-secret');
  if (fs.existsSync(secretFile)) return fs.readFileSync(secretFile, 'utf8').trim();
  const secret = randomBytes(48).toString('hex');
  fs.writeFileSync(secretFile, secret, { mode: 0o600 });
  console.warn('🔑 JWT_SECRET nicht gesetzt – ein zufälliges Secret wurde in DATA_DIR/.jwt-secret gespeichert.');
  return secret;
}

const jwtSecret = resolveJwtSecret();

// Konstanter Dummy-Hash, damit Logins mit unbekanntem Benutzernamen gleich lange dauern.
const DUMMY_HASH =
  'scrypt$00000000000000000000000000000000$' + '0'.repeat(128);

export const authService = {
  sessionMaxAgeMs: env.SESSION_TTL_HOURS * 60 * 60 * 1000,

  async login(username: string, password: string): Promise<{ token: string; user: DashboardUser }> {
    const user = userService.findByUsername(username.trim());
    const valid = await verifyPassword(password, user?.passwordHash ?? DUMMY_HASH);
    if (!user || !valid) throw HttpError.unauthorized('Benutzername oder Passwort ist falsch');
    if (!user.active) throw HttpError.forbidden('Dieser Benutzer ist deaktiviert');

    userService.touchLogin(user.id);
    return { token: this.issueToken(user), user: toPublicUser(user) };
  },

  issueToken(user: UserWithSecrets): string {
    const payload: SessionPayload = { sub: user.id, v: user.tokenVersion };
    return jwt.sign(payload, jwtSecret, { expiresIn: `${env.SESSION_TTL_HOURS}h` });
  },

  /** Prüft das Token und lädt den Benutzer frisch aus der DB, damit Rechteänderungen sofort greifen. */
  resolveSession(token: string): UserWithSecrets | null {
    try {
      const payload = jwt.verify(token, jwtSecret) as SessionPayload;
      const user = userService.findById(payload.sub);
      if (!user || !user.active || user.tokenVersion !== payload.v) return null;
      return user;
    } catch {
      return null;
    }
  },
};
