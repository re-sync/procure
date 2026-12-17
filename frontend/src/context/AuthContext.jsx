import React, { createContext, useCallback, useContext, useState, useEffect } from 'react';
import apiClient, { restoreSession, setAccessToken } from '../api/client.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [token, setToken] = useState(null);
  const [seller, setSeller] = useState(null);
  const [loading, setLoading] = useState(true);

  // Sync access token to in-memory API client
  useEffect(() => {
    setAccessToken(token);
  }, [token]);

  // Restore session in memory on page reload using HttpOnly refresh cookie
  useEffect(() => {
    let active = true;
    restoreSession()
      .then((session) => {
        if (active && session?.access_token) {
          setToken(session.access_token);
          setSeller({ user: session.user, store: session.store });
        }
      })
      .catch(() => {
        if (!active) return;
        setToken(null);
        setSeller(null);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const login = async (email, password) => {
    setLoading(true);
    try {
      const response = await apiClient.post('/auth/login', { email, password });
      const data = response.data;
      const authToken = data.access_token;
      const sellerData = {
        user: data.user,
        store: data.store,
      };

      setToken(authToken);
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
      const authToken = data.access_token;
      const sellerData = {
        user: data.user,
        store: data.store,
      };

      setToken(authToken);
      setSeller(sellerData);
      return { success: true, data };
    } catch (err) {
      const message = err.response?.data?.detail || err.message || 'Registrasi gagal';
      return { success: false, error: message };
    } finally {
      setLoading(false);
    }
  };

  // Dipanggil halaman /verify-email setelah verifikasi berhasil, supaya banner di dasbor langsung hilang
  const markEmailVerified = useCallback(() => {
    setSeller((prev) =>
      prev?.user ? { ...prev, user: { ...prev.user, email_verified: true } } : prev
    );
  }, []);

  const logout = () => {
    apiClient.post('/auth/logout').catch(() => {});
    setToken(null);
    setSeller(null);
  };

  const value = {
    token,
    seller,
    loading,
    isAuthenticated: !!token,
    login,
    register,
    logout,
    markEmailVerified,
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
