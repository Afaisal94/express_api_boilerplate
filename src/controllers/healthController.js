import { pingPool } from '../database/postgres.js';
import { pingRedis } from '../database/redis.js';
import logger from '../utils/logger.js';
import { ServiceUnavailable, Success } from '../utils/response.js';

const PROBE_TIMEOUT_MS = 2_000;

/**
 * HealthController — probe DB & Redis untuk Docker HEALTHCHECK dan load balancer.
 * Kedua probe dibatasi total 2 detik (padanan context.WithTimeout pada acuan).
 */
export function createHealthController({ pool, redisClient, probeTimeoutMs = PROBE_TIMEOUT_MS } = {}) {
  return {
    async health(req, res) {
      const result = { status: 'ok', database: 'ok', redis: 'ok' };
      let healthy = true;

      const deadline = Date.now() + probeTimeoutMs;
      const remaining = () => Math.max(deadline - Date.now(), 1);

      try {
        await pingPool(pool, remaining());
      } catch (error) {
        logger.error({ err: error }, 'health: database ping failed');
        result.database = 'down';
        healthy = false;
      }

      try {
        const ok = await pingRedis(redisClient, remaining());
        if (!ok) throw new Error('redis ping failed');
      } catch (error) {
        logger.error({ err: error }, 'health: redis ping failed');
        result.redis = 'down';
        healthy = false;
      }

      if (!healthy) {
        result.status = 'degraded';
        ServiceUnavailable(res, 'Service unhealthy', result);
        return;
      }

      Success(res, 'Service healthy', result);
    },
  };
}

export default createHealthController;
