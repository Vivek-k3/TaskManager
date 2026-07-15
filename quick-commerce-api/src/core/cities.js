'use strict';

// Serviceable cities with centroid coordinates. `lat`/`lng` query params are
// resolved to the nearest city; platforms then report serviceability per city.
const CITIES = [
  { id: 'bangalore', name: 'Bengaluru', state: 'Karnataka', lat: 12.9716, lng: 77.5946 },
  { id: 'delhi', name: 'New Delhi', state: 'Delhi', lat: 28.6139, lng: 77.209 },
  { id: 'gurgaon', name: 'Gurugram', state: 'Haryana', lat: 28.4595, lng: 77.0266 },
  { id: 'noida', name: 'Noida', state: 'Uttar Pradesh', lat: 28.5355, lng: 77.391 },
  { id: 'mumbai', name: 'Mumbai', state: 'Maharashtra', lat: 19.076, lng: 72.8777 },
  { id: 'pune', name: 'Pune', state: 'Maharashtra', lat: 18.5204, lng: 73.8567 },
  { id: 'hyderabad', name: 'Hyderabad', state: 'Telangana', lat: 17.385, lng: 78.4867 },
  { id: 'chennai', name: 'Chennai', state: 'Tamil Nadu', lat: 13.0827, lng: 80.2707 },
  { id: 'kolkata', name: 'Kolkata', state: 'West Bengal', lat: 22.5726, lng: 88.3639 },
  { id: 'ahmedabad', name: 'Ahmedabad', state: 'Gujarat', lat: 23.0225, lng: 72.5714 },
  { id: 'jaipur', name: 'Jaipur', state: 'Rajasthan', lat: 26.9124, lng: 75.7873 },
  { id: 'lucknow', name: 'Lucknow', state: 'Uttar Pradesh', lat: 26.8467, lng: 80.9462 }
];

const byId = new Map(CITIES.map((c) => [c.id, c]));

function haversineKm(lat1, lng1, lat2, lng2) {
  const toRad = (d) => (d * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

// Resolve a location from either ?city= or ?lat=&lng=.
// Returns { city, distanceKm } or null if nothing serviceable within 60 km.
function resolveLocation({ city, lat, lng }) {
  if (city) {
    const match = byId.get(String(city).toLowerCase().trim());
    return match ? { city: match, distanceKm: 0 } : null;
  }
  const la = Number(lat);
  const ln = Number(lng);
  if (!Number.isFinite(la) || !Number.isFinite(ln)) return null;

  let best = null;
  for (const c of CITIES) {
    const d = haversineKm(la, ln, c.lat, c.lng);
    if (!best || d < best.distanceKm) best = { city: c, distanceKm: d };
  }
  return best && best.distanceKm <= 60 ? best : null;
}

module.exports = { CITIES, resolveLocation };
