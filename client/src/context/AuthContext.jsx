import React, { createContext, useContext, useEffect, useState } from 'react';
import { apiRequest, getStoredToken, setStoredToken } from '../services/api';

const GUEST_STORAGE_KEY = 'mapa_comodoro_guest';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [isGuest, setIsGuest] = useState(() => sessionStorage.getItem(GUEST_STORAGE_KEY) === '1');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = getStoredToken();
    if (!token) {
      setLoading(false);
      return;
    }
    apiRequest('/api/auth/me')
      .then((data) => {
        setUser(data.user);
        setIsGuest(false);
        sessionStorage.removeItem(GUEST_STORAGE_KEY);
      })
      .catch(() => {
        setStoredToken(null);
        setUser(null);
      })
      .finally(() => setLoading(false));
  }, []);

  async function register({ name, email, password }) {
    const data = await apiRequest('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({ name, email, password })
    });
    setStoredToken(data.token);
    setUser(data.user);
    setIsGuest(false);
    sessionStorage.removeItem(GUEST_STORAGE_KEY);
    return data.user;
  }

  async function login({ email, password }) {
    const data = await apiRequest('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password })
    });
    setStoredToken(data.token);
    setUser(data.user);
    setIsGuest(false);
    sessionStorage.removeItem(GUEST_STORAGE_KEY);
    return data.user;
  }

  function enterAsGuest() {
    setStoredToken(null);
    setUser(null);
    setIsGuest(true);
    sessionStorage.setItem(GUEST_STORAGE_KEY, '1');
  }

  function logout() {
    setStoredToken(null);
    setUser(null);
    setIsGuest(false);
    sessionStorage.removeItem(GUEST_STORAGE_KEY);
  }

  async function toggleFavorite(shopId) {
    if (!user) return null;
    const data = await apiRequest(`/api/auth/favorites/${shopId}`, {
      method: 'POST'
    });
    setUser((prev) => (prev ? { ...prev, favoriteShopIds: data.favoriteShopIds } : prev));
    return data.favoriteShopIds;
  }

  const favoriteIds = Array.isArray(user?.favoriteShopIds) ? user.favoriteShopIds : [];
  const hasChosenSession = Boolean(user) || isGuest;

  return (
    <AuthContext.Provider
      value={{
        user,
        isGuest,
        loading,
        hasChosenSession,
        favoriteIds,
        register,
        login,
        enterAsGuest,
        logout,
        toggleFavorite
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth debe usarse dentro de AuthProvider');
  return ctx;
}
