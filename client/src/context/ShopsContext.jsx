import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import { apiRequest } from '../services/api';
import {
  BACKEND_MODE,
  normalizeShopObject,
  rowToShop,
  shopPayloadToRow,
  supabase
} from '../services/supabase';
import { useAuth } from './AuthContext';

const NOTIF_STORAGE_KEY = 'mapa_comodoro_notifs';
const ShopsContext = createContext(null);

export function ShopsProvider({ children }) {
  const { user, favoriteIds } = useAuth();
  const favoriteIdsRef = useRef(favoriteIds);
  favoriteIdsRef.current = favoriteIds;

  const [shops, setShops] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [wsStatus, setWsStatus] = useState(BACKEND_MODE === 'static' ? 'connected' : 'connecting');
  const [onlineCount, setOnlineCount] = useState(1);
  const [lastEventMessage, setLastEventMessage] = useState('');
  const [notificationsEnabled, setNotificationsEnabled] = useState(
    () => localStorage.getItem(NOTIF_STORAGE_KEY) === '1'
  );
  const notifEnabledRef = useRef(notificationsEnabled);
  notifEnabledRef.current = notificationsEnabled;

  const reconnectTimerRef = useRef(null);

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
      new Notification(updatedShop.name, { body, icon: `${import.meta.env.BASE_URL}icon.svg` });
    } catch {
      // ignore
    }
  }

  async function fetchShops() {
    try {
      setError('');

      if (BACKEND_MODE === 'static') {
        const res = await fetch(`${import.meta.env.BASE_URL}data/shops.json`);
        if (!res.ok) throw new Error('No se pudo cargar la base local de Comodoro Rivadavia.');
        const list = await res.json();
        setShops(list.map(normalizeShopObject));
        setWsStatus('connected');
        return;
      }

      if (BACKEND_MODE === 'supabase' && supabase) {
        const { data, error: sbErr } = await supabase
          .from('shops')
          .select('*')
          .order('name', { ascending: true });
        if (sbErr) throw new Error(sbErr.message);
        if (data && data.length > 0) {
          setShops(data.map(rowToShop));
        } else {
          // If Supabase table is empty, gracefully show the 135 Comodoro shops from static JSON
          const res = await fetch(`${import.meta.env.BASE_URL}data/shops.json`);
          if (res.ok) {
            const list = await res.json();
            setShops(list.map(normalizeShopObject));
          }
        }
        return;
      }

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

  // Real-time subscription (Supabase Realtime OR local WebSocket)
  useEffect(() => {
    if (BACKEND_MODE === 'static') {
      setWsStatus('connected');
      return;
    }

    if (BACKEND_MODE === 'supabase' && supabase) {
      setWsStatus('connecting');
      const channel = supabase
        .channel('mapa-comodoro-live', {
          config: { presence: { key: crypto.randomUUID() } }
        })
        .on(
          'postgres_changes',
          { event: 'INSERT', schema: 'public', table: 'shops' },
          (payload) => {
            const created = rowToShop(payload.new);
            setShops((prev) => (prev.some((s) => s.id === created.id) ? prev : [created, ...prev]));
            setLastEventMessage(`Nuevo emprendimiento: ${created.name}`);
          }
        )
        .on(
          'postgres_changes',
          { event: 'UPDATE', schema: 'public', table: 'shops' },
          (payload) => {
            const updated = rowToShop(payload.new);
            setShops((prev) => prev.map((s) => (s.id === updated.id ? updated : s)));
            setLastEventMessage(`Actualizado: ${updated.name}`);
            maybeNotifyFavorite(updated);
          }
        )
        .on(
          'postgres_changes',
          { event: 'DELETE', schema: 'public', table: 'shops' },
          (payload) => {
            const deletedId = payload.old?.id;
            setShops((prev) => prev.filter((s) => s.id !== deletedId));
            setLastEventMessage('Se eliminó un emprendimiento del mapa');
          }
        )
        .on('presence', { event: 'sync' }, () => {
          const state = channel.presenceState();
          setOnlineCount(Math.max(1, Object.keys(state).length));
        })
        .subscribe((status) => {
          if (status === 'SUBSCRIBED') {
            setWsStatus('connected');
            channel.track({ online_at: new Date().toISOString() });
          } else if (status === 'CLOSED' || status === 'CHANNEL_ERROR') {
            setWsStatus('disconnected');
          }
        });

      return () => {
        supabase.removeChannel(channel);
      };
    }

    let socket = null;
    let unmounted = false;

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
          // ignore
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
    if (BACKEND_MODE === 'supabase' && supabase) {
      if (!user) throw new Error('Iniciá sesión para publicar.');
      const row = {
        ...shopPayloadToRow(payload),
        owner_id: user.id,
        owner_name: user.name,
        verified: true
      };
      const { data, error: sbErr } = await supabase.from('shops').insert(row).select().single();
      if (sbErr) throw new Error(sbErr.message);
      const created = rowToShop(data);
      setShops((prev) => (prev.some((s) => s.id === created.id) ? prev : [created, ...prev]));
      return created;
    }

    const data = await apiRequest('/api/shops', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
    setShops((prev) => (prev.some((s) => s.id === data.shop.id) ? prev : [data.shop, ...prev]));
    return data.shop;
  }

  async function updateShop(id, payload) {
    if (BACKEND_MODE === 'supabase' && supabase) {
      const { data, error: sbErr } = await supabase
        .from('shops')
        .update(shopPayloadToRow(payload))
        .eq('id', id)
        .select()
        .single();
      if (sbErr) throw new Error(sbErr.message);
      const updated = rowToShop(data);
      setShops((prev) => prev.map((s) => (s.id === updated.id ? updated : s)));
      return updated;
    }

    const data = await apiRequest(`/api/shops/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload)
    });
    setShops((prev) => prev.map((s) => (s.id === data.shop.id ? data.shop : s)));
    return data.shop;
  }

  async function claimShop(id) {
    if (BACKEND_MODE === 'supabase' && supabase) {
      if (!user) throw new Error('Iniciá sesión para reclamar.');
      const { data, error: sbErr } = await supabase
        .from('shops')
        .update({
          owner_id: user.id,
          owner_name: user.name,
          verified: true,
          updated_at: new Date().toISOString()
        })
        .eq('id', id)
        .select()
        .single();
      if (sbErr) throw new Error(sbErr.message);
      const updated = rowToShop(data);
      setShops((prev) => prev.map((s) => (s.id === updated.id ? updated : s)));
      return updated;
    }

    const data = await apiRequest(`/api/shops/${id}/claim`, { method: 'POST' });
    setShops((prev) => prev.map((s) => (s.id === data.shop.id ? data.shop : s)));
    return data.shop;
  }

  async function toggleShopStatus(id, isOpen, statusNote) {
    if (BACKEND_MODE === 'supabase' && supabase) {
      const patch = {
        is_open: Boolean(isOpen),
        updated_at: new Date().toISOString()
      };
      if (typeof statusNote === 'string') patch.status_note = statusNote.trim().slice(0, 80);
      const { data, error: sbErr } = await supabase
        .from('shops')
        .update(patch)
        .eq('id', id)
        .select()
        .single();
      if (sbErr) throw new Error(sbErr.message);
      const updated = rowToShop(data);
      setShops((prev) => prev.map((s) => (s.id === updated.id ? updated : s)));
      return updated;
    }

    const data = await apiRequest(`/api/shops/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ isOpen, ...(typeof statusNote === 'string' ? { statusNote } : {}) })
    });
    setShops((prev) => prev.map((s) => (s.id === data.shop.id ? data.shop : s)));
    return data.shop;
  }

  async function updateShopPromo(id, promoText, durationHours) {
    if (BACKEND_MODE === 'supabase' && supabase) {
      const cleanPromo = String(promoText || '').trim().slice(0, 120);
      const promoExpiresAt =
        cleanPromo && Number.isFinite(durationHours) && durationHours > 0
          ? new Date(Date.now() + durationHours * 3600 * 1000).toISOString()
          : null;
      const { data, error: sbErr } = await supabase
        .from('shops')
        .update({
          promo_text: cleanPromo,
          promo_expires_at: promoExpiresAt,
          updated_at: new Date().toISOString()
        })
        .eq('id', id)
        .select()
        .single();
      if (sbErr) throw new Error(sbErr.message);
      const updated = rowToShop(data);
      setShops((prev) => prev.map((s) => (s.id === updated.id ? updated : s)));
      return updated;
    }

    const data = await apiRequest(`/api/shops/${id}/promo`, {
      method: 'PATCH',
      body: JSON.stringify({ promoText, durationHours })
    });
    setShops((prev) => prev.map((s) => (s.id === data.shop.id ? data.shop : s)));
    return data.shop;
  }

  async function addReview(id, { rating, comment }) {
    if (BACKEND_MODE === 'supabase' && supabase) {
      if (!user) throw new Error('Iniciá sesión para calificar.');
      const currentShop = shops.find((s) => s.id === id);
      const existing = Array.isArray(currentShop?.reviews) ? currentShop.reviews : [];
      const nextReviews = [
        {
          id: crypto.randomUUID(),
          userId: user.id,
          userName: user.name,
          rating: Number(rating),
          comment: String(comment || '').trim().slice(0, 280),
          createdAt: new Date().toISOString()
        },
        ...existing.filter((r) => r.userId !== user.id)
      ];
      const { data, error: sbErr } = await supabase
        .from('shops')
        .update({ reviews: nextReviews, updated_at: new Date().toISOString() })
        .eq('id', id)
        .select()
        .single();
      if (sbErr) throw new Error(sbErr.message);
      const updated = rowToShop(data);
      setShops((prev) => prev.map((s) => (s.id === updated.id ? updated : s)));
      return updated;
    }

    const data = await apiRequest(`/api/shops/${id}/reviews`, {
      method: 'POST',
      body: JSON.stringify({ rating, comment })
    });
    setShops((prev) => prev.map((s) => (s.id === data.shop.id ? data.shop : s)));
    return data.shop;
  }

  async function reportShop(id, payload) {
    if (BACKEND_MODE === 'static') {
      return { ok: true };
    }
    if (BACKEND_MODE === 'supabase' && supabase) {
      const shop = shops.find((s) => s.id === id);
      const { error: sbErr } = await supabase.from('shop_reports').insert({
        shop_id: id,
        shop_name: shop?.name || 'Comercio',
        reason: payload.reason,
        details: payload.details || '',
        reporter_name: payload.reporterName || 'Vecino de Comodoro'
      });
      if (sbErr) throw new Error(sbErr.message);
      return { ok: true };
    }
    return apiRequest(`/api/shops/${id}/report`, {
      method: 'POST',
      body: JSON.stringify(payload)
    });
  }

  function trackShopMetric(id, metric) {
    if (BACKEND_MODE !== 'api') return;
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
      .catch(() => {});
  }

  async function deleteShop(id) {
    if (BACKEND_MODE === 'supabase' && supabase) {
      const { error: sbErr } = await supabase.from('shops').delete().eq('id', id);
      if (sbErr) throw new Error(sbErr.message);
      setShops((prev) => prev.filter((s) => s.id !== id));
      return;
    }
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
