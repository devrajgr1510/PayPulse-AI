import { useState, type ReactNode } from 'react';
import {
  Activity,
  ArrowLeftRight,
  Bell,
  Bot,
  Gift,
  HelpCircle,
  Home,
  LayoutDashboard,
  LogOut,
  Megaphone,
  Moon,
  QrCode,
  Receipt,
  Search,
  Send,
  Settings,
  Shield,
  Store,
  Sun,
  User as UserIcon,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import type { NotificationRecord, PublicUser, SupportedLanguage, UserRole } from '../types';
import { LANGUAGE_LABELS } from '../lib/api';
import { BrandLogo } from './BrandLogo';

export interface NavItem {
  id: string;
  label: string;
  icon: typeof Home;
}

export function getNavItemsForRole(role: UserRole): NavItem[] {
  if (role === 'merchant') {
    return [
      { id: 'overview', label: 'Overview', icon: LayoutDashboard },
      { id: 'qr', label: 'Merchant QR', icon: QrCode },
      { id: 'acceptance', label: 'AI Acceptance', icon: Activity },
      { id: 'campaigns', label: 'Campaigns', icon: Megaphone },
      { id: 'ai', label: 'AI Copilot', icon: Bot },
      { id: 'transactions', label: 'Transactions', icon: ArrowLeftRight },
      { id: 'profile', label: 'Store Profile', icon: Store },
    ];
  }
  if (role === 'admin') {
    return [
      { id: 'overview', label: 'Overview', icon: LayoutDashboard },
      { id: 'users', label: 'Users & Stores', icon: Users },
      { id: 'transactions', label: 'Transactions', icon: ArrowLeftRight },
      { id: 'campaigns', label: 'Campaigns', icon: Megaphone },
      { id: 'audit', label: 'Audit & Settings', icon: Shield },
    ];
  }
  return [
    { id: 'overview', label: 'Overview', icon: Home },
    { id: 'scan', label: 'Scan & Pay', icon: QrCode },
    { id: 'send', label: 'Send Money', icon: Send },
    { id: 'receive', label: 'Receive Money', icon: Wallet },
    { id: 'bills', label: 'Recharge & Bills', icon: Receipt },
    { id: 'splitpay', label: 'SplitPay AI', icon: Users },
    { id: 'rewards', label: 'PulseRewards', icon: Gift },
    { id: 'ai', label: 'AI Assistant', icon: Bot },
    { id: 'transactions', label: 'Transactions', icon: ArrowLeftRight },
    { id: 'profile', label: 'Profile', icon: UserIcon },
  ];
}

function getMobileTabsForRole(role: UserRole): NavItem[] {
  if (role === 'merchant') {
    return [
      { id: 'overview', label: 'Home', icon: LayoutDashboard },
      { id: 'qr', label: 'QR', icon: QrCode },
      { id: 'acceptance', label: 'AI Engine', icon: Activity },
      { id: 'campaigns', label: 'Offers', icon: Megaphone },
      { id: 'profile', label: 'Profile', icon: Store },
    ];
  }
  if (role === 'admin') {
    return [
      { id: 'overview', label: 'Overview', icon: LayoutDashboard },
      { id: 'users', label: 'Users', icon: Users },
      { id: 'transactions', label: 'Txns', icon: ArrowLeftRight },
      { id: 'campaigns', label: 'Offers', icon: Megaphone },
      { id: 'audit', label: 'Settings', icon: Settings },
    ];
  }
  return [
    { id: 'overview', label: 'Home', icon: Home },
    { id: 'scan', label: 'Scan', icon: QrCode },
    { id: 'send', label: 'Pay', icon: Send },
    { id: 'rewards', label: 'Rewards', icon: Gift },
    { id: 'profile', label: 'Profile', icon: UserIcon },
  ];
}

interface AppShellProps {
  user: PublicUser;
  activeTab: string;
  onSelectTab: (tab: string) => void;
  language: SupportedLanguage;
  onChangeLanguage: (lang: SupportedLanguage) => void;
  darkMode: boolean;
  onToggleDark: () => void;
  notifications: NotificationRecord[];
  onMarkAllRead: () => void;
  onOpenHelp: () => void;
  onQuickSwitchRole: (role: UserRole) => void;
  onLogout: () => void;
  globalSearch: string;
  onGlobalSearchChange: (q: string) => void;
  children: ReactNode;
}

export function AppShell({
  user,
  activeTab,
  onSelectTab,
  language,
  onChangeLanguage,
  darkMode,
  onToggleDark,
  notifications,
  onMarkAllRead,
  onOpenHelp,
  onQuickSwitchRole,
  onLogout,
  globalSearch,
  onGlobalSearchChange,
  children,
}: AppShellProps) {
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);

  const navItems = getNavItemsForRole(user.role);
  const mobileTabs = getMobileTabsForRole(user.role);
  const unreadCount = notifications.filter((n) => !n.is_read).length;
  const activeLabel = navItems.find((n) => n.id === activeTab)?.label || 'Overview';

  const initials =
    user.customer_profile?.avatar_initials ||
    user.full_name
      .split(/\s+/)
      .slice(0, 2)
      .map((s) => s[0]?.toUpperCase() || '')
      .join('');

  return (
    <div className="flex min-h-screen pp-canvas text-[#18243A] dark:text-slate-100">
      {/* Desktop Left Sidebar */}
      <aside className="no-print hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 border-r border-slate-200/75 dark:border-slate-800 bg-white/95 dark:bg-[#0B1228]">
        <div className="flex h-16 items-center px-5 border-b border-slate-100 dark:border-slate-800">
          <button
            type="button"
            onClick={() => onSelectTab('overview')}
            className="whitespace-nowrap shrink-0 cursor-pointer"
          >
            <BrandLogo size="sm" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1" aria-label="Workspace navigation">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                className={`flex w-full min-h-[42px] items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'pp-gradient-btn text-white font-semibold'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-[#F3F0FF] dark:hover:bg-slate-800/80 hover:text-[#18243A] dark:hover:text-white'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="border-t border-slate-100 dark:border-slate-800 p-4 space-y-3">
          <div className="text-[11px] font-medium text-slate-400 dark:text-slate-500">
            Switch demo workspace
          </div>
          <div className="grid grid-cols-3 gap-1 rounded-xl bg-[#F3F0FF] dark:bg-slate-800/80 p-1">
            {(['customer', 'merchant', 'admin'] as UserRole[]).map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => onQuickSwitchRole(r)}
                className={`rounded-lg py-1.5 text-[11px] font-semibold capitalize transition-colors cursor-pointer ${
                  user.role === r
                    ? 'bg-white dark:bg-[#111A33] text-[#7955E8] shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-[#18243A] dark:hover:text-white'
                }`}
              >
                {r}
              </button>
            ))}
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400">
            Sandbox Mode · No real funds
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex flex-1 flex-col lg:pl-64 min-w-0">
        {/* Top Bar */}
        <header className="no-print sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-slate-200/70 dark:border-slate-800 bg-white/88 dark:bg-[#0B1228]/90 px-4 sm:px-6 backdrop-blur-md">
          <div className="flex items-center gap-3 min-w-0">
            <div className="lg:hidden whitespace-nowrap shrink-0">
              <BrandLogo size="sm" />
            </div>
            <div className="hidden lg:flex items-center gap-2 text-sm text-slate-500 dark:text-slate-400 whitespace-nowrap">
              <span className="capitalize">{user.role}</span>
              <span aria-hidden="true">/</span>
              <span className="font-semibold text-[#18243A] dark:text-white">{activeLabel}</span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <div className="hidden md:flex items-center relative">
              <Search className="pointer-events-none absolute left-3 h-3.5 w-3.5 text-slate-400" />
              <input
                type="search"
                value={globalSearch}
                onChange={(e) => {
                  onGlobalSearchChange(e.target.value);
                  if (activeTab !== 'transactions' && e.target.value.trim().length > 1) {
                    onSelectTab('transactions');
                  }
                }}
                placeholder="Search transactions…"
                aria-label="Search transactions"
                className="w-52 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0D1B38] py-1.5 pl-9 pr-3 text-xs text-[#071B42] dark:text-white focus:border-[#1769FF] focus:bg-white dark:focus:bg-[#0D1B38] focus:outline-none"
              />
            </div>

            <select
              aria-label="Select language"
              value={language}
              onChange={(e) => onChangeLanguage(e.target.value as SupportedLanguage)}
              className="hidden sm:block rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0D1B38] px-2.5 py-1.5 text-xs font-medium text-[#071B42] dark:text-slate-200 focus:border-[#1769FF] focus:outline-none cursor-pointer"
            >
              {(['en', 'hi', 'kn'] as SupportedLanguage[]).map((code) => (
                <option key={code} value={code}>
                  {LANGUAGE_LABELS[code]}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={onToggleDark}
              aria-label={darkMode ? 'Switch to light theme' : 'Switch to dark theme'}
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              {darkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>

            <button
              type="button"
              onClick={onOpenHelp}
              aria-label="Open help guide"
              className="hidden sm:flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <HelpCircle className="h-4 w-4" />
            </button>

            {/* Notifications popover */}
            <div className="relative">
              <button
                type="button"
                onClick={() => { setNotifOpen((v) => !v); setProfileMenuOpen(false); }}
                aria-label={`Notifications (${unreadCount} unread)`}
                className="relative flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <Bell className="h-4 w-4" />
                {unreadCount > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#FF6B6B] px-1 text-[10px] font-bold text-white shadow-sm">
                    {unreadCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0D1B38] p-4 shadow-xl">
                  <div className="flex items-center justify-between pb-2.5 border-b border-slate-100 dark:border-slate-800">
                    <span className="text-sm font-bold text-[#071B42] dark:text-white">Notifications</span>
                    <div className="flex items-center gap-2">
                      {unreadCount > 0 && (
                        <button
                          type="button"
                          onClick={onMarkAllRead}
                          className="text-[11px] font-semibold text-[#1769FF] hover:underline cursor-pointer"
                        >
                          Mark read
                        </button>
                      )}
                      <button
                        type="button"
                        aria-label="Close notifications"
                        onClick={() => setNotifOpen(false)}
                        className="text-slate-400 hover:text-slate-600 cursor-pointer"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                  <div className="mt-2 max-h-72 space-y-2 overflow-y-auto">
                    {notifications.length === 0 ? (
                      <div className="py-6 text-center text-xs text-slate-500">No notifications yet.</div>
                    ) : (
                      notifications.slice(0, 8).map((n) => (
                        <div
                          key={n.id}
                          className={`rounded-xl p-2.5 text-xs ${
                            n.is_read
                              ? 'bg-transparent text-slate-500 dark:text-slate-400'
                              : 'bg-[#1769FF]/5 dark:bg-[#1769FF]/15 text-[#071B42] dark:text-slate-100'
                          }`}
                        >
                          <div className="font-semibold">{n.title}</div>
                          <div className="mt-0.5 leading-relaxed opacity-85">{n.message}</div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Profile Menu */}
            <div className="relative">
              <button
                type="button"
                onClick={() => { setProfileMenuOpen((v) => !v); setNotifOpen(false); }}
                aria-label="Account menu"
                className="flex h-9 items-center gap-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0D1B38] pl-1.5 pr-2.5 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
              >
                <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-[#071B42] text-[11px] font-bold text-white">
                  {initials}
                </span>
                <span className="hidden sm:inline max-w-[100px] truncate text-xs font-semibold text-[#071B42] dark:text-white">
                  {user.full_name.split(' ')[0]}
                </span>
              </button>

              {profileMenuOpen && (
                <div className="absolute right-0 mt-2 w-56 rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0D1B38] p-2 shadow-xl">
                  <div className="px-3 py-2 border-b border-slate-100 dark:border-slate-800">
                    <div className="text-xs font-bold text-[#071B42] dark:text-white truncate">{user.full_name}</div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">{user.email}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => { setProfileMenuOpen(false); onSelectTab(user.role === 'admin' ? 'audit' : 'profile'); }}
                    className="mt-1 flex w-full items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    <UserIcon className="h-3.5 w-3.5" />
                    Profile & Settings
                  </button>
                  <button
                    type="button"
                    onClick={() => { setProfileMenuOpen(false); onLogout(); }}
                    className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium text-[#E5484D] hover:bg-[#E5484D]/10 cursor-pointer"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    Sign out
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Scrollable page body */}
        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 pb-24 sm:px-6 lg:pb-10">
          {children}
        </main>
      </div>

      {/* Mobile Bottom Navigation (5 compact tabs, thumb-friendly >= 44px) */}
      <nav
        aria-label="Mobile navigation"
        className="no-print fixed bottom-0 left-0 right-0 z-40 grid grid-cols-5 border-t border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-[#071530]/95 backdrop-blur-md lg:hidden h-16"
      >
        {mobileTabs.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectTab(item.id)}
              className={`flex min-h-[44px] flex-col items-center justify-center gap-0.5 text-[10px] font-medium transition-colors cursor-pointer ${
                active ? 'text-[#2878FF] font-semibold' : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              <Icon className="h-5 w-5" />
              <span className="truncate">{item.label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}
