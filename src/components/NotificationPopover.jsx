import { Bell, Check, X } from 'lucide-react';
import { formatRelativeTime } from '../lib/labfix-logic';

export function NotificationPopover({
  open,
  notifications,
  onClose,
  onMarkAllRead,
  onSelectNotification,
}) {
  if (!open) return null;

  const unreadCount = notifications.filter((n) => !n.isRead).length;

  return (
    <div
      className="absolute right-0 top-12 z-40 w-80 sm:w-96 bg-white border border-slate-200 rounded-xl shadow-lg overflow-hidden"
      role="region"
      aria-label="Notifications"
    >
      <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200">
        <div className="flex items-center gap-2">
          <Bell className="w-4 h-4 text-slate-700" aria-hidden="true" />
          <h3 className="text-sm font-semibold text-slate-900">
            Notifications ({unreadCount} unread)
          </h3>
        </div>
        <div className="flex items-center gap-1">
          {unreadCount > 0 ? (
            <button
              type="button"
              onClick={onMarkAllRead}
              className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium text-blue-900 hover:bg-slate-100 rounded transition-colors whitespace-nowrap"
            >
              <Check className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Mark all read</span>
            </button>
          ) : null}
          <button
            type="button"
            onClick={onClose}
            aria-label="Close notifications"
            className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded transition-colors"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      <div className="max-h-96 overflow-y-auto divide-y divide-slate-200">
        {notifications.length === 0 ? (
          <p className="p-6 text-sm text-slate-500 text-center">
            No notifications yet. Updates on complaint assignments and repairs appear here.
          </p>
        ) : (
          notifications.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectNotification(item)}
              className={`w-full text-left px-4 py-3 hover:bg-slate-50 transition-colors block ${
                item.isRead ? 'bg-white' : 'bg-blue-50/40'
              }`}
            >
              <div className="flex items-center justify-between gap-2 mb-1">
                <span className="text-xs font-semibold text-slate-900">
                  {item.title}
                </span>
                <span className="font-mono text-[11px] text-slate-500 tabular-nums shrink-0">
                  {item.ticketNumber} · {formatRelativeTime(item.createdAt)}
                </span>
              </div>
              <p className="text-xs text-slate-600 leading-relaxed">{item.message}</p>
            </button>
          ))
        )}
      </div>
    </div>
  );
}
