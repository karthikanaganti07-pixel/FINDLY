import React, { useEffect, useState } from 'react';
import { Bell, Check, CheckCheck } from 'lucide-react';
import { Link } from 'react-router-dom';
import { api } from '../lib/api';
import type { NotificationItem } from '../types';

export const NotificationsPage: React.FC = () => {
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [loading, setLoading] = useState(true);

  const load = () => {
    setLoading(true);
    api
      .get<NotificationItem[]>(`/api/notifications?unread_only=${unreadOnly}`)
      .then(setItems)
      .catch(() => {})
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, [unreadOnly]);

  const markRead = async (id: number) => {
    await api.post(`/api/notifications/${id}/read`);
    setItems((prev) => prev.map((n) => (n.id === id ? { ...n, is_read: true } : n)));
  };

  const markAll = async () => {
    await api.post('/api/notifications/read-all');
    setItems((prev) => prev.map((n) => ({ ...n, is_read: true })));
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div className="nb-box p-6 bg-white flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold uppercase flex items-center gap-2.5">
            <Bell className="w-6 h-6 text-[#244BFF]" />
            <span>Notification Feed</span>
          </h1>
          <p className="font-mono-tech text-xs text-[#171717]/70 uppercase mt-1">
            REAL-TIME ALERTS FROM MATCHMAKING &amp; RECOVERY COORDINATOR AGENTS
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => setUnreadOnly(!unreadOnly)}
            className={`nb-btn px-3.5 py-2 text-xs uppercase ${
              unreadOnly ? 'nb-btn-lime' : 'nb-btn-white'
            }`}
          >
            {unreadOnly ? 'Unread Only' : 'Filter Unread'}
          </button>
          <button
            type="button"
            onClick={markAll}
            className="nb-btn nb-btn-black px-3.5 py-2 text-xs uppercase"
          >
            <CheckCheck className="w-4 h-4 text-[#D5FF3F]" />
            <span>Mark All Read</span>
          </button>
        </div>
      </div>

      <div className="nb-box divide-y-2 divide-[#171717] overflow-hidden">
        {loading ? (
          <div className="p-8 text-center font-mono-tech text-xs uppercase">
            LOADING NOTIFICATIONS...
          </div>
        ) : items.length === 0 ? (
          <div className="p-10 text-center font-mono-tech text-xs uppercase text-[#171717]/60">
            NO NOTIFICATIONS TO DISPLAY.
          </div>
        ) : (
          items.map((n) => (
            <div
              key={n.id}
              className={`p-5 flex items-start justify-between gap-4 ${
                n.is_read ? 'bg-white' : 'bg-[#D5FF3F]/25'
              }`}
            >
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  {!n.is_read && (
                    <span className="w-2.5 h-2.5 bg-[#244BFF] border border-[#171717]" />
                  )}
                  <span className="font-display text-sm font-bold uppercase text-[#171717]">
                    {n.title}
                  </span>
                  <span className="font-mono-tech text-[10px] font-bold uppercase px-2 py-0.5 bg-[#F5F0E6] border border-[#171717]">
                    {n.type}
                  </span>
                </div>
                <p className="text-xs sm:text-sm text-[#171717]/85">{n.message}</p>
                <div className="flex items-center gap-4 pt-1 font-mono-tech text-[11px]">
                  <span className="text-[#171717]/55">
                    {new Date(n.created_at).toLocaleString()}
                  </span>
                  {n.related_match_id && (
                    <Link to="/matches" className="font-bold text-[#244BFF] hover:underline uppercase">
                      View Match →
                    </Link>
                  )}
                  {n.related_claim_id && (
                    <Link to="/claims" className="font-bold text-[#244BFF] hover:underline uppercase">
                      View Claim →
                    </Link>
                  )}
                </div>
              </div>
              {!n.is_read && (
                <button
                  type="button"
                  onClick={() => markRead(n.id)}
                  className="nb-btn nb-btn-lime px-3 py-1.5 text-[11px] uppercase shrink-0"
                >
                  <Check className="w-3.5 h-3.5" /> Read
                </button>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
};
