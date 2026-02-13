const config = require('../config');

class RateLimiter {
  constructor() {
    this.clients = new Map();
    this.cleanupInterval = setInterval(() => this.cleanup(), 60000);
  }

  cleanup() {
    const now = Date.now();
    for (const [key, data] of this.clients.entries()) {
      if (now - data.windowStart > config.security.rateLimitWindowMs) {
        this.clients.delete(key);
      }
    }
  }

  check(identifier) {
    const now = Date.now();
    const clientData = this.clients.get(identifier);

    if (!clientData) {
      this.clients.set(identifier, {
        count: 1,
        windowStart: now
      });
      return { allowed: true, remaining: config.security.rateLimitMaxRequests - 1 };
    }

    if (now - clientData.windowStart > config.security.rateLimitWindowMs) {
      this.clients.set(identifier, {
        count: 1,
        windowStart: now
      });
      return { allowed: true, remaining: config.security.rateLimitMaxRequests - 1 };
    }

    clientData.count++;
    const remaining = config.security.rateLimitMaxRequests - clientData.count;

    if (clientData.count > config.security.rateLimitMaxRequests) {
      return { allowed: false, remaining: 0 };
    }

    return { allowed: true, remaining: Math.max(0, remaining) };
  }

  destroy() {
    clearInterval(this.cleanupInterval);
    this.clients.clear();
  }
}

const limiter = new RateLimiter();

function rateLimitMiddleware(req, res, next) {
  const identifier = req.user?.id || req.ip;
  const result = limiter.check(identifier);

  res.setHeader('X-RateLimit-Limit', config.security.rateLimitMaxRequests);
  res.setHeader('X-RateLimit-Remaining', result.remaining);

  if (!result.allowed) {
    return res.status(429).json({ error: 'Too many requests' });
  }

  next();
}

module.exports = { rateLimitMiddleware, limiter };
