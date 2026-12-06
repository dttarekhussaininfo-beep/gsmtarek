import React from 'react';
import {Download, Printer, X} from 'lucide-react';
import type {AppLang} from '../i18n/translations';
import type {BusinessSettings, Invoice} from '../types/models';
import {
  downloadBlob,
  formatDateTime,
  formatMoney,
  formatPaymentMethod,
} from '../utils/format';
import {BrandLogo} from './BrandLogo';

interface InvoiceModalProps {
  invoice: Invoice;
  settings: BusinessSettings;
  lang: AppLang;
  onClose: () => void;
}

export const InvoiceModal: React.FC<InvoiceModalProps> = ({
  invoice,
  settings,
  lang,
  onClose,
}) => {
  const bn = lang === 'bn';
  const sym = settings.currency_symbol;

  const handlePrint = () => {
    window.print();
  };

  const handleDownloadHtml = () => {
    const rowsHtml = (invoice.items || [])
      .map(
        (it, idx) => `
        <tr>
          <td style="padding:8px 10px;border-bottom:1px solid #e2e8f0;">${idx + 1}</td>
          <td style="padding:8px 10px;border-bottom:1px solid #e2e8f0;font-family:monospace;">${it.sku}</td>
          <td style="padding:8px 10px;border-bottom:1px solid #e2e8f0;">${it.product_name}</td>
          <td style="padding:8px 10px;border-bottom:1px solid #e2e8f0;text-align:right;">${it.quantity}</td>
          <td style="padding:8px 10px;border-bottom:1px solid #e2e8f0;text-align:right;">${formatMoney(it.unit_price, sym)}</td>
          <td style="padding:8px 10px;border-bottom:1px solid #e2e8f0;text-align:right;font-weight:600;">${formatMoney(it.line_total, sym)}</td>
        </tr>`
      )
      .join('');

    const html = `<!doctype html>
<html lang="bn">
<head>
<meta charset="utf-8" />
<title>${invoice.invoice_number} - ${settings.business_name}</title>
</head>
<body style="font-family:'Hind Siliguri',system-ui,-apple-system,sans-serif;color:#0f172a;max-width:760px;margin:32px auto;padding:24px;">
  <div style="display:flex;justify-content:space-between;align-items:flex-start;border-bottom:2px solid #1e3a8a;padding-bottom:16px;">
    <div>
      <h1 style="margin:0;font-size:20px;color:#1e3a8a;">${settings.business_name}</h1>
      <p style="margin:4px 0 0;font-size:12px;color:#475569;">${settings.tagline}</p>
      <p style="margin:4px 0 0;font-size:12px;color:#475569;">${settings.address} | ${settings.phone} | ${settings.email}</p>
    </div>
    <div style="text-align:right;">
      <div style="font-size:18px;font-weight:700;font-family:monospace;">${invoice.invoice_number}</div>
      <div style="font-size:12px;color:#475569;">${formatDateTime(invoice.created_at, lang)}</div>
      <div style="font-size:12px;font-weight:700;color:${invoice.status === 'Paid' ? '#059669' : '#dc2626'};margin-top:4px;">${invoice.status === 'Paid' ? 'পরিশোধিত (PAID)' : 'বাতিল (VOIDED)'}</div>
    </div>
  </div>
  <div style="display:flex;justify-content:space-between;margin:18px 0;font-size:13px;">
    <div>
      <strong>ক্রেতার নাম:</strong> ${invoice.customer_name}<br/>
      <strong>মোবাইল:</strong> ${invoice.customer_phone || '—'}
    </div>
    <div style="text-align:right;">
      <strong>ক্যাশিয়ার:</strong> ${invoice.cashier_name}<br/>
      <strong>পেমেন্ট মাধ্যম:</strong> ${formatPaymentMethod(invoice.payment_method, lang)}
    </div>
  </div>
  <table style="width:100%;border-collapse:collapse;font-size:13px;margin-top:12px;">
    <thead>
      <tr style="background:#f1f5f9;text-align:left;">
        <th style="padding:8px 10px;">#</th>
        <th style="padding:8px 10px;">কোড/SKU</th>
        <th style="padding:8px 10px;">পণ্য / সেবার বিবরণ</th>
        <th style="padding:8px 10px;text-align:right;">পরিমাণ</th>
        <th style="padding:8px 10px;text-align:right;">দর</th>
        <th style="padding:8px 10px;text-align:right;">মোট</th>
      </tr>
    </thead>
    <tbody>${rowsHtml}</tbody>
  </table>
  <div style="margin-top:18px;margin-left:auto;max-width:280px;font-size:13px;">
    <div style="display:flex;justify-content:space-between;padding:4px 0;"><span>উপমোট:</span><span>${formatMoney(invoice.subtotal, sym)}</span></div>
    ${invoice.discount_amount > 0 ? `<div style="display:flex;justify-content:space-between;padding:4px 0;"><span>ছাড় (${invoice.discount_percent}%):</span><span>-${formatMoney(invoice.discount_amount, sym)}</span></div>` : ''}
    ${invoice.tax_amount > 0 ? `<div style="display:flex;justify-content:space-between;padding:4px 0;"><span>ভ্যাট/ট্যাক্স (${invoice.tax_percent}%):</span><span>${formatMoney(invoice.tax_amount, sym)}</span></div>` : ''}
    <div style="display:flex;justify-content:space-between;padding:8px 0;border-top:2px solid #0f172a;font-size:16px;font-weight:700;"><span>সর্বমোট:</span><span>${formatMoney(invoice.total_amount, sym)}</span></div>
    <div style="display:flex;justify-content:space-between;padding:4px 0;color:#475569;"><span>পরিশোধিত:</span><span>${formatMoney(invoice.amount_paid, sym)}</span></div>
    <div style="display:flex;justify-content:space-between;padding:4px 0;color:#475569;"><span>ফেরত:</span><span>${formatMoney(invoice.change_given, sym)}</span></div>
  </div>
  <p style="margin-top:28px;border-top:1px solid #e2e8f0;padding-top:12px;font-size:12px;color:#475569;">${settings.invoice_footer}</p>
</body>
</html>`;

    downloadBlob(new Blob([html], {type: 'text/html;charset=utf-8'}), `${invoice.invoice_number}.html`);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-3 sm:p-6 overflow-y-auto">
      <div className="print-only-container w-full max-w-3xl rounded-2xl border border-slate-200 bg-white shadow-xl overflow-hidden my-auto">
        {/* Action Toolbar (Hidden when printing) */}
        <div className="no-print flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-slate-50 px-5 py-3.5">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-800">
            <span>{bn ? 'ক্যাশ মেমো / ইনভয়েস প্রিভিউ' : 'Invoice Preview'}</span>
            <span aria-hidden="true" className="text-slate-400">·</span>
            <span className="font-mono text-blue-700">{invoice.invoice_number}</span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleDownloadHtml}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 whitespace-nowrap cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" />
              <span>{bn ? 'রসিদ ডাউনলোড' : 'Save Receipt'}</span>
            </button>
            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-800 whitespace-nowrap cursor-pointer"
            >
              <Printer className="h-3.5 w-3.5" />
              <span>{bn ? 'প্রিন্ট / PDF' : 'Print / PDF'}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-2 text-slate-500 hover:bg-slate-200 hover:text-slate-900 cursor-pointer"
              aria-label="Close invoice"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Printable Invoice Body */}
        <div className="p-6 sm:p-8 bg-white text-slate-900">
          {/* Header */}
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-6 border-b-2 border-blue-900 pb-6">
            <div className="flex items-start gap-4">
              <BrandLogo size="md" />
              <div>
                <h2 className="text-lg font-extrabold tracking-tight text-blue-950">
                  {settings.business_name}
                </h2>
                <p className="text-xs font-medium text-slate-600 mt-0.5">{settings.tagline}</p>
                <div className="mt-2 text-xs text-slate-500 space-y-0.5">
                  <p>{settings.address}</p>
                  <p>
                    {settings.phone}
                    {settings.email ? ` · ${settings.email}` : ''}
                  </p>
                </div>
              </div>
            </div>

            <div className="sm:text-right shrink-0">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                {bn ? 'অফিশিয়াল ক্যাশ মেমো / ইনভয়েস' : 'Official Sales Invoice'}
              </p>
              <p className="mt-1 font-mono text-xl font-bold text-slate-900 tabular-nums">
                {invoice.invoice_number}
              </p>
              <p className="mt-1 text-xs text-slate-500 tabular-nums">
                {formatDateTime(invoice.created_at, lang)}
              </p>
              <p
                className={`mt-1.5 text-xs font-bold ${
                  invoice.status === 'Paid' ? 'text-emerald-700' : 'text-red-600'
                }`}
              >
                {bn ? 'অবস্থা:' : 'Status:'}{' '}
                {invoice.status === 'Paid'
                  ? bn
                    ? 'পরিশোধিত'
                    : 'Paid'
                  : bn
                  ? 'বাতিলকৃত'
                  : 'Voided'}
              </p>
            </div>
          </div>

          {/* Customer & Transaction Metadata */}
          <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 gap-4 rounded-xl border border-slate-200 bg-slate-50/70 p-4 text-xs">
            <div className="space-y-1">
              <p className="font-semibold text-slate-500">
                {bn ? 'ক্রেতার তথ্য' : 'Customer Details'}
              </p>
              <p className="text-sm font-bold text-slate-900">{invoice.customer_name}</p>
              <p className="text-slate-600 tabular-nums">
                {bn ? 'মোবাইল:' : 'Phone:'} {invoice.customer_phone || (bn ? 'দেওয়া হয়নি' : 'N/A')}
              </p>
            </div>
            <div className="sm:text-right space-y-1">
              <p className="font-semibold text-slate-500">
                {bn ? 'পেমেন্ট ও দায়িত্বপ্রাপ্ত' : 'Payment & Staff'}
              </p>
              <p className="text-sm font-bold text-slate-900">
                {bn ? 'মাধ্যম:' : 'Method:'} {formatPaymentMethod(invoice.payment_method, lang)}
              </p>
              <p className="text-slate-600">
                {bn ? 'ক্যাশিয়ার:' : 'Processed by:'} {invoice.cashier_name}
              </p>
            </div>
          </div>

          {/* Line Items */}
          <div className="mt-6 overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-300 bg-slate-100/80 text-xs font-semibold text-slate-700">
                  <th className="py-2.5 px-3">#</th>
                  <th className="py-2.5 px-3">{bn ? 'কোড/SKU' : 'SKU'}</th>
                  <th className="py-2.5 px-3">
                    {bn ? 'পণ্য বা সার্ভিসিং বিবরণ' : 'Product / Service Item'}
                  </th>
                  <th className="py-2.5 px-3 text-right">{bn ? 'পরিমাণ' : 'Qty'}</th>
                  <th className="py-2.5 px-3 text-right">{bn ? 'একক দর' : 'Unit Price'}</th>
                  <th className="py-2.5 px-3 text-right">{bn ? 'মোট টাকা' : 'Line Total'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {(invoice.items || []).map((item, idx) => (
                  <tr key={item.id} className="text-slate-800">
                    <td className="py-2.5 px-3 text-xs text-slate-500 tabular-nums">{idx + 1}</td>
                    <td className="py-2.5 px-3 font-mono text-xs text-slate-600 whitespace-nowrap">
                      {item.sku}
                    </td>
                    <td className="py-2.5 px-3 font-medium text-slate-900">{item.product_name}</td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                      {item.quantity}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                      {formatMoney(item.unit_price, sym)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono font-semibold text-slate-900 tabular-nums">
                      {formatMoney(item.line_total, sym)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Totals & Signature */}
          <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 gap-6 items-end">
            <div className="text-xs text-slate-500 space-y-4">
              {invoice.notes && (
                <div>
                  <p className="font-semibold text-slate-700">
                    {bn ? 'বিশেষ নোট' : 'Invoice Notes'}
                  </p>
                  <p className="mt-0.5">{invoice.notes}</p>
                </div>
              )}
              <div className="pt-4">
                <div className="w-48 border-t border-slate-300 pt-1.5 text-slate-600">
                  {bn ? 'কর্তৃপক্ষের স্বাক্ষর' : 'Authorized Signature'}
                </div>
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-2 text-sm">
              <div className="flex justify-between text-slate-600">
                <span>{bn ? 'উপমোট' : 'Subtotal'}</span>
                <span className="font-mono tabular-nums">{formatMoney(invoice.subtotal, sym)}</span>
              </div>
              {invoice.discount_amount > 0 && (
                <div className="flex justify-between text-emerald-700">
                  <span>
                    {bn ? 'ছাড়' : 'Discount'} ({invoice.discount_percent}%)
                  </span>
                  <span className="font-mono tabular-nums">
                    -{formatMoney(invoice.discount_amount, sym)}
                  </span>
                </div>
              )}
              {invoice.tax_amount > 0 && (
                <div className="flex justify-between text-slate-600">
                  <span>
                    {bn ? 'ভ্যাট/ট্যাক্স' : 'Tax'} ({invoice.tax_percent}%)
                  </span>
                  <span className="font-mono tabular-nums">{formatMoney(invoice.tax_amount, sym)}</span>
                </div>
              )}
              <div className="flex justify-between border-t border-slate-300 pt-2 text-base font-bold text-slate-900">
                <span>{bn ? 'সর্বমোট বিল' : 'Grand Total'}</span>
                <span className="font-mono tabular-nums text-blue-900">
                  {formatMoney(invoice.total_amount, sym)}
                </span>
              </div>
              <div className="flex justify-between text-xs text-slate-500 pt-1">
                <span>{bn ? 'পরিশোধিত টাকা' : 'Amount Paid'}</span>
                <span className="font-mono tabular-nums">{formatMoney(invoice.amount_paid, sym)}</span>
              </div>
              <div className="flex justify-between text-xs text-slate-500">
                <span>{bn ? 'ফেরত টাকা' : 'Change Given'}</span>
                <span className="font-mono tabular-nums">{formatMoney(invoice.change_given, sym)}</span>
              </div>
            </div>
          </div>

          {settings.invoice_footer && (
            <p className="mt-6 border-t border-slate-200 pt-4 text-center text-xs text-slate-500 leading-relaxed">
              {settings.invoice_footer}
            </p>
          )}
        </div>
      </div>
    </div>
  );
};
