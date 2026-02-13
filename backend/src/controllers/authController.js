const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const pool = require('../db/pool');
const config = require('../config');
const { auditLog } = require('../middleware/audit');

function generateAccessToken(userId, email) {
  return jwt.sign(
    { userId, email },
    config.jwt.secret,
    { algorithm: config.jwt.algorithm, expiresIn: config.jwt.accessTokenExpiry }
  );
}

function generateRefreshToken(userId, email) {
  return jwt.sign(
    { userId, email, type: 'refresh' },
    config.jwt.refreshSecret,
    { algorithm: config.jwt.algorithm, expiresIn: config.jwt.refreshTokenExpiry }
  );
}

async function register(req, res) {
  const client = await pool.connect();
  try {
    const { email, password, fullName } = req.body;

    await client.query('BEGIN');

    const existingUser = await client.query(
      'SELECT id FROM users WHERE email = $1',
      [email.toLowerCase()]
    );

    if (existingUser.rows.length > 0) {
      await client.query('ROLLBACK');
      return res.status(409).json({ error: 'Email already registered' });
    }

    const passwordHash = await bcrypt.hash(password, config.security.bcryptRounds);

    const result = await client.query(
      `INSERT INTO users (email, password_hash, full_name)
       VALUES ($1, $2, $3)
       RETURNING id, email, full_name, created_at`,
      [email.toLowerCase(), passwordHash, fullName]
    );

    const user = result.rows[0];

    const defaultCategories = [
      { name: 'Salary', type: 'income', color: '#10b981', icon: 'briefcase' },
      { name: 'Freelance', type: 'income', color: '#3b82f6', icon: 'code' },
      { name: 'Groceries', type: 'expense', color: '#ef4444', icon: 'shopping-cart' },
      { name: 'Transportation', type: 'expense', color: '#f59e0b', icon: 'car' },
      { name: 'Entertainment', type: 'expense', color: '#8b5cf6', icon: 'film' },
      { name: 'Utilities', type: 'expense', color: '#6366f1', icon: 'zap' },
      { name: 'Healthcare', type: 'expense', color: '#ec4899', icon: 'heart' },
      { name: 'Dining', type: 'expense', color: '#f97316', icon: 'coffee' }
    ];

    for (const category of defaultCategories) {
      await client.query(
        `INSERT INTO categories (user_id, name, type, color, icon)
         VALUES ($1, $2, $3, $4, $5)`,
        [user.id, category.name, category.type, category.color, category.icon]
      );
    }

    await client.query('COMMIT');

    await auditLog(user.id, 'USER_REGISTERED', 'user', user.id, req);

    const accessToken = generateAccessToken(user.id, user.email);
    const refreshToken = generateRefreshToken(user.id, user.email);

    const refreshTokenHash = crypto.createHash('sha256').update(refreshToken).digest('hex');
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

    await pool.query(
      `INSERT INTO refresh_tokens (user_id, token_hash, expires_at)
       VALUES ($1, $2, $3)`,
      [user.id, refreshTokenHash, expiresAt]
    );

    res.status(201).json({
      user: {
        id: user.id,
        email: user.email,
        fullName: user.full_name,
        createdAt: user.created_at
      },
      accessToken,
      refreshToken
    });
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Registration error:', error);
    res.status(500).json({ error: 'Registration failed' });
  } finally {
    client.release();
  }
}

async function login(req, res) {
  try {
    const { email, password } = req.body;

    const result = await pool.query(
      'SELECT id, email, password_hash, full_name, is_active FROM users WHERE email = $1',
      [email.toLowerCase()]
    );

    if (result.rows.length === 0) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    const user = result.rows[0];

    if (!user.is_active) {
      return res.status(403).json({ error: 'Account is inactive' });
    }

    const validPassword = await bcrypt.compare(password, user.password_hash);

    if (!validPassword) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    await pool.query(
      'UPDATE users SET last_login = CURRENT_TIMESTAMP WHERE id = $1',
      [user.id]
    );

    await auditLog(user.id, 'USER_LOGIN', 'user', user.id, req);

    const accessToken = generateAccessToken(user.id, user.email);
    const refreshToken = generateRefreshToken(user.id, user.email);

    const refreshTokenHash = crypto.createHash('sha256').update(refreshToken).digest('hex');
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

    await pool.query(
      `INSERT INTO refresh_tokens (user_id, token_hash, expires_at)
       VALUES ($1, $2, $3)`,
      [user.id, refreshTokenHash, expiresAt]
    );

    res.json({
      user: {
        id: user.id,
        email: user.email,
        fullName: user.full_name
      },
      accessToken,
      refreshToken
    });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ error: 'Login failed' });
  }
}

async function refresh(req, res) {
  try {
    const { refreshToken } = req.body;

    if (!refreshToken) {
      return res.status(400).json({ error: 'Refresh token required' });
    }

    let decoded;
    try {
      decoded = jwt.verify(refreshToken, config.jwt.refreshSecret, {
        algorithms: [config.jwt.algorithm],
        clockTolerance: 5
      });
    } catch (error) {
      return res.status(401).json({ error: 'Invalid refresh token' });
    }

    if (decoded.type !== 'refresh' || !decoded.exp || !decoded.iat) {
      return res.status(401).json({ error: 'Invalid refresh token' });
    }

    const refreshTokenHash = crypto.createHash('sha256').update(refreshToken).digest('hex');

    const result = await pool.query(
      `SELECT id FROM refresh_tokens
       WHERE user_id = $1 AND token_hash = $2 AND expires_at > CURRENT_TIMESTAMP AND revoked = FALSE`,
      [decoded.userId, refreshTokenHash]
    );

    if (result.rows.length === 0) {
      return res.status(401).json({ error: 'Invalid refresh token' });
    }

    await pool.query(
      'UPDATE refresh_tokens SET revoked = TRUE WHERE token_hash = $1',
      [refreshTokenHash]
    );

    const accessToken = generateAccessToken(decoded.userId, decoded.email);
    const newRefreshToken = generateRefreshToken(decoded.userId, decoded.email);

    const newRefreshTokenHash = crypto.createHash('sha256').update(newRefreshToken).digest('hex');
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

    await pool.query(
      `INSERT INTO refresh_tokens (user_id, token_hash, expires_at)
       VALUES ($1, $2, $3)`,
      [decoded.userId, newRefreshTokenHash, expiresAt]
    );

    res.json({
      accessToken,
      refreshToken: newRefreshToken
    });
  } catch (error) {
    console.error('Token refresh error:', error);
    res.status(500).json({ error: 'Token refresh failed' });
  }
}

async function logout(req, res) {
  try {
    const { refreshToken } = req.body;

    if (refreshToken) {
      const refreshTokenHash = crypto.createHash('sha256').update(refreshToken).digest('hex');
      await pool.query(
        'UPDATE refresh_tokens SET revoked = TRUE WHERE token_hash = $1',
        [refreshTokenHash]
      );
    }

    await auditLog(req.user.id, 'USER_LOGOUT', 'user', req.user.id, req);

    res.json({ message: 'Logged out successfully' });
  } catch (error) {
    console.error('Logout error:', error);
    res.status(500).json({ error: 'Logout failed' });
  }
}

module.exports = { register, login, refresh, logout };
