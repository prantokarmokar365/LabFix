import { useState } from 'react';
import {
  Bell,
  ClipboardList,
  LayoutDashboard,
  Menu,
  MonitorCog,
  PlusCircle,
  QrCode,
  Server,
  UserCircle2,
  Wrench,
  X,
} from 'lucide-react';
import { NotificationPopover } from './NotificationPopover';

const ROLE_TABS = [
  { role: 'student', label: 'Student' },
  { role: 'admin', label: 'Admin' },
  { role: 'technician', label: 'Technician' },
];

export function WorkspaceShell({
  activeRole,
  activeView,
  profile,
  isSignedIn,
  notifications,
  onSwitchRole,
  onSelectView,
  onPrimaryCta,
  primaryCtaLabel,
  onOpenProfileModal,
  onMarkAllNotificationsRead,
  onSelectNotification,
  children,
}) {
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);

  const unreadCount = notifications.filter((n) => !n.isRead).length;

  const navItems =
    activeRole === 'student'
      ? [
          { view: 'student:report', label: 'Report Issue', icon: PlusCircle },
          { view: 'student:my-complaints', label: 'My Complaints', icon: ClipboardList },
        ]
      : activeRole === 'admin'
        ? [
            { view: 'admin:overview', label: 'Overview & Reports', icon: LayoutDashboard },
            { view: 'admin:queue', label: 'Complaint Queue', icon: ClipboardList },
            { view: 'admin:assets', label: 'Labs & PCs', icon: Server },
          ]
        : [
            { view: 'technician:workbench', label: 'Maintenance Queue', icon: Wrench },
            { view: 'technician:lookup', label: 'Workstation Lookup', icon: QrCode },
          ];

  const activeNavLabel =
    navItems.find((item) => item.view === activeView)?.label ?? 'Workspace';
  const roleLabel =
    activeRole === 'student'
      ? 'Student Portal'
      : activeRole === 'admin'
        ? 'Department Admin'
        : 'Technician Workbench';

  const sidebarContent = (
    <div className="flex flex-col h-full bg-white border-r border-slate-200">
      <div className="px-5 py-5 border-b border-slate-200 flex items-center justify-between">
        <div>
          <span className="text-xl font-bold tracking-tight text-slate-900 font-display">
            LabFix
          </span>
          <p className="text-xs text-slate-500 mt-0.5">
            University Lab Maintenance
          </p>
        </div>
        <button
          type="button"
          onClick={() => setMobileNavOpen(false)}
          aria-label="Close navigation menu"
          className="lg:hidden p-1.5 rounded-lg text-slate-500 hover:bg-slate-100"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Role Workspace Switcher */}
      <div className="px-4 pt-4 pb-3 border-b border-slate-200 space-y-2">
        <span className="block text-[11px] font-medium text-slate-500 px-1">
          Workspace Portal
        </span>
        <div
          className="grid grid-cols-3 gap-1 p-1 bg-slate-100 rounded-lg"
          role="group"
          aria-label="Switch workspace portal"
        >
          {ROLE_TABS.map((tab) => {
            const active = activeRole === tab.role;
            return (
              <button
                key={tab.role}
                type="button"
                onClick={() => {
                  onSwitchRole(tab.role);
                  setMobileNavOpen(false);
                }}
                className={`px-1.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap text-center ${
                  active
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Contextual Role Navigation */}
      <nav aria-label="Primary Sidebar Navigation" className="flex-1 p-3 space-y-1">
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = activeView === item.view;
          return (
            <button
              key={item.view}
              type="button"
              onClick={() => {
                onSelectView(item.view);
                setMobileNavOpen(false);
              }}
              aria-current={active ? 'page' : undefined}
              className={`w-full flex items-center gap-2.5 px-3 py-2.5 text-sm font-medium rounded-lg transition-colors whitespace-nowrap ${
                active
                  ? 'bg-blue-900 text-white'
                  : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Account & Institutional Footer */}
      <div className="p-4 border-t border-slate-200 space-y-3">
        <button
          type="button"
          onClick={onOpenProfileModal}
          className="w-full text-left p-2.5 rounded-lg border border-slate-200 hover:bg-slate-50 transition-colors flex items-center gap-2.5"
        >
          <UserCircle2 className="w-7 h-7 text-slate-600 shrink-0" aria-hidden="true" />
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold text-slate-900 truncate">
              {profile.fullName}
            </p>
            <p className="text-[11px] text-slate-500 truncate">
              {isSignedIn ? 'Cloud SQL Synced' : 'Preview Mode · Sign in'}
            </p>
          </div>
          <MonitorCog className="w-3.5 h-3.5 text-slate-400 shrink-0" aria-hidden="true" />
        </button>

        <p className="text-[11px] text-slate-400 px-1 leading-snug">
          Daffodil International University · Team Syntax Error
        </p>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-slate-50 text-slate-900">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-[268px] shrink-0 sticky top-0 h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile Slide-Over Sidebar */}
      {mobileNavOpen ? (
        <div
          className="fixed inset-0 z-50 lg:hidden flex"
          role="dialog"
          aria-modal="true"
          aria-label="Mobile Navigation"
        >
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={() => setMobileNavOpen(false)}
          />
          <div className="relative w-64 max-w-[80vw] h-full z-10">
            {sidebarContent}
          </div>
        </div>
      ) : null}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-slate-200 px-4 sm:px-8 h-14 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden p-2 -ml-2 rounded-lg text-slate-600 hover:bg-slate-100"
            >
              <Menu className="w-5 h-5" />
            </button>

            <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-xs sm:text-sm min-w-0">
              <span className="font-semibold text-slate-900 whitespace-nowrap">
                LabFix
              </span>
              <span className="text-slate-400" aria-hidden="true">/</span>
              <span className="text-slate-600 whitespace-nowrap hidden sm:inline">
                {roleLabel}
              </span>
              <span className="text-slate-400 hidden sm:inline" aria-hidden="true">/</span>
              <span className="font-medium text-slate-900 truncate">
                {activeNavLabel}
              </span>
            </nav>
          </div>

          <div className="flex items-center gap-3 shrink-0 relative">
            <button
              type="button"
              onClick={() => setNotificationsOpen((prev) => !prev)}
              aria-label={`Notifications (${unreadCount} unread)`}
              aria-expanded={notificationsOpen}
              className="relative p-2 rounded-lg text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition-colors"
            >
              <Bell className="w-4 h-4" />
              {unreadCount > 0 ? (
                <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-4 px-1 flex items-center justify-center rounded-full bg-red-600 text-white text-[10px] font-mono font-semibold tabular-nums">
                  {unreadCount}
                </span>
              ) : null}
            </button>

            <button
              type="button"
              onClick={onPrimaryCta}
              className="px-3.5 py-2 text-xs font-medium text-white bg-blue-900 rounded-lg hover:bg-blue-950 transition-colors whitespace-nowrap shrink-0"
            >
              {primaryCtaLabel}
            </button>

            <NotificationPopover
              open={notificationsOpen}
              notifications={notifications}
              onClose={() => setNotificationsOpen(false)}
              onMarkAllRead={onMarkAllNotificationsRead}
              onSelectNotification={(item) => {
                setNotificationsOpen(false);
                onSelectNotification(item);
              }}
            />
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-8 max-w-[1280px] w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
