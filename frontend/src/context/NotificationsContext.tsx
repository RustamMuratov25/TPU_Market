import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useAuth } from './AuthContext';
import { uid } from '../utils/id';
import type { AppNotification, NotificationType } from '../types';

interface NewNotif {
  type: NotificationType;
  title: string;
  body: string;
  link?: string;
  threadId?: string;
  listingId?: number;
}

interface NotifCtx {
  items: AppNotification[];
  unread: number;
  push: (n: NewNotif) => void;
  markRead: (id: string) => void;
  markAllRead: () => void;
  markByThread: (threadId: string) => void;
  clear: () => void;
  refresh: () => Promise<void>;
}

const Ctx = createContext<NotifCtx | null>(null);

export function NotificationsProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();

  // Удаляем устаревший глобальный ключ, чтобы старые чужие уведомления не отображались
  useEffect(() => {
    try {
      localStorage.removeItem('studobmen.notifications');
    } catch {
      /* noop */
    }
  }, []);

  const storageKey = user?.user_id ? `studobmen.notifications.${user.user_id}` : null;

  const loadLocal = useCallback((): AppNotification[] => {
    if (!storageKey) return [];
    try {
      const r = JSON.parse(localStorage.getItem(storageKey) ?? 'null');
      return Array.isArray(r) ? r : [];
    } catch {
      return [];
    }
  }, [storageKey]);

  const [items, setItems] = useState<AppNotification[]>(loadLocal);

  // Сохраняем и переключаем ключ при смене пользователя
  useEffect(() => {
    if (!storageKey) {
      setItems([]);
      return;
    }
    setItems(loadLocal());
  }, [storageKey, loadLocal]);

  const saveLocal = useCallback((newItems: AppNotification[]) => {
    if (!storageKey) return;
    try {
      localStorage.setItem(storageKey, JSON.stringify(newItems));
    } catch {
      /* noop */
    }
  }, [storageKey]);

  // Загрузка уведомлений с сервера БД
  const refresh = useCallback(async () => {
    if (!user?.user_id) {
      setItems([]);
      return;
    }
    try {
      const res = await fetch(`/api/notifications?user_id=${user.user_id}`, {
        headers: { Accept: 'application/json' },
        credentials: 'include',
      });
      if (res.ok) {
        const data = await res.json();
        if (data.success && Array.isArray(data.notifications)) {
          setItems(data.notifications);
          saveLocal(data.notifications);
        }
      }
    } catch (e) {
      console.warn('Не удалось загрузить уведомления с сервера:', e);
    }
  }, [user?.user_id, saveLocal]);

  // Загружаем при монтировании и смене пользователя
  useEffect(() => {
    refresh();
  }, [refresh]);

  // Периодический опрос сервера каждые 4 секунды (для новых сообщений и событий)
  useEffect(() => {
    if (!user?.user_id) return;
    const interval = setInterval(() => {
      refresh();
    }, 4000);
    return () => clearInterval(interval);
  }, [user?.user_id, refresh]);

  const push = useCallback(
    async (n: NewNotif) => {
      const newNotif: AppNotification = {
        id: uid('n'),
        createdAt: Date.now(),
        read: false,
        ...n,
      };

      setItems((p) => {
        const next = [newNotif, ...p].slice(0, 60);
        saveLocal(next);
        return next;
      });

      // Отправляем в БД
      if (user?.user_id) {
        try {
          await fetch('/api/notifications', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
            credentials: 'include',
            body: JSON.stringify({
              user_id: user.user_id,
              type: n.type,
              title: n.title,
              body: n.body,
              link: n.link,
              thread_id: n.threadId,
              listing_id: n.listingId,
            }),
          });
        } catch {
          /* noop */
        }
      }
    },
    [user?.user_id, saveLocal]
  );

  const markRead = useCallback(
    async (id: string) => {
      setItems((p) => {
        const next = p.map((x) => (x.id === id ? { ...x, read: true } : x));
        saveLocal(next);
        return next;
      });

      try {
        await fetch(`/api/notifications/${id}/read`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          credentials: 'include',
          body: JSON.stringify({ user_id: user?.user_id }),
        });
      } catch {
        /* noop */
      }
    },
    [user?.user_id, saveLocal]
  );

  const markAllRead = useCallback(async () => {
    setItems((p) => {
      const next = p.map((x) => ({ ...x, read: true }));
      saveLocal(next);
      return next;
    });

    try {
      await fetch('/api/notifications/read-all', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ user_id: user?.user_id }),
      });
    } catch {
      /* noop */
    }
  }, [user?.user_id, saveLocal]);

  const markByThread = useCallback(
    (threadId: string) => {
      setItems((p) => {
        const next = p.map((x) => (x.threadId === threadId ? { ...x, read: true } : x));
        saveLocal(next);
        return next;
      });
    },
    [saveLocal]
  );

  const clear = useCallback(async () => {
    setItems([]);
    if (storageKey) {
      try {
        localStorage.removeItem(storageKey);
      } catch {
        /* noop */
      }
    }

    try {
      await fetch('/api/notifications', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ user_id: user?.user_id }),
      });
    } catch {
      /* noop */
    }
  }, [user?.user_id, storageKey]);

  const unread = useMemo(() => items.filter((i) => !i.read).length, [items]);

  const value: NotifCtx = {
    items,
    unread,
    push,
    markRead,
    markAllRead,
    markByThread,
    clear,
    refresh,
  };

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useNotifications(): NotifCtx {
  const c = useContext(Ctx);
  if (!c) throw new Error('useNotifications must be used inside <NotificationsProvider>');
  return c;
}
