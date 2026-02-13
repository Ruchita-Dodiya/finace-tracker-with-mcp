const pool = require('../db/pool');
const config = require('../config');
const { auditLog } = require('../middleware/audit');

async function createTransaction(req, res) {
  const client = await pool.connect();
  try {
    const { categoryId, type, amount, description, transactionDate } = req.body;
    const userId = req.user.id;

    await client.query('BEGIN');

    if (categoryId) {
      const categoryCheck = await client.query(
        'SELECT id FROM categories WHERE id = $1 AND user_id = $2',
        [categoryId, userId]
      );

      if (categoryCheck.rows.length === 0) {
        await client.query('ROLLBACK');
        return res.status(404).json({ error: 'Category not found' });
      }
    }

    const result = await client.query(
      `INSERT INTO transactions (user_id, category_id, type, amount, description, transaction_date)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING *`,
      [userId, categoryId, type, amount, description, transactionDate]
    );

    await client.query('COMMIT');

    const transaction = result.rows[0];
    await auditLog(userId, 'TRANSACTION_CREATED', 'transaction', transaction.id, req);

    res.status(201).json(transaction);
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Create transaction error:', error);
    res.status(500).json({ error: 'Failed to create transaction' });
  } finally {
    client.release();
  }
}

async function getTransactions(req, res) {
  try {
    const userId = req.user.id;
    const {
      type,
      categoryId,
      startDate,
      endDate,
      sortBy = 'transaction_date',
      sortOrder = 'DESC',
      page = 1,
      limit = 50
    } = req.query;

    const pageNum = Math.max(1, parseInt(page, 10));
    const limitNum = Math.min(config.security.maxPageSize, Math.max(1, parseInt(limit, 10)));
    const offset = Math.min(config.security.maxOffset, (pageNum - 1) * limitNum);

    const allowedSortFields = ['transaction_date', 'amount', 'created_at', 'type'];
    const sortField = allowedSortFields.includes(sortBy) ? sortBy : 'transaction_date';
    const order = sortOrder.toUpperCase() === 'ASC' ? 'ASC' : 'DESC';

    let query = `
      SELECT t.*, c.name as category_name, c.color as category_color, c.icon as category_icon
      FROM transactions t
      LEFT JOIN categories c ON t.category_id = c.id
      WHERE t.user_id = $1
    `;
    const params = [userId];
    let paramCount = 1;

    if (type) {
      paramCount++;
      query += ` AND t.type = $${paramCount}`;
      params.push(type);
    }

    if (categoryId) {
      paramCount++;
      query += ` AND t.category_id = $${paramCount}`;
      params.push(categoryId);
    }

    if (startDate) {
      paramCount++;
      query += ` AND t.transaction_date >= $${paramCount}`;
      params.push(startDate);
    }

    if (endDate) {
      paramCount++;
      query += ` AND t.transaction_date <= $${paramCount}`;
      params.push(endDate);
    }

    const countResult = await pool.query(
      query.replace('SELECT t.*, c.name as category_name, c.color as category_color, c.icon as category_icon', 'SELECT COUNT(*)'),
      params
    );
    const total = parseInt(countResult.rows[0].count, 10);

    query += ` ORDER BY t.${sortField} ${order} LIMIT $${paramCount + 1} OFFSET $${paramCount + 2}`;
    params.push(limitNum, offset);

    const result = await pool.query(query, params);

    res.json({
      transactions: result.rows,
      pagination: {
        page: pageNum,
        limit: limitNum,
        total,
        totalPages: Math.ceil(total / limitNum)
      }
    });
  } catch (error) {
    console.error('Get transactions error:', error);
    res.status(500).json({ error: 'Failed to retrieve transactions' });
  }
}

async function getTransaction(req, res) {
  try {
    const { id } = req.params;
    const userId = req.user.id;

    const result = await pool.query(
      `SELECT t.*, c.name as category_name, c.color as category_color, c.icon as category_icon
       FROM transactions t
       LEFT JOIN categories c ON t.category_id = c.id
       WHERE t.id = $1 AND t.user_id = $2`,
      [id, userId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Transaction not found' });
    }

    res.json(result.rows[0]);
  } catch (error) {
    console.error('Get transaction error:', error);
    res.status(500).json({ error: 'Failed to retrieve transaction' });
  }
}

async function updateTransaction(req, res) {
  const client = await pool.connect();
  try {
    const { id } = req.params;
    const { categoryId, type, amount, description, transactionDate } = req.body;
    const userId = req.user.id;

    await client.query('BEGIN');

    const existingTransaction = await client.query(
      'SELECT id FROM transactions WHERE id = $1 AND user_id = $2',
      [id, userId]
    );

    if (existingTransaction.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Transaction not found' });
    }

    if (categoryId) {
      const categoryCheck = await client.query(
        'SELECT id FROM categories WHERE id = $1 AND user_id = $2',
        [categoryId, userId]
      );

      if (categoryCheck.rows.length === 0) {
        await client.query('ROLLBACK');
        return res.status(404).json({ error: 'Category not found' });
      }
    }

    const result = await client.query(
      `UPDATE transactions
       SET category_id = $1, type = $2, amount = $3, description = $4, transaction_date = $5, updated_at = CURRENT_TIMESTAMP
       WHERE id = $6 AND user_id = $7
       RETURNING *`,
      [categoryId, type, amount, description, transactionDate, id, userId]
    );

    await client.query('COMMIT');

    await auditLog(userId, 'TRANSACTION_UPDATED', 'transaction', id, req);

    res.json(result.rows[0]);
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Update transaction error:', error);
    res.status(500).json({ error: 'Failed to update transaction' });
  } finally {
    client.release();
  }
}

async function deleteTransaction(req, res) {
  const client = await pool.connect();
  try {
    const { id } = req.params;
    const userId = req.user.id;

    await client.query('BEGIN');

    const result = await client.query(
      'DELETE FROM transactions WHERE id = $1 AND user_id = $2 RETURNING id',
      [id, userId]
    );

    if (result.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Transaction not found' });
    }

    await client.query('COMMIT');

    await auditLog(userId, 'TRANSACTION_DELETED', 'transaction', id, req);

    res.json({ message: 'Transaction deleted successfully' });
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Delete transaction error:', error);
    res.status(500).json({ error: 'Failed to delete transaction' });
  } finally {
    client.release();
  }
}

async function getStatistics(req, res) {
  try {
    const userId = req.user.id;
    const { startDate, endDate } = req.query;

    let dateFilter = '';
    const params = [userId];
    let paramCount = 1;

    if (startDate) {
      paramCount++;
      dateFilter += ` AND transaction_date >= $${paramCount}`;
      params.push(startDate);
    }

    if (endDate) {
      paramCount++;
      dateFilter += ` AND transaction_date <= $${paramCount}`;
      params.push(endDate);
    }

    const summaryResult = await pool.query(
      `SELECT
         SUM(CASE WHEN type = 'income' THEN amount ELSE 0 END) as total_income,
         SUM(CASE WHEN type = 'expense' THEN amount ELSE 0 END) as total_expenses,
         COUNT(CASE WHEN type = 'income' THEN 1 END) as income_count,
         COUNT(CASE WHEN type = 'expense' THEN 1 END) as expense_count
       FROM transactions
       WHERE user_id = $1${dateFilter}`,
      params
    );

    const byCategoryResult = await pool.query(
      `SELECT
         t.type,
         c.id as category_id,
         c.name as category_name,
         c.color as category_color,
         c.icon as category_icon,
         SUM(t.amount) as total,
         COUNT(*) as count
       FROM transactions t
       LEFT JOIN categories c ON t.category_id = c.id
       WHERE t.user_id = $1${dateFilter}
       GROUP BY t.type, c.id, c.name, c.color, c.icon
       ORDER BY total DESC`,
      params
    );

    const monthlyTrendResult = await pool.query(
      `SELECT
         DATE_TRUNC('month', transaction_date) as month,
         type,
         SUM(amount) as total
       FROM transactions
       WHERE user_id = $1${dateFilter}
       GROUP BY DATE_TRUNC('month', transaction_date), type
       ORDER BY month DESC`,
      params
    );

    const summary = summaryResult.rows[0];
    const totalIncome = parseFloat(summary.total_income || 0);
    const totalExpenses = parseFloat(summary.total_expenses || 0);

    res.json({
      summary: {
        totalIncome,
        totalExpenses,
        netSavings: totalIncome - totalExpenses,
        incomeCount: parseInt(summary.income_count, 10),
        expenseCount: parseInt(summary.expense_count, 10)
      },
      byCategory: byCategoryResult.rows,
      monthlyTrend: monthlyTrendResult.rows
    });
  } catch (error) {
    console.error('Get statistics error:', error);
    res.status(500).json({ error: 'Failed to retrieve statistics' });
  }
}

module.exports = {
  createTransaction,
  getTransactions,
  getTransaction,
  updateTransaction,
  deleteTransaction,
  getStatistics
};
