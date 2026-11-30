import React, { useState, useEffect, useCallback } from 'react';
import { ArrowRight, Filter, RotateCcw, Info } from 'lucide-react';
import { MedicineSearchInput } from '../components/MedicineSearchInput';
import { apiRequest } from '../services/api';
import { useRouter } from '../context/RouterContext';
import type { Medicine } from '../types';

const CATEGORIES = [
  'all',
  'Analgesics & Antipyretics',
  'Antibiotics',
  'Cardiovascular',
  'Diabetes Care',
  'Gastrointestinal',
  'Respiratory & Allergy',
  'Vitamins & Supplements',
];

const DOSAGE_FORMS = ['all', 'Tablet', 'Capsule', 'Inhaler', 'Syrup', 'Injection'];

export function SearchPage() {
  const { searchParams, navigate } = useRouter();
  const initialQ = searchParams.get('q') || '';
  const initialCat = searchParams.get('category') || 'all';

  const [query, setQuery] = useState(initialQ);
  const [category, setCategory] = useState(initialCat);
  const [dosageForm, setDosageForm] = useState('all');
  const [rxFilter, setRxFilter] = useState('all');
  const [sort, setSort] = useState('relevance');
  const [page, setPage] = useState(1);

  const [results, setResults] = useState<Medicine[]>([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);

  const fetchMedicines = useCallback(
    async (trackHistory = false) => {
      setLoading(true);
      try {
        const params = new URLSearchParams({
          q: query,
          category,
          dosage_form: dosageForm,
          rx: rxFilter,
          sort,
          page: String(page),
          limit: '9',
          track: trackHistory ? '1' : '0',
        });
        const data = await apiRequest<{
          items: Medicine[];
          total: number;
          total_pages: number;
        }>(`/medicines/search?${params.toString()}`);
        setResults(data.items);
        setTotal(data.total);
        setTotalPages(data.total_pages);
      } catch {
        setResults([]);
      } finally {
        setLoading(false);
      }
    },
    [query, category, dosageForm, rxFilter, sort, page]
  );

  useEffect(() => {
    fetchMedicines(Boolean(initialQ));
  }, [fetchMedicines]);

  const handleReset = () => {
    setQuery('');
    setCategory('all');
    setDosageForm('all');
    setRxFilter('all');
    setSort('relevance');
    setPage(1);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-6">
      <div className="space-y-4">
        <div className="space-y-1">
          <h1 className="text-2xl sm:text-3xl font-display font-bold text-slate-900 tracking-tight">
            Medicine Search Engine
          </h1>
          <p className="text-sm text-slate-600">
            Search across brand names, generic salt compositions, and manufacturers to compare local pharmacy availability.
          </p>
        </div>

        <div className="max-w-3xl">
          <MedicineSearchInput
            initialQuery={query}
            onSubmitSearch={(q) => {
              setQuery(q);
              setPage(1);
            }}
          />
        </div>
      </div>

      {/* Filters Toolbar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap items-center gap-4">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-700">
          <Filter className="w-4 h-4 text-sky-600" />
          Filters
        </div>

        <select
          aria-label="Filter by category"
          value={category}
          onChange={(e) => {
            setCategory(e.target.value);
            setPage(1);
          }}
          className="px-3 py-1.5 text-xs sm:text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-800 focus:outline-none focus:border-sky-600"
        >
          {CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {c === 'all' ? 'All Categories' : c}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter by dosage form"
          value={dosageForm}
          onChange={(e) => {
            setDosageForm(e.target.value);
            setPage(1);
          }}
          className="px-3 py-1.5 text-xs sm:text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-800 focus:outline-none focus:border-sky-600"
        >
          {DOSAGE_FORMS.map((d) => (
            <option key={d} value={d}>
              {d === 'all' ? 'All Dosage Forms' : d}
            </option>
          ))}
        </select>

        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
          {[
            { id: 'all', label: 'All' },
            { id: 'otc', label: 'OTC' },
            { id: 'rx', label: 'Rx Required' },
          ].map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => {
                setRxFilter(opt.id);
                setPage(1);
              }}
              className={`px-3 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                rxFilter === opt.id ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        <select
          aria-label="Sort results"
          value={sort}
          onChange={(e) => setSort(e.target.value)}
          className="px-3 py-1.5 text-xs sm:text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-800 focus:outline-none focus:border-sky-600 ml-auto"
        >
          <option value="relevance">Sort: Alphabetical (A–Z)</option>
          <option value="price_asc">Sort: Lowest Listed Price</option>
          <option value="availability">Sort: Most Available Pharmacies</option>
        </select>

        <button
          type="button"
          onClick={handleReset}
          className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          Reset
        </button>
      </div>

      {/* Results Count & Reference Disclaimer */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-slate-500">
        <span className="tabular-nums">
          Showing {results.length} of {total} cataloged medicines
          {query ? ` for "${query}"` : ''}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <Info className="w-3.5 h-3.5 text-sky-600 shrink-0" />
          Reference information only — consult a licensed physician or pharmacist for medical advice.
        </span>
      </div>

      {/* Results Grid */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <div key={n} className="h-48 bg-white border border-slate-200 rounded-xl animate-pulse p-5" />
          ))}
        </div>
      ) : results.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-3">
          <div className="text-base font-semibold text-slate-900">No matching medicines found</div>
          <p className="text-sm text-slate-600 max-w-md mx-auto">
            Try clearing your active filters or searching by generic salt composition (e.g., Paracetamol, Azithromycin, Metformin).
          </p>
          <button
            type="button"
            onClick={handleReset}
            className="px-4 py-2 text-sm font-medium text-white bg-sky-600 rounded-lg cursor-pointer"
          >
            Clear Filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {results.map((med) => (
            <div
              key={med.id}
              onClick={() => navigate(`/medicines/${med.id}`)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') navigate(`/medicines/${med.id}`);
              }}
              className="bg-white border border-slate-200 hover:border-sky-400 rounded-xl p-5 transition-colors cursor-pointer flex flex-col justify-between gap-4"
            >
              <div className="space-y-1.5">
                <div className="text-xs text-slate-500">
                  {med.category} · {med.dosage_form} · {med.strength}
                </div>
                <h2 className="text-base font-display font-bold text-slate-900">{med.name}</h2>
                <div className="text-xs font-medium text-slate-700">{med.salt_composition}</div>
                <div className="text-xs text-slate-500">
                  {med.manufacturer} · {med.prescription_required ? 'Prescription Required' : 'Over-the-Counter'}
                </div>
              </div>

              <div className="pt-3 border-t border-slate-100 flex items-center justify-between">
                <div>
                  {med.lowest_price !== null && med.lowest_price !== undefined ? (
                    <div className="text-sm font-mono font-semibold text-emerald-700 tabular-nums">
                      ₹{med.lowest_price.toFixed(2)}
                      {med.highest_price && med.highest_price > med.lowest_price
                        ? ` – ₹${med.highest_price.toFixed(2)}`
                        : ''}
                    </div>
                  ) : (
                    <div className="text-xs text-slate-500">Price unlisted</div>
                  )}
                  <div className="text-xs text-slate-500 tabular-nums">
                    Available at {med.available_pharmacies || 0} pharmacies
                  </div>
                </div>
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-sky-700">
                  Compare <ArrowRight className="w-3.5 h-3.5" />
                </span>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-2 pt-4">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            className="px-3 py-1.5 text-sm border border-slate-200 bg-white rounded-lg disabled:opacity-50 cursor-pointer"
          >
            Previous
          </button>
          <span className="text-sm text-slate-600 px-3 tabular-nums">
            Page {page} of {totalPages}
          </span>
          <button
            type="button"
            disabled={page >= totalPages}
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            className="px-3 py-1.5 text-sm border border-slate-200 bg-white rounded-lg disabled:opacity-50 cursor-pointer"
          >
            Next
          </button>
        </div>
      )}
    </div>
  );
}
