import React, { createContext, useContext, useEffect, useState } from 'react';
import { apiRequest, getStoredToken, setStoredToken } from '../services/api';
import { BACKEND_MODE, supabase } from '../services/supabase';

const GUEST_STORAGE_KEY = 'mapa_comodoro_guest';
const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [isGuest, setIsGuest] = useState(
    () => BACKEND_MODE === 'static' || sessionStorage.getItem(GUEST_STORAGE_KEY) === '1'
  );
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (BACKEND_MODE === 'static') {
      setIsGuest(true);
      setLoading(false);
      return;
    }

    if (BACKEND_MODE === 'supabase' && supabase) {
      let active = true;

      async function hydrateSupabaseUser(sbUser) {
        if (!sbUser) {
          if (active) setUser(null);
          return;
        }
        const { data: favRows } = await supabase
          .from('user_favorites')
          .select('shop_id')
          .eq('user_id', sbUser.id);

        if (!active) return;
        setUser({
          id: sbUser.id,
          name: sbUser.user_metadata?.name || sbUser.email?.split('@')[0] || 'Usuario',
          email: sbUser.email,
          favoriteShopIds: (favRows || []).map((r) => r.shop_id)
        });
        setIsGuest(false);
        sessionStorage.removeItem(GUEST_STORAGE_KEY);
      }

      supabase.auth
        .getSession()
        .then(({ data }) => hydrateSupabaseUser(data?.session?.user || null))
        .finally(() => {
          if (active) setLoading(false);
        });

      const {
        data: { subscription }
      } = supabase.auth.onAuthStateChange((_event, session) => {
        hydrateSupabaseUser(session?.user || null);
      });

      return () => {
        active = false;
        subscription.unsubscribe();
      };
    }

    // Local / Render Express API mode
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
    if (BACKEND_MODE === 'static') {
      throw new Error(
        'Para crear cuentas en GitHub Pages, configurá VITE_SUPABASE_URL y VITE_SUPABASE_ANON_KEY en los Secrets del repositorio.'
      );
    }

    if (BACKEND_MODE === 'supabase' && supabase) {
      const { data, error } = await supabase.auth.signUp({
        email: email.trim().toLowerCase(),
        password,
        options: { data: { name: name.trim() } }
      });
      if (error) throw new Error(error.message);
      if (!data.session) {
        throw new Error('Cuenta creada. Revisá tu correo para confirmarla o desactivá la confirmación en Supabase Auth.');
      }
      const u = {
        id: data.user.id,
        name: name.trim(),
        email: data.user.email,
        favoriteShopIds: []
      };
      setUser(u);
      setIsGuest(false);
      return u;
    }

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
    if (BACKEND_MODE === 'static') {
      throw new Error(
        'Para iniciar sesión en GitHub Pages, configurá VITE_SUPABASE_URL y VITE_SUPABASE_ANON_KEY en los Secrets del repositorio.'
      );
    }

    if (BACKEND_MODE === 'supabase' && supabase) {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: email.trim().toLowerCase(),
        password
      });
      if (error) throw new Error('Correo o contraseña incorrectos.');
      const { data: favRows } = await supabase
        .from('user_favorites')
        .select('shop_id')
        .eq('user_id', data.user.id);
      const u = {
        id: data.user.id,
        name: data.user.user_metadata?.name || data.user.email?.split('@')[0] || 'Usuario',
        email: data.user.email,
        favoriteShopIds: (favRows || []).map((r) => r.shop_id)
      };
      setUser(u);
      setIsGuest(false);
      return u;
    }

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

  async function logout() {
    if (BACKEND_MODE === 'supabase' && supabase) {
      await supabase.auth.signOut();
    }
    setStoredToken(null);
    setUser(null);
    setIsGuest(false);
    sessionStorage.removeItem(GUEST_STORAGE_KEY);
  }

  async function toggleFavorite(shopId) {
    if (!user) return null;

    if (BACKEND_MODE === 'supabase' && supabase) {
      const current = Array.isArray(user.favoriteShopIds) ? user.favoriteShopIds : [];
      const exists = current.includes(shopId);
      if (exists) {
        await supabase
          .from('user_favorites')
          .delete()
          .eq('user_id', user.id)
          .eq('shop_id', shopId);
        const next = current.filter((id) => id !== shopId);
        setUser((prev) => (prev ? { ...prev, favoriteShopIds: next } : prev));
        return next;
      } else {
        await supabase
          .from('user_favorites')
          .insert({ user_id: user.id, shop_id: shopId });
        const next = [shopId, ...current];
        setUser((prev) => (prev ? { ...prev, favoriteShopIds: next } : prev));
        return next;
      }
    }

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
        backendMode: BACKEND_MODE,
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
