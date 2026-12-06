export type MainTab = 'dashboard' | 'inventory' | 'sales' | 'admin';

export interface AdminUser {
  id: number;
  full_name: string;
  username: string;
  email: string;
  role: string;
  created_at: string;
  last_login_at: string | null;
}

export interface BusinessSettings {
  business_name: string;
  tagline: string;
  address: string;
  phone: string;
  email: string;
  currency_symbol: string;
  default_tax_rate: number;
  invoice_prefix: string;
  invoice_footer: string;
}

export type StockStatus = 'In Stock' | 'Low Stock' | 'Out of Stock';

export interface Product {
  id: number;
  sku: string;
  name: string;
  category: string;
  brand_model: string;
  cost_price: number;
  selling_price: number;
  stock_qty: number;
  low_stock_threshold: number;
  supplier: string;
  notes: string;
  updated_at: string;
  created_at: string;
}

export interface ProductInput {
  sku: string;
  name: string;
  category: string;
  brand_model: string;
  cost_price: number;
  selling_price: number;
  stock_qty: number;
  low_stock_threshold: number;
  supplier: string;
  notes: string;
}

export interface InvoiceItem {
  id: number;
  invoice_id: number;
  product_id: number;
  sku: string;
  product_name: string;
  quantity: number;
  unit_cost: number;
  unit_price: number;
  line_total: number;
}

export interface Invoice {
  id: number;
  invoice_number: string;
  customer_name: string;
  customer_phone: string;
  payment_method: string;
  subtotal: number;
  discount_percent: number;
  discount_amount: number;
  tax_percent: number;
  tax_amount: number;
  total_amount: number;
  total_cost: number;
  amount_paid: number;
  change_given: number;
  status: 'Paid' | 'Voided';
  cashier_name: string;
  notes: string;
  created_at: string;
  items?: InvoiceItem[];
}

export interface CartItem {
  product: Product;
  quantity: number;
  unit_price: number;
}

export interface StockMovement {
  id: number;
  product_id: number;
  product_name: string;
  change_qty: number;
  reason: string;
  reference_code: string;
  performed_by: string;
  created_at: string;
}

export interface DashboardMetrics {
  totalRevenue: number;
  todayRevenue: number;
  monthRevenue: number;
  totalProfit: number;
  totalInvoices: number;
  todayInvoices: number;
  totalProducts: number;
  totalStockUnits: number;
  inventoryCostValue: number;
  inventoryRetailValue: number;
  lowStockCount: number;
  outOfStockCount: number;
  dailySeries: Array<{
    date: string;
    label: string;
    revenue: number;
    profit: number;
    invoices: number;
  }>;
  topProducts: Array<{
    product_id: number;
    product_name: string;
    sku: string;
    units_sold: number;
    revenue: number;
  }>;
  categoryBreakdown: Array<{
    category: string;
    units: number;
    retail_value: number;
  }>;
}
