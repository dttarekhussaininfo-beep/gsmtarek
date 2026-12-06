import type {Product, StockStatus} from '../types/models';

export const PRODUCT_CATEGORIES = [
  'Displays & Screens',
  'Batteries & Power',
  'Charging & Flex Cables',
  'IC & Motherboard Parts',
  'Repair Tools & Equipment',
  'Training Kits & Manuals',
  'Accessories & Protection',
] as const;

export const CATEGORY_LABELS_BN: Record<string, string> = {
  'Displays & Screens': 'ডিসপ্লে ও টাচ স্ক্রিন',
  'Batteries & Power': 'ব্যাটারি ও পাওয়ার',
  'Charging & Flex Cables': 'চার্জিং পোর্ট ও ফ্লেক্স',
  'IC & Motherboard Parts': 'আইসি ও মাদারবোর্ড পার্টস',
  'Repair Tools & Equipment': 'সার্ভিসিং টুলস ও মেশিন',
  'Training Kits & Manuals': 'ট্রেনিং কিট ও ম্যানুয়াল',
  'Accessories & Protection': 'অ্যাক্সেসরিজ ও গ্লাস',
};

export const PAYMENT_METHODS = [
  'Cash',
  'bKash',
  'Nagad',
  'Rocket',
  'Card',
  'Bank Transfer',
] as const;

export const PAYMENT_LABELS_BN: Record<string, string> = {
  Cash: 'নগদ (Cash)',
  bKash: 'বিকাশ (bKash)',
  Nagad: 'নগদ মোবাইল (Nagad)',
  Rocket: 'রকেট (Rocket)',
  Card: 'কার্ড (Card)',
  'Bank Transfer': 'ব্যাংক ট্রান্সফার',
};

export const CURRENCY_OPTIONS = [
  {symbol: '৳', label: 'বাংলাদেশি টাকা (৳ BDT)'},
  {symbol: '₹', label: 'ভারতীয় রুপি (₹ INR)'},
  {symbol: '$', label: 'ইউএস ডলার ($ USD)'},
  {symbol: '€', label: 'ইউরো (€ EUR)'},
  {symbol: '£', label: 'পাউন্ড (£ GBP)'},
] as const;

export function formatCategory(category: string, lang: 'bn' | 'en'): string {
  if (lang === 'bn') return CATEGORY_LABELS_BN[category] || category;
  return category;
}

export function formatPaymentMethod(method: string, lang: 'bn' | 'en'): string {
  if (lang === 'bn') return PAYMENT_LABELS_BN[method] || method;
  return method;
}

export function formatStockStatusLabel(status: StockStatus, lang: 'bn' | 'en'): string {
  if (lang === 'en') return status;
  if (status === 'Out of Stock') return 'স্টক শেষ';
  if (status === 'Low Stock') return 'কম স্টক';
  return 'স্টকে আছে';
}

export function formatMoney(amount: number, currencySymbol = '৳'): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  return `${currencySymbol}${safe.toLocaleString('en-BD', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function formatDateTime(iso: string | null | undefined, lang: 'bn' | 'en' = 'bn'): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString(lang === 'bn' ? 'bn-BD' : 'en-US', {
    year: 'numeric',
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function getStockStatus(product: Pick<Product, 'stock_qty' | 'low_stock_threshold'>): StockStatus {
  if (product.stock_qty <= 0) return 'Out of Stock';
  if (product.stock_qty <= product.low_stock_threshold) return 'Low Stock';
  return 'In Stock';
}

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
