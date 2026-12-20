import type { Request, Response } from 'express';
import { modelService } from '../services/model.service.js';

export const modelController = {
  async list(_req: Request, res: Response) {
    res.json(await modelService.list());
  },
};
