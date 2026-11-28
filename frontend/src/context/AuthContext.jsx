import React, { createContext, useContext, useState, useEffect } from 'react';
import apiClient from '../api/client.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [token, setToken] = useState(() => {
    try {
      return localStorage.getItem('procura_token') || null;
    } catch {
      return null;
    }
  });

  const [refreshToken, setRefreshToken] = useState(() => {
    try {
      return localStorage.getItem('procura_refresh_token') || null;
    } catch {
      return null;
    }
  });

  const [seller, setSeller] = useState(() => {
    try {
      const saved = localStorage.getItem('procura_seller');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });

  const [loading, setLoading] = useState(false);

  // Sync token into localStorage
  useEffect(() => {
    try {
      if (token) {
        localStorage.setItem('procura_token', token);
      } else {
        localStorage.removeItem('procura_token');
      }
    } catch (err) {
      console.warn('Gagal menyimpan token ke localStorage:', err);
    }
  }, [token]);

  // Sync refresh token into localStorage
  useEffect(() => {
    try {
      if (refreshToken) {
        localStorage.setItem('procura_refresh_token', refreshToken);
      } else {
        localStorage.removeItem('procura_refresh_token');
      }
    } catch (err) {
      console.warn('Gagal menyimpan refresh token ke localStorage:', err);
    }
  }, [refreshToken]);

  // Sync seller into localStorage
  useEffect(() => {
    try {
      if (seller) {
        localStorage.setItem('procura_seller', JSON.stringify(seller));
      } else {
        localStorage.removeItem('procura_seller');
      }
    } catch (err) {
      console.warn('Gagal menyimpan seller ke localStorage:', err);
    }
  }, [seller]);

  const login = async (email, password) => {
    setLoading(true);
    try {
      const response = await apiClient.post('/auth/login', { email, password });
      const data = response.data;
      const authToken = data.token || data.access_token;
      const authRefreshToken = data.refresh_token || null;
      const sellerData = {
        user: data.user,
        store: data.store,
      };

      setToken(authToken);
      setRefreshToken(authRefreshToken);
      setSeller(sellerData);
      return { success: true, data };
    } catch (err) {
      const message = err.response?.data?.detail || err.message || 'Login gagal';
      return { success: false, error: message };
    } finally {
      setLoading(false);
    }
  };

  const register = async (registerData) => {
    setLoading(true);
    try {
      const response = await apiClient.post('/auth/register', registerData);
      const data = response.data;
      const authToken = data.token || data.access_token;
      const authRefreshToken = data.refresh_token || null;
      const sellerData = {
        user: data.user,
        store: data.store,
      };

      setToken(authToken);
      setRefreshToken(authRefreshToken);
      setSeller(sellerData);
      return { success: true, data };
    } catch (err) {
      const message = err.response?.data?.detail || err.message || 'Registrasi gagal';
      return { success: false, error: message };
    } finally {
      setLoading(false);
    }
  };

  const logout = () => {
    setToken(null);
    setRefreshToken(null);
    setSeller(null);
    try {
      localStorage.removeItem('procura_token');
      localStorage.removeItem('procura_refresh_token');
      localStorage.removeItem('procura_seller');
    } catch (err) {
      console.warn('Gagal membersihkan auth dari localStorage:', err);
    }
  };

  const value = {
    token,
    refreshToken,
    seller,
    loading,
    isAuthenticated: !!token,
    login,
    register,
    logout,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}

export default AuthContext;
