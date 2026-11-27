import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { CURRENT_USER, MOCK } from '../data/mock';
import type { Listing, NewListingInput, Status } from '../types';
import { useNotifications } from './NotificationsContext';
import { useAuth } from './AuthContext';

interface ListingsCtx {
  all: Listing[];
  mine: Listing[];
  add: (input: NewListingInput, file?: File | null) => Promise<number>;
  update: (id: number, patch: Partial<Listing>) => Promise<void>;
  updateStatus: (id: number, status: Status) => Promise<void>;
  remove: (id: number) => Promise<void>;
  get: (id: number) => Listing | undefined;
  refresh: () => Promise<void>;
  refreshMine: () => Promise<void>;
}

const Ctx = createContext<ListingsCtx | null>(null);

export function ListingsProvider({ children }: { children: ReactNode }) {
  const notif = useNotifications();
  const { user, token } = useAuth();
  const [backendItems, setBackendItems] = useState<Listing[]>([]);
  const [myBackendItems, setMyBackendItems] = useState<Listing[]>([]);

  // Полностью удаляем старый кеш delta, чтобы фантомные дубликаты и черновики не зависали в браузере
  useEffect(() => {
    try {
      localStorage.removeItem('studobmen.listingsDelta');
    } catch {
      /* noop */
    }
  }, []);

  // Загружаем общий список товаров (/api/products — block_with_tovar.php)
  const refresh = async () => {
    try {
      const res = await fetch('/api/products');
      if (res.ok) {
        const data = await res.json();
        if (data.items && Array.isArray(data.items)) {
          setBackendItems(data.items);
        }
      }
    } catch (err) {
      console.warn('Could not fetch items from /api/products:', err);
    }
  };

  // Загружаем «Мои объявления» (/api/my_notices — mynotices.php)
  const refreshMine = async () => {
    try {
      const url = user?.user_id ? `/api/my_notices?user_id=${user.user_id}` : '/api/my_notices';
      const headers: Record<string, string> = { Accept: 'application/json' };
      if (token) headers['Authorization'] = `Bearer ${token}`;

      const res = await fetch(url, { headers });
      if (res.ok) {
        const data = await res.json();
        if (data.items && Array.isArray(data.items)) {
          setMyBackendItems(data.items);
        }
      }
    } catch (err) {
      console.warn('Could not fetch items from /api/my_notices:', err);
    }
  };

  useEffect(() => {
    refresh();
  }, []);

  useEffect(() => {
    if (user?.user_id) {
      refreshMine();
    } else {
      setMyBackendItems([]);
    }
  }, [user, token]);

  const all = useMemo<Listing[]>(() => {
    return backendItems.length > 0 ? backendItems : MOCK;
  }, [backendItems]);

  const mine = useMemo(() => {
    if (myBackendItems.length > 0) {
      return myBackendItems;
    }
    if (user) {
      return all.filter((l) => l.seller?.id === user.user_id || l.seller?.name === user.username);
    }
    return [];
  }, [all, myBackendItems, user]);

  const update = async (id: number, patch: Partial<Listing>) => {
    // Оптимистичное обновление
    setMyBackendItems((prev) => prev.map((item) => (item.id === id ? { ...item, ...patch } : item)));
    setBackendItems((prev) => prev.map((item) => (item.id === id ? { ...item, ...patch } : item)));

    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (token) headers['Authorization'] = `Bearer ${token}`;

      await fetch(`/api/ads/${id}`, {
        method: 'PUT',
        headers,
        body: JSON.stringify(patch),
      });
    } catch (e) {
      console.warn('API update failed:', e);
    }

    await refreshMine();
    await refresh();
  };

  const add = async (input: NewListingInput, file?: File | null): Promise<number> => {
    let createdAd: Listing | null = null;

    try {
      const fd = new FormData();
      fd.append('title', input.title);
      fd.append('description', input.description);
      fd.append('price', input.price.toString());
      fd.append('category', input.category);
      fd.append('dorm', input.dorm);
      fd.append('address', input.dorm);
      fd.append('offer_type', input.offerType);
      fd.append('condition', input.condition);
      fd.append('status', input.status);

      if (user?.user_id) {
        fd.append('user_id', user.user_id.toString());
      }

      if (file) {
        fd.append('images[]', file);
      }

      const headers: Record<string, string> = {};
      if (token) headers['Authorization'] = `Bearer ${token}`;

      const res = await fetch('/api/ads', {
        method: 'POST',
        headers,
        body: fd,
      });

      if (res.ok) {
        const data = await res.json();
        if (data.item || data.ad) {
          createdAd = (data.item || data.ad) as Listing;
        }
      }
    } catch (err) {
      console.warn('API create advertisement failed:', err);
    }

    const id = createdAd?.id || Date.now();
    if (createdAd) {
      setMyBackendItems((prev) => [createdAd!, ...prev]);
      setBackendItems((prev) => [createdAd!, ...prev]);
    }

    await refresh();
    await refreshMine();
    await notif.refresh();

    return id;
  };

  const updateStatus = async (id: number, status: Status) => {
    // Оптимистичное обновление
    setMyBackendItems((prev) => prev.map((item) => (item.id === id ? { ...item, status } : item)));
    setBackendItems((prev) => prev.map((item) => (item.id === id ? { ...item, status } : item)));

    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (token) headers['Authorization'] = `Bearer ${token}`;

      await fetch(`/api/ads/${id}/status`, {
        method: 'PATCH',
        headers,
        body: JSON.stringify({ status }),
      });
    } catch (e) {
      console.warn('API updateStatus failed:', e);
    }

    await refreshMine();
    await refresh();
    await notif.refresh();
  };

  const remove = async (id: number) => {
    // Оптимистичное удаление
    setMyBackendItems((prev) => prev.filter((item) => item.id !== id));
    setBackendItems((prev) => prev.filter((item) => item.id !== id));

    try {
      const headers: Record<string, string> = {};
      if (token) headers['Authorization'] = `Bearer ${token}`;

      await fetch(`/api/ads/${id}`, { method: 'DELETE', headers });
    } catch (e) {
      console.warn('API remove failed:', e);
    }

    await refresh();
    await refreshMine();
    await notif.refresh();
  };

  const value: ListingsCtx = {
    all,
    mine,
    add,
    update,
    updateStatus,
    remove,
    get: (id) => all.find((l) => l.id === id) || mine.find((l) => l.id === id),
    refresh,
    refreshMine,
  };

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useListingsData(): ListingsCtx {
  const c = useContext(Ctx);
  if (!c) throw new Error('useListingsData must be used inside <ListingsProvider>');
  return c;
}
