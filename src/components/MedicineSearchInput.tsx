import React, { useState, useEffect, useRef } from 'react';
import { Search, ArrowRight, Loader2 } from 'lucide-react';
import { apiRequest } from '../services/api';
import type { Medicine } from '../types';
import { useRouter } from '../context/RouterContext';

interface MedicineSearchInputProps {
  initialQuery?: string;
  placeholder?: string;
  onSubmitSearch?: (query: string) => void;
  size?: 'hero' | 'compact';
}

export function MedicineSearchInput({
  initialQuery = '',
  placeholder = 'Search by medicine, brand, salt composition, or manufacturer...',
  onSubmitSearch,
  size = 'hero',
}: MedicineSearchInputProps) {
  const { navigate } = useRouter();
  const [query, setQuery] = useState(initialQuery);
  const [suggestions, setSuggestions] = useState<Medicine[]>([]);
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setQuery(initialQuery);
  }, [initialQuery]);

  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setSuggestions([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    const timer = setTimeout(async () => {
      try {
        const res = await apiRequest<{ items: Medicine[] }>(
          `/medicines/search?q=${encodeURIComponent(trimmed)}&limit=6`
        );
        setSuggestions(res.items);
      } catch {
        setSuggestions([]);
      } finally {
        setLoading(false);
      }
    }, 220);

    return () => clearTimeout(timer);
  }, [query]);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setOpen(false);
    const trimmed = query.trim();
    if (onSubmitSearch) {
      onSubmitSearch(trimmed);
    } else {
      navigate(trimmed ? `/search?q=${encodeURIComponent(trimmed)}` : '/search');
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!open || suggestions.length === 0) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((prev) => (prev + 1) % suggestions.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((prev) => (prev <= 0 ? suggestions.length - 1 : prev - 1));
    } else if (e.key === 'Enter' && activeIndex >= 0) {
      e.preventDefault();
      const chosen = suggestions[activeIndex];
      setOpen(false);
      navigate(`/medicines/${chosen.id}`);
    } else if (e.key === 'Escape') {
      setOpen(false);
    }
  };

  return (
    <div ref={containerRef} className="relative w-full">
      <form
        onSubmit={handleSubmit}
        className={`flex items-center bg-white border border-slate-200 rounded-xl shadow-sm focus-within:border-sky-600 focus-within:ring-2 focus-within:ring-sky-600/15 transition-all ${
          size === 'hero' ? 'p-1.5' : 'p-1'
        }`}
      >
        <div className="pl-3 pr-2 text-slate-400 shrink-0">
          {loading ? <Loader2 className="w-5 h-5 animate-spin text-sky-600" /> : <Search className="w-5 h-5" />}
        </div>
        <input
          type="text"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
            setActiveIndex(-1);
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          aria-label="Search medicines"
          className={`w-full bg-transparent text-slate-900 placeholder:text-slate-400 focus:outline-none ${
            size === 'hero' ? 'text-sm sm:text-base py-2.5' : 'text-sm py-2'
          }`}
        />
        <button
          type="submit"
          className={`inline-flex items-center gap-1.5 bg-sky-600 hover:bg-sky-700 text-white font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            size === 'hero' ? 'px-5 py-2.5 text-sm' : 'px-4 py-2 text-xs'
          }`}
        >
          <span>Search</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </form>

      {open && query.trim().length >= 2 && (
        <div className="absolute left-0 right-0 mt-2 bg-white border border-slate-200 rounded-xl shadow-lg z-50 overflow-hidden">
          {suggestions.length > 0 ? (
            <ul role="listbox" className="divide-y divide-slate-100">
              {suggestions.map((med, idx) => (
                <li key={med.id}>
                  <button
                    type="button"
                    onClick={() => {
                      setOpen(false);
                      navigate(`/medicines/${med.id}`);
                    }}
                    className={`w-full text-left px-4 py-3 flex items-center justify-between gap-4 hover:bg-slate-50 transition-colors cursor-pointer ${
                      idx === activeIndex ? 'bg-sky-50' : ''
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-slate-900 truncate">{med.name}</div>
                      <div className="text-xs text-slate-500 truncate">
                        {med.generic_name} · {med.strength} · {med.manufacturer}
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      {med.lowest_price !== null && med.lowest_price !== undefined ? (
                        <div className="text-xs font-mono font-semibold text-emerald-700 tabular-nums">
                          From ₹{med.lowest_price.toFixed(2)}
                        </div>
                      ) : (
                        <div className="text-xs text-slate-400">Check stock</div>
                      )}
                      <div className="text-[11px] text-slate-500">
                        {med.available_pharmacies || 0} pharmacies
                      </div>
                    </div>
                  </button>
                </li>
              ))}
              <li>
                <button
                  type="button"
                  onClick={handleSubmit}
                  className="w-full px-4 py-2.5 text-xs font-medium text-sky-700 bg-slate-50 hover:bg-slate-100 text-left cursor-pointer"
                >
                  View all matching results for "{query.trim()}" →
                </button>
              </li>
            </ul>
          ) : (
            !loading && (
              <div className="px-4 py-3 text-sm text-slate-500">
                No medicines found matching "{query.trim()}". Try searching by generic salt name.
              </div>
            )
          )}
        </div>
      )}
    </div>
  );
}
