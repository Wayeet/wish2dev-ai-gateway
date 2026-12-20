import type { UserWithSecrets } from '../services/user.service.js';

declare global {
  namespace Express {
    interface Request {
      user?: UserWithSecrets;
    }
  }
}

export {};
