import React, {useState} from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Boxes,
  DollarSign,
  Plus,
  Receipt,
  ShoppingCart,
  TrendingUp,
} from 'lucide-react';
import type {AppLang} from '../i18n/translations';
import type {
  BusinessSettings,
  DashboardMetrics,
  Invoice,
  MainTab,
  Product,
} from '../types/models';
import {
  formatDateTime,
  formatMoney,
  formatPaymentMethod,
  formatStockStatusLabel,
  getStockStatus,
} from '../utils/format';

interface DashboardViewProps {
  metrics: DashboardMetrics;
  products: Product[];
  invoices: Invoice[];
  settings: BusinessSettings;
  lang: AppLang;
  onNavigate: (tab: MainTab) => void;
  onQuickRestock: (productId: number, delta: number) => Promise<void>;
  onViewInvoice: (invoice: Invoice) => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  metrics,
  products,
  invoices,
  settings,
  lang,
  onNavigate,
  onQuickRestock,
  onViewInvoice,
}) => {
  const bn = lang === 'bn';
  const sym = settings.currency_symbol;
  const [hoveredDay, setHoveredDay] = useState<string | null>(null);
  const [restockingId, setRestockingId] = useState<number | null>(null);

  const lowOrOutProducts = products
    .filter((p) => p.stock_qty <= p.low_stock_threshold)
    .sort((a, b) => a.stock_qty - b.stock_qty)
    .slice(0, 6);

  const recentInvoices = invoices.slice(0, 6);

  const maxDailyRevenue = Math.max(
    10,
    ...metrics.dailySeries.map((d) => Math.max(d.revenue, d.profit))
  );

  const profitMarginPct =
    metrics.totalRevenue > 0
      ? ((metrics.totalProfit / metrics.totalRevenue) * 100).toFixed(1)
      : '0.0';

  const handleRestockClick = async (productId: number) => {
    setRestockingId(productId);
    try {
      await onQuickRestock(productId, 10);
    } finally {
      setRestockingId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Hero Strip */}
      <div className="rounded-2xl border border-blue-900/20 bg-gradient-to-r from-blue-950 via-blue-900 to-sky-900 p-6 text-white shadow-sm">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div>
            <p className="text-xs font-semibold text-emerald-300">
              {bn
                ? 'অফলাইন অপারেশন ড্যাশবোর্ড · লোকাল SQLite 3 (বাংলাদেশ)'
                : 'Offline Operations Overview · Local SQLite 3'}
            </p>
            <h2 className="mt-1 text-2xl font-bold tracking-tight text-white text-balance">
              {settings.business_name}
            </h2>
            <p className="mt-1 text-sm text-blue-100 tabular-nums">
              {bn
                ? `মোট ${metrics.totalProducts}টি পণ্য · ${metrics.totalStockUnits}টি স্টক ইউনিট · ${metrics.totalInvoices}টি ইনভয়েস`
                : `${metrics.totalProducts} SKUs tracked · ${metrics.totalStockUnits} units on hand · ${metrics.totalInvoices} completed invoices`}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate('sales')}
              className="inline-flex items-center gap-2 rounded-lg bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-slate-950 transition-colors hover:bg-emerald-400 whitespace-nowrap cursor-pointer"
            >
              <ShoppingCart className="h-4 w-4" />
              <span>{bn ? 'নতুন বিক্রয় / POS' : 'New Sale / POS'}</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('inventory')}
              className="inline-flex items-center gap-2 rounded-lg bg-white/10 border border-white/20 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-white/20 whitespace-nowrap cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              <span>{bn ? 'ইনভেন্টরি ব্যবস্থাপনা' : 'Manage Inventory'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* 4-Column KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-slate-500">
              {bn ? 'মোট বিক্রয় আয়' : 'Total Revenue'}
            </span>
            <span className="rounded-lg bg-blue-50 p-2 text-blue-700">
              <DollarSign className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-3 font-mono text-2xl font-bold text-slate-900 tabular-nums">
            {formatMoney(metrics.totalRevenue, sym)}
          </p>
          <p className="mt-1.5 text-xs text-slate-500 tabular-nums">
            {bn ? 'আজ:' : 'Today:'}{' '}
            <strong className="text-slate-800">{formatMoney(metrics.todayRevenue, sym)}</strong> ·{' '}
            {bn ? 'চলতি মাস:' : 'Month:'}{' '}
            <strong className="text-slate-800">{formatMoney(metrics.monthRevenue, sym)}</strong>
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-slate-500">
              {bn ? 'আনুমানিক মোট লাভ' : 'Estimated Gross Profit'}
            </span>
            <span className="rounded-lg bg-emerald-50 p-2 text-emerald-700">
              <TrendingUp className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-3 font-mono text-2xl font-bold text-emerald-700 tabular-nums">
            {formatMoney(metrics.totalProfit, sym)}
          </p>
          <p className="mt-1.5 text-xs text-slate-500 tabular-nums">
            {bn ? 'গড় লাভের হার:' : 'Average margin:'}{' '}
            <strong className="text-slate-800">{profitMarginPct}%</strong>
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-slate-500">
              {bn ? 'মজুদ পণ্যের বিক্রয় মূল্য' : 'Inventory Valuation'}
            </span>
            <span className="rounded-lg bg-sky-50 p-2 text-sky-700">
              <Boxes className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-3 font-mono text-2xl font-bold text-slate-900 tabular-nums">
            {formatMoney(metrics.inventoryRetailValue, sym)}
          </p>
          <p className="mt-1.5 text-xs text-slate-500 tabular-nums">
            {bn ? 'ক্রয় মূল্য:' : 'Cost basis:'}{' '}
            <strong className="text-slate-800">{formatMoney(metrics.inventoryCostValue, sym)}</strong>{' '}
            · {metrics.totalStockUnits} {bn ? 'পিস' : 'units'}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-slate-500">
              {bn ? 'স্টক ও ইনভয়েস অবস্থা' : 'Stock & Invoice Health'}
            </span>
            <span
              className={`rounded-lg p-2 ${
                metrics.lowStockCount + metrics.outOfStockCount > 0
                  ? 'bg-amber-50 text-amber-700'
                  : 'bg-emerald-50 text-emerald-700'
              }`}
            >
              <AlertTriangle className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-3 font-mono text-2xl font-bold text-slate-900 tabular-nums">
            {metrics.totalInvoices}{' '}
            <span className="text-sm font-sans font-medium text-slate-500">
              {bn ? 'টি ইনভয়েস' : 'Invoices'}
            </span>
          </p>
          <p className="mt-1.5 text-xs text-slate-500 tabular-nums">
            <span className="text-amber-700 font-semibold">
              {metrics.lowStockCount} {bn ? 'টি কম স্টক' : 'Low Stock'}
            </span>{' '}
            ·{' '}
            <span className="text-red-600 font-semibold">
              {metrics.outOfStockCount} {bn ? 'টি স্টক শেষ' : 'Out of Stock'}
            </span>
          </p>
        </div>
      </div>

      {/* Middle Section: 7-Day Revenue Chart + Top Selling Products */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <div className="xl:col-span-7 rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-bold text-slate-900">
                {bn ? 'গত ৭ দিনের আয় ও লাভের গ্রাফ' : '7-Day Revenue & Profit Trend'}
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                {bn
                  ? 'লোকাল SQLite ইনভয়েস থেকে সরাসরি হিসাবকৃত'
                  : 'Computed live from local SQLite paid invoices'}
              </p>
            </div>
            <div className="flex items-center gap-4 text-xs font-medium text-slate-600">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-xs bg-blue-600" />
                {bn ? 'মোট বিক্রি' : 'Revenue'}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-xs bg-emerald-500" />
                {bn ? 'লাভ' : 'Profit'}
              </span>
            </div>
          </div>

          <div className="mt-6 grid grid-cols-7 gap-2 sm:gap-4 items-end h-52 border-b border-slate-200 pb-3">
            {metrics.dailySeries.map((day) => {
              const revHeight = Math.max(4, Math.round((day.revenue / maxDailyRevenue) * 100));
              const profHeight = Math.max(
                day.profit > 0 ? 4 : 0,
                Math.round((Math.max(0, day.profit) / maxDailyRevenue) * 100)
              );
              const isHovered = hoveredDay === day.date;
              return (
                <div
                  key={day.date}
                  onMouseEnter={() => setHoveredDay(day.date)}
                  onMouseLeave={() => setHoveredDay(null)}
                  className="relative flex flex-col items-center justify-end h-full group"
                >
                  {isHovered && (
                    <div className="absolute -top-2 z-10 -translate-y-full rounded-lg bg-slate-900 px-2.5 py-1.5 text-[11px] text-white shadow-md whitespace-nowrap pointer-events-none">
                      <div className="font-semibold">{day.date}</div>
                      <div className="font-mono tabular-nums">
                        {bn ? 'বিক্রি:' : 'Rev:'} {formatMoney(day.revenue, sym)}
                      </div>
                      <div className="font-mono tabular-nums text-emerald-300">
                        {bn ? 'লাভ:' : 'Prof:'} {formatMoney(day.profit, sym)}
                      </div>
                    </div>
                  )}
                  <div className="w-full flex items-end justify-center gap-1 h-40">
                    <div
                      style={{height: `${day.revenue > 0 ? revHeight : 3}%`}}
                      className={`w-3 sm:w-4 rounded-t-sm transition-all ${
                        day.revenue > 0 ? 'bg-blue-600 group-hover:bg-blue-700' : 'bg-slate-200'
                      }`}
                    />
                    <div
                      style={{height: `${day.profit > 0 ? profHeight : 2}%`}}
                      className={`w-3 sm:w-4 rounded-t-sm transition-all ${
                        day.profit > 0 ? 'bg-emerald-500 group-hover:bg-emerald-600' : 'bg-slate-100'
                      }`}
                    />
                  </div>
                  <span className="mt-2 text-xs font-medium text-slate-600">{day.label}</span>
                  <span className="text-[11px] font-mono text-slate-400 tabular-nums">
                    {day.invoices} {bn ? 'বিল' : 'inv'}
                  </span>
                </div>
              );
            })}
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
            <span>
              {bn
                ? `সক্রিয় ক্যাটাগরি: ${metrics.categoryBreakdown.length}টি`
                : `Stock Categories Active: ${metrics.categoryBreakdown.length}`}
            </span>
            <button
              type="button"
              onClick={() => onNavigate('sales')}
              className="inline-flex items-center gap-1 font-semibold text-blue-700 hover:text-blue-800 cursor-pointer"
            >
              <span>{bn ? 'সব বিক্রয় ও ইনভয়েস দেখুন' : 'Open Sales & Invoice History'}</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* Top Selling Products */}
        <div className="xl:col-span-5 rounded-xl border border-slate-200 bg-white p-5 sm:p-6 flex flex-col">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-bold text-slate-900">
                {bn ? 'সর্বোচ্চ বিক্রিত পণ্য' : 'Top Selling Products'}
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                {bn ? 'বিক্রয় সংখ্যা অনুযায়ী তালিকা' : 'Ranked by units sold'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('inventory')}
              className="text-xs font-semibold text-blue-700 hover:underline whitespace-nowrap cursor-pointer"
            >
              {bn ? 'সব পণ্য দেখুন' : 'View All SKUs'}
            </button>
          </div>

          {metrics.topProducts.length === 0 ? (
            <div className="my-auto py-10 text-center text-sm text-slate-500">
              {bn
                ? 'এখনো কোনো বিক্রি সম্পন্ন হয়নি। প্রথম ইনভয়েস তৈরি করতে বিক্রয় মেনুতে যান।'
                : 'No completed sales recorded yet. Create an invoice in Sales.'}
            </div>
          ) : (
            <div className="mt-4 divide-y divide-slate-100">
              {metrics.topProducts.map((tp, idx) => (
                <div key={tp.product_id} className="py-3 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-bold text-slate-400 tabular-nums">
                        0{idx + 1}
                      </span>
                      <p className="truncate text-sm font-semibold text-slate-900">
                        {tp.product_name}
                      </p>
                    </div>
                    <p className="mt-0.5 pl-6 font-mono text-xs text-slate-500">
                      {tp.sku} · {tp.units_sold} {bn ? 'টি বিক্রি' : 'units sold'}
                    </p>
                  </div>
                  <span className="font-mono text-sm font-bold text-slate-900 tabular-nums shrink-0">
                    {formatMoney(tp.revenue, sym)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Bottom Section: Low Stock Alerts & Recent Invoices */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* Low Stock Alerts */}
        <div className="xl:col-span-6 rounded-xl border border-slate-200 bg-white overflow-hidden">
          <div className="flex items-center justify-between gap-3 border-b border-slate-200 px-5 py-4">
            <div>
              <h3 className="text-base font-bold text-slate-900">
                {bn ? 'কম স্টক ও স্টক শেষ সতর্কতা' : 'Low & Out-of-Stock Alerts'}
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                {bn ? 'যে পণ্যগুলো দ্রুত রিস্টক করা প্রয়োজন' : 'Items at or below reorder threshold'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('inventory')}
              className="text-xs font-semibold text-blue-700 hover:underline whitespace-nowrap cursor-pointer"
            >
              {bn ? 'ইনভেন্টরি খুলুন' : 'Open Inventory'}
            </button>
          </div>

          {lowOrOutProducts.length === 0 ? (
            <div className="p-8 text-center text-sm text-emerald-700 bg-emerald-50/40">
              {bn
                ? 'সকল পণ্যের স্টক নির্ধারিত সীমার উপরে পর্যাপ্ত আছে।'
                : 'All products are sufficiently stocked above their reorder thresholds.'}
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {lowOrOutProducts.map((prod) => {
                const status = getStockStatus(prod);
                const statusLabel = formatStockStatusLabel(status, lang);
                return (
                  <div
                    key={prod.id}
                    className="px-5 py-3.5 flex items-center justify-between gap-4 hover:bg-slate-50/80"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-slate-900">{prod.name}</p>
                      <p className="mt-0.5 text-xs text-slate-500 tabular-nums">
                        <span className="font-mono">{prod.sku}</span> ·{' '}
                        <span
                          className={
                            status === 'Out of Stock'
                              ? 'font-semibold text-red-600'
                              : 'font-semibold text-amber-700'
                          }
                        >
                          {statusLabel} ({prod.stock_qty} {bn ? 'বাকি / ন্যূনতম' : 'left / min'}{' '}
                          {prod.low_stock_threshold})
                        </span>
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={restockingId === prod.id}
                      onClick={() => handleRestockClick(prod.id)}
                      className="rounded-lg border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-700 hover:bg-blue-100 whitespace-nowrap shrink-0 disabled:opacity-50 cursor-pointer"
                    >
                      {restockingId === prod.id
                        ? bn
                          ? 'আপডেট হচ্ছে...'
                          : 'Updating...'
                        : bn
                        ? '+১০ রিস্টক'
                        : '+10 Restock'}
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Recent Invoices */}
        <div className="xl:col-span-6 rounded-xl border border-slate-200 bg-white overflow-hidden">
          <div className="flex items-center justify-between gap-3 border-b border-slate-200 px-5 py-4">
            <div>
              <h3 className="text-base font-bold text-slate-900">
                {bn ? 'সাম্প্রতিক বিক্রয় ইনভয়েস' : 'Recent Sales Invoices'}
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                {bn
                  ? 'প্রিন্ট বা রসিদ দেখতে যেকোনো ইনভয়েসে ক্লিক করুন'
                  : 'Click any invoice to preview, print, or save receipt'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('sales')}
              className="text-xs font-semibold text-blue-700 hover:underline whitespace-nowrap cursor-pointer"
            >
              {bn ? 'সব ইনভয়েস' : 'All Invoices'}
            </button>
          </div>

          {recentInvoices.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">
              {bn
                ? 'এখনো কোনো ইনভয়েস তৈরি হয়নি। নতুন বিক্রয় শুরু করতে POS বাটনে ক্লিক করুন।'
                : 'No invoices created yet.'}
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {recentInvoices.map((inv) => (
                <button
                  key={inv.id}
                  type="button"
                  onClick={() => onViewInvoice(inv)}
                  className="w-full text-left px-5 py-3.5 flex items-center justify-between gap-4 hover:bg-slate-50 transition-colors cursor-pointer"
                >
                  <div className="min-w-0 flex items-center gap-3">
                    <Receipt className="h-4 w-4 text-slate-400 shrink-0" />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-slate-900">
                        <span className="font-mono text-blue-700">{inv.invoice_number}</span> ·{' '}
                        {inv.customer_name}
                      </p>
                      <p className="mt-0.5 text-xs text-slate-500 tabular-nums">
                        {formatDateTime(inv.created_at, lang)} ·{' '}
                        {formatPaymentMethod(inv.payment_method, lang)} ·{' '}
                        <span
                          className={
                            inv.status === 'Paid'
                              ? 'text-emerald-700 font-semibold'
                              : 'text-red-600 font-semibold'
                          }
                        >
                          {inv.status === 'Paid'
                            ? bn
                              ? 'পরিশোধিত'
                              : 'Paid'
                            : bn
                            ? 'বাতিল'
                            : 'Voided'}
                        </span>
                      </p>
                    </div>
                  </div>
                  <span className="font-mono text-sm font-bold text-slate-900 tabular-nums shrink-0">
                    {formatMoney(inv.total_amount, sym)}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
