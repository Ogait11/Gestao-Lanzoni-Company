-- Custom users table (authentication by username, not email)
CREATE TABLE users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  username TEXT UNIQUE NOT NULL,
  full_name TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- Company settings
CREATE TABLE company_settings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_name TEXT DEFAULT 'Lanzoni Company',
  logo_url TEXT,
  phone TEXT,
  email TEXT,
  address TEXT,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- Insert default company settings
INSERT INTO company_settings (company_name) VALUES ('Lanzoni Company');

-- Products/Inventory
CREATE TABLE products (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  category TEXT,
  color TEXT,
  size TEXT,
  quantity INTEGER DEFAULT 0,
  min_quantity INTEGER DEFAULT 0,
  cost_price NUMERIC(10,2) DEFAULT 0,
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- Sales
CREATE TABLE sales (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  sale_number TEXT UNIQUE NOT NULL,
  customer_name TEXT,
  platform TEXT CHECK (platform IN ('instagram', 'whatsapp', 'site', 'presencial', 'outro')),
  status TEXT CHECK (status IN ('pago', 'pendente', 'cancelado')) DEFAULT 'pendente',
  notes TEXT,
  total_revenue NUMERIC(10,2) DEFAULT 0,
  total_cost NUMERIC(10,2) DEFAULT 0,
  total_profit NUMERIC(10,2) DEFAULT 0,
  profit_margin NUMERIC(5,2) DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now(),
  created_by UUID REFERENCES users(id)
);

-- Sale items (products within a sale)
CREATE TABLE sale_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  sale_id UUID REFERENCES sales(id) ON DELETE CASCADE,
  product_id UUID REFERENCES products(id) ON DELETE SET NULL,
  product_name TEXT NOT NULL,
  quantity INTEGER NOT NULL,
  cost_price NUMERIC(10,2) NOT NULL,
  sale_price NUMERIC(10,2) NOT NULL,
  revenue NUMERIC(10,2) DEFAULT 0,
  cost NUMERIC(10,2) DEFAULT 0,
  profit NUMERIC(10,2) DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- Expenses
CREATE TABLE expenses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  date DATE NOT NULL,
  category TEXT CHECK (category IN ('transporte', 'metro', 'zona_azul', 'marketing', 'embalagens', 'producao', 'alimentacao', 'outros')),
  description TEXT,
  amount NUMERIC(10,2) NOT NULL,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now(),
  created_by UUID REFERENCES users(id)
);

-- Inventory movements
CREATE TABLE inventory_movements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id UUID REFERENCES products(id) ON DELETE SET NULL,
  movement_type TEXT CHECK (movement_type IN ('entrada', 'saida', 'ajuste')),
  quantity INTEGER NOT NULL,
  previous_quantity INTEGER,
  new_quantity INTEGER,
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT now(),
  created_by UUID REFERENCES users(id)
);

-- Audit logs
CREATE TABLE audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  user_name TEXT,
  module TEXT NOT NULL,
  action TEXT NOT NULL,
  record_id TEXT,
  old_value JSONB,
  new_value JSONB,
  description TEXT,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- Enable RLS on all tables
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE company_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE products ENABLE ROW LEVEL SECURITY;
ALTER TABLE sales ENABLE ROW LEVEL SECURITY;
ALTER TABLE sale_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE expenses ENABLE ROW LEVEL SECURITY;
ALTER TABLE inventory_movements ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_logs ENABLE ROW LEVEL SECURITY;

-- RLS Policies for users
CREATE POLICY "select_users_authenticated" ON users FOR SELECT
  TO authenticated USING (true);
CREATE POLICY "insert_users_authenticated" ON users FOR INSERT
  TO authenticated WITH CHECK (true);
CREATE POLICY "update_users_authenticated" ON users FOR UPDATE
  TO authenticated USING (true) WITH CHECK (true);

-- RLS Policies for company_settings
CREATE POLICY "select_settings_authenticated" ON company_settings FOR SELECT
  TO authenticated USING (true);
CREATE POLICY "insert_settings_authenticated" ON company_settings FOR INSERT
  TO authenticated WITH CHECK (true);
CREATE POLICY "update_settings_authenticated" ON company_settings FOR UPDATE
  TO authenticated USING (true) WITH CHECK (true);

-- RLS Policies for products
CREATE POLICY "select_products_authenticated" ON products FOR SELECT
  TO authenticated USING (true);
CREATE POLICY "insert_products_authenticated" ON products FOR INSERT
  TO authenticated WITH CHECK (true);
CREATE POLICY "update_products_authenticated" ON products FOR UPDATE
  TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "delete_products_authenticated" ON products FOR DELETE
  TO authenticated USING (true);

-- RLS Policies for sales
CREATE POLICY "select_sales_authenticated" ON sales FOR SELECT
  TO authenticated USING (true);
CREATE POLICY "insert_sales_authenticated" ON sales FOR INSERT
  TO authenticated WITH CHECK (true);
CREATE POLICY "update_sales_authenticated" ON sales FOR UPDATE
  TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "delete_sales_authenticated" ON sales FOR DELETE
  TO authenticated USING (true);

-- RLS Policies for sale_items
CREATE POLICY "select_sale_items_authenticated" ON sale_items FOR SELECT
  TO authenticated USING (true);
CREATE POLICY "insert_sale_items_authenticated" ON sale_items FOR INSERT
  TO authenticated WITH CHECK (true);
CREATE POLICY "update_sale_items_authenticated" ON sale_items FOR UPDATE
  TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "delete_sale_items_authenticated" ON sale_items FOR DELETE
  TO authenticated USING (true);

-- RLS Policies for expenses
CREATE POLICY "select_expenses_authenticated" ON expenses FOR SELECT
  TO authenticated USING (true);
CREATE POLICY "insert_expenses_authenticated" ON expenses FOR INSERT
  TO authenticated WITH CHECK (true);
CREATE POLICY "update_expenses_authenticated" ON expenses FOR UPDATE
  TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "delete_expenses_authenticated" ON expenses FOR DELETE
  TO authenticated USING (true);

-- RLS Policies for inventory_movements
CREATE POLICY "select_movements_authenticated" ON inventory_movements FOR SELECT
  TO authenticated USING (true);
CREATE POLICY "insert_movements_authenticated" ON inventory_movements FOR INSERT
  TO authenticated WITH CHECK (true);

-- RLS Policies for audit_logs (read-only)
CREATE POLICY "select_logs_authenticated" ON audit_logs FOR SELECT
  TO authenticated USING (true);
CREATE POLICY "insert_logs_authenticated" ON audit_logs FOR INSERT
  TO authenticated WITH CHECK (true);

-- Indexes for better performance
CREATE INDEX idx_sales_created_at ON sales(created_at DESC);
CREATE INDEX idx_sales_status ON sales(status);
CREATE INDEX idx_sales_platform ON sales(platform);
CREATE INDEX idx_expenses_date ON expenses(date DESC);
CREATE INDEX idx_expenses_category ON expenses(category);
CREATE INDEX idx_products_quantity ON products(quantity);
CREATE INDEX idx_audit_logs_created_at ON audit_logs(created_at DESC);
CREATE INDEX idx_audit_logs_user ON audit_logs(user_id);
CREATE INDEX idx_inventory_movements_product ON inventory_movements(product_id);