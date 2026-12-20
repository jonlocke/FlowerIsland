import { isIP } from 'node:net';

function normalizeIp(value) {
  const ip = value?.trim().replace(/^::ffff:/i, '');
  return ip && isIP(ip) ? ip : null;
}

// Trust the address appended by the immediate proxy. Ignore any earlier values.
const trustedProxies = new Set(
  (process.env.GAME_TRUSTED_PROXY_IPS ?? '').split(',').map(normalizeIp).filter(Boolean),
);

export function clientIp(request) {
  const peer = normalizeIp(request.socket.remoteAddress);
  const forwarded = request.headers['x-forwarded-for'];
  if (trustedProxies.has(peer) && typeof forwarded === 'string') {
    return normalizeIp(forwarded.split(',').at(-1)) ?? peer;
  }
  return peer;
}
