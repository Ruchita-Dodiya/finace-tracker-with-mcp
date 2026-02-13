const pool = require('../db/pool');

async function getDashboard(req, res) {
  try {
    const userId = req.user.id;

    const currentMonth = new Date();
    currentMonth.setDate(1);
    currentMonth.setHours(0, 0, 0, 0);

    const currentMonthResult = await pool.query(
      `SELECT
         SUM(CASE WHEN type = 'income' THEN amount ELSE 0 END) as income,
         SUM(CASE WHEN type = 'expense' THEN amount ELSE 0 END) as expenses
       FROM transactions
       WHERE user_id = $1 AND transaction_date >= $2`,
      [userId, currentMonth.toISOString().split('T')[0]]
    );

    const allTimeResult = await pool.query(
      `SELECT
         SUM(CASE WHEN type = 'income' THEN amount ELSE 0 END) as income,
         SUM(CASE WHEN type = 'expense' THEN amount ELSE 0 END) as expenses
       FROM transactions
       WHERE user_id = $1`,
      [userId]
    );

    const recentTransactions = await pool.query(
      `SELECT t.*, c.name as category_name, c.color as category_color, c.icon as category_icon
       FROM transactions t
       LEFT JOIN categories c ON t.category_id = c.id
       WHERE t.user_id = $1
       ORDER BY t.transaction_date DESC, t.created_at DESC
       LIMIT 5`,
      [userId]
    );

    const topExpenseCategories = await pool.query(
      `SELECT c.name, c.color, c.icon, SUM(t.amount) as total
       FROM transactions t
       JOIN categories c ON t.category_id = c.id
       WHERE t.user_id = $1 AND t.type = 'expense'
       AND t.transaction_date >= $2
       GROUP BY c.id, c.name, c.color, c.icon
       ORDER BY total DESC
       LIMIT 5`,
      [userId, currentMonth.toISOString().split('T')[0]]
    );

    const activeBudgets = await pool.query(
      `SELECT b.*, c.name as category_name, c.color as category_color
       FROM budgets b
       LEFT JOIN categories c ON b.category_id = c.id
       WHERE b.user_id = $1
       AND (b.end_date IS NULL OR b.end_date >= CURRENT_DATE)
       ORDER BY b.created_at DESC
       LIMIT 3`,
      [userId]
    );

    const budgetsWithProgress = await Promise.all(
      activeBudgets.rows.map(async (budget) => {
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

    const currentMonthIncome = parseFloat(currentMonthResult.rows[0].income || 0);
    const currentMonthExpenses = parseFloat(currentMonthResult.rows[0].expenses || 0);
    const allTimeIncome = parseFloat(allTimeResult.rows[0].income || 0);
    const allTimeExpenses = parseFloat(allTimeResult.rows[0].expenses || 0);

    res.json({
      currentMonth: {
        income: currentMonthIncome,
        expenses: currentMonthExpenses,
        netSavings: currentMonthIncome - currentMonthExpenses
      },
      allTime: {
        income: allTimeIncome,
        expenses: allTimeExpenses,
        netSavings: allTimeIncome - allTimeExpenses
      },
      recentTransactions: recentTransactions.rows,
      topExpenseCategories: topExpenseCategories.rows,
      activeBudgets: budgetsWithProgress
    });
  } catch (error) {
    console.error('Get dashboard error:', error);
    res.status(500).json({ error: 'Failed to retrieve dashboard data' });
  }
}

module.exports = { getDashboard };
