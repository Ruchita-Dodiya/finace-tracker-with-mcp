const config = require('../config');

function corsMiddleware(req, res, next) {
  const origin = req.headers.origin;

  if (origin && config.security.allowedOrigins.includes(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Access-Control-Allow-Credentials', 'true');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
    res.setHeader('Access-Control-Max-Age', '86400');
  }

  if (req.method === 'OPTIONS') {
    if (!origin || !config.security.allowedOrigins.includes(origin)) {
      return res.status(403).json({ error: 'Forbidden' });
    }
    return res.status(204).end();
  }

  next();
}

module.exports = { corsMiddleware };
