"use client";

import React, { useState, useEffect } from 'react';
import { MapPin, Search, Phone, Clock, Pill, Activity, Loader, Navigation, Hospital, Dumbbell } from 'lucide-react';

/*
  FILE PURPOSE:
  Nearby Health Services Locator — 100% free, no API key required.
  Uses:
    - Browser Geolocation API for GPS coordinates
    - Nominatim (OpenStreetMap) for city/pincode → lat/lon geocoding
    - Overpass API (OpenStreetMap) for nearby place search
  Covers: Pharmacies, Hospitals, Clinics, Gyms & Fitness Centres.
*/

type ServiceType = 'pharmacy' | 'hospital' | 'clinic' | 'gym';
type FilterType = 'all' | ServiceType;

interface NearbyPlace {
  id: number;
  name: string;
  type: ServiceType;
  address: string;
  phone: string;
  openNow: string;
  distance: string;
  lat: number;
  lon: number;
}

const filterLabels: { key: FilterType; label: string; icon: React.ReactNode; accent: string }[] = [
  { key: 'all',      label: 'Show All',        icon: <Activity className="w-4 h-4" />,  accent: 'text-blue-500' },
  { key: 'pharmacy', label: 'Pharmacies',       icon: <Pill className="w-4 h-4" />,      accent: 'text-blue-500' },
  { key: 'hospital', label: 'Hospitals',        icon: <Hospital className="w-4 h-4" />,  accent: 'text-red-500' },
  { key: 'clinic',   label: 'Clinics',          icon: <MapPin className="w-4 h-4" />,    accent: 'text-green-500' },
  { key: 'gym',      label: 'Gyms & Fitness',   icon: <Dumbbell className="w-4 h-4" />, accent: 'text-purple-500' },
];

const typeBadge: Record<ServiceType, string> = {
  pharmacy: 'bg-blue-500 text-white',
  hospital: 'bg-red-500 text-white',
  clinic:   'bg-green-500 text-white',
  gym:      'bg-purple-500 text-white',
};

// Haversine distance in km
function haversine(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371;
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;
  const a = Math.sin(dLat / 2) ** 2
    + Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function classifyType(tags: Record<string, string>): ServiceType {
  const amenity = tags.amenity || '';
  const leisure = tags.leisure || '';
  const sport   = tags.sport   || '';
  if (leisure === 'fitness_centre' || amenity === 'gym' || sport === 'fitness') return 'gym';
  if (amenity === 'hospital')  return 'hospital';
  if (amenity === 'pharmacy' || amenity === 'drugstore') return 'pharmacy';
  return 'clinic';
}

function buildOverpassQuery(lat: number, lon: number, radius = 5000): string {
  return `[out:json][timeout:30];
(
  node(around:${radius},${lat},${lon})["amenity"="hospital"];
  way(around:${radius},${lat},${lon})["amenity"="hospital"];
  node(around:${radius},${lat},${lon})["amenity"="pharmacy"];
  node(around:${radius},${lat},${lon})["amenity"="drugstore"];
  node(around:${radius},${lat},${lon})["amenity"="clinic"];
  node(around:${radius},${lat},${lon})["amenity"="doctors"];
  node(around:${radius},${lat},${lon})["leisure"="fitness_centre"];
  node(around:${radius},${lat},${lon})["amenity"="gym"];
  way(around:${radius},${lat},${lon})["leisure"="fitness_centre"];
);
out center 30;`;
}

export default function NearbyServicesPage() {
  const [query, setQuery]           = useState('');
  const [filter, setFilter]         = useState<FilterType>('all');
  const [places, setPlaces]         = useState<NearbyPlace[]>([]);
  const [loading, setLoading]       = useState(false);
  const [gpsLoading, setGpsLoading] = useState(false);
  const [centerCoords, setCenterCoords] = useState<{ lat: number; lon: number } | null>(null);
  const [locationLabel, setLocationLabel] = useState<string>('');
  const [error, setError]           = useState<string | null>(null);
  const [countryCode, setCountryCode] = useState<string>('in');

  // Load user's preferred region from profile to pick country code for geocoding
  useEffect(() => {
    fetch(`/api/settings?t=${Date.now()}`)
      .then(r => r.ok ? r.json() : null)
      .then(d => {
        if (d?.preferredRegion === 'US') setCountryCode('us');
      })
      .catch(() => {});
  }, []);

  // Fetch from Overpass and parse results
  const fetchOverpass = async (lat: number, lon: number, label: string) => {
    setLoading(true);
    setError(null);
    setCenterCoords({ lat, lon });
    setLocationLabel(label);

    try {
      const query = buildOverpassQuery(lat, lon);
      const res = await fetch(
        `https://overpass-api.de/api/interpreter?data=${encodeURIComponent(query)}`,
        { signal: AbortSignal.timeout(35000) }
      );

      if (!res.ok) throw new Error(`Overpass returned ${res.status}`);

      const data = await res.json();
      const elements: any[] = data.elements || [];

      if (elements.length === 0) {
        setPlaces([]);
        setError('No health services found within 5 km. Try a different location or expand the search.');
        return;
      }

      const mapped: NearbyPlace[] = elements
        .filter((el: any) => el.tags?.name)  // skip unnamed nodes
        .map((el: any) => {
          const elLat = el.lat ?? el.center?.lat ?? lat;
          const elLon = el.lon ?? el.center?.lon ?? lon;
          const tags: Record<string, string> = el.tags || {};

          const streetParts = [
            tags['addr:housenumber'],
            tags['addr:street'],
            tags['addr:suburb'] || tags['addr:city'],
          ].filter(Boolean);

          const address = tags['addr:full']
            || (streetParts.length > 0 ? streetParts.join(', ') : `${elLat.toFixed(4)}, ${elLon.toFixed(4)}`);

          const dist = haversine(lat, lon, elLat, elLon);

          return {
            id: el.id,
            name: tags.name,
            type: classifyType(tags),
            address,
            phone: tags.phone || tags['contact:phone'] || tags['contact:mobile'] || '—',
            openNow: tags.opening_hours || '—',
            distance: `${dist.toFixed(1)} km`,
            lat: elLat,
            lon: elLon,
          };
        })
        .sort((a, b) => parseFloat(a.distance) - parseFloat(b.distance));

      setPlaces(mapped);
    } catch (err: any) {
      if (err.name === 'TimeoutError') {
        setError('Overpass API timed out. Please try again in a moment.');
      } else {
        setError('Could not reach the map data service. Check your internet connection.');
      }
      console.error('[Overpass error]', err);
    } finally {
      setLoading(false);
    }
  };

  // GPS auto-detect
  const handleGpsDetect = () => {
    if (!navigator.geolocation) {
      setError('Geolocation is not supported by your browser. Type a city or PIN below.');
      return;
    }
    setGpsLoading(true);
    setError(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setGpsLoading(false);
        fetchOverpass(pos.coords.latitude, pos.coords.longitude, 'Your GPS Location');
      },
      () => {
        setGpsLoading(false);
        setError('GPS access denied or unavailable. Please type your city or PIN code.');
      },
      { timeout: 10000, enableHighAccuracy: true }
    );
  };

  // Text geocode via Nominatim with country restriction
  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    const q = query.trim();
    if (!q) return;

    setLoading(true);
    setError(null);

    try {
      // Use Nominatim's countrycodes parameter to restrict results geographically
      const url = `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(q)}&format=json&limit=1&countrycodes=${countryCode}`;
      const res = await fetch(url, { headers: { 'User-Agent': 'HealthSync-App/1.0' } });
      const data = await res.json();

      if (!data || data.length === 0) {
        setLoading(false);
        setError(`Could not find "${q}" in ${countryCode === 'in' ? 'India' : 'United States'}. Try a city name or landmark.`);
        return;
      }

      const { lat, lon, display_name } = data[0];
      await fetchOverpass(parseFloat(lat), parseFloat(lon), display_name.split(',')[0]);
    } catch (err) {
      setLoading(false);
      setError('Geocoding service unavailable. Try GPS instead.');
    }
  };

  // Auto-detect on mount
  useEffect(() => {
    handleGpsDetect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const filtered = filter === 'all' ? places : places.filter(p => p.type === filter);

  return (
    <div className="space-y-8">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-extrabold" style={{ color: 'var(--text-main)' }}>
          Nearby Health Services
        </h1>
        <p className="mt-1 text-sm" style={{ color: 'var(--text-muted)' }}>
          Find hospitals, pharmacies, clinics, and gyms near you — powered by OpenStreetMap, no API key required.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">

        {/* ── Sidebar ── */}
        <div className="space-y-4">

          {/* Location panel */}
          <div className="glass-panel p-5 rounded-2xl space-y-3">
            <h3 className="text-sm font-bold flex items-center gap-2" style={{ color: 'var(--text-main)' }}>
              <MapPin className="w-4 h-4 text-blue-500" />
              Your Location
            </h3>

            {/* GPS */}
            <button
              type="button"
              onClick={handleGpsDetect}
              disabled={loading || gpsLoading}
              className="w-full bg-blue-600 hover:bg-blue-700 text-white font-bold py-2.5 rounded-xl text-xs border-none cursor-pointer transition-all flex items-center justify-center gap-2 disabled:opacity-50"
            >
              {gpsLoading
                ? <Loader className="w-4 h-4 animate-spin" />
                : <Navigation className="w-4 h-4" />}
              {gpsLoading ? 'Detecting GPS...' : 'Use My GPS Location'}
            </button>

            <div className="flex items-center gap-2">
              <div className="flex-1 h-px" style={{ backgroundColor: 'var(--border-color)' }} />
              <span className="text-[10px] font-bold" style={{ color: 'var(--text-muted)' }}>OR</span>
              <div className="flex-1 h-px" style={{ backgroundColor: 'var(--border-color)' }} />
            </div>

            {/* Text search */}
            <form onSubmit={handleSearch} className="space-y-2">
              <div className="relative">
                <input
                  type="text"
                  placeholder="City, locality, or PIN code..."
                  value={query}
                  onChange={e => setQuery(e.target.value)}
                  className="w-full pl-9 pr-3 py-2.5 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-blue-500"
                  style={{ backgroundColor: 'var(--bg-main)', border: '1px solid var(--border-color)', color: 'var(--text-main)' }}
                />
                <Search className="absolute left-3 top-3 w-3.5 h-3.5" style={{ color: 'var(--text-muted)' }} />
              </div>
              <button
                type="submit"
                disabled={loading}
                className="w-full font-bold py-2 rounded-xl text-xs border-none cursor-pointer transition-all disabled:opacity-50"
                style={{ backgroundColor: 'var(--border-color)', color: 'var(--text-main)' }}
              >
                Search This Area
              </button>
            </form>

            {locationLabel && !loading && (
              <p className="text-[10px] font-semibold flex items-center gap-1 text-green-500 truncate">
                <MapPin className="w-3 h-3 shrink-0" />
                {locationLabel}
              </p>
            )}
          </div>

          {/* Filter */}
          <div className="glass-panel p-5 rounded-2xl space-y-1">
            <p className="text-[10px] font-bold uppercase tracking-wider mb-3" style={{ color: 'var(--text-muted)' }}>
              Filter Category
            </p>
            {filterLabels.map(({ key, label, icon, accent }) => (
              <button
                key={key}
                onClick={() => setFilter(key)}
                className={`w-full py-2 px-3 rounded-xl text-left text-xs font-bold transition-all border-none cursor-pointer flex items-center gap-2 ${
                  filter === key ? 'bg-blue-600 text-white' : ''
                }`}
                style={filter !== key ? { backgroundColor: 'transparent', color: 'var(--text-muted)' } : {}}
              >
                <span className={filter === key ? 'text-white' : accent}>{icon}</span>
                {label}
                {filter === key && places.length > 0 && (
                  <span className="ml-auto text-[9px] bg-white/20 px-1.5 py-0.5 rounded-full">
                    {filtered.length}
                  </span>
                )}
              </button>
            ))}
          </div>

          {/* Data attribution */}
          <p className="text-[9px] text-center font-semibold" style={{ color: 'var(--text-muted)' }}>
            Map data © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer" className="text-blue-500 hover:underline">OpenStreetMap contributors</a>
          </p>
        </div>

        {/* ── Results ── */}
        <div className="lg:col-span-3">
          <div className="glass-panel p-5 rounded-2xl min-h-[450px] flex flex-col space-y-4">

            {/* Results header */}
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold" style={{ color: 'var(--text-main)' }}>
                {loading
                  ? 'Searching...'
                  : filtered.length > 0
                    ? `${filtered.length} place${filtered.length > 1 ? 's' : ''} found`
                    : 'Nearby Services'}
              </h3>
              {loading && (
                <div className="flex items-center gap-1.5 text-[10px] font-bold text-blue-500">
                  <Loader className="w-3.5 h-3.5 animate-spin" />
                  Querying OpenStreetMap...
                </div>
              )}
            </div>

            {/* Error */}
            {error && !loading && (
              <div className="p-4 rounded-xl text-xs font-semibold border-l-4 border-amber-500" style={{ backgroundColor: 'var(--bg-main)', color: 'var(--text-muted)' }}>
                ⚠️ {error}
              </div>
            )}

            {/* Loading state */}
            {loading && (
              <div className="flex-1 flex flex-col items-center justify-center gap-3 py-16">
                <Loader className="w-8 h-8 animate-spin text-blue-500" />
                <p className="text-xs font-bold" style={{ color: 'var(--text-muted)' }}>
                  Fetching nearby services from OpenStreetMap...
                </p>
              </div>
            )}

            {/* Empty state */}
            {!loading && filtered.length === 0 && !error && (
              <div className="flex-1 flex flex-col items-center justify-center gap-2 py-16">
                <MapPin className="w-10 h-10" style={{ color: 'var(--border-color)' }} />
                <p className="text-xs font-bold" style={{ color: 'var(--text-muted)' }}>
                  Allow GPS or search a location to see results.
                </p>
              </div>
            )}

            {/* Results grid */}
            {!loading && filtered.length > 0 && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {filtered.map((place) => (
                  <div
                    key={place.id}
                    className="p-4 rounded-xl border space-y-2"
                    style={{ backgroundColor: 'var(--bg-main)', borderColor: 'var(--border-color)' }}
                  >
                    {/* Name + badge */}
                    <div className="flex items-start justify-between gap-2">
                      <span className="font-extrabold text-xs leading-snug" style={{ color: 'var(--text-main)' }}>
                        {place.name}
                      </span>
                      <span className={`shrink-0 px-2 py-0.5 text-[8px] font-extrabold uppercase rounded-md ${typeBadge[place.type]}`}>
                        {place.type}
                      </span>
                    </div>

                    {/* Address */}
                    <div className="flex items-start gap-1.5 text-[10px]" style={{ color: 'var(--text-muted)' }}>
                      <MapPin className="w-3 h-3 mt-0.5 shrink-0" />
                      <span className="leading-snug">{place.address}</span>
                    </div>

                    {/* Meta row */}
                    <div className="flex flex-wrap items-center gap-3 text-[10px] font-semibold">
                      <span className="text-blue-500 font-bold">📍 {place.distance}</span>
                      {place.phone !== '—' && (
                        <span style={{ color: 'var(--text-muted)' }}>
                          <Phone className="w-3 h-3 inline mr-0.5" />{place.phone}
                        </span>
                      )}
                      {place.openNow !== '—' && (
                        <span style={{ color: 'var(--text-muted)' }}>
                          <Clock className="w-3 h-3 inline mr-0.5" />{place.openNow.length > 25 ? place.openNow.slice(0, 25) + '…' : place.openNow}
                        </span>
                      )}
                    </div>

                    {/* OSM link */}
                    <a
                      href={`https://www.openstreetmap.org/?mlat=${place.lat}&mlon=${place.lon}#map=17/${place.lat}/${place.lon}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[10px] font-bold text-blue-500 hover:underline block"
                    >
                      View on OpenStreetMap →
                    </a>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
