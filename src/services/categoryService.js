import { createCategory } from '../models/category.js';

export const CATEGORY_EMPTY_MESSAGE = 'category must not be empty';

/**
 * CategoryService — business logic kategori.
 * Hanya bergantung pada model dan repository.
 */
export function createCategoryService({ categoryRepository }) {
  return {
    findAll() {
      return categoryRepository.findAll();
    },

    findById(id) {
      return categoryRepository.findById(id);
    },

    async create(category) {
      const trimmed = String(category ?? '').trim();
      if (trimmed === '') {
        throw new Error(CATEGORY_EMPTY_MESSAGE);
      }

      return categoryRepository.create(createCategory({ category: trimmed }));
    },

    async update(id, category) {
      // Validasi dulu bahwa category ada.
      const existing = await categoryRepository.findById(id);

      const trimmed = String(category ?? '').trim();
      if (trimmed === '') {
        throw new Error(CATEGORY_EMPTY_MESSAGE);
      }

      existing.category = trimmed;
      await categoryRepository.update(existing);

      return existing;
    },

    async remove(id) {
      // Validasi dulu bahwa category ada.
      await categoryRepository.findById(id);
      await categoryRepository.remove(id);
    },
  };
}

export default createCategoryService;
