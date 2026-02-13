import React, { useEffect, useState } from 'react';
import { budgetAPI, categoryAPI } from '../services/api';
import { Plus, Edit, Trash2 } from 'lucide-react';
import './Budgets.css';

function Budgets() {
  const [budgets, setBudgets] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [formData, setFormData] = useState({
    categoryId: '',
    amount: '',
    period: 'monthly',
    startDate: new Date().toISOString().split('T')[0],
    endDate: ''
  });

  useEffect(() => {
    loadCategories();
    loadBudgets();
  }, []);

  const loadCategories = async () => {
    try {
      const result = await categoryAPI.getAll({ type: 'expense' });
      setCategories(result);
    } catch (err) {
      console.error('Failed to load categories:', err);
    }
  };

  const loadBudgets = async () => {
    try {
      setLoading(true);
      const result = await budgetAPI.getAll();
      setBudgets(result);
    } catch (err) {
      console.error('Failed to load budgets:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      if (editingId) {
        await budgetAPI.update(editingId, formData);
      } else {
        await budgetAPI.create(formData);
      }
      setShowModal(false);
      resetForm();
      loadBudgets();
    } catch (err) {
      alert(err.message);
    }
  };

  const handleDelete = async (id) => {
    if (!confirm('Delete this budget?')) return;
    try {
      await budgetAPI.delete(id);
      loadBudgets();
    } catch (err) {
      alert(err.message);
    }
  };

  const openEditModal = (budget) => {
    setEditingId(budget.id);
    setFormData({
      categoryId: budget.category_id || '',
      amount: budget.amount,
      period: budget.period,
      startDate: budget.start_date,
      endDate: budget.end_date || ''
    });
    setShowModal(true);
  };

  const resetForm = () => {
    setEditingId(null);
    setFormData({
      categoryId: '',
      amount: '',
      period: 'monthly',
      startDate: new Date().toISOString().split('T')[0],
      endDate: ''
    });
  };

  return (
    <div className="budgets">
      <div className="page-header">
        <h1>Budgets</h1>
        <button
          className="btn-primary"
          onClick={() => {
            resetForm();
            setShowModal(true);
          }}
        >
          <Plus size={20} />
          Add Budget
        </button>
      </div>

      {loading ? (
        <div className="loading">Loading...</div>
      ) : (
        <div className="budgets-list">
          {budgets.map((budget) => (
            <div key={budget.id} className="budget-card">
              <div className="budget-header">
                <div>
                  <h3>{budget.category_name || 'Overall Budget'}</h3>
                  <p className="budget-period">{budget.period}</p>
                </div>
                <div className="budget-actions">
                  <button
                    className="icon-btn"
                    onClick={() => openEditModal(budget)}
                  >
                    <Edit size={16} />
                  </button>
                  <button
                    className="icon-btn danger"
                    onClick={() => handleDelete(budget.id)}
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              </div>
              <div className="budget-amounts">
                <div>
                  <span className="label">Budget:</span>
                  <span className="value">${parseFloat(budget.amount).toFixed(2)}</span>
                </div>
                <div>
                  <span className="label">Spent:</span>
                  <span className="value">${budget.spent.toFixed(2)}</span>
                </div>
                <div>
                  <span className="label">Remaining:</span>
                  <span className={`value ${budget.remaining < 0 ? 'negative' : ''}`}>
                    ${budget.remaining.toFixed(2)}
                  </span>
                </div>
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
              <div className="budget-percentage">
                {budget.percentageUsed.toFixed(1)}% used
              </div>
            </div>
          ))}
        </div>
      )}

      {showModal && (
        <div className="modal-overlay" onClick={() => setShowModal(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <h2>{editingId ? 'Edit Budget' : 'Add Budget'}</h2>
            <form onSubmit={handleSubmit}>
              <div className="form-group">
                <label>Category (optional)</label>
                <select
                  value={formData.categoryId}
                  onChange={(e) => setFormData({ ...formData, categoryId: e.target.value })}
                >
                  <option value="">Overall Budget</option>
                  {categories.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="form-group">
                <label>Amount</label>
                <input
                  type="number"
                  step="0.01"
                  min="0.01"
                  value={formData.amount}
                  onChange={(e) => setFormData({ ...formData, amount: e.target.value })}
                  required
                />
              </div>
              <div className="form-group">
                <label>Period</label>
                <select
                  value={formData.period}
                  onChange={(e) => setFormData({ ...formData, period: e.target.value })}
                  required
                >
                  <option value="monthly">Monthly</option>
                  <option value="yearly">Yearly</option>
                </select>
              </div>
              <div className="form-group">
                <label>Start Date</label>
                <input
                  type="date"
                  value={formData.startDate}
                  onChange={(e) => setFormData({ ...formData, startDate: e.target.value })}
                  required
                />
              </div>
              <div className="form-group">
                <label>End Date (optional)</label>
                <input
                  type="date"
                  value={formData.endDate}
                  onChange={(e) => setFormData({ ...formData, endDate: e.target.value })}
                />
              </div>
              <div className="modal-actions">
                <button type="button" onClick={() => setShowModal(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn-primary">
                  {editingId ? 'Update' : 'Create'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default Budgets;
