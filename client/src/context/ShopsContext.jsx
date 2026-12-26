import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import { apiRequest } from '../services/api';
import { useAuth } from './AuthContext';

const NOTIF_STORAGE_KEY = 'mapa_comodoro_notifs';
const ShopsContext = createContext(null);

export function ShopsProvider({ children }) {
  const { favoriteIds } = useAuth();
  const favoriteIdsRef = useRef(favoriteIds);
  favoriteIdsRef.current = favoriteIds;

  const [shops, setShops] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [wsStatus, setWsStatus] = useState('connecting');
  const [onlineCount, setOnlineCount] = useState(1);
  const [lastEventMessage, setLastEventMessage] = useState('');
  const [notificationsEnabled, setNotificationsEnabled] = useState(
    () => localStorage.getItem(NOTIF_STORAGE_KEY) === '1'
  );
  const notifEnabledRef = useRef(notificationsEnabled);
  notifEnabledRef.current = notificationsEnabled;

  const reconnectTimerRef = useRef(null);

  async function fetchShops() {
    try {
      setError('');
      const data = await apiRequest('/api/shops');
      setShops(data.shops || []);
    } catch (err) {
      setError(err.message || 'No se pudieron cargar las tiendas.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    fetchShops();
  }, []);

  async function toggleNotifications() {
    if (notificationsEnabled) {
      setNotificationsEnabled(false);
      localStorage.setItem(NOTIF_STORAGE_KEY, '0');
      return false;
    }
    if (!('Notification' in window)) {
      setLastEventMessage('Tu navegador no soporta notificaciones.');
      return false;
    }
    const perm =
      Notification.permission === 'granted'
        ? 'granted'
        : await Notification.requestPermission();
    if (perm === 'granted') {
      setNotificationsEnabled(true);
      localStorage.setItem(NOTIF_STORAGE_KEY, '1');
      setLastEventMessage('Avisos de favoritos activados');
      return true;
    }
    setLastEventMessage('Permiso de notificaciones denegado');
    return false;
  }

  useEffect(() => {
    let socket = null;
    let unmounted = false;

    function maybeNotifyFavorite(updatedShop) {
      if (!notifEnabledRef.current) return;
      if (!favoriteIdsRef.current.includes(updatedShop.id)) return;
      if (!('Notification' in window) || Notification.permission !== 'granted') return;

      const body = updatedShop.promoText
        ? `Promo en vivo: ${updatedShop.promoText}`
        : updatedShop.isOpen
          ? 'Acaba de abrir ahora en Mapa Comodoro.'
          : 'Actualizó su información.';

      try {
        new Notification(updatedShop.name, { body, icon: '/icon.svg' });
      } catch {
        // Ignore notification errors on restricted mobile contexts
      }
    }

    function connect() {
      if (unmounted) return;
      setWsStatus('connecting');
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const wsUrl = `${protocol}//${window.location.host}/ws`;
      socket = new WebSocket(wsUrl);

      socket.onopen = () => {
        if (!unmounted) setWsStatus('connected');
      };

      socket.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data);
          if (msg.type === 'presence') {
            setOnlineCount(msg.payload?.onlineCount || 1);
          } else if (msg.type === 'shop:created') {
            const created = msg.payload;
            setShops((prev) => {
              if (prev.some((s) => s.id === created.id)) return prev;
              return [created, ...prev];
            });
            setLastEventMessage(`Nuevo emprendimiento: ${created.name}`);
          } else if (msg.type === 'shop:updated') {
            const updated = msg.payload;
            setShops((prev) => prev.map((s) => (s.id === updated.id ? updated : s)));
            setLastEventMessage(`Actualizado: ${updated.name}`);
            maybeNotifyFavorite(updated);
          } else if (msg.type === 'shop:deleted') {
            const deletedId = msg.payload?.id;
            setShops((prev) => prev.filter((s) => s.id !== deletedId));
            setLastEventMessage('Se eliminó un emprendimiento del mapa');
          }
        } catch {
          // Ignore malformed ws messages
        }
      };

      socket.onclose = () => {
        if (unmounted) return;
        setWsStatus('disconnected');
        reconnectTimerRef.current = setTimeout(connect, 2500);
      };

      socket.onerror = () => {
        socket.close();
      };
    }

    connect();

    return () => {
      unmounted = true;
      if (reconnectTimerRef.current) clearTimeout(reconnectTimerRef.current);
      if (socket) socket.close();
    };
  }, []);

  async function createShop(payload) {
    const data = await apiRequest('/api/shops', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
    setShops((prev) => (prev.some((s) => s.id === data.shop.id) ? prev : [data.shop, ...prev]));
    return data.shop;
  }

  async function updateShop(id, payload) {
    const data = await apiRequest(`/api/shops/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload)
    });
    setShops((prev) => prev.map((s) => (s.id === data.shop.id ? data.shop : s)));
    return data.shop;
  }

  async function claimShop(id) {
    const data = await apiRequest(`/api/shops/${id}/claim`, {
      method: 'POST'
    });
    setShops((prev) => prev.map((s) => (s.id === data.shop.id ? data.shop : s)));
    return data.shop;
  }

  async function toggleShopStatus(id, isOpen, statusNote) {
    const data = await apiRequest(`/api/shops/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ isOpen, ...(typeof statusNote === 'string' ? { statusNote } : {}) })
    });
    setShops((prev) => prev.map((s) => (s.id === data.shop.id ? data.shop : s)));
    return data.shop;
  }

  async function updateShopPromo(id, promoText, durationHours) {
    const data = await apiRequest(`/api/shops/${id}/promo`, {
      method: 'PATCH',
      body: JSON.stringify({ promoText, durationHours })
    });
    setShops((prev) => prev.map((s) => (s.id === data.shop.id ? data.shop : s)));
    return data.shop;
  }

  async function addReview(id, { rating, comment }) {
    const data = await apiRequest(`/api/shops/${id}/reviews`, {
      method: 'POST',
      body: JSON.stringify({ rating, comment })
    });
    setShops((prev) => prev.map((s) => (s.id === data.shop.id ? data.shop : s)));
    return data.shop;
  }

  async function reportShop(id, payload) {
    return apiRequest(`/api/shops/${id}/report`, {
      method: 'POST',
      body: JSON.stringify(payload)
    });
  }

  function trackShopMetric(id, metric) {
    apiRequest(`/api/shops/${id}/track`, {
      method: 'POST',
      body: JSON.stringify({ metric })
    })
      .then((data) => {
        if (data?.stats) {
          setShops((prev) =>
            prev.map((s) => (s.id === id ? { ...s, stats: data.stats } : s))
          );
        }
      })
      .catch(() => {
        // Non-blocking analytics
      });
  }

  async function deleteShop(id) {
    await apiRequest(`/api/shops/${id}`, { method: 'DELETE' });
    setShops((prev) => prev.filter((s) => s.id !== id));
  }

  return (
    <ShopsContext.Provider
      value={{
        shops,
        loading,
        error,
        wsStatus,
        onlineCount,
        lastEventMessage,
        notificationsEnabled,
        toggleNotifications,
        refreshShops: fetchShops,
        createShop,
        updateShop,
        claimShop,
        toggleShopStatus,
        updateShopPromo,
        addReview,
        reportShop,
        trackShopMetric,
        deleteShop
      }}
    >
      {children}
    </ShopsContext.Provider>
  );
}

export function useShops() {
  const ctx = useContext(ShopsContext);
  if (!ctx) throw new Error('useShops debe usarse dentro de ShopsProvider');
  return ctx;
}
