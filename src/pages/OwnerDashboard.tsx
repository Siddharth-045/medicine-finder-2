import React, { useState, useEffect, useCallback } from 'react';
import {
  LayoutDashboard,
  Building2,
  Package,
  PlusCircle,
  History,
  LogOut,
  Search,
  Edit3,
  Trash2,
  AlertCircle,
  X,
  FileSpreadsheet,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useRouter } from '../context/RouterContext';
import { apiRequest } from '../services/api';
import { AvailabilityBadge } from '../components/AvailabilityBadge';
import { GoogleSheetsPanel, type ExportDataset } from '../components/GoogleSheetsPanel';
import type {
  OwnerInventoryItem,
  InventoryHistoryItem,
  Medicine,
  Pharmacy,
  AvailabilityStatus,
} from '../types';

type OwnerTab = 'dashboard' | 'pharmacy' | 'inventory' | 'add' | 'history' | 'sheets';

export function OwnerDashboard() {
  const { user, logout } = useAuth();
  const { navigate } = useRouter();

  const [tab, setTab] = useState<OwnerTab>('dashboard');
  const [pharmacy, setPharmacy] = useState<Pharmacy | null>(null);
  const [items, setItems] = useState<OwnerInventoryItem[]>([]);
  const [stats, setStats] = useState({
    total_medicines: 0,
    total_units: 0,
    low_stock: 0,
    out_of_stock: 0,
    recent_updates: 0,
  });
  const [history, setHistory] = useState<InventoryHistoryItem[]>([]);
  const [catalog, setCatalog] = useState<Medicine[]>([]);

  const [searchQ, setSearchQ] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [banner, setBanner] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Add Medicine form
  const [addForm, setAddForm] = useState({
    medicine_id: '',
    price: '',
    quantity: '',
    availability_status: 'in_stock' as AvailabilityStatus,
    note: '',
  });

  // Edit Inventory modal
  const [editingItem, setEditingItem] = useState<OwnerInventoryItem | null>(null);
  const [editForm, setEditForm] = useState({
    price: '',
    quantity: '',
    availability_status: 'in_stock' as AvailabilityStatus,
    note: '',
  });

  // Delete confirmation modal
  const [deletingItem, setDeletingItem] = useState<OwnerInventoryItem | null>(null);

  // Pharmacy profile edit form
  const [pharmForm, setPharmForm] = useState({
    name: '',
    address: '',
    city: '',
    state: '',
    pin_code: '',
    phone: '',
    email: '',
    opening_hours: '',
    latitude: 0,
    longitude: 0,
  });

  const loadData = useCallback(async () => {
    try {
      const params = new URLSearchParams();
      if (searchQ.trim()) params.set('q', searchQ.trim());
      if (statusFilter !== 'all') params.set('status', statusFilter);

      const inv = await apiRequest<{
        items: OwnerInventoryItem[];
        stats: typeof stats;
        pharmacy: Pharmacy | null;
      }>(`/inventory?${params.toString()}`);

      setItems(inv.items);
      setStats(inv.stats);
      setPharmacy(inv.pharmacy);

      if (inv.pharmacy) {
        setPharmForm({
          name: inv.pharmacy.name,
          address: inv.pharmacy.address,
          city: inv.pharmacy.city,
          state: inv.pharmacy.state,
          pin_code: inv.pharmacy.pin_code,
          phone: inv.pharmacy.phone,
          email: inv.pharmacy.email,
          opening_hours: inv.pharmacy.opening_hours,
          latitude: inv.pharmacy.latitude,
          longitude: inv.pharmacy.longitude,
        });
      }
    } catch {
      // handled
    }
  }, [searchQ, statusFilter]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    apiRequest<{ items: Medicine[] }>('/medicines?limit=100').then((d) => setCatalog(d.items)).catch(() => {});
    apiRequest<{ items: InventoryHistoryItem[] }>('/inventory/history').then((d) => setHistory(d.items)).catch(() => {});
  }, []);

  const handleAddMedicine = async (e: React.FormEvent) => {
    e.preventDefault();
    setBanner(null);
    try {
      const res = await apiRequest<{ message: string }>('/inventory', {
        method: 'POST',
        body: JSON.stringify({
          medicine_id: Number(addForm.medicine_id),
          price: Number(addForm.price),
          quantity: Number(addForm.quantity),
          availability_status: addForm.availability_status,
          note: addForm.note,
        }),
      });
      setBanner({ type: 'success', text: res.message });
      setAddForm({ medicine_id: '', price: '', quantity: '', availability_status: 'in_stock', note: '' });
      await loadData();
      apiRequest<{ items: InventoryHistoryItem[] }>('/inventory/history').then((d) => setHistory(d.items));
      setTab('inventory');
    } catch (err) {
      setBanner({ type: 'error', text: err instanceof Error ? err.message : 'Unable to add medicine.' });
    }
  };

  const openEditModal = (item: OwnerInventoryItem) => {
    setEditingItem(item);
    setEditForm({
      price: String(item.price),
      quantity: String(item.quantity),
      availability_status: item.availability_status,
      note: '',
    });
  };

  const handleEditSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingItem) return;
    setBanner(null);
    try {
      const res = await apiRequest<{ message: string }>(`/inventory/${editingItem.id}`, {
        method: 'PUT',
        body: JSON.stringify({
          price: Number(editForm.price),
          quantity: Number(editForm.quantity),
          availability_status: editForm.availability_status,
          note: editForm.note || 'Stock & price update',
        }),
      });
      setBanner({ type: 'success', text: res.message });
      setEditingItem(null);
      await loadData();
      apiRequest<{ items: InventoryHistoryItem[] }>('/inventory/history').then((d) => setHistory(d.items));
    } catch (err) {
      setBanner({ type: 'error', text: err instanceof Error ? err.message : 'Update failed.' });
    }
  };

  const handleDeleteConfirm = async () => {
    if (!deletingItem) return;
    try {
      const res = await apiRequest<{ message: string }>(`/inventory/${deletingItem.id}`, {
        method: 'DELETE',
      });
      setBanner({ type: 'success', text: res.message });
      setDeletingItem(null);
      await loadData();
      apiRequest<{ items: InventoryHistoryItem[] }>('/inventory/history').then((d) => setHistory(d.items));
    } catch (err) {
      setBanner({ type: 'error', text: err instanceof Error ? err.message : 'Delete failed.' });
    }
  };

  const handleSavePharmacy = async (e: React.FormEvent) => {
    e.preventDefault();
    setBanner(null);
    try {
      const res = await apiRequest<{ message: string; pharmacy: Pharmacy }>('/owner/pharmacy', {
        method: 'PUT',
        body: JSON.stringify(pharmForm),
      });
      setPharmacy(res.pharmacy);
      setBanner({ type: 'success', text: res.message });
    } catch (err) {
      setBanner({ type: 'error', text: err instanceof Error ? err.message : 'Update failed.' });
    }
  };

  const sidebarLinks: Array<{ id: OwnerTab; label: string; icon: React.ReactNode }> = [
    { id: 'dashboard', label: 'Dashboard', icon: <LayoutDashboard className="w-4 h-4" /> },
    { id: 'pharmacy', label: 'My Pharmacy', icon: <Building2 className="w-4 h-4" /> },
    { id: 'inventory', label: 'Manage Inventory', icon: <Package className="w-4 h-4" /> },
    { id: 'add', label: 'Add Medicine', icon: <PlusCircle className="w-4 h-4" /> },
    { id: 'history', label: 'Inventory History', icon: <History className="w-4 h-4" /> },
    { id: 'sheets', label: 'Google Sheets Sync', icon: <FileSpreadsheet className="w-4 h-4" /> },
  ];

  const sheetDatasets: ExportDataset[] = [
    {
      id: 'owner_inventory',
      label: 'Pharmacy Inventory',
      defaultTitle: `${pharmacy?.name || 'Pharmacy'} - Inventory`,
      sheetTabName: 'Inventory',
      rows: [
        ['Inventory ID', 'Medicine ID', 'Medicine Name', 'Brand', 'Strength', 'Price (INR)', 'Quantity', 'Status', 'Last Updated'],
        ...items.map((item) => [
          item.id,
          item.medicine_id,
          item.medicine_name,
          item.brand_name,
          item.strength,
          item.price,
          item.quantity,
          item.availability_status,
          item.last_updated_at,
        ]),
      ],
    },
  ];

  const handleImportFromSheet = async (headers: string[], dataRows: string[][]): Promise<string> => {
    const lowerHeaders = headers.map((h) => h.trim().toLowerCase());
    const idxMedId = lowerHeaders.findIndex((h) => h.includes('medicine id') || h === 'medicine_id');
    const idxName = lowerHeaders.findIndex((h) => h.includes('medicine name') || h === 'name');
    const idxPrice = lowerHeaders.findIndex((h) => h.includes('price'));
    const idxQty = lowerHeaders.findIndex((h) => h.includes('quantity') || h === 'qty');
    const idxStatus = lowerHeaders.findIndex((h) => h.includes('status'));

    if (idxPrice < 0 || idxQty < 0 || (idxMedId < 0 && idxName < 0)) {
      throw new Error('Sheet must include Price, Quantity, and either Medicine ID or Medicine Name columns.');
    }

    let updatedCount = 0;
    let addedCount = 0;

    for (const row of dataRows) {
      const priceVal = Number(row[idxPrice]);
      const qtyVal = Math.round(Number(row[idxQty]));
      if (!Number.isFinite(priceVal) || priceVal < 0 || !Number.isFinite(qtyVal) || qtyVal < 0) continue;

      const medIdVal = idxMedId >= 0 ? Number(row[idxMedId]) : NaN;
      const medNameVal = idxName >= 0 ? String(row[idxName] || '').trim().toLowerCase() : '';
      const statusVal = idxStatus >= 0 ? String(row[idxStatus] || '').trim() : undefined;

      const existingInv = items.find(
        (i) => (Number.isInteger(medIdVal) && i.medicine_id === medIdVal) || (medNameVal && i.medicine_name.toLowerCase() === medNameVal)
      );

      if (existingInv) {
        await apiRequest(`/inventory/${existingInv.id}`, {
          method: 'PUT',
          body: JSON.stringify({
            price: priceVal,
            quantity: qtyVal,
            availability_status: statusVal,
            note: 'Synced from Google Sheets',
          }),
        });
        updatedCount++;
      } else {
        const masterMed = catalog.find(
          (m) => (Number.isInteger(medIdVal) && m.id === medIdVal) || (medNameVal && m.name.toLowerCase() === medNameVal)
        );
        if (masterMed) {
          await apiRequest('/inventory', {
            method: 'POST',
            body: JSON.stringify({
              medicine_id: masterMed.id,
              price: priceVal,
              quantity: qtyVal,
              availability_status: statusVal,
              note: 'Imported from Google Sheets',
            }),
          });
          addedCount++;
        }
      }
    }

    await loadData();
    apiRequest<{ items: InventoryHistoryItem[] }>('/inventory/history').then((d) => setHistory(d.items)).catch(() => {});
    return `Google Sheets sync complete: ${updatedCount} inventory items updated, ${addedCount} items added.`;
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <aside className="lg:col-span-3 bg-white border border-slate-200 rounded-xl p-4 space-y-4">
          <div className="px-2 pb-3 border-b border-slate-100">
            <div className="text-xs text-slate-500">Pharmacy Owner Portal</div>
            <div className="text-base font-display font-bold text-slate-900 truncate">
              {pharmacy?.name || user?.full_name}
            </div>
            <div className="text-xs text-slate-500 truncate">{user?.email}</div>
          </div>

          <nav className="space-y-1">
            {sidebarLinks.map((link) => (
              <button
                key={link.id}
                type="button"
                onClick={() => setTab(link.id)}
                className={`w-full flex items-center gap-2.5 px-3 py-2 text-sm font-medium rounded-lg transition-colors cursor-pointer ${
                  tab === link.id ? 'bg-sky-50 text-sky-700' : 'text-slate-700 hover:bg-slate-50'
                }`}
              >
                {link.icon}
                {link.label}
              </button>
            ))}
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

        <main className="lg:col-span-9 space-y-6">
          {!pharmacy ? (
            <div className="bg-white border border-slate-200 rounded-xl p-8 text-center space-y-4">
              <Building2 className="w-10 h-10 text-sky-600 mx-auto" />
              <h1 className="text-xl font-display font-bold text-slate-900">No Pharmacy Registered Yet</h1>
              <p className="text-sm text-slate-600 max-w-md mx-auto">
                Submit your pharmacy license, address, and map coordinates to start managing inventory.
              </p>
              <button
                type="button"
                onClick={() => navigate('/register-pharmacy')}
                className="px-4 py-2 text-sm font-medium text-white bg-sky-600 rounded-lg cursor-pointer"
              >
                Register Pharmacy Now
              </button>
            </div>
          ) : (
            <>
              {pharmacy.approval_status !== 'approved' && (
                <div
                  className={`p-4 rounded-xl border flex items-start gap-3 text-sm ${
                    pharmacy.approval_status === 'pending'
                      ? 'bg-amber-50 border-amber-200 text-amber-900'
                      : 'bg-red-50 border-red-200 text-red-900'
                  }`}
                >
                  <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
                  <div>
                    <div className="font-semibold">
                      Approval Status: {pharmacy.approval_status.toUpperCase()}
                    </div>
                    <div className="text-xs mt-0.5">
                      {pharmacy.approval_status === 'pending'
                        ? 'Your pharmacy application is awaiting administrator verification. You can prepare inventory now, and listings will appear publicly once approved.'
                        : 'Your pharmacy application was rejected. Please review your pharmacy details or contact support.'}
                    </div>
                  </div>
                </div>
              )}

              {banner && (
                <div
                  className={`p-3 rounded-lg border text-xs font-medium flex items-center justify-between ${
                    banner.type === 'success'
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                      : 'bg-red-50 border-red-200 text-red-800'
                  }`}
                >
                  <span>{banner.text}</span>
                  <button type="button" onClick={() => setBanner(null)} className="cursor-pointer">
                    <X className="w-4 h-4" />
                  </button>
                </div>
              )}

              {tab === 'dashboard' && (
                <>
                  <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                    <div className="bg-white border border-slate-200 rounded-xl p-5">
                      <div className="text-xs text-slate-500">Total Medicines</div>
                      <div className="text-2xl font-display font-bold text-slate-900 mt-1 tabular-nums">
                        {stats.total_medicines}
                      </div>
                    </div>
                    <div className="bg-white border border-slate-200 rounded-xl p-5">
                      <div className="text-xs text-slate-500">Total Stock Units</div>
                      <div className="text-2xl font-display font-bold text-slate-900 mt-1 tabular-nums">
                        {stats.total_units}
                      </div>
                    </div>
                    <div className="bg-white border border-slate-200 rounded-xl p-5">
                      <div className="text-xs text-slate-500">Low-Stock Alerts</div>
                      <div className="text-2xl font-display font-bold text-amber-700 mt-1 tabular-nums">
                        {stats.low_stock}
                      </div>
                    </div>
                    <div className="bg-white border border-slate-200 rounded-xl p-5">
                      <div className="text-xs text-slate-500">Out of Stock</div>
                      <div className="text-2xl font-display font-bold text-red-700 mt-1 tabular-nums">
                        {stats.out_of_stock}
                      </div>
                    </div>
                  </div>

                  <div className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div>
                      <h2 className="text-lg font-display font-bold text-slate-900">Quick Inventory Actions</h2>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Keep counter prices and quantities current so nearby patients see accurate availability.
                      </p>
                    </div>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => setTab('add')}
                        className="px-4 py-2 text-xs font-medium text-white bg-sky-600 hover:bg-sky-700 rounded-lg cursor-pointer"
                      >
                        Add Medicine
                      </button>
                      <button
                        type="button"
                        onClick={() => setTab('inventory')}
                        className="px-4 py-2 text-xs font-medium text-slate-700 border border-slate-200 hover:bg-slate-50 rounded-lg cursor-pointer"
                      >
                        Manage Inventory
                      </button>
                    </div>
                  </div>
                </>
              )}

              {tab === 'inventory' && (
                <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <h2 className="text-lg font-display font-bold text-slate-900">Manage Inventory</h2>
                    <button
                      type="button"
                      onClick={() => setTab('add')}
                      className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-white bg-sky-600 hover:bg-sky-700 rounded-lg cursor-pointer"
                    >
                      <PlusCircle className="w-4 h-4" />
                      Add Medicine
                    </button>
                  </div>

                  <div className="flex flex-wrap gap-3">
                    <div className="relative flex-1 min-w-[200px]">
                      <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={searchQ}
                        onChange={(e) => setSearchQ(e.target.value)}
                        placeholder="Search your inventory..."
                        className="w-full pl-9 pr-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg"
                      />
                    </div>
                    <select
                      value={statusFilter}
                      onChange={(e) => setStatusFilter(e.target.value)}
                      className="px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg"
                    >
                      <option value="all">All Statuses</option>
                      <option value="in_stock">In Stock</option>
                      <option value="low_stock">Low Stock</option>
                      <option value="out_of_stock">Out of Stock</option>
                      <option value="unknown">Availability Unknown</option>
                    </select>
                  </div>

                  {items.length === 0 ? (
                    <div className="py-10 text-center text-sm text-slate-500">
                      No inventory items match your filter. Click "Add Medicine" to list a product.
                    </div>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse text-sm">
                        <thead>
                          <tr className="border-b border-slate-200 text-xs font-semibold text-slate-500 uppercase tracking-wider">
                            <th className="py-2.5 pr-4">Medicine</th>
                            <th className="py-2.5 pr-4">Brand / Strength</th>
                            <th className="py-2.5 pr-4 text-right">Price</th>
                            <th className="py-2.5 pr-4 text-right">Qty</th>
                            <th className="py-2.5 pr-4">Status</th>
                            <th className="py-2.5 pr-4">Updated</th>
                            <th className="py-2.5 text-right">Actions</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {items.map((item) => (
                            <tr key={item.id} className="hover:bg-slate-50">
                              <td className="py-3 pr-4 font-medium text-slate-900">{item.medicine_name}</td>
                              <td className="py-3 pr-4 text-xs text-slate-600">
                                {item.brand_name} · {item.strength}
                              </td>
                              <td className="py-3 pr-4 text-right font-mono font-semibold text-slate-900 tabular-nums">
                                ₹{item.price.toFixed(2)}
                              </td>
                              <td className="py-3 pr-4 text-right font-mono text-slate-700 tabular-nums">
                                {item.quantity}
                              </td>
                              <td className="py-3 pr-4">
                                <AvailabilityBadge status={item.availability_status} />
                              </td>
                              <td className="py-3 pr-4 text-xs font-mono text-slate-500 tabular-nums">
                                {item.last_updated_at}
                              </td>
                              <td className="py-3 text-right whitespace-nowrap">
                                <button
                                  type="button"
                                  onClick={() => openEditModal(item)}
                                  className="p-1.5 text-sky-700 hover:bg-sky-50 rounded cursor-pointer mr-1"
                                  aria-label="Edit inventory"
                                >
                                  <Edit3 className="w-4 h-4" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setDeletingItem(item)}
                                  className="p-1.5 text-red-600 hover:bg-red-50 rounded cursor-pointer"
                                  aria-label="Delete inventory"
                                >
                                  <Trash2 className="w-4 h-4" />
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

              {tab === 'add' && (
                <form
                  onSubmit={handleAddMedicine}
                  className="bg-white border border-slate-200 rounded-xl p-6 space-y-4 max-w-2xl"
                >
                  <h2 className="text-lg font-display font-bold text-slate-900">Add Medicine to Inventory</h2>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Select Master Medicine</label>
                    <select
                      required
                      value={addForm.medicine_id}
                      onChange={(e) => setAddForm({ ...addForm, medicine_id: e.target.value })}
                      className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                    >
                      <option value="">-- Choose a medicine --</option>
                      {catalog.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.name} ({m.generic_name} · {m.strength})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">Listed Price (₹)</label>
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        required
                        value={addForm.price}
                        onChange={(e) => setAddForm({ ...addForm, price: e.target.value })}
                        className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">Available Quantity</label>
                      <input
                        type="number"
                        min="0"
                        required
                        value={addForm.quantity}
                        onChange={(e) => setAddForm({ ...addForm, quantity: e.target.value })}
                        className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">Status Override</label>
                      <select
                        value={addForm.availability_status}
                        onChange={(e) =>
                          setAddForm({ ...addForm, availability_status: e.target.value as AvailabilityStatus })
                        }
                        className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                      >
                        <option value="in_stock">In Stock</option>
                        <option value="low_stock">Low Stock</option>
                        <option value="out_of_stock">Out of Stock</option>
                        <option value="unknown">Availability Unknown</option>
                      </select>
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Update Note (Optional)</label>
                    <input
                      type="text"
                      value={addForm.note}
                      onChange={(e) => setAddForm({ ...addForm, note: e.target.value })}
                      placeholder="Initial stock entry"
                      className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                    />
                  </div>
                  <button
                    type="submit"
                    className="px-5 py-2.5 text-sm font-medium text-white bg-sky-600 hover:bg-sky-700 rounded-lg cursor-pointer"
                  >
                    Add to Inventory
                  </button>
                </form>
              )}

              {tab === 'history' && (
                <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
                  <h2 className="text-lg font-display font-bold text-slate-900">Inventory Update History</h2>
                  {history.length === 0 ? (
                    <p className="text-sm text-slate-500">No inventory history logged yet.</p>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse text-xs sm:text-sm">
                        <thead>
                          <tr className="border-b border-slate-200 text-xs font-semibold text-slate-500 uppercase">
                            <th className="py-2 pr-3">Medicine</th>
                            <th className="py-2 pr-3">Action</th>
                            <th className="py-2 pr-3 text-right">Price Change</th>
                            <th className="py-2 pr-3 text-right">Qty Change</th>
                            <th className="py-2 pr-3">Note</th>
                            <th className="py-2">Timestamp</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {history.map((h) => (
                            <tr key={h.id}>
                              <td className="py-2.5 pr-3 font-medium text-slate-900">{h.medicine_name}</td>
                              <td className="py-2.5 pr-3 capitalize text-slate-600">{h.action_type}</td>
                              <td className="py-2.5 pr-3 text-right font-mono tabular-nums">
                                {h.previous_price !== null ? `₹${h.previous_price}` : '—'} →{' '}
                                {h.new_price !== null ? `₹${h.new_price}` : '—'}
                              </td>
                              <td className="py-2.5 pr-3 text-right font-mono tabular-nums">
                                {h.previous_quantity ?? '—'} → {h.new_quantity ?? '—'}
                              </td>
                              <td className="py-2.5 pr-3 text-slate-600">{h.note || '—'}</td>
                              <td className="py-2.5 font-mono text-xs text-slate-500 tabular-nums">{h.created_at}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}

              {tab === 'pharmacy' && (
                <form
                  onSubmit={handleSavePharmacy}
                  className="bg-white border border-slate-200 rounded-xl p-6 space-y-4"
                >
                  <h2 className="text-lg font-display font-bold text-slate-900">My Pharmacy Profile</h2>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">Pharmacy Name</label>
                      <input
                        type="text"
                        required
                        value={pharmForm.name}
                        onChange={(e) => setPharmForm({ ...pharmForm, name: e.target.value })}
                        className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">Opening Hours</label>
                      <input
                        type="text"
                        required
                        value={pharmForm.opening_hours}
                        onChange={(e) => setPharmForm({ ...pharmForm, opening_hours: e.target.value })}
                        className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Address</label>
                    <input
                      type="text"
                      required
                      value={pharmForm.address}
                      onChange={(e) => setPharmForm({ ...pharmForm, address: e.target.value })}
                      className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">City</label>
                      <input
                        type="text"
                        required
                        value={pharmForm.city}
                        onChange={(e) => setPharmForm({ ...pharmForm, city: e.target.value })}
                        className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">State</label>
                      <input
                        type="text"
                        required
                        value={pharmForm.state}
                        onChange={(e) => setPharmForm({ ...pharmForm, state: e.target.value })}
                        className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">PIN Code</label>
                      <input
                        type="text"
                        required
                        value={pharmForm.pin_code}
                        onChange={(e) => setPharmForm({ ...pharmForm, pin_code: e.target.value })}
                        className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg font-mono"
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">Phone</label>
                      <input
                        type="text"
                        required
                        value={pharmForm.phone}
                        onChange={(e) => setPharmForm({ ...pharmForm, phone: e.target.value })}
                        className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">Contact Email</label>
                      <input
                        type="email"
                        required
                        value={pharmForm.email}
                        onChange={(e) => setPharmForm({ ...pharmForm, email: e.target.value })}
                        className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                      />
                    </div>
                  </div>
                  <button
                    type="submit"
                    className="px-5 py-2.5 text-sm font-medium text-white bg-sky-600 hover:bg-sky-700 rounded-lg cursor-pointer"
                  >
                    Save Pharmacy Details
                  </button>
                </form>
              )}

              {tab === 'sheets' && (
                <GoogleSheetsPanel
                  datasets={sheetDatasets}
                  onImportRows={handleImportFromSheet}
                  importHint="To import updates from a Google Sheet, ensure columns include Medicine ID (or Medicine Name), Price, and Quantity."
                />
              )}
            </>
          )}
        </main>
      </div>

      {/* Edit Modal */}
      {editingItem && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl max-w-md w-full p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-display font-bold text-slate-900">
                Update {editingItem.medicine_name}
              </h3>
              <button type="button" onClick={() => setEditingItem(null)} className="text-slate-400 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleEditSave} className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Price (₹)</label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  required
                  value={editForm.price}
                  onChange={(e) => setEditForm({ ...editForm, price: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Quantity</label>
                <input
                  type="number"
                  min="0"
                  required
                  value={editForm.quantity}
                  onChange={(e) => setEditForm({ ...editForm, quantity: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Availability Status</label>
                <select
                  value={editForm.availability_status}
                  onChange={(e) =>
                    setEditForm({ ...editForm, availability_status: e.target.value as AvailabilityStatus })
                  }
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                >
                  <option value="in_stock">In Stock</option>
                  <option value="low_stock">Low Stock</option>
                  <option value="out_of_stock">Out of Stock</option>
                  <option value="unknown">Availability Unknown</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Reason / Note</label>
                <input
                  type="text"
                  value={editForm.note}
                  onChange={(e) => setEditForm({ ...editForm, note: e.target.value })}
                  placeholder="Restocked morning batch"
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingItem(null)}
                  className="px-4 py-2 text-sm border border-slate-200 rounded-lg cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-sm font-medium text-white bg-sky-600 hover:bg-sky-700 rounded-lg cursor-pointer"
                >
                  Save Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deletingItem && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl max-w-sm w-full p-6 space-y-4">
            <h3 className="text-lg font-display font-bold text-slate-900">Remove Inventory Listing?</h3>
            <p className="text-sm text-slate-600">
              Remove <strong>{deletingItem.medicine_name}</strong> from your store inventory? This action is recorded in your inventory update history.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeletingItem(null)}
                className="px-4 py-2 text-sm border border-slate-200 rounded-lg cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleDeleteConfirm}
                className="px-4 py-2 text-sm font-medium text-white bg-red-600 hover:bg-red-700 rounded-lg cursor-pointer"
              >
                Remove Item
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
