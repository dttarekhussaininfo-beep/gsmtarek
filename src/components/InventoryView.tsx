import React, {useMemo, useState} from 'react';
import {
  Download,
  Edit3,
  Minus,
  Package,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import type {AppLang} from '../i18n/translations';
import type {BusinessSettings, Product, ProductInput} from '../types/models';
import {
  PRODUCT_CATEGORIES,
  downloadBlob,
  formatCategory,
  formatMoney,
  formatStockStatusLabel,
  getStockStatus,
} from '../utils/format';

interface InventoryViewProps {
  products: Product[];
  settings: BusinessSettings;
  lang: AppLang;
  onCreateProduct: (input: ProductInput) => Promise<void>;
  onUpdateProduct: (id: number, input: ProductInput) => Promise<void>;
  onAdjustStock: (id: number, delta: number, reason: string) => Promise<void>;
  onDeleteProduct: (id: number) => Promise<void>;
}

const EMPTY_FORM: ProductInput = {
  sku: '',
  name: '',
  category: PRODUCT_CATEGORIES[0],
  brand_model: '',
  cost_price: 0,
  selling_price: 0,
  stock_qty: 0,
  low_stock_threshold: 5,
  supplier: '',
  notes: '',
};

export const InventoryView: React.FC<InventoryViewProps> = ({
  products,
  settings,
  lang,
  onCreateProduct,
  onUpdateProduct,
  onAdjustStock,
  onDeleteProduct,
}) => {
  const bn = lang === 'bn';
  const sym = settings.currency_symbol;
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('All');
  const [statusFilter, setStatusFilter] = useState<
    'All' | 'In Stock' | 'Low Stock' | 'Out of Stock'
  >('All');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [form, setForm] = useState<ProductInput>(EMPTY_FORM);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [deletingProduct, setDeletingProduct] = useState<Product | null>(null);

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      if (categoryFilter !== 'All' && p.category !== categoryFilter) return false;
      const status = getStockStatus(p);
      if (statusFilter !== 'All' && status !== statusFilter) return false;
      if (!q) return true;
      return (
        p.sku.toLowerCase().includes(q) ||
        p.name.toLowerCase().includes(q) ||
        p.brand_model.toLowerCase().includes(q) ||
        p.supplier.toLowerCase().includes(q)
      );
    });
  }, [products, search, categoryFilter, statusFilter]);

  const summary = useMemo(() => {
    let units = 0;
    let costValue = 0;
    let retailValue = 0;
    for (const p of filteredProducts) {
      units += p.stock_qty;
      costValue += p.cost_price * p.stock_qty;
      retailValue += p.selling_price * p.stock_qty;
    }
    return {units, costValue, retailValue};
  }, [filteredProducts]);

  const openAddModal = () => {
    setEditingProduct(null);
    setForm({
      ...EMPTY_FORM,
      sku: `TM-${Math.floor(1000 + Math.random() * 9000)}`,
    });
    setFormError(null);
    setModalOpen(true);
  };

  const openEditModal = (product: Product) => {
    setEditingProduct(product);
    setForm({
      sku: product.sku,
      name: product.name,
      category: product.category,
      brand_model: product.brand_model,
      cost_price: product.cost_price,
      selling_price: product.selling_price,
      stock_qty: product.stock_qty,
      low_stock_threshold: product.low_stock_threshold,
      supplier: product.supplier,
      notes: product.notes,
    });
    setFormError(null);
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setSaving(true);
    try {
      if (editingProduct) {
        await onUpdateProduct(editingProduct.id, form);
      } else {
        await onCreateProduct(form);
      }
      setModalOpen(false);
    } catch (err) {
      setFormError(
        err instanceof Error
          ? err.message
          : bn
          ? 'পণ্য সংরক্ষণ করা যায়নি।'
          : 'Failed to save product.'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleExportCsv = () => {
    const header = [
      'SKU',
      'Name',
      'Category',
      'Brand/Model',
      'Cost Price',
      'Selling Price',
      'Stock Qty',
      'Low Threshold',
      'Supplier',
      'Status',
    ];
    const escape = (val: string | number) => `"${String(val).replace(/"/g, '""')}"`;
    const rows = filteredProducts.map((p) =>
      [
        p.sku,
        p.name,
        p.category,
        p.brand_model,
        p.cost_price.toFixed(2),
        p.selling_price.toFixed(2),
        p.stock_qty,
        p.low_stock_threshold,
        p.supplier,
        getStockStatus(p),
      ]
        .map(escape)
        .join(',')
    );
    const csv = '\uFEFF' + [header.join(','), ...rows].join('\n');
    downloadBlob(
      new Blob([csv], {type: 'text/csv;charset=utf-8'}),
      `trust_mobile_inventory_${new Date().toISOString().slice(0, 10)}.csv`
    );
  };

  const unitMargin = form.selling_price - form.cost_price;
  const marginPct =
    form.selling_price > 0 ? ((unitMargin / form.selling_price) * 100).toFixed(1) : '0.0';

  const statusTabs: Array<{id: 'All' | 'In Stock' | 'Low Stock' | 'Out of Stock'; label: string}> =
    [
      {id: 'All', label: bn ? 'সবগুলো' : 'All'},
      {id: 'In Stock', label: bn ? 'স্টকে আছে' : 'In Stock'},
      {id: 'Low Stock', label: bn ? 'কম স্টক' : 'Low Stock'},
      {id: 'Out of Stock', label: bn ? 'স্টক শেষ' : 'Out of Stock'},
    ];

  return (
    <div className="space-y-5">
      {/* Header & Primary Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900">
            {bn ? 'ইনভেন্টরি ও স্টক ব্যবস্থাপনা' : 'Inventory Management'}
          </h2>
          <p className="text-sm text-slate-600">
            {bn
              ? 'সার্ভিসিং পার্টস, টুলস, ট্রেনিং কিট, দাম ও লোকাল SQLite স্টক নিয়ন্ত্রণ করুন।'
              : 'Manage spare parts, repair tools, training kits, pricing, and live SQLite stock levels.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" />
            <span>{bn ? 'CSV ডাউনলোড' : 'Export CSV'}</span>
          </button>
          <button
            type="button"
            onClick={openAddModal}
            className="inline-flex items-center gap-2 rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 whitespace-nowrap cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            <span>{bn ? 'নতুন পণ্য যোগ করুন' : 'Add Product'}</span>
          </button>
        </div>
      </div>

      {/* Filters & Summary Bar */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={
                bn
                  ? 'কোড/SKU, পণ্যের নাম, মডেল বা সাপ্লায়ার খুঁজুন...'
                  : 'Search SKU, item name, device model, supplier...'
              }
              className="w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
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

            <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
              {statusTabs.map((st) => (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => setStatusFilter(st.id)}
                  className={`rounded-md px-2.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                    statusFilter === st.id
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {st.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-slate-100 pt-3 text-xs text-slate-600 tabular-nums">
          <span>
            {bn ? 'মোট পণ্য:' : 'Showing'}{' '}
            <strong className="text-slate-900">{filteredProducts.length}</strong>{' '}
            {bn ? 'টি' : 'SKUs'}
          </span>
          <span aria-hidden="true">·</span>
          <span>
            {bn ? 'মোট স্টক:' : 'Total Units:'}{' '}
            <strong className="text-slate-900">{summary.units}</strong>
          </span>
          <span aria-hidden="true">·</span>
          <span>
            {bn ? 'ক্রয় মূল্য:' : 'Cost Value:'}{' '}
            <strong className="text-slate-900">{formatMoney(summary.costValue, sym)}</strong>
          </span>
          <span aria-hidden="true">·</span>
          <span>
            {bn ? 'বিক্রয় মূল্য:' : 'Retail Value:'}{' '}
            <strong className="text-blue-700">{formatMoney(summary.retailValue, sym)}</strong>
          </span>
        </div>
      </div>

      {/* Product Table */}
      {filteredProducts.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-12 text-center">
          <Package className="mx-auto h-10 w-10 text-slate-300" />
          <h3 className="mt-3 text-base font-bold text-slate-900">
            {bn ? 'কোনো পণ্য পাওয়া যায়নি' : 'No matching inventory items'}
          </h3>
          <p className="mt-1 text-sm text-slate-500">
            {products.length === 0
              ? bn
                ? 'আপনার ইনভেন্টরি খালি। প্রথম পার্টস, টুলস বা ট্রেনিং কিট যোগ করুন।'
                : 'Your inventory is empty. Add your first spare part, repair tool, or training kit.'
              : bn
              ? 'অনুসন্ধান বা ফিল্টার পরিবর্তন করে আবার চেষ্টা করুন।'
              : 'Try adjusting your search query, category, or stock status filter.'}
          </p>
          {products.length === 0 && (
            <button
              type="button"
              onClick={openAddModal}
              className="mt-4 inline-flex items-center gap-2 rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              <span>{bn ? 'প্রথম পণ্য যোগ করুন' : 'Add First Product'}</span>
            </button>
          )}
        </div>
      ) : (
        <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4">{bn ? 'SKU ও পণ্যের নাম' : 'SKU & Item'}</th>
                  <th className="py-3 px-4">{bn ? 'ক্যাটাগরি' : 'Category'}</th>
                  <th className="py-3 px-4 text-right">{bn ? 'ক্রয় মূল্য' : 'Cost'}</th>
                  <th className="py-3 px-4 text-right">{bn ? 'বিক্রয় মূল্য' : 'Sell Price'}</th>
                  <th className="py-3 px-4 text-right">{bn ? 'লাভ/পিস' : 'Margin'}</th>
                  <th className="py-3 px-4 text-center">{bn ? 'স্টক পরিমাণ' : 'Stock Qty'}</th>
                  <th className="py-3 px-4">{bn ? 'অবস্থা' : 'Status'}</th>
                  <th className="py-3 px-4 text-right">{bn ? 'অ্যাকশন' : 'Actions'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredProducts.map((product) => {
                  const status = getStockStatus(product);
                  const statusLabel = formatStockStatusLabel(status, lang);
                  const margin = product.selling_price - product.cost_price;
                  return (
                    <tr key={product.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-3 px-4 min-w-[220px]">
                        <div className="font-semibold text-slate-900">{product.name}</div>
                        <div className="mt-0.5 text-xs text-slate-500">
                          <span className="font-mono text-slate-600">{product.sku}</span>
                          {product.brand_model ? ` · ${product.brand_model}` : ''}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-600 whitespace-nowrap">
                        {formatCategory(product.category, lang)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-slate-600 tabular-nums whitespace-nowrap">
                        {formatMoney(product.cost_price, sym)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                        {formatMoney(product.selling_price, sym)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-emerald-700 tabular-nums whitespace-nowrap">
                        +{formatMoney(margin, sym)}
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex items-center justify-center gap-1">
                          <button
                            type="button"
                            onClick={() =>
                              onAdjustStock(
                                product.id,
                                -1,
                                bn ? 'স্টক কমানো হয়েছে' : 'Quick Decrement'
                              )
                            }
                            disabled={product.stock_qty <= 0}
                            className="h-7 w-7 inline-flex items-center justify-center rounded-md border border-slate-200 bg-white text-slate-600 hover:bg-slate-100 disabled:opacity-40 cursor-pointer"
                            title={bn ? '১ পিস কমান' : 'Decrease stock by 1'}
                          >
                            <Minus className="h-3 w-3" />
                          </button>
                          <span className="w-10 text-center font-mono text-sm font-bold text-slate-900 tabular-nums">
                            {product.stock_qty}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              onAdjustStock(
                                product.id,
                                1,
                                bn ? 'দ্রুত রিস্টক' : 'Quick Restock'
                              )
                            }
                            className="h-7 w-7 inline-flex items-center justify-center rounded-md border border-slate-200 bg-white text-slate-600 hover:bg-slate-100 cursor-pointer"
                            title={bn ? '১ পিস বাড়ান' : 'Increase stock by 1'}
                          >
                            <Plus className="h-3 w-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              onAdjustStock(
                                product.id,
                                5,
                                bn ? '+৫ পিস রিস্টক' : 'Quick +5 Restock'
                              )
                            }
                            className="h-7 px-1.5 inline-flex items-center justify-center rounded-md border border-blue-200 bg-blue-50 text-[11px] font-semibold text-blue-700 hover:bg-blue-100 cursor-pointer"
                            title={bn ? '৫ পিস যোগ করুন' : 'Add 5 units'}
                          >
                            +5
                          </button>
                        </div>
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <span
                          className={`text-xs font-semibold ${
                            status === 'Out of Stock'
                              ? 'text-red-600'
                              : status === 'Low Stock'
                              ? 'text-amber-700'
                              : 'text-emerald-700'
                          }`}
                        >
                          {statusLabel}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openEditModal(product)}
                            className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 hover:text-blue-700 cursor-pointer"
                            title={bn ? 'এডিট করুন' : 'Edit product'}
                          >
                            <Edit3 className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeletingProduct(product)}
                            className="rounded-lg p-2 text-slate-500 hover:bg-red-50 hover:text-red-600 cursor-pointer"
                            title={bn ? 'মুছে ফেলুন' : 'Delete product'}
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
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

      {/* Add / Edit Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 overflow-y-auto">
          <div className="w-full max-w-xl rounded-2xl border border-slate-200 bg-white shadow-xl overflow-hidden my-auto">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
              <h3 className="text-base font-bold text-slate-900">
                {editingProduct
                  ? bn
                    ? 'পণ্যের তথ্য সংশোধন করুন'
                    : 'Edit Product Details'
                  : bn
                  ? 'নতুন পণ্য ইনভেন্টরিতে যোগ করুন'
                  : 'Add New Inventory Item'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSave} className="p-6 space-y-4">
              {formError && (
                <div className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-800">
                  {formError}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {bn ? 'SKU / কোড *' : 'SKU / Code *'}
                  </label>
                  <input
                    type="text"
                    required
                    value={form.sku}
                    onChange={(e) => setForm({...form, sku: e.target.value})}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm focus:border-blue-600 focus:outline-none"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {bn ? 'পণ্য / পার্টসের নাম *' : 'Product / Part Name *'}
                  </label>
                  <input
                    type="text"
                    required
                    value={form.name}
                    onChange={(e) => setForm({...form, name: e.target.value})}
                    placeholder={
                      bn ? 'যেমন: iPhone 15 OLED ডিসপ্লে' : 'e.g. iPhone 15 OLED Display'
                    }
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {bn ? 'ক্যাটাগরি' : 'Category'}
                  </label>
                  <select
                    value={form.category}
                    onChange={(e) => setForm({...form, category: e.target.value})}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
                  >
                    {PRODUCT_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {formatCategory(c, lang)}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {bn ? 'ব্র্যান্ড / উপযুক্ত মডেল' : 'Brand / Compatible Model'}
                  </label>
                  <input
                    type="text"
                    value={form.brand_model}
                    onChange={(e) => setForm({...form, brand_model: e.target.value})}
                    placeholder={bn ? 'যেমন: Samsung S23 / Universal' : 'e.g. Samsung S23'}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {bn ? `ক্রয় মূল্য (${sym})` : `Cost Price (${sym})`}
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    required
                    value={form.cost_price}
                    onChange={(e) => setForm({...form, cost_price: Number(e.target.value)})}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm focus:border-blue-600 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {bn ? `বিক্রয় মূল্য (${sym})` : `Sell Price (${sym})`}
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    required
                    value={form.selling_price}
                    onChange={(e) => setForm({...form, selling_price: Number(e.target.value)})}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm focus:border-blue-600 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {bn ? 'স্টক সংখ্যা' : 'Stock Qty'}
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="1"
                    required
                    value={form.stock_qty}
                    onChange={(e) => setForm({...form, stock_qty: Number(e.target.value)})}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm focus:border-blue-600 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {bn ? 'লো স্টক সীমা' : 'Low Alert At'}
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="1"
                    required
                    value={form.low_stock_threshold}
                    onChange={(e) =>
                      setForm({...form, low_stock_threshold: Number(e.target.value)})
                    }
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm focus:border-blue-600 focus:outline-none"
                  />
                </div>
              </div>

              <div className="rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-600 flex flex-wrap items-center justify-between gap-2 tabular-nums">
                <span>
                  {bn ? 'প্রতি পিসে লাভ:' : 'Unit Profit:'}{' '}
                  <strong className={unitMargin >= 0 ? 'text-emerald-700' : 'text-red-600'}>
                    {formatMoney(unitMargin, sym)} ({marginPct}%)
                  </strong>
                </span>
                <span>
                  {bn ? 'মোট স্টকের বিক্রয় মূল্য:' : 'Stock Retail Value:'}{' '}
                  <strong className="text-slate-900">
                    {formatMoney(form.selling_price * form.stock_qty, sym)}
                  </strong>
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {bn ? 'সাপ্লায়ার / পাইকার' : 'Supplier'}
                  </label>
                  <input
                    type="text"
                    value={form.supplier}
                    onChange={(e) => setForm({...form, supplier: e.target.value})}
                    placeholder={bn ? 'সাপ্লায়ারের নাম' : 'Supplier name'}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {bn ? 'নোট / ওয়ারেন্টি' : 'Notes'}
                  </label>
                  <input
                    type="text"
                    value={form.notes}
                    onChange={(e) => setForm({...form, notes: e.target.value})}
                    placeholder={bn ? 'শেলফ নম্বর বা ওয়ারেন্টি তথ্য' : 'Shelf bin, warranty...'}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 border-t border-slate-200 pt-4">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  {bn ? 'বাতিল' : 'Cancel'}
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-lg bg-blue-700 px-5 py-2 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-50 cursor-pointer"
                >
                  {saving
                    ? bn
                      ? 'সংরক্ষণ হচ্ছে...'
                      : 'Saving...'
                    : editingProduct
                    ? bn
                      ? 'পরিবর্তন সংরক্ষণ করুন'
                      : 'Save Changes'
                    : bn
                    ? 'ইনভেন্টরিতে যোগ করুন'
                    : 'Add to Inventory'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deletingProduct && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
            <h3 className="text-base font-bold text-slate-900">
              {bn ? 'পণ্যটি মুছে ফেলবেন?' : 'Delete Product?'}
            </h3>
            <p className="mt-2 text-sm text-slate-600">
              {bn ? (
                <>
                  <strong>{deletingProduct.name}</strong> ({deletingProduct.sku}) ইনভেন্টরি থেকে
                  মুছে ফেলতে চান? পুরোনো ইনভয়েসগুলো অক্ষত থাকবে।
                </>
              ) : (
                <>
                  Remove <strong>{deletingProduct.name}</strong> ({deletingProduct.sku}) from
                  inventory? Past invoices referencing this SKU will remain intact.
                </>
              )}
            </p>
            <div className="mt-5 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setDeletingProduct(null)}
                className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                {bn ? 'বাতিল' : 'Cancel'}
              </button>
              <button
                type="button"
                onClick={async () => {
                  await onDeleteProduct(deletingProduct.id);
                  setDeletingProduct(null);
                }}
                className="rounded-lg bg-red-600 px-4 py-2 text-xs font-semibold text-white hover:bg-red-700 cursor-pointer"
              >
                {bn ? 'হ্যাঁ, মুছে ফেলুন' : 'Delete Product'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
