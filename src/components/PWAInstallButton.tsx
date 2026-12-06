import React, {useEffect, useMemo, useState} from 'react';
import {
  CheckCircle2,
  Download,
  ExternalLink,
  Laptop,
  MonitorDown,
  Smartphone,
  Terminal,
  X,
} from 'lucide-react';
import {usePWAInstall} from '../hooks/usePWAInstall';
import type {AppLang} from '../i18n/translations';
import {downloadBlob} from '../utils/format';

interface PWAInstallButtonProps {
  compact?: boolean;
  lang?: AppLang;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  compact = false,
  lang = 'bn',
}) => {
  const {isInstallable, isInstalled, isIOS, install} = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  const isInIframe = useMemo(() => {
    try {
      return window.self !== window.top;
    } catch {
      return true;
    }
  }, []);

  const installUrl = useMemo(() => {
    if (typeof window === 'undefined') return '/';
    const url = new URL(window.location.href);
    url.searchParams.set('install', '1');
    return url.toString();
  }, []);

  const appOriginUrl = useMemo(() => {
    if (typeof window === 'undefined') return '';
    return window.location.origin;
  }, []);

  // Automatically open install prompt or guide if user came from ?install=1 link
  useEffect(() => {
    if (typeof window === 'undefined' || isInstalled) return;
    const params = new URLSearchParams(window.location.search);
    if (params.get('install') === '1' && !isInIframe) {
      setShowGuide(true);
    }
  }, [isInstalled, isInIframe]);

  if (isInstalled) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      const accepted = await install();
      if (!accepted) setShowGuide(true);
      return;
    }
    setShowGuide(true);
  };

  const handleDownloadWindowsBat = () => {
    const targetUrl = appOriginUrl || window.location.href;
    const batContent = `@echo off
setlocal
title TRUST MOBILE SERVICING ^& TRAINING CENTER - Windows Installer
echo.
echo ============================================================
echo   TRUST MOBILE SERVICING ^& TRAINING CENTER - PC Setup
echo ============================================================
echo.
echo Creating Desktop and Start Menu shortcuts for Windows 10/11...
powershell -NoProfile -ExecutionPolicy Bypass -Command ^
  "$url = '${targetUrl}';" ^
  "$edge = @('C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe', 'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe') | Where-Object { Test-Path $_ } | Select-Object -First 1;" ^
  "$chrome = @('C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', 'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe') | Where-Object { Test-Path $_ } | Select-Object -First 1;" ^
  "$browser = if ($edge) { $edge } elseif ($chrome) { $chrome } else { 'msedge.exe' };" ^
  "$ws = New-Object -ComObject WScript.Shell;" ^
  "$desktop = [Environment]::GetFolderPath('Desktop') + '\\TRUST MOBILE.lnk';" ^
  "$startMenu = [Environment]::GetFolderPath('Programs') + '\\TRUST MOBILE.lnk';" ^
  "foreach ($path in @($desktop, $startMenu)) {" ^
  "  $sc = $ws.CreateShortcut($path);" ^
  "  $sc.TargetPath = $browser;" ^
  "  $sc.Arguments = '--app=' + $url;" ^
  "  $sc.Description = 'TRUST MOBILE SERVICING & TRAINING CENTER';" ^
  "  $sc.Save();" ^
  "}" ^
  "Start-Process $browser -ArgumentList ('--app=' + $url);"
echo.
echo Done! Desktop shortcut "TRUST MOBILE" created and launched.
timeout /t 3 >nul
`;
    downloadBlob(
      new Blob([batContent.replace(/\n/g, '\r\n')], {type: 'application/octet-stream'}),
      'Install_TRUST_MOBILE_PC.bat'
    );
  };

  const label = isInstallable
    ? lang === 'bn'
      ? compact
        ? 'এখনই ইনস্টল'
        : 'পিসিতে ইনস্টল করুন'
      : compact
      ? 'Install Now'
      : 'Install for PC'
    : lang === 'bn'
    ? compact
      ? 'পিসিতে ইনস্টল'
      : 'পিসিতে ইনস্টল করুন'
    : compact
    ? 'Install PC'
    : 'Install for PC';

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-emerald-700 whitespace-nowrap shrink-0 cursor-pointer"
      >
        {isInstallable ? (
          <Download className="h-3.5 w-3.5" />
        ) : (
          <Laptop className="h-3.5 w-3.5" />
        )}
        <span>{label}</span>
      </button>

      {showGuide && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 overflow-y-auto">
          <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white shadow-xl overflow-hidden my-auto">
            <div className="flex items-center justify-between border-b border-slate-200 bg-blue-950 px-5 py-4 text-white">
              <div className="flex items-center gap-2.5">
                <Laptop className="h-5 w-5 text-emerald-400" />
                <h3 className="text-base font-bold">
                  {lang === 'bn'
                    ? 'সরাসরি পিসি ও মোবাইলে ইনস্টল করুন'
                    : 'Install Directly on PC & Mobile'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="rounded-lg p-1 text-blue-200 hover:bg-blue-900 hover:text-white cursor-pointer"
                aria-label="Close"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="p-5 sm:p-6 space-y-4 text-sm text-slate-700">
              {/* Direct 1-click native install if available */}
              {isInstallable && (
                <div className="rounded-xl border border-emerald-300 bg-emerald-50 p-4 space-y-3">
                  <div className="flex items-center gap-2 font-bold text-emerald-950">
                    <CheckCircle2 className="h-5 w-5 text-emerald-600 shrink-0" />
                    <span>
                      {lang === 'bn'
                        ? 'আপনার পিসি ইনস্টলের জন্য সম্পূর্ণ প্রস্তুত!'
                        : 'Ready for Instant Installation!'}
                    </span>
                  </div>
                  <p className="text-xs text-emerald-900 leading-relaxed">
                    {lang === 'bn'
                      ? 'নিচের বাটনে ক্লিক করলেই আপনার Windows PC-এর Desktop এবং Start Menu-তে TRUST MOBILE অফলাইন অ্যাপ হিসেবে ইনস্টল হয়ে যাবে।'
                      : 'Click below to install TRUST MOBILE directly onto your Windows Desktop and Start Menu.'}
                  </p>
                  <button
                    type="button"
                    onClick={async () => {
                      const ok = await install();
                      if (ok) setShowGuide(false);
                    }}
                    className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-emerald-700 cursor-pointer"
                  >
                    <Download className="h-4 w-4" />
                    <span>
                      {lang === 'bn'
                        ? 'এখনই পিসিতে ইনস্টল করুন (১ ক্লিক)'
                        : 'Install App to PC Now'}
                    </span>
                  </button>
                </div>
              )}

              {/* If inside preview iframe: provide 1-click full tab link */}
              {isInIframe && (
                <div className="rounded-xl border border-blue-200 bg-blue-50/80 p-4 space-y-3">
                  <div className="flex items-center gap-2 font-bold text-blue-950">
                    <ExternalLink className="h-4 w-4 text-blue-700 shrink-0" />
                    <span>
                      {lang === 'bn'
                        ? 'ধাপ ১: এখান থেকেই সরাসরি পিসিতে ইনস্টল করুন'
                        : 'Step 1: Open Full Window to Install'}
                    </span>
                  </div>
                  <p className="text-xs text-slate-700 leading-relaxed">
                    {lang === 'bn'
                      ? 'ব্রাউজার নিরাপত্তার কারণে প্রিভিউ বক্সের ভেতর সরাসরি ইনস্টল পপআপ আসে না। নিচের সবুজ বাটনে ক্লিক করে নতুন ট্যাবে খুললেই সাথে সাথে ১ ক্লিকে পিসিতে ইনস্টল হয়ে যাবে।'
                      : 'Browser security restricts direct PWA installation inside embedded preview frames. Open in a full tab to trigger instant 1-click installation.'}
                  </p>
                  <a
                    href={installUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-emerald-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-emerald-700 transition-colors"
                  >
                    <ExternalLink className="h-4 w-4" />
                    <span>
                      {lang === 'bn'
                        ? 'নতুন ট্যাবে খুলে পিসিতে ইনস্টল করুন'
                        : 'Open & Install Desktop App'}
                    </span>
                  </a>
                </div>
              )}

              {/* Direct Windows Desktop Shortcut Installer Download (.bat) */}
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-2.5">
                <div className="flex items-center gap-2 font-bold text-slate-900">
                  <MonitorDown className="h-4 w-4 text-blue-700 shrink-0" />
                  <span>
                    {lang === 'bn'
                      ? 'ধাপ ২: Windows ডেস্কটপ শর্টকাট ইনস্টলার ডাউনলোড (.bat)'
                      : 'Option 2: Download Windows PC Shortcut Installer (.bat)'}
                  </span>
                </div>
                <p className="text-xs text-slate-600 leading-relaxed">
                  {lang === 'bn'
                    ? 'এই ফাইলটি ডাউনলোড করে পিসিতে ডাবল-ক্লিক করলে স্বয়ংক্রিয়ভাবে Desktop ও Start Menu-তে "TRUST MOBILE" অ্যাপ শর্টকাট তৈরি হয়ে যাবে।'
                    : 'Download and double-click on Windows 10/11 to automatically create Desktop & Start Menu app shortcuts.'}
                </p>
                <button
                  type="button"
                  onClick={handleDownloadWindowsBat}
                  className="inline-flex items-center gap-2 rounded-lg border border-blue-700 bg-white px-4 py-2 text-xs font-semibold text-blue-800 hover:bg-blue-50 cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>
                    {lang === 'bn'
                      ? 'Install_TRUST_MOBILE_PC.bat ডাউনলোড করুন'
                      : 'Download Install_TRUST_MOBILE_PC.bat'}
                  </span>
                </button>
              </div>

              {/* Manual Chrome / Edge hint when not inside iframe and prompt hasn't fired */}
              {!isInIframe && !isInstallable && (
                <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-1.5 text-xs text-slate-600">
                  <p className="font-bold text-slate-900">
                    {lang === 'bn'
                      ? 'Chrome বা Edge অ্যাড্রেস বার থেকেও ইনস্টল করা যাবে:'
                      : 'Install via Chrome / Edge Address Bar:'}
                  </p>
                  <p>
                    {lang === 'bn'
                      ? 'অ্যাড্রেস বারের ডানদিকে ইনস্টল (⊕) আইকনে ক্লিক করুন অথবা মেনু (⋮) → Cast, save, and share → Install page as app চাপুন।'
                      : 'Click the Install (⊕) icon on the right side of the address bar, or Menu (⋮) → Install page as app.'}
                  </p>
                </div>
              )}

              {/* Native EXE / Android APK note */}
              <div className="rounded-xl border border-slate-200 bg-white p-3.5 space-y-2 text-xs text-slate-600">
                <div className="flex items-center gap-2 font-semibold text-slate-800">
                  <Terminal className="h-3.5 w-3.5 text-slate-600" />
                  <span>
                    {lang === 'bn'
                      ? 'অফলাইন Windows .exe ও Android .apk বিল্ড'
                      : 'Offline Windows .exe & Android .apk Build'}
                  </span>
                </div>
                <p>
                  {lang === 'bn'
                    ? 'সোর্স কোড ডাউনলোড করে Electron (.exe) বা Capacitor (.apk) কম্পাইল করার সব কমান্ড Admin Panel → PC ও Android ইনস্টল ট্যাবে দেওয়া আছে।'
                    : 'Full Electron (.exe) and Capacitor (.apk) build commands are available in Admin Panel → APK & EXE Builds.'}
                </p>
                {isIOS && (
                  <div className="flex items-center gap-2 pt-1 text-blue-800">
                    <Smartphone className="h-3.5 w-3.5 shrink-0" />
                    <span>
                      iPhone/iPad-এ ইনস্টল করতে Safari Share → Add to Home Screen চাপুন।
                    </span>
                  </div>
                )}
              </div>
            </div>

            <div className="border-t border-slate-200 bg-slate-50 px-5 py-3 flex justify-end">
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="rounded-lg bg-slate-900 px-5 py-2 text-xs font-semibold text-white hover:bg-slate-800 cursor-pointer"
              >
                {lang === 'bn' ? 'বন্ধ করুন' : 'Close'}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
