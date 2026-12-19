/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useState } from 'react';
import { HelpCircle, X } from 'lucide-react';
import { apiFetch, setAuthToken } from './lib/api';
import { signInWithGooglePopup, signOutGoogle } from './lib/firebaseAuth';
import { LandingPage } from './components/LandingPage';
import { AuthScreen } from './components/AuthScreen';
import { AppShell } from './components/AppShell';
import { ReceiptModal } from './components/ReceiptModal';
import { AiAssistantView } from './components/AiAssistantView';
import { TransactionsView } from './components/TransactionsView';
import { CustomerOverview } from './components/customer/CustomerOverview';
import {
  BillsView,
  ReceiveMoneyView,
  ScanPayView,
  SendMoneyView,
} from './components/customer/CustomerPayments';
import {
  CustomerProfileView,
  CustomerRewardsView,
} from './components/customer/CustomerRewardsProfile';
import { SplitPayView } from './components/customer/SplitPayView';
import {
  MerchantAcceptanceView,
  MerchantCampaignsView,
  MerchantOverview,
  MerchantProfileView,
  MerchantQrView,
} from './components/merchant/MerchantViews';
import {
  AdminAuditSettingsView,
  AdminCampaignsView,
  AdminOverviewView,
  AdminUsersView,
} from './components/admin/AdminViews';
import type {
  AdminOverviewData,
  CustomerDashboardData,
  MerchantDashboardData,
  NotificationRecord,
  PublicUser,
  SupportedLanguage,
  TransactionRecord,
  UserRole,
} from './types';

const DEMO_CREDS: Record<UserRole, { email: string; password: string }> = {
  customer: { email: 'rahul@paypulse.demo', password: 'DemoPay@2026' },
  merchant: { email: 'merchant@paypulse.demo', password: 'DemoStore@2026' },
  admin: { email: 'admin@paypulse.demo', password: 'DemoAdmin@2026' },
};

export default function App() {
  const [booting, setBooting] = useState(true);
  const [user, setUser] = useState<PublicUser | null>(null);
  const [authMode, setAuthMode] = useState<'login' | 'register' | null>(null);
  const [authRole, setAuthRole] = useState<UserRole>('customer');
  const [activeTab, setActiveTab] = useState('overview');
  const [language, setLanguage] = useState<SupportedLanguage>('en');
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem('paypulse_theme') === 'dark';
    } catch {
      return false;
    }
  });

  const [customerData, setCustomerData] = useState<CustomerDashboardData | null>(null);
  const [merchantData, setMerchantData] = useState<MerchantDashboardData | null>(null);
  const [adminData, setAdminData] = useState<AdminOverviewData | null>(null);
  const [notifications, setNotifications] = useState<NotificationRecord[]>([]);
  const [dataLoading, setDataLoading] = useState(false);
  const [dataError, setDataError] = useState('');

  const [receiptTxn, setReceiptTxn] = useState<TransactionRecord | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [helpOpen, setHelpOpen] = useState(false);
  const [globalSearch, setGlobalSearch] = useState('');
  const [googleLoading, setGoogleLoading] = useState(false);

  // Preset navigation state for seamless quick actions
  const [billPreset, setBillPreset] = useState<string>('electricity');
  const [scanMerchantPreset, setScanMerchantPreset] = useState<string | undefined>(undefined);
  const [sendPreset, setSendPreset] = useState<{ upi?: string; name?: string }>({});

  const notify = useCallback((msg: string) => {
    setToast(msg);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3200);
    return () => clearTimeout(t);
  }, [toast]);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
    try {
      window.localStorage.setItem('paypulse_theme', darkMode ? 'dark' : 'light');
    } catch {
      // ignore storage errors
    }
  }, [darkMode]);

  const loadRoleData = useCallback(async (currentUser: PublicUser) => {
    setDataLoading(true);
    setDataError('');
    try {
      const notifRes = await apiFetch<{ notifications: NotificationRecord[] }>('/notifications');
      setNotifications(notifRes.notifications);

      if (currentUser.role === 'customer') {
        const res = await apiFetch<CustomerDashboardData>('/customer/dashboard');
        setCustomerData(res);
      } else if (currentUser.role === 'merchant') {
        const res = await apiFetch<MerchantDashboardData>('/merchant/dashboard');
        setMerchantData(res);
      } else {
        const res = await apiFetch<AdminOverviewData>('/admin/overview');
        setAdminData(res);
      }
    } catch (err) {
      setDataError(err instanceof Error ? err.message : 'Unable to load workspace data.');
    } finally {
      setDataLoading(false);
    }
  }, []);

  const loginDemoRole = useCallback(
    async (role: UserRole, nextTab = 'overview') => {
      try {
        const creds = DEMO_CREDS[role];
        const res = await apiFetch<{ token: string; user: PublicUser }>('/auth/login', {
          method: 'POST',
          body: JSON.stringify(creds),
        });
        setAuthToken(res.token);
        setUser(res.user);
        setLanguage(res.user.preferred_language || 'en');
        setAuthMode(null);
        setActiveTab(nextTab);
        await loadRoleData(res.user);
      } catch (err) {
        notify(err instanceof Error ? err.message : 'Could not open demo account.');
      }
    },
    [loadRoleData, notify]
  );

  // Check existing session cookie on mount; honor ?autostart=1 for automated checks
  useEffect(() => {
    let active = true;
    const params = new URLSearchParams(window.location.search);
    const autostart = params.get('autostart') === '1';

    apiFetch<{ authenticated: boolean; user: PublicUser | null }>('/auth/session')
      .then((res) => {
        if (!active) return;
        if (res.authenticated && res.user) {
          setUser(res.user);
          setLanguage(res.user.preferred_language || 'en');
          return loadRoleData(res.user);
        }
        if (autostart) {
          return loginDemoRole('customer');
        }
      })
      .catch(() => {
        if (!active) return;
        if (autostart) {
          void loginDemoRole('customer');
        }
      })
      .finally(() => {
        if (active) setBooting(false);
      });

    return () => {
      active = false;
    };
  }, [loadRoleData, loginDemoRole]);

  const handleAuthSuccess = async (authenticatedUser: PublicUser) => {
    setUser(authenticatedUser);
    setLanguage(authenticatedUser.preferred_language || 'en');
    setAuthMode(null);
    setActiveTab('overview');
    await loadRoleData(authenticatedUser);
  };

  const handleGoogleSignInFromLanding = async () => {
    setGoogleLoading(true);
    try {
      const { accessToken } = await signInWithGooglePopup();
      const res = await apiFetch<{ token: string; user: PublicUser }>('/auth/google', {
        method: 'POST',
        headers: { Authorization: `Bearer ${accessToken}` },
        body: JSON.stringify({ role: 'customer' }),
      });
      setAuthToken(res.token);
      setUser(res.user);
      setLanguage(res.user.preferred_language || 'en');
      setAuthMode(null);
      setActiveTab('overview');
      await loadRoleData(res.user);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Google sign-in was cancelled.';
      notify(
        msg.includes('popup')
          ? 'Google sign-in pop-up was cancelled or blocked. Please allow pop-ups and try again.'
          : msg
      );
    } finally {
      setGoogleLoading(false);
    }
  };

  const handleLogout = async () => {
    try {
      await apiFetch('/auth/logout', { method: 'POST' });
    } catch {
      // ignore logout network errors
    }
    await signOutGoogle();
    setAuthToken(null);
    setUser(null);
    setCustomerData(null);
    setMerchantData(null);
    setAdminData(null);
    setNotifications([]);
    setActiveTab('overview');
  };

  const handleMarkAllRead = async () => {
    try {
      await apiFetch('/notifications/read-all', { method: 'POST' });
      setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
    } catch {
      // ignore
    }
  };

  const handleCustomerNavigate = (
    tab: string,
    preset?: { billCategory?: string; merchantId?: string; recipientUpi?: string; recipientName?: string }
  ) => {
    if (preset?.billCategory) setBillPreset(preset.billCategory);
    if (preset?.merchantId) setScanMerchantPreset(preset.merchantId);
    if (preset?.recipientUpi) setSendPreset({ upi: preset.recipientUpi, name: preset.recipientName });
    setActiveTab(tab);
  };

  if (booting) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F5F8FF] dark:bg-[#061126]">
        <div className="text-center">
          <div className="font-display text-2xl font-extrabold text-[#071B42] dark:text-white">
            PayPulse <span className="text-[#1769FF]">AI</span>
          </div>
          <div className="mt-2 text-xs text-slate-500">Loading workspace…</div>
        </div>
      </div>
    );
  }

  if (!user && authMode) {
    return (
      <AuthScreen
        initialMode={authMode}
        initialRole={authRole}
        onSuccess={handleAuthSuccess}
        onBack={() => setAuthMode(null)}
      />
    );
  }

  if (!user) {
    return (
      <>
        <LandingPage
          onOpenAuth={(mode, role) => {
            setAuthRole(role || 'customer');
            setAuthMode(mode);
          }}
          onQuickDemo={(role) => void loginDemoRole(role)}
          onGoogleSignIn={() => void handleGoogleSignInFromLanding()}
          googleLoading={googleLoading}
          darkMode={darkMode}
          onToggleDark={() => setDarkMode((v) => !v)}
        />
        {toast && (
          <div
            role="status"
            className="no-print fixed bottom-6 left-1/2 z-50 -translate-x-1/2 rounded-xl bg-[#071B42] px-4 py-2.5 text-xs font-semibold text-white shadow-lg"
          >
            {toast}
          </div>
        )}
      </>
    );
  }

  const refreshActive = async () => {
    await loadRoleData(user);
  };

  return (
    <AppShell
      user={user}
      activeTab={activeTab}
      onSelectTab={setActiveTab}
      language={language}
      onChangeLanguage={setLanguage}
      darkMode={darkMode}
      onToggleDark={() => setDarkMode((v) => !v)}
      notifications={notifications}
      onMarkAllRead={handleMarkAllRead}
      onOpenHelp={() => setHelpOpen(true)}
      onQuickSwitchRole={(role) => void loginDemoRole(role)}
      onLogout={handleLogout}
      globalSearch={globalSearch}
      onGlobalSearchChange={setGlobalSearch}
    >
      {dataError && (
        <div className="mb-4 rounded-xl bg-[#E5484D]/10 px-4 py-3 text-xs font-medium text-[#E5484D]">
          {dataError}
        </div>
      )}

      {dataLoading && !customerData && !merchantData && !adminData ? (
        <div className="space-y-4">
          <div className="h-28 animate-pulse rounded-3xl bg-white dark:bg-[#0D1B38]" />
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
            <div className="h-44 animate-pulse rounded-2xl bg-white dark:bg-[#0D1B38]" />
            <div className="h-44 animate-pulse rounded-2xl bg-white dark:bg-[#0D1B38]" />
            <div className="h-44 animate-pulse rounded-2xl bg-white dark:bg-[#0D1B38]" />
          </div>
        </div>
      ) : user.role === 'customer' && customerData ? (
        <>
          {activeTab === 'overview' && (
            <CustomerOverview
              user={user}
              data={customerData}
              language={language}
              onNavigate={handleCustomerNavigate}
              onSelectReceipt={setReceiptTxn}
              onRefresh={refreshActive}
              onNotify={notify}
            />
          )}
          {activeTab === 'scan' && (
            <ScanPayView
              data={customerData}
              initialMerchantId={scanMerchantPreset}
              onPaymentComplete={async () => {
                await refreshActive();
              }}
              onOpenReceipt={setReceiptTxn}
            />
          )}
          {activeTab === 'send' && (
            <SendMoneyView
              data={customerData}
              initialUpi={sendPreset.upi}
              initialName={sendPreset.name}
              onPaymentComplete={async () => {
                await refreshActive();
              }}
              onOpenReceipt={setReceiptTxn}
            />
          )}
          {activeTab === 'receive' && (
            <ReceiveMoneyView user={user} data={customerData} onNotify={notify} />
          )}
          {activeTab === 'bills' && (
            <BillsView
              data={customerData}
              initialCategory={billPreset}
              onPaymentComplete={async () => {
                await refreshActive();
              }}
              onOpenReceipt={setReceiptTxn}
            />
          )}
          {activeTab === 'splitpay' && (
            <SplitPayView
              user={user}
              onPaymentComplete={refreshActive}
              onOpenReceipt={setReceiptTxn}
              onNotify={notify}
            />
          )}
          {activeTab === 'rewards' && (
            <CustomerRewardsView data={customerData} onRefresh={refreshActive} onNotify={notify} />
          )}
          {activeTab === 'ai' && (
            <AiAssistantView
              role="customer"
              language={language}
              onChangeLanguage={setLanguage}
              onNotify={notify}
            />
          )}
          {activeTab === 'transactions' && (
            <TransactionsView
              currentUserId={user.id}
              role="customer"
              externalSearch={globalSearch}
              onSelectReceipt={setReceiptTxn}
            />
          )}
          {activeTab === 'profile' && (
            <CustomerProfileView
              user={user}
              data={customerData}
              onUserUpdated={setUser}
              onRefresh={refreshActive}
              onLogout={handleLogout}
              onNotify={notify}
            />
          )}
        </>
      ) : user.role === 'merchant' && merchantData ? (
        <>
          {activeTab === 'overview' && (
            <MerchantOverview
              data={merchantData}
              onNavigate={setActiveTab}
              onSelectReceipt={setReceiptTxn}
              onSwitchToCustomerSim={() => {
                setScanMerchantPreset(merchantData.merchant.id);
                void loginDemoRole('customer', 'scan');
              }}
            />
          )}
          {activeTab === 'qr' && (
            <MerchantQrView
              data={merchantData}
              onSwitchToCustomerSim={() => {
                setScanMerchantPreset(merchantData.merchant.id);
                void loginDemoRole('customer', 'scan');
              }}
              onNotify={notify}
            />
          )}
          {activeTab === 'acceptance' && (
            <MerchantAcceptanceView data={merchantData} onNavigate={setActiveTab} />
          )}
          {activeTab === 'campaigns' && (
            <MerchantCampaignsView data={merchantData} onRefresh={refreshActive} onNotify={notify} />
          )}
          {activeTab === 'ai' && (
            <AiAssistantView
              role="merchant"
              language={language}
              onChangeLanguage={setLanguage}
              onNotify={notify}
            />
          )}
          {activeTab === 'transactions' && (
            <TransactionsView
              currentUserId={user.id}
              role="merchant"
              externalSearch={globalSearch}
              onSelectReceipt={setReceiptTxn}
            />
          )}
          {activeTab === 'profile' && (
            <MerchantProfileView
              user={user}
              data={merchantData}
              onUserUpdated={setUser}
              onRefresh={refreshActive}
              onLogout={handleLogout}
              onNotify={notify}
            />
          )}
        </>
      ) : user.role === 'admin' && adminData ? (
        <>
          {activeTab === 'overview' && <AdminOverviewView data={adminData} />}
          {activeTab === 'users' && (
            <AdminUsersView data={adminData} onRefresh={refreshActive} onNotify={notify} />
          )}
          {activeTab === 'transactions' && (
            <TransactionsView
              currentUserId={user.id}
              role="admin"
              externalSearch={globalSearch}
              onSelectReceipt={setReceiptTxn}
            />
          )}
          {activeTab === 'campaigns' && <AdminCampaignsView data={adminData} />}
          {activeTab === 'audit' && (
            <AdminAuditSettingsView data={adminData} onRefresh={refreshActive} onNotify={notify} />
          )}
        </>
      ) : null}

      {/* Receipt Modal */}
      <ReceiptModal transaction={receiptTxn} onClose={() => setReceiptTxn(null)} />

      {/* Help / Demo Script Modal */}
      {helpOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#071B42]/50 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label="PayPulse AI demo guide"
        >
          <div className="animate-fade-in w-full max-w-lg rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0D1B38] p-6 shadow-xl">
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-2 font-display text-lg font-bold text-[#071B42] dark:text-white">
                <HelpCircle className="h-5 w-5 text-[#1769FF]" />
                Demo walkthrough guide
              </div>
              <button
                type="button"
                aria-label="Close help dialog"
                onClick={() => setHelpOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <ol className="mt-4 space-y-2.5 text-sm leading-relaxed text-slate-600 dark:text-slate-300 list-decimal list-inside">
              <li>As <strong>Rahul Sharma</strong> (Customer), open <strong>Scan & Pay</strong> and pay <strong>Sri Lakshmi Stores</strong> using any 4-digit demo PIN (e.g. 1234).</li>
              <li>Inspect the receipt, check updated wallet balance, and view earned loyalty points in <strong>Rewards</strong>.</li>
              <li>Switch to <strong>Merchant</strong> in the left sidebar to see the payment instantly reflected in Sri Lakshmi Stores&apos; revenue chart and <strong>AI Acceptance</strong> engine.</li>
              <li>Launch an opt-in offer under <strong>Campaigns</strong>, then switch back to Rahul to redeem it.</li>
              <li>Try the <strong>AI Assistant</strong> in English, Hindi, or Kannada and click <strong>Weekly Report</strong>.</li>
            </ol>
            <div className="mt-5 flex justify-end">
              <button
                type="button"
                onClick={() => setHelpOpen(false)}
                className="rounded-xl bg-[#1769FF] px-4 py-2 text-xs font-semibold text-white cursor-pointer"
              >
                Got it
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Toast Notification */}
      {toast && (
        <div
          role="status"
          className="no-print fixed bottom-20 left-1/2 z-50 -translate-x-1/2 rounded-xl bg-[#071B42] px-4 py-2.5 text-xs font-semibold text-white shadow-lg lg:bottom-6"
        >
          {toast}
        </div>
      )}
    </AppShell>
  );
}
