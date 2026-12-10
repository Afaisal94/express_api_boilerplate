import { categoryResponse, categoryResponseList } from '../dtos/categoryDto.js';
import { ErrorCodes, hasCode } from '../models/errors.js';
import { validatedBody } from '../middlewares/validate.js';
import logger from '../utils/logger.js';
import { Created, InternalSafe, NotFound, OKWithoutData, Success } from '../utils/response.js';
import { parsePositiveInt } from '../utils/validator.js';

const MESSAGES = Object.freeze({
  list: 'Lists Data Categories',
  created: 'Category Created Successfully',
  updated: 'Category Updated Successfully',
  deleted: 'Category Deleted Successfully',
  recordNotFound: 'Record not found!',
  fetchFailed: 'Failed to fetch categories',
  createFailed: 'Failed to create category',
  detailFailed: 'Failed to fetch category',
  updateFailed: 'Failed to update category',
  deleteFailed: 'Failed to delete category',
});

/**
 * CategoryController — ID tidak valid diperlakukan sebagai tidak ditemukan (404).
 */
export function createCategoryController({ categoryService }) {
  return {
    async findCategories(req, res) {
      try {
        const categories = await categoryService.findAll();
        Success(res, MESSAGES.list, categoryResponseList(categories));
      } catch (error) {
        logger.error({ err: error }, 'FindCategories failed');
        InternalSafe(res, MESSAGES.fetchFailed);
      }
    },

    async storeCategory(req, res) {
      const body = validatedBody(req);

      try {
        const category = await categoryService.create(body.category);
        Created(res, MESSAGES.created, categoryResponse(category));
      } catch (error) {
        logger.error({ err: error }, 'StoreCategory failed');
        InternalSafe(res, MESSAGES.createFailed);
      }
    },

    async findCategoryById(req, res) {
      const id = parsePositiveInt(req.params.id);
      if (id === null) {
        NotFound(res, MESSAGES.recordNotFound);
        return;
      }

      try {
        const category = await categoryService.findById(id);
        Success(res, `Detail Data Category By ID : ${req.params.id}`, categoryResponse(category));
      } catch (error) {
        if (hasCode(error, ErrorCodes.CategoryNotFound)) {
          NotFound(res, MESSAGES.recordNotFound);
          return;
        }
        logger.error({ err: error }, 'FindCategoryById failed');
        InternalSafe(res, MESSAGES.detailFailed);
      }
    },

    async updateCategory(req, res) {
      const id = parsePositiveInt(req.params.id);
      if (id === null) {
        NotFound(res, MESSAGES.recordNotFound);
        return;
      }

      const body = validatedBody(req);

      try {
        const category = await categoryService.update(id, body.category);
        Success(res, MESSAGES.updated, categoryResponse(category));
      } catch (error) {
        if (hasCode(error, ErrorCodes.CategoryNotFound)) {
          NotFound(res, MESSAGES.recordNotFound);
          return;
        }
        logger.error({ err: error }, 'UpdateCategory failed');
        InternalSafe(res, MESSAGES.updateFailed);
      }
    },

    async deleteCategory(req, res) {
      const id = parsePositiveInt(req.params.id);
      if (id === null) {
        NotFound(res, MESSAGES.recordNotFound);
        return;
      }

      try {
        await categoryService.remove(id);
        OKWithoutData(res, MESSAGES.deleted);
      } catch (error) {
        if (hasCode(error, ErrorCodes.CategoryNotFound)) {
          NotFound(res, MESSAGES.recordNotFound);
          return;
        }
        logger.error({ err: error }, 'DeleteCategory failed');
        InternalSafe(res, MESSAGES.deleteFailed);
      }
    },
  };
}

export { MESSAGES as CATEGORY_MESSAGES };

export default createCategoryController;
