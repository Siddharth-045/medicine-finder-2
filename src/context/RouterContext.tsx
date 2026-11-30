import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';

interface RouterContextValue {
  fullPath: string;
  pathname: string;
  searchParams: URLSearchParams;
  navigate: (to: string) => void;
}

const RouterContext = createContext<RouterContextValue | null>(null);

export function RouterProvider({ children }: { children: React.ReactNode }) {
  const [fullPath, setFullPath] = useState<string>(
    () => window.location.pathname + window.location.search
  );

  useEffect(() => {
    const onPopState = () => {
      setFullPath(window.location.pathname + window.location.search);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const navigate = useCallback((to: string) => {
    if (to.startsWith('#')) {
      const targetId = to.slice(1);
      const el = document.getElementById(targetId);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth' });
        return;
      }
    }
    const [rawPath, hashPart] = to.split('#');
    const targetUrl = rawPath || '/';
    window.history.pushState({}, '', targetUrl);
    setFullPath(targetUrl);

    if (hashPart) {
      setTimeout(() => {
        const el = document.getElementById(hashPart);
        if (el) el.scrollIntoView({ behavior: 'smooth' });
      }, 60);
    } else {
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
  }, []);

  const qIndex = fullPath.indexOf('?');
  const pathname = qIndex >= 0 ? fullPath.slice(0, qIndex) : fullPath;
  const search = qIndex >= 0 ? fullPath.slice(qIndex + 1) : '';
  const searchParams = new URLSearchParams(search);

  return (
    <RouterContext.Provider value={{ fullPath, pathname, searchParams, navigate }}>
      {children}
    </RouterContext.Provider>
  );
}

export function useRouter(): RouterContextValue {
  const ctx = useContext(RouterContext);
  if (!ctx) throw new Error('useRouter must be used inside RouterProvider');
  return ctx;
}
