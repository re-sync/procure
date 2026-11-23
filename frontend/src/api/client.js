import axios from 'axios';
import { getOrCreateSessionId } from '../utils/session.js';

const envBaseURL = typeof import.meta !== 'undefined' ? import.meta.env?.VITE_API_BASE_URL : '';
const baseURL =
  typeof window !== 'undefined' &&
  window.location?.hostname === '127.0.0.1' &&
  envBaseURL?.includes('localhost')
    ? '/api/v1'
    : envBaseURL || '/api/v1';

export const apiClient = axios.create({
  baseURL,
  headers: {
    'Content-Type': 'application/json',
  },
});

apiClient.interceptors.request.use(
  (config) => {
    if (typeof FormData !== 'undefined' && config.data instanceof FormData) {
      delete config.headers['Content-Type'];
    }

    // Inject Session ID Header
    const sessionId = getOrCreateSessionId();
    if (sessionId) {
      config.headers['X-Session-ID'] = sessionId;
    }

    // Inject Bearer Auth Token if exists in localStorage
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        const token = window.localStorage.getItem('procura_token');
        if (token) {
          config.headers['Authorization'] = `Bearer ${token}`;
        }
      }
    } catch (err) {
      console.warn('Gagal membaca token autentikasi:', err);
    }

    return config;
  },
  (error) => Promise.reject(error)
);

apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error?.response?.status;
    const reqUrl = error?.config?.url || '';
    const isAuthAttempt = reqUrl.includes('/auth/login') || reqUrl.includes('/auth/register');

    if (status === 401 && !isAuthAttempt && typeof window !== 'undefined') {
      try {
        window.localStorage?.removeItem('procura_token');
      } catch {
        // ignore storage errors
      }
      if (window.location && window.location.pathname !== '/seller/login') {
        window.location.href = '/seller/login';
      }
    }

    return Promise.reject(error);
  }
);

export default apiClient;
