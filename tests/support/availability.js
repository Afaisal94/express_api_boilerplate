import net from 'node:net';
import config from '../../src/config/index.js';

/**
 * Cek apakah sebuah host:port menerima koneksi TCP.
 * Dipakai untuk melewati (skip) integration test ketika PostgreSQL/Redis
 * tidak tersedia, misalnya di lingkungan CI tanpa service container.
 */
export function isPortOpen({ host, port }, timeoutMs = 750) {
  return new Promise((resolve) => {
    const socket = new net.Socket();
    let settled = false;

    const finish = (open) => {
      if (settled) return;
      settled = true;
      socket.destroy();
      resolve(open);
    };

    socket.setTimeout(timeoutMs);
    socket.once('connect', () => finish(true));
    socket.once('timeout', () => finish(false));
    socket.once('error', () => finish(false));
    socket.connect(port, host);
  });
}

export function databaseTarget() {
  return { host: config.db.host, port: config.db.port };
}

export function redisTarget() {
  return { host: config.redis.host, port: config.redis.port };
}

export async function hasPostgres() {
  return isPortOpen(databaseTarget());
}

export async function hasRedis() {
  return isPortOpen(redisTarget());
}
