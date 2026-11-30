import React from 'react';
import { useRouter } from '../context/RouterContext';

export function Footer() {
  const { navigate } = useRouter();

  return (
    <footer className="bg-white border-t border-slate-200 mt-auto">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
          <div className="md:col-span-2 space-y-3">
            <span className="text-lg font-display font-bold tracking-tight text-slate-900">
              Medicine <span className="text-sky-600">Finder</span>
            </span>
            <p className="text-sm text-slate-600 max-w-md leading-relaxed">
              A centralized healthcare discovery and pharmacy inventory transparency platform connecting patients with verified local medical stores.
            </p>
            <p className="text-xs text-slate-500 max-w-md">
              Medical Reference Notice: Medicine details and prices are provided for informational comparison only and do not replace professional medical advice or valid prescriptions.
            </p>
          </div>

          <div className="space-y-3">
            <h3 className="text-sm font-semibold text-slate-900">Platform</h3>
            <ul className="space-y-2 text-sm text-slate-600">
              <li>
                <button type="button" onClick={() => navigate('/search')} className="hover:text-sky-600 cursor-pointer">
                  Find Medicine
                </button>
              </li>
              <li>
                <button type="button" onClick={() => navigate('/pharmacies')} className="hover:text-sky-600 cursor-pointer">
                  Nearby Pharmacies
                </button>
              </li>
              <li>
                <button type="button" onClick={() => navigate('/register-pharmacy')} className="hover:text-sky-600 cursor-pointer">
                  Partner Your Pharmacy
                </button>
              </li>
              <li>
                <button type="button" onClick={() => navigate('/sheets')} className="hover:text-sky-600 cursor-pointer">
                  Google Sheets Sync
                </button>
              </li>
              <li>
                <a href="/api/docs" target="_blank" rel="noreferrer" className="hover:text-sky-600">
                  REST API Reference (OpenAPI)
                </a>
              </li>
            </ul>
          </div>

          <div className="space-y-3">
            <h3 className="text-sm font-semibold text-slate-900">Account & Support</h3>
            <ul className="space-y-2 text-sm text-slate-600">
              <li>
                <button type="button" onClick={() => navigate('/login')} className="hover:text-sky-600 cursor-pointer">
                  Sign In
                </button>
              </li>
              <li>
                <button type="button" onClick={() => navigate('/register')} className="hover:text-sky-600 cursor-pointer">
                  Create Account
                </button>
              </li>
              <li>
                <button type="button" onClick={() => navigate('/#faq')} className="hover:text-sky-600 cursor-pointer">
                  Frequently Asked Questions
                </button>
              </li>
              <li>
                <button type="button" onClick={() => navigate('/#contact')} className="hover:text-sky-600 cursor-pointer">
                  Contact Support
                </button>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-10 pt-6 border-t border-slate-100 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-slate-500">
          <span>Medicine Finder Discovery Platform — Version 1.0 (Discovery & Availability Release)</span>
          <span>Map data © OpenStreetMap contributors · Sample listings labelled as demonstration data</span>
        </div>
      </div>
    </footer>
  );
}
