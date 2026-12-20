import { randomUUID } from 'node:crypto';
import { db } from '../db/database.js';
import {
  DEFAULT_USER_PERMISSIONS,
  isPermission,
  PERMISSIONS,
  type Permission,
  type Role,
} from '../config/permissions.config.js';
import { env } from '../config/env.config.js';
import { HttpError } from '../utils/http-error.util.js';
import { hashPassword } from '../utils/password.util.js';

interface UserRow {
  id: string;
  username: string;
  display_name: string;
  email: string | null;
  password_hash: string;
  role: Role;
  permissions: string;
  active: number;
  token_version: number;
  created_at: string;
  updated_at: string;
  last_login_at: string | null;
}

export interface DashboardUser {
  id: string;
  username: string;
  displayName: string;
  email: string | null;
  role: Role;
  /** Gespeicherte Einzelrechte (bei Admins irrelevant, sie haben immer alle). */
  permissions: Permission[];
  /** Tatsächlich wirksame Rechte. */
  effectivePermissions: Permission[];
  /** Darf das Branding verwalten (über BRANDING_USERS, sonst alle Admins). */
  canManageBranding: boolean;
  active: boolean;
  createdAt: string;
  updatedAt: string;
  lastLoginAt: string | null;
}

export interface UserWithSecrets extends DashboardUser {
  passwordHash: string;
  tokenVersion: number;
}

function parsePermissions(raw: string): Permission[] {
  try {
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter(isPermission) : [];
  } catch {
    return [];
  }
}

function toUser(row: UserRow): UserWithSecrets {
  const permissions = parsePermissions(row.permissions);
  return {
    id: row.id,
    username: row.username,
    displayName: row.display_name,
    email: row.email,
    role: row.role,
    permissions,
    effectivePermissions: row.role === 'admin' ? [...PERMISSIONS] : permissions,
    canManageBranding:
      row.active === 1 &&
      (env.BRANDING_USERS.length > 0 ? env.BRANDING_USERS.includes(row.username) : row.role === 'admin'),
    active: row.active === 1,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    lastLoginAt: row.last_login_at,
    passwordHash: row.password_hash,
    tokenVersion: row.token_version,
  };
}

export function toPublicUser(user: UserWithSecrets): DashboardUser {
  const { passwordHash: _hash, tokenVersion: _version, ...rest } = user;
  return rest;
}

function normalizePermissions(perms: readonly string[] | undefined): Permission[] {
  return [...new Set((perms ?? []).filter(isPermission))];
}

export const userService = {
  count(): number {
    return (db.prepare('SELECT COUNT(*) AS c FROM users').get() as { c: number }).c;
  },

  list(): DashboardUser[] {
    const rows = db.prepare('SELECT * FROM users ORDER BY role, username').all() as unknown as UserRow[];
    return rows.map((r) => toPublicUser(toUser(r)));
  },

  findById(id: string): UserWithSecrets | null {
    const row = db.prepare('SELECT * FROM users WHERE id = ?').get(id) as UserRow | undefined;
    return row ? toUser(row) : null;
  },

  findByUsername(username: string): UserWithSecrets | null {
    const row = db.prepare('SELECT * FROM users WHERE username = ?').get(username) as UserRow | undefined;
    return row ? toUser(row) : null;
  },

  countActiveAdmins(excludeId?: string): number {
    const row = db
      .prepare("SELECT COUNT(*) AS c FROM users WHERE role = 'admin' AND active = 1 AND id != ?")
      .get(excludeId ?? '') as { c: number };
    return row.c;
  },

  async create(input: {
    username: string;
    displayName?: string;
    email?: string | null;
    password: string;
    role: Role;
    permissions?: string[];
  }): Promise<DashboardUser> {
    if (this.findByUsername(input.username)) {
      throw HttpError.conflict(`Der Benutzername "${input.username}" ist bereits vergeben`);
    }
    const now = new Date().toISOString();
    const id = randomUUID();
    const permissions =
      input.permissions === undefined ? DEFAULT_USER_PERMISSIONS : normalizePermissions(input.permissions);
    db.prepare(
      `INSERT INTO users (id, username, display_name, email, password_hash, role, permissions, active, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?, ?)`,
    ).run(
      id,
      input.username.trim(),
      (input.displayName ?? input.username).trim(),
      input.email ?? null,
      await hashPassword(input.password),
      input.role,
      JSON.stringify(permissions),
      now,
      now,
    );
    return toPublicUser(this.findById(id)!);
  },

  async update(
    id: string,
    input: {
      displayName?: string;
      email?: string | null;
      role?: Role;
      permissions?: string[];
      active?: boolean;
      password?: string;
    },
    actorId: string,
  ): Promise<DashboardUser> {
    const existing = this.findById(id);
    if (!existing) throw HttpError.notFound('Benutzer nicht gefunden');

    const losesAdmin =
      existing.role === 'admin' &&
      existing.active &&
      ((input.role !== undefined && input.role !== 'admin') || input.active === false);
    if (losesAdmin && this.countActiveAdmins(id) === 0) {
      throw HttpError.badRequest('Es muss mindestens ein aktiver Administrator bestehen bleiben');
    }
    if (id === actorId && (input.active === false || (input.role && input.role !== existing.role))) {
      throw HttpError.badRequest('Du kannst deine eigene Rolle oder deinen eigenen Status nicht ändern');
    }

    const next = {
      display_name: input.displayName?.trim() || existing.displayName,
      email: input.email === undefined ? existing.email : input.email,
      role: input.role ?? existing.role,
      permissions: JSON.stringify(
        input.permissions === undefined ? existing.permissions : normalizePermissions(input.permissions),
      ),
      active: input.active === undefined ? (existing.active ? 1 : 0) : input.active ? 1 : 0,
      password_hash: input.password ? await hashPassword(input.password) : existing.passwordHash,
    };

    // Bei Passwort-, Rollen- oder Statusänderung bestehende Sessions ungültig machen.
    const invalidateSessions =
      Boolean(input.password) || next.role !== existing.role || next.active !== (existing.active ? 1 : 0);

    db.prepare(
      `UPDATE users SET display_name = ?, email = ?, role = ?, permissions = ?, active = ?, password_hash = ?,
              token_version = token_version + ?, updated_at = ?
       WHERE id = ?`,
    ).run(
      next.display_name,
      next.email,
      next.role,
      next.permissions,
      next.active,
      next.password_hash,
      invalidateSessions ? 1 : 0,
      new Date().toISOString(),
      id,
    );
    return toPublicUser(this.findById(id)!);
  },

  delete(id: string, actorId: string): void {
    const existing = this.findById(id);
    if (!existing) throw HttpError.notFound('Benutzer nicht gefunden');
    if (id === actorId) throw HttpError.badRequest('Du kannst dich nicht selbst löschen');
    if (existing.role === 'admin' && existing.active && this.countActiveAdmins(id) === 0) {
      throw HttpError.badRequest('Der letzte aktive Administrator kann nicht gelöscht werden');
    }
    db.prepare('DELETE FROM users WHERE id = ?').run(id);
  },

  touchLogin(id: string): void {
    db.prepare('UPDATE users SET last_login_at = ? WHERE id = ?').run(new Date().toISOString(), id);
  },

  /** Legt beim allerersten Start einen Admin an. */
  async ensureInitialAdmin(username: string, password: string | undefined, reset = false): Promise<void> {
    if (reset) {
      if (!password) {
        console.warn('⚠️  ADMIN_RESET_PASSWORD=true, aber ADMIN_PASSWORD ist nicht gesetzt – Reset übersprungen.');
      } else {
        const existing = this.findByUsername(username);
        if (existing) {
          // Passwort setzen, Admin-Rolle & Aktivstatus sicherstellen, alte Sitzungen beenden.
          db.prepare(
            `UPDATE users SET password_hash = ?, role = 'admin', active = 1,
                    token_version = token_version + 1, updated_at = ? WHERE id = ?`,
          ).run(await hashPassword(password), new Date().toISOString(), existing.id);
          console.warn(
            `🔐 Passwort von "${existing.username}" wurde aus ADMIN_PASSWORD zurückgesetzt. ` +
              'Bitte ADMIN_RESET_PASSWORD wieder entfernen.',
          );
          return;
        }
        await this.create({ username, displayName: 'Administrator', password, role: 'admin', permissions: [] });
        console.warn(`🔐 Administrator "${username}" wurde per ADMIN_RESET_PASSWORD angelegt. Bitte den Schalter wieder entfernen.`);
        return;
      }
    }
    if (this.count() > 0) return;
    if (!password) {
      console.warn(
        '⚠️  Es existiert noch kein Benutzer und ADMIN_PASSWORD ist nicht gesetzt. ' +
          'Setze ADMIN_PASSWORD in der .env, um den ersten Administrator anzulegen.',
      );
      return;
    }
    await this.create({ username, displayName: 'Administrator', password, role: 'admin', permissions: [] });
    console.log(`👤 Initialer Administrator "${username}" wurde angelegt.`);
  },
};
