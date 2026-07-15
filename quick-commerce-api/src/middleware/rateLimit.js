'use strict';

const config = require('../config');

// Sliding-window rate limiter keyed by API key (falls back to IP for
// unauthenticated routes). In-process; use a Redis-backed limiter when
// horizontally scaled.
function rateLimit({ windowMs, maxRequests } = config.rateLimit) {
  const hits = new Map(); // key -> timestamps[]

  return (req, res, next) => {
    const id = req.headers['x-api-key'] || req.ip;
    const now = Date.now();
    const windowStart = now - windowMs;

    const stamps = (hits.get(id) || []).filter((t) => t > windowStart);
    if (stamps.length >= maxRequests) {
      const retryAfterSec = Math.ceil((stamps[0] + windowMs - now) / 1000);
      res.setHeader('Retry-After', String(retryAfterSec));
      return res.status(429).json({
        error: 'rate_limited',
        message: `Rate limit of ${maxRequests} requests/minute exceeded. Retry after ${retryAfterSec}s.`
      });
    }

    stamps.push(now);
    hits.set(id, stamps);
    res.setHeader('x-ratelimit-limit', String(maxRequests));
    res.setHeader('x-ratelimit-remaining', String(maxRequests - stamps.length));
    next();
  };
}

module.exports = { rateLimit };
