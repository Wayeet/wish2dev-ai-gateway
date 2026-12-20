import type { NextFunction, Request, Response } from 'express';
import type { ZodType } from 'zod';

/** Validiert `req.body` gegen ein Zod-Schema und ersetzt ihn durch das geparste Ergebnis. */
export function validateBody(schema: ZodType) {
  return (req: Request, _res: Response, next: NextFunction) => {
    const result = schema.safeParse(req.body);
    if (!result.success) return next(result.error);
    req.body = result.data;
    next();
  };
}
