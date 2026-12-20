import type { NextFunction, Request, Response } from 'express';
import { authService, SESSION_COOKIE } from '../services/auth.service.js';
import { HttpError } from '../utils/http-error.util.js';

/** Erzwingt eine gültige Session und hängt den Benutzer an `req.user`. */
export function requireAuth(req: Request, _res: Response, next: NextFunction) {
  const token: unknown = req.cookies?.[SESSION_COOKIE];
  if (typeof token !== 'string' || !token) return next(HttpError.unauthorized());

  const user = authService.resolveSession(token);
  if (!user) return next(HttpError.unauthorized('Sitzung abgelaufen – bitte erneut anmelden'));

  req.user = user;
  next();
}
