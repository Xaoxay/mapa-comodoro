import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useAuth } from './context/AuthContext';
import { useShops } from './context/ShopsContext';
import {
  BARRIO_CENTERS,
  getCategoryLabel,
  getDistanceKm,
  getSmartSearchScore,
  isPromoActive
} from './constants/comodoro';
import { fetchStreetRoute } from './services/routing';
import AuthGateModal from './components/AuthGateModal';
import HeaderBar from './components/HeaderBar';
import SidebarList from './components/SidebarList';
import CityMap from './components/CityMap';
import ShopDetailPanel from './components/ShopDetailPanel';
import ShopFormModal from './components/ShopFormModal';

export default function App() {
  const { user, loading: authLoading, hasChosenSession, favoriteIds, toggleFavorite } = useAuth();
  const {
    shops,
    loading: shopsLoading,
    error: shopsError,
    lastEventMessage,
    createShop,
    updateShop,
    claimShop,
    toggleShopStatus,
    updateShopPromo,
    addReview,
    reportShop,
    trackShopMetric,
    deleteShop
  } = useShops();

  const initialParams = useMemo(() => new URLSearchParams(window.location.search), []);

  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState(() => initialParams.get('cat') || 'all');
  const [barrioFilter, setBarrioFilter] = useState(() => initialParams.get('barrio') || 'all');
  const [onlyOpen, setOnlyOpen] = useState(false);
  const [onlyPromos, setOnlyPromos] = useState(false);
  const [onlyDelivery, setOnlyDelivery] = useState(false);
  const [onlyMercadoPago, setOnlyMercadoPago] = useState(false);
  const [activeTab, setActiveTab] = useState('all');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  const [userLocation, setUserLocation] = useState(null);
  const [locateTick, setLocateTick] = useState(0);
  const [locating, setLocating] = useState(false);
  const [locationError, setLocationError] = useState('');
  const [activeRoute, setActiveRoute] = useState(null);
  const [routeLoading, setRouteLoading] = useState(false);

  const [selectedShopId, setSelectedShopId] = useState(() => initialParams.get('shop') || null);
  const [filterFocusTick, setFilterFocusTick] = useState(0);
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [showShopForm, setShowShopForm] = useState(false);
  const [editingShop, setEditingShop] = useState(null);
  const [formDraft, setFormDraft] = useState(null);
  const [pickingLocation, setPickingLocation] = useState(false);
  const lastTrackedViewIdRef = useRef(null);

  const selectedShop = useMemo(
    () => shops.find((s) => s.id === selectedShopId) || null,
    [shops, selectedShopId]
  );

  // Sync shareable URL + dynamic SEO title
  useEffect(() => {
    const url = new URL(window.location.href);
    if (selectedShopId) url.searchParams.set('shop', selectedShopId);
    else url.searchParams.delete('shop');

    if (barrioFilter !== 'all') url.searchParams.set('barrio', barrioFilter);
    else url.searchParams.delete('barrio');

    if (categoryFilter !== 'all') url.searchParams.set('cat', categoryFilter);
    else url.searchParams.delete('cat');

    window.history.replaceState({}, '', url);

    if (selectedShop) {
      document.title = `${selectedShop.name} (${selectedShop.barrio || 'Comodoro'}) — Mapa Comodoro`;
    } else if (barrioFilter !== 'all' || categoryFilter !== 'all') {
      const catPart = categoryFilter !== 'all' ? getCategoryLabel(categoryFilter) : 'Tiendas';
      const barrioPart = barrioFilter !== 'all' ? ` en ${barrioFilter}` : '';
      document.title = `${catPart}${barrioPart} — Mapa Comodoro`;
    } else {
      document.title = 'Mapa Comodoro — Tiendas y Emprendimientos en Tiempo Real';
    }
  }, [selectedShopId, selectedShop, barrioFilter, categoryFilter]);

  // Track views when a user opens a shop detail panel
  useEffect(() => {
    if (selectedShopId && lastTrackedViewIdRef.current !== selectedShopId) {
      lastTrackedViewIdRef.current = selectedShopId;
      trackShopMetric(selectedShopId, 'views');
    }
  }, [selectedShopId]);

  const myShops = useMemo(() => {
    if (!user) return [];
    return shops.filter((s) => s.ownerId === user.id);
  }, [shops, user]);

  const favoriteShops = useMemo(() => {
    if (!user || favoriteIds.length === 0) return [];
    const set = new Set(favoriteIds);
    return shops.filter((s) => set.has(s.id));
  }, [shops, user, favoriteIds]);

  // Reference point for proximity search & routing:
  // Uses GPS when enabled, or the selected Comodoro barrio (fallback: Centro) when searching
  const referencePoint = useMemo(() => {
    if (userLocation) {
      return { lat: userLocation.lat, lng: userLocation.lng, label: 'tu ubicación' };
    }
    if (barrioFilter !== 'all' && BARRIO_CENTERS[barrioFilter]) {
      return { ...BARRIO_CENTERS[barrioFilter], label: barrioFilter };
    }
    return { ...BARRIO_CENTERS.Centro, label: 'Centro' };
  }, [userLocation, barrioFilter]);

  const shouldRankByProximity = Boolean(userLocation || searchQuery.trim());

  const filteredShops = useMemo(() => {
    let base = shops;
    if (activeTab === 'mine' && user) base = myShops;
    else if (activeTab === 'favorites' && user) base = favoriteShops;

    const hasQuery = Boolean(searchQuery.trim());
    const matched = base
      .map((shop) => {
        if (categoryFilter !== 'all' && shop.category !== categoryFilter) return null;
        if (barrioFilter !== 'all' && shop.barrio.toLowerCase() !== barrioFilter.toLowerCase()) {
          return null;
        }
        if (onlyOpen && !shop.isOpen) return null;
        if (onlyPromos && !isPromoActive(shop)) return null;
        if (onlyDelivery && !shop.hasDelivery && shop.businessType !== 'delivery') return null;
        if (onlyMercadoPago && !shop.acceptsMercadoPago) return null;

        const searchScore = hasQuery ? getSmartSearchScore(shop, searchQuery) : 2;
        if (searchScore === 0) return null;

        return {
          ...shop,
          _searchScore: searchScore,
          _distanceKm: shouldRankByProximity
            ? getDistanceKm(referencePoint.lat, referencePoint.lng, shop.lat, shop.lng)
            : undefined
        };
      })
      .filter(Boolean);

    // If there are direct matches (tier 2, e.g. real heladerías for "heladria"), show those first;
    // within the same relevance tier, sort by closest distance!
    if (hasQuery || shouldRankByProximity) {
      matched.sort((a, b) => {
        if (hasQuery && b._searchScore !== a._searchScore) {
          return b._searchScore - a._searchScore;
        }
        return (a._distanceKm ?? Infinity) - (b._distanceKm ?? Infinity);
      });
    }
    return matched;
  }, [
    shops,
    myShops,
    favoriteShops,
    activeTab,
    user,
    categoryFilter,
    barrioFilter,
    onlyOpen,
    onlyPromos,
    onlyDelivery,
    onlyMercadoPago,
    searchQuery,
    shouldRankByProximity,
    referencePoint
  ]);

  const selectedDistanceKm = useMemo(() => {
    if (!selectedShop || !shouldRankByProximity) return undefined;
    return getDistanceKm(
      referencePoint.lat,
      referencePoint.lng,
      selectedShop.lat,
      selectedShop.lng
    );
  }, [selectedShop, shouldRankByProximity, referencePoint]);

  async function computeRouteToShop(shop, mode = 'driving', overrideOrigin = null) {
    setRouteLoading(true);
    try {
      const origin = overrideOrigin || referencePoint;
      const route = await fetchStreetRoute({
        from: { lat: origin.lat, lng: origin.lng },
        to: { lat: shop.lat, lng: shop.lng },
        mode
      });
      setActiveRoute({
        ...route,
        from: { lat: origin.lat, lng: origin.lng },
        to: { lat: shop.lat, lng: shop.lng },
        fromLabel: origin.label,
        shopId: shop.id,
        shopName: shop.name
      });
    } finally {
      setRouteLoading(false);
    }
  }

  function handleShowRoute(shop) {
    // On mobile, close the detail sheet so the full street route is immediately visible
    if (window.innerWidth <= 860) {
      setSelectedShopId(null);
    }
    if (userLocation) {
      computeRouteToShop(shop, activeRoute?.mode || 'driving', {
        lat: userLocation.lat,
        lng: userLocation.lng,
        label: 'tu ubicación'
      });
      return;
    }
    if (navigator.geolocation) {
      setRouteLoading(true);
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const loc = { lat: pos.coords.latitude, lng: pos.coords.longitude };
          setUserLocation(loc);
          computeRouteToShop(shop, activeRoute?.mode || 'driving', {
            ...loc,
            label: 'tu ubicación'
          });
        },
        () => {
          computeRouteToShop(shop, activeRoute?.mode || 'driving', referencePoint);
        },
        { enableHighAccuracy: true, timeout: 4000 }
      );
    } else {
      computeRouteToShop(shop, activeRoute?.mode || 'driving', referencePoint);
    }
  }

  const handleChangeRouteMode = useCallback(
    (nextMode) => {
      if (!activeRoute) return;
      const targetShop = shops.find((s) => s.id === activeRoute.shopId);
      if (!targetShop) return;
      computeRouteToShop(targetShop, nextMode, {
        ...activeRoute.from,
        label: activeRoute.fromLabel
      });
    },
    [activeRoute, shops]
  );

  const handleClearRoute = useCallback(() => {
    setActiveRoute(null);
  }, []);

  function requestCurrentPosition({ highAccuracy = true, timeout = 10000, maximumAge = 30000 } = {}) {
    return new Promise((resolve, reject) => {
      navigator.geolocation.getCurrentPosition(resolve, reject, {
        enableHighAccuracy: highAccuracy,
        timeout,
        maximumAge
      });
    });
  }

  async function locateUser({ allowToggleOff = false } = {}) {
    setLocationError('');

    if (allowToggleOff && userLocation) {
      setUserLocation(null);
      return;
    }

    if (!navigator.geolocation) {
      setLocationError('Tu navegador no soporta geolocalización.');
      return;
    }

    if (
      window.location.protocol !== 'https:' &&
      window.location.hostname !== 'localhost' &&
      window.location.hostname !== '127.0.0.1'
    ) {
      setLocationError('La ubicación GPS requiere abrir la app con HTTPS.');
      return;
    }

    setLocating(true);
    try {
      let pos;
      try {
        // Stage 1: Accurate GPS fix
        pos = await requestCurrentPosition({
          highAccuracy: true,
          timeout: 8000,
          maximumAge: 30000
        });
      } catch (firstErr) {
        if (firstErr?.code === 1) {
          // PERMISSION_DENIED — do not retry
          throw firstErr;
        }
        // Stage 2: Fast Wi-Fi / cell-tower fallback for indoors
        pos = await requestCurrentPosition({
          highAccuracy: false,
          timeout: 12000,
          maximumAge: 60000
        });
      }

      const nextLoc = {
        lat: pos.coords.latitude,
        lng: pos.coords.longitude,
        accuracy: Math.round(pos.coords.accuracy || 0)
      };
      setUserLocation(nextLoc);
      setLocateTick((t) => t + 1);
    } catch (err) {
      if (err?.code === 1) {
        setLocationError('Permiso de ubicación denegado. Habilitalo en el candado del navegador.');
      } else if (err?.code === 2) {
        setLocationError('No se pudo detectar señal GPS. Activá la ubicación del dispositivo.');
      } else {
        setLocationError('Tardó demasiado en obtener tu ubicación. Probá nuevamente.');
      }
    } finally {
      setLocating(false);
    }
  }

  const handleToggleNearMe = useCallback(() => {
    locateUser({ allowToggleOff: true });
  }, [userLocation]);

  const handleCenterOnMe = useCallback(() => {
    locateUser({ allowToggleOff: false });
  }, [userLocation]);

  async function handleToggleFavorite(shopId) {
    if (!user) {
      setShowAuthModal(true);
      return;
    }
    await toggleFavorite(shopId);
  }

  async function handleClaimShop(shopId) {
    if (!user) {
      setShowAuthModal(true);
      return;
    }
    await claimShop(shopId);
  }

  async function handleAddReview(shopId, payload) {
    if (!user) {
      setShowAuthModal(true);
      return;
    }
    await addReview(shopId, payload);
  }

  function handleOpenCreateShop() {
    if (!user) {
      setShowAuthModal(true);
      return;
    }
    setEditingShop(null);
    setFormDraft(null);
    setShowShopForm(true);
  }

  function handleOpenEditShop(shop) {
    setEditingShop(shop);
    setFormDraft(null);
    setShowShopForm(true);
  }

  function handleStartPickOnMap(currentDraft) {
    setFormDraft(currentDraft);
    setShowShopForm(false);
    setPickingLocation(true);
  }

  const handleCategoryChange = useCallback(
    (nextCategory) => {
      setCategoryFilter(nextCategory);
      setActiveRoute(null);
      if (nextCategory !== 'all' && selectedShop && selectedShop.category !== nextCategory) {
        setSelectedShopId(null);
      }
      setFilterFocusTick((t) => t + 1);
    },
    [selectedShop]
  );

  const handleBarrioChange = useCallback((nextBarrio) => {
    setBarrioFilter(nextBarrio);
    setActiveRoute(null);
    setFilterFocusTick((t) => t + 1);
  }, []);

  const handleSelectShop = useCallback((shop) => {
    setSelectedShopId(shop.id);
  }, []);

  const handleCancelPicking = useCallback(() => {
    setPickingLocation(false);
    setShowShopForm(true);
  }, []);

  const handlePickCoordinates = useCallback(({ lat, lng }) => {
    setFormDraft((prev) => ({ ...(prev || {}), lat, lng }));
    setPickingLocation(false);
    setShowShopForm(true);
  }, []);

  async function handleSubmitShop(payload) {
    if (editingShop) {
      const updated = await updateShop(editingShop.id, payload);
      setSelectedShopId(updated.id);
    } else {
      const created = await createShop(payload);
      setSelectedShopId(created.id);
    }
    setShowShopForm(false);
    setEditingShop(null);
    setFormDraft(null);
  }

  async function handleDeleteShop(id) {
    await deleteShop(id);
    if (selectedShopId === id) setSelectedShopId(null);
  }

  return (
    <main
      className={`map-app-shell ${selectedShop ? 'has-detail' : ''} ${sidebarCollapsed ? 'sidebar-is-collapsed' : ''}`}
    >
      <CityMap
        shops={filteredShops}
        selectedShop={selectedShop}
        categoryFilter={categoryFilter}
        filterFocusTick={filterFocusTick}
        userLocation={userLocation}
        locateTick={locateTick}
        locating={locating}
        locationError={locationError}
        onClearLocationError={() => setLocationError('')}
        onCenterOnMe={handleCenterOnMe}
        activeRoute={activeRoute}
        routeLoading={routeLoading}
        onChangeRouteMode={handleChangeRouteMode}
        onClearRoute={handleClearRoute}
        onSelectShop={handleSelectShop}
        pickingLocation={pickingLocation}
        onPickCoordinates={handlePickCoordinates}
        onCancelPicking={handleCancelPicking}
        lastEventMessage={lastEventMessage}
      />

      <SidebarList
        shops={filteredShops}
        myShopsCount={myShops.length}
        favoritesCount={favoriteShops.length}
        favoriteIds={favoriteIds}
        isLoggedIn={Boolean(user)}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        activeTab={activeTab}
        onTabChange={setActiveTab}
        categoryFilter={categoryFilter}
        onCategoryChange={handleCategoryChange}
        barrioFilter={barrioFilter}
        onBarrioChange={handleBarrioChange}
        onlyOpen={onlyOpen}
        onOnlyOpenChange={setOnlyOpen}
        onlyPromos={onlyPromos}
        onOnlyPromosChange={setOnlyPromos}
        onlyDelivery={onlyDelivery}
        onOnlyDeliveryChange={setOnlyDelivery}
        onlyMercadoPago={onlyMercadoPago}
        onOnlyMercadoPagoChange={setOnlyMercadoPago}
        userLocation={userLocation}
        proximityLabel={shouldRankByProximity ? referencePoint.label : ''}
        locating={locating}
        locationError={locationError}
        onToggleNearMe={handleToggleNearMe}
        selectedShopId={selectedShopId}
        onSelectShop={(shop) => setSelectedShopId(shop.id)}
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed((c) => !c)}
        hasActiveRoute={Boolean(activeRoute)}
        loading={shopsLoading}
        error={shopsError}
      />

      <HeaderBar
        onOpenCreateShop={handleOpenCreateShop}
        onOpenAuthModal={() => setShowAuthModal(true)}
      />

      {selectedShop && (
        <ShopDetailPanel
          shop={selectedShop}
          distanceKm={selectedDistanceKm}
          isOwner={Boolean(user && selectedShop.ownerId === user.id)}
          isLoggedIn={Boolean(user)}
          currentUserName={user?.name}
          isFavorite={favoriteIds.includes(selectedShop.id)}
          onToggleFavorite={handleToggleFavorite}
          onShowRoute={handleShowRoute}
          routeLoading={routeLoading}
          onClaimShop={handleClaimShop}
          onAddReview={handleAddReview}
          onReportShop={reportShop}
          onTrackMetric={trackShopMetric}
          onClose={() => setSelectedShopId(null)}
          onEdit={handleOpenEditShop}
          onToggleStatus={toggleShopStatus}
          onUpdatePromo={updateShopPromo}
          onDelete={handleDeleteShop}
        />
      )}

      {!authLoading && (!hasChosenSession || showAuthModal) && (
        <AuthGateModal
          canClose={hasChosenSession}
          onClose={() => setShowAuthModal(false)}
        />
      )}

      {showShopForm && (
        <ShopFormModal
          initialShop={editingShop}
          draftValues={formDraft}
          onStartPickOnMap={handleStartPickOnMap}
          onSubmit={handleSubmitShop}
          onClose={() => {
            setShowShopForm(false);
            setEditingShop(null);
            setFormDraft(null);
          }}
        />
      )}
    </main>
  );
}
