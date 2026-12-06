import React, {useRef, useState} from 'react';
import {
  Database,
  Download,
  FileCode2,
  HardDriveDownload,
  History,
  KeyRound,
  Monitor,
  Save,
  Settings,
  Shield,
  Smartphone,
  Trash2,
  Upload,
  UserPlus,
} from 'lucide-react';
import {
  changeAdminPassword,
  deleteAdmin,
  exportJsonSnapshot,
  exportSqliteBytes,
  registerAdmin,
  restoreJsonSnapshot,
  restoreSqliteBytes,
  seedStarterStoreData,
  wipeBusinessData,
} from '../db/sqlite';
import type {AppLang} from '../i18n/translations';
import type {AdminUser, BusinessSettings, StockMovement} from '../types/models';
import {
  CURRENCY_OPTIONS,
  downloadBlob,
  formatDateTime,
} from '../utils/format';

interface AdminPanelViewProps {
  currentAdmin: AdminUser;
  admins: AdminUser[];
  settings: BusinessSettings;
  movements: StockMovement[];
  productCount: number;
  invoiceCount: number;
  lang: AppLang;
  onSaveSettings: (next: BusinessSettings) => Promise<void>;
  onRefreshAll: () => Promise<void>;
}

export const AdminPanelView: React.FC<AdminPanelViewProps> = ({
  currentAdmin,
  admins,
  settings,
  movements,
  productCount,
  invoiceCount,
  lang,
  onSaveSettings,
  onRefreshAll,
}) => {
  const bn = lang === 'bn';
  const [tab, setTab] = useState<'backup' | 'settings' | 'admins' | 'builds'>('backup');
  const [settingsForm, setSettingsForm] = useState<BusinessSettings>(settings);
  const [feedback, setFeedback] = useState<{type: 'ok' | 'err'; text: string} | null>(null);

  const [newAdminName, setNewAdminName] = useState('');
  const [newAdminUsername, setNewAdminUsername] = useState('');
  const [newAdminEmail, setNewAdminEmail] = useState('');
  const [newAdminPassword, setNewAdminPassword] = useState('');

  const [currentPw, setCurrentPw] = useState('');
  const [nextPw, setNextPw] = useState('');

  const sqliteInputRef = useRef<HTMLInputElement>(null);
  const jsonInputRef = useRef<HTMLInputElement>(null);

  const notify = (type: 'ok' | 'err', text: string) => {
    setFeedback({type, text});
  };

  const handleExportSqlite = async () => {
    try {
      const bytes = await exportSqliteBytes();
      const copy = new Uint8Array(bytes.length);
      copy.set(bytes);
      const blob = new Blob([copy.buffer], {type: 'application/x-sqlite3'});
      downloadBlob(
        blob,
        `TRUST_MOBILE_BACKUP_${new Date().toISOString().slice(0, 10)}.sqlite`
      );
      notify(
        'ok',
        bn
          ? 'SQLite 3 ব্যাকআপ ফাইল (.sqlite) ডাউনলোড হয়েছে।'
          : 'SQLite 3 binary database backup (.sqlite) downloaded.'
      );
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Export failed.');
    }
  };

  const handleExportJson = async () => {
    try {
      const json = await exportJsonSnapshot();
      downloadBlob(
        new Blob([json], {type: 'application/json;charset=utf-8'}),
        `TRUST_MOBILE_SNAPSHOT_${new Date().toISOString().slice(0, 10)}.json`
      );
      notify(
        'ok',
        bn ? 'JSON ডাটাবেস স্ন্যাপশট ডাউনলোড হয়েছে।' : 'JSON database snapshot downloaded.'
      );
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'JSON export failed.');
    }
  };

  const handleRestoreSqlite = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const buffer = await file.arrayBuffer();
      await restoreSqliteBytes(new Uint8Array(buffer));
      await onRefreshAll();
      notify(
        'ok',
        bn
          ? `"${file.name}" থেকে SQLite ডাটাবেস সফলভাবে রিস্টোর হয়েছে।`
          : `Successfully restored SQLite database from "${file.name}".`
      );
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'SQLite restore failed.');
    } finally {
      e.target.value = '';
    }
  };

  const handleRestoreJson = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      await restoreJsonSnapshot(text);
      await onRefreshAll();
      notify(
        'ok',
        bn
          ? `"${file.name}" থেকে JSON ব্যাকআপ সফলভাবে রিস্টোর হয়েছে।`
          : `Successfully restored snapshot from "${file.name}".`
      );
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'JSON restore failed.');
    } finally {
      e.target.value = '';
    }
  };

  const handleSeedStarter = async () => {
    try {
      await seedStarterStoreData(currentAdmin.full_name);
      await onRefreshAll();
      notify(
        'ok',
        bn
          ? 'বাংলাদেশি টাকা (৳) ভিত্তিক নমুনা পার্টস ও ইনভয়েস ডাটাবেসে যুক্ত হয়েছে।'
          : 'Starter mobile parts & sample invoices loaded into SQLite.'
      );
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Failed to load starter data.');
    }
  };

  const handleWipeBusiness = async () => {
    try {
      await wipeBusinessData(true);
      await onRefreshAll();
      notify(
        'ok',
        bn
          ? 'পণ্য, ইনভয়েস ও স্টক লগ মুছে ফেলা হয়েছে। অ্যাডমিন অ্যাকাউন্ট সংরক্ষিত আছে।'
          : 'Products, invoices, and stock movements cleared. Admin accounts preserved.'
      );
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Clear failed.');
    }
  };

  const handleSettingsSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await onSaveSettings(settingsForm);
      notify(
        'ok',
        bn
          ? 'প্রতিষ্ঠান ও ইনভয়েস সেটিংস SQLite-এ সংরক্ষিত হয়েছে।'
          : 'Business & invoice settings saved to SQLite.'
      );
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Failed to save settings.');
    }
  };

  const handleCreateAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await registerAdmin({
        full_name: newAdminName,
        username: newAdminUsername,
        email: newAdminEmail,
        password: newAdminPassword,
      });
      setNewAdminName('');
      setNewAdminUsername('');
      setNewAdminEmail('');
      setNewAdminPassword('');
      await onRefreshAll();
      notify(
        'ok',
        bn
          ? 'নতুন অ্যাডমিন অ্যাকাউন্ট লোকাল SQLite-এ নিবন্ধিত হয়েছে।'
          : 'New administrator account registered in local SQLite.'
      );
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Could not create admin.');
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await changeAdminPassword(currentAdmin.id, currentPw, nextPw);
      setCurrentPw('');
      setNextPw('');
      notify(
        'ok',
        bn ? 'আপনার অ্যাডমিন পাসওয়ার্ড আপডেট হয়েছে।' : 'Your administrator password has been updated.'
      );
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Password update failed.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900">
            {bn ? 'অ্যাডমিন প্যানেল ও লোকাল SQLite হাব' : 'Admin Panel & Local SQLite Hub'}
          </h2>
          <p className="text-sm text-slate-600">
            {bn
              ? 'অফলাইন ডাটাবেস ব্যাকআপ/রিস্টোর, প্রতিষ্ঠানের তথ্য, অ্যাডমিন অ্যাকাউন্ট এবং PC/Android বিল্ড পরিচালনা করুন।'
              : 'Manage offline backups, store invoice branding, staff admins, and Android/Windows build packaging.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-200/70 p-1">
          {[
            {id: 'backup' as const, label: bn ? 'ব্যাকআপ ও অডিট' : 'Backup & Audit', icon: Database},
            {id: 'settings' as const, label: bn ? 'দোকান ও ইনভয়েস' : 'Store & Invoice', icon: Settings},
            {id: 'admins' as const, label: bn ? 'অ্যাডমিন অ্যাকাউন্ট' : 'Admin Accounts', icon: Shield},
            {id: 'builds' as const, label: bn ? 'PC ও Android ইনস্টল' : 'APK & EXE Builds', icon: FileCode2},
          ].map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setTab(item.id);
                  setFeedback(null);
                }}
                className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  tab === item.id
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {feedback && (
        <div
          className={`rounded-lg border px-4 py-3 text-sm ${
            feedback.type === 'ok'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
              : 'border-red-200 bg-red-50 text-red-800'
          }`}
        >
          {feedback.text}
        </div>
      )}

      {tab === 'backup' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
          <div className="xl:col-span-6 space-y-5">
            <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <h3 className="text-base font-bold text-slate-900">
                    {bn ? 'SQLite 3 লোকাল ব্যাকআপ ও রিস্টোর' : 'SQLite 3 Local Backup & Restore'}
                  </h3>
                  <p className="mt-1 text-xs text-slate-500">
                    {bn
                      ? 'প্রতিটি কাজের পর স্বয়ংক্রিয়ভাবে ডাটা লোকাল IndexedDB-তে সংরক্ষিত হয়। Android ও Windows PC-তে স্থানান্তরের জন্য ব্যাকআপ ডাউনলোড করুন।'
                      : 'Data saves automatically after every action. Export a portable file to transfer between Android and Windows.'}
                  </p>
                </div>
                <Database className="h-5 w-5 text-blue-700 shrink-0" />
              </div>

              <div className="grid grid-cols-3 gap-3 rounded-lg border border-slate-200 bg-slate-50 p-3.5 text-center tabular-nums">
                <div>
                  <p className="text-xs text-slate-500">{bn ? 'অ্যাডমিন' : 'Admins'}</p>
                  <p className="font-mono text-lg font-bold text-slate-900">{admins.length}</p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">{bn ? 'পণ্য' : 'Products'}</p>
                  <p className="font-mono text-lg font-bold text-slate-900">{productCount}</p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">{bn ? 'ইনভয়েস' : 'Invoices'}</p>
                  <p className="font-mono text-lg font-bold text-slate-900">{invoiceCount}</p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={handleExportSqlite}
                  className="inline-flex items-center justify-center gap-2 rounded-lg bg-blue-700 px-4 py-2.5 text-xs font-semibold text-white hover:bg-blue-800 cursor-pointer"
                >
                  <HardDriveDownload className="h-4 w-4" />
                  <span>{bn ? '.sqlite ব্যাকআপ ডাউনলোড' : 'Export .sqlite Backup'}</span>
                </button>
                <button
                  type="button"
                  onClick={handleExportJson}
                  className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  <Download className="h-4 w-4" />
                  <span>{bn ? '.json স্ন্যাপশট ডাউনলোড' : 'Export .json Snapshot'}</span>
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => sqliteInputRef.current?.click()}
                  className="inline-flex items-center justify-center gap-2 rounded-lg border border-emerald-300 bg-emerald-50 px-4 py-2.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 cursor-pointer"
                >
                  <Upload className="h-4 w-4" />
                  <span>{bn ? '.sqlite / .db রিস্টোর করুন' : 'Restore .sqlite / .db'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => jsonInputRef.current?.click()}
                  className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-300 bg-slate-50 px-4 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
                >
                  <Upload className="h-4 w-4" />
                  <span>{bn ? '.json রিস্টোর করুন' : 'Restore .json Snapshot'}</span>
                </button>

                <input
                  ref={sqliteInputRef}
                  type="file"
                  accept=".sqlite,.db"
                  onChange={handleRestoreSqlite}
                  className="hidden"
                />
                <input
                  ref={jsonInputRef}
                  type="file"
                  accept=".json"
                  onChange={handleRestoreJson}
                  className="hidden"
                />
              </div>

              <div className="border-t border-slate-200 pt-4 flex flex-wrap items-center justify-between gap-3">
                {productCount === 0 ? (
                  <button
                    type="button"
                    onClick={handleSeedStarter}
                    className="rounded-lg border border-blue-200 bg-blue-50 px-3.5 py-2 text-xs font-semibold text-blue-700 hover:bg-blue-100 cursor-pointer"
                  >
                    {bn ? 'নমুনা পার্টস ও ইনভয়েস লোড করুন' : 'Load Starter Inventory & Invoices'}
                  </button>
                ) : (
                  <span className="text-xs text-slate-500">
                    {bn
                      ? 'রিসেট করলে পণ্য ও ইনভয়েস মুছে যাবে, অ্যাডমিন অ্যাকাউন্ট থাকবে।'
                      : 'Reset clears inventory & invoices while keeping admin accounts.'}
                  </span>
                )}
                <button
                  type="button"
                  onClick={handleWipeBusiness}
                  className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2 text-xs font-semibold text-red-700 hover:bg-red-100 cursor-pointer"
                >
                  {bn ? 'ব্যবসায়িক ডাটা মুছুন' : 'Clear Business Data'}
                </button>
              </div>
            </div>
          </div>

          {/* Stock Movements Audit Log */}
          <div className="xl:col-span-6 rounded-xl border border-slate-200 bg-white overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
              <div className="flex items-center gap-2">
                <History className="h-4 w-4 text-slate-500" />
                <h3 className="text-base font-bold text-slate-900">
                  {bn ? 'স্টক পরিবর্তন অডিট লগ' : 'Stock Audit Trail'}
                </h3>
              </div>
              <span className="text-xs text-slate-500 tabular-nums">
                {bn ? `সর্বশেষ ${movements.length}টি তথ্য` : `Latest ${movements.length} events`}
              </span>
            </div>

            {movements.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-500">
                {bn ? 'এখনো কোনো স্টক পরিবর্তন হয়নি।' : 'No stock adjustments or sales recorded yet.'}
              </div>
            ) : (
              <div className="divide-y divide-slate-100 max-h-[420px] overflow-y-auto">
                {movements.map((mv) => (
                  <div
                    key={mv.id}
                    className="px-5 py-3 flex items-center justify-between gap-4 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="font-semibold text-slate-900 truncate">{mv.product_name}</p>
                      <p className="mt-0.5 text-slate-500 tabular-nums">
                        {mv.reason} · <span className="font-mono">{mv.reference_code}</span> ·{' '}
                        {mv.performed_by} · {formatDateTime(mv.created_at, lang)}
                      </p>
                    </div>
                    <span
                      className={`font-mono text-sm font-bold tabular-nums shrink-0 ${
                        mv.change_qty >= 0 ? 'text-emerald-700' : 'text-red-600'
                      }`}
                    >
                      {mv.change_qty > 0 ? `+${mv.change_qty}` : mv.change_qty}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {tab === 'settings' && (
        <form
          onSubmit={handleSettingsSubmit}
          className="rounded-xl border border-slate-200 bg-white p-6 space-y-5 max-w-3xl"
        >
          <div>
            <h3 className="text-base font-bold text-slate-900">
              {bn ? 'প্রতিষ্ঠানের তথ্য ও ইনভয়েস সেটিংস' : 'Center Identity & Invoice Configuration'}
            </h3>
            <p className="mt-1 text-xs text-slate-500">
              {bn
                ? 'এই পরিবর্তনগুলো ড্যাশবোর্ড, POS ও প্রিন্ট ইনভয়েসে সাথে সাথে কার্যকর হবে।'
                : 'Changes apply immediately across Dashboard headers, POS calculations, and printed invoices.'}
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {bn ? 'প্রতিষ্ঠানের নাম' : 'Center / Business Name'}
              </label>
              <input
                type="text"
                required
                value={settingsForm.business_name}
                onChange={(e) =>
                  setSettingsForm({...settingsForm, business_name: e.target.value})
                }
                className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm focus:border-blue-600 focus:outline-none"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {bn ? 'স্লোগান / বিবরণ' : 'Tagline'}
              </label>
              <input
                type="text"
                value={settingsForm.tagline}
                onChange={(e) => setSettingsForm({...settingsForm, tagline: e.target.value})}
                className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm focus:border-blue-600 focus:outline-none"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {bn ? 'ঠিকানা (বাংলাদেশ)' : 'Address'}
              </label>
              <input
                type="text"
                value={settingsForm.address}
                onChange={(e) => setSettingsForm({...settingsForm, address: e.target.value})}
                className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm focus:border-blue-600 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {bn ? 'মোবাইল নম্বর' : 'Phone'}
              </label>
              <input
                type="text"
                value={settingsForm.phone}
                onChange={(e) => setSettingsForm({...settingsForm, phone: e.target.value})}
                className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm focus:border-blue-600 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {bn ? 'ইমেইল' : 'Email'}
              </label>
              <input
                type="email"
                value={settingsForm.email}
                onChange={(e) => setSettingsForm({...settingsForm, email: e.target.value})}
                className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm focus:border-blue-600 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {bn ? 'মুদ্রা (Currency)' : 'Currency'}
              </label>
              <select
                value={settingsForm.currency_symbol}
                onChange={(e) =>
                  setSettingsForm({...settingsForm, currency_symbol: e.target.value})
                }
                className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm focus:border-blue-600 focus:outline-none"
              >
                {CURRENCY_OPTIONS.map((opt) => (
                  <option key={opt.symbol} value={opt.symbol}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {bn ? 'ডিফল্ট ভ্যাট %' : 'Default Tax %'}
                </label>
                <input
                  type="number"
                  min="0"
                  step="0.5"
                  value={settingsForm.default_tax_rate}
                  onChange={(e) =>
                    setSettingsForm({...settingsForm, default_tax_rate: Number(e.target.value)})
                  }
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm focus:border-blue-600 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {bn ? 'ইনভয়েস কোড' : 'Invoice Prefix'}
                </label>
                <input
                  type="text"
                  value={settingsForm.invoice_prefix}
                  onChange={(e) =>
                    setSettingsForm({...settingsForm, invoice_prefix: e.target.value})
                  }
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm focus:border-blue-600 focus:outline-none"
                />
              </div>
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {bn ? 'ইনভয়েস ওয়ারেন্টি ও ফুটার নোট' : 'Invoice Warranty / Footer Note'}
              </label>
              <textarea
                rows={2}
                value={settingsForm.invoice_footer}
                onChange={(e) =>
                  setSettingsForm({...settingsForm, invoice_footer: e.target.value})
                }
                className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm focus:border-blue-600 focus:outline-none"
              />
            </div>
          </div>

          <button
            type="submit"
            className="inline-flex items-center gap-2 rounded-lg bg-blue-700 px-5 py-2.5 text-xs font-semibold text-white hover:bg-blue-800 cursor-pointer"
          >
            <Save className="h-4 w-4" />
            <span>{bn ? 'সেটিংস সংরক্ষণ করুন' : 'Save Settings'}</span>
          </button>
        </form>
      )}

      {tab === 'admins' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
          <div className="xl:col-span-7 rounded-xl border border-slate-200 bg-white overflow-hidden">
            <div className="border-b border-slate-200 px-5 py-4">
              <h3 className="text-base font-bold text-slate-900">
                {bn ? 'নিবন্ধিত অ্যাডমিনিস্ট্রেটর তালিকা' : 'Registered Administrators'}
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                {bn
                  ? 'সকল অ্যাকাউন্ট PBKDF2-SHA256 হ্যাশসহ লোকাল SQLite-এ সংরক্ষিত।'
                  : 'All accounts are stored locally in SQLite with salted PBKDF2-SHA256 hashes.'}
              </p>
            </div>
            <div className="divide-y divide-slate-100">
              {admins.map((adm) => (
                <div
                  key={adm.id}
                  className="px-5 py-3.5 flex items-center justify-between gap-4"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-slate-900">
                      {adm.full_name}{' '}
                      {adm.id === currentAdmin.id && (
                        <span className="text-xs font-semibold text-emerald-700">
                          {bn ? '(বর্তমান সেশন)' : '(Current Session)'}
                        </span>
                      )}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-500">
                      <span className="font-mono">{adm.username}</span> · {adm.email} · {adm.role}
                    </p>
                  </div>
                  {adm.id !== currentAdmin.id && admins.length > 1 && (
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          await deleteAdmin(adm.id, currentAdmin.id);
                          await onRefreshAll();
                          notify(
                            'ok',
                            bn ? `"${adm.username}" মুছে ফেলা হয়েছে।` : `Removed admin "${adm.username}".`
                          );
                        } catch (err) {
                          notify(
                            'err',
                            err instanceof Error ? err.message : 'Failed to remove admin.'
                          );
                        }
                      }}
                      className="rounded-lg p-2 text-slate-500 hover:bg-red-50 hover:text-red-600 cursor-pointer"
                      title={bn ? 'মুছে ফেলুন' : 'Remove admin'}
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>

          <div className="xl:col-span-5 space-y-5">
            <form
              onSubmit={handleCreateAdmin}
              className="rounded-xl border border-slate-200 bg-white p-5 space-y-3"
            >
              <div className="flex items-center gap-2">
                <UserPlus className="h-4 w-4 text-blue-700" />
                <h3 className="text-sm font-bold text-slate-900">
                  {bn ? 'নতুন স্টাফ অ্যাডমিন যোগ করুন' : 'Add Staff Administrator'}
                </h3>
              </div>
              <input
                type="text"
                required
                value={newAdminName}
                onChange={(e) => setNewAdminName(e.target.value)}
                placeholder={bn ? 'পূর্ণ নাম' : 'Full Name'}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs focus:border-blue-600 focus:outline-none"
              />
              <div className="grid grid-cols-2 gap-3">
                <input
                  type="text"
                  required
                  value={newAdminUsername}
                  onChange={(e) => setNewAdminUsername(e.target.value)}
                  placeholder={bn ? 'ইউজারনেম' : 'Username'}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs focus:border-blue-600 focus:outline-none"
                />
                <input
                  type="email"
                  required
                  value={newAdminEmail}
                  onChange={(e) => setNewAdminEmail(e.target.value)}
                  placeholder={bn ? 'ইমেইল' : 'Email'}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs focus:border-blue-600 focus:outline-none"
                />
              </div>
              <input
                type="password"
                required
                minLength={4}
                value={newAdminPassword}
                onChange={(e) => setNewAdminPassword(e.target.value)}
                placeholder={bn ? 'পাসওয়ার্ড (কমপক্ষে ৪ অক্ষর)' : 'Password (min 4 chars)'}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs focus:border-blue-600 focus:outline-none"
              />
              <button
                type="submit"
                className="w-full rounded-lg bg-blue-700 py-2 text-xs font-semibold text-white hover:bg-blue-800 cursor-pointer"
              >
                {bn ? 'অ্যাডমিন অ্যাকাউন্ট তৈরি করুন' : 'Create Admin Account'}
              </button>
            </form>

            <form
              onSubmit={handleChangePassword}
              className="rounded-xl border border-slate-200 bg-white p-5 space-y-3"
            >
              <div className="flex items-center gap-2">
                <KeyRound className="h-4 w-4 text-emerald-700" />
                <h3 className="text-sm font-bold text-slate-900">
                  {bn ? 'আমার পাসওয়ার্ড পরিবর্তন করুন' : 'Change My Password'}
                </h3>
              </div>
              <input
                type="password"
                required
                value={currentPw}
                onChange={(e) => setCurrentPw(e.target.value)}
                placeholder={bn ? 'বর্তমান পাসওয়ার্ড' : 'Current password'}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs focus:border-blue-600 focus:outline-none"
              />
              <input
                type="password"
                required
                minLength={4}
                value={nextPw}
                onChange={(e) => setNextPw(e.target.value)}
                placeholder={bn ? 'নতুন পাসওয়ার্ড (কমপক্ষে ৪ অক্ষর)' : 'New password (min 4 chars)'}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs focus:border-blue-600 focus:outline-none"
              />
              <button
                type="submit"
                className="w-full rounded-lg bg-slate-900 py-2 text-xs font-semibold text-white hover:bg-slate-800 cursor-pointer"
              >
                {bn ? 'পাসওয়ার্ড আপডেট করুন' : 'Update Password'}
              </button>
            </form>
          </div>
        </div>
      )}

      {tab === 'builds' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
            <div className="flex items-center gap-3">
              <span className="rounded-lg bg-blue-50 p-2.5 text-blue-700">
                <Monitor className="h-5 w-5" />
              </span>
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  {bn
                    ? 'Windows PC ইনস্টলার (Setup.exe ও Portable.exe)'
                    : 'Windows 10/11 Setup & Portable EXE'}
                </h3>
                <p className="text-xs text-slate-500">
                  {bn
                    ? 'সরাসরি Chrome/Edge দিয়ে পিসিতে ইনস্টল করা যাবে, অথবা নিচের কমান্ডে .exe তৈরি করুন।'
                    : 'Install directly via Chrome/Edge Desktop App or compile native .exe via Electron.'}
                </p>
              </div>
            </div>
            <div className="rounded-lg border border-emerald-200 bg-emerald-50/70 p-3.5 text-xs text-slate-700 leading-relaxed">
              <strong>{bn ? 'তাৎক্ষণিক PC ইনস্টল:' : 'Instant PC Install:'}</strong>{' '}
              {bn
                ? 'উপরের "PC ইনস্টল" বাটনে ক্লিক করুন অথবা Chrome/Edge অ্যাড্রেস বারের Install (⊕) আইকনে চাপুন — কোনো কোড ছাড়াই Windows 10/11 ডেস্কটপে অফলাইন অ্যাপ হিসেবে ইনস্টল হয়ে যাবে।'
                : 'Click "Install for PC" in the top bar or the Install (⊕) icon in Chrome/Edge to install immediately on Windows 10/11.'}
            </div>
            <pre className="rounded-lg bg-slate-900 p-4 font-mono text-xs text-slate-100 overflow-x-auto leading-relaxed">
{`npm install
npm install -D electron electron-builder
npm run build:win`}
            </pre>
            <p className="text-xs text-slate-600 leading-relaxed">
              {bn ? 'আউটপুট ফাইল:' : 'Outputs:'}{' '}
              <code className="font-mono text-slate-900">
                release-windows/TRUST_MOBILE_WINDOWS_Setup.exe
              </code>{' '}
              {bn ? 'এবং' : 'and'}{' '}
              <code className="font-mono text-slate-900">
                release-windows/TRUST_MOBILE_WINDOWS_Portable.exe
              </code>
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
            <div className="flex items-center gap-3">
              <span className="rounded-lg bg-emerald-50 p-2.5 text-emerald-700">
                <Smartphone className="h-5 w-5" />
              </span>
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  {bn
                    ? 'Android মোবাইল APK (TRUST_MOBILE_ANDROID.apk)'
                    : 'Android APK Build (TRUST_MOBILE_ANDROID.apk)'}
                </h3>
                <p className="text-xs text-slate-500">
                  {bn
                    ? 'Capacitor এবং শেয়ার্ড ব্র্যান্ড আইকনসহ সম্পূর্ণ প্রস্তুত প্রজেক্ট।'
                    : 'Uses Capacitor with preconfigured capacitor.config.ts and shared brand icons.'}
                </p>
              </div>
            </div>
            <pre className="rounded-lg bg-slate-900 p-4 font-mono text-xs text-slate-100 overflow-x-auto leading-relaxed">
{`npm install
npm install @capacitor/core @capacitor/cli @capacitor/android
npm run build
npx cap add android
npx cap sync android
cd android && ./gradlew assembleDebug`}
            </pre>
            <p className="text-xs text-slate-600 leading-relaxed">
              {bn ? 'আউটপুট APK:' : 'Output APK path:'}{' '}
              <code className="font-mono text-slate-900">
                android/app/build/outputs/apk/debug/app-debug.apk
              </code>{' '}
              ({bn ? 'Java JDK 17 ও Android SDK প্রয়োজন' : 'Requires Java JDK 17 and Android SDK'}).
            </p>
          </div>
        </div>
      )}
    </div>
  );
};
