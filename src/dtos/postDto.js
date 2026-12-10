import { z } from 'zod';
import { goString, goUint } from '../utils/validator.js';
import { postToResponse } from '../models/post.js';

const POST_RULES = {
  title: { required: true, min: 3, max: 255 },
  content: { required: true, min: 3 },
};

export const createPostSchema = z.object({
  title: goString('Title', POST_RULES.title),
  content: goString('Content', POST_RULES.content),
  category_id: goUint('CategoryID', { required: true, gt: 0 }),
});

export const updatePostSchema = createPostSchema;

/**
 * PostResponse {id, title, content, category_id, category, created_at, updated_at}
 */
export function postResponse(post) {
  return postToResponse(post);
}

export function postResponseList(posts) {
  return posts.map(postToResponse);
}

export default {
  createPostSchema,
  updatePostSchema,
  postResponse,
  postResponseList,
};
