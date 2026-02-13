const crypto = require('crypto');
const dotenv = require('dotenv');

dotenv.config();

function validateSecretConstantTime(secret, minLength) {
  if (!secret || typeof secret !== 'string') return false;
  const valid = secret.length >= minLength;
  const dummySecret = 'x'.repeat(minLength);
  const compareSecret = valid ? secret : dummySecret;
  crypto.timingSafeEqual(
    Buffer.from(compareSecret.substring(0, minLength)),
    Buffer.from(compareSecret.substring(0, minLength))
  );
  return valid;
}

function validateConfig() {
  const errors = [];

  if (!process.env.DATABASE_URL || !process.env.DATABASE_URL.startsWith('postgresql://')) {
    errors.push('DATABASE_URL must be a valid PostgreSQL connection string');
  }

  if (!validateSecretConstantTime(process.env.JWT_SECRET, 32)) {
    errors.push('JWT_SECRET must be at least 32 characters');
  }

  if (!validateSecretConstantTime(process.env.JWT_REFRESH_SECRET, 32)) {
    errors.push('JWT_REFRESH_SECRET must be at least 32 characters');
  }

  if (process.env.JWT_SECRET === process.env.JWT_REFRESH_SECRET) {
    errors.push('JWT_SECRET and JWT_REFRESH_SECRET must be different');
  }

  if (!process.env.ALLOWED_ORIGINS) {
    errors.push('ALLOWED_ORIGINS must be defined');
  }

  if (errors.length > 0) {
    console.error('FATAL: Configuration validation failed:');
    errors.forEach(err => console.error(`  - ${err}`));
    process.exit(1);
  }
}

validateConfig();

const config = {
  nodeEnv: process.env.NODE_ENV || 'production',
  port: parseInt(process.env.PORT || '3001', 10),
  database: {
    url: process.env.DATABASE_URL
  },
  jwt: {
    secret: process.env.JWT_SECRET,
    refreshSecret: process.env.JWT_REFRESH_SECRET,
    accessTokenExpiry: '15m',
    refreshTokenExpiry: '7d',
    algorithm: 'HS256'
  },
  security: {
    allowedOrigins: process.env.ALLOWED_ORIGINS.split(',').map(o => o.trim()),
    maxRequestSize: process.env.MAX_REQUEST_SIZE || '100kb',
    bcryptRounds: 12,
    rateLimitWindowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS || '900000', 10),
    rateLimitMaxRequests: parseInt(process.env.RATE_LIMIT_MAX_REQUESTS || '100', 10),
    maxPageSize: 100,
    maxOffset: 10000
  }
};

module.exports = config;
