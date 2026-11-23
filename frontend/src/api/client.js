import axios from 'axios';
import { getOrCreateSessionId } from '../utils/session.js';

const baseURL = (typeof import.meta !== 'undefined' && import.meta.env?.VITE_API_BASE_URL)
  || 'http://localhost:8000/api/v1';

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

export default apiClient;
