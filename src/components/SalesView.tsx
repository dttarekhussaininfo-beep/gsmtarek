import React, {useMemo, useState} from 'react';
import {
  CheckCircle2,
  History,
  Minus,
  Plus,
  Printer,
  RotateCcw,
  Search,
  ShoppingCart,
  Trash2,
} from 'lucide-react';
import type {AppLang} from '../i18n/translations';
import type {BusinessSettings, CartItem, Invoice, Product} from '../types/models';
import {
  PAYMENT_METHODS,
  PRODUCT_CATEGORIES,
  formatCategory,
  formatDateTime,
  formatMoney,
  formatPaymentMethod,
} from '../utils/format';

interface SalesViewProps {
  products: Product[];
  invoices: Invoice[];
  settings: BusinessSettings;
  lang: AppLang;
  onCompleteSale: (params: {
    items: CartItem[];
    customer_name: string;
    customer_phone: string;
    payment_method: string;
    discount_percent: number;
    tax_percent: number;
    amount_paid: number;
    notes: string;
  }) => Promise<Invoice>;
  onVoidInvoice: (invoiceId: number) => Promise<void>;
  onViewInvoice: (invoice: Invoice) => void;
}

export const SalesView: React.FC<SalesViewProps> = ({
  products,
  invoices,
  settings,
  lang,
  onCompleteSale,
  onVoidInvoice,
  onViewInvoice,
}) => {
  const bn = lang === 'bn';
  const sym = settings.currency_symbol;
  const [subTab, setSubTab] = useState<'pos' | 'history'>('pos');
  const [catalogSearch, setCatalogSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('All');

  const [cart, setCart] = useState<CartItem[]>([]);
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<string>(PAYMENT_METHODS[0]);
  const [discountPct, setDiscountPct] = useState(0);
  const [taxPct, setTaxPct] = useState(settings.default_tax_rate);
  const [amountPaidInput, setAmountPaidInput] = useState<string>('');
  const [saleNotes, setSaleNotes] = useState('');
  const [checkoutError, setCheckoutError] = useState<string | null>(null);
  const [processing, setProcessing] = useState(false);

  const [historySearch, setHistorySearch] = useState('');
  const [historyStatus, setHistoryStatus] = useState<'All' | 'Paid' | 'Voided'>('All');
  const [voidingInvoice, setVoidingInvoice] = useState<Invoice | null>(null);

  const filteredCatalog = useMemo(() => {
    const q = catalogSearch.trim().toLowerCase();
    return products.filter((p) => {
      if (categoryFilter !== 'All' && p.category !== categoryFilter) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        p.brand_model.toLowerCase().includes(q)
      );
    });
  }, [products, catalogSearch, categoryFilter]);

  const filteredInvoices = useMemo(() => {
    const q = historySearch.trim().toLowerCase();
    return invoices.filter((inv) => {
      if (historyStatus !== 'All' && inv.status !== historyStatus) return false;
      if (!q) return true;
      return (
        inv.invoice_number.toLowerCase().includes(q) ||
        inv.customer_name.toLowerCase().includes(q) ||
        inv.customer_phone.toLowerCase().includes(q)
      );
    });
  }, [invoices, historySearch, historyStatus]);

  const addToCart = (product: Product) => {
    setCheckoutError(null);
    if (product.stock_qty <= 0) return;
    setCart((prev) => {
      const existing = prev.find((c) => c.product.id === product.id);
      if (existing) {
        if (existing.quantity >= product.stock_qty) {
          setCheckoutError(
            bn
              ? `"${product.name}"-এর সর্বোচ্চ স্টক (${product.stock_qty} পিস) কার্টে যোগ করা হয়েছে।`
              : `Maximum available stock (${product.stock_qty}) reached for "${product.name}".`
          );
          return prev;
        }
        return prev.map((c) =>
          c.product.id === product.id ? {...c, quantity: c.quantity + 1} : c
        );
      }
      return [...prev, {product, quantity: 1, unit_price: product.selling_price}];
    });
  };

  const updateCartQty = (productId: number, nextQty: number) => {
    setCheckoutError(null);
    if (nextQty <= 0) {
      setCart((prev) => prev.filter((c) => c.product.id !== productId));
      return;
    }
    setCart((prev) =>
      prev.map((c) => {
        if (c.product.id !== productId) return c;
        const capped = Math.min(nextQty, c.product.stock_qty);
        return {...c, quantity: capped};
      })
    );
  };

  const updateCartPrice = (productId: number, price: number) => {
    setCart((prev) =>
      prev.map((c) =>
        c.product.id === productId ? {...c, unit_price: Math.max(0, price)} : c
      )
    );
  };

  const subtotal = useMemo(
    () => cart.reduce((sum, item) => sum + item.unit_price * item.quantity, 0),
    [cart]
  );
  const discountAmount = Number(
    ((subtotal * Math.min(100, Math.max(0, discountPct))) / 100).toFixed(2)
  );
  const taxable = Math.max(0, subtotal - discountAmount);
  const taxAmount = Number(((taxable * Math.max(0, taxPct)) / 100).toFixed(2));
  const grandTotal = Number((taxable + taxAmount).toFixed(2));
  const paidNum =
    amountPaidInput === '' ? grandTotal : Math.max(0, Number(amountPaidInput) || 0);
  const changeDue = Math.max(0, Number((paidNum - grandTotal).toFixed(2)));

  const handleCheckout = async (e: React.FormEvent) => {
    e.preventDefault();
    setCheckoutError(null);
    if (cart.length === 0) {
      setCheckoutError(
        bn ? 'কার্টে অন্তত একটি পণ্য যোগ করুন।' : 'Add at least one product to the invoice cart.'
      );
      return;
    }
    if (paidNum < grandTotal) {
      setCheckoutError(
        bn
          ? 'পরিশোধিত টাকা মোট বিলের চেয়ে কম হতে পারবে না।'
          : 'Amount paid cannot be less than the invoice total.'
      );
      return;
    }

    setProcessing(true);
    try {
      const created = await onCompleteSale({
        items: cart,
        customer_name: customerName.trim() || (bn ? 'নগদ ক্রেতা' : 'Walk-in Customer'),
        customer_phone: customerPhone.trim(),
        payment_method: paymentMethod,
        discount_percent: discountPct,
        tax_percent: taxPct,
        amount_paid: paidNum,
        notes: saleNotes,
      });

      setCart([]);
      setCustomerName('');
      setCustomerPhone('');
      setDiscountPct(0);
      setTaxPct(settings.default_tax_rate);
      setAmountPaidInput('');
      setSaleNotes('');
      onViewInvoice(created);
    } catch (err) {
      setCheckoutError(
        err instanceof Error ? err.message : bn ? 'বিক্রয় সম্পন্ন হয়নি।' : 'Checkout failed.'
      );
    } finally {
      setProcessing(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Header + Segmented POS / History Switch */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900">
            {bn ? 'পণ্য বিক্রয় ও ক্যাশ মেমো (POS)' : 'Product Sales & Invoicing'}
          </h2>
          <p className="text-sm text-slate-600">
            {bn
              ? 'দ্রুত বিল তৈরি করুন — সাথে সাথে SQLite স্টক সমন্বয় হবে এবং প্রিন্টযোগ্য ইনভয়েস তৈরি হবে।'
              : 'Process counter sales with automatic SQLite stock deduction and instant invoice printing.'}
          </p>
        </div>

        <div className="flex items-center gap-1 rounded-lg bg-slate-200/70 p-1 self-start sm:self-auto">
          <button
            type="button"
            onClick={() => setSubTab('pos')}
            className={`inline-flex items-center gap-2 rounded-md px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
              subTab === 'pos'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <ShoppingCart className="h-3.5 w-3.5" />
            <span>{bn ? 'নতুন বিক্রয় (POS)' : 'Point of Sale'}</span>
          </button>
          <button
            type="button"
            onClick={() => setSubTab('history')}
            className={`inline-flex items-center gap-2 rounded-md px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
              subTab === 'history'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <History className="h-3.5 w-3.5" />
            <span>
              {bn ? `বিক্রয় তালিকা (${invoices.length})` : `Invoice History (${invoices.length})`}
            </span>
          </button>
        </div>
      </div>

      {subTab === 'pos' ? (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          {/* Left: Product Selection Catalog */}
          <div className="xl:col-span-7 space-y-4">
            <div className="rounded-xl border border-slate-200 bg-white p-4 flex flex-col sm:flex-row gap-3">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={catalogSearch}
                  onChange={(e) => setCatalogSearch(e.target.value)}
                  placeholder={
                    bn
                      ? 'SKU বা পণ্যের নাম লিখে খুঁজুন...'
                      : 'Scan SKU or search spare parts & training kits...'
                  }
                  className="w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3.5 py-2 text-sm focus:border-blue-600 focus:outline-none"
                />
              </div>
              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 focus:border-blue-600 focus:outline-none"
              >
                <option value="All">{bn ? 'সকল ক্যাটাগরি' : 'All Categories'}</option>
                {PRODUCT_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {formatCategory(cat, lang)}
                  </option>
                ))}
              </select>
            </div>

            {filteredCatalog.length === 0 ? (
              <div className="rounded-xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
                {bn
                  ? 'কোনো পণ্য পাওয়া যায়নি। আগে ইনভেন্টরি থেকে পণ্য যোগ করুন।'
                  : 'No products match your search. Add items in Inventory first.'}
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {filteredCatalog.map((product) => {
                  const inCart = cart.find((c) => c.product.id === product.id);
                  const outOfStock = product.stock_qty <= 0;
                  return (
                    <button
                      key={product.id}
                      type="button"
                      disabled={outOfStock}
                      onClick={() => addToCart(product)}
                      className={`text-left rounded-xl border p-4 transition-colors ${
                        outOfStock
                          ? 'border-slate-200 bg-slate-50 opacity-60 cursor-not-allowed'
                          : inCart
                          ? 'border-blue-600 bg-blue-50/40 hover:bg-blue-50/70 cursor-pointer'
                          : 'border-slate-200 bg-white hover:border-blue-400 hover:bg-slate-50/70 cursor-pointer'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span className="font-mono text-xs font-semibold text-slate-500">
                          {product.sku}
                        </span>
                        <span
                          className={`text-xs font-semibold tabular-nums ${
                            outOfStock
                              ? 'text-red-600'
                              : product.stock_qty <= product.low_stock_threshold
                              ? 'text-amber-700'
                              : 'text-emerald-700'
                          }`}
                        >
                          {outOfStock
                            ? bn
                              ? 'স্টক শেষ'
                              : 'Out of stock'
                            : `${product.stock_qty} ${bn ? 'পিস আছে' : 'in stock'}`}
                        </span>
                      </div>
                      <h4 className="mt-1.5 text-sm font-bold text-slate-900 line-clamp-1">
                        {product.name}
                      </h4>
                      <p className="mt-0.5 text-xs text-slate-500 truncate">
                        {product.brand_model || formatCategory(product.category, lang)}
                      </p>
                      <div className="mt-3 flex items-center justify-between">
                        <span className="font-mono text-base font-bold text-blue-800 tabular-nums">
                          {formatMoney(product.selling_price, sym)}
                        </span>
                        <span className="text-xs font-semibold text-blue-700">
                          {inCart
                            ? bn
                              ? `কার্টে (${inCart.quantity})`
                              : `In Cart (${inCart.quantity})`
                            : bn
                            ? '+ যোগ করুন'
                            : '+ Add'}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Right: Active Invoice Cart & Checkout */}
          <form
            onSubmit={handleCheckout}
            className="xl:col-span-5 rounded-xl border border-slate-200 bg-white p-5 space-y-4 sticky top-4"
          >
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="text-base font-bold text-slate-900">
                {bn ? 'বর্তমান ইনভয়েস কার্ট' : 'Active Invoice Cart'}
              </h3>
              {cart.length > 0 && (
                <button
                  type="button"
                  onClick={() => setCart([])}
                  className="text-xs font-semibold text-red-600 hover:underline cursor-pointer"
                >
                  {bn ? 'কার্ট খালি করুন' : 'Clear Cart'}
                </button>
              )}
            </div>

            {checkoutError && (
              <div className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-800">
                {checkoutError}
              </div>
            )}

            {/* Cart Items */}
            {cart.length === 0 ? (
              <div className="rounded-lg border border-dashed border-slate-300 bg-slate-50 py-8 px-4 text-center text-xs text-slate-500">
                {bn
                  ? 'বাম পাশের তালিকা থেকে পণ্যে ক্লিক করে বিলে যুক্ত করুন।'
                  : 'Select products from the catalog on the left to build an invoice.'}
              </div>
            ) : (
              <div className="divide-y divide-slate-100 max-h-64 overflow-y-auto pr-1">
                {cart.map((item) => (
                  <div key={item.product.id} className="py-2.5 space-y-1.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-slate-900 truncate">
                          {item.product.name}
                        </p>
                        <p className="font-mono text-[11px] text-slate-500">
                          {item.product.sku} · {bn ? 'সর্বোচ্চ' : 'Max'} {item.product.stock_qty}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => updateCartQty(item.product.id, 0)}
                        className="text-slate-400 hover:text-red-600 p-1 cursor-pointer"
                        aria-label="Remove item"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => updateCartQty(item.product.id, item.quantity - 1)}
                          className="h-7 w-7 inline-flex items-center justify-center rounded border border-slate-300 bg-white text-slate-700 hover:bg-slate-100 cursor-pointer"
                        >
                          <Minus className="h-3 w-3" />
                        </button>
                        <span className="w-8 text-center font-mono text-xs font-bold tabular-nums">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => updateCartQty(item.product.id, item.quantity + 1)}
                          disabled={item.quantity >= item.product.stock_qty}
                          className="h-7 w-7 inline-flex items-center justify-center rounded border border-slate-300 bg-white text-slate-700 hover:bg-slate-100 disabled:opacity-40 cursor-pointer"
                        >
                          <Plus className="h-3 w-3" />
                        </button>
                      </div>

                      <div className="flex items-center gap-2">
                        <label className="text-[11px] text-slate-500">
                          @{sym}
                          <input
                            type="number"
                            min="0"
                            step="0.01"
                            value={item.unit_price}
                            onChange={(e) =>
                              updateCartPrice(item.product.id, Number(e.target.value))
                            }
                            className="ml-1 w-20 rounded border border-slate-300 px-1.5 py-0.5 text-right font-mono text-xs tabular-nums focus:border-blue-600 focus:outline-none"
                          />
                        </label>
                        <span className="w-24 text-right font-mono text-xs font-bold text-slate-900 tabular-nums">
                          {formatMoney(item.unit_price * item.quantity, sym)}
                        </span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Customer & Payment Fields */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 border-t border-slate-200 pt-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {bn ? 'ক্রেতার নাম' : 'Customer Name'}
                </label>
                <input
                  type="text"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder={bn ? 'নগদ ক্রেতা' : 'Walk-in Customer'}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs focus:border-blue-600 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {bn ? 'মোবাইল নম্বর' : 'Customer Phone'}
                </label>
                <input
                  type="text"
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  placeholder="017XX-XXXXXX"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs focus:border-blue-600 focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {bn ? 'পেমেন্ট মাধ্যম' : 'Payment'}
                </label>
                <select
                  value={paymentMethod}
                  onChange={(e) => setPaymentMethod(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-xs focus:border-blue-600 focus:outline-none"
                >
                  {PAYMENT_METHODS.map((pm) => (
                    <option key={pm} value={pm}>
                      {formatPaymentMethod(pm, lang)}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {bn ? 'ছাড় (%)' : 'Discount %'}
                </label>
                <input
                  type="number"
                  min="0"
                  max="100"
                  step="0.5"
                  value={discountPct}
                  onChange={(e) => setDiscountPct(Number(e.target.value))}
                  className="w-full rounded-lg border border-slate-300 px-2.5 py-2 font-mono text-xs tabular-nums focus:border-blue-600 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {bn ? 'ভ্যাট (%)' : 'Tax %'}
                </label>
                <input
                  type="number"
                  min="0"
                  max="50"
                  step="0.5"
                  value={taxPct}
                  onChange={(e) => setTaxPct(Number(e.target.value))}
                  className="w-full rounded-lg border border-slate-300 px-2.5 py-2 font-mono text-xs tabular-nums focus:border-blue-600 focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {bn ? `জমা টাকা (${sym})` : `Amount Paid (${sym})`}
                </label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={amountPaidInput}
                  onChange={(e) => setAmountPaidInput(e.target.value)}
                  placeholder={grandTotal.toFixed(2)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs tabular-nums focus:border-blue-600 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {bn ? 'নোট / IMEI' : 'Notes'}
                </label>
                <input
                  type="text"
                  value={saleNotes}
                  onChange={(e) => setSaleNotes(e.target.value)}
                  placeholder={bn ? 'IMEI বা সার্ভিস রেফারেন্স' : 'IMEI / repair ref'}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs focus:border-blue-600 focus:outline-none"
                />
              </div>
            </div>

            {/* Summary Box */}
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 space-y-1.5 text-xs">
              <div className="flex justify-between text-slate-600">
                <span>{bn ? 'উপমোট' : 'Subtotal'}</span>
                <span className="font-mono tabular-nums">{formatMoney(subtotal, sym)}</span>
              </div>
              {discountAmount > 0 && (
                <div className="flex justify-between text-emerald-700">
                  <span>
                    {bn ? 'ছাড়' : 'Discount'} ({discountPct}%)
                  </span>
                  <span className="font-mono tabular-nums">
                    -{formatMoney(discountAmount, sym)}
                  </span>
                </div>
              )}
              {taxAmount > 0 && (
                <div className="flex justify-between text-slate-600">
                  <span>
                    {bn ? 'ভ্যাট/ট্যাক্স' : 'Tax'} ({taxPct}%)
                  </span>
                  <span className="font-mono tabular-nums">{formatMoney(taxAmount, sym)}</span>
                </div>
              )}
              <div className="flex justify-between border-t border-slate-200 pt-2 text-base font-bold text-slate-900">
                <span>{bn ? 'সর্বমোট বিল' : 'Grand Total'}</span>
                <span className="font-mono text-blue-800 tabular-nums">
                  {formatMoney(grandTotal, sym)}
                </span>
              </div>
              <div className="flex justify-between text-slate-500">
                <span>{bn ? 'ফেরত টাকা' : 'Change Due'}</span>
                <span className="font-mono tabular-nums">{formatMoney(changeDue, sym)}</span>
              </div>
            </div>

            <button
              type="submit"
              disabled={processing || cart.length === 0}
              className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-emerald-600 px-4 py-3 text-sm font-semibold text-white transition-colors hover:bg-emerald-700 disabled:opacity-50 cursor-pointer"
            >
              <CheckCircle2 className="h-4 w-4" />
              <span>
                {processing
                  ? bn
                    ? 'ইনভয়েস সংরক্ষণ হচ্ছে...'
                    : 'Saving Invoice...'
                  : bn
                  ? 'বিক্রয় সম্পন্ন করুন ও ইনভয়েস দেখুন'
                  : 'Complete Sale & Generate Invoice'}
              </span>
            </button>
          </form>
        </div>
      ) : (
        /* Invoice History View */
        <div className="space-y-4">
          <div className="rounded-xl border border-slate-200 bg-white p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="relative flex-1 max-w-md">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={historySearch}
                onChange={(e) => setHistorySearch(e.target.value)}
                placeholder={
                  bn
                    ? 'ইনভয়েস নম্বর, ক্রেতার নাম বা মোবাইল খুঁজুন...'
                    : 'Search invoice number, customer name, or phone...'
                }
                className="w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3.5 py-2 text-sm focus:border-blue-600 focus:outline-none"
              />
            </div>

            <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1 self-start sm:self-auto">
              {(['All', 'Paid', 'Voided'] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setHistoryStatus(st)}
                  className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                    historyStatus === st
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {st === 'All'
                    ? bn
                      ? 'সব'
                      : 'All'
                    : st === 'Paid'
                    ? bn
                      ? 'পরিশোধিত'
                      : 'Paid'
                    : bn
                    ? 'বাতিল'
                    : 'Voided'}
                </button>
              ))}
            </div>
          </div>

          {filteredInvoices.length === 0 ? (
            <div className="rounded-xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
              {bn ? 'কোনো ইনভয়েস পাওয়া যায়নি।' : 'No matching invoices found.'}
            </div>
          ) : (
            <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                      <th className="py-3 px-4">{bn ? 'ইনভয়েস #' : 'Invoice #'}</th>
                      <th className="py-3 px-4">{bn ? 'তারিখ ও সময়' : 'Date & Time'}</th>
                      <th className="py-3 px-4">{bn ? 'ক্রেতা' : 'Customer'}</th>
                      <th className="py-3 px-4">{bn ? 'পেমেন্ট' : 'Payment'}</th>
                      <th className="py-3 px-4 text-right">{bn ? 'আইটেম' : 'Items'}</th>
                      <th className="py-3 px-4 text-right">{bn ? 'মোট বিল' : 'Total'}</th>
                      <th className="py-3 px-4">{bn ? 'অবস্থা' : 'Status'}</th>
                      <th className="py-3 px-4 text-right">{bn ? 'অ্যাকশন' : 'Actions'}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredInvoices.map((inv) => {
                      const itemCount = (inv.items || []).reduce((s, it) => s + it.quantity, 0);
                      return (
                        <tr key={inv.id} className="hover:bg-slate-50/80">
                          <td className="py-3 px-4 font-mono font-bold text-blue-700 whitespace-nowrap">
                            {inv.invoice_number}
                          </td>
                          <td className="py-3 px-4 text-xs text-slate-600 tabular-nums whitespace-nowrap">
                            {formatDateTime(inv.created_at, lang)}
                          </td>
                          <td className="py-3 px-4">
                            <div className="font-semibold text-slate-900">{inv.customer_name}</div>
                            {inv.customer_phone && (
                              <div className="text-xs text-slate-500 tabular-nums">
                                {inv.customer_phone}
                              </div>
                            )}
                          </td>
                          <td className="py-3 px-4 text-xs text-slate-600 whitespace-nowrap">
                            {formatPaymentMethod(inv.payment_method, lang)}
                          </td>
                          <td className="py-3 px-4 text-right font-mono tabular-nums">
                            {itemCount}
                          </td>
                          <td className="py-3 px-4 text-right font-mono font-bold text-slate-900 tabular-nums whitespace-nowrap">
                            {formatMoney(inv.total_amount, sym)}
                          </td>
                          <td className="py-3 px-4 whitespace-nowrap">
                            <span
                              className={`text-xs font-semibold ${
                                inv.status === 'Paid' ? 'text-emerald-700' : 'text-red-600'
                              }`}
                            >
                              {inv.status === 'Paid'
                                ? bn
                                  ? 'পরিশোধিত'
                                  : 'Paid'
                                : bn
                                ? 'বাতিল'
                                : 'Voided'}
                            </span>
                          </td>
                          <td className="py-3 px-4 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => onViewInvoice(inv)}
                                className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
                              >
                                <Printer className="h-3.5 w-3.5" />
                                <span>{bn ? 'ইনভয়েস' : 'Invoice'}</span>
                              </button>
                              {inv.status === 'Paid' && (
                                <button
                                  type="button"
                                  onClick={() => setVoidingInvoice(inv)}
                                  className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-2.5 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100 cursor-pointer"
                                >
                                  <RotateCcw className="h-3.5 w-3.5" />
                                  <span>{bn ? 'বাতিল' : 'Void'}</span>
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Void Confirmation Modal */}
      {voidingInvoice && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
            <h3 className="text-base font-bold text-slate-900">
              {bn ? 'ইনভয়েস বাতিল ও স্টক ফেরত নেবেন?' : 'Void Invoice & Restock Items?'}
            </h3>
            <p className="mt-2 text-sm text-slate-600">
              {bn ? (
                <>
                  <strong className="font-mono">{voidingInvoice.invoice_number}</strong> বাতিল করলে
                  বিক্রিত সব পণ্য স্বয়ংক্রিয়ভাবে SQLite স্টকে ফেরত যুক্ত হবে।
                </>
              ) : (
                <>
                  Voiding <strong className="font-mono">{voidingInvoice.invoice_number}</strong>{' '}
                  will mark it as Voided and return all billed quantities back to SQLite inventory.
                </>
              )}
            </p>
            <div className="mt-5 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setVoidingInvoice(null)}
                className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                {bn ? 'বন্ধ করুন' : 'Cancel'}
              </button>
              <button
                type="button"
                onClick={async () => {
                  await onVoidInvoice(voidingInvoice.id);
                  setVoidingInvoice(null);
                }}
                className="rounded-lg bg-red-600 px-4 py-2 text-xs font-semibold text-white hover:bg-red-700 cursor-pointer"
              >
                {bn ? 'বাতিল ও রিস্টক করুন' : 'Void & Restock'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
