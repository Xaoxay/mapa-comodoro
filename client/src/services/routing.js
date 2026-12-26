// Free OpenStreetMap street routing via OSRM public API (with straight-line fallback)

export async function fetchStreetRoute({ from, to, mode = 'driving' }) {
  const profile = mode === 'walking' ? 'foot' : 'driving';
  const coords = `${from.lng},${from.lat};${to.lng},${to.lat}`;
  const url = `https://router.project-osrm.org/route/v1/${profile}/${coords}?overview=full&geometries=geojson`;

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 7000);
    const res = await fetch(url, { signal: controller.signal });
    clearTimeout(timeout);

    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    const route = data?.routes?.[0];
    if (!route || !route.geometry?.coordinates?.length) {
      throw new Error('Ruta no disponible');
    }

    // GeoJSON uses [lng, lat]; Leaflet Polyline uses [lat, lng]
    const positions = route.geometry.coordinates.map(([lng, lat]) => [lat, lng]);
    const distanceKm = route.distance / 1000;

    // OSRM foot profile sometimes mirrors driving speed on public demo server;
    // ensure walking duration is realistic (~4.8 km/h) if OSRM returns an unrealistic speed
    let durationMin = Math.max(1, Math.round(route.duration / 60));
    if (mode === 'walking') {
      const realisticWalkMin = Math.max(1, Math.round((distanceKm / 4.8) * 60));
      if (durationMin < realisticWalkMin * 0.65) {
        durationMin = realisticWalkMin;
      }
    }

    return {
      positions,
      distanceKm,
      durationMin,
      mode,
      isFallback: false
    };
  } catch {
    // Graceful fallback if OSRM is temporarily unreachable
    const R = 6371;
    const toRad = (deg) => (deg * Math.PI) / 180;
    const dLat = toRad(to.lat - from.lat);
    const dLng = toRad(to.lng - from.lng);
    const a =
      Math.sin(dLat / 2) ** 2 +
      Math.cos(toRad(from.lat)) * Math.cos(toRad(to.lat)) * Math.sin(dLng / 2) ** 2;
    const distanceKm = R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)) * 1.2;
    const speedKmh = mode === 'walking' ? 4.8 : 28;
    const durationMin = Math.max(1, Math.round((distanceKm / speedKmh) * 60));

    return {
      positions: [
        [from.lat, from.lng],
        [to.lat, to.lng]
      ],
      distanceKm,
      durationMin,
      mode,
      isFallback: true
    };
  }
}
