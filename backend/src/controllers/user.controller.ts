import type { Request, Response } from 'express';
import { z } from 'zod';
import { PERMISSIONS, ROLES } from '../config/permissions.config.js';
import { userService } from '../services/user.service.js';
import { PASSWORD_MIN_LENGTH } from '../utils/password.util.js';

const passwordField = z
  .string()
  .min(PASSWORD_MIN_LENGTH, `Das Passwort muss mindestens ${PASSWORD_MIN_LENGTH} Zeichen lang sein`);
const emailField = z.string().trim().email('Ungültige E-Mail-Adresse').nullable().or(z.literal('').transform(() => null));

export const createUserSchema = z.object({
  username: z
    .string()
    .trim()
    .min(3, 'Der Benutzername muss mindestens 3 Zeichen lang sein')
    .max(64)
    .regex(/^[a-zA-Z0-9._@-]+$/, 'Erlaubt sind Buchstaben, Zahlen sowie . _ @ -'),
  displayName: z.string().trim().max(100).optional(),
  email: emailField.optional(),
  password: passwordField,
  role: z.enum(ROLES).default('user'),
  permissions: z.array(z.enum(PERMISSIONS)).optional(),
});

export const updateUserSchema = z.object({
  displayName: z.string().trim().min(1).max(100).optional(),
  email: emailField.optional(),
  role: z.enum(ROLES).optional(),
  permissions: z.array(z.enum(PERMISSIONS)).optional(),
  active: z.boolean().optional(),
  password: passwordField.optional(),
});

export const userController = {
  list(_req: Request, res: Response) {
    res.json({ users: userService.list() });
  },

  async create(req: Request, res: Response) {
    const user = await userService.create(req.body as z.infer<typeof createUserSchema>);
    res.status(201).json({ user });
  },

  async update(req: Request, res: Response) {
    const user = await userService.update(
      String(req.params.id),
      req.body as z.infer<typeof updateUserSchema>,
      req.user!.id,
    );
    res.json({ user });
  },

  remove(req: Request, res: Response) {
    userService.delete(String(req.params.id), req.user!.id);
    res.status(204).end();
  },
};
