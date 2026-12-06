import React, {useRef, useState} from 'react';
import {
  Database,
  Eye,
  EyeOff,
  HardDrive,
  Lock,
  LogIn,
  ShieldCheck,
  Upload,
  UserPlus,
} from 'lucide-react';
import {
  loginAdmin,
  registerAdmin,
  restoreSqliteBytes,
  seedStarterStoreData,
} from '../db/sqlite';
import type {AppLang} from '../i18n/translations';
import type {AdminUser} from '../types/models';
import {BrandLogo} from './BrandLogo';
import {PWAInstallButton} from './PWAInstallButton';

interface AuthScreenProps {
  adminCount: number;
  existingAdmins: AdminUser[];
  lang: AppLang;
  onToggleLang: () => void;
  onAuthenticated: (admin: AdminUser) => void;
  onDatabaseRestored: () => Promise<void>;
}

export const AuthScreen: React.FC<AuthScreenProps> = ({
  adminCount,
  existingAdmins,
  lang,
  onToggleLang,
  onAuthenticated,
  onDatabaseRestored,
}) => {
  const [mode, setMode] = useState<'login' | 'register'>(adminCount === 0 ? 'register' : 'login');
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [seedStarter, setSeedStarter] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const restoreInputRef = useRef<HTMLInputElement>(null);

  const bn = lang === 'bn';

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setSubmitting(true);
    try {
      const admin = await loginAdmin(identifier, password);
      onAuthenticated(admin);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : bn
          ? 'লগইন সম্পন্ন করা যায়নি।'
          : 'Sign in failed.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);

    if (regPassword !== confirmPassword) {
      setError(bn ? 'দুটি পাসওয়ার্ড এক নয়।' : 'Passwords do not match.');
      return;
    }

    setSubmitting(true);
    try {
      const isFirstAdmin = adminCount === 0;
      const admin = await registerAdmin({
        full_name: fullName,
        username,
        email,
        password: regPassword,
        role: isFirstAdmin
          ? bn
            ? 'মাস্টার অ্যাডমিনিস্ট্রেটর'
            : 'Master Administrator'
          : bn
          ? 'অ্যাডমিনিস্ট্রেটর'
          : 'Administrator',
      });
      if (isFirstAdmin && seedStarter) {
        await seedStarterStoreData(admin.full_name);
      }
      onAuthenticated(admin);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : bn
          ? 'অ্যাকাউন্ট তৈরি করা যায়নি।'
          : 'Registration failed.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleRestoreBackup = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setNotice(null);
    try {
      const buffer = await file.arrayBuffer();
      await restoreSqliteBytes(new Uint8Array(buffer));
      await onDatabaseRestored();
      setMode('login');
      setNotice(
        bn
          ? `"${file.name}" থেকে SQLite ডাটাবেস রিস্টোর হয়েছে। এখন আপনার অ্যাডমিন অ্যাকাউন্ট দিয়ে লগইন করুন।`
          : `SQLite database restored from "${file.name}". Please sign in.`
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : bn
          ? 'SQLite ব্যাকআপ রিস্টোর ব্যর্থ হয়েছে।'
          : 'Failed to restore SQLite backup.'
      );
    } finally {
      e.target.value = '';
    }
  };

  return (
    <div className="min-h-screen bg-slate-100 flex flex-col justify-center py-8 px-4 sm:px-6 lg:px-8">
      <div className="mx-auto w-full max-w-5xl overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm grid grid-cols-1 lg:grid-cols-12">
        {/* Left Brand Panel */}
        <div className="lg:col-span-5 bg-blue-950 text-white p-8 sm:p-10 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-3">
              <BrandLogo size="lg" />
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onToggleLang}
                  className="rounded-lg border border-blue-700 bg-blue-900/70 px-2.5 py-1.5 text-xs font-semibold text-blue-100 hover:bg-blue-800 cursor-pointer"
                >
                  {bn ? 'EN' : 'বাংলা'}
                </button>
                <PWAInstallButton compact lang={lang} />
              </div>
            </div>

            <h1 className="mt-6 text-2xl font-bold tracking-tight text-white leading-snug text-balance">
              TRUST MOBILE SERVICING &amp; TRAINING CENTER
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-blue-200">
              {bn
                ? 'বাংলাদেশের মোবাইল সার্ভিসিং, জেনুইন পার্টস বিক্রি ও টেকনিক্যাল ট্রেনিং সেন্টারের জন্য সম্পূর্ণ অফলাইন SQLite 3 অ্যাডমিন, ইনভেন্টরি ও ইনভয়েস সিস্টেম।'
                : 'Offline-first administration, inventory control, point-of-sale billing, and technical training center management powered by embedded SQLite 3.'}
            </p>

            <div className="mt-8 space-y-4 border-t border-blue-800/70 pt-6 text-sm">
              <div className="flex items-start gap-3">
                <Database className="h-4 w-4 text-emerald-400 mt-0.5 shrink-0" />
                <div>
                  <p className="font-semibold text-white">
                    {bn ? 'লোকাল SQLite 3 ডাটাবেস' : 'Local SQLite 3 Engine'}
                  </p>
                  <p className="text-xs text-blue-200 mt-0.5">
                    {bn
                      ? 'ইন্টারনেট ছাড়াই আপনার সব পণ্য, বিক্রি ও ইনভয়েস স্থায়ীভাবে সংরক্ষিত থাকে।'
                      : 'Every product, sale, and invoice persists automatically offline.'}
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <HardDrive className="h-4 w-4 text-sky-400 mt-0.5 shrink-0" />
                <div>
                  <p className="font-semibold text-white">
                    {bn ? 'সহজ ব্যাকআপ ও রিস্টোর' : 'Portable Backup & Restore'}
                  </p>
                  <p className="text-xs text-blue-200 mt-0.5">
                    {bn
                      ? 'Android মোবাইল ও Windows পিসির মধ্যে .sqlite ব্যাকআপ ফাইল আদান-প্রদান করুন।'
                      : 'Transfer .sqlite database backups seamlessly between Android and Windows.'}
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <ShieldCheck className="h-4 w-4 text-amber-400 mt-0.5 shrink-0" />
                <div>
                  <p className="font-semibold text-white">
                    {bn ? 'নিরাপদ অ্যাডমিন লগইন' : 'Salted Local Authentication'}
                  </p>
                  <p className="text-xs text-blue-200 mt-0.5">
                    {bn
                      ? 'PBKDF2-SHA256 এনক্রিপশনসহ লোকাল অ্যাডমিন নিরাপত্তা।'
                      : 'Admin accounts are protected locally using PBKDF2-SHA256 hashing.'}
                  </p>
                </div>
              </div>
            </div>
          </div>

          <div className="mt-8 border-t border-blue-800/70 pt-5 flex items-center justify-between gap-3 text-xs text-blue-300">
            <span>{bn ? 'বাংলাদেশ সংস্করণ · টাকা (৳)' : 'Bangladesh Edition · BDT (৳)'}</span>
            <button
              type="button"
              onClick={() => restoreInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 font-semibold text-emerald-300 hover:text-emerald-200 whitespace-nowrap cursor-pointer"
            >
              <Upload className="h-3.5 w-3.5" />
              <span>{bn ? 'ব্যাকআপ রিস্টোর (.sqlite)' : 'Restore .sqlite'}</span>
            </button>
            <input
              ref={restoreInputRef}
              type="file"
              accept=".sqlite,.db"
              onChange={handleRestoreBackup}
              className="hidden"
            />
          </div>
        </div>

        {/* Right Form Panel */}
        <div className="lg:col-span-7 p-6 sm:p-10 flex flex-col justify-center">
          <div className="flex items-center justify-between gap-4 border-b border-slate-200 pb-4">
            <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
              <button
                type="button"
                disabled={adminCount === 0}
                onClick={() => {
                  setMode('login');
                  setError(null);
                }}
                className={`inline-flex items-center gap-2 rounded-md px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  mode === 'login'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900 disabled:opacity-40 disabled:cursor-not-allowed'
                }`}
              >
                <LogIn className="h-3.5 w-3.5" />
                <span>{bn ? 'অ্যাডমিন লগইন' : 'Admin Sign In'}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('register');
                  setError(null);
                }}
                className={`inline-flex items-center gap-2 rounded-md px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  mode === 'register'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <UserPlus className="h-3.5 w-3.5" />
                <span>
                  {adminCount === 0
                    ? bn
                      ? 'প্রথম অ্যাডমিন সেটআপ'
                      : 'Setup First Admin'
                    : bn
                    ? 'নতুন অ্যাডমিন'
                    : 'Register Admin'}
                </span>
              </button>
            </div>

            <span className="text-xs font-medium text-slate-500 tabular-nums whitespace-nowrap">
              {adminCount} {bn ? 'জন অ্যাডমিন নিবন্ধিত' : 'Admins Registered'}
            </span>
          </div>

          {error && (
            <div
              role="alert"
              className="mt-5 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
            >
              {error}
            </div>
          )}

          {notice && (
            <div className="mt-5 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
              {notice}
            </div>
          )}

          {mode === 'login' ? (
            <form onSubmit={handleLogin} className="mt-6 space-y-5">
              <div>
                <h2 className="text-xl font-bold text-slate-900">
                  {bn ? 'অ্যাডমিন প্যানেলে লগইন করুন' : 'Sign In to Admin Hub'}
                </h2>
                <p className="mt-1 text-sm text-slate-600">
                  {bn
                    ? 'ড্যাশবোর্ড, ইনভেন্টরি ও বিক্রয় ব্যবস্থাপনায় প্রবেশ করতে আপনার ইউজারনেম বা ইমেইল দিন।'
                    : 'Enter your administrator username or email to access Dashboard, Inventory, and Sales.'}
                </p>
              </div>

              {existingAdmins.length > 0 && (
                <div className="rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-600 flex flex-wrap items-center gap-x-2 gap-y-1">
                  <span className="font-semibold text-slate-700">
                    {bn ? 'নিবন্ধিত অ্যাকাউন্ট:' : 'Available accounts:'}
                  </span>
                  {existingAdmins.map((adm, idx) => (
                    <React.Fragment key={adm.id}>
                      {idx > 0 && <span aria-hidden="true">·</span>}
                      <button
                        type="button"
                        onClick={() => setIdentifier(adm.username)}
                        className="font-mono font-medium text-blue-700 hover:underline cursor-pointer"
                      >
                        {adm.username}
                      </button>
                    </React.Fragment>
                  ))}
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  {bn ? 'ইউজারনেম বা ইমেইল' : 'Username or Email'}
                </label>
                <input
                  type="text"
                  required
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder={bn ? 'যেমন: admin বা admin@trustmobilebd.com' : 'e.g. admin'}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  {bn ? 'পাসওয়ার্ড' : 'Password'}
                </label>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={bn ? 'আপনার পাসওয়ার্ড লিখুন' : 'Enter password'}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 pr-10 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="absolute inset-y-0 right-0 flex items-center px-3 text-slate-500 hover:text-slate-800 cursor-pointer"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-blue-700 px-4 py-3 text-sm font-semibold text-white transition-colors hover:bg-blue-800 disabled:opacity-60 cursor-pointer"
              >
                <Lock className="h-4 w-4" />
                <span>
                  {submitting
                    ? bn
                      ? 'যাচাই করা হচ্ছে...'
                      : 'Verifying...'
                    : bn
                    ? 'অফলাইন লগইন করুন'
                    : 'Sign In Offline'}
                </span>
              </button>
            </form>
          ) : (
            <form onSubmit={handleRegister} className="mt-6 space-y-4">
              <div>
                <h2 className="text-xl font-bold text-slate-900">
                  {adminCount === 0
                    ? bn
                      ? 'মাস্টার অ্যাডমিন অ্যাকাউন্ট তৈরি করুন'
                      : 'Create Master Administrator Account'
                    : bn
                    ? 'নতুন অ্যাডমিন নিবন্ধন করুন'
                    : 'Register New Administrator'}
                </h2>
                <p className="mt-1 text-sm text-slate-600">
                  {adminCount === 0
                    ? bn
                      ? 'লোকাল SQLite ডাটাবেসে স্থায়ীভাবে সংরক্ষিত আপনার মাস্টার অ্যাডমিন তথ্য দিন।'
                      : 'Set up your offline master admin credentials stored permanently in local SQLite.'
                    : bn
                    ? 'এই ডিভাইসের জন্য আরেকজন স্টাফ অ্যাডমিন যোগ করুন।'
                    : 'Add another staff administrator account to this local device.'}
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    {bn ? 'পূর্ণ নাম' : 'Full Name'}
                  </label>
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder={bn ? 'মো. তারেক হোসেন' : 'Full Name'}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    {bn ? 'ইউজারনেম' : 'Username'}
                  </label>
                  <input
                    type="text"
                    required
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="admin"
                    className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  {bn ? 'ইমেইল ঠিকানা' : 'Email Address'}
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="admin@trustmobilebd.com"
                  className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    {bn ? 'পাসওয়ার্ড (কমপক্ষে ৪ অক্ষর)' : 'Password (min 4 chars)'}
                  </label>
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={4}
                    value={regPassword}
                    onChange={(e) => setRegPassword(e.target.value)}
                    placeholder={bn ? 'পাসওয়ার্ড দিন' : 'Create password'}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    {bn ? 'পাসওয়ার্ড নিশ্চিত করুন' : 'Confirm Password'}
                  </label>
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={4}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder={bn ? 'পুনরায় পাসওয়ার্ড দিন' : 'Repeat password'}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                  />
                </div>
              </div>

              <div className="flex items-center justify-between gap-4">
                <label className="inline-flex items-center gap-2 text-xs text-slate-600 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={showPassword}
                    onChange={(e) => setShowPassword(e.target.checked)}
                    className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                  />
                  <span>{bn ? 'পাসওয়ার্ড দেখান' : 'Show passwords'}</span>
                </label>
              </div>

              {adminCount === 0 && (
                <label className="flex items-start gap-2.5 rounded-lg border border-blue-200 bg-blue-50/70 p-3 text-xs text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={seedStarter}
                    onChange={(e) => setSeedStarter(e.target.checked)}
                    className="mt-0.5 h-4 w-4 rounded border-slate-300 text-blue-700 focus:ring-blue-600"
                  />
                  <span>
                    <strong className="text-slate-900">
                      {bn
                        ? 'বাংলাদেশি টাকা (৳) অনুযায়ী নমুনা পার্টস ও ইনভয়েস লোড করুন'
                        : 'Load starter Bangladesh BDT (৳) inventory & sample invoices'}
                    </strong>
                    <span className="block text-slate-600 mt-0.5">
                      {bn
                        ? '১২টি মোবাইল সার্ভিসিং পার্টস, ট্রেনিং কিট ও ৪টি নমুনা ইনভয়েস যুক্ত হবে যাতে সাথে সাথে পরীক্ষা করতে পারেন।'
                        : 'Pre-populates 12 spare parts, training kits, and 4 sample invoices into SQLite.'}
                    </span>
                  </span>
                </label>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-emerald-600 px-4 py-3 text-sm font-semibold text-white transition-colors hover:bg-emerald-700 disabled:opacity-60 cursor-pointer"
              >
                <UserPlus className="h-4 w-4" />
                <span>
                  {submitting
                    ? bn
                      ? 'অ্যাকাউন্ট তৈরি হচ্ছে...'
                      : 'Creating Account...'
                    : adminCount === 0
                    ? bn
                      ? 'মাস্টার অ্যাডমিন তৈরি করে শুরু করুন'
                      : 'Create Master Admin & Launch'
                    : bn
                    ? 'অ্যাডমিন নিবন্ধন ও লগইন'
                    : 'Register Admin & Sign In'}
                </span>
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
