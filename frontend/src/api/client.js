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

// Flag to prevent multiple refresh calls at the same time
let isRefreshing = false;
let failedQueue = [];

const processQueue = (error, token = null) => {
  failedQueue.forEach((prom) => {
    if (error) {
      prom.reject(error);
    } else {
      prom.resolve(token);
    }
  });
  failedQueue = [];
};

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
  async (error) => {
    const originalRequest = error.config;
    const status = error?.response?.status;
    const reqUrl = originalRequest?.url || '';
    const isAuthAttempt =
      reqUrl.includes('/auth/login') ||
      reqUrl.includes('/auth/register') ||
      reqUrl.includes('/auth/refresh');

    // If 401 and we have a refresh token, try to refresh
    if (status === 401 && !isAuthAttempt && !originalRequest._retry && typeof window !== 'undefined') {
      const refreshToken = window.localStorage?.getItem('procura_refresh_token');

      if (refreshToken) {
        if (isRefreshing) {
          // Queue this request until the refresh completes
          return new Promise((resolve, reject) => {
            failedQueue.push({ resolve, reject });
          })
            .then((token) => {
              originalRequest.headers['Authorization'] = `Bearer ${token}`;
              return apiClient(originalRequest);
            })
            .catch((err) => Promise.reject(err));
        }

        originalRequest._retry = true;
        isRefreshing = true;

        try {
          const response = await axios.post(
            `${baseURL}/auth/refresh`,
            { refresh_token: refreshToken },
            { headers: { 'Content-Type': 'application/json' } }
          );
          const { access_token, refresh_token: newRefreshToken, token } = response.data;
          const newAccessToken = access_token || token;

          window.localStorage.setItem('procura_token', newAccessToken);
          if (newRefreshToken) {
            window.localStorage.setItem('procura_refresh_token', newRefreshToken);
          }

          apiClient.defaults.headers.common['Authorization'] = `Bearer ${newAccessToken}`;
          processQueue(null, newAccessToken);

          originalRequest.headers['Authorization'] = `Bearer ${newAccessToken}`;
          return apiClient(originalRequest);
        } catch (refreshError) {
          processQueue(refreshError, null);
          // Refresh failed — clear tokens and redirect to login
          try {
            window.localStorage.removeItem('procura_token');
            window.localStorage.removeItem('procura_refresh_token');
            window.localStorage.removeItem('procura_seller');
          } catch {
            // ignore storage errors
          }
          if (window.location && window.location.pathname !== '/seller/login') {
            window.location.href = '/seller/login';
          }
          return Promise.reject(refreshError);
        } finally {
          isRefreshing = false;
        }
      } else {
        // No refresh token — clear and redirect
        try {
          window.localStorage.removeItem('procura_token');
          window.localStorage.removeItem('procura_seller');
        } catch {
          // ignore storage errors
        }
        if (window.location && window.location.pathname !== '/seller/login') {
          window.location.href = '/seller/login';
        }
      }
    }

    return Promise.reject(error);
  }
);

export default apiClient;
