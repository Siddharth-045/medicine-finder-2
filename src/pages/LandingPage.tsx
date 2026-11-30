import React, { useEffect, useState } from 'react';
import {
  MapPin,
  ArrowRight,
  ChevronDown,
  ShieldCheck,
  Clock,
  CheckCircle2,
  Building2,
  Pill,
  Send,
} from 'lucide-react';
import { MedicineSearchInput } from '../components/MedicineSearchInput';
import { LeafletMap } from '../components/LeafletMap';
import { apiRequest } from '../services/api';
import { useRouter } from '../context/RouterContext';
import type { Medicine, Pharmacy, PublicStats } from '../types';

const HERO_IMG = '/src/assets/images/hero_pharmacy_finder_1795956162074.jpg';
const PHARMACIST_IMG = '/src/assets/images/pharmacy_inventory_sync_1795956162474.jpg';
const MEDICINE_IMG = '/src/assets/images/medicine_clinical_quality_1795956162339.jpg';

const FAQS = [
  {
    q: 'Does Medicine Finder sell or deliver medicines directly?',
    a: 'No. Version 1 of Medicine Finder is strictly a medicine discovery, price comparison, and local pharmacy stock availability platform. Patients locate participating pharmacies and visit them directly with any required prescription.',
  },
  {
    q: 'How accurate are pharmacy stock levels and prices?',
    a: 'Each pharmacy listing displays its exact last-updated timestamp from the pharmacy owner dashboard. Sample demonstration records provided for academic evaluation are clearly labelled as demonstration data.',
  },
  {
    q: 'Do I have to share my GPS location to find pharmacies?',
    a: 'No. Location sharing is completely optional. You can search manually by city, neighborhood, or PIN code at any time.',
  },
  {
    q: 'How do local pharmacies join Medicine Finder?',
    a: 'Pharmacy owners can create an account and submit their pharmacy license, address, and map coordinates. An administrator reviews and approves the registration before the store appears in customer search results.',
  },
];

export function LandingPage() {
  const { navigate } = useRouter();
  const [stats, setStats] = useState<PublicStats | null>(null);
  const [featuredMeds, setFeaturedMeds] = useState<Medicine[]>([]);
  const [pharmacies, setPharmacies] = useState<Pharmacy[]>([]);
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [pharmImgFailed, setPharmImgFailed] = useState(false);
  const [medImgFailed, setMedImgFailed] = useState(false);

  // Contact form state
  const [contactForm, setContactForm] = useState({
    full_name: '',
    email: '',
    subject: '',
    message: '',
  });
  const [contactStatus, setContactStatus] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [contactLoading, setContactLoading] = useState(false);

  useEffect(() => {
    apiRequest<PublicStats>('/stats/public').then(setStats).catch(() => {});
    apiRequest<{ items: Medicine[] }>('/medicines?limit=6').then((d) => setFeaturedMeds(d.items)).catch(() => {});
    apiRequest<{ items: Pharmacy[] }>('/pharmacies').then((d) => setPharmacies(d.items)).catch(() => {});
  }, []);

  const handleContactSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setContactStatus(null);
    setContactLoading(true);
    try {
      const res = await apiRequest<{ message: string }>('/contact', {
        method: 'POST',
        body: JSON.stringify(contactForm),
      });
      setContactStatus({ type: 'success', text: res.message });
      setContactForm({ full_name: '', email: '', subject: '', message: '' });
    } catch (err) {
      setContactStatus({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to send message.',
      });
    } finally {
      setContactLoading(false);
    }
  };

  const quickCategories = [
    'Analgesics & Antipyretics',
    'Antibiotics',
    'Cardiovascular',
    'Diabetes Care',
    'Respiratory & Allergy',
    'Gastrointestinal',
  ];

  return (
    <div className="bg-slate-50">
      {/* HERO SECTION */}
      <section className="bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-16">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
            <div className="lg:col-span-7 flex flex-col justify-center space-y-6">
              <div className="text-xs font-medium text-sky-700 tracking-wide">
                Healthcare Discovery · Verified Local Pharmacies · OpenStreetMap Integration
              </div>

              <h1 className="text-3xl sm:text-4xl lg:text-5xl font-display font-bold text-slate-900 tracking-tight leading-[1.12] max-w-2xl">
                Find Your Medicines. Compare Prices. Save Time.
              </h1>

              <p className="text-base sm:text-lg text-slate-600 max-w-xl leading-relaxed">
                Discover medicines, check pharmacy availability, and compare prices from one convenient platform.
              </p>

              <div className="max-w-2xl space-y-3 pt-1">
                <MedicineSearchInput size="hero" />

                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <button
                    type="button"
                    onClick={() => navigate('/pharmacies')}
                    className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <MapPin className="w-4 h-4 text-sky-600" />
                    Explore Pharmacies
                  </button>
                  <button
                    type="button"
                    onClick={() => navigate('/register-pharmacy')}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 text-sm font-medium text-sky-700 hover:text-sky-800 hover:bg-sky-50 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  >
                    Register a Pharmacy
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Quick Category Filters */}
              <div className="pt-2">
                <div className="text-xs font-medium text-slate-500 mb-2">Browse by therapeutic category</div>
                <div className="flex flex-wrap gap-2">
                  {quickCategories.map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => navigate(`/search?category=${encodeURIComponent(cat)}`)}
                      className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-50 hover:bg-sky-50 hover:text-sky-700 border border-slate-200 hover:border-sky-200 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                    >
                      {cat}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="lg:col-span-5 flex">
              <div className="w-full rounded-2xl overflow-hidden border border-slate-200 bg-slate-100 min-h-[280px] lg:min-h-[420px] flex items-center justify-center">
                {!heroImgFailed ? (
                  <img
                    src={HERO_IMG}
                    alt="Modern community pharmacy interior with organized medicine shelves and digital consultation counter"
                    referrerPolicy="no-referrer"
                    onError={() => setHeroImgFailed(true)}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="p-8 text-center space-y-3">
                    <Building2 className="w-12 h-12 text-sky-600 mx-auto" />
                    <div className="text-sm font-semibold text-slate-800">Local Pharmacy Network</div>
                    <p className="text-xs text-slate-500 max-w-xs mx-auto">
                      Search medicine stock and compare counter prices across approved neighborhood pharmacies.
                    </p>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Full-width KPI summary strip below hero */}
          <div className="mt-12 pt-8 border-t border-slate-100 grid grid-cols-2 lg:grid-cols-4 gap-6">
            <div>
              <div className="text-2xl sm:text-3xl font-display font-bold text-slate-900 tabular-nums">
                {stats ? stats.medicines_count : '16'}
              </div>
              <div className="text-sm text-slate-600 mt-1">Cataloged Medicines</div>
            </div>
            <div>
              <div className="text-2xl sm:text-3xl font-display font-bold text-slate-900 tabular-nums">
                {stats ? stats.approved_pharmacies : '5'}
              </div>
              <div className="text-sm text-slate-600 mt-1">Approved Pharmacies</div>
            </div>
            <div>
              <div className="text-2xl sm:text-3xl font-display font-bold text-slate-900 tabular-nums">
                {stats ? stats.inventory_listings : '50+'}
              </div>
              <div className="text-sm text-slate-600 mt-1">Active Price Listings</div>
            </div>
            <div>
              <div className="text-2xl sm:text-3xl font-display font-bold text-slate-900 tabular-nums">
                100%
              </div>
              <div className="text-sm text-slate-600 mt-1">Transparent Update Timestamps</div>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 1: HOW MEDICINE FINDER WORKS */}
      <section id="about" className="py-16 lg:py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
            <div className="lg:col-span-5">
              <div className="rounded-2xl overflow-hidden border border-slate-200 bg-white aspect-[4/3] flex items-center justify-center">
                {!pharmImgFailed ? (
                  <img
                    src={PHARMACIST_IMG}
                    alt="Licensed pharmacist updating medicine stock levels on a digital tablet"
                    referrerPolicy="no-referrer"
                    onError={() => setPharmImgFailed(true)}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="p-8 text-center space-y-2">
                    <ShieldCheck className="w-10 h-10 text-sky-600 mx-auto" />
                    <div className="text-sm font-semibold text-slate-800">Pharmacy Inventory Sync</div>
                  </div>
                )}
              </div>
            </div>

            <div className="lg:col-span-7 space-y-8">
              <div className="space-y-3">
                <div className="text-xs font-semibold text-sky-700 tracking-wide">Workflow</div>
                <h2 className="text-2xl sm:text-3xl font-display font-bold text-slate-900 tracking-tight">
                  How Medicine Finder Works
                </h2>
                <p className="text-slate-600 max-w-2xl leading-relaxed">
                  Eliminate unnecessary trips across town by checking medicine stock and pricing across approved local stores before leaving home.
                </p>
              </div>

              <div className="space-y-6 divide-y divide-slate-200">
                <div className="pt-2">
                  <h3 className="text-base font-semibold text-slate-900">
                    01. Search by Brand, Generic Name, or Salt Composition
                  </h3>
                  <p className="text-sm text-slate-600 mt-1.5 leading-relaxed">
                    Use our debounced search engine to look up exact brand formulations, active pharmaceutical ingredients, dosage strengths, and prescription requirements.
                  </p>
                </div>
                <div className="pt-5">
                  <h3 className="text-base font-semibold text-slate-900">
                    02. Compare Listed Prices & Stock Status
                  </h3>
                  <p className="text-sm text-slate-600 mt-1.5 leading-relaxed">
                    View all participating pharmacies carrying the medicine, inspect the lowest listed price, see available unit counts, and verify when the store last updated its record.
                  </p>
                </div>
                <div className="pt-5">
                  <h3 className="text-base font-semibold text-slate-900">
                    03. Locate Nearby Stores & Get Directions
                  </h3>
                  <p className="text-sm text-slate-600 mt-1.5 leading-relaxed">
                    Sort results by distance using browser geolocation or manual PIN code search, view store hours on OpenStreetMap, and launch turn-by-turn directions.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 2: WHY CHOOSE MEDICINE FINDER (ASYMMETRIC BENTO) */}
      <section className="py-16 bg-white border-y border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
          <div className="max-w-2xl space-y-2">
            <div className="text-xs font-semibold text-sky-700 tracking-wide">Platform Capabilities</div>
            <h2 className="text-2xl sm:text-3xl font-display font-bold text-slate-900 tracking-tight">
              Why Choose Medicine Finder?
            </h2>
            <p className="text-slate-600">
              Built with transparent data timestamps, role-verified pharmacy onboarding, and privacy-first location lookup.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 bg-slate-50 border border-slate-200 rounded-2xl p-6 sm:p-8 flex flex-col md:flex-row gap-6 items-center">
              <div className="flex-1 space-y-3">
                <h3 className="text-xl font-display font-bold text-slate-900">
                  Verified Pharmacy Directory & Honest Timestamps
                </h3>
                <p className="text-sm text-slate-600 leading-relaxed">
                  Every participating pharmacy undergoes administrator review before its inventory appears to customers. Each price row displays its actual last-updated timestamp instead of fabricated live feeds.
                </p>
                <div className="flex flex-wrap gap-4 pt-2 text-xs text-slate-600">
                  <span className="inline-flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" /> Admin-approved stores only
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <Clock className="w-4 h-4 text-sky-600" /> Explicit update timestamps
                  </span>
                </div>
              </div>
              <div className="w-full md:w-56 aspect-[4/3] rounded-xl overflow-hidden border border-slate-200 bg-white shrink-0 flex items-center justify-center">
                {!medImgFailed ? (
                  <img
                    src={MEDICINE_IMG}
                    alt="Clinical pharmaceutical blister packs and sealed bottles"
                    referrerPolicy="no-referrer"
                    onError={() => setMedImgFailed(true)}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <Pill className="w-8 h-8 text-sky-600" />
                )}
              </div>
            </div>

            <div className="bg-slate-50 border border-slate-200 rounded-2xl p-6 sm:p-8 space-y-4">
              <h3 className="text-lg font-display font-bold text-slate-900">
                Side-by-Side Price Comparison
              </h3>
              <p className="text-sm text-slate-600 leading-relaxed">
                Compare counter prices, stock quantities, and store distance side by side with automatic lowest-price highlighting.
              </p>
              <button
                type="button"
                onClick={() => navigate('/search')}
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-sky-700 hover:text-sky-800 cursor-pointer"
              >
                Compare medicine prices
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>

            <div className="bg-slate-50 border border-slate-200 rounded-2xl p-6 sm:p-8 space-y-3">
              <h3 className="text-lg font-display font-bold text-slate-900">
                Privacy-First Geolocation
              </h3>
              <p className="text-sm text-slate-600 leading-relaxed">
                Use browser geolocation when convenient, or filter manually by city or PIN code without ever sharing personal coordinates.
              </p>
            </div>

            <div className="lg:col-span-2 bg-slate-50 border border-slate-200 rounded-2xl p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
              <div className="space-y-2 max-w-xl">
                <h3 className="text-lg font-display font-bold text-slate-900">
                  Dedicated Dashboards for Pharmacy Owners & Admins
                </h3>
                <p className="text-sm text-slate-600 leading-relaxed">
                  Pharmacy teams update prices, track low-stock alerts, and inspect audit history. Future ordering architecture is pre-modeled in the database for Phase 2 expansion.
                </p>
              </div>
              <button
                type="button"
                onClick={() => navigate('/register-pharmacy')}
                className="px-4 py-2.5 text-sm font-medium text-white bg-sky-600 hover:bg-sky-700 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Onboard Your Store
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 3: FEATURED MEDICINES */}
      <section className="py-16 lg:py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="space-y-1.5">
              <div className="text-xs font-semibold text-sky-700 tracking-wide">Catalog Highlights</div>
              <h2 className="text-2xl sm:text-3xl font-display font-bold text-slate-900 tracking-tight">
                Featured Medicines
              </h2>
            </div>
            <button
              type="button"
              onClick={() => navigate('/search')}
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-sky-700 hover:text-sky-800 cursor-pointer whitespace-nowrap"
            >
              Browse full catalog
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {featuredMeds.map((med) => (
              <div
                key={med.id}
                onClick={() => navigate(`/medicines/${med.id}`)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') navigate(`/medicines/${med.id}`);
                }}
                className="bg-white border border-slate-200 hover:border-sky-300 rounded-xl p-5 transition-colors cursor-pointer flex flex-col justify-between gap-4"
              >
                <div className="space-y-1.5">
                  <div className="text-xs text-slate-500">
                    {med.category} · {med.dosage_form} · {med.prescription_required ? 'Rx Required' : 'OTC'}
                  </div>
                  <h3 className="text-base font-display font-bold text-slate-900">{med.name}</h3>
                  <div className="text-xs text-slate-600">{med.salt_composition}</div>
                  <div className="text-xs text-slate-500">Mfr: {med.manufacturer}</div>
                </div>

                <div className="pt-3 border-t border-slate-100 flex items-center justify-between">
                  <div>
                    {med.lowest_price !== null && med.lowest_price !== undefined ? (
                      <div className="text-sm font-mono font-semibold text-emerald-700 tabular-nums">
                        From ₹{med.lowest_price.toFixed(2)}
                      </div>
                    ) : (
                      <div className="text-xs text-slate-500">Check availability</div>
                    )}
                    <div className="text-xs text-slate-500 tabular-nums">
                      {med.available_pharmacies || 0} participating stores
                    </div>
                  </div>
                  <span className="text-xs font-semibold text-sky-700 inline-flex items-center gap-1">
                    Compare <ArrowRight className="w-3.5 h-3.5" />
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* SECTION 4: NEARBY PHARMACY DISCOVERY */}
      <section className="py-16 bg-white border-y border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="space-y-1.5">
              <div className="text-xs font-semibold text-sky-700 tracking-wide">OpenStreetMap Locator</div>
              <h2 className="text-2xl sm:text-3xl font-display font-bold text-slate-900 tracking-tight">
                Nearby Pharmacy Discovery
              </h2>
              <p className="text-sm text-slate-600">
                Sample demonstration pharmacies plotted with verified coordinates. Click any pin for address and directions.
              </p>
            </div>
            <button
              type="button"
              onClick={() => navigate('/pharmacies')}
              className="px-4 py-2.5 text-sm font-medium text-white bg-sky-600 hover:bg-sky-700 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Open Full Pharmacy Map
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-7">
              <LeafletMap pharmacies={pharmacies} heightClass="h-[380px]" />
            </div>
            <div className="lg:col-span-5 divide-y divide-slate-200 border border-slate-200 rounded-xl bg-slate-50">
              {pharmacies.slice(0, 4).map((ph) => (
                <div key={ph.id} className="p-4 flex items-start justify-between gap-3">
                  <div className="space-y-1 min-w-0">
                    <div className="text-sm font-semibold text-slate-900 truncate">{ph.name}</div>
                    <div className="text-xs text-slate-600">
                      {ph.address}, {ph.city} {ph.pin_code}
                    </div>
                    <div className="text-xs text-slate-500">
                      {ph.opening_hours} · {ph.stocked_medicines_count || 0} medicines listed
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => navigate(`/pharmacies?id=${ph.id}`)}
                    className="text-xs font-semibold text-sky-700 hover:text-sky-800 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    View Store
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 5: FAQ */}
      <section id="faq" className="py-16 lg:py-20">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
          <div className="text-center space-y-2">
            <div className="text-xs font-semibold text-sky-700 tracking-wide">Questions & Answers</div>
            <h2 className="text-2xl sm:text-3xl font-display font-bold text-slate-900 tracking-tight">
              Frequently Asked Questions
            </h2>
          </div>

          <div className="divide-y divide-slate-200 border border-slate-200 rounded-xl bg-white">
            {FAQS.map((item, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div key={item.q}>
                  <button
                    type="button"
                    onClick={() => setOpenFaq(isOpen ? null : idx)}
                    aria-expanded={isOpen}
                    className="w-full px-6 py-4 text-left flex items-center justify-between gap-4 hover:bg-slate-50 transition-colors cursor-pointer"
                  >
                    <span className="text-sm sm:text-base font-semibold text-slate-900">{item.q}</span>
                    <ChevronDown
                      className={`w-4 h-4 text-slate-500 shrink-0 transition-transform ${
                        isOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>
                  {isOpen && (
                    <div className="px-6 pb-5 text-sm text-slate-600 leading-relaxed">{item.a}</div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* SECTION 6: CONTACT SECTION */}
      <section id="contact" className="py-16 bg-white border-t border-slate-200">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
            <div className="lg:col-span-5 space-y-4">
              <div className="text-xs font-semibold text-sky-700 tracking-wide">Support & Inquiries</div>
              <h2 className="text-2xl sm:text-3xl font-display font-bold text-slate-900 tracking-tight">
                Contact the Medicine Finder Team
              </h2>
              <p className="text-sm text-slate-600 leading-relaxed">
                Questions about pharmacy onboarding, catalog corrections, or academic project documentation? Send us a message directly.
              </p>
              <div className="pt-2 space-y-2 text-sm text-slate-600">
                <div>Support Hours: Mon – Sat, 09:00 AM – 06:00 PM</div>
                <div>API Documentation: <a href="/api/docs" target="_blank" rel="noreferrer" className="text-sky-700 font-medium hover:underline">/api/docs</a></div>
              </div>
            </div>

            <form
              onSubmit={handleContactSubmit}
              className="lg:col-span-7 bg-slate-50 border border-slate-200 rounded-xl p-6 space-y-4"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Full Name</label>
                  <input
                    type="text"
                    required
                    value={contactForm.full_name}
                    onChange={(e) => setContactForm({ ...contactForm, full_name: e.target.value })}
                    placeholder="Ananya Sharma"
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-sky-600"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Email Address</label>
                  <input
                    type="email"
                    required
                    value={contactForm.email}
                    onChange={(e) => setContactForm({ ...contactForm, email: e.target.value })}
                    placeholder="ananya@example.org"
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-sky-600"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Subject</label>
                <input
                  type="text"
                  required
                  value={contactForm.subject}
                  onChange={(e) => setContactForm({ ...contactForm, subject: e.target.value })}
                  placeholder="Pharmacy onboarding inquiry"
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-sky-600"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Message</label>
                <textarea
                  rows={4}
                  required
                  value={contactForm.message}
                  onChange={(e) => setContactForm({ ...contactForm, message: e.target.value })}
                  placeholder="How can we assist you?"
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-sky-600"
                />
              </div>

              {contactStatus && (
                <div
                  className={`p-3 rounded-lg text-xs font-medium ${
                    contactStatus.type === 'success'
                      ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                      : 'bg-red-50 text-red-800 border border-red-200'
                  }`}
                >
                  {contactStatus.text}
                </div>
              )}

              <button
                type="submit"
                disabled={contactLoading}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-sky-600 hover:bg-sky-700 disabled:opacity-60 rounded-lg transition-colors cursor-pointer"
              >
                <Send className="w-4 h-4" />
                {contactLoading ? 'Sending...' : 'Send Message'}
              </button>
            </form>
          </div>
        </div>
      </section>
    </div>
  );
}
