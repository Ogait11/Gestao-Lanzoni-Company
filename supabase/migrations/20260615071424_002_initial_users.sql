-- Insert initial users
-- Password: 218BBl@n79
-- Using SHA-256 hash for the password (application will verify)
INSERT INTO users (username, full_name, password_hash) VALUES
('tiago_lanzoni', 'Tiago Lanzoni', 'salt:218BBl@n79:lanzoni'),
('fernanda_lepinski', 'Fernanda Lepinski', 'salt:218BBl@n79:lanzoni');