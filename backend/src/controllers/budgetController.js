const pool = require('../db/pool');
const { auditLog } = require('../middleware/audit');

async function createBudget(req, res) {
  const client = await pool.connect();
  try {
    const { categoryId, amount, period, startDate, endDate } = req.body;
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
      `INSERT INTO budgets (user_id, category_id, amount, period, start_date, end_date)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING *`,
      [userId, categoryId, amount, period, startDate, endDate]
    );

    await client.query('COMMIT');

    const budget = result.rows[0];
    await auditLog(userId, 'BUDGET_CREATED', 'budget', budget.id, req);

    res.status(201).json(budget);
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Create budget error:', error);
    res.status(500).json({ error: 'Failed to create budget' });
  } finally {
    client.release();
  }
}

async function getBudgets(req, res) {
  try {
    const userId = req.user.id;

    const result = await pool.query(
      `SELECT b.*, c.name as category_name, c.color as category_color, c.icon as category_icon
       FROM budgets b
       LEFT JOIN categories c ON b.category_id = c.id
       WHERE b.user_id = $1
       ORDER BY b.created_at DESC`,
      [userId]
    );

    const budgetsWithSpent = await Promise.all(
      result.rows.map(async (budget) => {
        let spentQuery = `
          SELECT COALESCE(SUM(amount), 0) as spent
          FROM transactions
          WHERE user_id = $1 AND type = 'expense'
          AND transaction_date >= $2
        `;
        const params = [userId, budget.start_date];

        if (budget.end_date) {
          spentQuery += ' AND transaction_date <= $3';
          params.push(budget.end_date);
        }

        if (budget.category_id) {
          spentQuery += ` AND category_id = $${params.length + 1}`;
          params.push(budget.category_id);
        }

        const spentResult = await pool.query(spentQuery, params);
        const spent = parseFloat(spentResult.rows[0].spent);
        const budgetAmount = parseFloat(budget.amount);

        return {
          ...budget,
          spent,
          remaining: budgetAmount - spent,
          percentageUsed: budgetAmount > 0 ? (spent / budgetAmount) * 100 : 0
        };
      })
    );

    res.json(budgetsWithSpent);
  } catch (error) {
    console.error('Get budgets error:', error);
    res.status(500).json({ error: 'Failed to retrieve budgets' });
  }
}

async function updateBudget(req, res) {
  const client = await pool.connect();
  try {
    const { id } = req.params;
    const { categoryId, amount, period, startDate, endDate } = req.body;
    const userId = req.user.id;

    await client.query('BEGIN');

    const existingBudget = await client.query(
      'SELECT id FROM budgets WHERE id = $1 AND user_id = $2',
      [id, userId]
    );

    if (existingBudget.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Budget not found' });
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
      `UPDATE budgets
       SET category_id = $1, amount = $2, period = $3, start_date = $4, end_date = $5, updated_at = CURRENT_TIMESTAMP
       WHERE id = $6 AND user_id = $7
       RETURNING *`,
      [categoryId, amount, period, startDate, endDate, id, userId]
    );

    await client.query('COMMIT');

    await auditLog(userId, 'BUDGET_UPDATED', 'budget', id, req);

    res.json(result.rows[0]);
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Update budget error:', error);
    res.status(500).json({ error: 'Failed to update budget' });
  } finally {
    client.release();
  }
}

async function deleteBudget(req, res) {
  const client = await pool.connect();
  try {
    const { id } = req.params;
    const userId = req.user.id;

    await client.query('BEGIN');

    const result = await client.query(
      'DELETE FROM budgets WHERE id = $1 AND user_id = $2 RETURNING id',
      [id, userId]
    );

    if (result.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Budget not found' });
    }

    await client.query('COMMIT');

    await auditLog(userId, 'BUDGET_DELETED', 'budget', id, req);

    res.json({ message: 'Budget deleted successfully' });
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Delete budget error:', error);
    res.status(500).json({ error: 'Failed to delete budget' });
  } finally {
    client.release();
  }
}

module.exports = {
  createBudget,
  getBudgets,
  updateBudget,
  deleteBudget
};
