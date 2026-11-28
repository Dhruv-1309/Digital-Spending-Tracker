import { Router } from 'express';
import { z } from 'zod';
import { categoryRepository } from '../repositories/categoryRepository.js';
import { authMiddleware } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import {
  CreateCategorySchema,
  RenameCategorySchema,
  RenameCategoryByNameSchema,
  DeleteCategoryByNameSchema,
} from '@moneytracker/shared';

const IdParamSchema = z.object({
  id: z.string().uuid('Invalid category ID format'),
});

const DeleteCategoryQuerySchema = z.object({
  reassignTo: z.string().trim().min(1).max(50).optional(),
});

export const categoryRouter = Router();

categoryRouter.use(authMiddleware());

// GET /api/v1/categories
categoryRouter.get('/', async (req, res, next) => {
  try {
    const categories = await categoryRepository.listCategories(req.user!.id);
    res.status(200).json(categories);
  } catch (err) {
    next(err);
  }
});

// POST /api/v1/categories
categoryRouter.post(
  '/',
  validate({ body: CreateCategorySchema }),
  async (req, res, next) => {
    try {
      const created = await categoryRepository.createCategory(req.user!.id, req.body);
      res.status(201).json(created);
    } catch (err) {
      next(err);
    }
  },
);

// POST /api/v1/categories/rename (CORE-19: Rename category by name across all transactions & autopays)
categoryRouter.post(
  '/rename',
  validate({ body: RenameCategoryByNameSchema }),
  async (req, res, next) => {
    try {
      const { type, oldName, newName } = req.body;
      const updated = await categoryRepository.renameCategoryByName(
        req.user!.id,
        type,
        oldName,
        newName,
      );
      res.status(200).json(updated);
    } catch (err) {
      next(err);
    }
  },
);

// POST /api/v1/categories/delete-by-name (CORE-19: Delete category by name with optional reassignment)
categoryRouter.post(
  '/delete-by-name',
  validate({ body: DeleteCategoryByNameSchema }),
  async (req, res, next) => {
    try {
      const { type, name, reassignTo } = req.body;
      const result = await categoryRepository.deleteCategoryByName(
        req.user!.id,
        type,
        name,
        reassignTo,
      );
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  },
);

// PATCH /api/v1/categories/:id (CORE-19: Rename category across all transactions & autopays)
categoryRouter.patch(
  '/:id',
  validate({ params: IdParamSchema, body: RenameCategorySchema }),
  async (req, res, next) => {
    try {
      const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
      const updated = await categoryRepository.renameCategory(
        req.user!.id,
        id,
        req.body.name,
      );
      res.status(200).json(updated);
    } catch (err) {
      next(err);
    }
  },
);

// DELETE /api/v1/categories/:id (BE-2.3 & CORE-19: with optional reassignTo query or body)
categoryRouter.delete(
  '/:id',
  validate({ params: IdParamSchema, query: DeleteCategoryQuerySchema }),
  async (req, res, next) => {
    try {
      const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
      const bodyReassign = typeof req.body?.reassignTo === 'string' ? req.body.reassignTo.trim().slice(0, 50) : undefined;
      const reassignTo = (req.query.reassignTo as string) || bodyReassign;
      const result = await categoryRepository.deleteCategory(req.user!.id, id, reassignTo);
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  },
);
