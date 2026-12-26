import React, { useEffect, useMemo, useState } from 'react';
import L from 'leaflet';
import {
  MapContainer,
  Marker,
  Popup,
  TileLayer,
  ZoomControl,
  useMap,
  useMapEvents
} from 'react-leaflet';
import { Compass, Crosshair, Map as MapIcon, Moon, Satellite } from 'lucide-react';
import {
  COMODORO_CENTER,
  COMODORO_DEFAULT_ZOOM,
  COMODORO_ZONES,
  getCategoryMeta,
  isPromoActive
} from '../constants/comodoro';

const CLUSTER_RADIUS_PX = 52;
const LABEL_MIN_ZOOM = 16;

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function createCategoryPinIcon(shop, isSelected, showLabel) {
  const meta = getCategoryMeta(shop.category);
  const statusColor = shop.isOpen ? '#16a34a' : '#dc2626';
  const hasPromo = isPromoActive(shop);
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

  const labelHtml =
    isSelected || showLabel
      ? `<div class="map-pin-label ${isSelected ? 'is-selected' : ''}">${escapeHtml(shop.name)}</div>`
      : '';

  return L.divIcon({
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
}

function createClusterIcon(count, hasPromo) {
  const size = count >= 40 ? 48 : count >= 15 ? 42 : 36;
  const promoDot = hasPromo ? '<span class="cluster-promo-dot">%</span>' : '';
  return L.divIcon({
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
}

const userLocationIcon = L.divIcon({
  className: 'user-location-pin',
  html: '<div class="user-location-dot"><span class="user-location-pulse"></span></div>',
  iconSize: [20, 20],
  iconAnchor: [10, 10]
});

function MapViewportController({ selectedShop, userLocation, targetZone }) {
  const map = useMap();

  useEffect(() => {
    const container = map.getContainer();
    const observer = new ResizeObserver(() => {
      map.invalidateSize();
    });
    observer.observe(container);
    return () => observer.disconnect();
  }, [map]);

  useEffect(() => {
    if (selectedShop && Number.isFinite(selectedShop.lat) && Number.isFinite(selectedShop.lng)) {
      const timer = setTimeout(() => {
        map.invalidateSize();
        map.flyTo([selectedShop.lat, selectedShop.lng], Math.max(map.getZoom(), 16), {
          duration: 0.65
        });
      }, 60);
      return () => clearTimeout(timer);
    }
  }, [selectedShop, map]);

  useEffect(() => {
    if (userLocation && !selectedShop) {
      map.flyTo([userLocation.lat, userLocation.lng], 15, { duration: 0.7 });
    }
  }, [userLocation, selectedShop, map]);

  useEffect(() => {
    if (targetZone) {
      map.flyTo(targetZone.center, targetZone.zoom, { duration: 0.7 });
    }
  }, [targetZone, map]);

  return null;
}

function ClusteredMarkers({ shops, selectedShop, pickingLocation, onSelectShop }) {
  const map = useMap();
  const [viewTick, setViewTick] = useState(0);
  const [zoom, setZoom] = useState(() => map.getZoom());

  useMapEvents({
    zoomend() {
      setZoom(map.getZoom());
      setViewTick((t) => t + 1);
    },
    moveend() {
      setViewTick((t) => t + 1);
    }
  });

  const clusters = useMemo(() => {
    // Keep all individual pins visible at street zoom or when picking location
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
    const grouped = [];

    for (const shop of shops) {
      if (!Number.isFinite(shop.lat) || !Number.isFinite(shop.lng)) continue;

      // Always keep the currently selected shop unclustered so it's clearly visible
      if (selectedShop && shop.id === selectedShop.id) {
        result.push({
          type: 'single',
          id: shop.id,
          lat: shop.lat,
          lng: shop.lng,
          shop
        });
        continue;
      }

      const pt = map.latLngToContainerPoint([shop.lat, shop.lng]);
      let targetCluster = null;

      for (const c of grouped) {
        const dx = pt.x - c.x;
        const dy = pt.y - c.y;
        if (dx * dx + dy * dy <= CLUSTER_RADIUS_PX * CLUSTER_RADIUS_PX) {
          targetCluster = c;
          break;
        }
      }

      if (targetCluster) {
        targetCluster.items.push(shop);
        const n = targetCluster.items.length;
        targetCluster.lat = (targetCluster.lat * (n - 1) + shop.lat) / n;
        targetCluster.lng = (targetCluster.lng * (n - 1) + shop.lng) / n;
      } else {
        grouped.push({
          x: pt.x,
          y: pt.y,
          lat: shop.lat,
          lng: shop.lng,
          items: [shop]
        });
      }
    }

    for (const c of grouped) {
      if (c.items.length === 1) {
        const s = c.items[0];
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
          id: `cluster-${c.items[0].id}-${c.items.length}`,
          lat: c.lat,
          lng: c.lng,
          items: c.items,
          hasPromo: c.items.some((s) => isPromoActive(s))
        });
      }
    }

    return result;
  }, [shops, selectedShop, pickingLocation, zoom, viewTick, map]);

  const showLabels = zoom >= LABEL_MIN_ZOOM;

  return (
    <>
      {clusters.map((item) => {
        if (item.type === 'cluster') {
          return (
            <Marker
              key={item.id}
              position={[item.lat, item.lng]}
              icon={createClusterIcon(item.items.length, item.hasPromo)}
              eventHandlers={{
                click: () => {
                  const bounds = L.latLngBounds(item.items.map((s) => [s.lat, s.lng]));
                  if (bounds.isValid()) {
                    map.flyToBounds(bounds.pad(0.25), { maxZoom: 16, duration: 0.6 });
                  } else {
                    map.flyTo([item.lat, item.lng], Math.min(zoom + 2, 16), { duration: 0.6 });
                  }
                }
              }}
            />
          );
        }

        const shop = item.shop;
        const meta = getCategoryMeta(shop.category);
        return (
          <Marker
            key={shop.id}
            position={[shop.lat, shop.lng]}
            icon={createCategoryPinIcon(shop, selectedShop?.id === shop.id, showLabels)}
            eventHandlers={{
              click: () => {
                if (!pickingLocation) onSelectShop(shop);
              }
            }}
          >
            <Popup>
              <strong>{shop.name}</strong>
              <br />
              <span>
                {meta.label} · {shop.isOpen ? 'Abierto' : 'Cerrado'}
              </span>
              {shop.promoText && (
                <>
                  <br />
                  <strong style={{ color: '#b45309' }}>Promo: {shop.promoText}</strong>
                </>
              )}
              {(shop.address || shop.barrio) && (
                <>
                  <br />
                  <span style={{ color: '#64748b' }}>{shop.address || shop.barrio}</span>
                </>
              )}
            </Popup>
          </Marker>
        );
      })}
    </>
  );
}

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

export default function CityMap({
  shops,
  selectedShop,
  userLocation,
  onSelectShop,
  pickingLocation,
  onPickCoordinates,
  onCancelPicking,
  lastEventMessage
}) {
  const [mapStyle, setMapStyle] = useState('streets'); // 'streets' | 'satellite' | 'dark'
  const [activeZoneId, setActiveZoneId] = useState('all');
  const [targetZone, setTargetZone] = useState(null);

  function handleSelectZone(zone) {
    setActiveZoneId(zone.id);
    // Create a fresh object so clicking the same zone re-centers cleanly
    setTargetZone({ ...zone, _ts: Date.now() });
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

      {lastEventMessage && !pickingLocation && (
        <div className="realtime-toast" role="status">
          <span className="live-dot" />
          <span>{lastEventMessage}</span>
        </div>
      )}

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
        style={{ cursor: pickingLocation ? 'crosshair' : 'grab' }}
      >
        <ZoomControl position="bottomright" />

        {mapStyle === 'satellite' ? (
          <>
            <TileLayer
              attribution="Tiles &copy; Esri — Source: Esri, Maxar, Earthstar Geographics"
              url="https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"
              maxZoom={18}
            />
            <TileLayer
              attribution="&copy; Esri"
              url="https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}"
              maxZoom={18}
            />
          </>
        ) : (
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
            url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
        )}

        <MapViewportController
          selectedShop={selectedShop}
          userLocation={userLocation}
          targetZone={targetZone}
        />
        <MapClickHandler
          pickingLocation={pickingLocation}
          onPickCoordinates={onPickCoordinates}
        />

        {userLocation && (
          <Marker position={[userLocation.lat, userLocation.lng]} icon={userLocationIcon}>
            <Popup>
              <strong>Tu ubicación actual</strong>
            </Popup>
          </Marker>
        )}

        <ClusteredMarkers
          shops={shops}
          selectedShop={selectedShop}
          pickingLocation={pickingLocation}
          onSelectShop={onSelectShop}
        />
      </MapContainer>
    </div>
  );
}
