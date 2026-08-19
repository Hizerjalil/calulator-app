// routes/orders.js
const express = require('express');
const { getDb } = require('../db');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();
router.use(requireAuth);

// POST /api/orders  { items: [{ productId, quantity }], shippingName, shippingAddress }
router.post('/', async (req, res) => {
  const { items, shippingName, shippingAddress } = req.body;

  if (!Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ error: 'Cart is empty. Add items before placing an order.' });
  }

  try {
    const db = await getDb();
    
    // SQLite node driver (sqlite3 wrapper) doesn't have a built-in sync transaction like better-sqlite3.
    // We will do it manually with async/await.
    await db.run('BEGIN TRANSACTION');

    try {
      let total = 0;
      const resolved = [];

      for (const item of items) {
        const product = await db.get('SELECT * FROM products WHERE id = ?', item.productId);
        if (!product) throw new Error(`Product ${item.productId} not found.`);
        
        const qty = Math.max(1, parseInt(item.quantity, 10) || 1);
        if (product.stock < qty) {
          throw new Error(`Not enough stock for "${product.name}" (only ${product.stock} left).`);
        }
        
        total += product.price * qty;
        resolved.push({ product, qty });
      }

      const orderResult = await db.run(
        'INSERT INTO orders (user_id, total, shipping_name, shipping_address) VALUES (?, ?, ?, ?)',
        req.user.id,
        Number(total.toFixed(2)),
        shippingName || req.user.name,
        shippingAddress || ''
      );
      const orderId = orderResult.lastID;

      for (const { product, qty } of resolved) {
        await db.run(
          'INSERT INTO order_items (order_id, product_id, product_name, price, quantity) VALUES (?, ?, ?, ?, ?)',
          orderId, product.id, product.name, product.price, qty
        );
        await db.run('UPDATE products SET stock = stock - ? WHERE id = ?', qty, product.id);
      }

      await db.run('COMMIT');

      const order = await db.get('SELECT * FROM orders WHERE id = ?', orderId);
      const orderItems = await db.all('SELECT * FROM order_items WHERE order_id = ?', orderId);

      res.status(201).json({ order, items: orderItems });
    } catch (err) {
      await db.run('ROLLBACK');
      throw err; // rethrow to outer catch block
    }
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// GET /api/orders  (current user's order history)
router.get('/', async (req, res) => {
  try {
    const db = await getDb();
    const orders = await db.all('SELECT * FROM orders WHERE user_id = ? ORDER BY created_at DESC', req.user.id);

    const withItems = await Promise.all(orders.map(async (o) => {
      const items = await db.all('SELECT * FROM order_items WHERE order_id = ?', o.id);
      return { ...o, items };
    }));

    res.json(withItems);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
