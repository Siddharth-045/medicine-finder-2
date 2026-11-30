import React, { useState, useEffect, useCallback } from 'react';
import {
  LayoutDashboard,
  Heart,
  History,
  MapPin,
  UserCog,
  LogOut,
  Search,
  Trash2,
  ArrowRight,
  FileSpreadsheet,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useRouter } from '../context/RouterContext';
import { apiRequest } from '../services/api';
import { GoogleSheetsPanel, type ExportDataset } from '../components/GoogleSheetsPanel';
import type { Medicine, SearchHistoryItem } from '../types';

type Tab = 'overview' | 'favourites' | 'history' | 'sheets' | 'profile';

export function CustomerDashboard() {
  const { user, logout, refreshProfile } = useAuth();
  const { navigate } = useRouter();

  const [tab, setTab] = useState<Tab>('overview');
  const [favourites, setFavourites] = useState<Medicine[]>([]);
  const [recentlyViewed, setRecentlyViewed] = useState<Medicine[]>([]);
  const [searchHistory, setSearchHistory] = useState<SearchHistoryItem[]>([]);
  const [loading, setLoading] = useState(true);

  // Profile & password forms
  const [profileForm, setProfileForm] = useState({
    full_name: user?.full_name || '',
    phone: user?.phone || '',
  });
  const [profileMsg, setProfileMsg] = useState('');
  const [pwdForm, setPwdForm] = useState({
    current_password: '',
    new_password: '',
    confirm_password: '',
  });
  const [pwdMsg, setPwdMsg] = useState('');

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    try {
      const data = await apiRequest<{
        favourites: Medicine[];
        recently_viewed: Medicine[];
        search_history: SearchHistoryItem[];
      }>('/users/dashboard');
      setFavourites(data.favourites);
      setRecentlyViewed(data.recently_viewed);
      setSearchHistory(data.search_history);
    } catch {
      // handled gracefully
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const removeFavourite = async (medicineId: number) => {
    await apiRequest(`/users/favourites/${medicineId}`, { method: 'DELETE' });
    setFavourites((prev) => prev.filter((m) => m.id !== medicineId));
  };

  const clearHistory = async () => {
    await apiRequest('/users/search-history', { method: 'DELETE' });
    setSearchHistory([]);
  };

  const handleProfileSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileMsg('');
    try {
      const res = await apiRequest<{ message: string }>('/users/profile', {
        method: 'PUT',
        body: JSON.stringify(profileForm),
      });
      await refreshProfile();
      setProfileMsg(res.message);
    } catch (err) {
      setProfileMsg(err instanceof Error ? err.message : 'Update failed.');
    }
  };

  const handlePasswordSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwdMsg('');
    try {
      const res = await apiRequest<{ message: string }>('/users/password', {
        method: 'PUT',
        body: JSON.stringify(pwdForm),
      });
      setPwdMsg(res.message);
      setPwdForm({ current_password: '', new_password: '', confirm_password: '' });
    } catch (err) {
      setPwdMsg(err instanceof Error ? err.message : 'Password update failed.');
    }
  };

  const navItems: Array<{ id: Tab; label: string; icon: React.ReactNode }> = [
    { id: 'overview', label: 'Overview', icon: <LayoutDashboard className="w-4 h-4" /> },
    { id: 'favourites', label: 'Favourite Medicines', icon: <Heart className="w-4 h-4" /> },
    { id: 'history', label: 'Search History', icon: <History className="w-4 h-4" /> },
    { id: 'sheets', label: 'Google Sheets Export', icon: <FileSpreadsheet className="w-4 h-4" /> },
    { id: 'profile', label: 'Profile Settings', icon: <UserCog className="w-4 h-4" /> },
  ];

  const customerDatasets: ExportDataset[] = [
    {
      id: 'customer_favourites',
      label: 'Favourite Medicines List',
      defaultTitle: 'My Saved Medicines - Medicine Finder',
      sheetTabName: 'SavedMedicines',
      rows: [
        ['Medicine Name', 'Brand', 'Generic Name', 'Salt Composition', 'Strength', 'Dosage Form', 'Lowest Listed Price (INR)'],
        ...favourites.map((m) => [
          m.name,
          m.brand_name,
          m.generic_name,
          m.salt_composition,
          m.strength,
          m.dosage_form,
          m.lowest_price ?? 'N/A',
        ]),
      ],
    },
  ];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Sidebar */}
        <aside className="lg:col-span-3 bg-white border border-slate-200 rounded-xl p-4 space-y-4">
          <div className="px-2 pb-3 border-b border-slate-100">
            <div className="text-xs text-slate-500">Customer Account</div>
            <div className="text-base font-display font-bold text-slate-900 truncate">{user?.full_name}</div>
            <div className="text-xs text-slate-500 truncate">{user?.email}</div>
          </div>

          <nav className="space-y-1">
            {navItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`w-full flex items-center gap-2.5 px-3 py-2 text-sm font-medium rounded-lg transition-colors cursor-pointer ${
                  tab === item.id ? 'bg-sky-50 text-sky-700' : 'text-slate-700 hover:bg-slate-50'
                }`}
              >
                {item.icon}
                {item.label}
              </button>
            ))}
            <button
              type="button"
              onClick={() => navigate('/search')}
              className="w-full flex items-center gap-2.5 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 rounded-lg cursor-pointer"
            >
              <Search className="w-4 h-4" />
              Find Medicine
            </button>
            <button
              type="button"
              onClick={() => navigate('/pharmacies')}
              className="w-full flex items-center gap-2.5 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 rounded-lg cursor-pointer"
            >
              <MapPin className="w-4 h-4" />
              Nearby Pharmacies
            </button>
          </nav>

          <div className="pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={() => {
                logout();
                navigate('/');
              }}
              className="w-full flex items-center gap-2.5 px-3 py-2 text-sm font-medium text-red-700 hover:bg-red-50 rounded-lg cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              Logout
            </button>
          </div>
        </aside>

        {/* Main Workspace */}
        <main className="lg:col-span-9 space-y-6">
          {tab === 'overview' && (
            <>
              <div className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h1 className="text-xl sm:text-2xl font-display font-bold text-slate-900">
                    Welcome back, {user?.full_name}
                  </h1>
                  <p className="text-sm text-slate-600 mt-1">
                    Quickly revisit saved medicines, past searches, and nearby approved pharmacies.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => navigate('/search')}
                  className="px-4 py-2 text-sm font-medium text-white bg-sky-600 hover:bg-sky-700 rounded-lg cursor-pointer whitespace-nowrap shrink-0"
                >
                  Search Medicines
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="bg-white border border-slate-200 rounded-xl p-5">
                  <div className="text-xs text-slate-500">Saved Favourites</div>
                  <div className="text-2xl font-display font-bold text-slate-900 mt-1 tabular-nums">
                    {favourites.length}
                  </div>
                </div>
                <div className="bg-white border border-slate-200 rounded-xl p-5">
                  <div className="text-xs text-slate-500">Recent Searches</div>
                  <div className="text-2xl font-display font-bold text-slate-900 mt-1 tabular-nums">
                    {searchHistory.length}
                  </div>
                </div>
                <div className="bg-white border border-slate-200 rounded-xl p-5">
                  <div className="text-xs text-slate-500">Recently Viewed</div>
                  <div className="text-2xl font-display font-bold text-slate-900 mt-1 tabular-nums">
                    {recentlyViewed.length}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
                  <div className="flex items-center justify-between">
                    <h2 className="text-base font-display font-bold text-slate-900">Recently Viewed Medicines</h2>
                    <button
                      type="button"
                      onClick={() => navigate('/search')}
                      className="text-xs font-semibold text-sky-700 hover:underline cursor-pointer"
                    >
                      Explore Catalog
                    </button>
                  </div>
                  {loading ? (
                    <div className="h-24 bg-slate-50 rounded-lg animate-pulse" />
                  ) : recentlyViewed.length === 0 ? (
                    <p className="text-sm text-slate-500">No medicines viewed yet.</p>
                  ) : (
                    <ul className="divide-y divide-slate-100">
                      {recentlyViewed.map((m) => (
                        <li key={m.id} className="py-2.5 flex items-center justify-between gap-3">
                          <div className="min-w-0">
                            <div className="text-sm font-medium text-slate-900 truncate">{m.name}</div>
                            <div className="text-xs text-slate-500 truncate">{m.generic_name} · {m.strength}</div>
                          </div>
                          <button
                            type="button"
                            onClick={() => navigate(`/medicines/${m.id}`)}
                            className="text-xs font-semibold text-sky-700 hover:underline shrink-0 cursor-pointer"
                          >
                            Compare
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
                  <div className="flex items-center justify-between">
                    <h2 className="text-base font-display font-bold text-slate-900">Recent Searches</h2>
                    <button
                      type="button"
                      onClick={() => setTab('history')}
                      className="text-xs font-semibold text-sky-700 hover:underline cursor-pointer"
                    >
                      View All
                    </button>
                  </div>
                  {searchHistory.length === 0 ? (
                    <p className="text-sm text-slate-500">Your medicine search queries will appear here.</p>
                  ) : (
                    <ul className="divide-y divide-slate-100">
                      {searchHistory.slice(0, 5).map((h) => (
                        <li key={h.id} className="py-2.5 flex items-center justify-between gap-3">
                          <div>
                            <div className="text-sm font-medium text-slate-900">{h.query}</div>
                            <div className="text-xs text-slate-500 tabular-nums">
                              {h.results_count} results · {h.searched_at}
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => navigate(`/search?q=${encodeURIComponent(h.query)}`)}
                            className="inline-flex items-center gap-1 text-xs font-semibold text-sky-700 cursor-pointer"
                          >
                            Run <ArrowRight className="w-3.5 h-3.5" />
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            </>
          )}

          {tab === 'favourites' && (
            <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
              <h2 className="text-lg font-display font-bold text-slate-900">Favourite Medicines</h2>
              {favourites.length === 0 ? (
                <div className="py-8 text-center space-y-3">
                  <p className="text-sm text-slate-500">You have not saved any favourite medicines yet.</p>
                  <button
                    type="button"
                    onClick={() => navigate('/search')}
                    className="px-4 py-2 text-sm font-medium text-white bg-sky-600 rounded-lg cursor-pointer"
                  >
                    Browse Medicines
                  </button>
                </div>
              ) : (
                <div className="divide-y divide-slate-100">
                  {favourites.map((med) => (
                    <div key={med.id} className="py-3.5 flex items-center justify-between gap-4">
                      <div>
                        <div className="text-sm font-semibold text-slate-900">{med.name}</div>
                        <div className="text-xs text-slate-500">
                          {med.salt_composition} · {med.manufacturer}
                        </div>
                        {med.lowest_price !== null && med.lowest_price !== undefined && (
                          <div className="text-xs font-mono font-semibold text-emerald-700 mt-0.5 tabular-nums">
                            Lowest Listed: ₹{med.lowest_price.toFixed(2)}
                          </div>
                        )}
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => navigate(`/medicines/${med.id}`)}
                          className="px-3 py-1.5 text-xs font-medium text-sky-700 bg-sky-50 rounded-lg cursor-pointer"
                        >
                          Compare Prices
                        </button>
                        <button
                          type="button"
                          onClick={() => removeFavourite(med.id)}
                          aria-label="Remove favourite"
                          className="p-2 text-slate-400 hover:text-red-600 rounded-lg cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {tab === 'history' && (
            <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-display font-bold text-slate-900">Search History</h2>
                {searchHistory.length > 0 && (
                  <button
                    type="button"
                    onClick={clearHistory}
                    className="text-xs font-medium text-red-600 hover:underline cursor-pointer"
                  >
                    Clear History
                  </button>
                )}
              </div>
              {searchHistory.length === 0 ? (
                <p className="text-sm text-slate-500">No recorded searches.</p>
              ) : (
                <div className="divide-y divide-slate-100">
                  {searchHistory.map((item) => (
                    <div key={item.id} className="py-3 flex items-center justify-between">
                      <div>
                        <div className="text-sm font-medium text-slate-900">{item.query}</div>
                        <div className="text-xs text-slate-500 tabular-nums">
                          {item.results_count} matches · {item.searched_at}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => navigate(`/search?q=${encodeURIComponent(item.query)}`)}
                        className="px-3 py-1.5 text-xs font-medium text-sky-700 bg-sky-50 rounded-lg cursor-pointer"
                      >
                        Search Again
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {tab === 'profile' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <form onSubmit={handleProfileSave} className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
                <h2 className="text-base font-display font-bold text-slate-900">Update Profile</h2>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Full Name</label>
                  <input
                    type="text"
                    required
                    value={profileForm.full_name}
                    onChange={(e) => setProfileForm({ ...profileForm, full_name: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Phone Number</label>
                  <input
                    type="tel"
                    required
                    value={profileForm.phone}
                    onChange={(e) => setProfileForm({ ...profileForm, phone: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                  />
                </div>
                {profileMsg && <div className="text-xs font-medium text-sky-700">{profileMsg}</div>}
                <button
                  type="submit"
                  className="px-4 py-2 text-sm font-medium text-white bg-sky-600 hover:bg-sky-700 rounded-lg cursor-pointer"
                >
                  Save Profile
                </button>
              </form>

              <form onSubmit={handlePasswordSave} className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
                <h2 className="text-base font-display font-bold text-slate-900">Change Password</h2>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Current Password</label>
                  <input
                    type="password"
                    required
                    value={pwdForm.current_password}
                    onChange={(e) => setPwdForm({ ...pwdForm, current_password: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">New Password</label>
                  <input
                    type="password"
                    required
                    minLength={8}
                    value={pwdForm.new_password}
                    onChange={(e) => setPwdForm({ ...pwdForm, new_password: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Confirm New Password</label>
                  <input
                    type="password"
                    required
                    minLength={8}
                    value={pwdForm.confirm_password}
                    onChange={(e) => setPwdForm({ ...pwdForm, confirm_password: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                  />
                </div>
                {pwdMsg && <div className="text-xs font-medium text-sky-700">{pwdMsg}</div>}
                <button
                  type="submit"
                  className="px-4 py-2 text-sm font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg cursor-pointer"
                >
                  Update Password
                </button>
              </form>
            </div>
          )}

          {tab === 'sheets' && <GoogleSheetsPanel datasets={customerDatasets} />}
        </main>
      </div>
    </div>
  );
}
