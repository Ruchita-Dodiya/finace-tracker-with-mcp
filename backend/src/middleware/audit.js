const pool = require('../db/pool');

async function auditLog(userId, action, resourceType, resourceId, req) {
  try {
    await pool.query(
      `INSERT INTO audit_logs (user_id, action, resource_type, resource_id, ip_address, user_agent)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [userId, action, resourceType, resourceId, req.ip, req.get('user-agent')]
    );
  } catch (error) {
    console.error('Audit log failed:', error.message);
  }
}

module.exports = { auditLog };
