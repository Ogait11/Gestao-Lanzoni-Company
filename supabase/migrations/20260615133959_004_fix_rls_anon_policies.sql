-- Drop all existing authenticated-only policies
DROP POLICY IF EXISTS "select_users_authenticated" ON users;
DROP POLICY IF EXISTS "insert_users_authenticated" ON users;
DROP POLICY IF EXISTS "update_users_authenticated" ON users;

DROP POLICY IF EXISTS "select_settings_authenticated" ON company_settings;
DROP POLICY IF EXISTS "insert_settings_authenticated" ON company_settings;
DROP POLICY IF EXISTS "update_settings_authenticated" ON company_settings;

DROP POLICY IF EXISTS "select_products_authenticated" ON products;
DROP POLICY IF EXISTS "insert_products_authenticated" ON products;
DROP POLICY IF EXISTS "update_products_authenticated" ON products;
DROP POLICY IF EXISTS "delete_products_authenticated" ON products;

DROP POLICY IF EXISTS "select_sales_authenticated" ON sales;
DROP POLICY IF EXISTS "insert_sales_authenticated" ON sales;
DROP POLICY IF EXISTS "update_sales_authenticated" ON sales;
DROP POLICY IF EXISTS "delete_sales_authenticated" ON sales;

DROP POLICY IF EXISTS "select_sale_items_authenticated" ON sale_items;
DROP POLICY IF EXISTS "insert_sale_items_authenticated" ON sale_items;
DROP POLICY IF EXISTS "update_sale_items_authenticated" ON sale_items;
DROP POLICY IF EXISTS "delete_sale_items_authenticated" ON sale_items;

DROP POLICY IF EXISTS "select_expenses_authenticated" ON expenses;
DROP POLICY IF EXISTS "insert_expenses_authenticated" ON expenses;
DROP POLICY IF EXISTS "update_expenses_authenticated" ON expenses;
DROP POLICY IF EXISTS "delete_expenses_authenticated" ON expenses;

DROP POLICY IF EXISTS "select_movements_authenticated" ON inventory_movements;
DROP POLICY IF EXISTS "insert_movements_authenticated" ON inventory_movements;

DROP POLICY IF EXISTS "select_logs_authenticated" ON audit_logs;
DROP POLICY IF EXISTS "insert_logs_authenticated" ON audit_logs;

DROP POLICY IF EXISTS "select_sessions_authenticated" ON sessions;
DROP POLICY IF EXISTS "insert_sessions_authenticated" ON sessions;
DROP POLICY IF EXISTS "delete_sessions_authenticated" ON sessions;

-- Re-create all policies for anon role
-- (the app uses custom auth with anon key, not Supabase Auth)

-- users
CREATE POLICY "allow_anon_select_users" ON users FOR SELECT TO anon USING (true);
CREATE POLICY "allow_anon_insert_users" ON users FOR INSERT TO anon WITH CHECK (true);
CREATE POLICY "allow_anon_update_users" ON users FOR UPDATE TO anon USING (true) WITH CHECK (true);

-- company_settings
CREATE POLICY "allow_anon_select_settings" ON company_settings FOR SELECT TO anon USING (true);
CREATE POLICY "allow_anon_insert_settings" ON company_settings FOR INSERT TO anon WITH CHECK (true);
CREATE POLICY "allow_anon_update_settings" ON company_settings FOR UPDATE TO anon USING (true) WITH CHECK (true);

-- products
CREATE POLICY "allow_anon_select_products" ON products FOR SELECT TO anon USING (true);
CREATE POLICY "allow_anon_insert_products" ON products FOR INSERT TO anon WITH CHECK (true);
CREATE POLICY "allow_anon_update_products" ON products FOR UPDATE TO anon USING (true) WITH CHECK (true);
CREATE POLICY "allow_anon_delete_products" ON products FOR DELETE TO anon USING (true);

-- sales
CREATE POLICY "allow_anon_select_sales" ON sales FOR SELECT TO anon USING (true);
CREATE POLICY "allow_anon_insert_sales" ON sales FOR INSERT TO anon WITH CHECK (true);
CREATE POLICY "allow_anon_update_sales" ON sales FOR UPDATE TO anon USING (true) WITH CHECK (true);
CREATE POLICY "allow_anon_delete_sales" ON sales FOR DELETE TO anon USING (true);

-- sale_items
CREATE POLICY "allow_anon_select_sale_items" ON sale_items FOR SELECT TO anon USING (true);
CREATE POLICY "allow_anon_insert_sale_items" ON sale_items FOR INSERT TO anon WITH CHECK (true);
CREATE POLICY "allow_anon_update_sale_items" ON sale_items FOR UPDATE TO anon USING (true) WITH CHECK (true);
CREATE POLICY "allow_anon_delete_sale_items" ON sale_items FOR DELETE TO anon USING (true);

-- expenses
CREATE POLICY "allow_anon_select_expenses" ON expenses FOR SELECT TO anon USING (true);
CREATE POLICY "allow_anon_insert_expenses" ON expenses FOR INSERT TO anon WITH CHECK (true);
CREATE POLICY "allow_anon_update_expenses" ON expenses FOR UPDATE TO anon USING (true) WITH CHECK (true);
CREATE POLICY "allow_anon_delete_expenses" ON expenses FOR DELETE TO anon USING (true);

-- inventory_movements
CREATE POLICY "allow_anon_select_movements" ON inventory_movements FOR SELECT TO anon USING (true);
CREATE POLICY "allow_anon_insert_movements" ON inventory_movements FOR INSERT TO anon WITH CHECK (true);

-- audit_logs
CREATE POLICY "allow_anon_select_logs" ON audit_logs FOR SELECT TO anon USING (true);
CREATE POLICY "allow_anon_insert_logs" ON audit_logs FOR INSERT TO anon WITH CHECK (true);

-- sessions
CREATE POLICY "allow_anon_select_sessions" ON sessions FOR SELECT TO anon USING (true);
CREATE POLICY "allow_anon_insert_sessions" ON sessions FOR INSERT TO anon WITH CHECK (true);
CREATE POLICY "allow_anon_delete_sessions" ON sessions FOR DELETE TO anon USING (true);