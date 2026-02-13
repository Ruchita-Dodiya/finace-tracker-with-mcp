const pool = require('../db/pool');
const { auditLog } = require('../middleware/audit');

async function createCategory(req, res) {
  const client = await pool.connect();
  try {
    const { name, type, color, icon } = req.body;
    const userId = req.user.id;

    await client.query('BEGIN');

    const existingCategory = await client.query(
      'SELECT id FROM categories WHERE user_id = $1 AND name = $2 AND type = $3',
      [userId, name, type]
    );

    if (existingCategory.rows.length > 0) {
      await client.query('ROLLBACK');
      return res.status(409).json({ error: 'Category already exists' });
    }

    const result = await client.query(
      `INSERT INTO categories (user_id, name, type, color, icon)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING *`,
      [userId, name, type, color, icon]
    );

    await client.query('COMMIT');

    const category = result.rows[0];
    await auditLog(userId, 'CATEGORY_CREATED', 'category', category.id, req);

    res.status(201).json(category);
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Create category error:', error);
    res.status(500).json({ error: 'Failed to create category' });
  } finally {
    client.release();
  }
}

async function getCategories(req, res) {
  try {
    const userId = req.user.id;
    const { type } = req.query;

    let query = 'SELECT * FROM categories WHERE user_id = $1';
    const params = [userId];

    if (type) {
      query += ' AND type = $2';
      params.push(type);
    }

    query += ' ORDER BY name ASC';

    const result = await pool.query(query, params);

    res.json(result.rows);
  } catch (error) {
    console.error('Get categories error:', error);
    res.status(500).json({ error: 'Failed to retrieve categories' });
  }
}

async function updateCategory(req, res) {
  const client = await pool.connect();
  try {
    const { id } = req.params;
    const { name, type, color, icon } = req.body;
    const userId = req.user.id;

    await client.query('BEGIN');

    const existingCategory = await client.query(
      'SELECT id FROM categories WHERE id = $1 AND user_id = $2',
      [id, userId]
    );

    if (existingCategory.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Category not found' });
    }

    const duplicateCheck = await client.query(
      'SELECT id FROM categories WHERE user_id = $1 AND name = $2 AND type = $3 AND id != $4',
      [userId, name, type, id]
    );

    if (duplicateCheck.rows.length > 0) {
      await client.query('ROLLBACK');
      return res.status(409).json({ error: 'Category name already exists' });
    }

    const result = await client.query(
      `UPDATE categories
       SET name = $1, type = $2, color = $3, icon = $4
       WHERE id = $5 AND user_id = $6
       RETURNING *`,
      [name, type, color, icon, id, userId]
    );

    await client.query('COMMIT');

    await auditLog(userId, 'CATEGORY_UPDATED', 'category', id, req);

    res.json(result.rows[0]);
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Update category error:', error);
    res.status(500).json({ error: 'Failed to update category' });
  } finally {
    client.release();
  }
}

async function deleteCategory(req, res) {
  const client = await pool.connect();
  try {
    const { id } = req.params;
    const userId = req.user.id;

    await client.query('BEGIN');

    const transactionCheck = await client.query(
      'SELECT COUNT(*) FROM transactions WHERE category_id = $1',
      [id]
    );

    if (parseInt(transactionCheck.rows[0].count, 10) > 0) {
      await client.query('ROLLBACK');
      return res.status(409).json({ error: 'Cannot delete category with existing transactions' });
    }

    const result = await client.query(
      'DELETE FROM categories WHERE id = $1 AND user_id = $2 RETURNING id',
      [id, userId]
    );

    if (result.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Category not found' });
    }

    await client.query('COMMIT');

    await auditLog(userId, 'CATEGORY_DELETED', 'category', id, req);

    res.json({ message: 'Category deleted successfully' });
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Delete category error:', error);
    res.status(500).json({ error: 'Failed to delete category' });
  } finally {
    client.release();
  }
}

module.exports = {
  createCategory,
  getCategories,
  updateCategory,
  deleteCategory
};
