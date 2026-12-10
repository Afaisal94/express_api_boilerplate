import bcrypt from 'bcryptjs';
import { describe, expect, it } from 'vitest';
import {
  ErrCategoryNotFound,
  ErrUserNotFound,
  ErrorCodes,
} from '../../src/models/errors.js';
import { createPostService, POST_CATEGORY_EMPTY_MESSAGE, POST_EMPTY_MESSAGE } from '../../src/services/postService.js';
import { createCategoryService, CATEGORY_EMPTY_MESSAGE } from '../../src/services/categoryService.js';

function buildPostService({ post = null, category = { id: 1, category: 'Teknologi' } } = {}) {
  const calls = { create: [], update: [], remove: [] };

  const postRepository = {
    async findAll() {
      return post ? [post] : [];
    },
    async findById(id) {
      if (!post || post.id !== id) throw ErrPostNotFoundLike();
      return { ...post };
    },
    async create(entity) {
      calls.create.push(entity);
      return { ...entity, id: 9 };
    },
    async update(entity) {
      calls.update.push(entity);
    },
    async remove(id) {
      calls.remove.push(id);
    },
  };

  const categoryRepository = {
    async findById(id) {
      if (!category || category.id !== id) throw ErrCategoryNotFound;
      return category;
    },
  };

  return { service: createPostService({ postRepository, categoryRepository }), calls };
}

// Helper lokal agar test tidak bergantung pada instance error bersama.
function ErrPostNotFoundLike() {
  const error = new Error('post not found');
  error.code = ErrorCodes.PostNotFound;
  error.name = 'DomainError';
  return error;
}

describe('postService', () => {
  it('menolak title/content kosong', async () => {
    const { service } = buildPostService();
    await expect(service.create('   ', 'abc', 1)).rejects.toThrow(POST_EMPTY_MESSAGE);
  });

  it('menolak category_id kosong', async () => {
    const { service } = buildPostService();
    await expect(service.create('abc', 'abc', 0)).rejects.toThrow(POST_CATEGORY_EMPTY_MESSAGE);
  });

  it('meneruskan ErrCategoryNotFound saat category tidak ada', async () => {
    const { service } = buildPostService({ category: null });
    await expect(service.create('abc', 'abc', 99)).rejects.toBe(ErrCategoryNotFound);
  });

  it('memangkas title/content saat create', async () => {
    const { service, calls } = buildPostService();
    const created = await service.create('  Judul  ', '  Isi post  ', 1);

    expect(created.id).toBe(9);
    expect(calls.create[0]).toMatchObject({ title: 'Judul', content: 'Isi post', categoryId: 1 });
  });

  it('mengembalikan daftar dari repository', async () => {
    const { service } = buildPostService({ post: { id: 1, title: 'a', content: 'b' } });
    await expect(service.findAll()).resolves.toHaveLength(1);
  });

  it('melempar error saat update post tidak ditemukan', async () => {
    const { service } = buildPostService({ post: { id: 1 } });
    await expect(service.update(999, 'abc', 'abc', 1)).rejects.toMatchObject({ code: ErrorCodes.PostNotFound });
  });

  it('melempar error saat delete post tidak ditemukan', async () => {
    const { service } = buildPostService({ post: { id: 1 } });
    await expect(service.remove(999)).rejects.toMatchObject({ code: ErrorCodes.PostNotFound });
  });

  it('menghapus post yang ada', async () => {
    const { service, calls } = buildPostService({ post: { id: 5, title: 'a', content: 'b', categoryId: 1 } });
    await service.remove(5);
    expect(calls.remove).toEqual([5]);
  });
});

describe('categoryService', () => {
  function buildCategoryService({ existing = { id: 1, category: 'Lama' } } = {}) {
    const calls = { create: [], update: [], remove: [] };

    const categoryRepository = {
      async findAll() {
        return existing ? [existing] : [];
      },
      async findById(id) {
        if (!existing || existing.id !== id) throw ErrCategoryNotFound;
        return { ...existing };
      },
      async create(entity) {
        calls.create.push(entity);
        return { ...entity, id: 3 };
      },
      async update(entity) {
        calls.update.push(entity);
      },
      async remove(id) {
        calls.remove.push(id);
      },
    };

    return { service: createCategoryService({ categoryRepository }), calls };
  }

  it('memangkas nama category saat create', async () => {
    const { service, calls } = buildCategoryService();
    const created = await service.create('  Teknologi  ');

    expect(created.id).toBe(3);
    expect(calls.create[0].category).toBe('Teknologi');
  });

  it('menolak nama kosong', async () => {
    const { service } = buildCategoryService();
    await expect(service.create('  ')).rejects.toThrow(CATEGORY_EMPTY_MESSAGE);
  });

  it('melempar error saat update tidak ditemukan', async () => {
    const { service } = buildCategoryService();
    await expect(service.update(99, 'Baru')).rejects.toBe(ErrCategoryNotFound);
  });

  it('melempar error saat delete tidak ditemukan', async () => {
    const { service } = buildCategoryService({ existing: null });
    await expect(service.remove(1)).rejects.toBe(ErrCategoryNotFound);
  });

  it('menghapus category yang ada', async () => {
    const { service, calls } = buildCategoryService();
    await service.remove(1);
    expect(calls.remove).toEqual([1]);
  });
});

describe('bcrypt tidak membocorkan hash', () => {
  it('hash berbeda dari plaintext', async () => {
    const hash = await bcrypt.hash('rahasia123', 10);
    expect(hash).not.toBe('rahasia123');
    await expect(bcrypt.compare('rahasia123', hash)).resolves.toBe(true);
  });
});

describe('ErrUserNotFound dipakai lintas layer', () => {
  it('memiliki kode domain yang stabil', () => {
    expect(ErrUserNotFound.code).toBe('USER_NOT_FOUND');
  });
});
