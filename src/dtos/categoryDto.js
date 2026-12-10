import { z } from 'zod';
import { goString } from '../utils/validator.js';
import { categoryToResponse } from '../models/category.js';

const CATEGORY_RULES = { required: true, min: 2, max: 100 };

export const createCategorySchema = z.object({
  category: goString('Category', CATEGORY_RULES),
});

export const updateCategorySchema = createCategorySchema;

/**
 * CategoryResponse {id, category, created_at, updated_at}
 */
export function categoryResponse(category) {
  return categoryToResponse(category);
}

export function categoryResponseList(categories) {
  return categories.map(categoryToResponse);
}

export default {
  createCategorySchema,
  updateCategorySchema,
  categoryResponse,
  categoryResponseList,
};
