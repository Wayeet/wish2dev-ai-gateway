import type { Request, Response } from 'express';
import { litellm } from '../services/litellm.service.js';

export const healthController = {
  /** Liveness – für Docker-Healthchecks, ohne Abhängigkeiten. */
  live(_req: Request, res: Response) {
    res.json({ status: 'ok' });
  },

  /** Prüft zusätzlich die Erreichbarkeit von LiteLLM. */
  async ready(_req: Request, res: Response) {
    try {
      await litellm.getFirst(['/health/liveliness', '/health/liveness']);
      res.json({ status: 'ok', backend: 'reachable' });
    } catch (error) {
      res.status(503).json({
        status: 'degraded',
        backend: 'unreachable',
        error: error instanceof Error ? error.message : String(error),
      });
    }
  },
};
