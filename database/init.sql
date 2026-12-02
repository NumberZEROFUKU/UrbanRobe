DROP TABLE IF EXISTS order_items;
DROP TABLE IF EXISTS orders;
DROP TABLE IF EXISTS cart_items;
DROP TABLE IF EXISTS product_colors;
DROP TABLE IF EXISTS product_sizes;
DROP TABLE IF EXISTS colors;
DROP TABLE IF EXISTS sizes;
DROP TABLE IF EXISTS products;
DROP TABLE IF EXISTS categories;
DROP TABLE IF EXISTS users;

-- =====================================================
-- 1. Таблица пользователей
-- =====================================================
CREATE TABLE users (
    user_id SERIAL PRIMARY KEY,
    email VARCHAR(255) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    full_name VARCHAR(255) NOT NULL,
    phone VARCHAR(20),
    address TEXT,
    role VARCHAR(20) DEFAULT 'customer',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- =====================================================
-- 2. Таблица категорий
-- =====================================================
CREATE TABLE categories (
    category_id SERIAL PRIMARY KEY,
    name VARCHAR(100) NOT NULL UNIQUE
);

-- =====================================================
-- 3. Таблица товаров
-- =====================================================
CREATE TABLE products (
    product_id SERIAL PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    description TEXT NOT NULL,
    price INTEGER NOT NULL CHECK (price >= 0),
    image_url TEXT NOT NULL,
    category_id INTEGER REFERENCES categories(category_id),
    in_stock BOOLEAN DEFAULT true,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- =====================================================
-- 4. Таблица размеров
-- =====================================================
CREATE TABLE sizes (
    size_id SERIAL PRIMARY KEY,
    size_name VARCHAR(20) NOT NULL UNIQUE
);

-- =====================================================
-- 5. Таблица цветов
-- =====================================================
CREATE TABLE colors (
    color_id SERIAL PRIMARY KEY,
    color_name VARCHAR(50) NOT NULL UNIQUE
);

-- =====================================================
-- 6. Связь товаров и размеров
-- =====================================================
CREATE TABLE product_sizes (
    product_id INTEGER REFERENCES products(product_id),
    size_id INTEGER REFERENCES sizes(size_id),
    PRIMARY KEY (product_id, size_id)
);

-- =====================================================
-- 7. Связь товаров и цветов
-- =====================================================
CREATE TABLE product_colors (
    product_id INTEGER REFERENCES products(product_id),
    color_id INTEGER REFERENCES colors(color_id),
    PRIMARY KEY (product_id, color_id)
);

-- =====================================================
-- 8. Таблица корзины
-- =====================================================
CREATE TABLE cart_items (
    cart_item_id SERIAL PRIMARY KEY,
    user_id INTEGER REFERENCES users(user_id),
    product_id INTEGER REFERENCES products(product_id),
    size_name VARCHAR(20),
    color_name VARCHAR(50),
    quantity INTEGER NOT NULL DEFAULT 1,
    added_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- =====================================================
-- 9. Таблица заказов
-- =====================================================
CREATE TABLE orders (
    order_id SERIAL PRIMARY KEY,
    user_id INTEGER REFERENCES users(user_id),
    order_number VARCHAR(50) UNIQUE NOT NULL,
    delivery_method VARCHAR(20),
    total_amount INTEGER NOT NULL,
    status VARCHAR(50) DEFAULT 'pending',
    customer_name VARCHAR(255) NOT NULL,
    customer_phone VARCHAR(20) NOT NULL,
    customer_email VARCHAR(255) NOT NULL,
    customer_address TEXT NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- =====================================================
-- 10. Таблица товаров в заказе
-- =====================================================
CREATE TABLE order_items (
    order_item_id SERIAL PRIMARY KEY,
    order_id INTEGER REFERENCES orders(order_id),
    product_id INTEGER,
    product_name VARCHAR(255) NOT NULL,
    product_price INTEGER NOT NULL,
    size_name VARCHAR(20),
    color_name VARCHAR(50),
    quantity INTEGER NOT NULL,
    total_price INTEGER NOT NULL
);

-- =====================================================
-- 11. ВСТАВКА ДАННЫХ (без ON CONFLICT)
-- =====================================================

-- Добавляем администратора
INSERT INTO users (email, password_hash, full_name, role) 
VALUES ('admin@urbanrobe.com', '$2b$10$rOrLw3U249V8kTYVJLE57eLa76RihbyBOFV7Y18tfPFn.SEcpxwDy', 'Администратор', 'admin');

-- Добавляем категории
INSERT INTO categories (name) VALUES ('Футболки');
INSERT INTO categories (name) VALUES ('Джинсы');
INSERT INTO categories (name) VALUES ('Куртки');
INSERT INTO categories (name) VALUES ('Платья');
INSERT INTO categories (name) VALUES ('Худи и спорт');
INSERT INTO categories (name) VALUES ('Аксессуары');

-- Добавляем размеры
INSERT INTO sizes (size_name) VALUES ('XS');
INSERT INTO sizes (size_name) VALUES ('S');
INSERT INTO sizes (size_name) VALUES ('M');
INSERT INTO sizes (size_name) VALUES ('L');
INSERT INTO sizes (size_name) VALUES ('XL');
INSERT INTO sizes (size_name) VALUES ('XXL');
INSERT INTO sizes (size_name) VALUES ('30');
INSERT INTO sizes (size_name) VALUES ('32');
INSERT INTO sizes (size_name) VALUES ('34');
INSERT INTO sizes (size_name) VALUES ('36');

-- Добавляем цвета
INSERT INTO colors (color_name) VALUES ('Черный');
INSERT INTO colors (color_name) VALUES ('Белый');
INSERT INTO colors (color_name) VALUES ('Синий');
INSERT INTO colors (color_name) VALUES ('Красный');
INSERT INTO colors (color_name) VALUES ('Зеленый');

-- Добавляем футболку
INSERT INTO products (name, description, price, image_url, category_id) 
VALUES ('Oversize футболка', 'Хлопок 100%, свободный крой, принт спереди', 2490, 
 'https://fun.ru/upload/20/c9/20c98581c5.jpg', 
 (SELECT category_id FROM categories WHERE name = 'Футболки'));

-- Добавляем джинсы
INSERT INTO products (name, description, price, image_url, category_id) 
VALUES ('Классические джинсы', 'Средняя посадка, тёмно-синий, плотный деним', 4990,
 'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcS2f5pVSIiQDizfup0GEUYfbB921WtmXOyDXQ&s',
 (SELECT category_id FROM categories WHERE name = 'Джинсы'));

-- Связываем футболку с размерами (S, M, L, XL)
INSERT INTO product_sizes (product_id, size_id)
SELECT p.product_id, s.size_id
FROM products p, sizes s
WHERE p.name = 'Oversize футболка' AND s.size_name IN ('S', 'M', 'L', 'XL');

-- Связываем футболку с цветами (Черный, Белый)
INSERT INTO product_colors (product_id, color_id)
SELECT p.product_id, c.color_id
FROM products p, colors c
WHERE p.name = 'Oversize футболка' AND c.color_name IN ('Черный', 'Белый');

-- Связываем джинсы с размерами (30, 32, 34, 36)
INSERT INTO product_sizes (product_id, size_id)
SELECT p.product_id, s.size_id
FROM products p, sizes s
WHERE p.name = 'Классические джинсы' AND s.size_name IN ('30', '32', '34', '36');

-- Связываем джинсы с цветами (Синий, Черный)
INSERT INTO product_colors (product_id, color_id)
SELECT p.product_id, c.color_id
FROM products p, colors c
WHERE p.name = 'Классические джинсы' AND c.color_name IN ('Синий', 'Черный');