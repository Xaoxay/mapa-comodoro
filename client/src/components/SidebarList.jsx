import React, { useRef, useState } from 'react';
import {
  BadgeCheck,
  Bell,
  BellRing,
  ChevronDown,
  ChevronUp,
  CreditCard,
  Heart,
  LocateFixed,
  MapPin,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  Star,
  Store,
  Tag,
  Truck,
  X
} from 'lucide-react';
import {
  BARRIOS_COMODORO,
  CATEGORIES,
  formatDistance,
  formatPromoCountdown,
  getCategoryMeta,
  isPromoActive
} from '../constants/comodoro';
import { useShops } from '../context/ShopsContext';

export default function SidebarList({
  shops,
  myShopsCount,
  favoritesCount,
  favoriteIds,
  isLoggedIn,
  searchQuery,
  onSearchChange,
  activeTab,
  onTabChange,
  categoryFilter,
  onCategoryChange,
  barrioFilter,
  onBarrioChange,
  onlyOpen,
  onOnlyOpenChange,
  onlyPromos,
  onOnlyPromosChange,
  onlyDelivery,
  onOnlyDeliveryChange,
  onlyMercadoPago,
  onOnlyMercadoPagoChange,
  userLocation,
  proximityLabel,
  locating,
  locationError,
  onToggleNearMe,
  selectedShopId,
  onSelectShop,
  collapsed,
  onToggleCollapse,
  hasActiveRoute,
  loading,
  error
}) {
  const { wsStatus, onlineCount, notificationsEnabled, toggleNotifications } = useShops();
  // Mobile bottom-sheet snap state: 'peek' | 'half' | 'full'
  const [sheetSnap, setSheetSnap] = useState('peek');
  const dragStartYRef = useRef(null);

  React.useEffect(() => {
    if (hasActiveRoute) {
      setSheetSnap('peek');
    }
  }, [hasActiveRoute]);

  const statusText =
    wsStatus === 'connected'
      ? `En vivo · ${onlineCount} conectado${onlineCount === 1 ? '' : 's'}`
      : 'Reconectando...';

  function cycleSheetSnap() {
    setSheetSnap((prev) => (prev === 'peek' ? 'half' : prev === 'half' ? 'full' : 'peek'));
  }

  function handleSheetTouchStart(e) {
    dragStartYRef.current = e.touches[0].clientY;
  }

  function handleSheetTouchEnd(e) {
    if (dragStartYRef.current == null) return;
    const deltaY = e.changedTouches[0].clientY - dragStartYRef.current;
    dragStartYRef.current = null;
    if (Math.abs(deltaY) < 28) return;
    if (deltaY < 0) {
      // Swiped up -> expand
      setSheetSnap((prev) => (prev === 'peek' ? 'half' : 'full'));
    } else {
      // Swiped down -> collapse
      setSheetSnap((prev) => (prev === 'full' ? 'half' : 'peek'));
    }
  }

  return (
    <>
      {collapsed && (
        <button
          type="button"
          className="explorer-reopen-btn"
          onClick={onToggleCollapse}
          aria-label="Mostrar panel de exploración"
        >
          <PanelLeftOpen size={17} />
          Explorar ({shops.length})
        </button>
      )}

      <aside
        className={`explorer-panel sheet-snap-${sheetSnap} ${collapsed ? 'is-collapsed' : ''}`}
      >
        <div
          className="mobile-sheet-handle-area"
          onTouchStart={handleSheetTouchStart}
          onTouchEnd={handleSheetTouchEnd}
          onClick={cycleSheetSnap}
          role="button"
          tabIndex={0}
          aria-label="Deslizar o tocar para expandir o contraer lista"
        >
          <span className="mobile-sheet-pill" />
          <div className="mobile-sheet-summary">
            <span>
              {shops.length} {shops.length === 1 ? 'lugar' : 'lugares'}
              {proximityLabel ? ` · cerca de ${proximityLabel}` : ' en Comodoro'}
            </span>
            <span className="mobile-sheet-chevron">
              {sheetSnap === 'full' ? <ChevronDown size={15} /> : <ChevronUp size={15} />}
            </span>
          </div>
        </div>

        <div className="explorer-header">
          <div className="brand-lockup">
            <div className="brand-mark" aria-hidden="true">
              <MapPin size={19} />
            </div>
            <div>
              <h1 className="brand-title">Mapa Comodoro</h1>
              <div className="live-indicator">
                <span className={`live-dot ${wsStatus !== 'connected' ? 'reconnecting' : ''}`} />
                <span>{statusText}</span>
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
            <button
              type="button"
              className={`btn-ghost btn-icon ${notificationsEnabled ? 'btn-notif-active' : ''}`}
              onClick={toggleNotifications}
              title={
                notificationsEnabled
                  ? 'Avisos de favoritos activados'
                  : 'Activar avisos de favoritos'
              }
              aria-label="Activar o desactivar avisos de favoritos"
            >
              {notificationsEnabled ? <BellRing size={16} /> : <Bell size={16} />}
            </button>
            <button
              type="button"
              className="btn-ghost btn-icon"
              onClick={onToggleCollapse}
              title="Ocultar panel"
              aria-label="Ocultar panel"
            >
              <PanelLeftClose size={17} />
            </button>
          </div>
        </div>

        <div className="explorer-search-wrap">
          <div className="search-input-box">
            <span className="search-input-icon">
              <Search size={16} />
            </span>
            <input
              type="search"
              value={searchQuery}
              onFocus={() => {
                if (sheetSnap === 'peek') setSheetSnap('half');
              }}
              onChange={(e) => {
                onSearchChange(e.target.value);
                if (e.target.value.trim() && sheetSnap === 'peek') setSheetSnap('half');
              }}
              placeholder="¿Qué buscás? Ej: farmacia, café, ferretería..."
              aria-label="Buscar tiendas o productos cercanos"
            />
            {searchQuery && (
              <button
                type="button"
                className="search-clear-btn"
                onClick={() => onSearchChange('')}
                aria-label="Limpiar búsqueda"
              >
                <X size={14} />
              </button>
            )}
          </div>
        </div>

        <div className="category-chips-scroll" role="tablist" aria-label="Categorías">
          <button
            type="button"
            className={`cat-chip ${categoryFilter === 'all' ? 'is-active' : ''}`}
            onClick={() => onCategoryChange('all')}
          >
            Todos
          </button>
          {CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              type="button"
              className={`cat-chip ${categoryFilter === cat.id ? 'is-active' : ''}`}
              onClick={() => onCategoryChange(cat.id)}
            >
              {cat.label}
            </button>
          ))}
        </div>

        <div className="explorer-subfilters">
          <select
            className="barrio-select"
            value={barrioFilter}
            onChange={(e) => onBarrioChange(e.target.value)}
            aria-label="Filtrar por barrio"
          >
            <option value="all">Todos los barrios</option>
            {BARRIOS_COMODORO.map((b) => (
              <option key={b} value={b}>
                {b}
              </option>
            ))}
          </select>

          <button
            type="button"
            className={`near-me-pill ${userLocation ? 'is-active' : ''}`}
            onClick={onToggleNearMe}
            disabled={locating}
            title="Ordenar por cercanía a tu ubicación"
          >
            <LocateFixed size={14} />
            {locating ? 'Ubicando...' : 'Cerca de mí'}
          </button>
        </div>

        <div className="explorer-quick-toggles">
          <button
            type="button"
            className={`open-toggle-pill ${onlyOpen ? 'is-active' : ''}`}
            onClick={() => onOnlyOpenChange(!onlyOpen)}
          >
            Abiertos
          </button>
          <button
            type="button"
            className={`promo-toggle-pill ${onlyPromos ? 'is-active' : ''}`}
            onClick={() => onOnlyPromosChange(!onlyPromos)}
          >
            <Tag size={12} />
            Promos
          </button>
          <button
            type="button"
            className={`extra-toggle-pill ${onlyDelivery ? 'is-active' : ''}`}
            onClick={() => onOnlyDeliveryChange(!onlyDelivery)}
          >
            <Truck size={12} />
            Envíos
          </button>
          <button
            type="button"
            className={`extra-toggle-pill ${onlyMercadoPago ? 'is-active' : ''}`}
            onClick={() => onOnlyMercadoPagoChange(!onlyMercadoPago)}
          >
            <CreditCard size={12} />
            MP
          </button>
        </div>

        {locationError && (
          <div style={{ padding: '0 16px 8px' }}>
            <div className="error-box" style={{ fontSize: '12px', padding: '7px 10px' }}>
              {locationError}
            </div>
          </div>
        )}

        {isLoggedIn && (
          <div className="segmented-tabs segmented-tabs-3">
            <button
              type="button"
              className={activeTab === 'all' ? 'is-active' : ''}
              onClick={() => onTabChange('all')}
            >
              Explorar
            </button>
            <button
              type="button"
              className={activeTab === 'favorites' ? 'is-active' : ''}
              onClick={() => onTabChange('favorites')}
            >
              Favoritos ({favoritesCount})
            </button>
            <button
              type="button"
              className={activeTab === 'mine' ? 'is-active' : ''}
              onClick={() => onTabChange('mine')}
            >
              Mías ({myShopsCount})
            </button>
          </div>
        )}

        <div className="list-meta-bar">
          <span>
            {shops.length} {shops.length === 1 ? 'resultado' : 'resultados'}
          </span>
          <span>
            {proximityLabel ? `Más cercanos a ${proximityLabel}` : 'Comodoro Rivadavia'}
          </span>
        </div>

        <div className="shop-list">
          {loading && <div className="empty-state">Cargando emprendimientos...</div>}
          {error && <div className="error-box">{error}</div>}
          {!loading && !error && shops.length === 0 && (
            <div className="empty-state">
              <div className="empty-state-icon">
                <Store size={20} />
              </div>
              <strong>
                {activeTab === 'mine'
                  ? 'Todavía no publicaste tiendas'
                  : activeTab === 'favorites'
                    ? 'Aún no guardaste favoritos'
                    : 'Sin resultados por aquí'}
              </strong>
              <span style={{ fontSize: '12.5px' }}>
                {activeTab === 'mine'
                  ? 'Usá el botón "Publicar" arriba a la derecha o reclamá tu local en el mapa.'
                  : activeTab === 'favorites'
                    ? 'Tocá el corazón en cualquier tienda para guardarla acá.'
                    : 'Probá limpiando los filtros o buscando otro barrio.'}
              </span>
            </div>
          )}

          {shops.map((shop) => {
            const meta = getCategoryMeta(shop.category);
            const isFav = favoriteIds.includes(shop.id);
            const activePromo = isPromoActive(shop);
            const countdown = activePromo ? formatPromoCountdown(shop.promoExpiresAt) : '';

            return (
              <button
                key={shop.id}
                type="button"
                className={`shop-card ${selectedShopId === shop.id ? 'is-selected' : ''}`}
                onClick={() => onSelectShop(shop)}
              >
                {shop.imageUrl ? (
                  <img src={shop.imageUrl} alt={shop.name} className="shop-card-thumb" />
                ) : (
                  <div
                    className="shop-card-placeholder"
                    style={{ background: meta.softBg, color: meta.color }}
                    aria-hidden="true"
                  >
                    {shop.name.trim().charAt(0).toUpperCase()}
                  </div>
                )}

                <div className="shop-card-body">
                  <div className="shop-card-top">
                    <span className="shop-card-name">
                      {shop.name}
                      {shop.verified && (
                        <BadgeCheck
                          size={13}
                          color="#0d9488"
                          style={{ marginLeft: 4, verticalAlign: '-2px' }}
                        />
                      )}
                      {isFav && (
                        <Heart
                          size={12}
                          fill="#e11d48"
                          color="#e11d48"
                          style={{ marginLeft: 4, verticalAlign: '-1px' }}
                        />
                      )}
                    </span>
                    <span className={`status-pill ${shop.isOpen ? 'is-open' : 'is-closed'}`}>
                      {shop.isOpen ? 'Abierto' : 'Cerrado'}
                    </span>
                  </div>

                  <div className="shop-card-sub">
                    {meta.label} · {shop.barrio || 'Comodoro'}
                    {shop.reviewCount > 0 && (
                      <span className="rating-inline">
                        <Star size={11} fill="#f59e0b" color="#f59e0b" />
                        {shop.avgRating}
                      </span>
                    )}
                    {Number.isFinite(shop._distanceKm) && (
                      <span className="distance-chip">{formatDistance(shop._distanceKm)}</span>
                    )}
                  </div>

                  {activePromo ? (
                    <div className="shop-card-promo">
                      <Tag size={11} />
                      <span>
                        {shop.promoText}
                        {countdown ? ` · ${countdown}` : ''}
                      </span>
                    </div>
                  ) : shop.statusNote ? (
                    <div className="shop-card-note">{shop.statusNote}</div>
                  ) : (
                    shop.address && (
                      <div className="shop-card-address">
                        <MapPin size={12} />
                        <span>{shop.address}</span>
                      </div>
                    )
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </aside>
    </>
  );
}
