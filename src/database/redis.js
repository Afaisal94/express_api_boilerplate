import Redis from 'ioredis';
import config from '../config/index.js';
import logger from '../utils/logger.js';

export function createRedisClient(overrides = {}) {
  const client = new Redis({
    host: config.redis.host,
    port: config.redis.port,
    ...(config.redis.password ? { password: config.redis.password } : {}),
    connectTimeout: config.redis.connectTimeoutMs,
    maxRetriesPerRequest: 2,
    enableOfflineQueue: false,
    lazyConnect: true,
    retryStrategy: (times) => Math.min(times * 200, 2_000),
    ...overrides,
  });

  client.on('error', (error) => {
    logger.error({ err: error }, 'Redis client error');
  });

  return client;
}

export async function connectRedis(client) {
  if (client.status === 'ready') return client;
  if (client.status === 'wait') {
    await client.connect();
  }
  return client;
}

/**
 * Ping Redis dengan timeout eksplisit.
 */
export async function pingRedis(client, timeoutMs = config.redis.connectTimeoutMs) {
  if (!client) return false;

  let timer;
  try {
    const timeout = new Promise((_, reject) => {
      timer = setTimeout(() => reject(new Error('redis ping timeout')), timeoutMs);
    });
    const reply = await Promise.race([client.ping(), timeout]);
    return String(reply).toUpperCase() === 'PONG';
  } finally {
    if (timer) clearTimeout(timer);
  }
}

export default createRedisClient;
