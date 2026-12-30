export const API_BASE_URL = (import.meta.env.VITE_API_URL || 'http://127.0.0.1:5000').trim();

export const getAuthToken = () => {
  try {
    return localStorage.getItem('token');
  } catch {
    return null;
  }
};

export const authHeaders = (extra = {}) => {
  const token = getAuthToken();
  return {
    ...extra,
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
};

export const apiFetch = (path, options = {}) => {
  const { headers, ...rest } = options;
  const url = path.startsWith('http') ? path : `${API_BASE_URL}${path}`;
  return fetch(url, { ...rest, headers: authHeaders(headers || {}) });
};
