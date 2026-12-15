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
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Keep access token in memory only (never localStorage) to prevent XSS theft
let inMemoryAccessToken = null;

export const setAccessToken = (token) => {
  inMemoryAccessToken = token || null;
};

export const getAccessToken = () => inMemoryAccessToken;

let pendingSession = null;

export function restoreSession() {
  if (!pendingSession) {
    pendingSession = axios.post(`${baseURL}/auth/session`, {}, { withCredentials: true })
      .then(({ status, data }) => (status === 204 ? null : data))
      .finally(() => {
        pendingSession = null;
      });
  }
  return pendingSession;
}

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

    // Inject Bearer Auth Token from memory
    if (inMemoryAccessToken) {
      config.headers['Authorization'] = `Bearer ${inMemoryAccessToken}`;
    }

    return config;
  },
  (error) => Promise.reject(error)
);

apiClient.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;
    const status = error?.response?.status;
    const reqUrl = originalRequest?.url || '';
    const isAuthAttempt =
      reqUrl.includes('/auth/login') ||
      reqUrl.includes('/auth/register') ||
      reqUrl.includes('/auth/refresh') ||
      reqUrl.includes('/auth/session');

    // If 401, try to refresh using the HttpOnly refresh cookie
    if (status === 401 && !isAuthAttempt && originalRequest && !originalRequest._retry && typeof window !== 'undefined') {
      originalRequest._retry = true;

      try {
        const session = await restoreSession();
        const newAccessToken = session?.access_token;
        if (!newAccessToken) throw error;

        setAccessToken(newAccessToken);
        originalRequest.headers['Authorization'] = `Bearer ${newAccessToken}`;
        return apiClient(originalRequest);
      } catch (refreshError) {
        setAccessToken(null);
        if (window.location && window.location.pathname !== '/seller/login') {
          window.location.href = '/seller/login';
        }
        return Promise.reject(refreshError);
      }
    }

    return Promise.reject(error);
  }
);

export default apiClient;
