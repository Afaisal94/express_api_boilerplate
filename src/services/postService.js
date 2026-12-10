import { createPost } from '../models/post.js';

export const POST_EMPTY_MESSAGE = 'title and content must not be empty';
export const POST_CATEGORY_EMPTY_MESSAGE = 'category_id must not be empty';

/**
 * PostService — business logic post.
 * Hanya bergantung pada model dan repository.
 */
export function createPostService({ postRepository, categoryRepository }) {
  async function validatePayload(title, content, categoryId) {
    const trimmedTitle = String(title ?? '').trim();
    const trimmedContent = String(content ?? '').trim();

    if (trimmedTitle === '' || trimmedContent === '') {
      throw new Error(POST_EMPTY_MESSAGE);
    }

    if (!categoryId) {
      throw new Error(POST_CATEGORY_EMPTY_MESSAGE);
    }

    // Validasi relasi: pastikan category tujuan ada (termasuk belum soft-deleted).
    const category = await categoryRepository.findById(categoryId);

    return { title: trimmedTitle, content: trimmedContent, categoryId, category };
  }

  return {
    findAll() {
      return postRepository.findAll();
    },

    findById(id) {
      return postRepository.findById(id);
    },

    async create(title, content, categoryId) {
      const payload = await validatePayload(title, content, categoryId);

      const post = createPost({
        title: payload.title,
        content: payload.content,
        categoryId: payload.categoryId,
        category: payload.category,
      });

      const created = await postRepository.create(post);

      return { ...created, category: payload.category };
    },

    async update(id, title, content, categoryId) {
      const existing = await postRepository.findById(id);
      const payload = await validatePayload(title, content, categoryId);

      existing.title = payload.title;
      existing.content = payload.content;
      existing.categoryId = payload.categoryId;

      await postRepository.update(existing);

      return { ...existing, category: payload.category };
    },

    async remove(id) {
      // Validasi dulu bahwa post ada.
      await postRepository.findById(id);
      await postRepository.remove(id);
    },
  };
}

export default createPostService;
