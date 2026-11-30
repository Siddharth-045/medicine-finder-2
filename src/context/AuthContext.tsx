import React, { createContext, useContext, useState, useCallback } from 'react';
import type { User, Pharmacy } from '../types';
import { apiRequest, setAuthToken } from '../services/api';

interface AuthContextValue {
  user: User | null;
  pharmacy: Pharmacy | null;
  isAuthenticated: boolean;
  login: (email: string, password: string) => Promise<User>;
  register: (payload: {
    full_name: string;
    email: string;
    phone: string;
    password: string;
    confirm_password: string;
    role: 'customer' | 'pharmacy_owner';
  }) => Promise<User>;
  logout: () => void;
  refreshProfile: () => Promise<void>;
  applySession: (token: string, user: User) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [pharmacy, setPharmacy] = useState<Pharmacy | null>(null);

  const refreshProfile = useCallback(async () => {
    try {
      const data = await apiRequest<{ user: User; pharmacy: Pharmacy | null }>('/auth/me');
      setUser(data.user);
      setPharmacy(data.pharmacy || null);
    } catch {
      setUser(null);
      setPharmacy(null);
      setAuthToken(null);
    }
  }, []);

  const applySession = useCallback(
    async (token: string, loggedUser: User) => {
      setAuthToken(token);
      setUser(loggedUser);
      await refreshProfile();
    },
    [refreshProfile]
  );

  const login = useCallback(
    async (email: string, password: string): Promise<User> => {
      const data = await apiRequest<{ access_token: string; user: User }>('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      });
      setAuthToken(data.access_token);
      setUser(data.user);
      if (data.user.role === 'pharmacy_owner') {
        await refreshProfile();
      } else {
        setPharmacy(null);
      }
      return data.user;
    },
    [refreshProfile]
  );

  const register = useCallback(
    async (payload: {
      full_name: string;
      email: string;
      phone: string;
      password: string;
      confirm_password: string;
      role: 'customer' | 'pharmacy_owner';
    }): Promise<User> => {
      const data = await apiRequest<{ access_token: string; user: User }>('/auth/register', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      setAuthToken(data.access_token);
      setUser(data.user);
      setPharmacy(null);
      return data.user;
    },
    []
  );

  const logout = useCallback(() => {
    setAuthToken(null);
    setUser(null);
    setPharmacy(null);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        pharmacy,
        isAuthenticated: Boolean(user),
        login,
        register,
        logout,
        refreshProfile,
        applySession,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
