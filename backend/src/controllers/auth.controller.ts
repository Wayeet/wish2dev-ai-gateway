import type { Request, Response } from 'express';
import { z } from 'zod';
import { env } from '../config/env.config.js';
import { PERMISSIONS, PERMISSION_LABELS } from '../config/permissions.config.js';
import { authService, SESSION_COOKIE } from '../services/auth.service.js';
import { toPublicUser, userService } from '../services/user.service.js';
import { HttpError } from '../utils/http-error.util.js';
import { PASSWORD_MIN_LENGTH, verifyPassword } from '../utils/password.util.js';

export const loginSchema = z.object({
  username: z.string().trim().min(1, 'Benutzername fehlt'),
  password: z.string().min(1, 'Passwort fehlt'),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1),
  newPassword: z.string().min(PASSWORD_MIN_LENGTH, `Das Passwort muss mindestens ${PASSWORD_MIN_LENGTH} Zeichen lang sein`),
});

export const updateProfileSchema = z.object({
  displayName: z.string().trim().min(1).max(100),
  email: z.string().trim().email().nullable().or(z.literal('').transform(() => null)),
});

function setSessionCookie(res: Response, token: string) {
  res.cookie(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: 'strict',
    secure: env.COOKIE_SECURE,
    maxAge: authService.sessionMaxAgeMs,
    path: '/',
  });
}

export const authController = {
  async login(req: Request, res: Response) {
    const { username, password } = req.body as z.infer<typeof loginSchema>;
    const { token, user } = await authService.login(username, password);
    setSessionCookie(res, token);
    res.json({ user });
  },

  logout(_req: Request, res: Response) {
    res.clearCookie(SESSION_COOKIE, { path: '/' });
    res.status(204).end();
  },

  me(req: Request, res: Response) {
    res.json({
      user: toPublicUser(req.user!),
      permissionCatalog: PERMISSIONS.map((key) => ({ key, ...PERMISSION_LABELS[key] })),
    });
  },

  async changePassword(req: Request, res: Response) {
    const { currentPassword, newPassword } = req.body as z.infer<typeof changePasswordSchema>;
    const user = req.user!;
    if (!(await verifyPassword(currentPassword, user.passwordHash))) {
      throw HttpError.badRequest('Das aktuelle Passwort ist falsch');
    }
    await userService.update(user.id, { password: newPassword }, user.id);
    // Neues Token ausstellen, damit die aktuelle Sitzung gültig bleibt.
    const refreshed = userService.findById(user.id)!;
    setSessionCookie(res, authService.issueToken(refreshed));
    res.status(204).end();
  },

  async updateProfile(req: Request, res: Response) {
    const { displayName, email } = req.body as z.infer<typeof updateProfileSchema>;
    const user = await userService.update(req.user!.id, { displayName, email }, req.user!.id);
    res.json({ user });
  },
};
