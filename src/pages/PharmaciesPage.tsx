import React, { useState, useEffect, useCallback } from 'react';
import { MapPin, Search, Navigation, Phone, Clock, ArrowRight } from 'lucide-react';
import { LeafletMap } from '../components/LeafletMap';
import { AvailabilityBadge } from '../components/AvailabilityBadge';
import { apiRequest } from '../services/api';
import { useRouter } from '../context/RouterContext';
import type { Pharmacy, AvailabilityStatus } from '../types';

interface PharmacyCatalogItem {
  inventory_id: number;
  medicine_id: number;
  medicine_name: string;
  brand_name: string;
  generic_name: string;
  strength: string;
  dosage_form: string;
  price: number;
  quantity: number;
  availability_status: AvailabilityStatus;
  last_updated_at: string;
}

export function PharmaciesPage() {
  const { searchParams, navigate } = useRouter();
  const initialSelectedId = Number(searchParams.get('id')) || null;

  const [pharmacies, setPharmacies] = useState<Pharmacy[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [pinCode, setPinCode] = useState('');
  const [userLocation, setUserLocation] = useState<{ lat: number; lng: number } | null>(null);
  const [geoMessage, setGeoMessage] = useState('');
  const [selectedId, setSelectedId] = useState<number | null>(initialSelectedId);
  const [selectedDetails, setSelectedDetails] = useState<{
    pharmacy: Pharmacy;
    inventory: PharmacyCatalogItem[];
  } | null>(null);
  const [loading, setLoading] = useState(true);

  const loadPharmacies = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (searchQuery.trim()) params.set('q', searchQuery.trim());
      if (pinCode.trim()) params.set('pin_code', pinCode.trim());
      if (userLocation) {
        params.set('lat', String(userLocation.lat));
        params.set('lng', String(userLocation.lng));
      }
      const data = await apiRequest<{ items: Pharmacy[] }>(`/pharmacies?${params.toString()}`);
      setPharmacies(data.items);
    } catch {
      setPharmacies([]);
    } finally {
      setLoading(false);
    }
  }, [searchQuery, pinCode, userLocation]);

  useEffect(() => {
    loadPharmacies();
  }, [loadPharmacies]);

  useEffect(() => {
    if (!selectedId) {
      setSelectedDetails(null);
      return;
    }
    apiRequest<{ pharmacy: Pharmacy; inventory: PharmacyCatalogItem[] }>(`/pharmacies/${selectedId}`)
      .then(setSelectedDetails)
      .catch(() => setSelectedDetails(null));
  }, [selectedId]);

  const handleUseLocation = () => {
    if (!navigator.geolocation) {
      setGeoMessage('Browser geolocation is unavailable.');
      return;
    }
    setGeoMessage('Requesting location permission...');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setUserLocation({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        setGeoMessage('Showing pharmacies sorted by approximate distance from your location.');
      },
      () => {
        setGeoMessage('Location access was not granted. Use city or PIN code search below.');
      },
      { timeout: 8000 }
    );
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-2xl sm:text-3xl font-display font-bold text-slate-900 tracking-tight">
            Approved Pharmacy Locator
          </h1>
          <p className="text-sm text-slate-600">
            Explore participating pharmacies on OpenStreetMap. Share your location optionally or search manually by city, area, or PIN code.
          </p>
        </div>

        <button
          type="button"
          onClick={handleUseLocation}
          className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-sky-600 hover:bg-sky-700 rounded-lg transition-colors cursor-pointer shrink-0"
        >
          <MapPin className="w-4 h-4" />
          Use My Location
        </button>
      </div>

      {/* Search & PIN Bar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 grid grid-cols-1 sm:grid-cols-12 gap-3">
        <div className="sm:col-span-7 relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search pharmacy name, neighborhood, or city (e.g., Pune, Shivajinagar)..."
            className="w-full pl-9 pr-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-sky-600"
          />
        </div>
        <div className="sm:col-span-3">
          <input
            type="text"
            value={pinCode}
            onChange={(e) => setPinCode(e.target.value)}
            placeholder="Filter by PIN code (e.g., 411004)"
            className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-sky-600 font-mono"
          />
        </div>
        <div className="sm:col-span-2">
          <button
            type="button"
            onClick={() => {
              setSearchQuery('');
              setPinCode('');
            }}
            className="w-full px-3 py-2 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer"
          >
            Reset
          </button>
        </div>
      </div>

      {geoMessage && <div className="text-xs font-medium text-sky-700">{geoMessage}</div>}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 space-y-4">
          <LeafletMap
            pharmacies={pharmacies}
            userLocation={userLocation}
            selectedPharmacyId={selectedId}
            onSelectPharmacy={(ph) => setSelectedId(ph.id)}
            heightClass="h-[460px]"
          />
          <p className="text-xs text-slate-500">
            Map tiles provided by OpenStreetMap contributors. Sample stores marked "(Demo)" represent demonstration coordinates for project evaluation.
          </p>
        </div>

        <div className="lg:col-span-5 space-y-3 max-h-[520px] overflow-y-auto pr-1">
          {loading ? (
            <div className="h-40 bg-white border border-slate-200 rounded-xl animate-pulse" />
          ) : pharmacies.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-xl p-6 text-center text-sm text-slate-600">
              No approved pharmacies matched your search criteria.
            </div>
          ) : (
            pharmacies.map((ph) => {
              const isSelected = ph.id === selectedId;
              const directionsUrl = `https://www.openstreetmap.org/directions?to=${ph.latitude}%2C${ph.longitude}`;
              return (
                <div
                  key={ph.id}
                  onClick={() => setSelectedId(ph.id)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') setSelectedId(ph.id);
                  }}
                  className={`bg-white border rounded-xl p-4 transition-colors cursor-pointer space-y-2 ${
                    isSelected ? 'border-sky-600 ring-1 ring-sky-600/20' : 'border-slate-200 hover:border-slate-300'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <h2 className="text-sm font-display font-bold text-slate-900">{ph.name}</h2>
                    {ph.distance_km !== null && ph.distance_km !== undefined && (
                      <span className="text-xs font-mono font-semibold text-sky-700 whitespace-nowrap tabular-nums">
                        {ph.distance_km.toFixed(2)} km
                      </span>
                    )}
                  </div>
                  <div className="text-xs text-slate-600">
                    {ph.address}, {ph.city}, {ph.state} {ph.pin_code}
                  </div>
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500">
                    <span className="inline-flex items-center gap-1">
                      <Phone className="w-3.5 h-3.5" /> {ph.phone}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5" /> {ph.opening_hours}
                    </span>
                  </div>
                  <div className="pt-2 flex items-center justify-between border-t border-slate-100">
                    <span className="text-xs text-slate-500 tabular-nums">
                      {ph.stocked_medicines_count || 0} medicines in stock
                    </span>
                    <a
                      href={directionsUrl}
                      target="_blank"
                      rel="noreferrer"
                      onClick={(e) => e.stopPropagation()}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-sky-700 hover:underline"
                    >
                      <Navigation className="w-3.5 h-3.5" />
                      Directions
                    </a>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Selected Pharmacy Full Catalog */}
      {selectedDetails && (
        <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
            <div>
              <h2 className="text-xl font-display font-bold text-slate-900">
                {selectedDetails.pharmacy.name} — Store Catalog
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                License: {selectedDetails.pharmacy.license_number} · Coordinates:{' '}
                <span className="font-mono tabular-nums">
                  {selectedDetails.pharmacy.latitude}, {selectedDetails.pharmacy.longitude}
                </span>
              </p>
            </div>
            <a
              href={`https://www.openstreetmap.org/directions?to=${selectedDetails.pharmacy.latitude}%2C${selectedDetails.pharmacy.longitude}`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium bg-sky-600 text-white rounded-lg hover:bg-sky-700 whitespace-nowrap"
            >
              <Navigation className="w-3.5 h-3.5" />
              OpenStreetMap Directions
            </a>
          </div>

          {selectedDetails.inventory.length === 0 ? (
            <p className="text-sm text-slate-500">This pharmacy has not listed any inventory items yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-xs font-semibold text-slate-500 uppercase tracking-wider">
                    <th className="py-2.5 pr-4">Medicine</th>
                    <th className="py-2.5 pr-4">Generic / Strength</th>
                    <th className="py-2.5 pr-4 text-right">Price</th>
                    <th className="py-2.5 pr-4 text-right">Qty</th>
                    <th className="py-2.5 pr-4">Status</th>
                    <th className="py-2.5 text-right">Compare</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {selectedDetails.inventory.map((row) => (
                    <tr key={row.inventory_id} className="hover:bg-slate-50">
                      <td className="py-3 pr-4 font-medium text-slate-900">{row.medicine_name}</td>
                      <td className="py-3 pr-4 text-xs text-slate-600">
                        {row.generic_name} · {row.strength}
                      </td>
                      <td className="py-3 pr-4 text-right font-mono font-semibold text-slate-900 tabular-nums">
                        ₹{row.price.toFixed(2)}
                      </td>
                      <td className="py-3 pr-4 text-right font-mono text-slate-700 tabular-nums">
                        {row.quantity}
                      </td>
                      <td className="py-3 pr-4">
                        <AvailabilityBadge status={row.availability_status} />
                      </td>
                      <td className="py-3 text-right">
                        <button
                          type="button"
                          onClick={() => navigate(`/medicines/${row.medicine_id}`)}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-sky-700 hover:underline cursor-pointer"
                        >
                          Compare <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
