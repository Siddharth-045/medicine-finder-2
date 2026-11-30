import React, { useEffect, useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import { GoogleSheetsPanel, type ExportDataset } from '../components/GoogleSheetsPanel';
import { apiRequest } from '../services/api';
import { useRouter } from '../context/RouterContext';
import type { Medicine, Pharmacy } from '../types';

export function SheetsWorkspacePage() {
  const { navigate } = useRouter();
  const [medicines, setMedicines] = useState<Medicine[]>([]);
  const [pharmacies, setPharmacies] = useState<Pharmacy[]>([]);

  useEffect(() => {
    apiRequest<{ items: Medicine[] }>('/medicines?limit=100').then((d) => setMedicines(d.items)).catch(() => {});
    apiRequest<{ items: Pharmacy[] }>('/pharmacies').then((d) => setPharmacies(d.items)).catch(() => {});
  }, []);

  const datasets: ExportDataset[] = [
    {
      id: 'catalog',
      label: 'Medicine Reference Catalog',
      defaultTitle: 'Medicine Finder - Reference Catalog',
      sheetTabName: 'Medicines',
      rows: [
        [
          'Medicine ID',
          'Medicine Name',
          'Brand Name',
          'Generic Name',
          'Salt Composition',
          'Strength',
          'Dosage Form',
          'Category',
          'Lowest Price (INR)',
          'Approved Pharmacies',
        ],
        ...medicines.map((m) => [
          m.id,
          m.name,
          m.brand_name,
          m.generic_name,
          m.salt_composition,
          m.strength,
          m.dosage_form,
          m.category,
          m.lowest_price ?? 'N/A',
          m.available_pharmacies ?? 0,
        ]),
      ],
    },
    {
      id: 'pharmacies',
      label: 'Approved Pharmacies Directory',
      defaultTitle: 'Medicine Finder - Approved Pharmacies',
      sheetTabName: 'Pharmacies',
      rows: [
        ['Pharmacy ID', 'Name', 'License Number', 'Address', 'City', 'State', 'PIN Code', 'Phone', 'Hours'],
        ...pharmacies.map((p) => [
          p.id,
          p.name,
          p.license_number,
          p.address,
          p.city,
          p.state,
          p.pin_code,
          p.phone,
          p.opening_hours,
        ]),
      ],
    },
  ];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <button
        type="button"
        onClick={() => navigate('/')}
        className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" />
        Back to Home
      </button>

      <div className="space-y-1">
        <h1 className="text-2xl sm:text-3xl font-display font-bold text-slate-900 tracking-tight">
          Google Sheets Integration
        </h1>
        <p className="text-sm text-slate-600">
          Export medicine catalogs and approved pharmacy directories to Google Sheets, or inspect and update your Drive spreadsheets.
        </p>
      </div>

      <GoogleSheetsPanel datasets={datasets} />
    </div>
  );
}
