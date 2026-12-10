import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import {
  formatZodError,
  goString,
  goUint,
  messageForTag,
  parsePositiveInt,
  parseWithSchema,
} from '../../src/utils/validator.js';
import { registerSchema } from '../../src/dtos/authDto.js';
import { createPostSchema } from '../../src/dtos/postDto.js';
import { createCategorySchema } from '../../src/dtos/categoryDto.js';

describe('messageForTag', () => {
  it.each([
    ['required', '', 'This field is required'],
    ['email', '', 'Must be a valid email address'],
    ['min', '8', 'Should be at least 8 characters'],
    ['max', '255', 'Should be at most 255 characters'],
    ['oneof', 'a b', 'Must be one of: a b'],
    ['eqfield', 'Password', 'Must match Password field'],
    ['len', '6', "Validation failed on 'len'"],
    ['gt', '0', "Validation failed on 'gt'"],
  ])('tag %s -> %s', (tag, param, expected) => {
    expect(messageForTag(tag, param)).toBe(expected);
  });
});

describe('goString', () => {
  const parse = (rules, value) => goString('Field', rules).safeParse(value);

  it('menolak nilai kosong saat required', () => {
    const result = parse({ required: true }, '');
    expect(result.success).toBe(false);
    expect(formatZodError(result.error)).toEqual([{ field: 'Field', message: 'This field is required' }]);
  });

  it('menganggap undefined/null sebagai string kosong', () => {
    expect(parse({ required: true }, undefined).success).toBe(false);
    expect(parse({ required: true }, null).success).toBe(false);
    expect(parse({}, undefined).success).toBe(true);
  });

  it('memvalidasi email sebelum panjang', () => {
    const result = parse({ required: true, email: true, max: 255 }, 'bukan-email');
    expect(formatZodError(result.error)[0].message).toBe('Must be a valid email address');
  });

  it('memeriksa min lalu max', () => {
    expect(formatZodError(parse({ min: 3 }, 'ab').error)[0].message).toBe('Should be at least 3 characters');
    expect(formatZodError(parse({ max: 3 }, 'abcd').error)[0].message).toBe('Should be at most 3 characters');
  });

  it('menghitung panjang string sebagai jumlah code point seperti Go', () => {
    expect(parse({ min: 2 }, '😀').success).toBe(false);
    expect(parse({ min: 2 }, '😀😀').success).toBe(true);
  });

  it('memakai pesan default untuk len', () => {
    const result = parse({ len: 6 }, '123');
    expect(formatZodError(result.error)[0].message).toBe("Validation failed on 'len'");
  });
});

describe('goUint', () => {
  it('menolak 0 saat required', () => {
    const result = goUint('CategoryID', { required: true, gt: 0 }).safeParse(0);
    expect(formatZodError(result.error)).toEqual([{ field: 'CategoryID', message: 'This field is required' }]);
  });

  it('menandai nilai negatif dan pecahan sebagai body bertipe salah', () => {
    for (const categoryId of [-1, 1.5, Number.MAX_SAFE_INTEGER + 1]) {
      const result = parseWithSchema(createPostSchema, {
        title: 'abc',
        content: 'abc',
        category_id: categoryId,
      });

      expect(result.ok).toBe(false);
      expect(result.typeError).toBe(true);
    }
  });

  it('menerima bilangan positif', () => {
    expect(goUint('CategoryID', { required: true, gt: 0 }).safeParse(3).success).toBe(true);
  });
});

describe('parseWithSchema', () => {
  it('mengembalikan data bersih saat valid', () => {
    const result = parseWithSchema(z.object({ a: z.string() }), { a: 'x' });
    expect(result).toEqual({ ok: true, data: { a: 'x' } });
  });

  it('menandai kegagalan tipe sebagai typeError', () => {
    const result = parseWithSchema(z.object({ a: z.string() }), 'bukan object');
    expect(result.ok).toBe(false);
    expect(result.typeError).toBe(true);
  });

  it('mengembalikan daftar errors bernama field Go', () => {
    const result = parseWithSchema(registerSchema, {
      name: 'a',
      email: 'salah',
      phone: '123',
      password: 'rahasia123',
      confirm_password: 'beda12345',
    });

    expect(result.ok).toBe(false);
    expect(result.typeError).toBe(false);
    expect(result.errors).toEqual(
      expect.arrayContaining([
        { field: 'Name', message: 'Should be at least 2 characters' },
        { field: 'Email', message: 'Must be a valid email address' },
        { field: 'Phone', message: 'Should be at least 10 characters' },
        { field: 'ConfirmPassword', message: 'Must match Password field' },
      ]),
    );
  });

  it('melaporkan confirm password tidak cocok walau kosong', () => {
    const result = parseWithSchema(registerSchema, {
      name: 'Budi',
      email: 'budi@example.com',
      phone: '081234567890',
      password: 'rahasia123',
      confirm_password: '',
    });

    expect(result.errors).toEqual(
      expect.arrayContaining([{ field: 'ConfirmPassword', message: 'This field is required' }]),
    );
  });

  it('menolak category_id 0 pada post', () => {
    const result = parseWithSchema(createPostSchema, { title: 'abc', content: 'abc', category_id: 0 });
    expect(result.errors).toEqual([{ field: 'CategoryID', message: 'This field is required' }]);
  });

  it('menolak category terlalu pendek', () => {
    const result = parseWithSchema(createCategorySchema, { category: 'a' });
    expect(result.errors).toEqual([{ field: 'Category', message: 'Should be at least 2 characters' }]);
  });
});

describe('parsePositiveInt', () => {
  it.each([
    ['1', 1],
    ['42', 42],
    ['0', null],
    ['-1', null],
    ['abc', null],
    ['1.5', null],
    ['', null],
  ])('%s -> %s', (raw, expected) => {
    expect(parsePositiveInt(raw)).toBe(expected);
  });

  it('menolak nilai undefined', () => {
    expect(parsePositiveInt(undefined)).toBeNull();
  });
});
