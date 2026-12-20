import type { NextFunction, Request, Response } from 'express';
import type { Permission } from '../config/permissions.config.js';
import { HttpError } from '../utils/http-error.util.js';

/** Erlaubt den Zugriff, wenn der Benutzer mindestens eines der Rechte besitzt. */
export function requirePermission(...permissions: Permission[]) {
  return (req: Request, _res: Response, next: NextFunction) => {
    const user = req.user;
    if (!user) return next(HttpError.unauthorized());
    if (user.role === 'admin') return next();
    if (permissions.some((p) => user.effectivePermissions.includes(p))) return next();
    next(HttpError.forbidden());
  };
}

/** Branding: nur Benutzer aus BRANDING_USERS (bzw. ohne Angabe alle Admins). */
export function requireBrandingAccess(req: Request, _res: Response, next: NextFunction) {
  if (!req.user) return next(HttpError.unauthorized());
  if (!req.user.canManageBranding) return next(HttpError.forbidden('Keine Berechtigung für das Branding'));
  next();
}

export function requireAdmin(req: Request, _res: Response, next: NextFunction) {
  if (!req.user) return next(HttpError.unauthorized());
  if (req.user.role !== 'admin') return next(HttpError.forbidden('Nur für Administratoren'));
  next();
}
