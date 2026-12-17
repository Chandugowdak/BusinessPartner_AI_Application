import axios from 'axios';

const API_URL = (process.env.REACT_APP_API_URL || '/api').replace(/\/$/, '');

export const getStoredToken = () => localStorage.getItem('token') || sessionStorage.getItem('token');

export const setStoredToken = (token, remember) => {
  localStorage.removeItem('token');
  sessionStorage.removeItem('token');
  if (remember) localStorage.setItem('token', token);
  else sessionStorage.setItem('token', token);
};

export const clearStoredToken = () => {
  localStorage.removeItem('token');
  sessionStorage.removeItem('token');
};

const apiClient = axios.create({
  baseURL: API_URL,
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 15000,
});

apiClient.interceptors.request.use((config) => {
  const token = getStoredToken();

  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }

  return config;
});

apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error.response?.status;
    const message = error.response?.data?.message;
    const isInvalidSession = (status === 401 && message === 'Access token required')
      || (status === 403 && message === 'Invalid token');

    if (isInvalidSession && getStoredToken()) {
      clearStoredToken();
      localStorage.removeItem('currentUser');
      localStorage.removeItem('verificationSkipped');
      if (window.location.pathname !== '/login') window.location.replace('/login');
    }

    return Promise.reject(error);
  },
);

export default apiClient;
