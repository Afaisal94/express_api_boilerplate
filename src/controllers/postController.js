import { postResponse, postResponseList } from '../dtos/postDto.js';
import { ErrorCodes, hasCode } from '../models/errors.js';
import { validatedBody } from '../middlewares/validate.js';
import logger from '../utils/logger.js';
import { Created, InternalSafe, NotFound, OKWithoutData, Success } from '../utils/response.js';
import { parsePositiveInt } from '../utils/validator.js';

const MESSAGES = Object.freeze({
  list: 'Lists Data Posts',
  created: 'Post Created Successfully',
  updated: 'Post Updated Successfully',
  deleted: 'Post Deleted Successfully',
  recordNotFound: 'Record not found!',
  categoryNotFound: 'Category not found!',
  fetchFailed: 'Failed to fetch posts',
  createFailed: 'Failed to create post',
  detailFailed: 'Failed to fetch post',
  updateFailed: 'Failed to update post',
  deleteFailed: 'Failed to delete post',
});

/**
 * PostController — ID tidak valid diperlakukan sebagai tidak ditemukan (404).
 */
export function createPostController({ postService }) {
  return {
    async findPosts(req, res) {
      try {
        const posts = await postService.findAll();
        Success(res, MESSAGES.list, postResponseList(posts));
      } catch (error) {
        logger.error({ err: error }, 'FindPosts failed');
        InternalSafe(res, MESSAGES.fetchFailed);
      }
    },

    async storePost(req, res) {
      const body = validatedBody(req);

      try {
        const post = await postService.create(body.title, body.content, body.category_id);
        Created(res, MESSAGES.created, postResponse(post));
      } catch (error) {
        if (hasCode(error, ErrorCodes.CategoryNotFound)) {
          NotFound(res, MESSAGES.categoryNotFound);
          return;
        }
        logger.error({ err: error }, 'StorePost failed');
        InternalSafe(res, MESSAGES.createFailed);
      }
    },

    async findPostById(req, res) {
      const id = parsePositiveInt(req.params.id);
      if (id === null) {
        NotFound(res, MESSAGES.recordNotFound);
        return;
      }

      try {
        const post = await postService.findById(id);
        Success(res, `Detail Data Post By ID : ${req.params.id}`, postResponse(post));
      } catch (error) {
        if (hasCode(error, ErrorCodes.PostNotFound)) {
          NotFound(res, MESSAGES.recordNotFound);
          return;
        }
        logger.error({ err: error }, 'FindPostById failed');
        InternalSafe(res, MESSAGES.detailFailed);
      }
    },

    async updatePost(req, res) {
      const id = parsePositiveInt(req.params.id);
      if (id === null) {
        NotFound(res, MESSAGES.recordNotFound);
        return;
      }

      const body = validatedBody(req);

      try {
        const post = await postService.update(id, body.title, body.content, body.category_id);
        Success(res, MESSAGES.updated, postResponse(post));
      } catch (error) {
        if (hasCode(error, ErrorCodes.PostNotFound)) {
          NotFound(res, MESSAGES.recordNotFound);
          return;
        }
        if (hasCode(error, ErrorCodes.CategoryNotFound)) {
          NotFound(res, MESSAGES.categoryNotFound);
          return;
        }
        logger.error({ err: error }, 'UpdatePost failed');
        InternalSafe(res, MESSAGES.updateFailed);
      }
    },

    async deletePost(req, res) {
      const id = parsePositiveInt(req.params.id);
      if (id === null) {
        NotFound(res, MESSAGES.recordNotFound);
        return;
      }

      try {
        await postService.remove(id);
        OKWithoutData(res, MESSAGES.deleted);
      } catch (error) {
        if (hasCode(error, ErrorCodes.PostNotFound)) {
          NotFound(res, MESSAGES.recordNotFound);
          return;
        }
        logger.error({ err: error }, 'DeletePost failed');
        InternalSafe(res, MESSAGES.deleteFailed);
      }
    },
  };
}

export { MESSAGES as POST_MESSAGES };

export default createPostController;
