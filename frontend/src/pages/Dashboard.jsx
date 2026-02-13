import React, { useEffect, useState } from 'react';
import { dashboardAPI } from '../services/api';
import { TrendingUp, TrendingDown, DollarSign, Calendar } from 'lucide-react';
import './Dashboard.css';

function Dashboard() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    loadDashboard();
  }, []);

  const loadDashboard = async () => {
    try {
      setLoading(true);
      const result = await dashboardAPI.get();
      setData(result);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  if (loading) return <div className="loading">Loading dashboard...</div>;
  if (error) return <div className="error">{error}</div>;
  if (!data) return null;

  return (
    <div className="dashboard">
      <h1>Dashboard</h1>
      
      <div className="stats-grid">
        <div className="stat-card">
          <div className="stat-header">
            <span className="stat-label">Current Month Income</span>
            <TrendingUp className="stat-icon income" />
          </div>
          <div className="stat-value">${data.currentMonth.income.toFixed(2)}</div>
        </div>

        <div className="stat-card">
          <div className="stat-header">
            <span className="stat-label">Current Month Expenses</span>
            <TrendingDown className="stat-icon expense" />
          </div>
          <div className="stat-value">${data.currentMonth.expenses.toFixed(2)}</div>
        </div>

        <div className="stat-card">
          <div className="stat-header">
            <span className="stat-label">Current Month Savings</span>
            <DollarSign className="stat-icon" />
          </div>
          <div className="stat-value" style={{ color: data.currentMonth.netSavings >= 0 ? '#10b981' : '#ef4444' }}>
            ${data.currentMonth.netSavings.toFixed(2)}
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-header">
            <span className="stat-label">All Time Savings</span>
            <Calendar className="stat-icon" />
          </div>
          <div className="stat-value" style={{ color: data.allTime.netSavings >= 0 ? '#10b981' : '#ef4444' }}>
            ${data.allTime.netSavings.toFixed(2)}
          </div>
        </div>
      </div>

      <div className="dashboard-grid">
        <div className="dashboard-section">
          <h2>Recent Transactions</h2>
          {data.recentTransactions.length === 0 ? (
            <p className="empty-state">No transactions yet</p>
          ) : (
            <div className="transaction-list">
              {data.recentTransactions.map((transaction) => (
                <div key={transaction.id} className="transaction-item">
                  <div className="transaction-info">
                    <div
                      className="category-badge"
                      style={{ backgroundColor: transaction.category_color }}
                    >
                      {transaction.category_name || 'Uncategorized'}
                    </div>
                    <div>
                      <div className="transaction-description">{transaction.description}</div>
                      <div className="transaction-date">{new Date(transaction.transaction_date).toLocaleDateString()}</div>
                    </div>
                  </div>
                  <div
                    className="transaction-amount"
                    style={{ color: transaction.type === 'income' ? '#10b981' : '#ef4444' }}
                  >
                    {transaction.type === 'income' ? '+' : '-'}${transaction.amount}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="dashboard-section">
          <h2>Top Expense Categories</h2>
          {data.topExpenseCategories.length === 0 ? (
            <p className="empty-state">No expense data</p>
          ) : (
            <div className="category-list">
              {data.topExpenseCategories.map((category) => (
                <div key={category.name} className="category-item">
                  <div className="category-info">
                    <div
                      className="category-color"
                      style={{ backgroundColor: category.color }}
                    />
                    <span>{category.name}</span>
                  </div>
                  <span className="category-total">${parseFloat(category.total).toFixed(2)}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="dashboard-section full-width">
          <h2>Active Budgets</h2>
          {data.activeBudgets.length === 0 ? (
            <p className="empty-state">No active budgets</p>
          ) : (
            <div className="budget-list">
              {data.activeBudgets.map((budget) => (
                <div key={budget.id} className="budget-item">
                  <div className="budget-header">
                    <span className="budget-name">{budget.category_name || 'Overall Budget'}</span>
                    <span className="budget-amount">
                      ${budget.spent.toFixed(2)} / ${budget.amount}
                    </span>
                  </div>
                  <div className="budget-progress">
                    <div
                      className="budget-progress-bar"
                      style={{
                        width: `${Math.min(budget.percentageUsed, 100)}%`,
                        backgroundColor: budget.percentageUsed > 100 ? '#ef4444' : budget.percentageUsed > 80 ? '#f59e0b' : '#10b981'
                      }}
                    />
                  </div>
                  <div className="budget-percentage">{budget.percentageUsed.toFixed(1)}% used</div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default Dashboard;
