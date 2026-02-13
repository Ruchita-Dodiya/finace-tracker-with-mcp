const API_BASE = '/api';

function getAuthHeaders() {
  const token = localStorage.getItem('accessToken');
  return {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {})
  };
}

async function handleResponse(response) {
  if (response.status === 401) {
    const refreshToken = localStorage.getItem('refreshToken');
    if (refreshToken) {
      try {
        const refreshResponse = await fetch(`${API_BASE}/auth/refresh`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ refreshToken })
        });

        if (refreshResponse.ok) {
          const data = await refreshResponse.json();
          localStorage.setItem('accessToken', data.accessToken);
          localStorage.setItem('refreshToken', data.refreshToken);
          return { retry: true };
        }
      } catch (e) {
        console.error('Token refresh failed:', e);
      }
    }
    localStorage.removeItem('accessToken');
    localStorage.removeItem('refreshToken');
    localStorage.removeItem('user');
    window.location.href = '/login';
    throw new Error('Authentication required');
  }

  if (!response.ok) {
    const error = await response.json().catch(() => ({ error: 'Request failed' }));
    throw new Error(error.error || 'Request failed');
  }

  return response.json();
}

async function apiRequest(url, options = {}) {
  const response = await fetch(`${API_BASE}${url}`, {
    ...options,
    headers: getAuthHeaders()
  });

  const result = await handleResponse(response);
  
  if (result.retry) {
    const retryResponse = await fetch(`${API_BASE}${url}`, {
      ...options,
      headers: getAuthHeaders()
    });
    return handleResponse(retryResponse);
  }

  return result;
}

export const authAPI = {
  register: (email, password, fullName) =>
    fetch(`${API_BASE}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password, fullName })
    }).then(handleResponse),

  login: (email, password) =>
    fetch(`${API_BASE}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password })
    }).then(handleResponse),

  logout: (refreshToken) =>
    apiRequest('/auth/logout', {
      method: 'POST',
      body: JSON.stringify({ refreshToken })
    })
};

export const transactionAPI = {
  getAll: (params) => {
    const query = new URLSearchParams(params).toString();
    return apiRequest(`/transactions?${query}`);
  },

  getOne: (id) => apiRequest(`/transactions/${id}`),

  create: (data) =>
    apiRequest('/transactions', {
      method: 'POST',
      body: JSON.stringify(data)
    }),

  update: (id, data) =>
    apiRequest(`/transactions/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data)
    }),

  delete: (id) =>
    apiRequest(`/transactions/${id}`, {
      method: 'DELETE'
    }),

  getStatistics: (params) => {
    const query = new URLSearchParams(params).toString();
    return apiRequest(`/transactions/statistics?${query}`);
  }
};

export const categoryAPI = {
  getAll: (params) => {
    const query = new URLSearchParams(params).toString();
    return apiRequest(`/categories?${query}`);
  },

  create: (data) =>
    apiRequest('/categories', {
      method: 'POST',
      body: JSON.stringify(data)
    }),

  update: (id, data) =>
    apiRequest(`/categories/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data)
    }),

  delete: (id) =>
    apiRequest(`/categories/${id}`, {
      method: 'DELETE'
    })
};

export const budgetAPI = {
  getAll: () => apiRequest('/budgets'),

  create: (data) =>
    apiRequest('/budgets', {
      method: 'POST',
      body: JSON.stringify(data)
    }),

  update: (id, data) =>
    apiRequest(`/budgets/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data)
    }),

  delete: (id) =>
    apiRequest(`/budgets/${id}`, {
      method: 'DELETE'
    })
};

export const dashboardAPI = {
  get: () => apiRequest('/dashboard')
};
