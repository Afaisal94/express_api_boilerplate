import express from 'express';
import swaggerUi from 'swagger-ui-express';
import config from './config/index.js';
import { createCategoryRepository } from './repositories/categoryRepository.js';
import { createOtpRepository } from './repositories/otpRepository.js';
import { createPostRepository } from './repositories/postRepository.js';
import { createRefreshTokenRepository } from './repositories/refreshTokenRepository.js';
import { createRoleRepository } from './repositories/roleRepository.js';
import { createUserRepository } from './repositories/userRepository.js';
import { createAuthService } from './services/authService.js';
import { createCategoryService } from './services/categoryService.js';
import { createPostService } from './services/postService.js';
import { createMailer } from './mailer/index.js';
import { createRouter } from './routes/index.js';
import { errorHandler, notFoundHandler } from './middlewares/errorHandler.js';
import { requireJson } from './middlewares/validate.js';
import { createRequestLogger } from './middlewares/requestLogger.js';
import { createSecurityHeaders } from './middlewares/security.js';
import { spec } from './swagger/spec.js';
import logger from './utils/logger.js';

const BODY_LIMIT = '1mb';

/**
 * Susun dependency (repository â†’ service) lalu aplikasi Express.
 * Urutan middleware mengikuti PRD Â§13.1:
 * security headers â†’ request logger â†’ body parser â†’ route â†’ 404 â†’ error handler.
 */
export function createApp({ pool, redisClient, mailer = createMailer(), cfg = config, requestLogger = true } = {}) {
  const userRepository = createUserRepository(pool);
  const roleRepository = createRoleRepository(pool);
  const otpRepository = createOtpRepository(pool);
  const refreshTokenRepository = createRefreshTokenRepository(pool);
  const categoryRepository = createCategoryRepository(pool);
  const postRepository = createPostRepository(pool);

  const authService = createAuthService({
    userRepository,
    roleRepository,
    otpRepository,
    refreshTokenRepository,
    mailer,
    cfg,
  });
  const categoryService = createCategoryService({ categoryRepository });
  const postService = createPostService({ postRepository, categoryRepository });

  const app = express();

  app.disable('x-powered-by');
  app.set('trust proxy', true);

  app.use(createSecurityHeaders());

  if (requestLogger) {
    app.use(createRequestLogger());
  }

  app.use(express.json({ limit: BODY_LIMIT }));
  app.use(express.urlencoded({ extended: true, limit: BODY_LIMIT }));
  app.use('/api', requireJson());

  // Swagger UI â€” spesifikasinya sama dengan docs/swagger.json.
  const swaggerOptions = {
    swaggerOptions: { persistAuthorization: true },
    customSiteTitle: 'Express Js REST API',
  };
  app.get('/swagger/swagger.json', (req, res) => res.status(200).json(spec));
  app.use('/swagger', swaggerUi.serve, swaggerUi.setup(spec, swaggerOptions));
  app.get('/swagger/', (req, res) => res.redirect(301, '/swagger/index.html'));

  app.use(
    createRouter({
      authService,
      categoryService,
      postService,
      pool,
      redisClient,
      jwtSecret: cfg.jwt.secret,
    }),
  );

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

/**
 * Nyalakan server HTTP beserta gracefull shutdown.
 */
export function startServer({ app, cfg = config, pool, redisClient, closeDependencies } = {}) {
  const server = app.listen(cfg.appPort, () => {
    logger.info({ port: cfg.appPort, env: cfg.appEnv }, `server berjalan di port ${cfg.appPort}`);
  });

  server.requestTimeout = 30_000;
  server.headersTimeout = 30_000;
  server.keepAliveTimeout = 65_000;

  let shuttingDown = false;

  async function shutdown(signal) {
    if (shuttingDown) return;
    shuttingDown = true;

    logger.info({ signal }, 'menerima sinyal, memulai graceful shutdown');

    const forceExit = setTimeout(() => {
      logger.error({ signal }, 'graceful shutdown melewati batas 30 detik, keluar paksa');
      process.exit(1);
    }, 30_000);
    forceExit.unref?.();

    server.close(async (error) => {
      if (error) {
        logger.error({ err: error }, 'gagal menutup server');
      }

      try {
        if (typeof closeDependencies === 'function') {
          await closeDependencies();
        } else {
          if (redisClient) await redisClient.quit().catch(() => {});
          if (pool) await pool.end().catch(() => {});
        }
      } catch (closeError) {
        logger.error({ err: closeError }, 'gagal menutup dependency');
      }

      clearTimeout(forceExit);
      logger.info('server exited');
      process.exit(0);
    });
  }

  const handlers = ['SIGINT', 'SIGTERM'].map((signal) => {
    const handler = () => shutdown(signal);
    process.on(signal, handler);
    return [signal, handler];
  });

  server.on('close', () => {
    for (const [signal, handler] of handlers) process.removeListener(signal, handler);
  });

  return { server, shutdown };
}

export default createApp;
