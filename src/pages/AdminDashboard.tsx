import React, { useState, useEffect, useCallback } from 'react';
import {
  LayoutDashboard,
  Users,
  Building2,
  Pill,
  ClipboardList,
  Flag,
  Settings,
  LogOut,
  Check,
  X,
  Plus,
  Trash2,
  FileSpreadsheet,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useRouter } from '../context/RouterContext';
import { apiRequest } from '../services/api';
import { AvailabilityBadge } from '../components/AvailabilityBadge';
import { GoogleSheetsPanel, type ExportDataset } from '../components/GoogleSheetsPanel';
import type {
  AdminStats,
  User,
  Pharmacy,
  Medicine,
  DataReport,
  AuditLogItem,
  AvailabilityStatus,
} from '../types';

type AdminTab = 'overview' | 'users' | 'pharmacies' | 'medicines' | 'inventory' | 'reports' | 'sheets' | 'settings';

interface AdminInventoryRow {
  id: number;
  pharmacy_name: string;
  approval_status: string;
  medicine_name: string;
  brand_name: string;
  strength: string;
  price: number;
  quantity: number;
  availability_status: AvailabilityStatus;
  last_updated_at: string;
}

export function AdminDashboard() {
  const { user, logout } = useAuth();
  const { navigate } = useRouter();

  const [tab, setTab] = useState<AdminTab>('overview');
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [users, setUsers] = useState<User[]>([]);
  const [pharmacies, setPharmacies] = useState<Pharmacy[]>([]);
  const [medicines, setMedicines] = useState<Medicine[]>([]);
  const [inventoryRows, setInventoryRows] = useState<AdminInventoryRow[]>([]);
  const [reports, setReports] = useState<DataReport[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogItem[]>([]);
  const [banner, setBanner] = useState<string | null>(null);

  const [showAddMed, setShowAddMed] = useState(false);
  const [medForm, setMedForm] = useState({
    name: '',
    brand_name: '',
    generic_name: '',
    salt_composition: '',
    manufacturer: '',
    dosage_form: 'Tablet',
    strength: '',
    packaging: 'Strip of 10 tablets',
    category: 'Analgesics & Antipyretics',
    prescription_required: false,
    description: '',
  });

  const loadAll = useCallback(async () => {
    try {
      const [s, u, p, m, inv, r, a] = await Promise.all([
        apiRequest<AdminStats>('/admin/dashboard'),
        apiRequest<{ items: User[] }>('/admin/users'),
        apiRequest<{ items: Pharmacy[] }>('/admin/pharmacies'),
        apiRequest<{ items: Medicine[] }>('/medicines?limit=100'),
        apiRequest<{ items: AdminInventoryRow[] }>('/admin/inventory'),
        apiRequest<{ items: DataReport[] }>('/admin/reports'),
        apiRequest<{ items: AuditLogItem[] }>('/admin/audit-logs'),
      ]);
      setStats(s);
      setUsers(u.items);
      setPharmacies(p.items);
      setMedicines(m.items);
      setInventoryRows(inv.items);
      setReports(r.items);
      setAuditLogs(a.items);
    } catch {
      // handled
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleToggleUser = async (target: User) => {
    try {
      const res = await apiRequest<{ message: string }>(`/admin/users/${target.id}/status`, {
        method: 'PUT',
        body: JSON.stringify({ is_active: target.is_active !== 1 }),
      });
      setBanner(res.message);
      await loadAll();
    } catch (err) {
      setBanner(err instanceof Error ? err.message : 'Action failed.');
    }
  };

  const handlePharmacyDecision = async (pharmacyId: number, action: 'approve' | 'reject') => {
    const notes =
      action === 'approve'
        ? 'Verified license and coordinates.'
        : 'Verification review failed; please resubmit valid license details.';
    try {
      const res = await apiRequest<{ message: string }>(`/admin/pharmacies/${pharmacyId}/${action}`, {
        method: 'PUT',
        body: JSON.stringify({ review_notes: notes }),
      });
      setBanner(res.message);
      await loadAll();
    } catch (err) {
      setBanner(err instanceof Error ? err.message : 'Action failed.');
    }
  };

  const handleCreateMedicine = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await apiRequest<{ message: string }>('/admin/medicines', {
        method: 'POST',
        body: JSON.stringify(medForm),
      });
      setBanner(res.message);
      setShowAddMed(false);
      setMedForm({
        name: '',
        brand_name: '',
        generic_name: '',
        salt_composition: '',
        manufacturer: '',
        dosage_form: 'Tablet',
        strength: '',
        packaging: 'Strip of 10 tablets',
        category: 'Analgesics & Antipyretics',
        prescription_required: false,
        description: '',
      });
      await loadAll();
    } catch (err) {
      setBanner(err instanceof Error ? err.message : 'Failed to create medicine.');
    }
  };

  const handleDeleteMedicine = async (medId: number) => {
    try {
      const res = await apiRequest<{ message: string }>(`/admin/medicines/${medId}`, {
        method: 'DELETE',
      });
      setBanner(res.message);
      await loadAll();
    } catch (err) {
      setBanner(err instanceof Error ? err.message : 'Failed to delete medicine.');
    }
  };

  const handleReportStatus = async (reportId: number, status: 'resolved' | 'dismissed') => {
    try {
      const res = await apiRequest<{ message: string }>(`/admin/reports/${reportId}`, {
        method: 'PUT',
        body: JSON.stringify({ status, admin_notes: `Marked ${status} by administrator.` }),
      });
      setBanner(res.message);
      await loadAll();
    } catch (err) {
      setBanner(err instanceof Error ? err.message : 'Failed to update report.');
    }
  };

  const navItems: Array<{ id: AdminTab; label: string; icon: React.ReactNode }> = [
    { id: 'overview', label: 'Overview', icon: <LayoutDashboard className="w-4 h-4" /> },
    { id: 'users', label: 'User Management', icon: <Users className="w-4 h-4" /> },
    { id: 'pharmacies', label: 'Pharmacy Management', icon: <Building2 className="w-4 h-4" /> },
    { id: 'medicines', label: 'Medicine Management', icon: <Pill className="w-4 h-4" /> },
    { id: 'inventory', label: 'Inventory Monitoring', icon: <ClipboardList className="w-4 h-4" /> },
    { id: 'reports', label: 'Reports', icon: <Flag className="w-4 h-4" /> },
    { id: 'sheets', label: 'Google Sheets Sync', icon: <FileSpreadsheet className="w-4 h-4" /> },
    { id: 'settings', label: 'Settings & Audit', icon: <Settings className="w-4 h-4" /> },
  ];

  const adminDatasets: ExportDataset[] = [
    {
      id: 'admin_medicines',
      label: 'Master Medicine Catalog',
      defaultTitle: 'Medicine Finder - Master Catalog',
      sheetTabName: 'MasterCatalog',
      rows: [
        ['ID', 'Name', 'Brand', 'Generic', 'Salt Composition', 'Manufacturer', 'Dosage Form', 'Strength', 'Category', 'Rx Required'],
        ...medicines.map((m) => [
          m.id,
          m.name,
          m.brand_name,
          m.generic_name,
          m.salt_composition,
          m.manufacturer,
          m.dosage_form,
          m.strength,
          m.category,
          m.prescription_required ? 'Yes' : 'No',
        ]),
      ],
    },
    {
      id: 'admin_pharmacies',
      label: 'Registered Pharmacies',
      defaultTitle: 'Medicine Finder - Pharmacies Report',
      sheetTabName: 'Pharmacies',
      rows: [
        ['ID', 'Name', 'License', 'Owner', 'City', 'PIN Code', 'Phone', 'Approval Status'],
        ...pharmacies.map((p) => [
          p.id,
          p.name,
          p.license_number,
          p.owner_name || '',
          p.city,
          p.pin_code,
          p.phone,
          p.approval_status,
        ]),
      ],
    },
    {
      id: 'admin_inventory',
      label: 'Platform Inventory Snapshot',
      defaultTitle: 'Medicine Finder - Platform Inventory',
      sheetTabName: 'InventorySnapshot',
      rows: [
        ['Pharmacy', 'Medicine', 'Brand', 'Strength', 'Price (INR)', 'Quantity', 'Status', 'Last Updated'],
        ...inventoryRows.map((r) => [
          r.pharmacy_name,
          r.medicine_name,
          r.brand_name,
          r.strength,
          r.price,
          r.quantity,
          r.availability_status,
          r.last_updated_at,
        ]),
      ],
    },
  ];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <aside className="lg:col-span-3 bg-white border border-slate-200 rounded-xl p-4 space-y-4">
          <div className="px-2 pb-3 border-b border-slate-100">
            <div className="text-xs text-slate-500">System Administrator</div>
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
          {banner && (
            <div className="p-3 rounded-lg bg-sky-50 border border-sky-200 text-xs font-medium text-sky-900 flex items-center justify-between">
              <span>{banner}</span>
              <button type="button" onClick={() => setBanner(null)} className="cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {tab === 'overview' && stats && (
            <>
              <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                <div className="bg-white border border-slate-200 rounded-xl p-5">
                  <div className="text-xs text-slate-500">Total Users</div>
                  <div className="text-2xl font-display font-bold text-slate-900 mt-1 tabular-nums">
                    {stats.total_users}
                  </div>
                </div>
                <div className="bg-white border border-slate-200 rounded-xl p-5">
                  <div className="text-xs text-slate-500">Total Pharmacies</div>
                  <div className="text-2xl font-display font-bold text-slate-900 mt-1 tabular-nums">
                    {stats.total_pharmacies}
                  </div>
                </div>
                <div className="bg-white border border-slate-200 rounded-xl p-5">
                  <div className="text-xs text-slate-500">Approved Pharmacies</div>
                  <div className="text-2xl font-display font-bold text-emerald-700 mt-1 tabular-nums">
                    {stats.approved_pharmacies}
                  </div>
                </div>
                <div className="bg-white border border-slate-200 rounded-xl p-5">
                  <div className="text-xs text-slate-500">Pending Approvals</div>
                  <div className="text-2xl font-display font-bold text-amber-700 mt-1 tabular-nums">
                    {stats.pending_pharmacies}
                  </div>
                </div>
                <div className="bg-white border border-slate-200 rounded-xl p-5">
                  <div className="text-xs text-slate-500">Total Medicines</div>
                  <div className="text-2xl font-display font-bold text-slate-900 mt-1 tabular-nums">
                    {stats.total_medicines}
                  </div>
                </div>
                <div className="bg-white border border-slate-200 rounded-xl p-5">
                  <div className="text-xs text-slate-500">Inventory Listings</div>
                  <div className="text-2xl font-display font-bold text-slate-900 mt-1 tabular-nums">
                    {stats.total_inventory_listings}
                  </div>
                </div>
              </div>

              <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-base font-display font-bold text-slate-900">Pending Pharmacy Approvals</h2>
                  <button
                    type="button"
                    onClick={() => setTab('pharmacies')}
                    className="text-xs font-semibold text-sky-700 hover:underline cursor-pointer"
                  >
                    Manage All Pharmacies
                  </button>
                </div>
                {pharmacies.filter((p) => p.approval_status === 'pending').length === 0 ? (
                  <p className="text-sm text-slate-500">No pending pharmacy applications.</p>
                ) : (
                  <div className="divide-y divide-slate-100">
                    {pharmacies
                      .filter((p) => p.approval_status === 'pending')
                      .map((p) => (
                        <div key={p.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                          <div>
                            <div className="text-sm font-semibold text-slate-900">{p.name}</div>
                            <div className="text-xs text-slate-500">
                              License: {p.license_number} · {p.city}, {p.state} {p.pin_code} · Owner: {p.owner_name}
                            </div>
                          </div>
                          <div className="flex gap-2">
                            <button
                              type="button"
                              onClick={() => handlePharmacyDecision(p.id, 'approve')}
                              className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg cursor-pointer"
                            >
                              <Check className="w-3.5 h-3.5" /> Approve
                            </button>
                            <button
                              type="button"
                              onClick={() => handlePharmacyDecision(p.id, 'reject')}
                              className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-red-700 bg-red-50 hover:bg-red-100 rounded-lg cursor-pointer"
                            >
                              <X className="w-3.5 h-3.5" /> Reject
                            </button>
                          </div>
                        </div>
                      ))}
                  </div>
                )}
              </div>
            </>
          )}

          {tab === 'users' && (
            <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
              <h2 className="text-lg font-display font-bold text-slate-900">User Management</h2>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 text-xs font-semibold text-slate-500 uppercase">
                      <th className="py-2.5 pr-4">Name</th>
                      <th className="py-2.5 pr-4">Email</th>
                      <th className="py-2.5 pr-4">Role</th>
                      <th className="py-2.5 pr-4">Status</th>
                      <th className="py-2.5 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {users.map((u) => (
                      <tr key={u.id}>
                        <td className="py-3 pr-4 font-medium text-slate-900">{u.full_name}</td>
                        <td className="py-3 pr-4 text-xs text-slate-600">{u.email}</td>
                        <td className="py-3 pr-4 text-xs capitalize text-slate-700">
                          {u.role.replace('_', ' ')}
                        </td>
                        <td className="py-3 pr-4 text-xs font-medium">
                          {u.is_active === 1 ? (
                            <span className="text-emerald-700">Active</span>
                          ) : (
                            <span className="text-red-700">Deactivated</span>
                          )}
                        </td>
                        <td className="py-3 text-right">
                          {u.id !== user?.id && (
                            <button
                              type="button"
                              onClick={() => handleToggleUser(u)}
                              className={`px-3 py-1 text-xs font-medium rounded-lg cursor-pointer ${
                                u.is_active === 1
                                  ? 'text-red-700 bg-red-50 hover:bg-red-100'
                                  : 'text-emerald-700 bg-emerald-50 hover:bg-emerald-100'
                              }`}
                            >
                              {u.is_active === 1 ? 'Deactivate' : 'Activate'}
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {tab === 'pharmacies' && (
            <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
              <h2 className="text-lg font-display font-bold text-slate-900">Pharmacy Registrations & Approvals</h2>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 text-xs font-semibold text-slate-500 uppercase">
                      <th className="py-2.5 pr-4">Pharmacy</th>
                      <th className="py-2.5 pr-4">License & Location</th>
                      <th className="py-2.5 pr-4">Status</th>
                      <th className="py-2.5 text-right">Review Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {pharmacies.map((p) => (
                      <tr key={p.id}>
                        <td className="py-3 pr-4">
                          <div className="font-medium text-slate-900">{p.name}</div>
                          <div className="text-xs text-slate-500">Owner: {p.owner_name || 'N/A'}</div>
                        </td>
                        <td className="py-3 pr-4 text-xs text-slate-600">
                          <div>{p.license_number}</div>
                          <div>
                            {p.city}, {p.pin_code} ({p.latitude}, {p.longitude})
                          </div>
                        </td>
                        <td className="py-3 pr-4 text-xs font-semibold capitalize">
                          <span
                            className={
                              p.approval_status === 'approved'
                                ? 'text-emerald-700'
                                : p.approval_status === 'pending'
                                ? 'text-amber-700'
                                : 'text-red-700'
                            }
                          >
                            {p.approval_status}
                          </span>
                        </td>
                        <td className="py-3 text-right whitespace-nowrap space-x-2">
                          {p.approval_status !== 'approved' && (
                            <button
                              type="button"
                              onClick={() => handlePharmacyDecision(p.id, 'approve')}
                              className="px-3 py-1 text-xs font-medium text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg cursor-pointer"
                            >
                              Approve
                            </button>
                          )}
                          {p.approval_status !== 'rejected' && (
                            <button
                              type="button"
                              onClick={() => handlePharmacyDecision(p.id, 'reject')}
                              className="px-3 py-1 text-xs font-medium text-red-700 bg-red-50 hover:bg-red-100 rounded-lg cursor-pointer"
                            >
                              Reject
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {tab === 'medicines' && (
            <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-display font-bold text-slate-900">Master Medicine Catalog</h2>
                <button
                  type="button"
                  onClick={() => setShowAddMed((v) => !v)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-white bg-sky-600 hover:bg-sky-700 rounded-lg cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  Add Master Medicine
                </button>
              </div>

              {showAddMed && (
                <form onSubmit={handleCreateMedicine} className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <input
                      type="text"
                      required
                      placeholder="Medicine Name (e.g. Crocin Advance)"
                      value={medForm.name}
                      onChange={(e) => setMedForm({ ...medForm, name: e.target.value })}
                      className="px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg"
                    />
                    <input
                      type="text"
                      required
                      placeholder="Brand Name"
                      value={medForm.brand_name}
                      onChange={(e) => setMedForm({ ...medForm, brand_name: e.target.value })}
                      className="px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg"
                    />
                    <input
                      type="text"
                      required
                      placeholder="Generic Name"
                      value={medForm.generic_name}
                      onChange={(e) => setMedForm({ ...medForm, generic_name: e.target.value })}
                      className="px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg"
                    />
                    <input
                      type="text"
                      required
                      placeholder="Salt Composition"
                      value={medForm.salt_composition}
                      onChange={(e) => setMedForm({ ...medForm, salt_composition: e.target.value })}
                      className="px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg"
                    />
                    <input
                      type="text"
                      required
                      placeholder="Manufacturer"
                      value={medForm.manufacturer}
                      onChange={(e) => setMedForm({ ...medForm, manufacturer: e.target.value })}
                      className="px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg"
                    />
                    <input
                      type="text"
                      required
                      placeholder="Strength (e.g. 500 mg)"
                      value={medForm.strength}
                      onChange={(e) => setMedForm({ ...medForm, strength: e.target.value })}
                      className="px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg"
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <select
                      value={medForm.dosage_form}
                      onChange={(e) => setMedForm({ ...medForm, dosage_form: e.target.value })}
                      className="px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg"
                    >
                      <option>Tablet</option>
                      <option>Capsule</option>
                      <option>Inhaler</option>
                      <option>Syrup</option>
                      <option>Injection</option>
                    </select>
                    <input
                      type="text"
                      required
                      placeholder="Category"
                      value={medForm.category}
                      onChange={(e) => setMedForm({ ...medForm, category: e.target.value })}
                      className="px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg"
                    />
                    <label className="flex items-center gap-2 text-xs font-medium text-slate-700 px-2">
                      <input
                        type="checkbox"
                        checked={medForm.prescription_required}
                        onChange={(e) => setMedForm({ ...medForm, prescription_required: e.target.checked })}
                      />
                      Prescription Required
                    </label>
                  </div>
                  <textarea
                    rows={2}
                    required
                    placeholder="Reference description..."
                    value={medForm.description}
                    onChange={(e) => setMedForm({ ...medForm, description: e.target.value })}
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg"
                  />
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setShowAddMed(false)}
                      className="px-3 py-1.5 text-xs border border-slate-200 rounded-lg cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="px-4 py-1.5 text-xs font-medium text-white bg-sky-600 rounded-lg cursor-pointer"
                    >
                      Save Medicine
                    </button>
                  </div>
                </form>
              )}

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 text-xs font-semibold text-slate-500 uppercase">
                      <th className="py-2 pr-3">Medicine</th>
                      <th className="py-2 pr-3">Generic / Strength</th>
                      <th className="py-2 pr-3">Category</th>
                      <th className="py-2 text-right">Delete</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {medicines.map((m) => (
                      <tr key={m.id}>
                        <td className="py-2.5 pr-3 font-medium text-slate-900">{m.name}</td>
                        <td className="py-2.5 pr-3 text-xs text-slate-600">
                          {m.generic_name} · {m.strength}
                        </td>
                        <td className="py-2.5 pr-3 text-xs text-slate-600">{m.category}</td>
                        <td className="py-2.5 text-right">
                          <button
                            type="button"
                            onClick={() => handleDeleteMedicine(m.id)}
                            className="p-1.5 text-red-600 hover:bg-red-50 rounded cursor-pointer"
                            aria-label="Delete medicine"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {tab === 'inventory' && (
            <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
              <h2 className="text-lg font-display font-bold text-slate-900">Platform Inventory Monitoring</h2>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs sm:text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 text-xs font-semibold text-slate-500 uppercase">
                      <th className="py-2 pr-3">Pharmacy</th>
                      <th className="py-2 pr-3">Medicine</th>
                      <th className="py-2 pr-3 text-right">Price</th>
                      <th className="py-2 pr-3 text-right">Qty</th>
                      <th className="py-2 pr-3">Status</th>
                      <th className="py-2">Updated</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {inventoryRows.map((r) => (
                      <tr key={r.id}>
                        <td className="py-2.5 pr-3 font-medium text-slate-900">{r.pharmacy_name}</td>
                        <td className="py-2.5 pr-3 text-slate-700">{r.medicine_name}</td>
                        <td className="py-2.5 pr-3 text-right font-mono tabular-nums">₹{r.price.toFixed(2)}</td>
                        <td className="py-2.5 pr-3 text-right font-mono tabular-nums">{r.quantity}</td>
                        <td className="py-2.5 pr-3">
                          <AvailabilityBadge status={r.availability_status} />
                        </td>
                        <td className="py-2.5 font-mono text-xs text-slate-500 tabular-nums">{r.last_updated_at}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {tab === 'reports' && (
            <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
              <h2 className="text-lg font-display font-bold text-slate-900">Reported Data Inaccuracies</h2>
              {reports.length === 0 ? (
                <p className="text-sm text-slate-500">No data inaccuracy reports found.</p>
              ) : (
                <div className="divide-y divide-slate-100">
                  {reports.map((rep) => (
                    <div key={rep.id} className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="space-y-1">
                        <div className="text-sm font-semibold text-slate-900">
                          {rep.issue_type} — {rep.medicine_name}
                        </div>
                        <div className="text-xs text-slate-600">
                          Store: {rep.pharmacy_name} · Reported by: {rep.reporter_name || 'Guest'} · Status:{' '}
                          <strong className="capitalize">{rep.status}</strong>
                        </div>
                        <p className="text-xs text-slate-700">{rep.description}</p>
                      </div>
                      {rep.status === 'open' && (
                        <div className="flex gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleReportStatus(rep.id, 'resolved')}
                            className="px-3 py-1.5 text-xs font-medium text-white bg-emerald-600 rounded-lg cursor-pointer"
                          >
                            Resolve
                          </button>
                          <button
                            type="button"
                            onClick={() => handleReportStatus(rep.id, 'dismissed')}
                            className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 rounded-lg cursor-pointer"
                          >
                            Dismiss
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {tab === 'settings' && (
            <div className="space-y-6">
              <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
                <h2 className="text-lg font-display font-bold text-slate-900">
                  Future Ordering Architecture Readiness (Phase 2)
                </h2>
                <p className="text-sm text-slate-600 leading-relaxed">
                  Database tables for <code className="font-mono text-xs bg-slate-100 px-1.5 py-0.5 rounded">future_carts</code>,{' '}
                  <code className="font-mono text-xs bg-slate-100 px-1.5 py-0.5 rounded">future_prescriptions</code>,{' '}
                  <code className="font-mono text-xs bg-slate-100 px-1.5 py-0.5 rounded">future_orders</code>, and{' '}
                  <code className="font-mono text-xs bg-slate-100 px-1.5 py-0.5 rounded">future_order_items</code> are provisioned in schema without activating online payments or order fulfillment in Version 1.
                </p>
              </div>

              <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
                <h2 className="text-lg font-display font-bold text-slate-900">Recent Administrative Audit Logs</h2>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 font-semibold text-slate-500 uppercase">
                        <th className="py-2 pr-3">Action</th>
                        <th className="py-2 pr-3">Actor</th>
                        <th className="py-2 pr-3">Target</th>
                        <th className="py-2">Timestamp</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {auditLogs.map((log) => (
                        <tr key={log.id}>
                          <td className="py-2 pr-3 font-mono font-medium text-slate-900">{log.action}</td>
                          <td className="py-2 pr-3 text-slate-600">{log.actor_email || 'System'}</td>
                          <td className="py-2 pr-3 text-slate-600">
                            {log.target_type} #{log.target_id ?? '—'}
                          </td>
                          <td className="py-2 font-mono text-slate-500 tabular-nums">{log.created_at}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {tab === 'sheets' && <GoogleSheetsPanel datasets={adminDatasets} />}
        </main>
      </div>
    </div>
  );
}
