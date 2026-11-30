import React, { useState, useEffect, useCallback } from 'react';
import {
  ArrowLeft,
  Heart,
  MapPin,
  Navigation,
  Phone,
  Clock,
  AlertCircle,
  Flag,
  Check,
  X,
} from 'lucide-react';
import { apiRequest } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useRouter } from '../context/RouterContext';
import { AvailabilityBadge } from '../components/AvailabilityBadge';
import type { Medicine, AvailabilityListing } from '../types';

export function MedicineDetailPage({ medicineId }: { medicineId: number }) {
  const { isAuthenticated } = useAuth();
  const { navigate } = useRouter();

  const [medicine, setMedicine] = useState<Medicine | null>(null);
  const [disclaimer, setDisclaimer] = useState('');
  const [isFavourite, setIsFavourite] = useState(false);
  const [listings, setListings] = useState<AvailabilityListing[]>([]);
  const [lowestPrice, setLowestPrice] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);

  const [sortBy, setSortBy] = useState<'price' | 'distance'>('price');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [userLocation, setUserLocation] = useState<{ lat: number; lng: number } | null>(null);
  const [geoStatus, setGeoStatus] = useState<string>('');

  // Side-by-side comparison IDs
  const [compareIds, setCompareIds] = useState<number[]>([]);

  // Report inaccuracy modal
  const [reportTarget, setReportTarget] = useState<AvailabilityListing | null>(null);
  const [reportType, setReportType] = useState('Price Mismatch');
  const [reportDesc, setReportDesc] = useState('');
  const [reportFeedback, setReportFeedback] = useState<string | null>(null);

  const loadAvailability = useCallback(async () => {
    const params = new URLSearchParams({
      sort: sortBy,
      status: statusFilter,
    });
    if (userLocation) {
      params.set('lat', String(userLocation.lat));
      params.set('lng', String(userLocation.lng));
    }
    const data = await apiRequest<{
      medicine: Medicine;
      lowest_price: number | null;
      listings: AvailabilityListing[];
    }>(`/medicines/${medicineId}/availability?${params.toString()}`);
    setListings(data.listings);
    setLowestPrice(data.lowest_price);
  }, [medicineId, sortBy, statusFilter, userLocation]);

  useEffect(() => {
    setLoading(true);
    Promise.all([
      apiRequest<{ medicine: Medicine; is_favourite: boolean; disclaimer: string }>(`/medicines/${medicineId}`),
      loadAvailability(),
    ])
      .then(([detail]) => {
        setMedicine(detail.medicine);
        setIsFavourite(detail.is_favourite);
        setDisclaimer(detail.disclaimer);
      })
      .catch(() => setMedicine(null))
      .finally(() => setLoading(false));
  }, [medicineId]);

  useEffect(() => {
    if (medicine) {
      loadAvailability().catch(() => {});
    }
  }, [sortBy, statusFilter, userLocation]);

  const handleToggleFavourite = async () => {
    if (!isAuthenticated) {
      navigate('/login');
      return;
    }
    if (isFavourite) {
      await apiRequest(`/users/favourites/${medicineId}`, { method: 'DELETE' });
      setIsFavourite(false);
    } else {
      await apiRequest(`/users/favourites/${medicineId}`, { method: 'POST' });
      setIsFavourite(true);
    }
  };

  const requestGeolocation = () => {
    if (!navigator.geolocation) {
      setGeoStatus('Geolocation is not supported by your browser.');
      return;
    }
    setGeoStatus('Detecting your location...');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setUserLocation({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        setSortBy('distance');
        setGeoStatus('Sorted by distance from your current location.');
      },
      () => {
        setGeoStatus('Location permission declined. Showing prices without distance.');
      },
      { timeout: 8000 }
    );
  };

  const toggleCompare = (invId: number) => {
    setCompareIds((prev) =>
      prev.includes(invId) ? prev.filter((id) => id !== invId) : prev.length < 3 ? [...prev, invId] : prev
    );
  };

  const handleReportSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reportTarget) return;
    setReportFeedback(null);
    try {
      const res = await apiRequest<{ message: string }>('/reports', {
        method: 'POST',
        body: JSON.stringify({
          pharmacy_id: reportTarget.pharmacy_id,
          medicine_id: medicineId,
          issue_type: reportType,
          description: reportDesc,
        }),
      });
      setReportFeedback(res.message);
      setReportDesc('');
      setTimeout(() => {
        setReportTarget(null);
        setReportFeedback(null);
      }, 1500);
    } catch (err) {
      setReportFeedback(err instanceof Error ? err.message : 'Unable to submit report.');
    }
  };

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="h-64 bg-white border border-slate-200 rounded-xl animate-pulse" />
      </div>
    );
  }

  if (!medicine) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 text-center space-y-4">
        <h1 className="text-2xl font-display font-bold text-slate-900">Medicine Not Found</h1>
        <button
          type="button"
          onClick={() => navigate('/search')}
          className="px-4 py-2 text-sm font-medium text-white bg-sky-600 rounded-lg cursor-pointer"
        >
          Return to Search
        </button>
      </div>
    );
  }

  const comparedItems = listings.filter((l) => compareIds.includes(l.inventory_id));

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      <button
        type="button"
        onClick={() => navigate('/search')}
        className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" />
        Back to Medicine Search
      </button>

      {/* Medicine Monograph Header Card */}
      <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 space-y-6">
        <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
          <div className="space-y-2">
            <div className="text-xs text-slate-500">
              {medicine.category} · {medicine.dosage_form} · {medicine.strength} ·{' '}
              {medicine.prescription_required ? 'Prescription Required (Rx)' : 'Over-the-Counter (OTC)'}
            </div>
            <h1 className="text-2xl sm:text-3xl font-display font-bold text-slate-900 tracking-tight">
              {medicine.name}
            </h1>
            <p className="text-sm font-medium text-slate-700">
              Composition: {medicine.salt_composition}
            </p>
          </div>

          <button
            type="button"
            onClick={handleToggleFavourite}
            className={`inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg border transition-colors cursor-pointer shrink-0 ${
              isFavourite
                ? 'bg-red-50 text-red-700 border-red-200'
                : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
            }`}
          >
            <Heart className={`w-4 h-4 ${isFavourite ? 'fill-red-600 text-red-600' : ''}`} />
            {isFavourite ? 'Saved to Favourites' : 'Save Favourite'}
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-4 border-t border-slate-100 text-sm">
          <div>
            <div className="text-xs text-slate-500">Brand Name</div>
            <div className="font-semibold text-slate-900 mt-0.5">{medicine.brand_name}</div>
          </div>
          <div>
            <div className="text-xs text-slate-500">Generic Name</div>
            <div className="font-semibold text-slate-900 mt-0.5">{medicine.generic_name}</div>
          </div>
          <div>
            <div className="text-xs text-slate-500">Manufacturer</div>
            <div className="font-semibold text-slate-900 mt-0.5">{medicine.manufacturer}</div>
          </div>
          <div>
            <div className="text-xs text-slate-500">Packaging</div>
            <div className="font-semibold text-slate-900 mt-0.5">{medicine.packaging}</div>
          </div>
        </div>

        <p className="text-sm text-slate-600 leading-relaxed">{medicine.description}</p>

        <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 flex items-start gap-3 text-xs text-slate-600">
          <AlertCircle className="w-4 h-4 text-sky-600 shrink-0 mt-0.5" />
          <span>{disclaimer}</span>
        </div>
      </div>

      {/* Price Comparison & Availability Controls */}
      <div className="space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h2 className="text-xl font-display font-bold text-slate-900">
              Pharmacy Price Comparison & Availability
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Showing approved pharmacies only. Timestamps reflect the store's last inventory update.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={requestGeolocation}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium bg-white border border-slate-200 hover:border-sky-400 text-slate-800 rounded-lg cursor-pointer"
            >
              <MapPin className="w-3.5 h-3.5 text-sky-600" />
              Use My Location
            </button>

            <select
              aria-label="Filter availability"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg text-slate-800"
            >
              <option value="all">All Statuses</option>
              <option value="in_stock">In Stock Only</option>
              <option value="low_stock">Low Stock</option>
              <option value="out_of_stock">Out of Stock</option>
            </select>

            <select
              aria-label="Sort pharmacy listings"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as 'price' | 'distance')}
              className="px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg text-slate-800"
            >
              <option value="price">Sort: Lowest Price</option>
              <option value="distance" disabled={!userLocation}>
                Sort: Nearest Pharmacy {userLocation ? '' : '(Enable Location)'}
              </option>
            </select>
          </div>
        </div>

        {geoStatus && <div className="text-xs text-sky-700 font-medium">{geoStatus}</div>}

        {/* Side-by-Side Comparison Drawer */}
        {comparedItems.length > 0 && (
          <div className="bg-sky-50/60 border border-sky-200 rounded-xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div className="text-sm font-semibold text-slate-900">
                Side-by-Side Comparison ({comparedItems.length}/3 selected)
              </div>
              <button
                type="button"
                onClick={() => setCompareIds([])}
                className="text-xs text-sky-700 hover:underline cursor-pointer"
              >
                Clear Selection
              </button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {comparedItems.map((item) => (
                <div key={item.inventory_id} className="bg-white border border-slate-200 rounded-lg p-4 space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="text-sm font-semibold text-slate-900">{item.pharmacy_name}</div>
                    <button
                      type="button"
                      onClick={() => toggleCompare(item.inventory_id)}
                      className="text-slate-400 hover:text-slate-700 cursor-pointer"
                      aria-label="Remove from comparison"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                  <div className="text-lg font-mono font-bold text-slate-900 tabular-nums">
                    ₹{item.price.toFixed(2)}
                    {item.is_lowest_price && (
                      <span className="ml-2 text-xs font-sans font-semibold text-emerald-700">Lowest Price</span>
                    )}
                  </div>
                  <AvailabilityBadge status={item.availability_status} />
                  <div className="text-xs text-slate-600 tabular-nums">
                    Qty: {item.quantity} units
                    {item.distance_km !== null ? ` · ${item.distance_km.toFixed(2)} km` : ''}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Listings Table / Cards */}
        {listings.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-xl p-8 text-center text-sm text-slate-600">
            No participating pharmacies match the selected availability filter for this medicine.
          </div>
        ) : (
          <div className="space-y-3">
            {listings.map((item) => {
              const isSelected = compareIds.includes(item.inventory_id);
              const osmDirections = `https://www.openstreetmap.org/directions?to=${item.latitude}%2C${item.longitude}`;

              return (
                <div
                  key={item.inventory_id}
                  className={`bg-white border rounded-xl p-5 transition-colors flex flex-col lg:flex-row lg:items-center justify-between gap-4 ${
                    item.is_lowest_price ? 'border-emerald-300' : 'border-slate-200'
                  }`}
                >
                  <div className="space-y-1.5 flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <h3 className="text-base font-display font-bold text-slate-900">
                        {item.pharmacy_name}
                      </h3>
                      <AvailabilityBadge status={item.availability_status} />
                      {item.is_lowest_price && (
                        <span className="text-xs font-semibold text-emerald-700">
                          Lowest Listed Price
                        </span>
                      )}
                      {item.is_demo_data === 1 && (
                        <span className="text-xs text-slate-500">Demo Inventory Record</span>
                      )}
                    </div>

                    <div className="text-sm text-slate-600">
                      {item.address}, {item.city}, {item.state} {item.pin_code}
                    </div>

                    <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-xs text-slate-500">
                      <span className="inline-flex items-center gap-1">
                        <Phone className="w-3.5 h-3.5" />
                        {item.phone}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5" />
                        Updated: <span className="font-mono tabular-nums">{item.last_updated_at}</span>
                      </span>
                      {item.distance_km !== null && (
                        <span className="inline-flex items-center gap-1 font-medium text-sky-700 tabular-nums">
                          <MapPin className="w-3.5 h-3.5" />
                          {item.distance_km.toFixed(2)} km away
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap sm:flex-nowrap items-center gap-4 lg:gap-6 shrink-0 pt-3 lg:pt-0 border-t lg:border-t-0 border-slate-100">
                    <div className="text-left lg:text-right">
                      <div className="text-xl font-mono font-bold text-slate-900 tabular-nums">
                        ₹{item.price.toFixed(2)}
                      </div>
                      <div className="text-xs text-slate-500 tabular-nums">
                        {item.quantity} units listed
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => toggleCompare(item.inventory_id)}
                        className={`inline-flex items-center gap-1 px-3 py-2 text-xs font-medium rounded-lg border cursor-pointer ${
                          isSelected
                            ? 'bg-sky-600 text-white border-sky-600'
                            : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                        }`}
                      >
                        {isSelected && <Check className="w-3.5 h-3.5" />}
                        {isSelected ? 'Comparing' : 'Compare'}
                      </button>

                      <a
                        href={osmDirections}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium bg-sky-50 hover:bg-sky-100 text-sky-700 rounded-lg transition-colors whitespace-nowrap"
                      >
                        <Navigation className="w-3.5 h-3.5" />
                        Directions
                      </a>

                      <button
                        type="button"
                        onClick={() => navigate(`/pharmacies?id=${item.pharmacy_id}`)}
                        className="px-3 py-2 text-xs font-medium text-slate-700 hover:text-slate-900 border border-slate-200 rounded-lg cursor-pointer whitespace-nowrap"
                      >
                        Store Info
                      </button>

                      <button
                        type="button"
                        onClick={() => setReportTarget(item)}
                        title="Report price or stock inaccuracy"
                        className="p-2 text-slate-400 hover:text-amber-600 rounded-lg cursor-pointer"
                        aria-label="Report data inaccuracy"
                      >
                        <Flag className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Report Inaccuracy Modal */}
      {reportTarget && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl max-w-md w-full p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-display font-bold text-slate-900">Report Data Inaccuracy</h3>
              <button
                type="button"
                onClick={() => setReportTarget(null)}
                className="text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-xs text-slate-600">
              Reporting listing for <strong>{medicine.name}</strong> at <strong>{reportTarget.pharmacy_name}</strong>.
            </p>
            <form onSubmit={handleReportSubmit} className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Issue Type</label>
                <select
                  value={reportType}
                  onChange={(e) => setReportType(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                >
                  <option>Price Mismatch</option>
                  <option>Out of Stock at Store</option>
                  <option>Incorrect Phone or Address</option>
                  <option>Availability Unclear</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Details</label>
                <textarea
                  rows={3}
                  required
                  value={reportDesc}
                  onChange={(e) => setReportDesc(e.target.value)}
                  placeholder="Describe what differed when you contacted or visited the pharmacy..."
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                />
              </div>
              {reportFeedback && (
                <div className="text-xs font-medium text-emerald-700 bg-emerald-50 p-2.5 rounded-lg">
                  {reportFeedback}
                </div>
              )}
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setReportTarget(null)}
                  className="px-4 py-2 text-sm text-slate-700 border border-slate-200 rounded-lg cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-sm font-medium text-white bg-sky-600 hover:bg-sky-700 rounded-lg cursor-pointer"
                >
                  Submit Report
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
