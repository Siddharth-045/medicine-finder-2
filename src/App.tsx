import React from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { RouterProvider, useRouter } from './context/RouterContext';
import { Navbar } from './components/Navbar';
import { Footer } from './components/Footer';
import { LandingPage } from './pages/LandingPage';
import { SearchPage } from './pages/SearchPage';
import { MedicineDetailPage } from './pages/MedicineDetailPage';
import { PharmaciesPage } from './pages/PharmaciesPage';
import {
  LoginPage,
  RegisterPage,
  ForgotPasswordPage,
  RegisterPharmacyPage,
} from './pages/AuthPages';
import { CustomerDashboard } from './pages/CustomerDashboard';
import { OwnerDashboard } from './pages/OwnerDashboard';
import { AdminDashboard } from './pages/AdminDashboard';
import { SheetsWorkspacePage } from './pages/SheetsWorkspacePage';

function AppRoutes() {
  const { pathname, navigate } = useRouter();
  const { isAuthenticated, user } = useAuth();

  if (pathname === '/' || pathname === '') {
    return <LandingPage />;
  }

  if (pathname === '/search') {
    return <SearchPage />;
  }

  if (pathname.startsWith('/medicines/')) {
    const id = Number(pathname.split('/')[2]);
    if (Number.isInteger(id) && id > 0) {
      return <MedicineDetailPage medicineId={id} />;
    }
  }

  if (pathname === '/pharmacies') {
    return <PharmaciesPage />;
  }

  if (pathname === '/sheets') {
    return <SheetsWorkspacePage />;
  }

  if (pathname === '/login') {
    return <LoginPage />;
  }

  if (pathname === '/register') {
    return <RegisterPage />;
  }

  if (pathname === '/forgot-password') {
    return <ForgotPasswordPage />;
  }

  if (pathname === '/register-pharmacy') {
    return <RegisterPharmacyPage />;
  }

  if (pathname === '/dashboard') {
    if (!isAuthenticated || !user) {
      return <LoginPage />;
    }
    if (user.role === 'admin') {
      return <AdminDashboard />;
    }
    if (user.role === 'pharmacy_owner') {
      return <OwnerDashboard />;
    }
    return <CustomerDashboard />;
  }

  return (
    <div className="max-w-2xl mx-auto px-4 py-20 text-center space-y-4">
      <h1 className="text-2xl font-display font-bold text-slate-900">Page Not Found</h1>
      <p className="text-sm text-slate-600">The requested route does not exist on Medicine Finder.</p>
      <button
        type="button"
        onClick={() => navigate('/')}
        className="px-4 py-2 text-sm font-medium text-white bg-sky-600 rounded-lg cursor-pointer"
      >
        Return Home
      </button>
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <RouterProvider>
        <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
          <Navbar />
          <div className="flex-1">
            <AppRoutes />
          </div>
          <Footer />
        </div>
      </RouterProvider>
    </AuthProvider>
  );
}
