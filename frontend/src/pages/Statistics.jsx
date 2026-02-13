import React, { useEffect, useState } from 'react';
import { transactionAPI } from '../services/api';
import { Line, Doughnut, Bar } from 'react-chartjs-2';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  ArcElement,
  Title,
  Tooltip,
  Legend
} from 'chart.js';
import './Statistics.css';

ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  ArcElement,
  Title,
  Tooltip,
  Legend
);

function Statistics() {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [filters, setFilters] = useState({
    startDate: '',
    endDate: ''
  });

  useEffect(() => {
    loadStatistics();
  }, [filters]);

  const loadStatistics = async () => {
    try {
      setLoading(true);
      const params = {};
      if (filters.startDate) params.startDate = filters.startDate;
      if (filters.endDate) params.endDate = filters.endDate;
      const result = await transactionAPI.getStatistics(params);
      setStats(result);
    } catch (err) {
      console.error('Failed to load statistics:', err);
    } finally {
      setLoading(false);
    }
  };

  if (loading) return <div className="loading">Loading statistics...</div>;
  if (!stats) return null;

  const expenseCategories = stats.byCategory.filter(c => c.type === 'expense');
  const incomeCategories = stats.byCategory.filter(c => c.type === 'income');

  const monthlyData = stats.monthlyTrend.reduce((acc, item) => {
    const month = new Date(item.month).toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
    if (!acc[month]) {
      acc[month] = { income: 0, expense: 0 };
    }
    acc[month][item.type] = parseFloat(item.total);
    return acc;
  }, {});

  const monthlyLabels = Object.keys(monthlyData).reverse();
  const monthlyIncome = monthlyLabels.map(m => monthlyData[m].income);
  const monthlyExpense = monthlyLabels.map(m => monthlyData[m].expense);

  const lineChartData = {
    labels: monthlyLabels,
    datasets: [
      {
        label: 'Income',
        data: monthlyIncome,
        borderColor: '#10b981',
        backgroundColor: 'rgba(16, 185, 129, 0.1)',
        tension: 0.4
      },
      {
        label: 'Expenses',
        data: monthlyExpense,
        borderColor: '#ef4444',
        backgroundColor: 'rgba(239, 68, 68, 0.1)',
        tension: 0.4
      }
    ]
  };

  const expenseDoughnutData = {
    labels: expenseCategories.map(c => c.category_name || 'Uncategorized'),
    datasets: [
      {
        data: expenseCategories.map(c => parseFloat(c.total)),
        backgroundColor: expenseCategories.map(c => c.category_color || '#64748b')
      }
    ]
  };

  const incomeDoughnutData = {
    labels: incomeCategories.map(c => c.category_name || 'Uncategorized'),
    datasets: [
      {
        data: incomeCategories.map(c => parseFloat(c.total)),
        backgroundColor: incomeCategories.map(c => c.category_color || '#64748b')
      }
    ]
  };

  return (
    <div className="statistics">
      <h1>Statistics</h1>

      <div className="filters">
        <input
          type="date"
          value={filters.startDate}
          onChange={(e) => setFilters({ ...filters, startDate: e.target.value })}
          placeholder="Start Date"
        />
        <input
          type="date"
          value={filters.endDate}
          onChange={(e) => setFilters({ ...filters, endDate: e.target.value })}
          placeholder="End Date"
        />
      </div>

      <div className="summary-cards">
        <div className="summary-card">
          <h3>Total Income</h3>
          <p className="amount income">${stats.summary.totalIncome.toFixed(2)}</p>
          <p className="count">{stats.summary.incomeCount} transactions</p>
        </div>
        <div className="summary-card">
          <h3>Total Expenses</h3>
          <p className="amount expense">${stats.summary.totalExpenses.toFixed(2)}</p>
          <p className="count">{stats.summary.expenseCount} transactions</p>
        </div>
        <div className="summary-card">
          <h3>Net Savings</h3>
          <p className={`amount ${stats.summary.netSavings >= 0 ? 'income' : 'expense'}`}>
            ${stats.summary.netSavings.toFixed(2)}
          </p>
        </div>
      </div>

      <div className="charts-grid">
        <div className="chart-card">
          <h2>Monthly Trends</h2>
          <Line data={lineChartData} options={{
            responsive: true,
            plugins: {
              legend: { position: 'top' },
              title: { display: false }
            }
          }} />
        </div>

        <div className="chart-card">
          <h2>Expenses by Category</h2>
          {expenseCategories.length > 0 ? (
            <Doughnut data={expenseDoughnutData} options={{
              responsive: true,
              plugins: {
                legend: { position: 'right' }
              }
            }} />
          ) : (
            <p className="empty-state">No expense data</p>
          )}
        </div>

        <div className="chart-card">
          <h2>Income by Category</h2>
          {incomeCategories.length > 0 ? (
            <Doughnut data={incomeDoughnutData} options={{
              responsive: true,
              plugins: {
                legend: { position: 'right' }
              }
            }} />
          ) : (
            <p className="empty-state">No income data</p>
          )}
        </div>
      </div>
    </div>
  );
}

export default Statistics;
