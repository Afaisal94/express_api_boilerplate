import express from 'express';
import { createAuthController } from '../controllers/authController.js';
import { createCategoryController } from '../controllers/categoryController.js';
import { createHealthController } from '../controllers/healthController.js';
import { createPostController } from '../controllers/postController.js';
import {
  forgotPasswordSchema,
  loginSchema,
  logoutSchema,
  refreshSchema,
  registerSchema,
  resendOtpSchema,
  resetPasswordSchema,
  verifyEmailSchema,
} from '../dtos/authDto.js';
import { createCategorySchema, updateCategorySchema } from '../dtos/categoryDto.js';
import { createPostSchema, updatePostSchema } from '../dtos/postDto.js';
import { createAuthMiddleware } from '../middlewares/auth.js';
import { createRateLimiter } from '../middlewares/rateLimit.js';
import { validateBody } from '../middlewares/validate.js';

/**
 * Registrasi seluruh route API, middleware grup, dan controller.
 * Semua dependency sudah di-wire di app.js/server.js.
 */
export function createRouter({ authService, categoryService, postService, pool, redisClient, jwtSecret }) {
  const router = express.Router();

  const authController = createAuthController({ authService });
  const categoryController = createCategoryController({ categoryService });
  const postController = createPostController({ postService });
  const healthController = createHealthController({ pool, redisClient });

  const authenticate = createAuthMiddleware({ secret: jwtSecret });
  const authRateLimit = createRateLimiter();

  // GET / — tanpa envelope (AC-30).
  router.get('/', (req, res) => {
    res.status(200).json({ message: 'Hello World!' });
  });

  // Health check — tanpa auth agar bisa diakses orchestrator.
  router.get('/health', healthController.health);

  const api = express.Router();

  // Auth — rate limit dipasang sebelum handler.
  api.use('/auth', authRateLimit);

  api.post('/auth/register', validateBody(registerSchema), authController.register);
  api.post('/auth/verify-email', validateBody(verifyEmailSchema), authController.verifyEmail);
  api.post('/auth/resend-otp', validateBody(resendOtpSchema), authController.resendOtp);
  api.post('/auth/login', validateBody(loginSchema), authController.login);
  api.post('/auth/refresh', validateBody(refreshSchema), authController.refresh);
  api.post('/auth/logout', validateBody(logoutSchema), authController.logout);
  api.post('/auth/forgot-password', validateBody(forgotPasswordSchema), authController.forgotPassword);
  api.post('/auth/reset-password', validateBody(resetPasswordSchema), authController.resetPassword);

  // Posts — wajib bearer token.
  api.get('/posts', authenticate, postController.findPosts);
  api.post('/posts', authenticate, validateBody(createPostSchema), postController.storePost);
  api.get('/posts/:id', authenticate, postController.findPostById);
  api.put('/posts/:id', authenticate, validateBody(updatePostSchema), postController.updatePost);
  api.delete('/posts/:id', authenticate, postController.deletePost);

  // Categories — wajib bearer token.
  api.get('/categories', authenticate, categoryController.findCategories);
  api.post('/categories', authenticate, validateBody(createCategorySchema), categoryController.storeCategory);
  api.get('/categories/:id', authenticate, categoryController.findCategoryById);
  api.put('/categories/:id', authenticate, validateBody(updateCategorySchema), categoryController.updateCategory);
  api.delete('/categories/:id', authenticate, categoryController.deleteCategory);

  router.use('/api', api);

  return router;
}

export default createRouter;
