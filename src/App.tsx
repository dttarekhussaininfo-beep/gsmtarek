import React, {useCallback, useEffect, useState} from 'react';
import {
  Boxes,
  LayoutDashboard,
  LogOut,
  ShieldCheck,
  ShoppingCart,
  WifiOff,
} from 'lucide-react';
import {AdminPanelView} from './components/AdminPanelView';
import {AuthScreen} from './components/AuthScreen';
import {BrandLogo} from './components/BrandLogo';
import {DashboardView} from './components/DashboardView';
import {InventoryView} from './components/InventoryView';
import {InvoiceModal} from './components/InvoiceModal';
import {PWAInstallButton} from './components/PWAInstallButton';
import {SalesView} from './components/SalesView';
import {
  adjustProductStock,
  createProduct,
  createSaleInvoice,
  deleteProduct,
  getAdminById,
  getAdminCount,
  getBusinessSettings,
  getDashboardMetrics,
  getDb,
  listAdmins,
  listInvoices,
  listProducts,
  listStockMovements,
  saveBusinessSettings,
  updateProduct,
  voidInvoice,
} from './db/sqlite';
import {useOnlineStatus} from './hooks/useOnlineStatus';
import {UI_TEXT, type AppLang} from './i18n/translations';
import type {
  AdminUser,
  BusinessSettings,
  CartItem,
  DashboardMetrics,
  Invoice,
  MainTab,
  Product,
  ProductInput,
  StockMovement,
} from './types/models';

const SESSION_KEY = 'trust_mobile_active_admin_id';
const LANG_KEY = 'trust_mobile_ui_lang';

const EMPTY_METRICS: DashboardMetrics = {
  totalRevenue: 0,
  todayRevenue: 0,
  monthRevenue: 0,
  totalProfit: 0,
  totalInvoices: 0,
  todayInvoices: 0,
  totalProducts: 0,
  totalStockUnits: 0,
  inventoryCostValue: 0,
  inventoryRetailValue: 0,
  lowStockCount: 0,
  outOfStockCount: 0,
  dailySeries: [],
  topProducts: [],
  categoryBreakdown: [],
};

const DEFAULT_SETTINGS: BusinessSettings = {
  business_name: 'TRUST MOBILE SERVICING & TRAINING CENTER',
  tagline: 'মোবাইল হার্ডওয়্যার সার্ভিসিং, জেনুইন পার্টস ও প্রফেশনাল টেকনিক্যাল ট্রেনিং সেন্টার',
  address: 'দোকান নং ১৪, টেক প্লাজা, মিরপুর-১০, ঢাকা-১২১৬, বাংলাদেশ',
  phone: '+880 1700-000000',
  email: 'admin@trustmobilebd.local',
  currency_symbol: '৳',
  default_tax_rate: 0,
  invoice_prefix: 'TM-INV-',
  invoice_footer:
    'TRUST MOBILE SERVICING & TRAINING CENTER-এ আসার জন্য ধন্যবাদ। অরিজিনাল ইনভয়েসসহ রিপ্লেসমেন্ট পার্টসে ৩০ দিনের ওয়ারেন্টি প্রযোজ্য।',
};

export default function App() {
  const isOnline = useOnlineStatus();
  const [lang, setLang] = useState<AppLang>(() => {
    try {
      const saved = localStorage.getItem(LANG_KEY);
      return saved === 'en' ? 'en' : 'bn';
    } catch {
      return 'bn';
    }
  });

  const [initializing, setInitializing] = useState(true);
  const [initError, setInitError] = useState<string | null>(null);

  const [currentAdmin, setCurrentAdmin] = useState<AdminUser | null>(null);
  const [adminCount, setAdminCount] = useState(0);
  const [admins, setAdmins] = useState<AdminUser[]>([]);

  const [activeTab, setActiveTab] = useState<MainTab>('dashboard');
  const [settings, setSettings] = useState<BusinessSettings>(DEFAULT_SETTINGS);
  const [products, setProducts] = useState<Product[]>([]);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [movements, setMovements] = useState<StockMovement[]>([]);
  const [metrics, setMetrics] = useState<DashboardMetrics>(EMPTY_METRICS);
  const [selectedInvoice, setSelectedInvoice] = useState<Invoice | null>(null);

  const t = UI_TEXT[lang];

  const toggleLang = () => {
    setLang((prev) => {
      const next: AppLang = prev === 'bn' ? 'en' : 'bn';
      try {
        localStorage.setItem(LANG_KEY, next);
      } catch {
        // Ignore storage error
      }
      return next;
    });
  };

  const refreshData = useCallback(async () => {
    const [cnt, adminList, bizSettings, prodList, invList, movList, dashMetrics] =
      await Promise.all([
        getAdminCount(),
        listAdmins(),
        getBusinessSettings(),
        listProducts(),
        listInvoices(),
        listStockMovements(60),
        getDashboardMetrics(),
      ]);

    setAdminCount(cnt);
    setAdmins(adminList);
    setSettings(bizSettings);
    setProducts(prodList);
    setInvoices(invList);
    setMovements(movList);
    setMetrics(dashMetrics);
  }, []);

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        await getDb();
        await refreshData();
        const savedId = sessionStorage.getItem(SESSION_KEY);
        if (savedId) {
          const restoredAdmin = await getAdminById(Number(savedId));
          if (mounted && restoredAdmin) {
            setCurrentAdmin(restoredAdmin);
          }
        }
      } catch (err) {
        if (mounted) {
          setInitError(
            err instanceof Error ? err.message : 'Failed to start local SQLite database.'
          );
        }
      } finally {
        if (mounted) setInitializing(false);
      }
    })();
    return () => {
      mounted = false;
    };
  }, [refreshData]);

  const handleAuthenticated = async (admin: AdminUser) => {
    sessionStorage.setItem(SESSION_KEY, String(admin.id));
    setCurrentAdmin(admin);
    setActiveTab('dashboard');
    await refreshData();
  };

  const handleLogout = () => {
    sessionStorage.removeItem(SESSION_KEY);
    setCurrentAdmin(null);
  };

  const handleCreateProduct = async (input: ProductInput) => {
    if (!currentAdmin) return;
    await createProduct(input, currentAdmin.full_name);
    await refreshData();
  };

  const handleUpdateProduct = async (id: number, input: ProductInput) => {
    if (!currentAdmin) return;
    await updateProduct(id, input, currentAdmin.full_name);
    await refreshData();
  };

  const handleAdjustStock = async (id: number, delta: number, reason: string) => {
    if (!currentAdmin) return;
    await adjustProductStock(id, delta, reason, currentAdmin.full_name);
    await refreshData();
  };

  const handleDeleteProduct = async (id: number) => {
    await deleteProduct(id);
    await refreshData();
  };

  const handleCompleteSale = async (params: {
    items: CartItem[];
    customer_name: string;
    customer_phone: string;
    payment_method: string;
    discount_percent: number;
    tax_percent: number;
    amount_paid: number;
    notes: string;
  }) => {
    if (!currentAdmin) throw new Error('No active admin session.');
    const created = await createSaleInvoice({
      ...params,
      cashier_name: currentAdmin.full_name,
    });
    await refreshData();
    return created;
  };

  const handleVoidInvoice = async (invoiceId: number) => {
    if (!currentAdmin) return;
    await voidInvoice(invoiceId, currentAdmin.full_name);
    await refreshData();
  };

  const handleSaveSettings = async (next: BusinessSettings) => {
    const saved = await saveBusinessSettings(next);
    setSettings(saved);
    await refreshData();
  };

  if (initializing) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-8 text-center">
          <div className="mx-auto flex justify-center">
            <BrandLogo size="lg" />
          </div>
          <h1 className="mt-4 text-base font-bold text-slate-900">
            TRUST MOBILE SERVICING &amp; TRAINING CENTER
          </h1>
          <p className="mt-2 text-xs text-slate-500">{t.initializingDb}</p>
          <div className="mt-5 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
            <div className="h-full w-1/2 animate-pulse rounded-full bg-blue-700" />
          </div>
        </div>
      </div>
    );
  }

  if (initError) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="w-full max-w-md rounded-2xl border border-red-200 bg-white p-6">
          <h1 className="text-base font-bold text-red-700">{t.dbErrorTitle}</h1>
          <p className="mt-2 text-sm text-slate-600">{initError}</p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="mt-4 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white cursor-pointer"
          >
            {t.reloadApp}
          </button>
        </div>
      </div>
    );
  }

  if (!currentAdmin) {
    return (
      <AuthScreen
        adminCount={adminCount}
        existingAdmins={admins}
        lang={lang}
        onToggleLang={toggleLang}
        onAuthenticated={handleAuthenticated}
        onDatabaseRestored={refreshData}
      />
    );
  }

  const primaryMenuItems: Array<{
    id: MainTab;
    label: string;
    icon: React.ComponentType<{className?: string}>;
  }> = [
    {id: 'dashboard', label: t.navDashboard, icon: LayoutDashboard},
    {id: 'inventory', label: t.navInventory, icon: Boxes},
    {id: 'sales', label: t.navSales, icon: ShoppingCart},
  ];

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col lg:flex-row">
      {/* Desktop Left Sidebar */}
      <aside className="no-print hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 border-r border-slate-200 bg-blue-950 text-white">
        <div className="flex items-center gap-3 px-5 py-5 border-b border-blue-900">
          <BrandLogo size="sm" />
          <div className="min-w-0">
            <p className="text-xs font-extrabold tracking-tight text-white leading-tight truncate">
              {t.brandShort}
            </p>
            <p className="text-[11px] text-blue-200 truncate">{t.brandSub}</p>
          </div>
        </div>

        {/* Three Main Menu Options */}
        <nav className="flex-1 px-3 py-5 space-y-1.5" aria-label="Main Navigation">
          <p className="px-3 pb-1 text-[11px] font-semibold text-blue-300">{t.mainMenu}</p>
          {primaryMenuItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`w-full flex items-center gap-3 rounded-lg px-3.5 py-2.5 text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  active
                    ? 'bg-blue-700 text-white shadow-xs'
                    : 'text-blue-100 hover:bg-blue-900/70 hover:text-white'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}

          <div className="pt-5">
            <p className="px-3 pb-1 text-[11px] font-semibold text-blue-300">
              {t.administration}
            </p>
            <button
              type="button"
              onClick={() => setActiveTab('admin')}
              className={`w-full flex items-center gap-3 rounded-lg px-3.5 py-2.5 text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                activeTab === 'admin'
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'text-blue-100 hover:bg-blue-900/70 hover:text-white'
              }`}
            >
              <ShieldCheck className="h-4 w-4 shrink-0" />
              <span>{t.navAdmin}</span>
            </button>
          </div>
        </nav>

        <div className="border-t border-blue-900 p-4 space-y-3">
          <div className="text-xs">
            <p className="font-semibold text-white truncate">{currentAdmin.full_name}</p>
            <p className="text-blue-300 truncate">{currentAdmin.role}</p>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            className="w-full inline-flex items-center justify-center gap-2 rounded-lg border border-blue-800 bg-blue-900/60 px-3 py-2 text-xs font-semibold text-blue-100 hover:bg-blue-900 hover:text-white cursor-pointer"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>{t.signOut}</span>
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 lg:pl-64 flex flex-col min-h-screen">
        {/* Top Bar */}
        <header className="no-print sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-xs">
          <div className="flex items-center justify-between gap-3 sm:gap-6 px-4 sm:px-6 h-14">
            <div className="flex items-center gap-3 min-w-0">
              <div className="lg:hidden">
                <BrandLogo size="sm" />
              </div>
              <span className="font-display text-sm sm:text-base font-bold tracking-tight text-slate-900 truncate">
                {settings.business_name}
              </span>
            </div>

            <div className="hidden md:flex items-center gap-5 text-xs font-semibold text-slate-600">
              {primaryMenuItems.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`py-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    activeTab === item.id
                      ? 'text-blue-700 border-b-2 border-blue-700'
                      : 'hover:text-slate-900'
                  }`}
                >
                  {item.label}
                </button>
              ))}
              <button
                type="button"
                onClick={() => setActiveTab('admin')}
                className={`py-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  activeTab === 'admin'
                    ? 'text-blue-700 border-b-2 border-blue-700'
                    : 'hover:text-slate-900'
                }`}
              >
                {t.navAdmin}
              </button>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={toggleLang}
                className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap cursor-pointer"
                title="Switch Bangla / English"
              >
                {lang === 'bn' ? 'EN' : 'বাংলা'}
              </button>
              <PWAInstallButton compact lang={lang} />
              <button
                type="button"
                onClick={() => setActiveTab('sales')}
                className="rounded-lg bg-blue-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-800 whitespace-nowrap shrink-0 cursor-pointer"
              >
                {t.newSaleQuick}
              </button>
              <button
                type="button"
                onClick={handleLogout}
                className="lg:hidden rounded-lg border border-slate-300 p-2 text-slate-600 hover:bg-slate-100 cursor-pointer"
                aria-label={t.signOut}
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          </div>
        </header>

        {/* Viewport Content */}
        <main className="no-print flex-1 px-4 sm:px-6 lg:px-8 py-6 pb-24 lg:pb-8 max-w-[1360px] w-full mx-auto">
          {activeTab === 'dashboard' && (
            <DashboardView
              metrics={metrics}
              products={products}
              invoices={invoices}
              settings={settings}
              lang={lang}
              onNavigate={setActiveTab}
              onQuickRestock={(id, delta) =>
                handleAdjustStock(
                  id,
                  delta,
                  lang === 'bn' ? 'ড্যাশবোর্ড দ্রুত রিস্টক' : 'Dashboard Quick Restock'
                )
              }
              onViewInvoice={setSelectedInvoice}
            />
          )}

          {activeTab === 'inventory' && (
            <InventoryView
              products={products}
              settings={settings}
              lang={lang}
              onCreateProduct={handleCreateProduct}
              onUpdateProduct={handleUpdateProduct}
              onAdjustStock={handleAdjustStock}
              onDeleteProduct={handleDeleteProduct}
            />
          )}

          {activeTab === 'sales' && (
            <SalesView
              products={products}
              invoices={invoices}
              settings={settings}
              lang={lang}
              onCompleteSale={handleCompleteSale}
              onVoidInvoice={handleVoidInvoice}
              onViewInvoice={setSelectedInvoice}
            />
          )}

          {activeTab === 'admin' && (
            <AdminPanelView
              currentAdmin={currentAdmin}
              admins={admins}
              settings={settings}
              movements={movements}
              productCount={products.length}
              invoiceCount={invoices.length}
              lang={lang}
              onSaveSettings={handleSaveSettings}
              onRefreshAll={refreshData}
            />
          )}
        </main>
      </div>

      {/* Mobile Bottom Navigation Bar */}
      <nav
        aria-label="Mobile Navigation"
        className="no-print lg:hidden fixed bottom-0 inset-x-0 z-30 border-t border-slate-200 bg-white grid grid-cols-4 h-14"
      >
        {primaryMenuItems.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-semibold cursor-pointer ${
                active ? 'text-blue-700' : 'text-slate-500'
              }`}
            >
              <Icon className="h-4 w-4" />
              <span className="truncate max-w-full px-1">{item.label}</span>
            </button>
          );
        })}
        <button
          type="button"
          onClick={() => setActiveTab('admin')}
          className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-semibold cursor-pointer ${
            activeTab === 'admin' ? 'text-emerald-700' : 'text-slate-500'
          }`}
        >
          <ShieldCheck className="h-4 w-4" />
          <span className="truncate max-w-full px-1">{t.navAdminShort}</span>
        </button>
      </nav>

      {/* Factual Offline Banner */}
      {!isOnline && (
        <div className="no-print fixed bottom-16 lg:bottom-4 left-4 z-40 inline-flex items-center gap-2 rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-semibold text-white shadow-md">
          <WifiOff className="h-3.5 w-3.5" />
          <span>{t.offlineBanner}</span>
        </div>
      )}

      {/* Unified Invoice Preview & Print Modal */}
      {selectedInvoice && (
        <InvoiceModal
          invoice={selectedInvoice}
          settings={settings}
          lang={lang}
          onClose={() => setSelectedInvoice(null)}
        />
      )}
    </div>
  );
}
