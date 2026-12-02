const express = require('express');
const cors = require('cors');
const { Pool } = require('pg');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const rateLimit = require('express-rate-limit');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
require('dotenv').config();

const app = express();
app.use(cors());
app.use(express.json());

const pool = new Pool({
    host: process.env.DB_HOST || 'localhost',
    port: process.env.DB_PORT || 5432,
    user: process.env.DB_USER || 'postgres',
    password: process.env.DB_PASSWORD || 'Startsaw1S',
    database: process.env.DB_NAME || 'studying',
});

const JWT_SECRET = process.env.JWT_SECRET || 'fallback_secret_key_for_development';
const SALT_ROUNDS = 10;

let tempCart = {};

const uploadDir = './uploads';
if (!fs.existsSync(uploadDir)) {
    fs.mkdirSync(uploadDir);
}

const storage = multer.diskStorage({
    destination: function (req, file, cb) {
        cb(null, uploadDir);
    },
    filename: function (req, file, cb) {
        const uniqueName = Date.now() + '-' + Math.round(Math.random() * 1E9);
        const ext = path.extname(file.originalname);
        cb(null, uniqueName + ext);
    }
});

const fileFilter = (req, file, cb) => {
    const allowedTypes = /jpeg|jpg|png|gif|webp/;
    const extname = allowedTypes.test(path.extname(file.originalname).toLowerCase());
    const mimetype = allowedTypes.test(file.mimetype);
    
    if (extname && mimetype) {
        return cb(null, true);
    } else {
        cb(new Error('Только изображения! (jpeg, jpg, png, gif, webp)'));
    }
};

const upload = multer({ 
    storage: storage,
    limits: { fileSize: 5 * 1024 * 1024 },
    fileFilter: fileFilter
});

const loginLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 5,
    message: { error: 'Слишком много попыток входа. Попробуйте через 15 минут.' },
});

const apiLimiter = rateLimit({
    windowMs: 60 * 1000,
    max: 100,
    message: { error: 'Слишком много запросов. Подождите немного.' },
});

app.use('/api/', apiLimiter);
app.post('/api/login', loginLimiter);

function verifyToken(req, res, next) {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];
    
    if (!token) {
        return res.status(401).json({ error: 'Требуется авторизация' });
    }
    
    try {
        const decoded = jwt.verify(token, JWT_SECRET);
        req.user = decoded;
        next();
    } catch (error) {
        if (error.name === 'TokenExpiredError') {
            return res.status(401).json({ error: 'Токен истек. Войдите заново.' });
        }
        return res.status(403).json({ error: 'Неверный токен' });
    }
}

function isAdmin(req, res, next) {
    if (req.user.role !== 'admin') {
        return res.status(403).json({ error: 'Доступ запрещен. Требуются права администратора.' });
    }
    next();
}

app.get('/api/test', (req, res) => {
    res.json({ message: 'Сервер работает!', timestamp: new Date() });
});

app.post('/api/upload', verifyToken, upload.single('image'), (req, res) => {
    if (!req.file) {
        return res.status(400).json({ error: 'Файл не загружен' });
    }
    const imageUrl = `${req.protocol}://${req.get('host')}/uploads/${req.file.filename}`;
    res.json({ imageUrl: imageUrl });
});

app.use('/uploads', express.static('uploads'));

app.get('/api/products', async (req, res) => {
    try {
        const page = parseInt(req.query.page) || 1;
        const limit = parseInt(req.query.limit) || 12;
        const offset = (page - 1) * limit;

        const { category, minPrice, maxPrice, search } = req.query;
        
        let whereConditions = [];
        let params = [];
        let paramIndex = 1;

        if (category && category !== 'all') {
            whereConditions.push(`c.name = $${paramIndex++}`);
            params.push(category);
            console.log('Фильтр по категории на сервере:', category);
        }
        
        if (minPrice) {
            whereConditions.push(`p.price >= $${paramIndex++}`);
            params.push(minPrice);
        }
        
        if (maxPrice) {
            whereConditions.push(`p.price <= $${paramIndex++}`);
            params.push(maxPrice);
        }
        
        if (search) {
            whereConditions.push(`(p.name ILIKE $${paramIndex++} OR p.description ILIKE $${paramIndex++})`);
            params.push(`%${search}%`, `%${search}%`);
        }
        
        const whereClause = whereConditions.length > 0 
            ? `WHERE ${whereConditions.join(' AND ')}` 
            : '';
        const countQuery = `
            SELECT COUNT(DISTINCT p.product_id) as total
            FROM products p
            LEFT JOIN categories c ON p.category_id = c.category_id
            ${whereClause}
        `;
        
        const countResult = await pool.query(countQuery, params);
        const totalItems = parseInt(countResult.rows[0].total);
        const totalPages = Math.ceil(totalItems / limit);

        const dataQuery = `
            SELECT 
                p.product_id, p.name, p.description, p.price, p.image_url, p.in_stock,
                c.name as category_name,
                COALESCE(array_agg(DISTINCT s.size_name) FILTER (WHERE s.size_name IS NOT NULL), '{}') as sizes,
                COALESCE(array_agg(DISTINCT col.color_name) FILTER (WHERE col.color_name IS NOT NULL), '{}') as colors
            FROM products p
            LEFT JOIN categories c ON p.category_id = c.category_id
            LEFT JOIN product_sizes ps ON p.product_id = ps.product_id
            LEFT JOIN sizes s ON ps.size_id = s.size_id
            LEFT JOIN product_colors pc ON p.product_id = pc.product_id
            LEFT JOIN colors col ON pc.color_id = col.color_id
            ${whereClause}
            GROUP BY p.product_id, c.name
            ORDER BY p.product_id
            LIMIT $${paramIndex++} OFFSET $${paramIndex++}
        `;
        
        params.push(limit, offset);
        const result = await pool.query(dataQuery, params);
        
        res.json({
            items: result.rows,
            pagination: {
                page: page,
                limit: limit,
                totalItems: totalItems,
                totalPages: totalPages,
                hasNext: page < totalPages,
                hasPrev: page > 1
            }
        });
    } catch (error) {
        console.error('Ошибка получения товаров:', error);
        res.status(500).json({ error: 'Ошибка получения товаров' });
    }
});

app.get('/api/products/:id', async (req, res) => {
    try {
        const { id } = req.params;
        const query = `
            SELECT 
                p.product_id, p.name, p.description, p.price, p.image_url, p.in_stock,
                c.name as category_name,
                COALESCE(array_agg(DISTINCT s.size_name) FILTER (WHERE s.size_name IS NOT NULL), '{}') as sizes,
                COALESCE(array_agg(DISTINCT col.color_name) FILTER (WHERE col.color_name IS NOT NULL), '{}') as colors
            FROM products p
            LEFT JOIN categories c ON p.category_id = c.category_id
            LEFT JOIN product_sizes ps ON p.product_id = ps.product_id
            LEFT JOIN sizes s ON ps.size_id = s.size_id
            LEFT JOIN product_colors pc ON p.product_id = pc.product_id
            LEFT JOIN colors col ON pc.color_id = col.color_id
            WHERE p.product_id = $1
            GROUP BY p.product_id, c.name
        `;
        const result = await pool.query(query, [id]);
        if (result.rows.length === 0) {
            return res.status(404).json({ error: 'Товар не найден' });
        }
        res.json(result.rows[0]);
    } catch (error) {
        res.status(500).json({ error: 'Ошибка получения товара' });
    }
});

app.post('/api/products', verifyToken, isAdmin, async (req, res) => {
    const { product_id, name, category, description, price, image, sizes, colors, inStock } = req.body;
    const client = await pool.connect();
    
    try {
        await client.query('BEGIN');
        let newProductId = product_id;
        
        if (product_id) {
            await client.query(`
                UPDATE products 
                SET name = $1, description = $2, price = $3, image_url = $4, in_stock = $5,
                    category_id = (SELECT category_id FROM categories WHERE name = $6)
                WHERE product_id = $7
            `, [name, description, price, image, inStock !== false, category, product_id]);
            await client.query('DELETE FROM product_sizes WHERE product_id = $1', [product_id]);
            await client.query('DELETE FROM product_colors WHERE product_id = $1', [product_id]);
        } else {
            const result = await client.query(`
                INSERT INTO products (name, description, price, image_url, in_stock, category_id)
                VALUES ($1, $2, $3, $4, $5, (SELECT category_id FROM categories WHERE name = $6))
                RETURNING product_id
            `, [name, description, price, image, inStock !== false, category]);
            newProductId = result.rows[0].product_id;
        }
        
        for (const size of sizes) {
            let sizeId = await client.query('SELECT size_id FROM sizes WHERE size_name = $1', [String(size)]);
            if (sizeId.rows.length === 0) {
                const newSize = await client.query('INSERT INTO sizes (size_name) VALUES ($1) RETURNING size_id', [String(size)]);
                sizeId = newSize;
            }
            await client.query('INSERT INTO product_sizes (product_id, size_id) VALUES ($1, $2)', [newProductId, sizeId.rows[0].size_id]);
        }
        
        for (const color of colors) {
            let colorId = await client.query('SELECT color_id FROM colors WHERE color_name = $1', [color]);
            if (colorId.rows.length === 0) {
                const newColor = await client.query('INSERT INTO colors (color_name) VALUES ($1) RETURNING color_id', [color]);
                colorId = newColor;
            }
            await client.query('INSERT INTO product_colors (product_id, color_id) VALUES ($1, $2)', [newProductId, colorId.rows[0].color_id]);
        }
        
        await client.query('COMMIT');
        res.json({ success: true, product_id: newProductId });
    } catch (error) {
        await client.query('ROLLBACK');
        console.error('Ошибка сохранения товара:', error);
        res.status(500).json({ error: 'Ошибка сохранения товара' });
    } finally {
        client.release();
    }
});

app.delete('/api/products/:id', verifyToken, isAdmin, async (req, res) => {
    try {
        await pool.query('DELETE FROM products WHERE product_id = $1', [req.params.id]);
        res.json({ success: true });
    } catch (error) {
        res.status(500).json({ error: 'Ошибка удаления товара' });
    }
});

app.post('/api/register', async (req, res) => {
    const { email, password, full_name, phone, address } = req.body;
    
    if (!email || !password || !full_name) {
        return res.status(400).json({ error: 'Заполните обязательные поля' });
    }
    
    try {
        const hashedPassword = await bcrypt.hash(password, SALT_ROUNDS);
        const result = await pool.query(`
            INSERT INTO users (email, password_hash, full_name, phone, address, role)
            VALUES ($1, $2, $3, $4, $5, 'customer')
            RETURNING user_id
        `, [email, hashedPassword, full_name, phone || null, address || null]);
        
        res.json({ success: true, user_id: result.rows[0].user_id });
    } catch (error) {
        if (error.code === '23505') {
            res.status(400).json({ error: 'Пользователь с таким email уже существует' });
        } else {
            console.error(error);
            res.status(500).json({ error: 'Ошибка сервера' });
        }
    }
});

app.post('/api/login', async (req, res) => {
    const { email, password } = req.body;
    
    try {
        const result = await pool.query('SELECT * FROM users WHERE email = $1', [email]);
        if (result.rows.length === 0) {
            return res.status(401).json({ error: 'Неверный email или пароль' });
        }
        
        const user = result.rows[0];
        const isValid = await bcrypt.compare(password, user.password_hash);
        
        if (!isValid) {
            return res.status(401).json({ error: 'Неверный email или пароль' });
        }
        
        const token = jwt.sign(
            { userId: user.user_id, email: user.email, role: user.role },
            JWT_SECRET,
            { expiresIn: '24h' }
        );
        
        res.json({ 
            success: true, 
            token: token,
            user: { 
                user_id: user.user_id, 
                email: user.email, 
                full_name: user.full_name,
                role: user.role 
            } 
        });
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Ошибка сервера' });
    }
});

app.get('/api/profile', verifyToken, async (req, res) => {
    const userId = req.user.userId;
    
    try {
        const result = await pool.query(
            'SELECT user_id, email, full_name, phone, address, role, created_at FROM users WHERE user_id = $1',
            [userId]
        );
        
        if (result.rows.length === 0) {
            return res.status(404).json({ error: 'Пользователь не найден' });
        }
        
        res.json(result.rows[0]);
    } catch (error) {
        console.error('Ошибка получения профиля:', error);
        res.status(500).json({ error: 'Ошибка сервера' });
    }
});

app.put('/api/profile', verifyToken, async (req, res) => {
    const userId = req.user.userId;
    const { full_name, phone, address } = req.body;
    
    try {
        await pool.query(
            'UPDATE users SET full_name = $1, phone = $2, address = $3 WHERE user_id = $4',
            [full_name, phone, address, userId]
        );
        
        res.json({ success: true });
    } catch (error) {
        console.error('Ошибка обновления профиля:', error);
        res.status(500).json({ error: 'Ошибка сервера' });
    }
});

app.post('/api/change-password', verifyToken, async (req, res) => {
    const userId = req.user.userId;
    const { currentPassword, newPassword } = req.body;
    
    if (!currentPassword || !newPassword) {
        return res.status(400).json({ error: 'Заполните все поля' });
    }
    
    if (newPassword.length < 6) {
        return res.status(400).json({ error: 'Новый пароль должен быть не менее 6 символов' });
    }
    
    try {
        const result = await pool.query('SELECT password_hash FROM users WHERE user_id = $1', [userId]);
        const user = result.rows[0];
        
        const isValid = await bcrypt.compare(currentPassword, user.password_hash);
        if (!isValid) {
            return res.status(401).json({ error: 'Неверный текущий пароль' });
        }
        
        const newHashedPassword = await bcrypt.hash(newPassword, SALT_ROUNDS);
        await pool.query('UPDATE users SET password_hash = $1 WHERE user_id = $2', [newHashedPassword, userId]);
        
        res.json({ success: true });
    } catch (error) {
        console.error('Ошибка смены пароля:', error);
        res.status(500).json({ error: 'Ошибка сервера' });
    }
});

app.get('/api/cart', verifyToken, (req, res) => {
    const userId = req.user.userId;
    const cart = tempCart[userId] || [];
    console.log(`📦 Корзина пользователя ${userId}:`, cart.length, 'товаров');
    res.json(cart);
});

app.post('/api/cart', verifyToken, (req, res) => {
    const userId = req.user.userId;
    const { product_id, name, price, image_url, size, color, quantity } = req.body;
    
    console.log(`➕ Добавление для user ${userId}:`, { product_id, name, price, size });
    
    if (!tempCart[userId]) {
        tempCart[userId] = [];
    }
    
    const existingIndex = tempCart[userId].findIndex(
        item => item.product_id === product_id && item.size === size && item.color === color
    );
    
    if (existingIndex !== -1) {
        tempCart[userId][existingIndex].quantity += quantity;
        console.log(`🔄 Обновлено количество: ${tempCart[userId][existingIndex].quantity}`);
    } else {
        tempCart[userId].push({
            product_id: product_id,
            name: name || 'Товар',
            price: price || 0,
            image_url: image_url || '',
            size: size,
            color: color,
            quantity: quantity || 1
        });
        console.log(`✨ Новый товар добавлен в корзину`);
    }
    
    res.json({ success: true, cart: tempCart[userId] });
});

app.put('/api/cart/:item_index', verifyToken, (req, res) => {
    const userId = req.user.userId;
    const itemIndex = parseInt(req.params.item_index);
    const { quantity } = req.body;
    
    if (tempCart[userId] && tempCart[userId][itemIndex]) {
        tempCart[userId][itemIndex].quantity = quantity;
        res.json({ success: true });
    } else {
        res.status(404).json({ error: 'Товар не найден' });
    }
});

app.delete('/api/cart/:item_index', verifyToken, (req, res) => {
    const userId = req.user.userId;
    const itemIndex = parseInt(req.params.item_index);
    
    if (tempCart[userId] && tempCart[userId][itemIndex]) {
        tempCart[userId].splice(itemIndex, 1);
        res.json({ success: true });
    } else {
        res.status(404).json({ error: 'Товар не найден' });
    }
});

app.delete('/api/cart', verifyToken, (req, res) => {
    const userId = req.user.userId;
    tempCart[userId] = [];
    console.log(`🗑️ Корзина пользователя ${userId} очищена`);
    res.json({ success: true });
});

app.post('/api/orders', verifyToken, async (req, res) => {
    const { delivery_method, customer_name, customer_phone, customer_email, customer_address, total_amount, items } = req.body;
    const userId = req.user.userId;
    const client = await pool.connect();
    
    try {
        await client.query('BEGIN');

        const orderNumber = `URB-${Date.now()}-${Math.floor(Math.random() * 10000)}`;

        const order = await client.query(`
            INSERT INTO orders (user_id, order_number, delivery_method, total_amount, 
                              customer_name, customer_phone, customer_email, customer_address, status)
            VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'paid')
            RETURNING order_id, order_number
        `, [userId, orderNumber, delivery_method, total_amount, 
            customer_name, customer_phone, customer_email, customer_address]);
        
        const orderId = order.rows[0].order_id;
        const orderNumberResult = order.rows[0].order_number;

        for (const item of items) {
            await client.query(`
                INSERT INTO order_items (order_id, product_id, product_name, product_price, 
                                       size_name, color_name, quantity, total_price)
                VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
            `, [orderId, item.product_id, item.name, item.price, 
                item.size || null, item.color || null, item.quantity, 
                item.price * item.quantity]);
        }

        if (tempCart[userId]) {
            delete tempCart[userId];
        }
        
        await client.query('COMMIT');
        
        res.json({ success: true, order_id: orderId, order_number: orderNumberResult });
    } catch (error) {
        await client.query('ROLLBACK');
        console.error('Ошибка создания заказа:', error);
        res.status(500).json({ error: 'Ошибка создания заказа: ' + error.message });
    } finally {
        client.release();
    }
});

app.get('/api/orders', verifyToken, async (req, res) => {
    const userId = req.user.userId;
    
    try {
        const query = `
            SELECT o.*, 
                   COALESCE(json_agg(oi.*) FILTER (WHERE oi.order_item_id IS NOT NULL), '[]') as items
            FROM orders o
            LEFT JOIN order_items oi ON o.order_id = oi.order_id
            WHERE o.user_id = $1
            GROUP BY o.order_id
            ORDER BY o.created_at DESC
        `;
        
        const result = await pool.query(query, [userId]);
        res.json(result.rows);
    } catch (error) {
        console.error('Ошибка получения заказов:', error);
        res.status(500).json({ error: 'Ошибка получения заказов: ' + error.message });
    }
});

app.get('/api/orders', verifyToken, async (req, res) => {
    const userId = req.user.userId;
    
    try {
        const tableCheck = await pool.query(`
            SELECT EXISTS (
                SELECT FROM information_schema.tables 
                WHERE table_name = 'order_items'
            );
        `);
        
        const hasOrderItems = tableCheck.rows[0].exists;
        
        let query;
        if (hasOrderItems) {
            query = `
                SELECT o.*, 
                       COALESCE(json_agg(oi.*) FILTER (WHERE oi.order_item_id IS NOT NULL), '[]') as items
                FROM orders o
                LEFT JOIN order_items oi ON o.order_id = oi.order_id
                WHERE o.user_id = $1
                GROUP BY o.order_id
                ORDER BY o.created_at DESC
            `;
        } else {
            query = `
                SELECT o.*, '[]'::json as items
                FROM orders o
                WHERE o.user_id = $1
                ORDER BY o.created_at DESC
            `;
        }
        
        const result = await pool.query(query, [userId]);
        res.json(result.rows);
    } catch (error) {
        console.error('Ошибка получения заказов:', error);
        res.status(500).json({ error: 'Ошибка получения заказов: ' + error.message });
    }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
    console.log(`✅ Сервер запущен на http://localhost:${PORT}`);
    console.log(`📁 Загрузка изображений: http://localhost:${PORT}/uploads/`);
    console.log(`📦 API: http://localhost:${PORT}/api/products`);
});