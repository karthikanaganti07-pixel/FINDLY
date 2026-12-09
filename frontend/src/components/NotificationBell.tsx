import React, { useEffect, useRef, useState } from 'react';
import { Bell, Check, CheckCheck } from 'lucide-react';
import { Link } from 'react-router-dom';
import { api } from '../lib/api';
import type { NotificationItem } from '../types';
import { useAuth } from '../context/AuthContext';

export const NotificationBell: React.FC = () => {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [items, setItems] = useState<NotificationItem[]>([]);
  const ref = useRef<HTMLDivElement>(null);

  const fetchUnread = async () => {
    if (!user) return;
    try {
      const res = await api.get<{ unread_count: number }>('/api/notifications/unread-count');
      setUnreadCount(res.unread_count);
    } catch {
      // ignore
    }
  };

  const fetchList = async () => {
    if (!user) return;
    try {
      const list = await api.get<NotificationItem[]>('/api/notifications');
      setItems(list.slice(0, 6));
      setUnreadCount(list.filter((n) => !n.is_read).length);
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    fetchUnread();
    const timer = setInterval(fetchUnread, 15000);
    return () => clearInterval(timer);
  }, [user?.id]);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  const handleToggle = () => {
    const next = !open;
    setOpen(next);
    if (next) fetchList();
  };

  const handleRead = async (id: number) => {
    await api.post(`/api/notifications/${id}/read`);
    setItems((prev) => prev.map((n) => (n.id === id ? { ...n, is_read: true } : n)));
    setUnreadCount((c) => Math.max(0, c - 1));
  };

  const handleReadAll = async () => {
    await api.post('/api/notifications/read-all');
    setItems((prev) => prev.map((n) => ({ ...n, is_read: true })));
    setUnreadCount(0);
  };

  if (!user) return null;

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={handleToggle}
        aria-label="Notifications"
        className="relative p-2 border-2 border-[#171717] bg-white hover:bg-[#D5FF3F] text-[#171717] shadow-[2px_2px_0px_#171717] transition-colors cursor-pointer"
      >
        <Bell className="w-4 h-4" />
        {unreadCount > 0 && (
          <span className="absolute -top-2 -right-2 min-w-[20px] h-[20px] px-1 bg-[#244BFF] text-white border-2 border-[#171717] font-mono-tech text-[10px] font-bold flex items-center justify-center">
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 mt-2.5 w-80 sm:w-96 bg-white border-2 border-[#171717] shadow-[6px_6px_0px_#171717] z-50 overflow-hidden">
          <div className="px-4 py-3 border-b-2 border-[#171717] flex items-center justify-between bg-[#171717] text-white">
            <span className="font-mono-tech text-xs font-bold uppercase tracking-wider">
              ALERTS ({unreadCount} UNREAD)
            </span>
            <button
              type="button"
              onClick={handleReadAll}
              className="font-mono-tech text-[11px] font-bold text-[#D5FF3F] hover:underline inline-flex items-center gap-1 cursor-pointer"
            >
              <CheckCheck className="w-3.5 h-3.5" /> MARK ALL
            </button>
          </div>
          <div className="max-h-80 overflow-y-auto divide-y-2 divide-[#171717]/15">
            {items.length === 0 ? (
              <div className="p-6 text-center font-mono-tech text-xs text-[#171717]/60">
                NO NOTIFICATIONS YET
              </div>
            ) : (
              items.map((n) => (
                <div
                  key={n.id}
                  className={`px-4 py-3 text-left ${
                    n.is_read ? 'bg-white' : 'bg-[#D5FF3F]/25'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="text-xs font-display font-bold text-[#171717]">{n.title}</div>
                    {!n.is_read && (
                      <button
                        type="button"
                        onClick={() => handleRead(n.id)}
                        title="Mark read"
                        className="p-0.5 border border-[#171717] bg-white hover:bg-[#D5FF3F] shrink-0 cursor-pointer"
                      >
                        <Check className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                  <p className="text-xs text-[#171717]/80 mt-0.5 line-clamp-2">{n.message}</p>
                  <div className="font-mono-tech text-[10px] text-[#171717]/50 mt-1">
                    {new Date(n.created_at).toLocaleString()}
                  </div>
                </div>
              ))
            )}
          </div>
          <Link
            to="/notifications"
            onClick={() => setOpen(false)}
            className="block text-center py-2.5 font-mono-tech text-xs font-bold uppercase bg-[#F5F0E6] text-[#171717] hover:bg-[#D5FF3F] border-t-2 border-[#171717]"
          >
            OPEN FULL NOTIFICATION FEED →
          </Link>
        </div>
      )}
    </div>
  );
};
