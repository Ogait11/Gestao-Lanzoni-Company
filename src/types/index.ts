export interface User {
  id: string;
  username: string;
  full_name: string;
}

export interface Session {
  id: string;
  user_id: string;
  session_token: string;
  expires_at: string;
  created_at: string;
}

export interface Product {
  id: string;
  name: string;
  category: string | null;
  color: string | null;
  size: string | null;
  quantity: number;
  min_quantity: number;
  cost_price: number;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface Sale {
  id: string;
  sale_number: string;
  customer_name: string | null;
  platform: 'instagram' | 'whatsapp' | 'site' | 'presencial' | 'outro';
  status: 'pago' | 'pendente' | 'cancelado';
  notes: string | null;
  total_revenue: number;
  total_cost: number;
  total_profit: number;
  profit_margin: number;
  created_at: string;
  updated_at: string;
  created_by: string | null;
  items?: SaleItem[];
}

export interface SaleItem {
  id: string;
  sale_id: string;
  product_id: string | null;
  product_name: string;
  quantity: number;
  cost_price: number;
  sale_price: number;
  revenue: number;
  cost: number;
  profit: number;
}

export interface Expense {
  id: string;
  date: string;
  category: 'transporte' | 'metro' | 'zona_azul' | 'marketing' | 'embalagens' | 'producao' | 'alimentacao' | 'outros';
  description: string | null;
  amount: number;
  created_at: string;
  updated_at: string;
  created_by: string | null;
}

export interface InventoryMovement {
  id: string;
  product_id: string | null;
  movement_type: 'entrada' | 'saida' | 'ajuste';
  quantity: number;
  previous_quantity: number | null;
  new_quantity: number | null;
  notes: string | null;
  created_at: string;
  created_by: string | null;
}

export interface AuditLog {
  id: string;
  user_id: string | null;
  user_name: string | null;
  module: string;
  action: string;
  record_id: string | null;
  old_value: Record<string, unknown> | null;
  new_value: Record<string, unknown> | null;
  description: string | null;
  created_at: string;
}

export interface CompanySettings {
  id: string;
  company_name: string;
  logo_url: string | null;
  phone: string | null;
  email: string | null;
  address: string | null;
  created_at: string;
  updated_at: string;
}

export interface DashboardStats {
  totalRevenue: number;
  totalProfit: number;
  netProfit: number;
  totalSales: number;
  totalExpenses: number;
  productsInStock: number;
  lowStockProducts: number;
}

export type AuthContextType = {
  user: User | null;
  isLoading: boolean;
  login: (username: string, password: string) => Promise<{ error: string | null }>;
  logout: () => Promise<void>;
  isAuthenticated: boolean;
};
