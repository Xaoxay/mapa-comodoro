import React, { memo, useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import {
  Circle,
  MapContainer,
  Marker,
  Polygon,
  Polyline,
  Popup,
  TileLayer,
  ZoomControl,
  useMap,
  useMapEvents
} from 'react-leaflet';
import {
  Car,
  Compass,
  Crosshair,
  Footprints,
  Layers,
  LocateFixed,
  Map as MapIcon,
  Moon,
  Navigation,
  Satellite,
  Waves,
  X
} from 'lucide-react';
import {
  COMODORO_CENTER,
  COMODORO_DEFAULT_ZOOM,
  COMODORO_ZONES,
  SEA_SPORTS_ZONES,
  formatDistance,
  getCategoryMeta,
  isPromoActive
} from '../constants/comodoro';

const CLUSTER_CELL_PX = 60;
const LABEL_MIN_ZOOM = 16;

// Icon caches prevent Leaflet from destroying/recreating marker DOM nodes
const pinIconCache = new Map();
const clusterIconCache = new Map();

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function getCategoryPinIcon(shop, isSelected, showLabel) {
  const hasPromo = isPromoActive(shop);
  const labelText = isSelected || showLabel ? shop.name : '';
  const cacheKey = `${shop.category}|${shop.isOpen ? 1 : 0}|${hasPromo ? 1 : 0}|${isSelected ? 1 : 0}|${labelText}`;

  const cached = pinIconCache.get(cacheKey);
  if (cached) return cached;

  const meta = getCategoryMeta(shop.category);
  const statusColor = shop.isOpen ? '#16a34a' : '#dc2626';
  const classes = [
    'map-pin-wrapper',
    isSelected ? 'is-selected' : '',
    shop.isOpen ? '' : 'is-closed',
    hasPromo ? 'has-promo' : ''
  ]
    .filter(Boolean)
    .join(' ');

  const promoBadgeHtml = hasPromo
    ? '<span class="map-pin-promo-tag" title="Promo activa">%</span>'
    : '';

  const labelHtml = labelText
    ? `<div class="map-pin-label ${isSelected ? 'is-selected' : ''}">${escapeHtml(labelText)}</div>`
    : '';

  const icon = L.divIcon({
    className: 'custom-category-pin',
    html: `
      <div class="${classes}">
        <div class="map-pin-badge" style="background:${meta.color};">
          <div class="map-pin-icon">
            <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
              ${meta.pinSvg}
            </svg>
          </div>
          <span class="map-pin-status-dot" style="background:${statusColor};"></span>
          ${promoBadgeHtml}
        </div>
        ${labelHtml}
      </div>
    `,
    iconSize: [0, 0],
    iconAnchor: [0, 0],
    popupAnchor: [0, -40]
  });

  if (pinIconCache.size > 600) pinIconCache.clear();
  pinIconCache.set(cacheKey, icon);
  return icon;
}

function getClusterIcon(count, hasPromo) {
  const cacheKey = `${count}|${hasPromo ? 1 : 0}`;
  const cached = clusterIconCache.get(cacheKey);
  if (cached) return cached;

  const size = count >= 40 ? 46 : count >= 15 ? 40 : 34;
  const promoDot = hasPromo ? '<span class="cluster-promo-dot">%</span>' : '';
  const icon = L.divIcon({
    className: 'custom-cluster-pin',
    html: `
      <div class="cluster-bubble" style="width:${size}px;height:${size}px;">
        <span>${count}</span>
        ${promoDot}
      </div>
    `,
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2]
  });

  if (clusterIconCache.size > 200) clusterIconCache.clear();
  clusterIconCache.set(cacheKey, icon);
  return icon;
}

const userLocationIcon = L.divIcon({
  className: 'user-location-pin',
  html: '<div class="user-location-dot"><span class="user-location-pulse"></span></div>',
  iconSize: [20, 20],
  iconAnchor: [10, 10]
});

function MapViewportController({
  shops,
  selectedShop,
  userLocation,
  locateTick,
  targetZone,
  activeRoute,
  filterFocusTick
}) {
  const map = useMap();
  const resizeTimerRef = useRef(null);

  useEffect(() => {
    const container = map.getContainer();
    const observer = new ResizeObserver(() => {
      if (resizeTimerRef.current) clearTimeout(resizeTimerRef.current);
      resizeTimerRef.current = setTimeout(() => {
        map.invalidateSize({ animate: false });
      }, 140);
    });
    observer.observe(container);
    return () => {
      if (resizeTimerRef.current) clearTimeout(resizeTimerRef.current);
      observer.disconnect();
    };
  }, [map]);

  useEffect(() => {
    if (filterFocusTick > 0 && shops.length > 0 && !activeRoute) {
      const coords = shops
        .filter((s) => Number.isFinite(s.lat) && Number.isFinite(s.lng))
        .map((s) => [s.lat, s.lng]);
      if (coords.length === 1) {
        map.setView(coords[0], 15, { animate: true, duration: 0.35 });
      } else if (coords.length > 1) {
        const bounds = L.latLngBounds(coords);
        if (bounds.isValid()) {
          const isMobile = window.innerWidth <= 860;
          map.fitBounds(bounds, {
            paddingTopLeft: isMobile ? [24, 70] : [400, 48],
            paddingBottomRight: isMobile ? [24, 180] : [48, 110],
            maxZoom: 14,
            animate: true
          });
        }
      }
    }
  }, [filterFocusTick, map]);

  useEffect(() => {
    if (activeRoute?.positions?.length >= 2) {
      const bounds = L.latLngBounds(activeRoute.positions);
      if (bounds.isValid()) {
        const isMobile = window.innerWidth <= 860;
        map.fitBounds(bounds, {
          paddingTopLeft: isMobile ? [28, 128] : [410, 96],
          paddingBottomRight: isMobile ? [28, 190] : [390, 120],
          maxZoom: 16,
          animate: true
        });
      }
      return;
    }
    if (selectedShop && Number.isFinite(selectedShop.lat) && Number.isFinite(selectedShop.lng)) {
      map.setView([selectedShop.lat, selectedShop.lng], Math.max(map.getZoom(), 16), {
        animate: true,
        duration: 0.35
      });
    }
  }, [selectedShop?.id, activeRoute, map]);

  useEffect(() => {
    if (userLocation && locateTick > 0) {
      map.setView([userLocation.lat, userLocation.lng], 15, { animate: true, duration: 0.35 });
    }
  }, [locateTick, map]);

  useEffect(() => {
    if (targetZone) {
      map.setView(targetZone.center, targetZone.zoom, { animate: true, duration: 0.35 });
    }
  }, [targetZone, map]);

  return null;
}

const ClusteredMarkers = memo(function ClusteredMarkers({
  shops,
  selectedShopId,
  pickingLocation,
  onSelectShop
}) {
  const map = useMap();
  const [viewport, setViewport] = useState(() => ({
    zoom: Math.round(map.getZoom()),
    bounds: map.getBounds().pad(0.25)
  }));
  const moveTimerRef = useRef(null);

  // Debounced viewport updates for culling + instant zoom updates
  useMapEvents({
    zoomend() {
      if (moveTimerRef.current) clearTimeout(moveTimerRef.current);
      setViewport({
        zoom: Math.round(map.getZoom()),
        bounds: map.getBounds().pad(0.25)
      });
    },
    moveend() {
      if (moveTimerRef.current) clearTimeout(moveTimerRef.current);
      moveTimerRef.current = setTimeout(() => {
        setViewport((prev) => ({
          zoom: prev.zoom,
          bounds: map.getBounds().pad(0.25)
        }));
      }, 90);
    }
  });

  useEffect(() => {
    return () => {
      if (moveTimerRef.current) clearTimeout(moveTimerRef.current);
    };
  }, []);

  // Step 1: O(N) pan-invariant spatial grid clustering (recomputes ONLY when zoom or shops change)
  const allClustersAtZoom = useMemo(() => {
    const zoom = viewport.zoom;
    if (zoom >= LABEL_MIN_ZOOM || pickingLocation) {
      return shops.map((shop) => ({
        type: 'single',
        id: shop.id,
        lat: shop.lat,
        lng: shop.lng,
        shop
      }));
    }

    const result = [];
    const cells = new Map();

    for (let i = 0; i < shops.length; i += 1) {
      const shop = shops[i];
      if (!Number.isFinite(shop.lat) || !Number.isFinite(shop.lng)) continue;

      if (selectedShopId && shop.id === selectedShopId) {
        result.push({
          type: 'single',
          id: shop.id,
          lat: shop.lat,
          lng: shop.lng,
          shop
        });
        continue;
      }

      const pt = map.project([shop.lat, shop.lng], zoom);
      const cx = Math.floor(pt.x / CLUSTER_CELL_PX);
      const cy = Math.floor(pt.y / CLUSTER_CELL_PX);
      const key = `${cx}:${cy}`;
      let cell = cells.get(key);
      if (!cell) {
        cell = { latSum: shop.lat, lngSum: shop.lng, items: [shop], hasPromo: isPromoActive(shop) };
        cells.set(key, cell);
      } else {
        cell.latSum += shop.lat;
        cell.lngSum += shop.lng;
        cell.items.push(shop);
        if (!cell.hasPromo && isPromoActive(shop)) cell.hasPromo = true;
      }
    }

    cells.forEach((cell, key) => {
      if (cell.items.length === 1) {
        const s = cell.items[0];
        result.push({
          type: 'single',
          id: s.id,
          lat: s.lat,
          lng: s.lng,
          shop: s
        });
      } else {
        result.push({
          type: 'cluster',
          id: `c-${zoom}-${key}-${cell.items.length}`,
          lat: cell.latSum / cell.items.length,
          lng: cell.lngSum / cell.items.length,
          items: cell.items,
          hasPromo: cell.hasPromo
        });
      }
    });

    return result;
  }, [shops, selectedShopId, pickingLocation, viewport.zoom, map]);

  // Step 2: Strict viewport culling so only visible markers mount in the DOM!
  const visibleItems = useMemo(() => {
    const b = viewport.bounds;
    if (!b) return allClustersAtZoom;
    return allClustersAtZoom.filter(
      (item) => (selectedShopId && item.id === selectedShopId) || b.contains([item.lat, item.lng])
    );
  }, [allClustersAtZoom, viewport.bounds, selectedShopId]);

  const showLabels = viewport.zoom >= LABEL_MIN_ZOOM;

  return (
    <>
      {visibleItems.map((item) => {
        if (item.type === 'cluster') {
          return (
            <Marker
              key={item.id}
              position={[item.lat, item.lng]}
              icon={getClusterIcon(item.items.length, item.hasPromo)}
              eventHandlers={{
                click: () => {
                  const bounds = L.latLngBounds(item.items.map((s) => [s.lat, s.lng]));
                  if (bounds.isValid()) {
                    map.fitBounds(bounds.pad(0.25), { maxZoom: 16, animate: true });
                  } else {
                    map.setView([item.lat, item.lng], Math.min(viewport.zoom + 2, 16), {
                      animate: true
                    });
                  }
                }
              }}
            />
          );
        }

        const shop = item.shop;
        return (
          <Marker
            key={shop.id}
            position={[shop.lat, shop.lng]}
            icon={getCategoryPinIcon(shop, selectedShopId === shop.id, showLabels)}
            eventHandlers={{
              click: () => {
                if (!pickingLocation) onSelectShop(shop);
              }
            }}
          />
        );
      })}
    </>
  );
});

function MapClickHandler({ pickingLocation, onPickCoordinates }) {
  useMapEvents({
    click(e) {
      if (pickingLocation && onPickCoordinates) {
        onPickCoordinates({
          lat: Number(e.latlng.lat.toFixed(6)),
          lng: Number(e.latlng.lng.toFixed(6))
        });
      }
    }
  });
  return null;
}

const CityMap = memo(function CityMap({
  shops,
  selectedShop,
  categoryFilter,
  filterFocusTick,
  userLocation,
  locateTick,
  locating,
  locationError,
  onClearLocationError,
  onCenterOnMe,
  activeRoute,
  routeLoading,
  onChangeRouteMode,
  onClearRoute,
  onSelectShop,
  pickingLocation,
  onPickCoordinates,
  onCancelPicking,
  lastEventMessage
}) {
  const [mapStyle, setMapStyle] = useState('streets');
  const [showSeaZones, setShowSeaZones] = useState(true);
  const [activeZoneId, setActiveZoneId] = useState('all');
  const [targetZone, setTargetZone] = useState(null);

  useEffect(() => {
    if (categoryFilter === 'deportes') {
      setShowSeaZones(true);
    }
  }, [categoryFilter]);

  function handleSelectZone(zone) {
    setActiveZoneId(zone.id);
    setTargetZone({ ...zone, _ts: Date.now() });
  }

  function cycleMapStyle() {
    setMapStyle((prev) =>
      prev === 'streets' ? 'satellite' : prev === 'satellite' ? 'dark' : 'streets'
    );
  }

  return (
    <div className={`map-stage map-style-${mapStyle}`}>
      {pickingLocation && (
        <div className="pick-location-banner">
          <Crosshair size={16} />
          <span>Hacé clic en el mapa para ubicar tu emprendimiento</span>
          <button type="button" onClick={onCancelPicking}>
            Cancelar
          </button>
        </div>
      )}

      {locationError && !pickingLocation && (
        <div className="location-error-toast" role="alert">
          <span>{locationError}</span>
          <button
            type="button"
            className="btn-ghost btn-icon"
            onClick={onClearLocationError}
            aria-label="Cerrar aviso"
          >
            <X size={14} />
          </button>
        </div>
      )}

      {lastEventMessage && !pickingLocation && !activeRoute && !routeLoading && !locationError && (
        <div className="realtime-toast" role="status">
          <span className="live-dot" />
          <span>{lastEventMessage}</span>
        </div>
      )}

      {(activeRoute || routeLoading) && !pickingLocation && (
        <div className="route-hud-card" role="region" aria-label="Ruta en el mapa">
          {routeLoading ? (
            <div className="route-hud-loading">
              <Navigation size={15} />
              <span>Calculando mejor camino en Comodoro...</span>
            </div>
          ) : (
            <>
              <div className="route-hud-top">
                <div className="route-hud-metrics">
                  <strong>{activeRoute.durationMin} min</strong>
                  <span>({formatDistance(activeRoute.distanceKm)})</span>
                </div>
                <div className="route-mode-pills">
                  <button
                    type="button"
                    className={activeRoute.mode === 'driving' ? 'is-active' : ''}
                    onClick={() => onChangeRouteMode('driving')}
                    title="En auto"
                  >
                    <Car size={13} />
                    Auto
                  </button>
                  <button
                    type="button"
                    className={activeRoute.mode === 'walking' ? 'is-active' : ''}
                    onClick={() => onChangeRouteMode('walking')}
                    title="Caminando"
                  >
                    <Footprints size={13} />
                    A pie
                  </button>
                </div>
                <button
                  type="button"
                  className="btn-ghost btn-icon"
                  onClick={onClearRoute}
                  title="Cerrar ruta"
                  aria-label="Cerrar ruta"
                >
                  <X size={15} />
                </button>
              </div>
              <div className="route-hud-sub">
                Desde <strong>{activeRoute.fromLabel}</strong> hasta{' '}
                <strong>{activeRoute.shopName}</strong>
              </div>
            </>
          )}
        </div>
      )}

      <div className="mobile-map-fabs" aria-label="Acciones rápidas del mapa">
        <button
          type="button"
          className={`mobile-fab-btn ${showSeaZones ? 'is-sea-active' : ''}`}
          onClick={() => setShowSeaZones((v) => !v)}
          title={showSeaZones ? 'Ocultar zonas náuticas del mar' : 'Mostrar zonas náuticas del mar'}
          aria-label="Mostrar u ocultar zonas náuticas del mar"
        >
          <Waves size={19} />
        </button>
        <button
          type="button"
          className="mobile-fab-btn"
          onClick={cycleMapStyle}
          title="Cambiar vista del mapa (Calles / Satélite / Nocturno)"
          aria-label="Cambiar vista del mapa"
        >
          <Layers size={19} />
        </button>
        <button
          type="button"
          className={`mobile-fab-btn ${userLocation ? 'is-active' : ''} ${locating ? 'is-locating' : ''}`}
          onClick={onCenterOnMe}
          disabled={locating}
          title="Centrar en mi ubicación"
          aria-label="Centrar en mi ubicación"
        >
          <LocateFixed size={19} />
        </button>
      </div>

      <div className="map-controls-dock" aria-label="Controles del mapa">
        <div className="map-style-switcher" role="group" aria-label="Estilo del mapa">
          <button
            type="button"
            className={mapStyle === 'streets' ? 'is-active' : ''}
            onClick={() => setMapStyle('streets')}
            title="Vista de calles"
          >
            <MapIcon size={14} />
            Calles
          </button>
          <button
            type="button"
            className={mapStyle === 'satellite' ? 'is-active' : ''}
            onClick={() => setMapStyle('satellite')}
            title="Vista satelital"
          >
            <Satellite size={14} />
            Satélite
          </button>
          <button
            type="button"
            className={mapStyle === 'dark' ? 'is-active' : ''}
            onClick={() => setMapStyle('dark')}
            title="Modo nocturno"
          >
            <Moon size={14} />
            Nocturno
          </button>
          <button
            type="button"
            className={showSeaZones ? 'is-sea-active' : ''}
            onClick={() => setShowSeaZones((v) => !v)}
            title="Mostrar zonas de deportes en el mar y límite seguro"
          >
            <Waves size={14} />
            Mar / Náutica
          </button>
        </div>

        <div className="map-zones-strip" role="group" aria-label="Zonas de Comodoro Rivadavia">
          <span className="map-zones-icon" aria-hidden="true">
            <Compass size={14} />
          </span>
          {COMODORO_ZONES.map((zone) => (
            <button
              key={zone.id}
              type="button"
              className={activeZoneId === zone.id ? 'is-active' : ''}
              onClick={() => handleSelectZone(zone)}
            >
              {zone.label}
            </button>
          ))}
        </div>
      </div>

      <MapContainer
        center={COMODORO_CENTER}
        zoom={COMODORO_DEFAULT_ZOOM}
        zoomControl={false}
        scrollWheelZoom
        preferCanvas
        fadeAnimation={false}
        zoomAnimation
        markerZoomAnimation
        inertia
        inertiaDeceleration={2800}
        wheelDebounceTime={60}
        wheelPxPerZoomLevel={110}
        style={{ cursor: pickingLocation ? 'crosshair' : 'grab' }}
      >
        <ZoomControl position="bottomright" />

        {mapStyle === 'satellite' ? (
          <>
            <TileLayer
              attribution="Tiles &copy; Esri — Source: Esri, Maxar, Earthstar Geographics"
              url="https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"
              maxZoom={18}
              keepBuffer={3}
              updateWhenZooming={false}
              updateWhenIdle
            />
            <TileLayer
              attribution="&copy; Esri"
              url="https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}"
              maxZoom={18}
              keepBuffer={3}
              updateWhenZooming={false}
              updateWhenIdle
            />
          </>
        ) : (
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
            url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
            keepBuffer={3}
            updateWhenZooming={false}
            updateWhenIdle
          />
        )}

        <MapViewportController
          shops={shops}
          selectedShop={selectedShop}
          userLocation={userLocation}
          locateTick={locateTick}
          targetZone={targetZone}
          activeRoute={activeRoute}
          filterFocusTick={filterFocusTick}
        />
        <MapClickHandler
          pickingLocation={pickingLocation}
          onPickCoordinates={onPickCoordinates}
        />

        {showSeaZones &&
          SEA_SPORTS_ZONES.map((zone) => (
            <React.Fragment key={zone.id}>
              <Polygon
                positions={zone.polygon}
                pathOptions={{
                  color: '#0284c7',
                  weight: 1.5,
                  opacity: 0.75,
                  fillColor: '#0ea5e9',
                  fillOpacity: 0.24
                }}
              >
                <Popup>
                  <div className="sea-zone-popup">
                    <strong>{zone.name}</strong>
                    <div className="sea-zone-limit-pill">
                      Límite seguro: {zone.maxDistanceLabel}
                    </div>
                    <div>
                      <strong>Deportes:</strong> {zone.sports}
                    </div>
                    <div className="sea-zone-safety">{zone.safetyNote}</div>
                  </div>
                </Popup>
              </Polygon>
              <Polyline
                positions={zone.outerLimitLine}
                pathOptions={{
                  color: '#dc2626',
                  weight: 3,
                  opacity: 0.9,
                  dashArray: '8 7'
                }}
              >
                <Popup>
                  <div className="sea-zone-popup">
                    <strong>Límite máximo mar adentro</strong>
                    <div className="sea-zone-limit-pill">{zone.maxDistanceLabel}</div>
                    <div className="sea-zone-safety">{zone.safetyNote}</div>
                  </div>
                </Popup>
              </Polyline>
            </React.Fragment>
          ))}

        {activeRoute?.positions?.length >= 2 && (
          <>
            <Polyline
              positions={activeRoute.positions}
              pathOptions={{
                color: '#ffffff',
                weight: 9,
                opacity: 0.9,
                lineCap: 'round',
                lineJoin: 'round'
              }}
            />
            <Polyline
              positions={activeRoute.positions}
              pathOptions={{
                color: activeRoute.mode === 'walking' ? '#2563eb' : '#0d9488',
                weight: 5,
                opacity: 0.95,
                dashArray: activeRoute.mode === 'walking' ? '8 10' : undefined,
                lineCap: 'round',
                lineJoin: 'round'
              }}
            />
            {!userLocation && activeRoute.from && (
              <Marker
                position={[activeRoute.from.lat, activeRoute.from.lng]}
                icon={userLocationIcon}
              >
                <Popup>
                  <strong>Salida: {activeRoute.fromLabel}</strong>
                </Popup>
              </Marker>
            )}
          </>
        )}

        {userLocation && (
          <>
            {userLocation.accuracy > 0 && userLocation.accuracy < 2500 && (
              <Circle
                center={[userLocation.lat, userLocation.lng]}
                radius={userLocation.accuracy}
                pathOptions={{
                  color: '#2563eb',
                  weight: 1,
                  opacity: 0.35,
                  fillColor: '#3b82f6',
                  fillOpacity: 0.12
                }}
              />
            )}
            <Marker position={[userLocation.lat, userLocation.lng]} icon={userLocationIcon}>
              <Popup>
                <strong>Tu ubicación actual</strong>
                {userLocation.accuracy > 0 && (
                  <>
                    <br />
                    <span style={{ color: '#64748b' }}>Precisión aprox. ±{userLocation.accuracy} m</span>
                  </>
                )}
              </Popup>
            </Marker>
          </>
        )}

        <ClusteredMarkers
          shops={shops}
          selectedShopId={selectedShop?.id || null}
          pickingLocation={pickingLocation}
          onSelectShop={onSelectShop}
        />
      </MapContainer>
    </div>
  );
});

export default CityMap;
